import { validateVoice } from './config.js';

const entries = [
  ['studio', 'Studio', 'Masculine', 'Balanced mid-range voice with clear releases.', {}],
  ['basalt', 'Basalt', 'Masculine', 'Low, steady pulses in a long, softly damped tract.', { pitch: 87, tractLength: 20, glottalTilt: .65, damping: 1.17, rate: .88, pitchRange: 3.8, intensity: 1.04 }],
  ['reed', 'Reed', 'Masculine', 'Quick, bright diction with a forward, slightly nasal tone.', { pitch: 151, tractLength: 16.4, tractShape: 1.09, nasalCoupling: .59, glottalTilt: .18, rate: 1.19, pitchRange: 6.4, precision: .97 }],
  ['linden', 'Linden', 'Feminine', 'Clear upper register with a light breath edge.', { pitch: 207, tractLength: 14.8, glottalOpen: .66, breathiness: .23, pitchRange: 6.4, coarticulation: .73 }],
  ['opal', 'Opal', 'Feminine', 'Measured low alto with soft edges and broader resonances.', { pitch: 161, tractLength: 15.8, vowelOpenness: .91, damping: 1.54, transitionMs: 52, rate: .89, glottalTilt: .58, breathiness: .23 }],
  ['copper', 'Copper', 'Feminine', 'Bright, emphatic phrasing with crisp consonants.', { pitch: 234, tractLength: 14.2, resonance: 1.12, glottalTilt: .16, pitchRange: 8, rate: 1.09, noise: 1.13, dynamics: 1.25 }],
  ['kite', 'Kite', 'Childlike', 'Short tract and buoyant, quick accents.', { pitch: 293, tractLength: 12.2, tractShape: 1.05, pitchRange: 8.6, pitchVariation: 1.26, rhythm: 1.15, rate: 1.08, glottalOpen: .63 }],
  ['acorn', 'Acorn', 'Childlike', 'Small, rounded resonances and uneven, gentle phrasing.', { pitch: 256, tractLength: 11.6, tractShape: .88, damping: 1.38, rate: .94, rhythm: 1.27, instability: .23, precision: .61 }],
  ['willow', 'Willow', 'Elderly', 'Slow phrasing with flutter and an airy glottal source.', { pitch: 172, tractLength: 16.1, instability: .46, roughness: .36, breathiness: .32, rate: .76, pause: 1.24, transitionMs: 54 }],
  ['vellum', 'Vellum', 'Elderly', 'Low, irregular pulses and narrow pitch excursions.', { pitch: 98, tractLength: 18.5, instability: .54, roughness: .58, damping: 1.53, rate: .82, pitchRange: 2.9, glottalTilt: .64 }],
  ['relay', 'Relay', 'Robotic', 'Flat pitch and evenly timed, crisp articulation.', { pitch: 116, pitchRange: 0, instability: 0, roughness: 0, periodicity: 1, rhythm: 0, dynamics: .25, precision: 1, transitionMs: 15, damping: .68 }],
  ['ratchet', 'Ratchet', 'Mechanical', 'Alternating pulses, short transitions and hard releases.', { pitch: 178, tractLength: 19, glottalOpen: .27, glottalTilt: .05, roughness: .83, pitchRange: 1.2, transitionMs: 9, release: 1.68, damping: .71 }],
  ['terminal', 'Terminal', 'Robotic', 'High, narrow resonances and restrained syllable dynamics.', { pitch: 250, tractLength: 13.9, resonance: 1.28, damping: .53, pitchRange: .5, articulation: 1.21, rate: 1.21, dynamics: .05 }],
  ['parallax', 'Parallax', 'Alien', 'Wide pitch sweeps over a long tract with bright upper modes.', { pitch: 196, tractLength: 23, resonance: 1.34, pitchRange: 12.8, pitchVariation: 1.25, instability: .28, nasalCoupling: .69, transitionMs: 63 }],
  ['vesper', 'Vesper', 'Alien', 'High, fluttering pulses over a dark, tightly damped tract.', { pitch: 307, tractLength: 21, tractShape: .81, resonance: .8, instability: .61, breathiness: .14, damping: .61, intonation: .66, rate: .9 }],
  ['tideline', 'Tideline', 'Alien', 'Nasal color and liquid transitions with a stretched rhythm.', { pitch: 145, tractLength: 14.1, nasalCoupling: .96, vowelOpenness: 1.21, coarticulation: .99, transitionMs: 78, rhythm: 1.5, pause: 1.3 }],
  ['grotto', 'Grotto', 'Creature', 'Cavernous lows with growling alternating pulses.', { pitch: 65, tractLength: 25.5, roughness: .92, instability: .39, glottalOpen: .36, damping: 1.51, rate: .74, release: 1.23 }],
  ['bramble', 'Bramble', 'Creature', 'Coarse mixed excitation with sharp, forward frication.', { pitch: 83, tractLength: 17.5, tractShape: 1.24, periodicity: .62, roughness: .67, instability: .35, noise: 1.45, precision: .96, rate: 1.02 }],
  ['goblin', 'Goblin', 'Creature', 'Quick, serrated phonation and tightly spaced gestures.', { pitch: 188, tractLength: 13.3, roughness: .82, glottalOpen: .31, damping: .78, rate: 1.31, transitionMs: 24, pitchRange: 8.6 }],
  ['spring', 'Spring', 'Cartoon', 'Bright, emphatic vowels and wide pitch jumps.', { pitch: 268, tractLength: 12.9, vowelOpenness: 1.24, articulation: 1.24, pitchRange: 13, pitchVariation: 1.35, stress: 1.5, rhythm: 1.32 }],
  ['balloon', 'Balloon', 'Cartoon', 'Very short tract with rounded vowels and playful timing.', { pitch: 351, tractLength: 10.1, tractShape: .81, nasalCoupling: .67, intonation: 1.3, rhythm: 1.49, damping: .82, rate: .94 }],
  ['hush', 'Hush', 'Whisper', 'Air-only excitation with deliberate consonants.', { periodicity: 0, breathiness: .84, tractLength: 16.2, noise: 1.22, damping: 1.24, rate: .87, intensity: 1.08 }],
  ['mist', 'Mist', 'Breathy', 'Soft periodic tone under a sustained breath layer.', { pitch: 184, tractLength: 15.3, periodicity: .74, breathiness: .69, glottalOpen: .78, glottalTilt: .67, closure: .75, release: .71, damping: 1.29 }],
  ['ember', 'Ember', 'Hoarse', 'Low husky voicing with irregular pulse timing.', { pitch: 107, tractLength: 18.6, roughness: .65, instability: .38, periodicity: .83, breathiness: .39, glottalOpen: .38, glottalTilt: .54, damping: 1.41 }]
];

export const presets = Object.freeze(entries.map(([id, name, category, description, values]) =>
  Object.freeze({ id, name, category, description, parameters: Object.freeze(validateVoice(values)) })
));

export function getPreset(id) {
  const preset = presets.find(item => item.id === id);
  if (!preset) throw new RangeError(`Unknown voice preset: ${id}`);
  return preset;
}
