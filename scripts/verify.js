import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { cpus, arch, platform, release, totalmem } from 'node:os';
import { performance } from 'node:perf_hooks';
import { setImmediate } from 'node:timers/promises';
import { createVoice, definitions, encodeWav, phonemes, presets } from '../engine/index.js';
import { bandPowers, normalizedSpectrumDistance, pitchCorrelation, signalStats } from './analysis.js';
import { presetPrompt } from './corpus.js';

const repeatPrompt = 'Die Vögel singen, obwohl der Himmel grau ist. Morgen gehen wir wieder hinaus. ';
const testText = 'Fünf flinke Fische fressen Futter. Siehst du den grünen Frosch?';
const clipboard = new URL('../samples/', import.meta.url);
const bounds = Object.entries(definitions);
const minimum = Object.fromEntries(bounds.map(([key, spec]) => [key, spec.min]));
const maximum = Object.fromEntries(bounds.map(([key, spec]) => [key, spec.max]));
const stable = { pitchRange: 0, instability: 0 };
const available = voice => createVoice({ parameters: voice });
const round = value => Number(value.toFixed(3));

function healthy(audio, label) {
  const { peak, rms, jump, zeroCrossings } = signalStats(audio.samples);
  assert(peak < .925 && rms > .0002 && zeroCrossings > 5, label);
  assert(Math.abs(audio.samples[0]) < 1e-6 && Math.abs(audio.samples.at(-1)) < 1e-6, label);
  return { peak, rms, jump, zeroCrossings };
}

const acoustic = [];
for (const preset of presets) {
  const voice = createVoice({ preset: preset.id });
  const a = voice.renderText(presetPrompt);
  const b = voice.renderText(testText, { seed: 8590 });
  const vowel = createVoice({ preset: preset.id, parameters: stable }).renderPhonemes('eː');
  const main = healthy(a, preset.id);
  const secondary = healthy(b, preset.id);
  const window = bandPowers(vowel.samples, vowel.sampleRate, .028, .05);
  acoustic.push({ id: preset.id, category: preset.category, duration: a.duration, main, secondary,
    upper: window, crossingsPerSecond: main.zeroCrossings / a.duration,
    expectedPitch: preset.parameters.pitch,
    pitchCorrelation: pitchCorrelation(vowel.samples, vowel.sampleRate, preset.parameters.pitch, .03, .043)
  });
}
let smallestDistance = Infinity;
let closestPair;
for (let i = 0; i < acoustic.length; i++) {
  for (let j = i + 1; j < acoustic.length; j++) {
    const a = acoustic[i], b = acoustic[j];
    const distance = Math.abs(Math.log(a.duration / b.duration)) +
      Math.abs(Math.log(a.main.rms / b.main.rms)) +
      Math.abs(Math.log(a.crossingsPerSecond / b.crossingsPerSecond)) +
      normalizedSpectrumDistance(a.upper, b.upper);
    if (distance < smallestDistance) {
      smallestDistance = distance;
      closestPair = [a.id, b.id];
    }
    assert(distance > .065, `${a.id} and ${b.id} produced near-identical measurement profiles`);
  }
}
console.table(acoustic.map(row => ({ id: row.id, category: row.category, seconds: round(row.duration),
  peak: round(row.main.peak), rms: round(row.main.rms), rms2: round(row.secondary.rms),
  hz: row.expectedPitch, periodicity: round(row.pitchCorrelation),
  crossingsPerSecond: Math.round(row.crossingsPerSecond) })));
console.log(`Nearest preset profiles: ${closestPair.join(' / ')} at ${round(smallestDistance)}.`);

let seed = 4739;
const random = () => {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const rangeCases = [minimum, maximum,
  ...bounds.flatMap(([key, spec]) => [{ [key]: spec.min }, { [key]: spec.max }]),
  ...Array.from({ length: 64 }, () => Object.fromEntries(bounds.map(([key, spec]) =>
    [key, random() < .55 ? (random() < .5 ? spec.min : spec.max) : spec.min + random() * (spec.max - spec.min)])))
];
let maximumPeak = 0;
for (const [i, config] of rangeCases.entries()) {
  const voice = available(config);
  for (const sampleRate of [16000, 48000]) {
    const audio = voice.renderPhonemes(Object.keys(phonemes), { sampleRate, seed: i + 99 });
    const stats = healthy(audio, `case ${i} at ${sampleRate}`);
    maximumPeak = Math.max(maximumPeak, stats.peak);
  }
  const sweeps = Array.from({ length: 26 }, (_, j) => ({
    durationMs: j % 3 === 0 ? 1 : 38,
    formants: Array.from({ length: 4 }, () => random() < .4 ? 8600 : 100 + random() * 8500),
    voice: j % 4 ? 1 : 0, gain: .7 + .3 * random(), nasal: random(), closure: j % 3 === 0 ? 1 : random(),
    pitchScale: .2 + 3.8 * random(), turbulence: random(), noiseHz: 100 + 9900 * random()
  }));
  healthy(voice.renderArticulation(sweeps, { sampleRate: 16000 }), `direct sweep ${i}`);
}
console.log(`Stability: ${rangeCases.length} configurations × 2 rates plus direct sweeps. Highest peak ${maximumPeak.toFixed(6)}.`);

const checked = JSON.parse(await readFile(new URL('manifest.json', clipboard), 'utf8'));
assert.equal(checked.voices.length, presets.length);
const files = [...checked.voices, ...checked.sentences, ...checked.contrasts];
assert.equal(new Set(files.map(entry => entry.file)).size, files.length);
for (const entry of files) {
  const file = await readFile(new URL(entry.file, clipboard));
  assert.equal(file.toString('ascii', 0, 4), 'RIFF');
  assert.equal(createHash('sha256').update(file).digest('hex'), entry.sha256, entry.file);
  const voice = createVoice(entry.id ? { preset: entry.id } : undefined);
  const render = entry.ipa ? voice.renderPhonemes(entry.ipa) : voice.renderText(entry.text ?? checked.presetPrompt);
  assert.equal(createHash('sha256').update(new Uint8Array(encodeWav(render))).digest('hex'), entry.sha256,
    `Regenerate sample ${entry.file} using npm run samples.`);
}
console.log(`Sample integrity: ${checked.voices.length + checked.sentences.length + checked.contrasts.length} WAV files.`);

const renderer = createVoice();
for (let i = 0; i < 8; i++) renderer.renderText(testText);
const times = [];
for (const sampleRate of [16000, 24000, 48000]) {
  const ratios = [];
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    const audio = renderer.renderText(repeatPrompt.repeat(3), { sampleRate });
    const elapsed = (performance.now() - start) / 1000;
    ratios.push(audio.duration / elapsed);
    healthy(audio, `benchmark at ${sampleRate}`);
  }
  const sorted = ratios.sort((a, b) => a - b);
  assert(sorted[0] > 1, `Below real-time at ${sampleRate} Hz`);
  times.push({ sampleRate, slowest: round(sorted[0]), median: round(sorted[1]), fastest: round(sorted[2]) });
}
const start = performance.now();
const cooperative = await renderer.synthesizeText(repeatPrompt.repeat(3));
const interactiveRatio = cooperative.duration / ((performance.now() - start) / 1000);
assert(interactiveRatio > 1, 'Cooperative synthesis is below real time.');
console.log(`Environment: ${cpus()[0]?.model}, ${totalmem() / 2 ** 30} GiB, ${platform()} ${release()} ${arch()}, Node ${process.version}.`);
console.log(`Benchmark: ${cooperative.duration.toFixed(2)} seconds of German text, computed as audio seconds/wall seconds.`);
console.table(times);
console.log(`24 kHz cooperative playback preparation: ${interactiveRatio.toFixed(2)}× real time.`);

if (!globalThis.gc) throw new Error('Run verification with Node --expose-gc to measure retained memory.');
async function settledMemory() {
  for (let i = 0; i < 4; i++) {
    globalThis.gc();
    await setImmediate();
  }
  return process.memoryUsage();
}
const before = await settledMemory();
for (let i = 0; i < 200; i++) {
  renderer.configure(presets[i % presets.length].parameters);
  renderer.renderText(testText, { seed: i * 31 + 1 });
}
const after = await settledMemory();
const memory = ['heapUsed', 'arrayBuffers', 'rss'].map(key => [key, round((after[key] - before[key]) / 2 ** 20)]);
console.log(`Repeated renders: retained MiB, ${memory.map(([key, value]) => `${key} ${value}`).join(', ')} (200 runs, forced GC).`);
assert(after.heapUsed - before.heapUsed < 4 * 2 ** 20, 'Retained JavaScript heap exceeded 4 MiB.');
assert(after.arrayBuffers - before.arrayBuffers < 2 * 2 ** 20, 'Retained PCM buffers exceeded 2 MiB.');
