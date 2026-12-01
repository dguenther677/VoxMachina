const parameter = (label, min, max, initial, step, effect, unit = '') =>
  Object.freeze({ label, min, max, initial, step, effect, unit });

export const parameters = Object.freeze({
  Anatomy: Object.freeze({
    tractLength: parameter('Tract length', 9, 29, 17, .1, 'Longer tracts lower oral resonances.', 'cm'),
    vowelOpenness: parameter('Vowel openness', .65, 1.45, 1, .01, 'Raises or lowers the first oral resonance.'),
    tractShape: parameter('Tract shape', .65, 1.45, 1, .01, 'Raises or lowers the second oral resonance.'),
    resonance: parameter('Upper resonance', .7, 1.4, 1, .01, 'Moves the third and fourth oral resonances.'),
    nasalCoupling: parameter('Nasal coupling', 0, 1, .32, .01, 'Increases vowel nasalization and coupling around nasal consonants.'),
    damping: parameter('Acoustic damping', .48, 2.8, 1, .01, 'Widens resonances and makes them less sharp.')
  }),
  Phonation: Object.freeze({
    pitch: parameter('Fundamental frequency', 48, 460, 126, 1, 'Sets the central vocal fold vibration rate.', 'Hz'),
    pitchRange: parameter('Pitch range', 0, 18, 5, .1, 'Scales the span of prosodic pitch excursions.', 'st'),
    glottalOpen: parameter('Glottal opening', .22, .82, .56, .01, 'Lengthens the open portion of each glottal cycle.'),
    glottalTilt: parameter('Glottal tilt', 0, 1, .4, .01, 'Dampens high harmonics in voiced sounds.'),
    breathiness: parameter('Breathiness', 0, 1, .1, .01, 'Mixes air noise into voiced sounds.'),
    roughness: parameter('Roughness', 0, 1, .07, .01, 'Increases differences between alternating glottal pulses.'),
    periodicity: parameter('Periodicity', 0, 1, .98, .01, 'Trades periodic excitation for air noise. Zero produces a whisper.'),
    instability: parameter('Frequency instability', 0, 1, .03, .01, 'Increases slow flutter and per-cycle pitch jitter.'),
    noise: parameter('Turbulence level', .25, 2.2, 1, .01, 'Scales aspiration, frication and release noise.'),
    intensity: parameter('Vocal intensity', .15, 1.35, .9, .01, 'Scales the overall signal before limiting.')
  }),
  Articulation: Object.freeze({
    precision: parameter('Precision', 0, 1, .8, .01, 'Sharpens consonant releases and constriction noise.'),
    transitionMs: parameter('Transition time', 7, 90, 38, 1, 'Sets gesture interpolation time near phoneme edges.', 'ms'),
    articulation: parameter('Articulation degree', .4, 1.35, 1, .01, 'Scales vowel distances from the neutral tract.'),
    closure: parameter('Closure strength', 0, 1, .92, .01, 'Controls stop attenuation during oral closure.'),
    release: parameter('Release strength', .2, 1.9, 1, .01, 'Scales noise transients when a stop opens.'),
    coarticulation: parameter('Coarticulation', 0, 1, .66, .01, 'Blends adjacent tract and nasal gestures and borrows vowel context.')
  }),
  Prosody: Object.freeze({
    rate: parameter('Speaking rate', .5, 2.2, 1, .01, 'Scales phoneme speed.'),
    pitchVariation: parameter('Pitch variation', 0, 1.8, 1, .01, 'Controls local pitch accents and microprosody.'),
    intonation: parameter('Intonation', 0, 1.8, 1, .01, 'Scales clause rises, falls and question lifts.'),
    stress: parameter('Stress strength', 0, 1.7, 1, .01, 'Lengthens and emphasizes stressed vowel nuclei.'),
    rhythm: parameter('Rhythmic variation', 0, 1.6, .75, .01, 'Scales rhythmic contrast and timing variation.'),
    pause: parameter('Pause duration', 0, 2.8, 1, .01, 'Scales pauses at punctuation and phrase boundaries.'),
    dynamics: parameter('Dynamic range', 0, 1.8, 1, .01, 'Controls amplitude contrast between stressed and reduced sounds.')
  })
});

export const definitions = Object.freeze(Object.assign({}, ...Object.values(parameters)));
export const defaultVoice = Object.freeze(Object.fromEntries(
  Object.entries(definitions).map(([name, spec]) => [name, spec.initial])
));

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function validateVoice(config = {}, base = defaultVoice) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new TypeError('Voice parameters must be an object.');
  }
  return Object.fromEntries(Object.entries(definitions).map(([name, spec]) => {
    const baseValue = Number.isFinite(base?.[name]) ? clamp(base[name], spec.min, spec.max) : spec.initial;
    const value = Object.hasOwn(config, name) ? config[name] : baseValue;
    return [name, Number.isFinite(value) ? clamp(value, spec.min, spec.max) : baseValue];
  }));
}

export function exportVoice(config) {
  return JSON.stringify({ format: 'voxmachina.voice', version: 1, parameters: validateVoice(config) }, null, 2);
}

export function importVoice(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (data?.format !== 'voxmachina.voice' || data?.version !== 1) {
    throw new TypeError('Expected VoxMachina voice configuration version 1.');
  }
  if (!data.parameters || typeof data.parameters !== 'object' || Array.isArray(data.parameters)) {
    throw new TypeError('Voice configuration has no parameter object.');
  }
  return validateVoice(data.parameters);
}
