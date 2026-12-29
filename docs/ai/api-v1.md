# Shared synthesis and v1 contract

VS-02 exposes the VS-01 module over [local HTTP](service.md). To call it directly, run the following from the project root using Node 20+ with module input.

```js
import { synthesizeWav } from './synthesis.js';
const wav = await synthesizeWav({
  text: 'Guten Morgen! Ich gehe jetzt in die Küche.',
  presetId: 'basalt',
  parameters: { pitch: 110.5 },
  format: 'wav'
});
console.log(wav.byteLength);
```

[The adapter](../../synthesis.js) accepts a parsed JSON object and optional second argument `{ signal }` (AbortSignal). validateRequest returns the four resolved fields with a copied patch. It performs structural validation only. synthesizeWav creates an independent Voice, checks the plan and uses the workbench's cooperative synthesis and encodeWav. The workbench and adapter both prepare before synthesis, so text planning occurs twice. No playback context opens. Existing [Voice methods](operations_and_interfaces.md) remain available for synchronous rendering, IPA, direct frames and custom settings.

## HTTP v1 specification

All paths below start with /api/v1. JSON responses use application/json and UTF-8. Reject cross-origin browser access. GET accepts no body. No query options. Successful responses use 200.

| Method and suffix | Response |
|---|---|
| GET /api/v1 (absolute path) | Discovery object with name, apiVersion, endpoints, audioFormats and health. See below. |
| GET /health | `{"ready":true}` when accepting jobs. During startup or shutdown use 503 UNAVAILABLE. No test utterance. |
| GET /version | [versionInfo](../../version.js) with integer apiVersion 1, engineVersion string from package.json and fingerprint string |
| GET /presets | Object with presets array from engine/index.js. Each entry contains string id, name, category, description and full numeric parameters map. See [values](presets.md). |
| GET /parameters | Object with parameters array from parameterDescriptors in synthesis.js. Each record contains string id, type ("number"), label, unit (empty for dimensionless), effect and numeric min, max, default, step. See [bounds](synthesis_parameters.md). |
| POST /synthesize | Raw audio/wav bytes from the returned ArrayBuffer. RIFF/WAVE PCM format 1, mono signed 16-bit little-endian, 24000 Hz, 48000 bytes/s, 44-byte header. |

POST consumes application/json encoded as valid UTF-8. The example above shows the complete field set. Preserve exact input for synthesis.

| Field | Rule |
|---|---|
| text | Required German Unicode string, nonblank under JS trim, no lone surrogates, maximum 20000 UTF-16 units. Require at least one planned segment and at most 180000 planned ms plus the 28 ms tail. |
| presetId | Exact built-in ID, default studio |
| parameters | Default {}, flat own keys from definitions. Finite JSON numbers within inclusive bounds. Step is advisory. Resolve over selected preset. |
| format | Only wav, default wav |

Reject extra fields, including seed, sampleRate and filesystem options. Renderer defaults provide deterministic output. Cache by exact text, format, effective settings, API version, engine version and fingerprint. The Node version module hashes length-framed adapter and sorted engine JS sources plus the serialized materialized preset catalog using SHA-256. The fingerprint is sha256: followed by 64 lowercase hex characters. Source-only edits may also invalidate caches. Restart after resource changes. Fail startup if resources cannot be read. Revisit coverage for nested modules, external assets or runtime changes affecting output.

## Discovery

GET /api/v1 uses the exact base path without a trailing slash. This additional route is available from VS-03 onward. The other five paths and response schemas retain their v1 behavior. Clients targeting earlier builds can use the existing paths if discovery returns 404.

```json
{
  "name": "VoxMachina",
  "apiVersion": 1,
  "health": "/api/v1/health",
  "audioFormats": ["wav"],
  "endpoints": [
    {"method":"GET","path":"/api/v1/health"},
    {"method":"GET","path":"/api/v1/version"},
    {"method":"GET","path":"/api/v1/presets"},
    {"method":"GET","path":"/api/v1/parameters"},
    {"method":"GET","path":"/api/v1"},
    {"method":"POST","path":"/api/v1/synthesize"}
  ]
}
```

All paths are relative to the local origin. Discovery reads static route metadata. Use health for readiness and version for cache identity. See [server cache policy](service.md#completed-audio-cache).

## Errors

Use `{"error":{"code":"INVALID_TEXT","message":"Expected nonblank Unicode text."}}`. Branch on code. Only expose controlled messages. Serialize code and message explicitly from SynthesisError. Discard stack traces, raw exceptions, signal reasons and submitted data.

| HTTP | Codes |
|---|---|
| 400 | INVALID_REQUEST (including malformed JSON or UTF-8), INVALID_TEXT, UNKNOWN_PRESET, UNKNOWN_PARAMETER, INVALID_PARAMETER, UNSUPPORTED_FORMAT |
| 403 | ORIGIN_DENIED |
| 404 / 405 | NOT_FOUND / METHOD_NOT_ALLOWED |
| 413 | BODY_TOO_LARGE, TEXT_TOO_LONG, DURATION_LIMIT |
| 415 | UNSUPPORTED_MEDIA_TYPE |
| 422 | CANCELLED (confirmed interruption while response is possible) |
| 500 | ENGINE_FAILURE |
| 503 | UNAVAILABLE, OVERLOADED |
| 504 | TIMEOUT |

See [limits and shutdown](service.md#boundaries-and-lifecycle) for timeout, overload and disconnect behavior. The server stops listening on shutdown and rejects pending work where the connection remains open.
