export function encodeWav({ samples, sampleRate }) {
  if (!(samples instanceof Float32Array) || !Number.isInteger(sampleRate) || sampleRate < 1) {
    throw new TypeError('Expected Float32Array samples and an integer sample rate.');
  }
  const bytes = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(bytes);
  const tag = (offset, value) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  tag(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Number.isFinite(samples[i]) ? Math.min(1, Math.max(-1, samples[i])) : 0;
    view.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
  }
  return bytes;
}

export class AudioTransport {
  #context;
  #owned;
  #destination;
  #active;
  #update;

  constructor(options, update) {
    if (options.context && options.destination && options.destination.context !== options.context) {
      throw new TypeError('Destination is associated with a different context.');
    }
    this.#context = options.context ?? options.destination?.context;
    this.#destination = options.destination;
    this.#update = update;
  }

  get context() {
    if (!this.#context) {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Context) throw new Error('Web Audio is unavailable. Use the PCM or WAV output in this environment.');
      this.#context = this.#owned = new Context();
    }
    return this.#context;
  }

  async resume() {
    const context = this.context;
    if (context.state !== 'running') await context.resume();
    return context;
  }

  async play(audio, { destination, context } = {}) {
    if (!(audio?.samples instanceof Float32Array) || !audio.samples.length ||
        !Number.isInteger(audio.sampleRate) || audio.sampleRate < 8000 || audio.sampleRate > 96000) {
      throw new TypeError('Expected a nonempty mono PCM result with a valid sample rate.');
    }
    const target = destination ?? this.#destination;
    const graph = context ?? target?.context ?? this.context;
    if (target && target.context !== graph) throw new TypeError('Destination is associated with a different context.');
    this.stop();
    const controller = new AbortController();
    const run = { controller, graph };
    this.#active = run;
    this.#update('starting');
    try {
      if (controller.signal.aborted) return false;
      if (graph.state !== 'running') {
        const cancel = new Promise(resolve => controller.signal.addEventListener('abort', resolve, { once: true }));
        await Promise.race([graph.resume(), cancel]);
      }
      if (controller.signal.aborted) return false;
      run.source = graph.createBufferSource();
      run.gain = graph.createGain();
      const buffer = graph.createBuffer(1, audio.samples.length, audio.sampleRate);
      buffer.copyToChannel(audio.samples, 0);
      run.source.buffer = buffer;
      run.source.connect(run.gain);
      run.gain.connect(target ?? graph.destination);
      run.source.onended = () => this.#finish(run);
      run.source.start();
      run.started = true;
      this.#update('playing');
      return true;
    } catch (error) {
      this.#finish(run);
      throw error;
    }
  }

  #finish(run) {
    if (run.source) {
      run.source.onended = null;
      run.source.disconnect();
    }
    run.gain?.disconnect();
    if (this.#active === run) {
      this.#active = undefined;
      this.#update('idle');
    }
  }

  stop() {
    const run = this.#active;
    if (!run) return;
    this.#active = undefined;
    run.controller.abort();
    if (run.started && run.graph.state !== 'closed') {
      const time = run.graph.currentTime;
      run.gain.gain.setTargetAtTime(0, time, .003);
      run.source.stop(time + .016);
    } else {
      this.#finish(run);
    }
    this.#update('idle');
  }

  async close() {
    this.stop();
    if (this.#owned && this.#owned.state !== 'closed') await this.#owned.close();
  }
}
