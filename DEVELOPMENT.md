# Development record

## Current state

The offline browser workbench and native JavaScript engine are implemented. They share the same 55-symbol German IPA inventory and acoustic renderer, including continuous German text, explicit IPA, direct gestures, 29 adjustable parameters, 24 presets, and Web Audio playback and routing. The repository includes API and parameter documentation, 48 generated WAV files, an offline listening gallery, and reproducible verification.

`npm start` serves the workbench on loopback. Run `npm test` for regression tests, `npm run test:browser` for browser integration, and `npm run verify` for acoustic, stability, throughput, memory, and sample verification. Use `npm run samples` after changing audible synthesis or the listening corpus.

The remaining acceptance work is human evaluation of German intelligibility, perceived preset identity, and audible artifacts. Follow [LISTENING.md](LISTENING.md) and add results here before treating those requirements as verified. Chrome is the browser exercised in this session. Safari and Firefox remain untested. The German front end uses a hand-authored exception list and pronunciation rules, so unfamiliar spellings and ambiguous stress or vowel lengths can be approximated.

## Final automated verification

- `npm test` passed all 17 tests. Coverage includes normalization, word stress and clause contours, every individual IPA target, spectral contrasts, stop closure and release, whispering, coarticulation, all 29 controls, direct frame validation and rapid retuning, independent voices, abort and supersession, and binary WAV format.
- `npm run test:browser` passed using Chrome 158.0.8127.88 on macOS 15.4.1. It used the real local HTTP and Web Audio paths. It exercised user-gesture activation, three input modes, controls and preview, browser persistence and immutability of built-ins, WAV and JSON downloads, file import, routing into an external analyser, stop and natural completion, mobile-width layout, and sample decoding and range delivery. The desktop layout was visually inspected.
- `npm run verify` passed 124 parameter configurations at 16 and 48 kHz, plus a timed direct-gesture sweep for each configuration. It checked nonfinite samples, silence at utterance endpoints, output peaks and signal energy. The highest peak in the phoneme boundary matrix was 0.923558 on a scale where full scale is 1. The filter implementation uses a rotation and radial decay at each sample, so retuning preserves bounded resonator state throughout active gestures.
- All 48 WAV files matched their recorded SHA-256 checksums and freshly synthesized PCM16. Each preset passed signal and differentiation checks on two continuous German sentences plus an isolated vowel for the spectrum and periodicity measurements. The nearest combined profiles were Studio and Opal, with distance 0.265 on the script's dimensionless duration, RMS, crossing-rate and spectral measure.
- Benchmarks ran using Node 21.5 on the target Apple M1 Pro MacBook Pro with 32 GiB RAM. Each measurement rendered 18.39 seconds of German text. Median synchronous speed was 383.37× real time at 16 kHz, 299.26× at 24 kHz, and 175.71× at 48 kHz over three runs per rate. Cooperative 24 kHz synthesis measured 62.89× real time. These measurements cover synthesis and text planning.
- After 200 repeated renders across the preset library, post-GC retained JavaScript heap changed by −0.144 MiB and retained array buffers by 0 MiB. Process resident memory increased by 4.484 MiB in that run. The measurement uses repeated forced GC and an event-loop turn so deferred buffer freeing settles.

### Per-preset measurements

Each row reports duration, peak and RMS for the shared preview utterance, plus RMS for the second German test utterance. These measurements record signal behavior. The listening procedure determines whether people can understand or distinguish the voices.

| Preset | Seconds | Peak | Preview RMS | Second RMS |
| --- | ---: | ---: | ---: | ---: |
| studio | 5.846 | 0.473 | 0.103 | 0.104 |
| basalt | 6.576 | 0.493 | 0.096 | 0.101 |
| reed | 4.986 | 0.483 | 0.11 | 0.11 |
| linden | 5.846 | 0.509 | 0.122 | 0.124 |
| opal | 6.508 | 0.433 | 0.104 | 0.105 |
| copper | 5.402 | 0.569 | 0.151 | 0.135 |
| kite | 5.492 | 0.6 | 0.173 | 0.147 |
| acorn | 6.254 | 0.561 | 0.141 | 0.141 |
| willow | 7.78 | 0.479 | 0.109 | 0.109 |
| vellum | 7.019 | 0.467 | 0.078 | 0.085 |
| relay | 5.757 | 0.497 | 0.094 | 0.099 |
| ratchet | 5.846 | 0.598 | 0.118 | 0.111 |
| terminal | 4.911 | 0.549 | 0.157 | 0.153 |
| parallax | 5.846 | 0.493 | 0.136 | 0.135 |
| vesper | 6.441 | 0.663 | 0.191 | 0.182 |
| tideline | 6.207 | 0.497 | 0.105 | 0.102 |
| grotto | 7.719 | 0.494 | 0.081 | 0.088 |
| bramble | 5.741 | 0.58 | 0.079 | 0.1 |
| goblin | 4.569 | 0.641 | 0.134 | 0.123 |
| spring | 6.076 | 0.816 | 0.238 | 0.168 |
| balloon | 6.282 | 0.751 | 0.195 | 0.17 |
| hush | 6.646 | 0.567 | 0.121 | 0.123 |
| mist | 5.846 | 0.405 | 0.091 | 0.094 |
| ember | 5.846 | 0.456 | 0.082 | 0.088 |

## Development checkpoints

### Baseline

Read `AGENTS.md` and `SPECIFICATION.md` in full. The repository contained documentation and no implementation or prior verification. The local runtime is Node 21.5 and macOS 15.4.1 on arm64. CPU model identification via `sysctl` is unavailable in the sandbox.

### Architecture

Use native JavaScript modules for a language front end, gesture planner, acoustic renderer, voice configuration, and Web Audio transport. The renderer uses computational glottal pulses and noise with time-varying oral, nasal, and turbulence resonators. The browser demo consumes the same public engine API as standalone applications. There is no build or runtime service dependency.

Technical references for the model include [Klatt's source–filter architecture](https://www.fon.hum.uva.nl/david/ma_ssp/doc/Klatt-1980-JAS000971.pdf), [German vowel measurements](https://www.isca-archive.org/eurospeech_1997/heid97_eurospeech.pdf), and the [Saarland German sound inventory](https://www.coli.uni-saarland.de/elaut/sampaDeutsch.htm). Implementation and acoustic targets are original.

### Initial plan

Starting with parameter schema, presets and a German phoneme inventory. Then implement pronunciation, gesture scheduling, audio synthesis and browser transport, followed by the demo and checks. No feature has been verified yet. Planned entry points are `npm start`, `npm test`, `npm run verify`, and the documented listening corpus.

### Linguistic and configuration checkpoint

Implemented 29 documented parameter controls, 24 immutable presets, German IPA targets, IPA parsing, and German normalization and pronunciation with original rules and hand-authored exceptions. Investigated a packaged gruut dictionary and inspected its data. It contains widespread pronunciation inconsistencies and open-source provenance spans multiple sources, so it was excluded from the runtime. No third-party data or code is bundled. A Node smoke command imported the front end and generated a phoneme sequence. Full linguistic checks, planned gesture synthesis and all other acceptance tests are still pending.

### Acoustic engine and API checkpoint

Implemented time-varying phoneme and direct-gesture planning, stress and clause contours, stop closure and release, and computational glottal airflow, voiced/unvoiced oral resonances, nasal coupling and parallel turbulence. Implemented the independent voice API, PCM and WAV output, interruptible cooperative rendering, and Web Audio transport. Node smoke runs rendered a multi-clause German utterance, exercised direct articulation, encoded WAV and observed an AbortError after stop. The browser playback path, quality, per-preset measurements and resource usage remain unverified. Next implement the offline demo, testing and listening assets.

### Browser demo checkpoint

Implemented the browser workbench and local static server. The UI provides text, IPA and JSON articulation input, waveform and IPA diagnostics, 24 presets, parameter controls, private browser storage for custom presets, config JSON transfer, and WAV export. Node parsed both demo and server scripts. Browser execution and verification remain pending. The next steps are the acoustic regression suite, real-browser playback and persistence checks, representative generated samples, and documentation.

### Acoustic tuning checkpoint

Initial spectral measurements found that the first formant dominated high vowels and masked front/back contrasts. Added a narrow computational glottal closure pulse, parallel upper formants, and a nasal antiresonance. The diagnostic script now shows materially stronger upper vowel spectral cues while preserving fricative place differences. Automated assertions and listening results are pending. Hardware was confirmed as a 10-core Apple M1 Pro MacBook Pro with 32 GB RAM. Sandbox denied a local server bind, so the browser integration check needs an approved local-only invocation.

### Browser and pronunciation verification

Headless Chrome 158.0.8127.88 passed the local application test with normal user-gesture audio activation. The test exercised text, IPA, direct frames, playback completion and interruption, output through an external Web Audio analyser, all control bindings, save/duplicate/reload/reset, file import and config/WAV export. Inspected the rendered desktop screenshot. Expanded original common-word pronunciations and added automated German normalization, vowel/consonant contrasts, stress and language-adapter coverage.

## VS-04 service verification

The independent loopback client and Chrome Web Audio test passed, including adapter parity. npm test passed 29 tests, npm run verify passed, and npm run test:browser passed. See [isolated measurements](docs/ai/VS-04.md) for reproduction and the unresolved RSS tail, and [Stage 6e](docs/ai/GameMachine-6e.md) for the application boundary. No game code or integration was added.
