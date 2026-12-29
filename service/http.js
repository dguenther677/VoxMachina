import { createServer } from 'node:http';
import { presets } from '../engine/index.js';
import { parameterDescriptors, SynthesisError, validateRequest } from '../synthesis.js';
import { versionInfo } from '../version.js';
import { SpeechQueue } from './queue.js';

const synthesisPath = '/api/v1/synthesize';
const catalog = new Map([
  ['/api/v1/health', { ready: true }],
  ['/api/v1/version', versionInfo],
  ['/api/v1/presets', { presets }],
  ['/api/v1/parameters', { parameters: parameterDescriptors }]
]);
catalog.set('/api/v1', {
  name: 'VoxMachina',
  apiVersion: versionInfo.apiVersion,
  health: '/api/v1/health',
  audioFormats: ['wav'],
  endpoints: [
    ...[...catalog.keys(), '/api/v1'].map(path => ({ method: 'GET', path })),
    { method: 'POST', path: synthesisPath }
  ]
});
const byteLimit = 131072;
const statuses = {
  ORIGIN_DENIED: 403, NOT_FOUND: 404, METHOD_NOT_ALLOWED: 405,
  BODY_TOO_LARGE: 413, TEXT_TOO_LONG: 413, DURATION_LIMIT: 413,
  UNSUPPORTED_MEDIA_TYPE: 415, CANCELLED: 422, ENGINE_FAILURE: 500,
  UNAVAILABLE: 503, OVERLOADED: 503, TIMEOUT: 504
};
const messages = {
  INVALID_REQUEST: 'Invalid request.', ORIGIN_DENIED: 'Origin denied.',
  NOT_FOUND: 'Unknown route.', METHOD_NOT_ALLOWED: 'Method not allowed.',
  BODY_TOO_LARGE: 'Request exceeds 131072 bytes.', UNSUPPORTED_MEDIA_TYPE: 'Expected UTF-8 application/json.',
  CANCELLED: 'Synthesis cancelled.', ENGINE_FAILURE: 'Speech synthesis failed.',
  UNAVAILABLE: 'Service stopping.', OVERLOADED: 'Synthesis queue full.',
  TIMEOUT: 'Request timed out.', INVALID_TEXT: 'Text produced no speech segments.',
  DURATION_LIMIT: 'Planned speech exceeds three minutes.'
};

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

function fail(res, code, message = messages[code]) {
  if (res.destroyed || res.writableEnded) return;
  if (!res.req.complete) res.setHeader('Connection', 'close');
  json(res, statuses[code] ?? 400, { error: { code, message } });
}

function readSpeech(req, res, queue) {
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(req.headers['content-type']) ||
      req.headers['content-encoding']) return fail(res, 'UNSUPPORTED_MEDIA_TYPE');
  if (Number(req.headers['content-length']) > byteLimit) return fail(res, 'BODY_TOO_LARGE');

  const chunks = [];
  let size = 0;
  const timer = setTimeout(() => fail(res, 'TIMEOUT'), 10000);
  res.once('close', () => clearTimeout(timer));
  req.on('data', chunk => {
    if (res.writableEnded || res.destroyed) return;
    size += chunk.length;
    if (size > byteLimit) return fail(res, 'BODY_TOO_LARGE');
    chunks.push(chunk);
  });
  req.on('end', () => {
    clearTimeout(timer);
    if (res.destroyed || res.writableEnded) return;
    let request;
    try {
      const body = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
      request = validateRequest(JSON.parse(body));
    } catch (error) {
      if (error instanceof SynthesisError) return fail(res, error.code, error.message);
      return fail(res, 'INVALID_REQUEST');
    }
    queue.submit(request, res, ({ code, wav }) => {
      if (res.destroyed || res.writableEnded) return;
      if (code) return fail(res, code);
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': wav.byteLength });
      res.end(Buffer.from(wav));
    });
  });
}

export function createService({ deadline = 30000 } = {}) {
  const queue = new SpeechQueue(deadline);
  let stopping = false;
  const server = createServer({ headersTimeout: 10000, requestTimeout: 15000 }, (req, res) => {
    req.on('error', () => res.destroy());
    res.setHeader('Cache-Control', 'no-store');
    const port = req.socket.localPort;
    const address = port === 80 ? '127.0.0.1' : '127.0.0.1:' + port;
    if (stopping) return fail(res, 'UNAVAILABLE');
    const localHost = req.headers.host === address || (port === 80 && req.headers.host === '127.0.0.1:80');
    if (!localHost || (req.headers.origin !== undefined && req.headers.origin !== 'http://' + address) ||
        req.headers['sec-fetch-site'] === 'cross-site') return fail(res, 'ORIGIN_DENIED');
    if (!catalog.has(req.url) && req.url !== synthesisPath) return fail(res, 'NOT_FOUND');
    const method = req.url === synthesisPath ? 'POST' : 'GET';
    if (req.method !== method) {
      res.setHeader('Allow', method);
      return fail(res, 'METHOD_NOT_ALLOWED');
    }
    if (method === 'POST') return readSpeech(req, res, queue);
    if (req.headers['transfer-encoding'] || Number(req.headers['content-length']) > 0) {
      return fail(res, 'INVALID_REQUEST');
    }
    json(res, 200, catalog.get(req.url));
  });
  server.maxConnections = 32;
  server.setTimeout(45000);
  return {
    // Local instrumentation only. No request data or diagnostic route.
    stats() {
      return queue.stats;
    },
    listen(port) {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => {
          server.off('error', reject);
          resolve(server.address().port);
        });
      });
    },
    async close() {
      stopping = true;
      const closed = new Promise(resolve => server.close(resolve));
      const force = setTimeout(() => server.closeAllConnections(), 1000);
      await Promise.all([closed, queue.close()]);
      clearTimeout(force);
    }
  };
}
