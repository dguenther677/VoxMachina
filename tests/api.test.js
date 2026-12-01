import assert from 'node:assert/strict';
import test from 'node:test';
import { createVoice, defaultVoice, definitions, encodeWav, exportVoice, getPreset, importVoice, presets, validateVoice } from '../engine/index.js';

test('voice configuration and built-in presets remain independent', () => {
  const a = createVoice();
  const b = createVoice({ preset: 'linden' });
  assert.equal(presets.length, new Set(presets.map(item => item.id)).size);
  assert(presets.length >= 20);
  for (const { id, name, category, description, parameters } of presets) {
    for (const string of [id, name, category, description]) assert(string.length > 0);
    assert.deepEqual(parameters, validateVoice(parameters));
    assert.deepEqual(Object.keys(parameters), Object.keys(definitions));
    assert(Object.isFrozen(parameters));
  }
  assert.throws(() => getPreset('missing'), RangeError);
  const old = b.renderPhonemes('aː').samples;
  const fromGetter = a.parameters;
  fromGetter.pitch = 200;
  assert.equal(a.parameters.pitch, defaultVoice.pitch);
  a.configure({ pitch: 320, damping: 1.4 });
  assert.equal(a.parameters.pitch, 320);
  assert.equal(b.parameters.pitch, 207);
  assert.deepEqual(b.renderPhonemes('aː').samples, old);
  assert.equal(getPreset('studio').parameters.pitch, defaultVoice.pitch);
  assert.deepEqual(a.reset('linden'), b.parameters);
});

test('serialized configurations round trip and invalid parameter input is bounded', () => {
  const voice = createVoice({ preset: 'grotto' });
  const result = voice.configure({ pitch: Infinity, intensity: NaN, damping: -500, rate: 500, noise: '1.2', alien: 42 });
  assert.equal(result.pitch, 65);
  assert.equal(result.intensity, defaultVoice.intensity);
  assert.equal(result.noise, defaultVoice.noise);
  assert.equal(result.damping, definitions.damping.min);
  assert.equal(result.rate, definitions.rate.max);
  assert(!Object.hasOwn(result, 'alien'));
  assert.deepEqual(importVoice(voice.exportConfiguration()), result);
  assert.deepEqual(voice.loadConfiguration(JSON.parse(exportVoice({ pitch: 205 }))), { ...defaultVoice, pitch: 205 });
  assert.throws(() => voice.loadConfiguration('{"format":"voxmachina.voice","version":2}'), TypeError);
  assert.throws(() => voice.loadConfiguration('{"format":"voxmachina.voice","version":1,"parameters":[]}'), TypeError);
  assert.throws(() => voice.configure([]), TypeError);
});

test('synchronous and cooperative synthesis yield identical PCM, including concurrently configured voices', async () => {
  const a = createVoice({ preset: 'copper' });
  const b = createVoice({ preset: 'relay' });
  const options = { sampleRate: 32000, seed: 33 };
  const expectedA = a.renderText('Ich höre zwei Stimmen.', options);
  const expectedB = b.renderPhonemes('aː ˈm aɪ', options);
  const states = [];
  const unsubscribe = a.subscribe(state => states.push(state));
  const pendingA = a.synthesizeText('Ich höre zwei Stimmen.', options);
  const pendingB = b.synthesizePhonemes('aː ˈm aɪ', options);
  a.configure({ pitch: 100 });
  const [actualA, actualB] = await Promise.all([pendingA, pendingB]);
  assert.deepEqual(actualA.samples, expectedA.samples);
  assert.deepEqual(actualB.samples, expectedB.samples);
  assert.equal(actualA.duration, actualA.samples.length / actualA.sampleRate);
  assert(states.some(state => state.synthesis === 'synthesizing' && state.progress > 0 && state.progress < 1));
  assert.deepEqual(a.state, { synthesis: 'idle', playback: 'idle', progress: 1 });
  unsubscribe();
  assert.throws(() => a.renderText('Hallo', { sampleRate: 23999.5 }), RangeError);
  assert.throws(() => a.renderPhonemes('aː', { seed: NaN }), TypeError);
  assert.throws(() => a.renderArticulation(Array.from({ length: 19 }, () => ({ durationMs: 10000 }))), RangeError);
});

test('stop, AbortSignal, superseding synthesis and disposal leave synthesis state consistent', async () => {
  const voice = createVoice();
  const sentence = 'Eine lange Aussage mit vielen verschiedenen Lauten. '.repeat(5);
  const synthesis = voice.synthesizeText(sentence);
  voice.stop();
  await assert.rejects(synthesis, { name: 'AbortError' });
  assert.equal(voice.state.synthesis, 'idle');
  let cancel;
  const progressed = new Promise(resolve => { cancel = resolve; });
  const unsubscribe = voice.subscribe(state => {
    if (state.synthesis === 'synthesizing' && state.progress > 0) cancel();
  });
  const controller = new AbortController();
  const pending = voice.synthesizeText(sentence, { signal: controller.signal });
  await progressed;
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  unsubscribe();

  const superseded = voice.synthesizeText(sentence);
  const winner = voice.synthesizePhonemes('iː');
  await assert.rejects(superseded, { name: 'AbortError' });
  assert((await winner).samples.length > 0);
  assert.equal(voice.state.progress, 1);
  await voice.dispose();
  await voice.dispose();
  assert.throws(() => voice.renderText('Hallo'), /disposed/);
});

test('WAV encodes little-endian 16-bit mono PCM, including empty and bounded samples', () => {
  const audio = { samples: new Float32Array([-1, -.5, 0, .5, 1, NaN, 2]), sampleRate: 24000 };
  const wav = new DataView(encodeWav(audio));
  const text = (offset, length) => String.fromCharCode(...new Uint8Array(wav.buffer, offset, length));
  assert.equal(text(0, 4), 'RIFF');
  assert.equal(text(8, 8), 'WAVEfmt ');
  assert.equal(text(36, 4), 'data');
  assert.equal(wav.getUint32(4, true), 50);
  assert.equal(wav.getUint16(22, true), 1);
  assert.equal(wav.getUint32(24, true), 24000);
  assert.equal(wav.getUint16(34, true), 16);
  assert.equal(wav.getUint32(40, true), 14);
  assert.deepEqual(Array.from({ length: 7 }, (_, index) => wav.getInt16(44 + index * 2, true)),
    [-32768, -16384, 0, 16384, 32767, 0, 32767]);
  assert.equal(encodeWav(createVoice().renderText('')).byteLength, 44);
});
