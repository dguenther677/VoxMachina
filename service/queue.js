import { Worker } from 'node:worker_threads';
import { versionInfo } from '../version.js';
import { speechKey, WavCache } from './cache.js';

export class SpeechQueue {
  #cache = new WavCache();
  #running = new Set();
  #waiting = [];
  #closed = false;
  #deadline;

  constructor(deadline = 30000) {
    this.#deadline = deadline;
  }

  get stats() {
    return { running: this.#running.size, waiting: this.#waiting.length, ...this.#cache.stats };
  }

  submit(request, response, finish) {
    if (this.#closed) return finish({ code: 'UNAVAILABLE' });
    const key = speechKey(request);
    const wav = this.#cache.get(key);
    if (wav) return finish({ wav });
    if (this.#waiting.length >= 8) return finish({ code: 'OVERLOADED' });
    const job = { key, request, finish, response };
    response.once('close', () => this.#cancel(job));
    job.timer = setTimeout(() => this.#cancel(job, 'TIMEOUT'), this.#deadline);
    this.#waiting.push(job);
    this.#dispatch();
  }

  #dispatch() {
    while (!this.#closed && this.#running.size < 2 && this.#waiting.length) {
      const job = this.#waiting.shift();
      try {
        const workerData = { request: job.request, fingerprint: versionInfo.fingerprint };
        job.worker = new Worker(new URL('./worker.js', import.meta.url), { workerData });
      } catch {
        clearTimeout(job.timer);
        job.finish({ code: 'ENGINE_FAILURE' });
        continue;
      }
      this.#running.add(job);
      // A posted result can race cancellation. Only exit releases the slot.
      job.worker.on('message', result => { job.result = result; });
      job.worker.on('error', () => { job.failed = true; });
      job.done = new Promise(resolve => {
        job.worker.once('exit', status => {
          clearTimeout(job.timer);
          clearTimeout(job.kill);
          this.#running.delete(job);
          if (!job.cancelled && !job.response.destroyed) {
            const result = status || job.failed || !job.result ? { code: 'ENGINE_FAILURE' } : job.result;
            if (result.wav) this.#cache.put(job.key, result.wav);
            job.finish(result);
          }
          resolve();
          this.#dispatch();
        });
      });
    }
  }

  #cancel(job, code) {
    if (job.cancelled) return;
    const index = this.#waiting.indexOf(job);
    if (index >= 0) this.#waiting.splice(index, 1);
    else if (!this.#running.has(job)) return;
    job.cancelled = true;
    clearTimeout(job.timer);
    if (job.worker) {
      job.worker.postMessage('abort');
      job.kill = setTimeout(() => job.worker.terminate(), 100);
    }
    if (code) job.finish({ code });
  }

  async close() {
    this.#closed = true;
    this.#cache.clear();
    const jobs = [...this.#waiting, ...this.#running];
    for (const job of jobs) this.#cancel(job, 'UNAVAILABLE');
    await Promise.all(jobs.map(job => job.done));
  }
}
