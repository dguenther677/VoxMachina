# Application and VS-01 handoff

The offline German synthesizer uses native JavaScript modules. Run `npm start` for the static workbench on loopback port 4173 (VOXMACHINA_PORT). [demo/app.js](../../demo/app.js) owns DOM controls, JSON frame parsing, browser-local custom voices, playback activation and file downloads. It applies selected values with configure, calls the appropriate synthesize method and passes the retained result to encodeWav.

[engine/index.js](../../engine/index.js) already runs headlessly. Voice owns configuration, job state and a lazy audio transport. German spelling rules and exceptions or explicit IPA produce events. gestures.js plans timed segments or takes direct frames. render.js generates mono PCM and audio.js encodes WAV. Web Audio is needed for playback. No browser storage is loaded by the engine.

## Next package

Reuse the [Node example](operations_and_interfaces.md) with one fresh voice per job. Resolve built-ins from presets, derive descriptors from definitions and validate request keys and values strictly before construction. Compare WAV bytes against the workbench path with identical text, settings, rate and seed. Include defaults and Unicode. Fingerprint engine sources including pronunciation, gesture, renderer, encoder, schema and presets to invalidate cached audio.

The [service proposal](../../prompts/synthesis-service.md) and [client plan](../../prompts/06e-speech-synthesis.md) describe future work. VS-01 still needs a versioned contract, safe error mapping and parity tests. The static server has no synthesis routes. Check port availability with the client before choosing a service default.

Planning runs synchronously and the renderer allocates full PCM even during cooperative synthesis. Bound request bytes before parsing, reject empty sequences, check planned duration plus tail and cap concurrent memory. Use bounded workers and queue for HTTP isolation. Drop disconnected queued jobs and signal running cooperative jobs. A synchronous render blocks its worker until completion unless terminated. Keep raw engine errors private because they can echo input.
