import { AudioTransport } from './audio.js';
import { defaultVoice, exportVoice, importVoice, validateVoice } from './config.js';
import { german } from './german.js';
import { planArticulation, planPhonemes } from './gestures.js';
import { parsePhonemes } from './phonemes.js';
import { getPreset } from './presets.js';
import { render, renderBlocks } from './render.js';

export { encodeWav } from './audio.js';
export { defaultVoice, definitions, parameters, validateVoice, exportVoice, importVoice } from './config.js';
export { german, normalizeGerman } from './german.js';
export { parsePhonemes, phonemes } from './phonemes.js';
export { getPreset, presets } from './presets.js';

const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));

export class Voice {
  #config;
  #language;
  #transport;
  #run;
  #disposed = false;
  #listeners = new Set();
  #state = { synthesis: 'idle', playback: 'idle', progress: 0 };

  constructor({ preset = 'studio', parameters = {}, language = german, context, destination } = {}) {
    if (typeof language?.phonemize !== 'function') throw new TypeError('A language must provide phonemize(text).');
    this.#config = validateVoice(parameters, getPreset(preset).parameters);
    this.#language = language;
    this.#transport = new AudioTransport({ context, destination }, playback => this.#setState({ playback }));
  }

  get parameters() { return { ...this.#config }; }
  get state() { return Object.freeze({ ...this.#state }); }

  #checkOpen() {
    if (this.#disposed) throw new Error('This voice has been disposed.');
  }

  #setState(patch) {
    Object.assign(this.#state, patch);
    const snapshot = this.state;
    for (const listener of this.#listeners) {
      try {
        listener(snapshot);
      } catch (error) {
        if (globalThis.reportError) globalThis.reportError(error);
        else console.error(error);
      }
    }
  }

  subscribe(listener) {
    this.#checkOpen();
    if (typeof listener !== 'function') throw new TypeError('Expected a state listener function.');
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  configure(patch) {
    this.#checkOpen();
    this.#config = validateVoice(patch, this.#config);
    return this.parameters;
  }

  reset(preset) {
    this.#checkOpen();
    this.#config = { ...(preset === undefined ? defaultVoice : getPreset(preset).parameters) };
    return this.parameters;
  }

  exportConfiguration() { return exportVoice(this.#config); }

  loadConfiguration(value) {
    this.#checkOpen();
    this.#config = importVoice(value);
    return this.parameters;
  }

  prepareText(input) {
    this.#checkOpen();
    const { normalized, sequence } = this.#language.phonemize(input);
    return { normalized, sequence, ...planPhonemes(sequence, this.#config) };
  }

  preparePhonemes(input) {
    this.#checkOpen();
    const sequence = parsePhonemes(input);
    return { sequence, ...planPhonemes(sequence, this.#config) };
  }

  prepareArticulation(input) {
    this.#checkOpen();
    return planArticulation(input);
  }

  renderText(input, options) { return render(this.prepareText(input), this.#config, options); }
  renderPhonemes(input, options) { return render(this.preparePhonemes(input), this.#config, options); }
  renderArticulation(input, options) { return render(this.prepareArticulation(input), this.#config, options); }

  async synthesizeText(input, options) { return this.#synthesize(this.prepareText(input), options); }
  async synthesizePhonemes(input, options) { return this.#synthesize(this.preparePhonemes(input), options); }
  async synthesizeArticulation(input, options) { return this.#synthesize(this.prepareArticulation(input), options); }

  async #synthesize(plan, options = {}) {
    this.cancelSynthesis();
    const signal = options.signal;
    signal?.throwIfAborted();
    const run = new AbortController();
    this.#run = run;
    const blocks = renderBlocks(plan, this.#config, options);
    this.#setState({ synthesis: 'synthesizing', progress: 0 });
    let completed = false;
    try {
      // Short cooperative yields keep input and interruption responsive even on long utterances.
      await nextTask();
      for (;;) {
        run.signal.throwIfAborted();
        signal?.throwIfAborted();
        const block = blocks.next();
        if (block.done) {
          completed = true;
          return block.value;
        }
        this.#setState({ progress: block.value });
        await nextTask();
      }
    } finally {
      blocks.return();
      if (this.#run === run) {
        this.#run = undefined;
        this.#setState({ synthesis: 'idle', progress: completed ? 1 : 0 });
      }
    }
  }

  resumeAudio() {
    this.#checkOpen();
    return this.#transport.resume();
  }

  play(audio, route) {
    this.#checkOpen();
    return this.#transport.play(audio, route);
  }

  cancelSynthesis() {
    if (!this.#run) return;
    const run = this.#run;
    this.#run = undefined;
    run.abort();
    this.#setState({ synthesis: 'idle', progress: 0 });
  }

  stopPlayback() { this.#transport.stop(); }

  stop() {
    this.cancelSynthesis();
    this.stopPlayback();
  }

  async dispose() {
    if (this.#disposed) return;
    this.#disposed = true;
    this.stop();
    this.#listeners.clear();
    await this.#transport.close();
  }
}

export const createVoice = options => new Voice(options);
