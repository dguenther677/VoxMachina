import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createVoice, encodeWav, presets } from '../engine/index.js';
import { pairs, presetPrompt, prompts } from './corpus.js';

const destination = new URL('../samples/', import.meta.url);

async function save(id, clip) {
  const name = `${id}.wav`;
  const wav = new Uint8Array(encodeWav(clip));
  await writeFile(new URL(name, destination), wav);
  return { file: name, seconds: Number(clip.duration.toFixed(5)),
    sha256: createHash('sha256').update(wav).digest('hex') };
}

await mkdir(destination, { recursive: true });
const voices = await Promise.all(presets.map(async preset => ({
  ...await save(`preset-${preset.id}`, createVoice({ preset: preset.id }).renderText(presetPrompt)),
  id: preset.id, name: preset.name, category: preset.category
})));
const studio = createVoice();
const sentences = await Promise.all(prompts.map(async (text, i) => ({
  ...await save(`sentence-${i + 1}`, studio.renderText(text)), text
})));
const contrasts = [];
for (const [i, [left, right, ipaLeft, ipaRight]] of pairs.entries()) {
  for (const [j, [text, ipa]] of [[left, ipaLeft], [right, ipaRight]].entries()) {
    // Reproducible concealed presentation order for a listener who hasn't read the answers.
    const index = ((2 * i + j) * 13 + 7) % (pairs.length * 2);
    contrasts.push({ ...await save(`contrast-${String(index + 1).padStart(2, '0')}`, studio.renderPhonemes(ipa)),
      text, ipa, choices: [left, right], order: index });
  }
}
contrasts.sort((a, b) => a.order - b.order);
await writeFile(new URL('manifest.json', destination), JSON.stringify({
  sampleRate: 24000, format: 'mono PCM16', presetPrompt, voices, sentences, contrasts
}, null, 2) + '\n');
console.log(`Rendered ${voices.length} voice, ${sentences.length} sentence and ${contrasts.length} contrast WAV files.`);
