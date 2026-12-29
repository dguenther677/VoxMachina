// Standalone Node 20+ example. Uses only HTTP and built-ins.
import { writeFile } from 'node:fs/promises';

const port = process.env.VOXMACHINA_SERVICE_PORT ?? '4174';
if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) throw new Error('Invalid service port');
const base = 'http://127.0.0.1:' + port + '/api/v1';

async function request(path, data) {
  const response = await fetch(base + path, {
    redirect: 'error',
    signal: AbortSignal.timeout(data ? 35000 : 3000),
    method: data ? 'POST' : 'GET',
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data && JSON.stringify(data)
  });
  const type = response.headers.get('content-type')?.split(';')[0];
  if (!response.ok) {
    const code = type === 'application/json' ? (await response.json()).error?.code : 'HTTP_FAILURE';
    throw new Error('HTTP ' + response.status + ' ' + code);
  }
  if (type !== (data ? 'audio/wav' : 'application/json')) throw new Error('Unexpected media type');
  return data ? new Uint8Array(await response.arrayBuffer()) : response.json();
}

const [info, health, version, catalog, schema] = await Promise.all(
  ['', '/health', '/version', '/presets', '/parameters'].map(path => request(path))
);
if (!health.ready || info.apiVersion !== 1 || version.apiVersion !== 1 ||
    !info.audioFormats.includes('wav')) throw new Error('Incompatible or unavailable service');
const [file = 'utterance.wav', id = catalog.presets[0]?.id] = process.argv.slice(2);
const preset = catalog.presets.find(item => item.id === id);
if (!preset) throw new Error('Choose an ID from GET /api/v1/presets');
const pitch = schema.parameters.find(field => field.id === 'pitch');
const parameters = pitch ? { pitch: Math.min(pitch.max, preset.parameters.pitch + 1) } : {};
const wav = await request('/synthesize', {
  text: 'Guten Morgen! Wie geht es dir?', presetId: preset.id, parameters, format: 'wav'
});
if (wav.length <= 44 || new DataView(wav.buffer).getUint32(40, true) !== wav.length - 44) {
  throw new Error('Incomplete WAV');
}
await writeFile(file, wav, { flag: 'wx' });
console.log(preset.id, wav.length, 'bytes', version.fingerprint);
