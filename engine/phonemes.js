// Nominal acoustic tract targets at 17 cm. Frequencies are in Hz and durations in ms.
const vowel = (duration, f1, f2, f3, f4 = 3500) =>
  ({ kind: 'vowel', duration, formants: [f1, f2, f3, f4], voice: 1, gain: 1 });
const glide = (duration, from, to) => ({ kind: 'diphthong', duration, from, to, voice: 1, gain: 1 });
const nasal = (duration, f1, f2, f3) =>
  ({ kind: 'nasal', duration, formants: [f1, f2, f3, 3400], voice: .88, gain: .58, nasal: .96 });
const approximant = (duration, f1, f2, f3, voice = 1, turbulence = 0) =>
  ({ kind: 'approximant', duration, formants: [f1, f2, f3, 3400], voice, turbulence, gain: .74, noiseHz: 1600, noiseBw: 1200 });
const friction = (duration, noiseHz, noiseBw, turbulence, voice = 0, f2 = 1550) =>
  ({ kind: 'fricative', duration, formants: [360, f2, 2550, 3400], noiseHz, noiseBw,
    voice, turbulence, gain: voice ? .58 : .87 });
const stop = (duration, noiseHz, noiseBw, f2, voice = 0, affricate = false) =>
  ({ kind: affricate ? 'affricate' : 'stop', duration, formants: [330, f2, 2450, 3400],
    voice, gain: .74, turbulence: 1, noiseHz, noiseBw });

const inventory = {
  'a': vowel(115, 755, 1340, 2490),
  'aː': vowel(174, 745, 1190, 2440),
  ɛ: vowel(111, 565, 1780, 2540),
  'ɛː': vowel(162, 550, 1960, 2600),
  'e': vowel(100, 397, 2120, 2680),
  'eː': vowel(165, 365, 2150, 2770),
  'i': vowel(95, 308, 2250, 2850),
  'iː': vowel(162, 285, 2300, 3020),
  ɪ: vowel(96, 425, 1910, 2540),
  'o': vowel(100, 432, 865, 2530),
  'oː': vowel(168, 405, 825, 2480),
  ɔ: vowel(106, 550, 950, 2510),
  'u': vowel(96, 350, 800, 2300),
  'uː': vowel(164, 310, 740, 2320),
  ʊ: vowel(101, 448, 1030, 2280),
  'y': vowel(96, 319, 1720, 2220),
  'yː': vowel(164, 300, 1800, 2280),
  ʏ: vowel(97, 409, 1520, 2180),
  ø: vowel(102, 403, 1500, 2220),
  'øː': vowel(164, 390, 1575, 2260),
  œ: vowel(103, 510, 1420, 2260),
  ə: vowel(65, 452, 1510, 2460),
  ɐ: vowel(86, 587, 1260, 2460),
  aɪ: glide(177, 'a', 'ɪ'),
  aʊ: glide(175, 'aː', 'ʊ'),
  ɔʏ: glide(174, 'ɔ', 'ʏ'),
  m: nasal(85, 270, 930, 2180),
  n: nasal(77, 285, 1650, 2530),
  ŋ: nasal(86, 282, 1830, 2180),
  l: approximant(76, 384, 1300, 2550),
  j: approximant(66, 306, 2180, 2850),
  w: approximant(68, 325, 850, 2400),
  ʁ: approximant(67, 413, 1050, 2420, .8, .14),
  r: approximant(69, 408, 1550, 2300, .88, .11),
  h: { ...friction(64, 1700, 2500, .18), kind: 'aspirate', gain: .9 },
  f: friction(107, 4600, 3650, .33, 0, 1120),
  v: friction(78, 4100, 3600, .22, .76, 1150),
  s: friction(111, 5900, 2050, .82),
  z: friction(87, 5430, 2100, .56, .71),
  ʃ: friction(114, 3240, 1680, .92),
  ʒ: friction(92, 3170, 1690, .68, .69),
  ç: friction(88, 2980, 1740, .61, 0, 2170),
  x: friction(98, 1480, 1250, .72, 0, 1050),
  p: stop(88, 1400, 2350, 950),
  b: stop(69, 1350, 2300, 950, .68),
  t: stop(87, 4880, 2730, 1680),
  d: stop(65, 3950, 2540, 1680, .69),
  k: stop(96, 2490, 1690, 1560),
  ɡ: stop(75, 2350, 1640, 1560, .68),
  ʔ: { ...stop(39, 1300, 2350, 1500), kind: 'glottal' },
  pf: stop(135, 3900, 2900, 1130, 0, true),
  ts: stop(130, 5800, 2120, 1730, 0, true),
  tʃ: stop(132, 3250, 1690, 1650, 0, true),
  dʒ: stop(120, 3100, 1730, 1600, .61, true),
  _: { kind: 'pause', duration: 90 }
};
for (const entry of Object.values(inventory)) {
  if (entry.formants) Object.freeze(entry.formants);
  Object.freeze(entry);
}
export const phonemes = Object.freeze(inventory);
export const isVowel = symbol => ['vowel', 'diphthong'].includes(phonemes[symbol]?.kind);

const aliases = Object.freeze({ g: 'ɡ', 'R': 'ʁ', 'S': 'ʃ', 'Z': 'ʒ', 'C': 'ç', 'N': 'ŋ',
  '@': 'ə', '?': 'ʔ', '|': '_', 'aI': 'aɪ', 'aU': 'aʊ', 'OY': 'ɔʏ',
  aɛ: 'aɪ', aɔ: 'aʊ', ɔœ: 'ɔʏ', ɔɪ: 'ɔʏ', 'ɾ': 'r', 'ʀ': 'ʁ', 'ɹ': 'r',
  'ɑ': 'a', 'ɒ': 'ɔ', 'æ': 'ɛ', 'ɜ': 'ə', 'ɚ': 'ɐ', 'ɫ': 'l', 'ʋ': 'v',
  'β': 'v', 'ɣ': 'x', 'χ': 'x', 'ʝ': 'j', 'ʦ': 'ts', 'ʧ': 'tʃ', 'ʤ': 'dʒ',
  'ɐː': 'ɐ', 'ɪː': 'ɪ', 'ʏː': 'ʏ', 'ʊː': 'ʊ', 'ɔː': 'ɔ', 'œː': 'œ' });
const keys = [...new Set([...Object.keys(phonemes), ...Object.keys(aliases)])]
  .sort((a, b) => b.length - a.length);

export function parsePhonemes(input) {
  if (typeof input !== 'string' && !Array.isArray(input)) {
    throw new TypeError('Expected an IPA string or an array of phonemes.');
  }
  const source = (Array.isArray(input) ? input.join(' ') : input).normalize('NFC')
    .replaceAll(':', 'ː').replace(/[̯̩͜͡ʰ̃ˑ]/gu, '');
  if (source.length > 30000) throw new RangeError('Phoneme input exceeds 30,000 characters.');
  const result = [];
  let stress = 0;
  for (let offset = 0; offset < source.length;) {
    const char = source[offset];
    if (/\s|[./\[\]·-]/u.test(char)) {
      offset++;
      continue;
    }
    if (char === 'ˈ' || char === 'ˌ') {
      stress = char === 'ˈ' ? 1 : .55;
      offset++;
      continue;
    }
    const match = keys.find(symbol => source.startsWith(symbol, offset));
    if (!match) throw new SyntaxError(`Unknown IPA symbol “${char}” at character ${offset + 1}.`);
    const symbol = Object.hasOwn(aliases, match) ? aliases[match] : match;
    const nucleus = isVowel(symbol);
    result.push({ symbol, stress: nucleus ? stress : 0 });
    if (nucleus || symbol === '_') stress = 0;
    offset += match.length;
  }
  return result;
}
