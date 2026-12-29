# VoxMachina

VoxMachina is an offline, parametric speech synthesizer for German. The same computational vocal tract and phonation model drives 24 built-in voices and accepts text, IPA, or timed articulation frames. The native JavaScript engine runs independently of the browser workbench.

## Run locally

Use Node.js 20 or newer. From the repository directory, run `npm start` and open [the workbench](http://127.0.0.1:4173/). No installation or build is required. Any local static server that serves the repository files with JavaScript module MIME types can also host the workbench. Set `VOXMACHINA_PORT` to change the bundled server's port.

- Pick a preset, enter German text, and select **Speak**. **Preview voice** uses the current settings with a fixed German phrase.
- Choose **Phonemes** for IPA or **Articulation** for JSON frames. The workbench includes an example of each.
- Expand the four parameter groups to edit a voice. **Reset** restores the selected preset. **Save preset** creates a browser-local copy of a built-in voice or updates a selected custom voice. **Duplicate** always creates another copy.
- **Import JSON** applies a voice file, and **Export JSON** saves the current parameters. **Export WAV** saves the last successful render, including audio whose playback was stopped.
- [Listening samples](http://127.0.0.1:4173/samples/index.html) includes one render for every preset, eight German sentences, and sixteen minimal-pair clips with concealed answers.

## Headless synthesis

Run `npm run service` from the repository root. Check `curl http://127.0.0.1:4174/api/v1` and stop with Ctrl+C. See the [service guide](docs/ai/service.md) for a WAV download, port selection and request limits.

[Performance and reliability measurements](docs/ai/VS-03.md) cover repeated requests, concurrent synthesis, cache limits and disconnects.

With the service running, use `node scripts/speech-client.js preview.wav` in another terminal to discover a voice and save a new WAV. See the [API reference](docs/ai/api-v1.md), [Stage 6e handoff](docs/ai/GameMachine-6e.md) and [integrated verification](docs/ai/VS-04.md).

## Engine API

For strict German text requests and in-memory WAV output, see the [shared synthesis example and v1 contract](docs/ai/api-v1.md).

The [engine guide](docs/ai/README.md) includes complete preset values, validation rules and a runnable Node example.

Import the native ES module `engine/index.js` from a browser app or Node. Playback methods require Web Audio or a compatible injected audio context. All planning, PCM, config, and WAV methods are usable in Node.

```js
import { createVoice, encodeWav } from './engine/index.js';

const announcer = createVoice({ preset: 'linden', parameters: { rate: 0.94 } });
const whisper = createVoice({ preset: 'hush' });
const audio = await announcer.synthesizeText('Guten Morgen! Wie geht es dir?');
const quiet = whisper.renderPhonemes('ˈɡuːtən _ ˈmɔʁɡən');
const wav = encodeWav(audio); // ArrayBuffer, signed 16-bit mono PCM

// In a browser, start or resume audio within a trusted click.
button.addEventListener('click', () => announcer.play(audio));
stopButton.addEventListener('click', () => announcer.stop());
```

| API | Behavior |
| --- | --- |
| `createVoice({preset, parameters, language, context, destination})` | Creates an independent voice. The default preset is `studio` and the default language is German. The options are optional. |
| `voice.parameters`, `configure(patch)`, `reset(preset?)` | Read a copy, apply a patch, or reset to defaults or a named built-in. Invalid numeric fields keep their current values and finite values are clamped to range. |
| `voice.exportConfiguration()`, `loadConfiguration(jsonOrObject)` | Serialize or load a versioned VoxMachina JSON voice. Standalone `exportVoice` and `importVoice` handle the same format. |
| `presets`, `getPreset(id)` | Read built-in preset metadata and complete parameter objects. Entries are immutable and may be passed as configuration or copied with object spread. |
| `voice.renderText / renderPhonemes / renderArticulation(input, options?)` | Render synchronously to mono PCM. Useful for batch processing, Node, or a worker. |
| `voice.synthesizeText / synthesizePhonemes / synthesizeArticulation(input, options?)` | Render cooperatively. A newer synthesis on the same voice cancels its predecessor. Pass an `AbortSignal` as `options.signal` for external cancellation. |
| `voice.prepareText / preparePhonemes / prepareArticulation(input)` | Inspect duration and timed segments before rendering. Text preparation also returns normalized text and a phoneme event sequence. |
| `voice.resumeAudio()`, `play(audio, {context, destination}?)` | Unlock the default audio context, or play generated PCM into the default or an external graph. Playback resolves `true` when started and `false` when interrupted while starting. |
| `voice.state`, `subscribe(listener)` | Inspect synthesis state (`idle` or `synthesizing`), playback state (`idle`, `starting`, or `playing`), and synthesis progress from 0 to 1. Subscriptions return an unsubscribe function. |
| `voice.cancelSynthesis()`, `stopPlayback()`, `stop()`, `dispose()` | Cancel a render, stop output with a short fade, do both, or dispose the voice. External contexts remain owned by the caller. |

Render options include integer `sampleRate` (16,000–48,000 Hz, default 24,000) and integer `seed` for deterministic turbulence and cycle variation. The result is `{samples: Float32Array, sampleRate, duration}`, with duration in seconds. The renderer accepts up to three minutes of planned speech and adds a 28 ms tail to nonempty plans. For longer speech, divide the text into utterances at punctuation. PCM results belong to the caller. The engine retains no render history.

To route into an existing graph, set a voice's default destination to any `AudioNode` from its `AudioContext`, or pass a route per playback call. For example, `createVoice({ context, destination: analyser })` feeds the analyser, which the host can connect further. When synthesizing on an initial browser click, call `resumeAudio()` from the gesture before awaiting rendering.

### Phoneme and articulation input

`phonemes` exposes the IPA inventory. The parser accepts compact or space-delimited IPA and arrays of individual symbols. Use `ˈ` or `ˌ` before a stressed or secondarily stressed syllable, `ː` for length, and `_` (90 ms at default settings) for a pause. Spaces are phoneme separators. Supported affricates and diphthongs accept IPA tie bars and non-syllabic marks. Unsupported phones produce a syntax error.

Timed articulation frames drive the acoustic gesture model directly. The first frame supplies the initial target. Each frame transitions smoothly toward the following frame over its own duration, and the final frame holds its target before the render ends. Omitted values inherit the previous target. Anatomy and phonation still color the result.

```js
const sweep = announcer.renderArticulation([
  { durationMs: 180, formants: [730, 1270, 2490, 3500], voice: 1 },
  { durationMs: 180, formants: [300, 2280, 2910, 3500], pitchScale: 1.2 },
  { durationMs: 130, voice: 0, turbulence: 0.8, noiseHz: 5600, noiseBw: 1900 }
]);
```

| Frame field | Meaning, bounds, and initial value |
| --- | --- |
| `durationMs` | Required. 1–10,000 milliseconds. |
| `formants` | Four frequencies, each in 100–8,600 Hz. Starts at `[470, 1470, 2500, 3500]`. The renderer preserves formant order and bounds frequencies below Nyquist. |
| `voice` | Voiced source and its phonation-dependent airflow, 0–1. Starts at 0. |
| `aspiration` | Diffuse air noise passed through the tract, 0–1. Starts at 0. |
| `turbulence` | Constriction noise, 0–1. Starts at 0. |
| `noiseHz`, `noiseBw` | Turbulence center frequency and bandwidth, 100–10,000 Hz. Start at 2,400 and 1,800 Hz. |
| `nasal` | Nasal coupling of the gesture, 0–1. Starts at 0. |
| `closure` | Oral path obstruction, 0–1. Starts at 0. |
| `gain` | Gesture amplitude, 0–1. Starts at 1. |
| `pitchScale` | Gesture multiplier of voice pitch, 0.2–4. Starts at 1. |

Text adapters implement `phonemize(text)` and return `{ normalized, sequence }`. Each event has `symbol` from the engine inventory, optional `stress` from 0 to 1, optional `word`, `wordStart`, `wordEnd`, and `reduced` metadata. Pause events use `symbol: '_'` and may include `durationMs` and a contour (`statement`, `continuation`, `exclamation`, or `question`). Adding another language that uses the existing inventory requires only an adapter and its data.

## Sound and parameters

The renderer combines a time-varying oral formant cascade, a parallel bank for upper resonances, a nasal pole and antiresonance, and a separate turbulence filter at the point of constriction. The source combines skewed glottal flow, a closure pulse, and generated noise. The gesture planner handles voiced and noise excitation, stop closures and releases, vowel glides, and overlapping tract targets. The engine generates all speech samples from these controls.

See [voice parameters](PARAMETERS.md) for all 29 controls, defaults, ranges and acoustic effects. Extend the built-in collection by adding configuration entries in [presets.js](engine/presets.js). Standalone hosts can also use their own named configuration library.

German pronunciation uses an original exception list and spelling rules. Unseen names, homographs, loanwords, compounds, and ambiguous vowel lengths or stress can be approximated. IPA provides exact control over the available phone sequence and stress markings. The acoustic model targets audible phonetic cues. It produces the characteristic sound of a formant synthesizer.

## Verification

| Command | Coverage |
| --- | --- |
| `npm test` | Loopback HTTP, service lifecycle, shared export parity, German normalization and phone rules, IPA inventory, spectra, phonation, vowel glides, articulation, prosody, parameter effects, independent instances, cancellation, and WAV format. |
| `npm run test:browser` | A real local Chrome session with Web Audio activation, external routing, stop, input modes, controls, persistence, browser file import/export, and listening samples. Set `VOXMACHINA_CHROME` if Chrome is installed at a nonstandard path. |
| `npm run verify` | Two speech samples per preset, pairwise acoustic differences, stability at range extremes, sample checksums, render throughput and repeated-render memory. |
| `npm run samples` | Regenerate the listening WAV files and their manifest using the checked-in engine. |

Measured results and the remaining acceptance checks are in [DEVELOPMENT.md](DEVELOPMENT.md). [LISTENING.md](LISTENING.md) provides the human listening procedure for intelligibility and perceived voice character. No human listening results have been collected.

MIT licensed. See [LICENSE](LICENSE).
