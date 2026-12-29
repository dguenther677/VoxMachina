import { createHash } from 'node:crypto';
import { getPreset, validateVoice } from '../engine/index.js';
import { versionInfo } from '../version.js';

// Input has already passed validateRequest. validateVoice uses definition order.
export function speechKey({ text, presetId, parameters, format }, version = versionInfo) {
  const values = validateVoice(parameters, getPreset(presetId).parameters);
  const fields = [version.apiVersion, version.engineVersion, version.fingerprint, text, format, values];
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}

export class WavCache {
  #entries = new Map();
  #bytes = 0;
  #maxBytes;
  #maxEntries;

  constructor(maxBytes = 16 * 1024 * 1024, maxEntries = 64) {
    this.#maxBytes = maxBytes;
    this.#maxEntries = maxEntries;
  }

  get stats() {
    return { entries: this.#entries.size, bytes: this.#bytes };
  }

  get(key) {
    const wav = this.#entries.get(key);
    if (wav) {
      this.#entries.delete(key);
      this.#entries.set(key, wav);
    }
    return wav;
  }

  put(key, wav) {
    if (wav.byteLength > this.#maxBytes || this.#entries.has(key)) return;
    this.#entries.set(key, wav);
    this.#bytes += wav.byteLength;
    while (this.#entries.size > this.#maxEntries || this.#bytes > this.#maxBytes) {
      const oldest = this.#entries.keys().next().value;
      this.#bytes -= this.#entries.get(oldest).byteLength;
      this.#entries.delete(oldest);
    }
  }

  clear() {
    this.#entries.clear();
    this.#bytes = 0;
  }
}
