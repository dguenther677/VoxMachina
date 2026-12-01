import { createVoice, encodeWav, exportVoice, getPreset, importVoice, parameters, presets } from '../engine/index.js';

const byId = id => document.getElementById(id);
const input = byId('speech-input');
const presetPicker = byId('preset');
const status = byId('status');
const voiceStatus = byId('voice-status');
const voice = createVoice();
const cacheKey = 'voxmachina.custom-presets.v1';
const modes = {
  text: { label: 'German speech text', hint: 'Enter German text. Punctuation shapes phrasing and pauses.', max: 20000,
    value: input.value, lang: 'de', prepare: 'prepareText', synthesize: 'synthesizeText' },
  phonemes: { label: 'IPA phoneme sequence', hint: 'Enter German IPA. Use ˈ for stress and _ for a pause.',
    max: 30000, value: 'ˈɡuːtən ˈmɔʁɡən _ ɪç ˈʃpʁɛçə dɔʏtʃ', prepare: 'preparePhonemes', synthesize: 'synthesizePhonemes' },
  articulation: { label: 'Articulation JSON frames', hint: 'Enter timed JSON frames. Between frames, omitted parameters retain their last values.',
    max: 500000, value: JSON.stringify([
      { durationMs: 200, voice: 1, formants: [730, 1270, 2500, 3500] },
      { durationMs: 190, voice: 1, formants: [315, 2200, 2900, 3700] },
      { durationMs: 220, voice: 1, formants: [315, 800, 2370, 3450] }
    ], null, 2), prepare: 'prepareArticulation', synthesize: 'synthesizeArticulation' }
};
let mode = 'text';
let result;
let request = 0;
let working = false;
let custom = [];
const controls = new Map();

function message(node, text, error = false) {
  node.textContent = text;
  node.classList.toggle('error', error);
}

function restoreCustom() {
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey) ?? '[]');
    if (!Array.isArray(saved)) throw new TypeError('Expected an array of custom presets.');
    custom = saved.flatMap(item => {
      if (!item || typeof item.id !== 'string' || !item.id.startsWith('custom-') ||
          typeof item.name !== 'string' || !item.name.trim()) return [];
      try {
        return [{ id: item.id, name: item.name, parameters: importVoice(item.configuration) }];
      } catch {
        return [];
      }
    });
  } catch {
    message(voiceStatus, 'Browser storage is unavailable or contains unreadable presets.', true);
  }
}

function optionGroup(label, voices) {
  const group = document.createElement('optgroup');
  group.label = label;
  for (const { id, name } of voices) group.append(new Option(name, id));
  return group;
}

function populatePresets(selection = 'studio') {
  const groups = new Map();
  for (const item of presets) {
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }
  presetPicker.replaceChildren(...[...groups].map(([label, voices]) => optionGroup(label, voices)));
  if (custom.length) presetPicker.append(optionGroup('Custom', custom));
  presetPicker.value = selection;
}

function selectedPreset() {
  const id = presetPicker.value;
  return id.startsWith('custom-') ? custom.find(item => item.id === id) : getPreset(id);
}

function loadSelected() {
  const item = selectedPreset();
  if (!item) return;
  voice.configure(item.parameters);
  byId('preset-description').textContent = item.description ?? 'Custom preset stored in this browser.';
  updateControls();
}

function addControls() {
  for (const [category, specs] of Object.entries(parameters)) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = category;
    details.append(summary);
    for (const [key, spec] of Object.entries(specs)) {
      const row = document.createElement('div');
      row.className = 'control';
      const top = document.createElement('div');
      top.className = 'control-top';
      const label = document.createElement('label');
      const output = document.createElement('output');
      const slider = document.createElement('input');
      const hint = document.createElement('p');
      slider.type = 'range';
      slider.id = `parameter-${key}`;
      slider.min = spec.min;
      slider.max = spec.max;
      slider.step = spec.step;
      hint.id = `effect-${key}`;
      hint.className = 'hint';
      hint.textContent = spec.effect;
      slider.setAttribute('aria-describedby', hint.id);
      label.htmlFor = slider.id;
      label.textContent = spec.label;
      output.htmlFor = slider.id;
      top.append(label, output);
      row.append(top, slider, hint);
      details.append(row);
      const sync = value => {
        slider.value = value;
        output.textContent = `${Number(slider.value)}${spec.unit ? ' ' + spec.unit : ''}`;
      };
      controls.set(key, sync);
      slider.addEventListener('input', () => sync(voice.configure({ [key]: slider.valueAsNumber })[key]));
    }
    byId('settings').append(details);
  }
}

function updateControls() {
  for (const [key, value] of Object.entries(voice.parameters)) controls.get(key)(value);
}

function setMode(next) {
  modes[mode].value = input.value;
  mode = next;
  const settings = modes[mode];
  input.value = settings.value;
  input.dataset.mode = mode;
  input.maxLength = settings.max;
  input.lang = settings.lang ?? 'en';
  input.spellcheck = mode === 'text';
  byId('input-label').textContent = settings.label;
  byId('input-help').textContent = settings.hint;
  for (const button of document.querySelectorAll('[data-mode][aria-pressed]')) {
    const active = button.dataset.mode === mode;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function drawWaveform() {
  const canvas = byId('waveform');
  const box = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(box.width * scale));
  canvas.height = Math.max(1, Math.round(box.height * scale));
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const { width, height } = canvas;
  const center = height / 2;
  pen.strokeStyle = '#46534d';
  pen.beginPath();
  pen.moveTo(0, center);
  pen.lineTo(width, center);
  pen.stroke();
  if (!result) return;
  pen.strokeStyle = '#c4f28a';
  pen.beginPath();
  const data = result.samples;
  for (let x = 0; x < width; x++) {
    const start = Math.floor(x * data.length / width);
    const end = Math.min(data.length, Math.max(start + 1, Math.floor((x + 1) * data.length / width)));
    let low = 0, high = 0;
    for (let i = start; i < end; i++) {
      low = Math.min(low, data[i]);
      high = Math.max(high, data[i]);
    }
    pen.moveTo(x, center * (1 - low * .9));
    pen.lineTo(x, center * (1 - high * .9));
  }
  pen.stroke();
}

function updateState(state) {
  byId('stop').disabled = !working && state.synthesis === 'idle' && state.playback === 'idle';
  byId('progress-bar').style.width = `${100 * state.progress}%`;
  if (state.synthesis === 'synthesizing') message(status, 'Synthesizing…');
  else if (state.playback === 'starting') message(status, 'Starting audio…');
  else if (state.playback === 'playing') message(status, 'Playing');
  else if (!working && !status.classList.contains('error') && status.textContent !== 'Stopped') {
    message(status, result ? 'Audio ready' : 'Ready');
  }
}

async function speak(preview = false) {
  const run = ++request;
  working = true;
  voice.stop();
  updateState(voice.state);
  try {
    const kind = preview ? 'text' : mode;
    const settings = modes[kind];
    const raw = preview ? 'Guten Morgen! Diese Stimme spricht Deutsch.' : input.value;
    if (!raw.trim()) throw new Error('Enter something to synthesize.');
    const data = kind === 'articulation' ? JSON.parse(raw) : raw;
    const preparation = voice[settings.prepare](data);
    if (!preparation.segments.some(segment => segment.kind !== 'pause')) throw new Error('Input contains no speech or articulation.');
    const unlock = voice.resumeAudio();
    const [audio] = await Promise.all([voice[settings.synthesize](data), unlock]);
    if (run !== request) return;
    result = audio;
    byId('wav').disabled = false;
    byId('audio-meta').textContent = `${audio.duration.toFixed(2)} s · ${audio.sampleRate / 1000} kHz`;
    byId('phoneme-output').textContent = preparation.sequence?.map(item => item.symbol).join(' ') ??
      `${preparation.segments.length} direct articulation frames.`;
    drawWaveform();
    await voice.play(audio);
  } catch (error) {
    if (run === request) {
      voice.stop();
      message(status, error.message, true);
    }
  } finally {
    if (run === request) {
      working = false;
      updateState(voice.state);
    }
  }
}

function download(data, type, filename) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const dialog = byId('save-dialog');
const nameInput = byId('preset-name');
let duplicating = false;

function promptSave(copy) {
  const current = selectedPreset();
  duplicating = copy;
  byId('save-title').textContent = copy ? 'Duplicate preset' : 'Save preset';
  nameInput.value = current ? `${current.name}${copy || !current.id.startsWith('custom-') ? ' copy' : ''}` : '';
  dialog.showModal();
  nameInput.select();
}

byId('save-form').addEventListener('submit', event => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) return;
  const current = selectedPreset();
  const id = !duplicating && current?.id.startsWith('custom-') ? current.id : `custom-${crypto.randomUUID()}`;
  const item = { id, name, parameters: voice.parameters };
  const existing = custom.findIndex(other => other.id === id);
  const updated = [...custom];
  if (existing < 0) updated.push(item);
  else updated[existing] = item;
  try {
    localStorage.setItem(cacheKey, JSON.stringify(updated.map(preset => ({
      id: preset.id, name: preset.name, configuration: JSON.parse(exportVoice(preset.parameters))
    }))));
    custom = updated;
    populatePresets(id);
    loadSelected();
    message(voiceStatus, `Saved “${name}”.`);
    dialog.close();
  } catch {
    dialog.close();
    message(voiceStatus, 'Could not save in this browser. You can export the configuration as JSON.', true);
  }
});

restoreCustom();
populatePresets();
addControls();
loadSelected();
voice.subscribe(updateState);
for (const button of document.querySelectorAll('[data-mode][aria-pressed]')) {
  button.addEventListener('click', () => setMode(button.dataset.mode));
}
presetPicker.addEventListener('change', () => { loadSelected(); message(voiceStatus, ''); });
byId('reset').addEventListener('click', () => { loadSelected(); message(voiceStatus, 'Reset to the selected preset.'); });
byId('speak').addEventListener('click', () => speak());
byId('preview').addEventListener('click', () => speak(true));
byId('stop').addEventListener('click', () => {
  request++;
  working = false;
  voice.stop();
  message(status, 'Stopped');
  updateState(voice.state);
});
byId('wav').addEventListener('click', () => {
  if (result) download(encodeWav(result), 'audio/wav', 'voxmachina-speech.wav');
});
byId('save').addEventListener('click', () => promptSave(false));
byId('duplicate').addEventListener('click', () => promptSave(true));
byId('cancel-save').addEventListener('click', () => dialog.close());
byId('export').addEventListener('click', () => download(voice.exportConfiguration(), 'application/json', 'voxmachina-voice.json'));
byId('import').addEventListener('click', () => byId('file').click());
byId('file').addEventListener('change', async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 100000) throw new RangeError('Configuration exceeds 100 KB.');
    voice.loadConfiguration(await file.text());
    message(voiceStatus, `Loaded “${file.name}”. Save it to keep it in the preset list.`);
    updateControls();
  } catch (error) {
    message(voiceStatus, error.message, true);
  }
});
new ResizeObserver(drawWaveform).observe(byId('waveform'));
