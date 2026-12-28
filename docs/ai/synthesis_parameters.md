# Voice parameters

All fields accept finite JavaScript numbers, including fractions. Bounds are inclusive. Step is a workbench hint. A dash means dimensionless. Defaults equal Studio. Read [validation](validation.md) before generating patches. Effects describe model controls, with perceptual terms as expectations.

## Anatomy

| Identifier | Unit | Min | Max | Default | Step | Effect |
|---|---|---|---|---|---|---|
|`tractLength`|cm|9|29|17|0.1|Longer tracts lower oral resonances.|
|`vowelOpenness`|—|0.65|1.45|1|0.01|Raises or lowers the first oral resonance.|
|`tractShape`|—|0.65|1.45|1|0.01|Raises or lowers the second oral resonance.|
|`resonance`|—|0.7|1.4|1|0.01|Moves the third and fourth oral resonances.|
|`nasalCoupling`|—|0|1|0.32|0.01|Increases vowel nasalization and coupling around nasal consonants.|
|`damping`|—|0.48|2.8|1|0.01|Widens resonances and makes them less sharp.|

## Phonation

| Identifier | Unit | Min | Max | Default | Step | Effect |
|---|---|---|---|---|---|---|
|`pitch`|Hz|48|460|126|1|Sets the central vocal fold vibration rate.|
|`pitchRange`|st|0|18|5|0.1|Scales the span of prosodic pitch excursions.|
|`glottalOpen`|—|0.22|0.82|0.56|0.01|Lengthens the open portion of each glottal cycle.|
|`glottalTilt`|—|0|1|0.4|0.01|Dampens high harmonics in voiced sounds.|
|`breathiness`|—|0|1|0.1|0.01|Mixes air noise into voiced sounds.|
|`roughness`|—|0|1|0.07|0.01|Increases differences between alternating glottal pulses.|
|`periodicity`|—|0|1|0.98|0.01|Trades periodic excitation for air noise. Zero produces a whisper.|
|`instability`|—|0|1|0.03|0.01|Increases slow flutter and per-cycle pitch jitter.|
|`noise`|—|0.25|2.2|1|0.01|Scales aspiration, frication and release noise.|
|`intensity`|—|0.15|1.35|0.9|0.01|Scales the overall signal before limiting.|

## Articulation

| Identifier | Unit | Min | Max | Default | Step | Effect |
|---|---|---|---|---|---|---|
|`precision`|—|0|1|0.8|0.01|Sharpens consonant releases and constriction noise.|
|`transitionMs`|ms|7|90|38|1|Sets gesture interpolation time near phoneme edges.|
|`articulation`|—|0.4|1.35|1|0.01|Scales vowel distances from the neutral tract.|
|`closure`|—|0|1|0.92|0.01|Controls stop attenuation during oral closure.|
|`release`|—|0.2|1.9|1|0.01|Scales noise transients when a stop opens.|
|`coarticulation`|—|0|1|0.66|0.01|Blends adjacent tract and nasal gestures and borrows vowel context.|

## Prosody

| Identifier | Unit | Min | Max | Default | Step | Effect |
|---|---|---|---|---|---|---|
|`rate`|—|0.5|2.2|1|0.01|Scales phoneme speed.|
|`pitchVariation`|—|0|1.8|1|0.01|Controls local pitch accents and microprosody.|
|`intonation`|—|0|1.8|1|0.01|Scales clause rises, falls and question lifts.|
|`stress`|—|0|1.7|1|0.01|Lengthens and emphasizes stressed vowel nuclei.|
|`rhythm`|—|0|1.6|0.75|0.01|Scales rhythmic contrast and timing variation.|
|`pause`|—|0|2.8|1|0.01|Scales pauses at punctuation and phrase boundaries.|
|`dynamics`|—|0|1.8|1|0.01|Controls amplitude contrast between stressed and reduced sounds.|
