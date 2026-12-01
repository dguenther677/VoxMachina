import { clamp } from './config.js';
import { isVowel, phonemes } from './phonemes.js';

export const neutral = Object.freeze([470, 1470, 2500, 3500]);
const quiet = { voice: 0, turbulence: 0, aspiration: 0, nasal: 0, closure: 0, gain: 0 };
const defaults = { ...quiet, formants: neutral, gain: 1, noiseHz: 2400, noiseBw: 1800, pitchScale: 1 };
const scalarFields = ['voice', 'turbulence', 'aspiration', 'nasal', 'closure', 'gain', 'noiseHz', 'noiseBw', 'pitchScale'];
const smooth = value => value * value * (3 - 2 * value);
const mix = (a, b, weight) => a + (b - a) * weight;
const sonorant = kind => kind === 'vowel' || kind === 'diphthong' || kind === 'nasal' || kind === 'approximant';

function eventTarget(entry, previous, next, config) {
  const vowel = isVowel(entry.symbol);
  let formants = entry.formants ?? phonemes[entry.from]?.formants ?? neutral;
  if (!vowel) {
    const context = next && isVowel(next.symbol) ? next : previous && isVowel(previous.symbol) ? previous : null;
    const neighboringFormants = context?.formants ?? phonemes[context?.from]?.formants;
    if (neighboringFormants) {
      const weights = entry.kind === 'aspirate' ? [.96, .96, .96, .96] :
        entry.kind === 'nasal' ? [.06, .27, .32, .3] : [.21, .5, .47, .35];
      formants = formants.map((value, i) => mix(value, neighboringFormants[i], weights[i] * config.coarticulation));
    }
  }
  return {
    ...defaults, formants, voice: entry.voice ?? 0, gain: entry.gain ?? 0,
    aspiration: entry.kind === 'aspirate' ? .9 : 0,
    nasal: entry.nasal ?? config.nasalCoupling * .21,
    turbulence: entry.turbulence ?? 0, noiseHz: entry.noiseHz ?? 2400, noiseBw: entry.noiseBw ?? 1800
  };
}

export function planPhonemes(sequence, config) {
  if (!Array.isArray(sequence)) throw new TypeError('Expected an array of phoneme events.');
  let totalMs = 0;
  let clauseStart = 0;
  const segments = [];
  for (let i = 0; i < sequence.length; i++) {
    const item = sequence[i];
    if (!Object.hasOwn(phonemes, item?.symbol)) throw new SyntaxError(`Unknown phoneme: ${item?.symbol}`);
    const entry = { ...phonemes[item.symbol], symbol: item.symbol };
    const previous = phonemes[sequence[i - 1]?.symbol];
    const next = phonemes[sequence[i + 1]?.symbol];
    const kind = entry.kind;
    const stress = Number.isFinite(item.stress) ? clamp(item.stress, 0, 1) : 0;
    const durationMs = kind === 'pause' ? (item.durationMs ?? entry.duration) * config.pause / Math.sqrt(config.rate) :
      entry.duration / config.rate * (1 + config.rhythm * (
        isVowel(item.symbol) ? (.08 * stress - (item.reduced ? .12 : 0)) :
          (item.wordStart ? .025 : -.02))) * (1 + (isVowel(item.symbol) ? .18 * stress * config.stress : 0)) *
      (next?.kind === 'pause' && isVowel(item.symbol) ? 1 + .14 * config.rhythm : 1);
    if (!Number.isFinite(durationMs) || durationMs < 0 || durationMs > 5000) {
      throw new RangeError('Planned phoneme duration is outside 0–5000 ms.');
    }
    if (kind === 'pause') {
      assignClause(segments, clauseStart, totalMs, item.contour ?? 'statement');
      clauseStart = segments.length + Number(durationMs > 0);
    }
    if (durationMs <= 0) continue;
    const target = kind === 'pause' ? { ...defaults, ...quiet } : eventTarget(entry,
      previous && { ...previous, symbol: sequence[i - 1].symbol },
      next && { ...next, symbol: sequence[i + 1].symbol }, config);
    segments.push({ symbol: item.symbol, kind, word: item.word, stress, startMs: totalMs, durationMs,
      endMs: totalMs + durationMs, target, toward: phonemes[entry.to]?.formants, reduced: item.reduced });
    totalMs += durationMs;
  }
  assignClause(segments, clauseStart, totalMs, 'statement');
  return { segments, durationMs: totalMs };
}

function assignClause(segments, index, endMs, contour) {
  if (index >= segments.length) return;
  const startMs = segments[index].startMs;
  let last = segments.length - 1;
  while (last >= index && segments[last].stress <= .45) last--;
  for (; index < segments.length; index++) {
    Object.assign(segments[index], { clauseStart: startMs, clauseEnd: endMs, contour, finalAccent: index === last });
  }
}

function finiteField(value, low, high, label) {
  if (!Number.isFinite(value)) throw new TypeError(`${label} must be a finite number.`);
  return clamp(value, low, high);
}

export function planArticulation(frames) {
  if (!Array.isArray(frames)) throw new TypeError('Articulation requires an array of timed frames.');
  if (frames.length > 20000) throw new RangeError('Articulation exceeds 20,000 frames.');
  let totalMs = 0;
  let lastTarget = defaults;
  const segments = Array.from(frames, (frame, index) => {
    if (!frame || typeof frame !== 'object') throw new TypeError(`Invalid articulation frame ${index + 1}.`);
    const previous = index === 0 ? defaults : lastTarget;
    const target = { ...previous };
    const durationMs = finiteField(frame.durationMs, 1, 10000, 'durationMs');
    if (frame.formants !== undefined) {
      if (!Array.isArray(frame.formants) || frame.formants.length !== 4) {
        throw new TypeError('formants must contain four frequencies in Hz.');
      }
      target.formants = frame.formants.map((hz, i) => finiteField(hz, 100, 8600, `formants[${i}]`));
    }
    for (const key of scalarFields) {
      if (frame[key] === undefined) continue;
      const bounds = key === 'pitchScale' ? [.2, 4] :
        key === 'noiseHz' || key === 'noiseBw' ? [100, 10000] : [0, 1];
      target[key] = finiteField(frame[key], ...bounds, key);
    }
    const segment = { kind: 'direct', startMs: totalMs, durationMs, endMs: totalMs + durationMs, target };
    totalMs += durationMs;
    lastTarget = target;
    return segment;
  });
  return { segments, durationMs: totalMs };
}

export function gestureAt(segments, index, ms, config, output) {
  const segment = segments[index];
  const { target, kind, durationMs } = segment;
  const time = clamp(ms - segment.startMs, 0, durationMs);
  const position = time / durationMs;
  Object.assign(output, {
    voice: target.voice, turbulence: target.turbulence, aspiration: target.aspiration, nasal: target.nasal,
    closure: target.closure, gain: target.gain, noiseHz: target.noiseHz, noiseBw: target.noiseBw, pitch: target.pitchScale
  });
  for (let i = 0; i < 4; i++) output.formants[i] = segment.toward ?
    mix(target.formants[i], segment.toward[i], smooth(clamp((position - .16) / .77, 0, 1))) : target.formants[i];
  const previous = segments[index - 1];
  const next = segments[index + 1];
  if (kind === 'direct') {
    if (next) {
      const fraction = smooth(position);
      for (let i = 0; i < 4; i++) output.formants[i] = mix(output.formants[i], next.target.formants[i], fraction);
      for (const key of scalarFields) {
        const name = key === 'pitchScale' ? 'pitch' : key;
        output[name] = mix(output[name], next.target[key], fraction);
      }
    }
    return output;
  }
  if (kind === 'pause') return output;
  const edge = Math.min(config.transitionMs, durationMs * .46);
  const neighbor = time <= edge ? previous : durationMs - time <= edge ? next : null;
  if (neighbor && neighbor.kind !== 'pause') {
    const towardPrevious = neighbor === previous;
    const boundary = towardPrevious ? time : durationMs - time;
    const weight = (1 - smooth(boundary / edge)) * config.coarticulation * .57;
    const adjacent = towardPrevious && neighbor.toward ? neighbor.toward : neighbor.target.formants;
    for (let i = 0; i < 4; i++) output.formants[i] = mix(output.formants[i], adjacent[i], weight);
    output.nasal = mix(output.nasal, neighbor.target.nasal, weight * config.nasalCoupling);
  }
  const onset = previous?.kind === 'pause' || !previous ? 10 : 6;
  const offset = kind === 'glottal' ? 5 : next?.kind === 'pause' || !next ? 14 : 6;
  const voicedLink = sonorant(kind) ? config.coarticulation * .94 : 0;
  const entryGain = sonorant(previous?.kind) ? voicedLink : 0;
  const exitGain = sonorant(next?.kind) ? voicedLink : 0;
  output.gain *= mix(entryGain, 1, smooth(clamp(time / onset, 0, 1))) *
    mix(exitGain, 1, smooth(clamp((durationMs - time) / offset, 0, 1)));
  if (kind === 'stop' || kind === 'affricate' || kind === 'glottal') {
    const release = kind === 'affricate' ? .41 : kind === 'glottal' ? .8 : target.voice > 0 ? .66 : .55;
    const opening = durationMs * release;
    const since = time - opening;
    output.closure = config.closure * (1 - smooth(clamp(since / 5, 0, 1)));
    const build = smooth(clamp(since / 3, 0, 1));
    const burst = build * Math.exp(-Math.max(0, since - 3) / (5 + 6 * (1 - config.precision)));
    output.turbulence = kind === 'affricate' ? build * (.62 + .45 * burst) :
      kind === 'glottal' ? burst * .24 : burst * 1.65;
    output.turbulence *= config.release;
    output.aspiration = kind === 'stop' ? build * (1 - target.voice * .9) * .28 *
      smooth(clamp((durationMs - time) / 10, 0, 1)) : 0;
    output.voice *= 1 - build * .49;
  }
  const clausePosition = clamp((ms - segment.clauseStart) / Math.max(100, segment.clauseEnd - segment.clauseStart), 0, 1);
  const contourEnd = segment.contour === 'question' ? 1.04 : segment.contour === 'exclamation' ? -.74 :
    segment.contour === 'continuation' ? .3 : -.64;
  const global = (.25 * Math.sin(clausePosition * Math.PI) + contourEnd * clausePosition ** 2.4) * config.intonation;
  const accent = segment.stress * (.36 + .64 * Math.sin(Math.PI * position)) * config.pitchVariation *
    (segment.finalAccent ? 1.16 : .82);
  output.pitch = 2 ** (config.pitchRange * (global + .55 * accent) / 12);
  output.gain *= (1 + config.dynamics * (.20 * segment.stress * config.stress - (segment.reduced ? .18 : .025)));
  output.turbulence *= .71 + .34 * config.precision;
  return output;
}
