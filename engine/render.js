import { clamp } from './config.js';
import { gestureAt, neutral } from './gestures.js';

const TAU = 2 * Math.PI;
const bandwidths = [85, 115, 150, 230];

class Resonator {
  cosine = 0;
  sine = 0;
  driveReal = 0;
  driveImaginary = 0;
  real = 0;
  imaginary = 0;

  tune(hz, bandwidth, sampleRate, unityAtPeak = false) {
    const angle = TAU * clamp(hz, 65, sampleRate * .46) / sampleRate;
    const r = Math.exp(-Math.PI * bandwidth / sampleRate);
    const c = Math.cos(angle), s = Math.sin(angle);
    this.cosine = r * c;
    this.sine = r * s;
    this.driveReal = unityAtPeak ? (1 - r) * Math.hypot(1 - r * Math.cos(2 * angle), r * Math.sin(2 * angle))
      : 1 - 2 * this.cosine + r * r;
    this.driveImaginary = -this.driveReal * c / s;
  }

  process(input) {
    // Rotation followed by radial decay keeps existing state bounded when tuning moves.
    const real = this.cosine * this.real - this.sine * this.imaginary + this.driveReal * input;
    this.imaginary = this.sine * this.real + this.cosine * this.imaginary + this.driveImaginary * input;
    this.real = real;
    return real;
  }
}

function noiseGenerator(seed) {
  let state = (seed >>> 0) || 0x983f5b2d;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2147483648 - 1;
  };
}

export function* renderBlocks(plan, config, { sampleRate = 24000, seed = 0x79451d } = {}) {
  if (!Number.isInteger(sampleRate) || sampleRate < 16000 || sampleRate > 48000) {
    throw new RangeError('Sample rate must be an integer from 16,000 to 48,000 Hz.');
  }
  if (!Number.isInteger(seed)) throw new TypeError('Seed must be an integer.');
  if (plan.durationMs > 180000) throw new RangeError('Utterance exceeds three minutes. Render it in sections.');
  const { segments } = plan;
  const tailMs = segments.length ? 28 : 0;
  const samples = new Float32Array(Math.ceil((plan.durationMs + tailMs) * sampleRate / 1000));
  const oral = bandwidths.map(() => new Resonator());
  const upper = [new Resonator(), new Resonator(), new Resonator()];
  const nasal = new Resonator();
  const murmur = new Resonator();
  const turbulence = new Resonator();
  nasal.tune(290, 90 * config.damping, sampleRate);
  murmur.tune(890, 190 * config.damping, sampleRate, true);

  const random = noiseGenerator(seed);
  const shape = { formants: [...neutral] };
  const scale = 17 / config.tractLength;
  const formantScales = [config.vowelOpenness, config.tractShape, config.resonance, config.resonance];
  const step = Math.max(1, Math.round(sampleRate * .001));
  let index = 0, phase = 0, previousFlow = 0, pulse = 0, jitter = 0;
  let noiseLow = 0, glottalLow = 0, dc = 0, outputLow = 0, notchX = 0, notchY = 0;
  const glottalSmoothing = 1 - Math.exp(-TAU * (7200 - 6240 * config.glottalTilt) / sampleRate);
  const zero = 2 * Math.cos(TAU * 940 / sampleRate);
  const notchRadius = Math.exp(-Math.PI * 420 / sampleRate);
  let notchX2 = 0, notchY2 = 0;
  const outputSmoothing = 1 - Math.exp(-TAU * 6800 / sampleRate);
  const noiseSmoothing = 1 - Math.exp(-TAU * 1310 / sampleRate);
  const dcSmoothing = 1 - Math.exp(-TAU * 27 / sampleRate);
  const noiseScale = Math.sqrt(sampleRate / 24000);
  let frequency = config.pitch, pitchStep = 0;
  let voiceGain = 0, breathGain = 0, frictionGain = 0, nasalLevel = 0, closure = 0, volume = 0;
  let voiceStep = 0, breathStep = 0, frictionStep = 0, nasalStep = 0, closureStep = 0, volumeStep = 0;

  for (let i = 0; i < samples.length; i++) {
    if (i % step === 0) {
      const ms = (i + step) * 1000 / sampleRate;
      while (index < segments.length - 1 && ms >= segments[index].endMs) index++;
      gestureAt(segments, index, ms, config, shape);
      const closing = ms >= plan.durationMs;
      const flutter = config.instability * (.031 * Math.sin(ms * .034) + .022 * Math.sin(ms * .062));
      pitchStep = (clamp(config.pitch * shape.pitch * (1 + flutter), 29, 780) - frequency) / step;
      voiceStep = ((closing ? 0 : shape.voice * config.periodicity) - voiceGain) / step;
      breathStep = ((closing ? 0 : (shape.voice * (.021 + .45 * config.breathiness +
        .73 * (1 - config.periodicity)) + .66 * shape.aspiration) * config.noise) - breathGain) / step;
      frictionStep = ((closing ? 0 : shape.turbulence * config.noise) - frictionGain) / step;
      volumeStep = ((closing ? 0 : shape.gain) - volume) / step;
      nasalStep = (shape.nasal - nasalLevel) / step;
      closureStep = (shape.closure - closure) / step;
      let previousHz = 80;
      for (let f = 0; f < oral.length; f++) {
        const hz = clamp((neutral[f] + (shape.formants[f] - neutral[f]) * config.articulation) *
          scale * formantScales[f], previousHz + 95, sampleRate * (.39 + .02 * f));
        const bandwidth = bandwidths[f] * config.damping;
        oral[f].tune(hz, bandwidth, sampleRate);
        if (f > 0) upper[f - 1].tune(hz, bandwidth, sampleRate, true);
        previousHz = hz;
      }
      turbulence.tune(shape.noiseHz * Math.sqrt(scale), shape.noiseBw, sampleRate, true);
    }
    frequency += pitchStep;
    voiceGain += voiceStep;
    breathGain += breathStep;
    frictionGain += frictionStep;
    volume += volumeStep;
    nasalLevel += nasalStep;
    closure += closureStep;
    phase += frequency * (1 + jitter) / sampleRate;
    if (phase >= 1) {
      phase -= 1;
      pulse++;
      jitter = random() * config.instability * .082;
    }

    // Skewed flow pulse, lip radiation approximation, and independent airflow noise.
    const open = phase / config.glottalOpen;
    const rise = .77;
    const flow = open < 1 ? (open < rise ? Math.sin(Math.PI * .5 * open / rise) ** 2 :
      Math.cos(Math.PI * .5 * (open - rise) / (1 - rise)) ** 2) *
      (1 - (pulse % 2) * config.roughness * .78) : 0;
    const radiation = (flow - previousFlow) * sampleRate / 5700;
    previousFlow = flow;
    const noise = random() * noiseScale;
    noiseLow += noiseSmoothing * (noise - noiseLow);
    const air = noise - noiseLow * .72;
    glottalLow += glottalSmoothing * (radiation - glottalLow);
    const source = (.34 * flow + 1.3 * glottalLow) * voiceGain;
    const oralInput = (source + air * breathGain) * (1 - .981 * closure);
    let oralSound = oralInput;
    for (const filter of oral) oralSound = filter.process(oralSound);
    // A compact closure pulse excites upper tract modes even at a low fundamental.
    const shut = (phase - .91 * config.glottalOpen) / (frequency * (.00023 + .00019 * config.glottalTilt));
    const collision = Math.max(0, 1 - shut * shut) ** 2 * (1 - (pulse % 2) * config.roughness * .78);
    const emphasized = (collision * voiceGain * (1 - .66 * config.glottalTilt) * Math.sqrt(126 / frequency) +
      air * breathGain * .54) * (1 - .98 * closure);
    const upperModes = 5.9 * upper[0].process(emphasized) + 2.45 * upper[1].process(emphasized) +
      1.2 * upper[2].process(emphasized);
    oralSound = .72 * oralSound + upperModes;
    const notch = oralSound - zero * notchX + notchX2 +
      zero * notchRadius * notchY - notchRadius * notchRadius * notchY2;
    notchX2 = notchX;
    notchY2 = notchY;
    notchX = oralSound;
    notchY = notch;
    const nose = nasal.process((source + air * breathGain) * (1 - .54 * closure)) +
      .28 * murmur.process(source + air * breathGain);
    const front = turbulence.process(air) + .12 * air;
    const tract = oralSound * (1 - .84 * nasalLevel) + .26 * nasalLevel * notch + 1.45 * nasalLevel * nose;
    const mixed = (tract * .55 + front * frictionGain * 1.45) * volume * config.intensity;
    dc += dcSmoothing * (mixed - dc);
    outputLow += outputSmoothing * (mixed - dc - outputLow);
    const ramp = Math.min(1, i / (sampleRate * .005), (samples.length - 1 - i) / (sampleRate * .012));
    samples[i] = ramp * outputLow / (1 + Math.abs(outputLow) / .925);
    if ((i + 1) % (step * 100) === 0) yield (i + 1) / samples.length;
  }
  return { samples, sampleRate, duration: samples.length / sampleRate };
}

export function render(plan, config, options) {
  const blocks = renderBlocks(plan, config, options);
  let step = blocks.next();
  while (!step.done) step = blocks.next();
  return step.value;
}
