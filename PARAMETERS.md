# Voice parameters

Voice configuration version 1 stores numeric fields in `parameters`. The table lists the Studio defaults. Voice instances clamp finite values and keep the active value when a patch contains a missing or invalid field. Imported files use Studio defaults for missing fields.

## Anatomy

| Field | Range | Default | Acoustic effect |
| --- | --- | --- | --- |
| `tractLength` | 9–29 cm | 17 cm | Longer tracts lower oral resonances. |
| `vowelOpenness` | 0.65–1.45 | 1 | Raises or lowers the first oral resonance. |
| `tractShape` | 0.65–1.45 | 1 | Raises or lowers the second oral resonance. |
| `resonance` | 0.7–1.4 | 1 | Moves the third and fourth oral resonances. |
| `nasalCoupling` | 0–1 | 0.32 | Increases vowel nasalization and coupling around nasal consonants. |
| `damping` | 0.48–2.8 | 1 | Widens resonances and makes them less sharp. |

## Phonation

| Field | Range | Default | Acoustic effect |
| --- | --- | --- | --- |
| `pitch` | 48–460 Hz | 126 Hz | Sets the central vocal fold vibration rate. |
| `pitchRange` | 0–18 st | 5 st | Scales the span of prosodic pitch excursions. |
| `glottalOpen` | 0.22–0.82 | 0.56 | Lengthens the open portion of each glottal cycle. |
| `glottalTilt` | 0–1 | 0.4 | Dampens high harmonics in voiced sounds. |
| `breathiness` | 0–1 | 0.1 | Mixes air noise into voiced sounds. |
| `roughness` | 0–1 | 0.07 | Increases differences between alternating glottal pulses. |
| `periodicity` | 0–1 | 0.98 | Trades periodic excitation for air noise. Zero produces a whisper. |
| `instability` | 0–1 | 0.03 | Increases slow flutter and per-cycle pitch jitter. |
| `noise` | 0.25–2.2 | 1 | Scales aspiration, frication and release noise. |
| `intensity` | 0.15–1.35 | 0.9 | Scales the overall signal before limiting. |

## Articulation

| Field | Range | Default | Acoustic effect |
| --- | --- | --- | --- |
| `precision` | 0–1 | 0.8 | Sharpens consonant releases and constriction noise. |
| `transitionMs` | 7–90 ms | 38 ms | Sets gesture interpolation time near phoneme edges. |
| `articulation` | 0.4–1.35 | 1 | Scales vowel distances from the neutral tract. |
| `closure` | 0–1 | 0.92 | Controls stop attenuation during oral closure. |
| `release` | 0.2–1.9 | 1 | Scales noise transients when a stop opens. |
| `coarticulation` | 0–1 | 0.66 | Blends adjacent tract and nasal gestures and borrows vowel context. |

## Prosody

| Field | Range | Default | Acoustic effect |
| --- | --- | --- | --- |
| `rate` | 0.5–2.2 | 1 | Scales phoneme speed. |
| `pitchVariation` | 0–1.8 | 1 | Controls local pitch accents and microprosody. |
| `intonation` | 0–1.8 | 1 | Scales clause rises, falls and question lifts. |
| `stress` | 0–1.7 | 1 | Lengthens and emphasizes stressed vowel nuclei. |
| `rhythm` | 0–1.6 | 0.75 | Scales rhythmic contrast and timing variation. |
| `pause` | 0–2.8 | 1 | Scales pauses at punctuation and phrase boundaries. |
| `dynamics` | 0–1.8 | 1 | Controls amplitude contrast between stressed and reduced sounds. |
