# GameMachine Stage 6e speech handoff

The [Stage 6e service contract](../../prompts/06e-speech-synthesis.md#service-contract) matches all five required v1 operations and the four request fields. GET /api/v1 adds discovery. No required wire changes. This is a specification comparison and an independent HTTP and browser check. The GameMachine adapter, world events, spatial playback and a live scene remain client work.

## Connect from the trusted local backend

1. Start VoxMachina with `npm run service` in its repository. Use `http://127.0.0.1:4174/api/v1`. Change the port with VOXMACHINA_SERVICE_PORT and align the backend setting. Stop with Ctrl+C. Keep the address in trusted application settings. Restrict it to the literal loopback origin, reject redirects, and use fixed suffixes. Never let a project choose a URL, output path or command. Cross-origin browser calls are denied.
2. GET the base without a trailing slash. Check apiVersion 1 and WAV support. GET /health should return `{"ready":true}`. Readiness can stay true when saturated. GET /version supplies apiVersion, engineVersion and fingerprint. Mark speech unavailable on failure and let the world continue.
3. GET /presets and /parameters. Resolve the saved presetId against presets[].id. Keep missing IDs visible for repair. The preset's parameters map supplies the starting values. Apply finite overrides by parameters[].id within min and max. Step is a UI hint. Refresh both catalogs and invalidate decoded audio when the version tuple changes.

## One utterance

POST /synthesize with Content-Type application/json and a UTF-8 body. This illustrative request assumes the selected ID still appears in the catalog.

```json
{"text":"Guten Morgen!","presetId":"studio","parameters":{"pitch":135},"format":"wav"}
```

- Send plain German text. Bound untrusted text before submission. The server caps JSON at 131072 bytes, text at 20000 UTF-16 units and the plan at 180 seconds. Only the four documented fields are accepted.
- Require HTTP 200 and audio/wav. Bound the binary response to 8641388 bytes. Decode the complete mono 24000 Hz signed 16-bit little-endian PCM WAV asynchronously with the existing audio context. The first 44 bytes are the header. Pass the entire file to decodeAudioData.
- Use one application-level scheduler with bounded work. Two misses run and eight can wait across all clients. Use a client deadline covering the server's 30-second queue and render budget plus transport. On 503 OVERLOADED back off with a finite retry budget only while the utterance remains relevant. 503 UNAVAILABLE, 504 TIMEOUT and transport loss require a fresh availability decision. Surface 4xx schema errors for repair. Parse error.code from JSON, tolerate missing or malformed bodies and avoid logging text. See [all codes](api-v1.md#errors).
- Abort the backend HTTP request on cancellation. The server removes waiters, signals running workers and discards late results. Timeout does not guarantee immediate CPU stop. Ignore late HTTP and decoding completions by request, session and instance identity. Apply accepted results at the logical tick boundary. Stop local playback separately.
- Cache immutable decoded buffers by exact text, canonical effective settings, format and version tuple. Bound entries and bytes. Use fresh playback nodes for each utterance. Keep preview and live queues independent. The service caches completed WAVs up to 64 entries and 16 MiB. Simultaneous misses can start independent jobs.

Run the [independent client](../../scripts/speech-client.js) with `node scripts/speech-client.js preview.wav` against a running service. It refuses to overwrite an existing file. [HTTP examples](service.md) and [verification results](VS-04.md) describe what has been exercised.
