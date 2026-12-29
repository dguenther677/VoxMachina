import { createVoice, definitions, encodeWav, presets } from './engine/index.js';

export const parameterDescriptors = Object.entries(definitions).map(([id, spec]) => ({
  id, type: 'number', label: spec.label, unit: spec.unit,
  min: spec.min, max: spec.max, default: spec.initial, step: spec.step, effect: spec.effect
}));

export class SynthesisError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SynthesisError';
    this.code = code;
  }
}

function requireObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new SynthesisError('INVALID_REQUEST', 'Expected a JSON object.');
  }
}

export function validateRequest(request) {
  requireObject(request);
  const fields = ['text', 'presetId', 'parameters', 'format'];
  if (Object.keys(request).some(key => !fields.includes(key))) {
    throw new SynthesisError('INVALID_REQUEST', 'Unknown request field.');
  }
  const { text, presetId = 'studio', parameters = {}, format = 'wav' } = request;
  if (typeof text !== 'string' || !text.trim() || /[\uD800-\uDFFF]/u.test(text)) {
    throw new SynthesisError('INVALID_TEXT', 'Expected nonblank Unicode text.');
  }
  if (text.length > 20000) {
    throw new SynthesisError('TEXT_TOO_LONG', 'Text exceeds 20000 UTF-16 units.');
  }
  if (format !== 'wav') {
    throw new SynthesisError('UNSUPPORTED_FORMAT', 'Expected wav.');
  }
  if (!presets.some(item => item.id === presetId)) {
    throw new SynthesisError('UNKNOWN_PRESET', 'Unknown built-in preset.');
  }
  requireObject(parameters);
  for (const [id, value] of Object.entries(parameters)) {
    if (!Object.hasOwn(definitions, id)) {
      throw new SynthesisError('UNKNOWN_PARAMETER', 'Unknown voice parameter.');
    }
    const { min, max } = definitions[id];
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new SynthesisError('INVALID_PARAMETER', 'Expected a finite number within the parameter bounds.');
    }
  }
  return { text, presetId, parameters: { ...parameters }, format };
}

export async function synthesizeWav(request, { signal } = {}) {
  const { text, presetId, parameters } = validateRequest(request);
  try {
    signal?.throwIfAborted();
    const voice = createVoice({ preset: presetId, parameters });
    const plan = voice.prepareText(text);
    if (!plan.segments.length) {
      throw new SynthesisError('INVALID_TEXT', 'Text produced no speech segments.');
    }
    if (plan.durationMs > 180000) {
      throw new SynthesisError('DURATION_LIMIT', 'Planned speech exceeds three minutes.');
    }
    const audio = await voice.synthesizeText(text, { signal });
    return encodeWav(audio);
  } catch (error) {
    if (signal?.aborted) throw new SynthesisError('CANCELLED', 'Synthesis cancelled.');
    if (error instanceof SynthesisError) throw error;
    throw new SynthesisError('ENGINE_FAILURE', 'Speech synthesis failed.');
  }
}
