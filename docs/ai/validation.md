# Validation and failures

[config.js](../../engine/config.js) accepts a flat object. Arrays, null and primitives throw TypeError. Omitted or undefined patches default to {}. Only own known keys contribute. Finite numbers clamp to inclusive bounds without step rounding. Missing fields, strings, booleans, NaN and infinities use the base. Unknown keys disappear. No sum constraints apply.

| Operation | Base for missing or invalid values |
|---|---|
| validateVoice(config, base) | Finite base fields clamped individually, otherwise defaultVoice |
| createVoice | Selected preset, default studio |
| configure | Current voice |
| importVoice, loadConfiguration, exportVoice | defaultVoice |

exportVoice returns JSON text with `format` equal to `voxmachina.voice`, numeric `version` 1 and complete `parameters`. importVoice accepts that object or JSON string. Invalid JSON raises SyntaxError. Wrong envelope or missing parameter object raises TypeError. loadConfiguration replaces the voice. reset() restores defaults and reset(id) restores a built-in.

## Input and render boundaries

- German text accepts up to 20,000 UTF-16 code units before normalization. IPA accepts 30,000 after joining and cleanup. Wrong containers raise TypeError, excess length RangeError, unknown IPA SyntaxError.
- Each planned phone must take 0–5000 ms after scaling. Zero skips the segment. Unknown event symbols raise SyntaxError. Direct input accepts up to 20,000 frames. Missing duration, malformed formant arrays and nonfinite recognized numbers raise TypeError. Finite fields clamp to the [frame bounds](../../README.md#phoneme-and-articulation-input). Extra keys are ignored.
- Rendering rejects plans above 180,000 ms and noninteger or out-of-range sample rates with RangeError. Noninteger seed raises TypeError. Empty plans yield zero samples and a header-only WAV. Playback requires nonempty audio.
- Sync errors throw and async errors reject. Cancellation via cancelSynthesis normally rejects with AbortError. An external signal may supply its own reason. Disposed voices reject new synthesis. Invalid language adapters and nonfunction subscribers raise TypeError.
