# JavaScript interface

Run from the repository root with Node 20+ using `node --input-type=module` on standard input. This example keeps the WAV in memory.

```js
import { createVoice, encodeWav } from './engine/index.js';
import assert from 'node:assert/strict';

const voice = createVoice({ preset: 'basalt', parameters: { pitch: 110.5 } });
const text = 'Guten Morgen!';
const options = { sampleRate: 24000, seed: 42 };
const plan = voice.prepareText(text);
const audio = await voice.synthesizeText(text, options);
const wav = encodeWav(audio);
assert.deepEqual(audio.samples, voice.renderText(text, options).samples);
assert.equal(audio.samples.length, Math.ceil((plan.durationMs + 28) * 24));
assert.equal(wav.byteLength, 44 + 2 * audio.samples.length);
assert.equal(new DataView(wav).getUint32(24, true), audio.sampleRate);
assert(audio.samples.some(x => x !== 0));
assert(audio.samples.every(Number.isFinite));
assert(voice.renderPhonemes('ˈaː _ mɛ').duration > 0);
assert.equal(voice.renderArticulation([{ durationMs: 100, voice: 1 }]).duration, 0.128);
await voice.dispose();
```

## Input paths

Choose a suffix and prepend prepare, render or synthesize. Preparation returns segments and durationMs. Text and Phonemes add sequence. Text also adds normalized.

| Suffix | Input and transformations |
|---|---|
| Text | German string. normalizeGerman applies NFKC, abbreviation and acronym rules, lowercasing, dates, times, German numbers, %, € and & expansions. german.phonemize tokenizes letters and punctuation, applies exceptions or spelling rules, reduces weak words and assigns pauses and contours. Unsupported characters may disappear. Names and ambiguous spellings can yield approximate pronunciations. |
| Phonemes | parsePhonemes joins arrays with spaces or accepts a string. NFC, colon to ː, selected diacritics stripped, longest symbol or alias first. Spaces separate phones. ˈ and ˌ set next vowel stress to 1 and 0.55. _ clears pending stress and supplies 90 ms before scaling. See phonemes for the inventory. |
| Articulation | JavaScript array of inherited targets. Initial formants in Hz are [470,1470,2500,3500], noiseHz 2400, noiseBw 1800, gain and pitchScale 1, remaining scalar fields zero. Supply durationMs on every frame. Set voice or noise excitation for audible output. See [field definitions](../../README.md#phoneme-and-articulation-input). |

## Output and lifecycle

render methods run synchronously. synthesize methods return promises and yield about every 100 ms of generated audio. Only the cooperative path checks options.signal. A replacement cancels the previous job after successful preparation. See the [API table](../../README.md#engine-api) for state, subscriptions, playback and disposal.

Options default to sampleRate 24000 Hz (integer 16000–48000) and seed 0x79451d (integer converted to unsigned 32 bits, zero maps to 0x983f5b2d). Nonempty plans append 28 ms before rounding sample count up. Duration in seconds equals samples.length / sampleRate. encodeWav takes mono Float32Array samples and positive integer sampleRate. It replaces nonfinite samples with zero, clips to ±1 and returns an ArrayBuffer with a 44-byte RIFF/WAVE header and signed little-endian 16-bit mono PCM. Use audio/wav for downloads.
