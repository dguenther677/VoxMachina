import { isVowel, parsePhonemes } from './phonemes.js';

const digits = 'null eins zwei drei vier fünf sechs sieben acht neun'.split(' ');
const small = [...digits, ...'zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split(' ')];
const tens = 'null zehn zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig'.split(' ');
const months = 'januar februar märz april mai juni juli august september oktober november dezember'.split(' ');
const abbreviations = {
  'z. b.': 'zum beispiel', 'd. h.': 'das heißt', 'u. a.': 'unter anderem',
  'bzw.': 'beziehungsweise', 'usw.': 'und so weiter', 'ca.': 'circa', 'nr.': 'nummer',
  'dr.': 'doktor', 'prof.': 'professor', 'bspw.': 'beispielsweise'
};
const letterNames = Object.fromEntries([..."ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ"].map((letter, index) =>
  [letter, 'ah beh zeh deh eh eff geh hah ih jott kah ell emm enn oh peh kuh err ess teh uh fau weh ix ypsilon zett äh öh üh'.split(' ')[index]]));
const initialisms = new Set('ADAC ARD BRD CDU DDR DFB DLR DNA DPA EU FDP ICE IT LKW NATO NRW ÖPNV PKW SPD TÜV UN UNO USA USB UV WLAN ZDF'.split(' '));

function integer(n, inner = false) {
  if (n === 1 && inner) return 'ein';
  if (n < 20) return small[n];
  if (n < 100) return n % 10 ? `${integer(n % 10, true)} und ${tens[Math.floor(n / 10)]}` : tens[n / 10];
  for (const [scale, singular, plural] of [
    [1e9, 'milliarde', 'milliarden'], [1e6, 'million', 'millionen'],
    [1000, 'tausend', 'tausend'], [100, 'hundert', 'hundert']
  ]) {
    if (n < scale) continue;
    const high = Math.floor(n / scale), rest = n % scale;
    const prefix = high === 1 && scale >= 1e6 ? 'eine' : integer(high, true);
    return `${prefix} ${high === 1 ? singular : plural}${rest ? ' ' + integer(rest) : ''}`;
  }
}
function number(token) {
  const [whole, fraction] = token.replace(/^\+/, '').split(',');
  const unsigned = whole.replace(/^-/, '').replaceAll('.', '');
  const value = Number(unsigned);
  const expanded = value < 1e12 && !/^0\d/.test(unsigned) ? integer(value) :
    [...unsigned].map(digit => digits[digit]).join(' ');
  return (whole.startsWith('-') ? 'minus ' : '') + expanded +
    (fraction ? ' komma ' + [...fraction].map(digit => digits[digit]).join(' ') : '');
}

const ordinals = { 1: 'erste', 3: 'dritte', 7: 'siebte', 8: 'achte' };
const ordinal = n => ordinals[n] ?? integer(n) + (n < 20 ? 'te' : 'ste');

export function normalizeGerman(input) {
  if (typeof input !== 'string') throw new TypeError('Expected German text.');
  if (input.length > 20000) throw new RangeError('Text input exceeds 20,000 characters.');
  return input.normalize('NFKC').replaceAll('ẞ', 'ß')
    .replace(/[–—]/g, ' — ').replace(/\r?\n\s*\r?\n/g, ' ¶ ')
    .replace(/\b(?:z\.\s*b|d\.\s*h|u\.\s*a|bzw|usw|ca|nr|dr|prof|bspw)\./gi,
      item => abbreviations[item.toLowerCase().replace(/\.\s*(?=\w)/, '. ')] ?? item)
    .replace(/(?<![\p{L}\p{N}])[A-ZÄÖÜ]{2,6}(?![\p{L}\p{N}])/gu, item =>
      initialisms.has(item) ? [...item].map(char => letterNames[char]).join(' ') : item)
    .toLowerCase()
    .replace(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g, (item, day, month, year) =>
      +day >= 1 && +day <= 31 && months[month - 1] ? `${ordinal(+day)} ${months[month - 1]} ${number(year)}` : item)
    .replace(/\b(\d{1,2}):(\d{2})(?:\s*uhr\b)?/g, (item, hour, minute) =>
      +hour < 24 && +minute < 60 ? `${number(String(+hour))} uhr${+minute ? ' ' + number(String(+minute)) : ''}` : item)
    .replace(/[+-]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?/g, number)
    .replaceAll('%', ' prozent ').replaceAll('€', ' euro ').replaceAll('&', ' und ')
    .replaceAll('…', ' … ').replace(/\s+/gu, ' ').trim();
}

// Hand-authored exceptions use IPA stress and cover words where spelling alone is ambiguous.
const exceptions = new Map(Object.entries({
  ab: 'ap', aber: 'ˈaːbɐ', als: 'als', am: 'am', angst: 'aŋst',
  auch: 'aʊx', auf: 'aʊf', aus: 'aʊs', bei: 'baɪ', bein: 'baɪn',
  berlin: 'bɛʁˈliːn', bisschen: 'ˈbɪsçən', brot: 'bʁoːt', buch: 'buːx',
  chef: 'ʃɛf', chemie: 'çeˈmiː', china: 'ˈçiːna', circa: 'ˈtsɪʁka',
  das: 'das', dass: 'das', datum: 'ˈdaːtʊm', dem: 'deːm', den: 'deːn', der: 'deːɐ',
  des: 'dɛs', deutsch: 'dɔʏtʃ', deutschland: 'ˈdɔʏtʃlant', dies: 'diːs', die: 'diː',
  dienstag: 'ˈdiːnstaːk', doktor: 'ˈdɔktoːɐ', donnerstag: 'ˈdɔnɐstaːk', dort: 'dɔʁt',
  drei: 'dʁaɪ', durch: 'dʊʁç', du: 'duː', ein: 'aɪn', eine: 'ˈaɪnə',
  eins: 'aɪns', ende: 'ˈɛndə', er: 'eːɐ', es: 'ɛs', essen: 'ˈɛsən',
  euro: 'ˈɔʏʁoː', fahren: 'ˈfaːʁən', februar: 'ˈfeːbʁuaːɐ',
  fertig: 'ˈfɛʁtɪç', feuer: 'ˈfɔʏɐ', flur: 'fluːɐ', frau: 'fʁaʊ',
  frei: 'fʁaɪ', freitag: 'ˈfʁaɪtaːk', freund: 'fʁɔʏnt', freude: 'ˈfʁɔʏdə',
  für: 'fyːɐ', fuß: 'fuːs', gar: 'ɡaːɐ', garage: 'ɡaˈʁaːʒə', ganz: 'ɡants',
  geht: 'ɡeːt', gestern: 'ˈɡɛstɐn', geweckt: 'ɡəˈvɛkt', gibst: 'ɡiːpst', glas: 'ɡlaːs', grad: 'ɡʁaːt',
  groß: 'ɡʁoːs', große: 'ˈɡʁoːsə', großen: 'ˈɡʁoːsən', grün: 'ɡʁyːn',
  gut: 'ɡuːt', gute: 'ˈɡuːtə', guten: 'ˈɡuːtən', habe: 'ˈhaːbə', haben: 'ˈhaːbən', hallo: 'haˈloː',
  hat: 'hat', haus: 'haʊs', hemd: 'hɛmt', her: 'heːɐ', herz: 'hɛʁts', heute: 'ˈhɔʏtə',
  hier: 'hiːɐ', hoch: 'hoːx', ich: 'ɪç', ihm: 'iːm', ihn: 'iːn', ihr: 'iːɐ',
  im: 'ɪm', ihnen: 'ˈiːnən', in: 'ɪn', ist: 'ɪst', ja: 'jaː', januar: 'ˈjanu̯aːɐ',
  jetzt: 'jɛtst', juni: 'ˈjuːni', juli: 'ˈjuːli', jung: 'jʊŋ', jahr: 'jaːɐ',
  kam: 'kaːm', kein: 'kaɪn', kontakt: 'kɔnˈtakt', klingt: 'klɪŋt', krug: 'kʁuːk', kurz: 'kʊʁts',
  lacht: 'laxt', laden: 'ˈlaːdən', langsam: 'ˈlaŋzaːm', leben: 'ˈleːbən',
  leise: 'ˈlaɪzə', leute: 'ˈlɔʏtə', licht: 'lɪçt', liest: 'liːst', luft: 'lʊft',
  mal: 'maːl', mann: 'man', märz: 'mɛʁts', maschine: 'maˈʃiːnə', material: 'mateʁiˈaːl',
  maus: 'maʊs', meer: 'meːɐ', menschen: 'ˈmɛnʃən', meter: 'ˈmeːtɐ',
  mit: 'mɪt', mittwoch: 'ˈmɪtvɔx', montag: 'ˈmoːntaːk', morgen: 'ˈmɔʁɡən',
  musik: 'muˈziːk', müde: 'ˈmyːdə', nach: 'naːx', nacht: 'naxt',
  name: 'ˈnaːmə', neben: 'ˈneːbən', neu: 'nɔʏ', neun: 'nɔʏn', nicht: 'nɪçt',
  noch: 'nɔx', november: 'noˈvɛmbɐ', nur: 'nuːɐ', ob: 'ɔp', oben: 'ˈoːbən',
  oktober: 'ɔkˈtoːbɐ', ohr: 'oːɐ', oma: 'ˈoːma', opa: 'ˈoːpa',
  paar: 'paːɐ', papier: 'paˈpiːɐ', pause: 'ˈpaʊzə', professor: 'pʁoˈfɛsoːɐ',
  prozent: 'pʁoˈtsɛnt', rad: 'ʁaːt', rat: 'ʁaːt', regen: 'ˈʁeːɡən',
  rot: 'ʁoːt', rückruf: 'ˈʁʏkʁuːf', ruhig: 'ˈʁuːɪç',
  sagt: 'zaːkt', sagen: 'ˈzaːɡən', schaf: 'ʃaːf', schiff: 'ʃɪf', schlaf: 'ʃlaːf',
  schnell: 'ʃnɛl', schon: 'ʃoːn', schön: 'ʃøːn', schule: 'ˈʃuːlə', schüler: 'ˈʃyːlɐ',
  schuhe: 'ˈʃuːə', sehr: 'zeːɐ', sehen: 'ˈzeːən', sein: 'zaɪn',
  sieben: 'ˈziːbən', sie: 'ziː', sind: 'zɪnt', so: 'zoː', sonne: 'ˈzɔnə',
  spaß: 'ʃpaːs', spät: 'ʃpɛːt', spaziergang: 'ʃpaˈtsiːɐɡaŋ', sprache: 'ˈʃpʁaːxə',
  sprechen: 'ˈʃpʁɛçən', sprecher: 'ˈʃpʁɛçɐ', spricht: 'ʃpʁɪçt',
  start: 'ʃtaʁt', stadt: 'ʃtat', staat: 'ʃtaːt', steht: 'ʃteːt',
  stimme: 'ˈʃtɪmə', straße: 'ˈʃtʁaːsə', stuhl: 'ʃtuːl', tag: 'taːk',
  tage: 'ˈtaːɡə', tasse: 'ˈtasə', taxi: 'ˈtaksi', tee: 'teː', teer: 'teːɐ',
  teich: 'taɪç', telefon: 'teleˈfoːn', test: 'tɛst', tier: 'tiːɐ', tisch: 'tɪʃ',
  tür: 'tyːɐ', über: 'ˈyːbɐ', uhr: 'uːɐ', um: 'ʊm', und: 'ʊnt',
  uns: 'ʊns', unser: 'ˈʊnzɐ', unter: 'ˈʊntɐ', vater: 'ˈfaːtɐ', viel: 'fiːl',
  vier: 'fiːɐ', vogel: 'ˈfoːɡəl', von: 'fɔn', vor: 'foːɐ', voxmachina: 'vɔksˈmaːxina',
  wagen: 'ˈvaːɡən', wahr: 'vaːɐ', war: 'vaːɐ', warm: 'vaʁm', warum: 'vaˈʁʊm',
  was: 'vas', wasser: 'ˈvasɐ', weg: 'vɛk', wegen: 'ˈveːɡən', weiß: 'vaɪs',
  welt: 'vɛlt', wenn: 'vɛn', wer: 'veːɐ', werk: 'vɛʁk', wetter: 'ˈvɛtɐ',
  wichtig: 'ˈvɪçtɪç', wie: 'viː', wieder: 'ˈviːdɐ', willkommen: 'vɪlˈkɔmən',
  wir: 'viːɐ', wird: 'vɪʁt', wirklich: 'ˈvɪʁklɪç', wo: 'voː', wort: 'vɔʁt',
  wörter: 'ˈvœʁtɐ', zehn: 'tseːn', zeit: 'tsaɪt', zimmer: 'ˈtsɪmɐ', zu: 'tsuː',
  zum: 'tsʊm', zur: 'tsuːɐ', zurück: 'tsuˈʁʏk', zusammen: 'tsuˈzamən',
  zwei: 'tsvaɪ', zwölf: 'tsvœlf', äh: 'ɛː', öh: 'øː', üh: 'yː',
  adresse: 'aˈdʁɛsə', akustik: 'akusˈtɪk', analyse: 'anaˈlyːzə', antwort: 'ˈantvɔʁt',
  arbeit: 'ˈaʁbaɪt', audio: 'ˈaʊdio', ausgabe: 'ˈaʊsɡaːbə', bäcker: 'ˈbɛkɐ', beispiel: 'ˈbaɪʃpiːl',
  benutzen: 'bəˈnʊtsən', computer: 'kɔmˈpjuːtɐ', danke: 'ˈdaŋkə', deutlich: 'ˈdɔʏtlɪç',
  diese: 'ˈdiːzə', digital: 'diɡiˈtaːl', direkt: 'diˈʁɛkt', draußen: 'ˈdʁaʊsən',
  eingabe: 'ˈaɪnɡaːbə', englisch: 'ˈɛŋlɪʃ', erzeugt: 'ɛɐˈtsɔʏkt',
  familie: 'faˈmiːliə', fenster: 'ˈfɛnstɐ', frage: 'ˈfʁaːɡə', genau: 'ɡəˈnaʊ', geräusch: 'ɡəˈʁɔʏʃ',
  hören: 'ˈhøːʁən', hörst: 'høːɐst', information: 'ɪnfɔʁmaˈtsjoːn', manchmal: 'ˈmançmaːl',
  mikrofon: 'mikʁoˈfoːn', million: 'mɪˈli̯oːn', milliarde: 'mɪˈli̯aʁdə',
  möglich: 'ˈmøːklɪç', müller: 'ˈmʏlɐ', natürlich: 'naˈtyːɐlɪç',
  niemand: 'ˈniːmant', nichts: 'nɪçts', paprika: 'ˈpapʁika', parameter: 'paˈʁaːmeːtɐ',
  problem: 'pʁoˈbleːm', programm: 'pʁoˈɡʁam', radio: 'ˈʁaːdio',
  reisen: 'ˈʁaɪzən', reise: 'ˈʁaɪzə', resonanz: 'ʁezoˈnants', roboter: 'ʁoˈboːtɐ',
  satz: 'zats', signal: 'zɪɡˈnaːl', software: 'ˈzɔftvɛːɐ', sofort: 'zoˈfɔʁt',
  synthese: 'zynˈteːzə', system: 'zʏsˈteːm', technik: 'ˈtɛçnɪk',
  unterschied: 'ˈʊntɐʃiːt', vergleich: 'fɛɐˈɡlaɪç', version: 'vɛʁˈzjoːn',
  vielleicht: 'fiˈlaɪçt', vorlesen: 'ˈfoːɐleːzən', wichtiges: 'ˈvɪçtɪɡəs',
  zuhören: 'ˈtsuːhøːʁən'
}));

const reduced = new Set(('am an auf aus bei bis das dem den der des die du ein eine einem einen ' +
  'einer eines er es für ich im in ihr ist mit nach nicht ob oder sie sind um und von vor war was ' +
  'weil wenn wer wie wir wo zu zum zur').split(' '));
const vowels = 'aeiouäöüyéèêáàâô';
const vowelPairs = { ei: 'aɪ', ai: 'aɪ', ay: 'aɪ', ey: 'aɪ', au: 'aʊ', eu: 'ɔʏ', äu: 'ɔʏ', ie: 'iː',
  aa: 'aː', ee: 'eː', oo: 'oː' };
const short = { a: 'a', e: 'ɛ', i: 'ɪ', o: 'ɔ', u: 'ʊ', ä: 'ɛ', ö: 'œ', ü: 'ʏ', y: 'ʏ',
  é: 'e', è: 'ɛ', ê: 'ɛ', á: 'a', à: 'a', â: 'a', ô: 'ɔ' };
const long = { a: 'aː', e: 'eː', i: 'iː', o: 'oː', u: 'uː', ä: 'ɛː', ö: 'øː', ü: 'yː', y: 'yː',
  é: 'eː', è: 'ɛː', ê: 'ɛː', á: 'aː', à: 'aː', â: 'aː', ô: 'oː' };
const consonants = { b: 'b', d: 'd', f: 'f', g: 'ɡ', h: 'h', j: 'j', k: 'k', l: 'l',
  m: 'm', n: 'n', p: 'p', q: 'k', s: 's', t: 't', v: 'f', w: 'v', z: 'ts', ß: 's' };
const hasVowel = (char = '') => char.length > 0 && vowels.includes(char);
const wordBoundaries = /^(?:ab|an|auf|aus|ein|ent|er|ge|her|hin|nach|un|ver|vor|weg|zer|zu)(?=[^aeiouäöü])/;
const compoundPrefixes = /^(?:ab|an|auf|aus|ein|her|hin|nach|vor|weg|zu)/;
const suffixStress = /(?:tion|sion|ität|ieren|ismus|istisch|logie|grafie|nomie|physik|ment|eur|ade|ette|ik|ant|ent)/g;

function rulePronunciation(word) {
  const prefix = word.match(wordBoundaries)?.[0] ?? '';
  const prefixIsWeak = /^(?:be|ge|ent|er|ver|zer|emp)/.test(word) &&
    [...word].filter(hasVowel).length > 1;
  let stressAt = prefixIsWeak ? (word.match(/^(?:be|ge|ent|er|ver|zer|emp)/)?.[0].length ?? 0) : 0;
  let target = -1;
  for (const match of word.matchAll(suffixStress)) {
    const tail = word.slice(match.index + match[0].length);
    if (/^(?:e|en|er|es|s|n|t|ung)?$/.test(tail)) {
      target = match.index + (match[0].match(/[aeiouäöyü](?![aeiouäöyü])/u)?.index ?? 0);
      stressAt = Math.max(stressAt, match.index);
    }
  }
  const sounds = [];
  let vowelCount = 0;
  const emit = (symbol, at) => {
    sounds.push({ symbol, at, stress: 0 });
    if (isVowel(symbol)) vowelCount++;
  };
  for (let i = 0; i < word.length;) {
    const char = word[i], rest = word.slice(i), next = word[i + 1] ?? '';
    const pair = rest.slice(0, 2), prev = word[i - 1] ?? '';
    let width = 1;
    const block = (symbol, count) => { emit(symbol, i); width = count; };
    if (rest.startsWith('tsch')) block('tʃ', 4);
    else if (rest.startsWith('dsch')) block('dʒ', 4);
    else if (rest.startsWith('sch')) block('ʃ', 3);
    else if (rest.startsWith('chs')) { emit('k', i); block('s', 3); }
    else if (rest.startsWith('ch')) block(/[aou]/.test(prev) && !/[ieäöü]/.test(word[i - 2] ?? '') ? 'x' : 'ç', 2);
    else if (pair === 'st' || pair === 'sp') {
      emit(i === 0 || (i === prefix.length && compoundPrefixes.test(prefix)) ? 'ʃ' : 's', i);
      block(next, 2);
    } else if (pair === 'ng' && (i + 2 === word.length || !/^[aeiouäöü]/.test(rest.slice(2)) ||
        /^(?:e|en|er|es|em|ern|end)$/.test(rest.slice(2)))) block('ŋ', 2);
    else if (pair === 'nk') { emit('ŋ', i); block('k', 2); }
    else if (pair === 'qu') { emit('k', i); block('v', 2); }
    else if (pair === 'pf') block('pf', 2);
    else if (pair === 'tz') block('ts', 2);
    else if (pair === 'ck') block('k', 2);
    else if (pair === 'ph') block('f', 2);
    else if (pair === 'th') block('t', 2);
    else if (/^tions?(?:[a-z]*)$/.test(rest)) { emit('ts', i); emit('j', i + 1); block('oː', 3); }
    else if (vowelPairs[pair]) block(vowelPairs[pair], 2);
    else if (hasVowel(char)) {
      const ending = rest.match(/^e([lmnrs]?)(?:[st])?$/);
      if (i === 0) emit('ʔ', i);
      if (char === 'e' && vowelCount && (ending || (prefixIsWeak && i < stressAt))) {
        if (ending?.[1] === 'r') block('ɐ', 2);
        else emit('ə', i);
      } else {
        const cluster = rest.slice(1).match(/^[^aeiouäöüyéèêáàâô]+/)?.[0] ?? '';
        const vowelAfter = hasVowel(rest[1 + cluster.length]);
        const lengthened = next === 'h' && !hasVowel(rest[2]);
        const hardShort = /^(.)\1|^(?:ck|tz|pf|ng|nk|sch|st|sp|ch|x|z)/.test(cluster);
        const open = !cluster || lengthened || (!hardShort && (cluster.length === 1 && vowelAfter ||
          cluster.length === 1 && !/[iuy]/.test(char) && /[bdglmnrt]/.test(next) ||
          vowelAfter && /^[bdfgkpt][lr]$/.test(cluster)));
        block((open ? long : short)[char], lengthened ? 2 : 1);
      }
    } else if (char === 'r') {
      const before = sounds.at(-1)?.symbol;
      emit(before?.endsWith('ː') && !hasVowel(next) ? 'ɐ' : 'ʁ', i);
    } else if (char === 'x') { emit('k', i); emit('s', i); }
    else if (char === 'c') emit(/[ieyäö]/.test(next) ? 'ts' : 'k', i);
    else if (char === 's') block(next === 's' ? 's' : hasVowel(next) ? 'z' : 's', next === 's' ? 2 : 1);
    else if (char === 'g' && prev === 'i' && /^(?:g|gs|gst|gt|glich|gkeit|gkeiten)$/.test(rest)) emit('ç', i);
    else if (char === 'h' && hasVowel(prev)) {
      // The adjacent vowel realizes a length mark or begins a new syllable.
    } else if (Object.hasOwn(consonants, char)) {
      const widthHere = next === char ? 2 : 1;
      const after = word[i + widthHere] ?? '';
      const devoiced = { b: 'p', d: 't', g: 'k' };
      block(devoiced[char] && (!after || /[kstpf]/.test(after)) ? devoiced[char] : consonants[char], widthHere);
    }
    i += width;
  }
  const nuclei = sounds.filter(item => isVowel(item.symbol) && !['ə', 'ɐ'].includes(item.symbol));
  const stressed = (target >= 0 ? nuclei.findLast(item => item.at <= target && item.at >= stressAt) : null)
    ?? nuclei.find(item => item.at >= stressAt) ?? nuclei[0];
  if (stressed) stressed.stress = 1;
  return sounds.map(({ symbol, stress }) => ({ symbol, stress }));
}

const punctuation = { ',': 135, ';': 215, ':': 195, '.': 290, '!': 300, '?': 315, '—': 175, '…': 360, '¶': 520 };
const tokenPattern = /[\p{L}]+|[,.!?:;—…¶]+/gu;

export const german = Object.freeze({
  id: 'de',
  phonemize(input) {
    const normalized = normalizeGerman(input);
    const tokens = normalized.match(tokenPattern) ?? [];
    const sequence = [];
    let wordIndex = 0;
    for (const token of tokens) {
      if (Object.hasOwn(punctuation, token[0])) {
        const contour = token.includes('?') ? 'question' : token.includes('!') ? 'exclamation' :
          /[.…¶]/u.test(token) ? 'statement' : 'continuation';
        const pauseMs = Math.max(...[...token].map(char => punctuation[char]));
        if (sequence.length) sequence.push({ symbol: '_', durationMs: pauseMs, contour });
        continue;
      }
      const known = exceptions.get(token);
      const sounds = known ? parsePhonemes(known) : rulePronunciation(token);
      if (known && !sounds.some(item => item.stress)) {
        const nucleus = sounds.find(item => isVowel(item.symbol));
        if (nucleus) nucleus.stress = 1;
      }
      const strength = reduced.has(token) ? .26 : 1;
      sequence.push(...sounds.map(({ symbol, stress }, index) => ({
        symbol, stress: stress * strength, word: wordIndex, wordStart: index === 0,
        wordEnd: index === sounds.length - 1, reduced: strength < 1
      })));
      wordIndex++;
    }
    return { normalized, sequence };
  }
});
