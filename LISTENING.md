# Human listening verification

Run `npm start` and open [Listening samples](http://127.0.0.1:4173/samples/index.html). The same WAV files are in `samples/`. The answer key and audio checksums are in `samples/manifest.json`. Listeners should avoid the manifest and the corpus source before testing.

Use fluent German listeners with normal playback conditions. Record the listener count, native language or German proficiency, equipment, listening environment, and number of plays allowed. Keep volume consistent, especially when comparing weak and strong voices.

## Sentence intelligibility

1. Play the eight numbered German sentences with the answers closed. Have each listener write down the words they heard, leaving a gap for any word they could not identify. Record whether any sentence was replayed.
2. Reveal the reference only after collecting the transcriptions. To score, lowercase and remove punctuation from both versions. Preserve distinctions such as ä versus a. Report word error rate as substitutions plus deletions plus insertions divided by the reference word count. Report raw counts and note recurring words or phonemes that were confused.
3. For any unclear item, compare the emitted IPA in the workbench with the intended pronunciation. Render corrected IPA to help distinguish a text front end error from an acoustic contrast problem.

## Phoneme contrasts

For each of the 16 clips, choose one of the two words shown before opening **Reveal answer**. Report the total correct and the number correct per pair. Repeat with a new listener to avoid answer recall. Compare mistakes across vowel length and quality, diphthongs, stop voicing, and place of frication. The IPA for each token is recorded in the manifest.

## Preset character

Use the 24 preset clips, all of which say the same sentence. An administrator can play them in shuffled order without showing their names or categories. Have listeners write a brief description of each voice and rate clarity before revealing the preset labels. Compare recordings within categories as well as across human-like, mechanical, creature and whisper categories. Record the name of every preset reviewed and any pairs listeners found difficult to distinguish. For close pairs, use an A/B/X identification trial with X randomly chosen from A or B and tally accuracy across several trials.

A listening record should include the date, listener count and conditions, sentence word error counts, minimal-pair results, and one entry per preset with its observed character, intelligibility, and any reported abrupt sounds.

## Current status

The WAV files were rendered by the engine and checked for format, integrity and acoustic content. A native or fluent human listener has not evaluated intelligibility, perceptual character, or audible click severity in this session. Those acceptance checks remain open.
