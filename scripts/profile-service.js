import assert from 'node:assert/strict';
import { fork, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { createService } from '../service/http.js';

const mib = bytes => +(bytes / 1048576).toFixed(2);
const optionalGC = process.argv.includes('--collect');

async function serve() {
  const service = createService();
  const port = await service.listen(0);
  let peak = 0, workers = 0, starts = 0;
  process.on('worker', worker => {
    starts++;
    peak = Math.max(peak, ++workers);
    worker.once('exit', () => workers--);
  });
  const timer = setInterval(() => { peakRSS = Math.max(peakRSS, process.memoryUsage.rss()); }, 25);
  let peakRSS = process.memoryUsage.rss();
  // The benchmark owns the process and joins the same close on early IPC loss.
  let closed;
  function shutdown() {
    clearInterval(timer);
    closed ??= service.close();
    return closed;
  }
  process.once('disconnect', shutdown);
  process.on('message', async command => {
    if (command === 'stop') {
      await shutdown();
      process.disconnect();
      return;
    }
    if (command === 'release') {
      await shutdown();
      await sleep(100);
      command = 'gc';
    }
    if (command === 'gc') {
      global.gc();
      await sleep(20);
      global.gc();
    }
    const { rss, heapUsed, external, arrayBuffers } = process.memoryUsage();
    const counts = process.getActiveResourcesInfo();
    const handles = counts.filter(name => /TCP/.test(name)).length;
    process.send({ rss: mib(rss), heap: mib(heapUsed), external: mib(external), arrays: mib(arrayBuffers),
      workers, starts, peak, peakRSS: mib(peakRSS), ...service.stats(), handles, resources: counts.length });
  });
  process.send(port);
}

async function run() {
  if (optionalGC) assert(global.gc, 'Use node --expose-gc for --collect');
  const child = fork(fileURLToPath(import.meta.url), ['server']);
  const exited = once(child, 'exit');
  const [port] = await once(child, 'message');
  const base = 'http://127.0.0.1:' + port + '/api/v1';
  async function snapshot(phase, command = 'sample') {
    child.send(command);
    const [stats] = await once(child, 'message');
    if (process.platform === 'darwin') {
      const files = execFileSync('/usr/sbin/lsof', ['-nP', '-a', '-p', String(child.pid), '-Ff'], { encoding: 'utf8' });
      stats.fd = files.split('\n').filter(line => /^f\d+$/.test(line)).length;
    }
    console.log(JSON.stringify({ phase, elapsed: Math.round(performance.now()), ...stats }));
    assert(stats.entries <= 64 && stats.bytes <= 16777216 && stats.peak <= 2 && stats.waiting <= 8);
    if (!phase.startsWith('active')) assert.equal(stats.workers + stats.running + stats.waiting, 0);
    return stats;
  }
  async function render(input, signal) {
    const response = await fetch(base + '/synthesize', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input), signal
    });
    assert.equal(response.status, 200);
    return (await response.arrayBuffer()).byteLength;
  }
  async function batches(count, concurrency, fn) {
    for (let i = 0; i < count; i += concurrency) {
      await Promise.all(Array.from({ length: concurrency }, (_, j) => fn(i + j)));
    }
  }
  const warm = { text: 'Guten Morgen! '.repeat(12) };
  const drain = async phase => {
    await sleep(250);
    await snapshot(phase);
    if (optionalGC) await snapshot(phase + '-gc', 'gc');
  };
  try {
    await snapshot('initial');
    const size = await render(warm);
    if (process.argv.includes('--plateau')) {
      const rounds = process.argv.includes('--extended') ? 48 : 24;
      for (let i = 0; i < rounds; i++) {
        await batches(24, 4, j => render({
          ...warm, parameters: { pitch: 110 + (i * 24 + j) / 10 }
        }));
        await drain('large-' + i);
      }
      await sleep(5500);
      await drain('idle');
      if (global.gc && !optionalGC) await snapshot('idle-gc', 'gc');
      return;
    }
    if (process.argv.includes('--isolate')) {
      for (const phase of ['hits', 'abort', 'miss']) {
        for (let i = 0; i < 16; i++) {
          if (phase === 'hits') {
            await batches(400, 10, async () => assert.equal(await render(warm), size));
          } else if (phase === 'abort') {
            const controller = new AbortController();
            const jobs = Array.from({ length: 10 }, () =>
              render({ text: 'Guten Morgen! '.repeat(80) }, controller.signal).catch(error => error.name));
            await sleep(100);
            controller.abort();
            assert((await Promise.all(jobs)).every(value => value === 'AbortError'));
          } else {
            await batches(32, 4, j => render({ text: 'Ja!', parameters: { pitch: 110 + (i * 32 + j) / 10 } }));
          }
          await drain(phase + '-' + i);
        }
      }
      await sleep(5500);
      await drain('idle');
      return;
    }
    const times = [];
    const phrases = ['Hallo', 'Danke', 'Alles klar', 'Komm bitte', 'Guten Morgen', 'Bis später', 'Warte kurz', 'Wie geht es dir'];
    const names = ['Anna', 'Tom', 'Max', 'Paul', 'Lea', 'Lisa'];
    for (const name of names) {
      for (const phrase of phrases) {
        const now = performance.now();
        await render({ text: phrase + ', ' + name + '!', presetId: name === 'Anna' ? 'basalt' : 'studio' });
        times.push(performance.now() - now);
      }
    }
    times.sort((a, b) => a - b);
    console.log(JSON.stringify({ samples: times.length, p50: times[24], p95: times[45], max: times.at(-1), size }));
    await drain('conversation');
    for (let i = 0; i < 12; i++) {
      await batches(400, 10, async () => assert.equal(await render(warm), size));
      const controller = new AbortController();
      const abandoned = Array.from({ length: 10 }, () =>
        render({ text: 'Guten Morgen! '.repeat(80) }, controller.signal).catch(error => error.name));
      await sleep(80);
      await snapshot('active-' + i);
      controller.abort();
      assert((await Promise.all(abandoned)).every(value => value === 'AbortError'));
      await sleep(150);
      await render({ text: 'Ja!' + ' '.repeat(i) });
      await drain('repeat-' + i);
    }
    for (let i = 0; i < 12; i++) {
      await batches(32, 4, j => render({
        text: 'Guten Morgen!', parameters: { pitch: 110 + (32 * i + j) / 10 }
      }));
      await drain('unique-' + i);
    }
    for (let i = 0; i < 5; i++) {
      await batches(24, 4, j => render({
        ...warm, parameters: { pitch: 140 + i * 24 + j }
      }));
      await drain('evict-' + i);
    }
    await sleep(5500);
    await drain('idle');
    if (optionalGC) await snapshot('released-gc', 'release');
  } finally {
    child.send('stop');
    assert.deepEqual(await exited, [0, null]);
  }
}

if (process.argv[2] === 'server') await serve();
else await run();
