import assert from 'node:assert/strict';
import { cpus } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { createVoice } from '../engine/index.js';

const workers = new Map();
let busy = 0, peak = 0, starts = 0;
process.on('worker', worker => {
  workers.set(worker, performance.now());
  peak = Math.max(peak, workers.size);
  starts++;
  worker.once('exit', () => {
    busy += performance.now() - workers.get(worker);
    workers.delete(worker);
  });
});

const begin = performance.now();
const { createService } = await import('../service/http.js');
const service = createService();
const base = 'http://127.0.0.1:' + await service.listen(0) + '/api/v1';
const short = { text: 'Guten Morgen!' };
const long = { text: 'Fünf Grüße aus Köln! Wie geht es dir heute? '.repeat(3), presetId: 'basalt' };
const rss = () => Math.round(process.memoryUsage.rss() / 1048576);
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = value => +value.toFixed(3);
let maxRss = rss();
const monitor = setInterval(() => { maxRss = Math.max(maxRss, rss()); }, 10);

async function measure(name, count, concurrency, input) {
  const times = [];
  let duration = 0;
  const before = busy;
  const start = performance.now();
  for (let i = 0; i < count; i += concurrency) {
    await Promise.all(Array.from({ length: concurrency }, async (_, j) => {
      const now = performance.now();
      const response = await fetch(base + '/synthesize', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input(i + j))
      });
      assert.equal(response.status, 200);
      const bytes = await response.arrayBuffer();
      times.push(performance.now() - now);
      duration += (bytes.byteLength - 44) / 48000;
    }));
  }
  const elapsed = performance.now() - start;
  await sleep(5);
  console.log(name, { medianMs: round(median(times)), seconds: round(duration / count),
    rtf: round(times.reduce((a,b) => a + b, 0) / 1000 / duration),
    perSecond: round(count * 1000 / elapsed), occupancy: round((busy - before) / (2 * elapsed)),
    rssMiB: rss(), peakMiB: maxRss, starts });
}

try {
  assert((await (await fetch(base + '/health')).json()).ready);
  console.log(process.version, cpus()[0].model, 'to health ms', round(performance.now() - begin));
  await measure('cold', 1, 1, () => short);
  await measure('repeat', 10, 1, () => short);
  await measure('long', 4, 1, () => long);
  for (let batch = 0; batch < 4; batch++) {
    await measure('parallel' + batch, 32, 4, i => ({
      text: short.text, presetId: i % 2 ? 'studio' : 'basalt', parameters: { pitch: 100 + batch * 32 + i }
    }));
  }
  await measure('hot', 128, 4, () => long);
  if (process.argv.includes('--sustain')) {
    for (let i = 0; i < 6; i++) {
      await measure('warm' + i, 256, 4, () => long);
      global.gc?.();
      await sleep(100);
      console.log('idle MiB', rss(), 'live', workers.size);
    }
  }
  for (const request of [short, long]) {
    const voice = createVoice({ preset: request.presetId });
    const times = [];
    for (let i = 0; i < 101; i++) {
      const start = performance.now();
      voice.prepareText(request.text);
      times.push(performance.now() - start);
    }
    console.log('plan ms', round(median(times)));
  }
  await sleep(300);
  console.log({ peak, live: workers.size, rssMiB: rss(), handles: process.getActiveResourcesInfo() });
} finally {
  clearInterval(monitor);
  await service.close();
  assert.equal(workers.size, 0);
  assert(peak > 0 && peak <= 2);
}
