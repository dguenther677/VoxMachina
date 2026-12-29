import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { createService } from '../service/http.js';
import { parameterDescriptors, synthesizeWav } from '../synthesis.js';
import { presets } from '../engine/index.js';
import { versionInfo } from '../version.js';

async function start(t, options) {
  const service = createService(options);
  const port = await service.listen(0);
  t.after(() => service.close());
  return 'http://127.0.0.1:' + port + '/api/v1';
}

function post(base, input, signal) {
  return fetch(base + '/synthesize', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(input), signal
  });
}

async function expectError(pending, status, code) {
  const response = await pending;
  assert.equal(response.status, status);
  const { error } = await response.json();
  assert.equal(error.code, code);
  assert(error.message && !error.message.includes('private'));
  assert.deepEqual(Object.keys(error).sort(), ['code', 'message']);
}

test('loopback catalog and WAV match live engine resources', async t => {
  const base = await start(t);
  for (const [path, expected] of Object.entries({
    health: { ready: true }, version: versionInfo, presets: { presets }, parameters: { parameters: parameterDescriptors }
  })) {
    const response = await fetch(base + '/' + path);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), expected);
  }
  for (const request of [
    { text: 'Guten Morgen!' },
    { text: 'Fünf Grüße aus Köln!', presetId: 'basalt', parameters: { pitch: 110.5, rate: 1.2 }, format: 'wav' }
  ]) {
    const response = await post(base, request);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'audio/wav');
    const wav = await response.arrayBuffer();
    assert.equal(Number(response.headers.get('content-length')), wav.byteLength);
    assert.deepEqual(wav, await synthesizeWav(request));
    assert.equal(new DataView(wav).getUint32(40, true), wav.byteLength - 44);
  }
});

test('HTTP validation and safe engine errors', async t => {
  const base = await start(t);
  await expectError(fetch(base + '/health?x'), 404, 'NOT_FOUND');
  await expectError(fetch(base + '/synthesize'), 405, 'METHOD_NOT_ALLOWED');
  await expectError(fetch(base + '/health', { headers: { Origin: 'https://example.org' } }), 403, 'ORIGIN_DENIED');
  const raw = (body, type = 'application/json') => fetch(base + '/synthesize', {
    method: 'POST', headers: { 'Content-Type': type }, body
  });
  await expectError(raw('{}', 'text/plain'), 415, 'UNSUPPORTED_MEDIA_TYPE');
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(65536));
      controller.enqueue(new Uint8Array(65537));
      controller.close();
    }
  });
  await expectError(fetch(base + '/synthesize', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: stream, duplex: 'half'
  }), 413, 'BODY_TOO_LARGE');
  await expectError(raw('{'), 400, 'INVALID_REQUEST');
  await expectError(raw(Buffer.from([0xff])), 400, 'INVALID_REQUEST');
  await expectError(raw(' '.repeat(131073)), 413, 'BODY_TOO_LARGE');
  await expectError(raw('{"text":"\\ud800"}'), 400, 'INVALID_TEXT');
  for (const [patch, status, code] of [
    [{ text: ' ' }, 400, 'INVALID_TEXT'], [{ text: '😃' }, 400, 'INVALID_TEXT'],
    [{ text: 'a'.repeat(20001) }, 413, 'TEXT_TOO_LONG'],
    [{ text: 'Hallo! '.repeat(400) }, 413, 'DURATION_LIMIT'],
    [{ presetId: 'private' }, 400, 'UNKNOWN_PRESET'],
    [{ parameters: { private: 0 } }, 400, 'UNKNOWN_PARAMETER'],
    [{ parameters: { pitch: 800 } }, 400, 'INVALID_PARAMETER'],
    [{ format: 'mp3' }, 400, 'UNSUPPORTED_FORMAT'],
    [{ path: 'private' }, 400, 'INVALID_REQUEST']
  ]) await expectError(post(base, { text: 'Ja', ...patch }), status, code);
});

test('repeated deadlines release workers and queued jobs', async t => {
  const base = await start(t, { deadline: 1 });
  for (let round = 0; round < 3; round++) {
    await Promise.all(Array.from({ length: 6 }, () =>
      expectError(post(base, { text: 'Guten Morgen!' }), 504, 'TIMEOUT')));
    await sleep(150);
    assert.deepEqual(await (await fetch(base + '/health')).json(), { ready: true });
  }
});

test('full queue rejects excess work and recovers after disconnects', async t => {
  const base = await start(t);
  const controller = new AbortController();
  t.after(() => controller.abort());
  const cached = { text: 'Hallo!' };
  const expected = await (await post(base, cached)).arrayBuffer();
  const long = { text: 'Guten Morgen! '.repeat(80) };
  const jobs = Array.from({ length: 10 }, () => post(base, long, controller.signal).catch(error => error.name));
  await sleep(100);
  assert.deepEqual(await (await fetch(base + '/health')).json(), { ready: true });
  await expectError(post(base, { text: 'Ja' }), 503, 'OVERLOADED');
  assert.deepEqual(await (await post(base, cached)).arrayBuffer(), expected);
  controller.abort();
  assert((await Promise.all(jobs)).every(value => value === 'AbortError'));
  await sleep(150);
  const result = await post(base, { text: 'Ja' }, AbortSignal.timeout(3000));
  assert.equal(result.status, 200);
  await result.arrayBuffer();
});

test('CLI validates ports and joins active and queued work on SIGTERM', async t => {
  const launch = port => spawn(process.execPath, ['scripts/service.js'], {
    env: { ...process.env, VOXMACHINA_SERVICE_PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe']
  });
  assert.equal((await once(launch(65536), 'exit'))[0], 1);
  const base = await start(t);
  const port = new URL(base).port;
  assert.equal((await once(launch(port), 'exit'))[0], 1);
  const other = createService();
  const free = await other.listen(0);
  await other.close();
  const child = launch(free);
  t.after(() => { if (child.exitCode === null) child.kill('SIGKILL'); });
  const exit = once(child, 'exit');
  await Promise.race([once(child.stdout, 'data'), exit.then(() => assert.fail('CLI exited before readiness'))]);
  const url = 'http://127.0.0.1:' + free + '/api/v1';
  const jobs = Array.from({ length: 3 }, () =>
    expectError(post(url, { text: 'Guten Morgen! '.repeat(80) }), 503, 'UNAVAILABLE'));
  await sleep(150);
  child.kill('SIGTERM');
  await Promise.all(jobs);
  assert.deepEqual(await exit, [0, null]);
  await assert.rejects(fetch(url + '/health'));
});

test('discovery lists exact routes and accepts GET only', async t => {
  const base = await start(t);
  const info = await (await fetch(base)).json();
  assert.equal(info.name, 'VoxMachina');
  assert.equal(info.apiVersion, versionInfo.apiVersion);
  assert.deepEqual(info.audioFormats, ['wav']);
  assert.equal(info.health, '/api/v1/health');
  assert.deepEqual(info.endpoints.map(item => item.method + ' ' + item.path).sort(), [
    'GET /api/v1', 'GET /api/v1/health', 'GET /api/v1/parameters', 'GET /api/v1/presets',
    'GET /api/v1/version', 'POST /api/v1/synthesize'
  ]);
  await expectError(fetch(base, { method: 'POST' }), 405, 'METHOD_NOT_ALLOWED');
});

test('isolated worker failures, cache reuse, source drift and restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'speech-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const file of ['package.json', 'engine', 'service', 'version.js', 'synthesis.js']) {
    await cp(new URL('../' + file, import.meta.url), join(dir, file), { recursive: true });
  }
  const moduleUrl = pathToFileURL(join(dir, 'service/http.js')).href;
  const local = await import(moduleUrl);
  const service = local.createService();
  const port = await service.listen(0);
  const base = 'http://127.0.0.1:' + port + '/api/v1';
  const request = { text: 'Hallo!' };
  const path = join(dir, 'engine/render.js');
  const source = await readFile(path, 'utf8');
  try {
    const expected = await synthesizeWav(request);
    assert.deepEqual(await (await post(base, request)).arrayBuffer(), expected);
    await writeFile(path, 'throw new Error("private");');
    assert.deepEqual(await (await post(base, { ...request, parameters: { rate: 1 } })).arrayBuffer(), expected);
    await expectError(post(base, { text: 'Hallo! ' }), 500, 'ENGINE_FAILURE');
    await writeFile(path, source + '\n// revision change\n');
    await expectError(post(base, { text: 'Hallo! ' }), 500, 'ENGINE_FAILURE');
    await writeFile(path, source);
    assert.equal((await post(base, { text: 'Hallo! ' })).status, 200);
  } finally {
    await service.close();
  }
  const restarted = local.createService();
  await restarted.listen(port);
  try {
    await rm(path);
    await expectError(post(base, request), 500, 'ENGINE_FAILURE');
    assert.deepEqual(await (await fetch(base + '/health')).json(), { ready: true });
    const child = spawn(process.execPath, ['service/http.js'], { cwd: dir, stdio: 'ignore' });
    assert.equal((await once(child, 'exit'))[0], 1);
  } finally {
    await restarted.close();
  }
});
