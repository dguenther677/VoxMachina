# Signal path

The following operations follow [gestures.js](../../engine/gestures.js) and [render.js](../../engine/render.js). Sound descriptions below are listening hypotheses.

1. Plan durations and clause accents. Interpolate targets at roughly 1 ms intervals. Glide diphthongs and blend neighboring phone edges. Direct frames interpolate toward the next frame and hold the final target.
2. Generate skewed glottal flow, its smoothed derivative and a closure pulse. Mix seeded air noise into voiced and aspirated gestures. Oral closure attenuates this excitation.
3. Feed four serial oral resonators and parallel upper modes for F2–F4. Blend oral output with a 940 Hz notch path and nasal resonators at 290 and 890 Hz. Add filtered turbulence and a broadband component separately.
4. Multiply by gesture gain and intensity, remove slow DC drift, smooth at 6800 Hz, apply 5 ms onset and 12 ms end ramps and soft-limit with denominator `1 + abs(outputLow) / 0.925`.

## Listening hypotheses

Compare one patch at a time with the same seed. On sustained vowels, larger glottalTilt should soften the upper spectrum and wider bandwidths may blur vowel contrasts. Lower periodicity can suggest whispering. On stops, stronger release may make the opening easier to hear. Compare questions with statements to hear the final rise. Use [listening procedures](../../LISTENING.md) to assess intelligibility and perceived identity.
