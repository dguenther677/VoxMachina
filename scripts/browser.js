import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createService } from '../service/http.js';
import { synthesizeWav } from '../synthesis.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { exportVoice, presets } from '../engine/index.js';

const chromeCandidates = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
];
const chromePath = process.env.VOXMACHINA_CHROME ?? chromeCandidates.find(existsSync);
if (!chromePath) throw new Error('Set VOXMACHINA_CHROME to the Chrome or Chromium executable.');

const temporary = await mkdtemp(join(tmpdir(), 'voxmachina-browser-'));
const server = spawn(process.execPath, [fileURLToPath(new URL('./serve.js', import.meta.url))], {
  env: { ...process.env, VOXMACHINA_PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit']
});
const browser = spawn(chromePath, ['--headless', '--disable-background-networking', '--disable-gpu',
  '--no-first-run', '--no-default-browser-check', '--remote-debugging-pipe',
  `--user-data-dir=${temporary}`, '--window-size=1280,920', 'about:blank'],
{ stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

const pending = new Map();
const pageErrors = [];
let buffer = '';
let nextId = 0;
const rejectPending = error => {
  for (const entry of pending.values()) entry.reject(error);
  pending.clear();
};
browser.on('error', rejectPending);
browser.on('exit', () => rejectPending(new Error('Chrome exited.')));
browser.stdio[3].on('error', rejectPending);
browser.stdio[4].setEncoding('utf8');
browser.stdio[4].on('data', chunk => {
  buffer += chunk;
  for (let end = buffer.indexOf('\0'); end >= 0; end = buffer.indexOf('\0')) {
    const message = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (message.method === 'Runtime.exceptionThrown') {
      pageErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    }
    const entry = pending.get(message.id);
    if (!entry) continue;
    pending.delete(message.id);
    if (message.error) entry.reject(new Error(message.error.message));
    else entry.resolve(message.result);
  }
});

function command(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Timed out calling ${method}`));
    }, 10000);
    pending.set(id, {
      resolve: value => { clearTimeout(timeout); resolve(value); },
      reject: error => { clearTimeout(timeout); reject(error); }
    });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}

async function until(check, label) {
  const cutoff = Date.now() + 7000;
  let result;
  do {
    result = await check();
    if (result) return result;
    await sleep(45);
  } while (Date.now() < cutoff);
  throw new Error(`Timed out waiting for ${label}.`);
}

try {
  const [line] = await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(([code]) => { throw new Error(`Local server exited (${code}).`); })
  ]);
  const url = String(line).trim().split(' ').at(-1);
  const version = await command('Browser.getVersion');
  const { targetId } = await command('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await command('Target.attachToTarget', { targetId, flatten: true });
  const tab = (method, opts) => command(method, opts, sessionId);
  async function evaluate(expression) {
    const response = await tab('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? expression);
    return response.result.value;
  }
  const get = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const value = (selector, setting) => evaluate(`(() => {
    const element = ${get(selector)}; element.value = ${JSON.stringify(setting)};
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  const click = selector => evaluate(`${get(selector)}.click()`);
  async function trustedClick(selector) {
    const { x, y } = await evaluate(`(() => { const r = ${get(selector)}.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await tab('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await tab('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
  const status = text => until(() => evaluate(`${get('#status')}.textContent === ${JSON.stringify(text)}`), text);

  await tab('Runtime.enable');
  await tab('Page.enable');
  await command('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: temporary });
  await tab('Page.navigate', { url });
  await until(() => evaluate(`${get('#preset')}?.options.length === ${presets.length}`), 'preset list');
  assert.equal(await evaluate('document.querySelectorAll("input[type=range]").length'), 29);
  assert.equal(await evaluate(`${get('#speak')}.disabled`), false);
  assert.equal(await evaluate(`${get('#stop')}.disabled`), true);

  await trustedClick('#speak');
  await status('Playing');
  assert.match(await evaluate(`${get('#audio-meta')}.textContent`), /s · 24 kHz/);
  assert.match(await evaluate(`${get('#phoneme-output')}.textContent`), /m ɔ ʁ/);
  await click('#stop');
  await status('Stopped');
  assert.equal(await evaluate(`${get('#stop')}.disabled`), true);
  await click('#wav');
  const wav = join(temporary, 'voxmachina-speech.wav');
  await until(() => existsSync(wav), 'WAV download');
  assert.equal((await readFile(wav)).toString('ascii', 0, 4), 'RIFF');

  await value('#preset', 'linden');
  assert.equal(await evaluate(`${get('#parameter-pitch')}.valueAsNumber`), 207);
  await value('#parameter-pitch', 260);
  await click('#reset');
  assert.equal(await evaluate(`${get('#parameter-pitch')}.valueAsNumber`), 207);
  await value('#parameter-pitch', 260);
  await click('#save');
  await value('#preset-name', 'Test custom');
  await evaluate(`${get('#save-form')}.requestSubmit()`);
  const stored = await evaluate(`${get('#preset')}.value`);
  assert.match(stored, /^custom-/);
  await click('#duplicate');
  await value('#preset-name', 'Test duplicate');
  await evaluate(`${get('#save-form')}.requestSubmit()`);
  assert.notEqual(await evaluate(`${get('#preset')}.value`), stored);
  await tab('Page.reload');
  await until(() => evaluate(`${get('#preset')}.options.length === ${presets.length + 2}`), 'stored presets');
  await value('#preset', stored);
  assert.equal(await evaluate(`${get('#parameter-pitch')}.valueAsNumber`), 260);
  await value('#preset', 'linden');
  assert.equal(await evaluate(`${get('#parameter-pitch')}.valueAsNumber`), 207);

  const incoming = join(temporary, 'incoming.json');
  await writeFile(incoming, exportVoice({ pitch: 289, tractLength: 13.5 }));
  const { root } = await tab('DOM.getDocument');
  const { nodeId } = await tab('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' });
  await tab('DOM.setFileInputFiles', { nodeId, files: [incoming] });
  await until(() => evaluate(`${get('#parameter-pitch')}.valueAsNumber === 289`), 'imported voice');
  await click('#export');
  const json = join(temporary, 'voxmachina-voice.json');
  await until(() => existsSync(json), 'voice download');
  assert.equal(JSON.parse(await readFile(json, 'utf8')).parameters.tractLength, 13.5);

  await click('[data-mode=phonemes]');
  await value('#speech-input', 'ˈaː t iː');
  await trustedClick('#speak');
  await status('Playing');
  assert.equal(await evaluate(`${get('#phoneme-output')}.textContent`), 'aː t iː');
  await status('Audio ready');
  await click('[data-mode=articulation]');
  await value('#speech-input', '{');
  await trustedClick('#speak');
  await until(() => evaluate(`${get('#status')}.classList.contains('error')`), 'invalid JSON feedback');
  await value('#speech-input', '[{"durationMs":350,"voice":1}]');
  await trustedClick('#speak');
  await status('Playing');
  assert.match(await evaluate(`${get('#phoneme-output')}.textContent`), /1 direct articulation/);
  await status('Audio ready');

  const routed = await evaluate(`(async () => {
    const { createVoice } = await import('./engine/index.js');
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    const silent = context.createGain();
    silent.gain.value = 0;
    analyser.connect(silent).connect(context.destination);
    const voice = createVoice({ context, destination: analyser });
    const data = new Float32Array(analyser.fftSize);
    const start = await voice.play(voice.renderPhonemes('aː aː aː aː'));
    await new Promise(resolve => setTimeout(resolve, 110));
    analyser.getFloatTimeDomainData(data);
    voice.stopPlayback();
    const stopped = voice.state.playback === 'idle';
    await voice.dispose();
    const contextRetained = context.state === 'running';
    await context.close();
    return { start, stopped, contextRetained, peak: Math.max(...data.map(Math.abs)) };
  })()`);
  assert(routed.start && routed.stopped && routed.contextRetained && routed.peak > .01, JSON.stringify(routed));

  await click('[data-mode=text]');
  await trustedClick('#preview');
  await status('Playing');
  await click('#stop');
  if (process.env.VOXMACHINA_SCREENSHOT) {
    const { data } = await tab('Page.captureScreenshot', { format: 'png' });
    await writeFile(process.env.VOXMACHINA_SCREENSHOT, Buffer.from(data, 'base64'));
  }
  await tab('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  assert(await evaluate('document.documentElement.scrollWidth <= innerWidth'));
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".workspace")).gridTemplateColumns.split(" ").length'), 1);
  await tab('Page.navigate', { url: new URL('samples/index.html', url).href });
  await until(() => evaluate('document.querySelectorAll("audio").length === 48'), 'listening gallery');
  assert.equal(await evaluate('document.querySelectorAll("#sample-contrasts details:not([open])").length'), 16);
  const ranged = await evaluate(`(async () => {
    const response = await fetch('preset-studio.wav', { headers: { Range: 'bytes=0-43' } });
    return { status: response.status, text: await response.text() };
  })()`);
  assert.equal(ranged.status, 206);
  assert.match(ranged.text, /^RIFF/);
  const audioFile = await evaluate(`(async () => {
    const element = document.querySelector('#sample-sentences audio');
    element.preload = 'metadata';
    await new Promise((resolve, reject) => {
      element.addEventListener('loadedmetadata', resolve, { once: true });
      element.addEventListener('error', reject, { once: true });
      element.load();
    });
    return element.duration;
  })()`);
  assert(audioFile > 1, 'Generated sample did not decode as audio.');
  // The trusted HTTP client hands bytes to Web Audio without weakening CORS.
  const speech = createService();
  const speechPort = await speech.listen(0);
  try {
    const file = join(temporary, 'service.wav');
    await promisify(execFile)(process.execPath, ['scripts/speech-client.js', file], {
      env: { ...process.env, VOXMACHINA_SERVICE_PORT: String(speechPort) }
    });
    const wav = await readFile(file);
    const expected = await synthesizeWav({
      text: 'Guten Morgen! Wie geht es dir?', presetId: presets[0].id,
      parameters: { pitch: presets[0].parameters.pitch + 1 }
    });
    assert.deepEqual(wav, Buffer.from(expected));
    const decoded = await evaluate(`(async () => {
      const bytes = Uint8Array.from(atob('${wav.toString('base64')}'), ch => ch.charCodeAt(0));
      const context = new OfflineAudioContext(1, 1, 24000);
      const audio = await context.decodeAudioData(bytes.buffer);
      const samples = audio.getChannelData(0);
      return [audio.numberOfChannels, audio.sampleRate, audio.length,
        samples.every(Number.isFinite), samples.some(value => value !== 0)];
    })()`);
    assert.deepEqual(decoded, [1, 24000, (wav.length - 44) / 2, true, true]);
    console.log('HTTP WAV decoded in Web Audio:', decoded[2], 'frames, mono 24000 Hz');
  } finally {
    await speech.close();
  }
  assert.deepEqual(pageErrors, []);
  console.log(`${version.product}: local app, input modes, controls, saved presets, JSON/WAV export, audio routing, natural completion, stop, mobile layout and listening gallery passed.`);
} finally {
  server.kill();
  if (browser.exitCode === null && browser.signalCode === null) {
    browser.kill();
    await Promise.race([once(browser, 'exit'), sleep(2000)]);
  }
  await rm(temporary, { recursive: true, force: true, maxRetries: 3 });
}
