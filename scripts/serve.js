import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)).replace(/\/$/, '');
const port = Number(process.env.VOXMACHINA_PORT ?? 4173);
const files = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
  '.json': 'application/json', '.wav': 'audio/wav' };
const publicPath = /^\/(?:index\.html|(?:demo|engine|samples)\/[a-z\d_.-]+)$/i;
function audioRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return Number.isSafeInteger(start) && start <= end ? { start, end } : null;
}

const server = createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? '/index.html' : pathname;
    const path = resolve(root, '.' + relative);
    const extension = relative.match(/\.[a-z]+$/i)?.[0];
    if (!publicPath.test(relative) || !path.startsWith(root + sep) || !Object.hasOwn(files, extension)) {
      response.writeHead(404).end();
      return;
    }
    const file = await stat(path);
    if (!file.isFile()) {
      response.writeHead(404).end();
      return;
    }
    const headers = {
      'Content-Type': files[extension], 'Content-Length': file.size,
      'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache'
    };
    let range;
    if (extension === '.wav') {
      headers['Accept-Ranges'] = 'bytes';
      if (request.headers.range) {
        range = audioRange(request.headers.range, file.size);
        if (!range) {
          response.writeHead(416, { 'Content-Range': `bytes */${file.size}` }).end();
          return;
        }
        headers['Content-Range'] = `bytes ${range.start}-${range.end}/${file.size}`;
        headers['Content-Length'] = range.end - range.start + 1;
      }
    }
    response.writeHead(range ? 206 : 200, headers);
    if (request.method === 'HEAD') response.end();
    else {
      const stream = createReadStream(path, range);
      stream.on('error', () => response.destroy());
      stream.pipe(response);
    }
  } catch (error) {
    response.writeHead(error instanceof URIError ? 400 : error.code === 'ENOENT' ? 404 : 500).end();
  }
});
server.listen(port, '127.0.0.1', () => console.log(`VoxMachina http://127.0.0.1:${server.address().port}/`));
