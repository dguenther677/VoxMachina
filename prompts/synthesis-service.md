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
  "presetId": "example-voice",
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
- [ ] Inspect and document the existing input schema, presets, effects, and rendering/export APIs.
- [ ] Extract or reuse a GUI-independent callable synthesis entry point, without changing audible behavior.
- [ ] Specify the versioned API contract, error codes, discovered parameter descriptors, engine fingerprint and supported WAV format.
- [ ] Test representative presets, overrides, validation, Unicode, and output parity against the existing export path.

Acceptance: the same inputs can be rendered through the shared entry point and the original application. If output is stochastic, compare controlled seeds if supported or appropriate signal/format properties instead of assuming byte equality.

### VS-02 — Headless local HTTP service
- [ ] Implement the five endpoints above and a documented local launch/stop command.
- [ ] Validate configuration and incoming requests; enforce loopback binding, resource limits and a bounded worker/queue lifecycle.
- [ ] Return binary audio and structured errors. Test successful synthesis, unknown and malformed input, timeouts, overload, cancellation, and graceful shutdown.
- [ ] Verify that existing GUI operation remains independent.

Acceptance: a local HTTP client can fetch the preset catalog, synthesize a phrase, and save a valid playable WAV without opening VoxMachina's GUI.

### VS-03 — Robustness and performance
- [ ] Measure cold-start, warm synthesis latency, output duration, real-time factor and peak memory for short and longer phrases; do not assume past desktop benchmarks.
- [ ] Verify concurrent requests respect the configured limits and that failed/abandoned requests do not accumulate workers or files.
- [ ] Test service restart, invalid model/resource state, and shutdown while requests are active.
- [ ] Keep all data local and do not introduce new network dependencies.

Acceptance: publish measured results and actual limits on the available hardware. The service remains responsive under the documented bounded workload.

### VS-04 — Client handoff and integrated verification
- [ ] Write an API usage guide with endpoint schemas, example requests, local startup, errors, timeout and cancellation behavior, and troubleshooting.
- [ ] Add a minimal independent client example that discovers presets and renders speech.
- [ ] Run the existing application regression suite and the service suite; verify one generated WAV can be decoded in a standard browser or by the GameMachine client fixture.
- [ ] Confirm the API contract with the GameMachine Stage 6e integration and record any changes.

## Non-goals

No new TTS engine, voice cloning, cloud synthesis, automatic language translation, conversational AI, WebSocket streaming, or replacement of the desktop GUI. Phoneme/viseme timing is not required for this first interface. Do not retrofit unsupported voice controls merely to match the illustrative request.

## Completion record

Record each package separately:
- Implemented scope and changed files
- Automated and manual verification
- Environment, measured performance and resource limits where relevant
- Remaining limitations and handoff
- Status: complete only when acceptance criteria pass
