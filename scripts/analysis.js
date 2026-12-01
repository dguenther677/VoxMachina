export function signalStats(samples) {
  let peak = 0, power = 0, jump = 0, zeroCrossings = 0;
  let previous = 0;
  for (const sample of samples) {
    if (!Number.isFinite(sample)) throw new Error('Nonfinite output sample.');
    peak = Math.max(peak, Math.abs(sample));
    power += sample * sample;
    jump = Math.max(jump, Math.abs(sample - previous));
    if (sample * previous < 0) zeroCrossings++;
    previous = sample;
  }
  return { peak, rms: Math.sqrt(power / Math.max(1, samples.length)), jump, zeroCrossings };
}

export function pitchCorrelation(samples, sampleRate, pitch, start = .055, length = .070) {
  const lag = Math.round(sampleRate / pitch);
  const first = Math.round(start * sampleRate);
  const last = Math.min(samples.length - lag, first + Math.round(sampleRate * length));
  let dot = 0, a = 0, b = 0;
  for (let i = first; i < last; i++) {
    const x = samples[i], y = samples[i + lag];
    dot += x * y;
    a += x * x;
    b += y * y;
  }
  return a && b ? dot / Math.sqrt(a * b) : 0;
}

export function spectrum(samples, sampleRate, offset, duration, frequencies) {
  const start = Math.round(offset * sampleRate);
  const length = Math.min(samples.length - start, Math.round(duration * sampleRate));
  if (length < 2) throw new RangeError('Spectrum window lies outside the sample.');
  const window = Float64Array.from(samples.subarray(start, start + length), (sample, i) =>
    sample * (.5 - .5 * Math.cos(2 * Math.PI * i / (length - 1))));
  return frequencies.map(hz => {
    const coefficient = 2 * Math.cos(2 * Math.PI * hz / sampleRate);
    let s1 = 0, s2 = 0;
    for (const sample of window) {
      const current = sample + coefficient * s1 - s2;
      s2 = s1;
      s1 = current;
    }
    return Math.max(0, s1 * s1 + s2 * s2 - coefficient * s1 * s2);
  });
}

export function bandPowers(samples, sampleRate, offset, duration) {
  const edges = [0, 400, 800, 1400, 2400, 3700, 5200, 7600, 10500];
  const frequencies = Array.from({ length: 210 }, (_, index) => 50 * (index + 1));
  const powers = spectrum(samples, sampleRate, offset, duration, frequencies);
  return edges.slice(1).map((edge, index) => powers.reduce((sum, power, bin) =>
    frequencies[bin] > edges[index] && frequencies[bin] <= edge ? sum + power : sum, 0));
}

export function normalizedSpectrumDistance(a, b) {
  const sumA = a.reduce((out, value) => out + value, 0);
  const sumB = b.reduce((out, value) => out + value, 0);
  return a.reduce((sum, value, i) => sum + Math.abs(value / sumA - b[i] / sumB), 0);
}
