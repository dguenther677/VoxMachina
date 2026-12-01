import assert from 'node:assert/strict';
import test from 'node:test';
import { createVoice, definitions, phonemes } from '../engine/index.js';
import { bandPowers, normalizedSpectrumDistance, pitchCorrelation, signalStats, spectrum } from '../scripts/analysis.js';

const stable = { pitchRange: 0, instability: 0, roughness: 0 };
const dominant = (audio, offset, duration, low, high) => {
  const hz = Array.from({ length: Math.floor((high - low) / 10) + 1 }, (_, index) => low + index * 10);
  const energy = spectrum(audio.samples, audio.sampleRate, offset, duration, hz);
  return hz[energy.indexOf(Math.max(...energy))];
};
const rms = (audio, start, end) => signalStats(audio.samples.subarray(
  Math.round(audio.sampleRate * start), Math.round(audio.sampleRate * end))).rms;

test('every IPA target renders finite non-clipped audio with quiet endpoints', () => {
  const voice = createVoice();
  for (const phone of Object.keys(phonemes)) {
    const { samples } = voice.renderPhonemes([phone]);
    const stats = signalStats(samples);
    assert(stats.peak < .925, phone);
    assert(Math.abs(samples[0]) + Math.abs(samples.at(-1)) < .000001, phone);
    assert(phone === '_' ? stats.peak === 0 : stats.rms > .001, phone);
  }
  assert.equal(voice.renderText('').samples.length, 0);
});

test('front, back, rounded and open vowels have distinguishable resonance cues', () => {
  const voice = createVoice({ parameters: stable });
  const a = voice.renderPhonemes('aː');
  const i = voice.renderPhonemes('iː');
  const u = voice.renderPhonemes('uː');
  const y = voice.renderPhonemes('yː');
  const f1 = audio => dominant(audio, .04, .08, 230, 900);
  assert(f1(a) - f1(i) > 350);
  const f2i = dominant(i, .04, .08, 1800, 2850);
  const f2y = dominant(y, .04, .08, 1420, 2450);
  assert(f2i - f2y > 340, `i F2 ${f2i}, y F2 ${f2y}`);
  const backVowel = bandPowers(u.samples, u.sampleRate, .04, .08);
  const frontVowel = bandPowers(i.samples, i.sampleRate, .04, .08);
  assert(normalizedSpectrumDistance(backVowel, frontVowel) > .5);
  const glide = voice.renderPhonemes('aɪ');
  const initial = bandPowers(glide.samples, glide.sampleRate, .017, .045);
  const final = bandPowers(glide.samples, glide.sampleRate, .108, .045);
  assert(normalizedSpectrumDistance(initial, final) > .45);
});

test('fricative place, nasal murmur, stop closure and affrication have distinct cues', () => {
  const voice = createVoice({ parameters: stable });
  const audio = Object.fromEntries(['s', 'ʃ', 'x', 'p', 'b', 'ts', 'm', 'h'].map(p => [p, voice.renderPhonemes(p)]));
  const bands = ['s', 'ʃ', 'x'].map(p => bandPowers(audio[p].samples, audio[p].sampleRate, .028, .06));
  assert(bands[0][6] / bands[0][4] > 2.2);
  assert(bands[1][4] / bands[1][6] > 5);
  assert(bands[2][2] / bands[2][6] > 6);
  assert(rms(audio.p, .01, .032) < rms(audio.p, .048, .073) * .1);
  assert(rms(audio.b, .015, .034) > rms(audio.p, .015, .034) + .002);
  assert(rms(audio.ts, .081, .114) > rms(audio.p, .081, .114) + .055);
  const m = bandPowers(audio.m.samples, audio.m.sampleRate, .02, .055);
  assert(m[0] / m.reduce((sum, power) => sum + power, 0) > .88);
  assert(pitchCorrelation(audio.m.samples, audio.m.sampleRate, 126, .025, .04) > .80);
  assert(Math.abs(pitchCorrelation(audio.h.samples, audio.h.sampleRate, 126, .015, .04)) < .25);
});

test('pitch, breath, tract length, coarticulation, intensity and prosody have measured effects', () => {
  const voice = createVoice({ parameters: { ...stable, pitch: 122 } });
  const normal = voice.renderPhonemes('aː');
  assert(pitchCorrelation(normal.samples, normal.sampleRate, 122) > .85);
  voice.configure({ pitch: 196 });
  const high = voice.renderPhonemes('aː');
  assert(pitchCorrelation(high.samples, high.sampleRate, 196) > .85);
  assert(pitchCorrelation(high.samples, high.sampleRate, 122) < .6);

  voice.configure({ periodicity: 0, breathiness: .8 });
  const whisper = voice.renderPhonemes('aː');
  assert(Math.abs(pitchCorrelation(whisper.samples, whisper.sampleRate, 196)) < .3);
  assert(signalStats(whisper.samples).rms > .02);

  voice.configure({ ...stable, pitch: 100, periodicity: 1, tractLength: 13, breathiness: .1 });
  const small = voice.renderPhonemes('aː');
  voice.configure({ tractLength: 21 });
  const long = voice.renderPhonemes('aː');
  assert(dominant(small, .04, .08, 300, 1120) - dominant(long, .04, .08, 300, 1120) > 230);

  const utterance = 'aː l iː';
  voice.configure({ coarticulation: 0 });
  const separate = voice.renderPhonemes(utterance);
  voice.configure({ coarticulation: .94 });
  const connected = voice.renderPhonemes(utterance);
  assert.deepEqual(separate.samples.slice(900, 2000), connected.samples.slice(900, 2000));
  assert.notDeepEqual(separate.samples.slice(3300, 3800), connected.samples.slice(3300, 3800));

  voice.configure({ intensity: .4 });
  const soft = voice.renderPhonemes(utterance);
  voice.configure({ intensity: 1.16 });
  const loud = voice.renderPhonemes(utterance);
  assert(signalStats(loud.samples).rms > 2 * signalStats(soft.samples).rms);

  voice.reset();
  const question = voice.renderText('Alles klar?');
  const statement = voice.renderText('Alles klar.');
  assert(question.duration > statement.duration);
  const start = question.sampleRate * .5;
  assert.notDeepEqual(question.samples.slice(start, start + 1400), statement.samples.slice(start, start + 1400));
});

test('each parameter changes output for a representative sentence', () => {
  const text = 'Hallo, fünf Bäume rauschen. Siehst du den grünen Frosch?';
  const base = createVoice().renderText(text);
  for (const [name, spec] of Object.entries(definitions)) {
    const changed = createVoice({ parameters: { [name]: spec.max } }).renderText(text);
    assert(changed.samples.length !== base.samples.length ||
      changed.samples.some((sample, i) => Math.abs(sample - base.samples[i]) > .0001), name);
  }
});

test('direct frames sustain, morph, carry values and reject malformed fields', () => {
  const voice = createVoice({ parameters: stable });
  const frames = [
    { durationMs: 180, voice: 1, formants: [300, 2200, 2850, 3500] },
    { durationMs: 220, formants: [765, 1250, 2480, 3500], pitchScale: 1.6 },
    { durationMs: 80, closure: 1 }
  ];
  const plan = voice.prepareArticulation(frames);
  assert.equal(plan.durationMs, 480);
  assert.equal(plan.segments[2].target.voice, 1);
  assert.equal(plan.segments[2].target.pitchScale, 1.6);
  const audio = voice.renderArticulation(frames);
  const startBands = bandPowers(audio.samples, audio.sampleRate, .012, .04);
  const endBands = bandPowers(audio.samples, audio.sampleRate, .155, .04);
  assert(normalizedSpectrumDistance(startBands, endBands) > .35);
  assert(rms(audio, .432, .47) < rms(audio, .25, .31) * .10);
  assert.throws(() => voice.renderArticulation([{ durationMs: 12, formants: [2, 500] }]), TypeError);
  assert.throws(() => voice.renderArticulation([{ durationMs: NaN }]), TypeError);
  assert.throws(() => voice.renderArticulation([{ durationMs: 20, voice: '1' }]), TypeError);
});

test('retuning and rapid silence transitions stay bounded with a continuous voiced source', () => {
  const voice = createVoice({ parameters: { ...stable, damping: .48, intensity: 1.35, breathiness: 0 } });
  const targets = [[285, 800, 2300, 3200], [1000, 2500, 4500, 6500]];
  const frames = Array.from({ length: 400 }, (_, i) => ({
    durationMs: 2 + i % 4, formants: targets[i % 2], voice: i < 390 ? 1 : 0, gain: i < 390 ? 1 : 0
  }));
  const audio = voice.renderArticulation(frames, { sampleRate: 48000, seed: 33 });
  const stats = signalStats(audio.samples);
  assert(stats.peak < .925 && stats.rms > .005);
  assert(rms(audio, audio.duration - .015, audio.duration) < .001);
});
