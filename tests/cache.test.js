import test from 'node:test';
import assert from 'node:assert/strict';
import { speechKey, WavCache } from '../service/cache.js';
import { versionInfo } from '../version.js';
import { getPreset } from '../engine/index.js';
import { validateRequest } from '../synthesis.js';

test('cache identity follows exact text, materialized settings, format and versions', () => {
  const request = validateRequest({ text: 'Grüße!', presetId: 'basalt', parameters: { pitch: 110, rate: 1 } });
  const key = speechKey(request);
  assert.equal(key, speechKey({ ...request, parameters: { rate: 1, pitch: 110 } }));
  assert.equal(key, speechKey({ ...request, presetId: 'studio', parameters: {
    ...getPreset('basalt').parameters, ...request.parameters
  } }));
  for (const patch of [{ text: 'Grüße! ' }, { presetId: 'studio' }, { parameters: {} }, { format: 'future' }]) {
    assert.notEqual(key, speechKey({ ...request, ...patch }));
  }
  for (const field of Object.keys(versionInfo)) {
    assert.notEqual(key, speechKey(request, { ...versionInfo, [field]: 'changed' }));
  }
});

test('LRU enforces both caps, skips oversized buffers and resets accounting', () => {
  const cache = new WavCache(10, 2);
  const a = new ArrayBuffer(4);
  cache.put('a', a);
  cache.put('b', new ArrayBuffer(3));
  assert.equal(cache.get('a'), a);
  cache.put('c', new ArrayBuffer(2));
  assert.equal(cache.get('b'), undefined);
  cache.put('d', new ArrayBuffer(9));
  assert.equal(cache.get('a'), undefined);
  assert.equal(cache.get('c'), undefined);
  cache.put('e', new ArrayBuffer(11));
  assert.equal(cache.get('e'), undefined);
  assert.equal(cache.get('d').byteLength, 9);
  cache.clear();
  assert.equal(cache.get('d'), undefined);
  cache.put('a', a);
  assert.equal(cache.get('a'), a);
});
