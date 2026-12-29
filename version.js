import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { presets } from './engine/index.js';

const root = new URL('./', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const hash = createHash('sha256');
const sources = readdirSync(new URL('engine/', root)).filter(name => name.endsWith('.js')).sort();
for (const path of ['synthesis.js', ...sources.map(name => 'engine/' + name)]) {
  const bytes = readFileSync(new URL(path, root));
  hash.update(path + ':' + bytes.length + ':').update(bytes);
}
hash.update(JSON.stringify(presets));

export const versionInfo = Object.freeze({
  apiVersion: 1, engineVersion: version, fingerprint: 'sha256:' + hash.digest('hex')
});
