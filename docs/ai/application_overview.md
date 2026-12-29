# Application and VS-04 handoff

The offline German synthesizer uses native ES modules. npm start serves the static workbench on loopback port 4173 (VOXMACHINA_PORT). [demo/app.js](../../demo/app.js) owns DOM controls, browser-local custom voices, file downloads and playback. It configures a Voice, prepares input, synthesizes cooperatively and encodes the retained result on export.

[engine/index.js](../../engine/index.js) owns the same headless path used by [shared synthesis](api-v1.md). German spelling rules and exceptions or explicit IPA produce events. gestures.js plans timed segments or takes direct frames. render.js generates mono PCM and audio.js encodes WAV. Playback alone requires Web Audio.

## Service architecture

The [CLI](../../scripts/service.js) validates the port and handles process signals. The [HTTP server](../../service/http.js) owns loopback routing, header checks, body size, strict decoding, validateRequest, response mapping and connection cleanup. Catalog routes use engine presets, adapter descriptors and versionInfo directly. The [queue](../../service/queue.js) controls two running misses, eight FIFO waiters and deadlines. A fresh [worker](../../service/worker.js) receives a validated object and calls synthesizeWav with a local AbortSignal. It transfers WAV ownership to the HTTP thread. Cancellation discards late results and retains capacity until exit. Single-use workers isolate jobs and add startup cost. See [operating limits and tests](service.md).

## VS-03 additions

[Discovery](api-v1.md#discovery) enumerates routes in memory. The [completed WAV cache](../../service/cache.js) sits after validation and before admission. Workers check the launch fingerprint on misses. The engine, planning and workbench retain the same path. See [measurements](VS-03.md) for the planning decision, capacity and remaining memory questions.

## VS-04 handoff

The [independent client](../../scripts/speech-client.js) discovers the live schema and writes one local WAV. [Browser verification](../../scripts/browser.js) launches it against an ephemeral service, compares the HTTP output to the adapter and passes the bytes to Chrome through its debugging pipe. The server's same-origin policy remains in effect.

The [separate-process profiler](../../scripts/profile-service.js) reads in-process counts through parent/child IPC. No HTTP diagnostic route was added. See [measurements](VS-04.md) for resource behavior, latency and limits.

The [Stage 6e handoff](GameMachine-6e.md) maps the required operations and defines the client boundary. GameMachine owns scheduling, decoded audio and event delivery. Only the service side and standalone consumer have been exercised.
