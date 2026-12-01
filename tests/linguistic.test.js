import assert from 'node:assert/strict';
import test from 'node:test';
import { createVoice, german, normalizeGerman, parsePhonemes, phonemes } from '../engine/index.js';

const symbols = word => german.phonemize(word).sequence.map(item => item.symbol).join(' ');

test('German normalization expands numbers, punctuation-sensitive formats and abbreviations', () => {
  assert.equal(normalizeGerman('Dr. Müller zahlt z.B. 1.234,05 € um 8:05 Uhr.'),
    'doktor müller zahlt zum beispiel ein tausend zwei hundert vier und dreißig komma null fünf euro um acht uhr fünf.');
  assert.equal(normalizeGerman('Am 3.10.2026: -2 %, 007.'),
    'am dritte oktober zwei tausend sechs und zwanzig: minus zwei prozent , null null sieben.');
  assert.equal(normalizeGerman('EU & 15,0 – Test\n\nFrage?'), 'eh uh und fünfzehn komma null — test ¶ frage?');
  assert.equal(normalizeGerman('Die Straße ist frei.'), 'die straße ist frei.');
  assert.throws(() => normalizeGerman(5), TypeError);
});

test('phonemization covers German vowel, stop, affricate and fricative contrasts', () => {
  const cases = {
    Lied: 'l iː t', Leid: 'l aɪ t', Haus: 'h aʊ s', Häuser: 'h ɔʏ z ɐ',
    'schön': 'ʃ øː n', schon: 'ʃ oː n', 'füllen': 'f ʏ l ə n', fielen: 'f iː l ə n',
    Bach: 'b a x', Licht: 'l ɪ ç t', Pflanze: 'pf l a n ts ə', Quark: 'k v a ʁ k',
    Tag: 't aː k', Tage: 't aː ɡ ə', Spannung: 'ʃ p a n ʊ ŋ',
    Katze: 'k a ts ə', Fisch: 'f ɪ ʃ', schnell: 'ʃ n ɛ l',
    Flasche: 'f l a ʃ ə', Krug: 'k ʁ uː k', Schrank: 'ʃ ʁ a ŋ k'
  };
  for (const [word, expected] of Object.entries(cases)) assert.equal(symbols(word), expected, word);
});

test('lexical stress, phrase boundaries, and IPA aliases are carried as phoneme events', () => {
  const { sequence } = german.phonemize('Hallo, ich höre Musik! Und du?');
  const stress = word => sequence.filter(item => item.word === word && item.stress > 0);
  assert.deepEqual(stress(0).map(item => item.symbol), ['oː']);
  assert.deepEqual(stress(3).map(item => item.symbol), ['iː']);
  assert(stress(1)[0].stress < stress(0)[0].stress);
  assert.deepEqual(sequence.filter(item => item.symbol === '_').map(item => item.contour),
    ['continuation', 'exclamation', 'question']);
  assert.deepEqual(parsePhonemes('/ˈg u: t ə n | t͡s ɔʏ̯/').map(item => item.symbol),
    ['ɡ', 'uː', 't', 'ə', 'n', '_', 'ts', 'ɔʏ']);
  assert.equal(parsePhonemes('ˌpfaɪ')[1].stress, .55);
  assert.deepEqual(parsePhonemes(['a', 'ɪ']).map(item => item.symbol), ['a', 'ɪ']);
  assert.throws(() => parsePhonemes('☀'), SyntaxError);
  assert(Object.isFrozen(phonemes['aː'].formants));
});

test('prosody changes timing, stress and clause information', () => {
  const voice = createVoice();
  const question = voice.prepareText('Hörst du mich?');
  const statement = voice.prepareText('Hörst du mich.');
  assert.equal(question.segments[0].contour, 'question');
  assert.equal(statement.segments[0].contour, 'statement');
  assert(question.durationMs > statement.durationMs);
  const accented = voice.preparePhonemes('aː ˈaː aː').segments;
  assert(accented[1].durationMs > accented[0].durationMs);
  voice.configure({ rate: 1.6, pause: 0 });
  assert(voice.prepareText('Hörst du mich?').durationMs < question.durationMs * .7);
  assert.equal(voice.prepareText('Guten Morgen. Hallo!').segments.filter(item => item.kind === 'pause').length, 0);
});

test('a language adapter can feed the same engine', () => {
  const voice = createVoice({ language: { id: 'test', phonemize: word => ({ normalized: word, sequence: parsePhonemes('ˈaː t aː') }) } });
  assert.equal(voice.prepareText('custom').normalized, 'custom');
  assert.deepEqual(voice.renderText('custom').samples, voice.renderPhonemes('ˈaː t aː').samples);
});
