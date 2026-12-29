import assert from 'node:assert/strict';
import test from 'node:test';
import { createVoice, definitions, encodeWav, getPreset, presets } from '../engine/index.js';
import { parameterDescriptors, synthesizeWav, validateRequest } from '../synthesis.js';
import { versionInfo } from '../version.js';

test('catalog and inclusive fractional validation follow the engine', () => {
  assert.equal(versionInfo.apiVersion, 1);
  assert.match(versionInfo.fingerprint, /^sha256:[a-f0-9]{64}$/);
  assert.deepEqual(parameterDescriptors.map(field => field.id), Object.keys(definitions));
  for (const { id, min, max, default: initial } of parameterDescriptors) {
    const spec = definitions[id];
    assert.deepEqual([min, max, initial], [spec.min, spec.max, spec.initial]);
    for (const value of [min, max, (min + max) / 2]) {
      assert.equal(validateRequest({ text: 'Ja', parameters: { [id]: value } }).parameters[id], value);
    }
    for (const value of [min - 1, max + 1, NaN, Infinity, null, String(initial), true]) {
      assert.throws(() => validateRequest({ text: 'Ja', parameters: { [id]: value } }),
        { code: 'INVALID_PARAMETER' });
    }
  }
  for (const { id } of presets) assert.equal(validateRequest({ text: 'Ja', presetId: id }).presetId, id);
});

test('parallel requests match workbench export and synchronous PCM byte for byte', async () => {
  const cases = [
    { text: 'Guten Morgen!' },
    { text: 'Fünf Grüße aus Köln! 😃', presetId: 'basalt', parameters: { pitch: 110.5, rate: 1.2 }, format: 'wav' },
    { text: 'Wie spät ist es?', presetId: 'spring', parameters: { pause: 0 } }
  ];
  const outputs = await Promise.all(cases.map(request => synthesizeWav(request)));
  for (const [index, request] of cases.entries()) {
    const voice = createVoice();
    voice.configure(getPreset(request.presetId ?? 'studio').parameters);
    voice.configure(request.parameters ?? {});
    const audio = await voice.synthesizeText(request.text);
    assert.deepEqual(outputs[index], encodeWav(audio));
    assert.deepEqual(outputs[index], encodeWav(voice.renderText(request.text)));
    const header = new DataView(outputs[index]);
    assert.deepEqual([20, 22, 34].map(i => header.getUint16(i, true)), [1, 1, 16]);
    assert.equal(header.getUint32(24, true), 24000);
    assert.equal(header.getUint32(40, true), audio.samples.length * 2);
    assert(audio.samples.every(Number.isFinite));
    assert(audio.samples.some(value => value !== 0));
    await voice.dispose();
  }
});

test('invalid input and cancellation produce safe codes', async () => {
  for (const [request, code] of [
    [null, 'INVALID_REQUEST'], [{}, 'INVALID_TEXT'], [{ text: '  ' }, 'INVALID_TEXT'],
    [{ text: '😃' }, 'INVALID_TEXT'], [{ text: '\ud800' }, 'INVALID_TEXT'],
    [{ text: 'a'.repeat(20001) }, 'TEXT_TOO_LONG'],
    [{ text: 'Hallo! '.repeat(400) }, 'DURATION_LIMIT'],
    [{ text: 'Ja', path: 'private' }, 'INVALID_REQUEST'],
    [{ text: 'Ja', format: 'mp3' }, 'UNSUPPORTED_FORMAT'],
    [{ text: 'Ja', presetId: 'private' }, 'UNKNOWN_PRESET'],
    [{ text: 'Ja', parameters: [] }, 'INVALID_REQUEST'],
    [{ text: 'Ja', parameters: { constructor: 1 } }, 'UNKNOWN_PARAMETER']
  ]) {
    await assert.rejects(synthesizeWav(request), error => error.code === code && !error.message.includes('private'));
  }
  const controller = new AbortController();
  const job = synthesizeWav({ text: 'Guten Abend.' }, { signal: controller.signal });
  controller.abort();
  await assert.rejects(job, { code: 'CANCELLED' });
});
