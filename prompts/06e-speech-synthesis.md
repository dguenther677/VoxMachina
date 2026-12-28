# GameMachine — Stage 6e: Speech Synthesis and Speaking Entities

## Objective

Integrate the independent local VoxMachina speech service into GameMachine. Any authored Entity instance may speak dynamically synthesized text through its Particle System's speech configuration. Speech is a first-class Event Network capability rather than a separate game-specific script.

The initial use case is Dollhouse: original articulated stick figures can greet each other, respond to viewer commands, speak during an interaction and resume their activity when speech finishes. Build a reusable engine feature, not Dollhouse-specific logic.

## Agent instructions

Read AGENTS.md, UI.md, README, the existing audio, Event Network, participant, binding, preview and authoring-history implementation, and the VoxMachina service API reference. Preserve previously verified functionality and existing game resources.

Use the current source, not historical assumptions, for actual schemas and APIs. Implement sequentially in small packages; stop after the requested package. Update this checklist with evidence, limitations and the next handoff. No commits unless requested.

VoxMachina must remain a separate application. Do not copy its synthesis engine into GameMachine or create a substitute speech synthesizer. A mock HTTP fixture is permitted for automated testing but must not be described as real synthesis.

## Architecture

```
Event Network (Speak Text effect)
    → typed speech request, resolved Entity target / participant context
    → game-world speech runtime
    → application-level Speech Manager
    → GameMachine local server (trusted proxy)
    → VoxMachina local HTTP API
    ← binary WAV
    → existing audio playback / spatialization / game mixer
    → deferred Speech Started / Completed / Failed occurrences
    → Event Network
```

- VoxMachina generates audio; GameMachine owns gameplay, playback, animation and event timing.
- The application-level Speech Manager holds the connection settings, availability, catalog, request scheduling and bounded decoded-audio cache; it must not be recreated with each game.
- Every world/session owns its own active utterances, pending requests, queues and event subscriptions. Preview and official sessions remain isolated.
- The trusted local backend is the HTTP client, not arbitrary scripts in game files. Restrict service addresses to loopback by default. Validate the configured endpoint and never let a game definition supply an arbitrary URL or a path. Avoid exposing a generic proxy. Check the existing server security conventions.
- Reuse the existing logical 60 Hz simulation and deferred delivery. HTTP and decode completion must never mutate world state directly from an asynchronous callback. Apply accepted results at the logical tick boundary and in the documented order; validate world and instance identity again.
- Externally measured synthesis latency is nondeterministic; deterministic playback and event execution after audio becomes ready do not imply identical cross-run synthesis-ready ticks.
- No dependency on Gemma/Ollama for this stage. Future local AI may supply plain text and approved target references through the same validated interface.

## Service contract

Implement a typed adapter to the actual versioned VoxMachina interface. The companion VoxMachina task defines the proposed endpoints:

- GET /api/v1/health
- GET /api/v1/version
- GET /api/v1/presets
- GET /api/v1/parameters
- POST /api/v1/synthesize (JSON text, presetId, parameters, format; returns WAV)

Agree on the final wire format before integrating. Discover actual presets and descriptors from the service. No invented parameter lists or hardcoded voice presets. Missing or incompatible presets must remain visible for repair, including while the service is offline.

## Application UI

Add a movable and resizable Speech Manager window, consistent with UI.md and the Twitch/Music Manager patterns. Make it accessible from the Game Library, Editor and Present administrative controls. Persist geometry and disclosure preferences, not transient runtime queues.

Initial controls:
- Local service address, connection status, API/engine version, Refresh/Test connection.
- Available voice presets and schema metadata.
- Typed preview text, preset and voice overrides, Preview/Stop.
- Bounded queue and cache diagnostics, recent errors and status, without persisting user text by default.
- Preview uses the application Master Volume and appropriate audition routing; it never emits gameplay occurrences.

Keep the UI compact, keyboard accessible, and independently scrollable. The larger UI redesign remains out of scope.

## Particle System authoring

Add named speech definitions to a Particle System, analogous to named audio definitions. Multiple speech definitions may be used for different roles, with stable IDs. Each runtime Entity instance has independent speech playback and queue state.

A definition specifies:
- Voice preset ID and optional typed parameter overrides using the service descriptors.
- Volume, spatial/non-spatial playback, distance attenuation and existing supported playback controls.
- Concurrency policy for repeated requests on the same instance: Queue, Interrupt, or Ignore; document semantics and queue limits.
- Optional output routing/reverb sends using the existing audio-definition/mixer conventions when compatible.
- Optional authored character animation is not embedded in synthesis; the Event Network will connect Speech Started and Completed to animation.

Use existing stable reference handling, Undo/Redo, dependency review, explicit Save, Preview synchronization and saved-definition official-session startup. Preserve game files lacking speech definitions. A service outage must not prevent authoring or opening a game.

## Event Network

### Effects

**Speak Text**
- Select a Particle System, speech definition, and existing instance targeting mode.
- Text source: Fixed Text or a typed text value from the originating Event Context, when available. Resolve text before dispatch. Start with explicit fields already exposed by the runtime (e.g. original chat message text); no arbitrary expressions, evaluation or remote text fetch.
- Global and Participant scopes follow the existing target resolver. Event-related targets act only on the correct Entity instance; All Matching Instances is explicit.
- Each utterance receives its own runtime request ID and retains the initiating context. Repeated actions follow the speech definition's queue policy. A single target must never inadvertently start a collective voice.

**Stop Speech**
- Select a speech definition and the same target modes. Cancel that target's pending synthesis, queue and active playback as configured. Do not stop unrelated instances.
- Natural completion is not emitted for explicit stops, interruptions, discarded requests or teardown.

### Sources

| Source | Meaning |
| --- | --- |
| Speech Started | Audio has logically begun playback, not merely been requested or synthesized. |
| Speech Completed | A naturally finished utterance; exactly once per originating instance and request. |
| Speech Failed | A terminal, actionable failure for an accepted utterance, e.g. unavailable service, failed synthesis or decoding. |

Sources can filter the originating system and speech definition as applicable. Preserve the existing occurrence context (participant, runtime system, instance reference and world position) and add speech definition/request identity and safe error information as appropriate. Never leak diagnostic-only private data into unrelated contexts.

- Deliver all source occurrences through the existing deferred Event Network queue.
- Ignore/cancel results from removed entities, replaced worlds, or expired/invalid requests. Never emit a late event into a new session.
- Pausing the world pauses logical playback and event execution. Ready results may be bounded and held until resume; the world must not accumulate unbounded completed requests.
- Browser mute must not stop logical timing. Reuse existing browser-activation and audio completion conventions, document deviations. Actual audible output depends on the browser being unlocked.
- Reset and session teardown cancel pending work, clear playback and release per-world resources. Editor–Present transitions preserve active sessions and speaking state.

## Audio and caching

- Decode returned WAV with the existing audio context/buffer pipeline. Do not add a competing spatial listener or a second game mixer.
- Playback follows the Entity's world position, even while walking along a baked navigation route. Respect existing world mixer, sends, Master Volume and teardown behavior.
- Reuse cached immutable decoded buffers, not playing source nodes. Cache key includes exact text, canonical effective preset/parameter values, output format and service engine/resource fingerprint. If synthesis is intentionally randomized and reproducibility matters, include any supported seed or bypass reuse.
- Bound cache bytes and entries, synthesis requests, pending playback queues, decoded audio duration and concurrent voices. Set and document measured conservative defaults. Coalesce identical in-flight requests only if intentional semantics are preserved; never make unrelated targets share playback state.
- Keep cache in application memory initially; optional persistent storage and permanent Speech Asset export are outside scope.
- For oversized or failed responses, report a safe diagnostic and leave the world usable.
- Treat Twitch text and future AI output as untrusted data. Apply lengths, request and command-rate limits. Do not interpret text as code, file paths or URLs. A source must explicitly opt in to speaking viewer text; existing participant/cooldown and moderation flows remain authoritative.

## Character animation and dialogue

A first natural speaking animation needs no new rig or lip-sync engine. A character may contain a Mouth object or morph target. Use the existing animation system to play a small periodic mouth motion while speaking and stop/restore it when the utterance ends or fails.

Example network for a Dollhouse resident:

```text
Navigation Arrived
    → Speak Text (event-related resident, "Hallo! Schön, dass du da bist.")

Speech Started (resident greeting)
    → Play Animation (Mouth Talk, event-related instance)

Speech Completed (resident greeting)
    → Stop Animation / restore Mouth
    → Forward to a probabilistic dialogue or navigation branch

Speech Failed (resident greeting)
    → Stop Animation / restore Mouth
    → Continue to a fallback activity
```

Use the actual existing navigation and animation effect/source names when authoring. Explicit stop/interruption must also restore speaking animation through an authored cleanup path, or a separately documented speech-lifecycle binding if added. Do not rely on an artificial completion on cancellation. Model mouth motion as an ordinary transform or morph animation; no keyframe editor.

Stretch goal, only if justified after the basic integration: expose per-instance speech amplitude/envelope from the existing audio pipeline through the typed Runtime Parameter Binding architecture. An amplitude-reactive mouth would then follow the audio more closely. Full phoneme/viseme timing and speech recognition are deferred.

## Implementation packages

### SP-01 — Service adapter and Speech Manager
- [ ] Inspect the VoxMachina API and current server/proxy architecture.
- [ ] Add typed loopback-only client, readiness/version discovery, validation and bounded request handling.
- [ ] Implement the application-level window, service configuration, catalog, and isolated preview using existing audio infrastructure.
- [ ] Verify mock service, connection failure, invalid response, restart, preview cleanup, and settings persistence across views.

Acceptance: no service or an unavailable service does not interfere with existing games. A real reachable VoxMachina can produce a preview, with the actual audio rendered and measured. If no real service is available for verification, record that limitation and keep live verification open.

### SP-02 — Speech definitions and instance playback
- [ ] Add game-local Particle System speech definitions with stable IDs, schema validation and authoring controls.
- [ ] Implement per-instance queue policies, request cancellation, decoding, bounded cache and spatial playback/mixer integration.
- [ ] Integrate authoring history, explicit saves, reference repair and missing-service behavior.
- [ ] Test two concurrent speakers, independent position/volume, queue/interrupt/ignore, pause/resume, mute, removal and lifecycle cleanup.

Acceptance: separate instances of the same Particle System speak independently with the same shared voice configuration. A removed speaker cannot finish a pending utterance in the new world.

### SP-03 — Event Network integration
- [ ] Implement Speak Text and Stop Speech effects and the three deferred speech sources.
- [ ] Support fixed text and explicit event-derived text, participant/instance targeting and context preservation.
- [ ] Test overlapping requests, same-system collisions, participant-specific chat commands, delayed responses, cancellation and failure without blocking other events.
- [ ] Verify reference review, Undo/Redo, save/reload and stable source/effect IDs.

Acceptance: two simultaneous targeted speeches each produce an independent natural completion. Stopping one does not affect the other. No late events follow cancellation, entity removal or session teardown.

### SP-04 — Integrated verification and authoring handoff
- [ ] Create a disposable two-resident scene using simple primitive Entities, each with a mouth transform and movement.
- [ ] Verify a conversation started by an encounter and a participant command, with speech initiating/stopping mouth motion and completion advancing the Event Network. Include a service-failure fallback.
- [ ] Exercise preview and official sessions, Editor–Present continuity, pause/resume, volume/mute, repeated synthesis, cache eviction and resource cleanup.
- [ ] Run focused tests, full suite, production build and relevant development/production Chrome regressions; use Apple Metal when available. Wait for test server readiness, use isolated profiles and close all owned browsers/servers.
- [ ] Verify existing game definitions, music, Twitch settings and authorization remain unchanged. Record live versus mocked tests separately.
- [ ] Publish a declarative speech authoring reference with parser-validated examples and exact IDs/fields from the actual implementation, ready for the Dollhouse agent and later local AI.

Acceptance: a real two-speaker scene can run without a game-specific script. Verify service availability and acoustic output with actual VoxMachina, and clearly distinguish measured playback from subjective listening. If this environment cannot run VoxMachina or a required browser, leave the affected acceptance checks open rather than claiming success.

## Non-goals

Do not build Dollhouse itself during Stage 6e. No chatbot, LLM integration, microphone input, speech recognition, cloud service, voice cloning, automatic transcription, full lip-sync engine or editor redesign. The first release handles short local utterances through the existing Event Network and audio architecture.

## Completion notes

For each package, record changed files, schema decisions, test counts, browser checks, measured latency/resource limits, remaining limitations and the next package handoff. Mark complete only after the package's acceptance criteria pass.
