# VoxMachina — Local Synthesis Service

## Objective

Expose VoxMachina's existing offline speech synthesizer through a small, versioned HTTP API. The service must run independently of the desktop GUI and be usable by GameMachine, future local AI agents, and other local applications. Preserve the existing standalone application and its synthesis sound, presets, parameters, effects, and WAV export.

This is a proposal for a new interface, not a description of an already implemented API. The existing VoxMachina source and documentation are authoritative for actual parameter names, ranges, preset identifiers, sample formats, and synthesis behavior.

## Agent instructions

Read the repository's AGENTS.md (if present), README, existing synthesis/export code, tests, and docs/ai/ before implementation. Determine the real entry point, runtime, and parameter schema. Do not invent a second synthesizer or duplicate the preset definitions. Reuse the same validated synthesis pipeline for the GUI and service.

Work through VS-01 to VS-04 sequentially. Complete only the requested package, test it, and record results and limitations in this document. Do not commit unless explicitly requested.

## Architecture

- VoxMachina remains the owner of text-to-speech synthesis and the authoritative voice parameter schema.
- The HTTP service is a headless, separately startable local process using the existing project's language/runtime.
- Clients do not require the GUI to be running. Do not start a GUI from service requests.
- Default bind address is loopback only (127.0.0.1). Make the port configurable; document a non-conflicting default after inspecting the project and GameMachine.
- No cloud service, external credentials, external TTS dependency, or telemetry is required.
- Do not let a request select arbitrary filesystem paths, execute commands, install models, or mutate presets.
- Use bounded input size, synthesis duration or output size, concurrency, and a bounded queue. Document actual limits and how requests are rejected or cancelled.
- Perform synthesis outside the HTTP request-handling thread/event loop where necessary; shutdown must release workers, queued requests, and temporary resources.
- Browser access is not required: GameMachine's local backend is the client. Do not grant wildcard CORS access. Validate browser origins or reject cross-origin browser requests; require JSON for synthesis. No public/network exposure by default.
- Keep ordinary diagnostics useful without logging user text or generated speech by default.

## HTTP contract, v1

The following proposed paths establish the shared contract. Freeze the exact success and error schemas in a checked-in API reference; any necessary changes must be reflected in the GameMachine integration specification before proceeding.

| Method and path | Purpose |
| --- | --- |
| GET /api/v1/health | Availability and readiness, without running synthesis |
| GET /api/v1/version | API version, engine version and revision/fingerprint of synthesis resources |
| GET /api/v1/presets | Stable preset identifiers and human-readable names, with optional metadata |
| GET /api/v1/parameters | Authoritative supported parameter descriptors, including types and validation bounds |
| POST /api/v1/synthesize | Render one utterance and return the resulting audio |

Example request (preset ID is illustrative, not an existing preset assertion):

```json
{
  "text": "Guten Morgen! Ich gehe jetzt in die Küche.",
  "presetId": "studio",
  "parameters": {},
  "format": "wav"
}
```

- Validate nonempty text, length and encoding; support Unicode and the languages already supported by VoxMachina. Do not promise new languages.
- Resolve a stable preset and apply only supported typed overrides. Validate rather than silently accepting unknown properties. Keep default resolution consistent with the desktop application.
- Return a successful response as binary WAV with the correct Content-Type and a documented PCM encoding supported by Web Audio. Report synthesis errors using structured JSON and meaningful HTTP status codes.
- The parameter descriptor endpoint should expose stable IDs, types, defaults where meaningful, ranges, allowed values and optional labels/units based on the real engine schema.
- Return a stable error code and a safe message; distinguish malformed input, unsupported preset/parameter, overload, timeout, cancellation and engine failures. Never expose an absolute private file path or a stack trace in client-facing output.
- One HTTP call per utterance is sufficient for the first release. No WebSocket or streaming protocol is required. Requests and decoding must be asynchronous at the client.
- Define cancellation explicitly: a disconnected client must not keep an abandoned request in the queue; if a running synthesis cannot be interrupted safely, bound it and discard its result. Do not claim a request was cancelled if computation continues.
- Version the API separately from the synthesizer. Resource fingerprints must change when effective preset/materialized synthesis behavior changes so a client can invalidate cached utterances.

## Packages

### VS-01 — Shared synthesis interface and API contract
- [x] Inspect and document the existing input schema, presets, effects, and rendering/export APIs.
- [x] Extract or reuse a GUI-independent callable synthesis entry point, without changing audible behavior.
- [x] Specify the versioned API contract, error codes, discovered parameter descriptors, engine fingerprint and supported WAV format.
- [x] Test representative presets, overrides, validation, Unicode, and output parity against the existing export path.

Acceptance: the same inputs can be rendered through the shared entry point and the original application. If output is stochastic, compare controlled seeds if supported or appropriate signal/format properties instead of assuming byte equality.

### VS-02 — Headless local HTTP service
- [x] Implement the five endpoints above and a documented local launch/stop command.
- [x] Validate configuration and incoming requests; enforce loopback binding, resource limits and a bounded worker/queue lifecycle.
- [x] Return binary audio and structured errors. Test successful synthesis, unknown and malformed input, timeouts, overload, cancellation, and graceful shutdown.
- [x] Verify that existing GUI operation remains independent.

Acceptance: a local HTTP client can fetch the preset catalog, synthesize a phrase, and save a valid playable WAV without opening VoxMachina's GUI.

### VS-03 — Robustness and performance
- [x] Measure cold-start, warm synthesis latency, output duration, real-time factor and peak memory for short and longer phrases; do not assume past desktop benchmarks.
- [x] Verify concurrent requests respect the configured limits and that failed/abandoned requests do not accumulate workers or files.
- [x] Test service restart, invalid model/resource state, and shutdown while requests are active.
- [x] Keep all data local and do not introduce new network dependencies.

Acceptance: publish measured results and actual limits on the available hardware. The service remains responsive under the documented bounded workload.

### VS-04 — Client handoff and integrated verification
- [x] Write an API usage guide with endpoint schemas, example requests, local startup, errors, timeout and cancellation behavior, and troubleshooting.
- [x] Add a minimal independent client example that discovers presets and renders speech.
- [x] Run the existing application regression suite and the service suite; verify one generated WAV can be decoded in a standard browser or by the GameMachine client fixture.
- [x] Confirm the API contract with the GameMachine Stage 6e integration and record any changes.

## Non-goals

No new TTS engine, voice cloning, cloud synthesis, automatic language translation, conversational AI, WebSocket streaming, or replacement of the desktop GUI. Phoneme/viseme timing is not required for this first interface. Do not retrofit unsupported voice controls merely to match the illustrative request.

## Completion record

Record each package separately:
- Implemented scope and changed files
- Automated and manual verification
- Environment, measured performance and resource limits where relevant
- Remaining limitations and handoff
- Status: complete only when acceptance criteria pass


### VS-01 complete

Reused Voice preparation, cooperative synthesis and encodeWav in synthesis.js. Added strict JSON validation, runtime descriptors, version.js fingerprint, tests/synthesis.test.js and the [v1 reference](../docs/ai/api-v1.md). Updated the README and [architecture handoff](../docs/ai/application_overview.md). Existing engine and GUI sources are unchanged.

Node v21.5.0 passed npm test (20 tests), npm run verify and npm run test:browser (Chrome 159). Default Studio, Basalt and Spring requests matched synchronous and cooperative WAV output byte for byte in Node. Browser checks exercised export independently. The reference example produced 180212 bytes. Reproduce focused checks with node --test tests/synthesis.test.js.

Planning runs twice as in the GUI. Cancellation requires cooperative yields. VS-02 owns the HTTP transport, bounds, worker lifecycle and transport-level verification.

### VS-02 complete

Added scripts/service.js, service/{http,queue,worker}.js, package launch script, tests/service.test.js, [run guide](../docs/ai/service.md), updated API reference, indexes and [VS-03 handoff](../docs/ai/application_overview.md). Start with `npm run service` on 127.0.0.1:4174 and stop with Ctrl+C. Port 4174 was free during verification and distinct from workbench 4173 and GameMachine preview/dev 4173/5173.

Node v21.5.0 passed npm test (25 tests) and npm run test:browser. Actual HTTP requests covered all endpoints, malformed and unsupported requests, byte equality to the shared adapter with default and overridden voices, timeout with a shortened test deadline, saturation, disconnect recovery, invalid and busy ports and SIGTERM with queued and running work. A separate default-port run saved the guide response to a temporary file. Python wave decoded all 39039 mono 16-bit frames at 24000 Hz. Ctrl+C exited cleanly.

Two concurrent workers, eight waiters, 30 seconds per admitted job, 128 KiB request body. One fresh worker per utterance. Sustained resource use, performance, restart and fault injection remain for VS-03. No client changes.

### VS-03 complete

Implemented GET /api/v1 discovery, a process-local 64-entry and 16 MiB WAV LRU and worker fingerprint checks. Updated service/http.js, queue.js and worker.js, added service/cache.js, tests/cache.test.js and scripts/bench-service.js and extended tests/service.test.js. See [measurements](../docs/ai/VS-03.md), [cache policy](../docs/ai/service.md), [v1 discovery](../docs/ai/api-v1.md) and [VS-04 handoff](../docs/ai/application_overview.md).

Apple M1 Pro, Node 21.5.0. npm test passed 29 tests and npm run test:browser passed. Loopback measurements found 67.28 to 1.31 ms short repeat median and 531.42 to 2.49 ms concurrent long repeat median. Two workers maximum and zero after drain. Isolated CLI tests completed 4800 warm requests and 120 disconnects with stable descriptor counts. RSS rose during testing. Long-term memory stability remains unproven. Retained duplicate planning because the measured extra pass cost less than 0.1% of uncached HTTP latency. No new dependencies, external requests or engine changes. Next package is VS-04.

### VS-04 complete — integrated verification

Added the [standalone consumer](../scripts/speech-client.js), extended scripts/browser.js with loopback export parity and Chrome Web Audio decoding, and added scripts/profile-service.js with aggregate-only inspection in service/cache.js, queue.js and http.js. See [measurements and remaining limits](../docs/ai/VS-04.md), [samples](../docs/ai/VS-04-samples.csv), [usage and troubleshooting](../docs/ai/service.md), [API reference](../docs/ai/api-v1.md) and [GameMachine Stage 6e handoff](../docs/ai/GameMachine-6e.md).

On Apple M1 Pro, Node 21.5.0, npm test passed 29 tests. npm run verify and npm run test:browser passed. The independent HTTP client discovered the catalogs, saved a WAV and Chrome decoded mono 24 kHz PCM. All five Stage 6e routes and request fields match the supplied consumer specification. Discovery remains additive. No wire changes or GameMachine implementation.

48 sequential uncached short requests measured 112.25 ms upper-middle and 135.69 ms p95. Disconnects reproduced RSS growth with one unchanging cached WAV. Workers, waiting jobs and sockets drained. Cache release reduced external memory by the payload size. RSS growth slowed during 1152 consecutive large misses, with no established long-term plateau. No confirmed accumulating resource required a production fix. Retain the current worker and synthesis paths. Next verification on the client side belongs to Stage 6e. For server follow-up, profile native allocations over a longer fixed workload if RSS keeps climbing.
