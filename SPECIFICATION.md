# VoxMachina – Project Specification

## 1. Project objective

Develop a standalone, reusable, parametric articulatory speech synthesis engine.

VoxMachina generates speech through a computational model of phonation, articulation, acoustic excitation, and vocal tract resonance.

Its primary purpose is to convert text into intelligible speech while allowing extensive customization of the resulting voice through numerical parameters.

The engine must support both human-like and deliberately non-human voices.

VoxMachina models the act of speaking. It does not model the speaker's personality, intelligence, appearance, or behavior.

## 2. Core principles

- Speech must be synthesized computationally.
- Voice characteristics must emerge primarily from configurable synthesis parameters.
- The same synthesis engine must support all voice types.
- Voice configurations must be independent of spoken content.
- The engine must be usable independently of its demonstration interface.
- The application must operate locally without paid services or cloud dependencies.
- Internal architecture and implementation methods are left to the development agent.

## 3. Speech synthesis

Implement a physically inspired articulatory speech synthesis system.

The model should represent the relevant acoustic and functional properties of human speech production without requiring a complete anatomical or fluid-dynamic simulation.

The synthesis system must support:

- Periodic excitation for voiced sounds.
- Noise-based excitation for unvoiced sounds.
- Vocal tract resonances.
- Configurable nasal coupling.
- Turbulence and frication.
- Articulatory closures and releases.
- Vowels and diphthongs.
- Voiced and unvoiced consonants.
- Plosives, fricatives, nasals, affricates, and approximants.
- Continuous transitions between articulatory states.
- Coarticulation.
- Whispering and breath sounds.
- Dynamic pitch and amplitude control.

Recorded speech, prerecorded phoneme samples, operating-system speech synthesis, browser speech synthesis services, and external TTS systems must not be used as substitutes for the core synthesis engine.

Existing compatible linguistic resources and open-source components may be used where appropriate.

## 4. Linguistic processing

The engine must accept:

- Plain text.
- Explicit phoneme sequences.
- Direct articulatory parameter sequences.

German is the primary target language.

Text processing must support:

- Text normalization.
- Grapheme-to-phoneme conversion.
- Phoneme duration.
- Word stress.
- Sentence-level intonation.
- Punctuation-dependent pauses.
- Speaking rate.
- Context-dependent phoneme transitions.

The architecture should permit additional languages without requiring a redesign of the acoustic synthesis engine.

Additional languages are not mandatory for project completion.

## 5. Parametric voice model

A voice must be represented by a serializable configuration of synthesis parameters.

The parameter system must provide meaningful control over the following categories.

### Anatomy and resonance

- Vocal tract length.
- Vocal tract geometry or equivalent acoustic representation.
- Resonance characteristics.
- Nasal coupling.
- Acoustic damping.

### Phonation

- Fundamental frequency.
- Pitch range.
- Glottal excitation characteristics.
- Breathiness.
- Roughness.
- Periodicity.
- Frequency instability.
- Noise contribution.
- Vocal intensity.

### Articulation

- Articulatory precision.
- Articulatory transition speed.
- Degree of articulation.
- Closure and release characteristics.
- Coarticulation behavior.

### Prosody

- Speaking rate.
- Pitch variation.
- Intonation.
- Stress intensity.
- Rhythmic variation.
- Pause duration.
- Dynamic range.

The development agent may introduce additional parameters or alternative parameter representations where technically justified.

Parameters must have documented meanings, valid ranges, default values, and predictable acoustic effects.

The engine must permit non-physiological configurations for creative purposes while maintaining numerical stability.

## 6. Voice presets

Provide an extensive collection of ready-to-use, acoustically distinct voice presets.

Users must be able to select a voice and immediately synthesize speech without manually adjusting individual synthesis parameters.

The preset library must cover:

- Multiple masculine human-like voices.
- Multiple feminine human-like voices.
- Childlike and elderly voices.
- Robotic and mechanical voices.
- Alien and extraterrestrial voices.
- Creature-like and monstrous voices.
- Exaggerated cartoon-like voices.
- Whispering, breathy, and hoarse voices.

Provide at least 20 meaningfully distinct presets.

Each preset must:

- Have a unique identifier, descriptive name, category, and short description.
- Contain a complete and valid voice configuration.
- Be immediately usable without additional configuration.
- Produce a recognizable and distinguishable acoustic character.
- Be individually verified using representative speech samples.
- Be accessible through both the demonstration interface and the programmatic API.

All presets must use the same underlying synthesis engine.

Voice differentiation must result from meaningful combinations of anatomical, acoustic, phonatory, articulatory, and prosodic parameters rather than simple pitch shifting.

Post-processing effects may supplement the synthesis but must not be the sole mechanism for voice differentiation.

Users must be able to preview, modify, duplicate, save, load, import, and export voice presets.

Built-in presets must remain unchanged when users modify their parameters. Modified configurations can be saved as custom presets.

The preset library must be extensible through configuration data without requiring modifications to the synthesis engine.

The development agent is responsible for designing, tuning, and verifying the individual presets.

## 7. Programmatic interface

Provide a documented programmatic interface that allows other applications to use the engine without its demonstration interface.

The interface must support:

- Creating independent voice instances.
- Configuring voice parameters.
- Loading and exporting voice configurations.
- Synthesizing text.
- Synthesizing phoneme sequences.
- Direct articulatory control.
- Audio playback.
- Access to generated audio samples.
- Routing audio into an external audio processing graph.
- Stopping or interrupting speech.
- Monitoring synthesis and playback state.

Multiple independently configured voice instances must be supported.

The engine must not depend on global mutable voice configuration.

The exact API design is the responsibility of the development agent.

## 8. Demonstration interface

Provide a functional browser-based interface for testing and configuring the engine.

The interface must allow users to:

- Enter text and synthesize speech.
- Enter and test phoneme sequences.
- Select voice presets.
- Modify voice parameters.
- Hear the effects of parameter changes.
- Start and stop playback.
- Reset parameters.
- Save and load voice configurations.
- Export generated speech as WAV audio.

The interface is a development and experimentation tool.

Complex visualization, character rendering, animation, and decorative graphical effects are not required.

Diagnostic visualizations may be included where they provide practical value for development or verification.

## 9. Technical requirements

- HTML, CSS, and JavaScript.
- Modern desktop browser compatibility.
- Web Audio API or equivalent browser-compatible audio processing.
- Local execution.
- No mandatory build system.
- No mandatory external runtime services.
- No mandatory GPU acceleration.
- MIT-compatible dependencies and resources.
- Modular, reusable implementation.
- Reproducible tests and verification procedures.

The target hardware is an Apple MacBook Pro with an M1 Pro processor and 32 GB of unified memory.

The engine should be sufficiently resource-efficient to operate alongside other interactive applications, local language models, and streaming software.

## 10. Audio quality and robustness

Intelligibility is more important than naturalness.

Human-like voices should produce recognizable speech. Artificial voices may deliberately sound unnatural while retaining intelligibility under reasonable configurations.

The engine must:

- Produce stable audio signals.
- Avoid unintended clipping.
- Avoid unintended discontinuities and clicks.
- Handle invalid parameters safely.
- Remain stable across supported parameter ranges.
- Support continuous speech beyond isolated phonemes.
- Support repeated synthesis without uncontrolled resource growth.
- Generate audio at or above real-time speed on the target hardware under normal configurations.

Performance claims must be supported by actual measurements. If the target hardware is unavailable, document the tested environment and distinguish measured results from estimates.

## 11. Verification and acceptance criteria

The project is considered complete when the following requirements have been implemented and appropriately verified:

- The application starts locally without paid or external services.
- Individual phonemes can be synthesized.
- German vowels and consonants are acoustically distinguishable.
- Continuous German speech can be generated from plain text.
- Coarticulation and prosody are implemented.
- Generated speech is intelligible under normal voice configurations.
- Voice parameters produce documented and measurable acoustic changes.
- Human-like and non-human voice presets are audibly distinguishable.
- All presets use the same underlying synthesis engine.
- Multiple voice instances operate independently.
- Voice configurations can be saved, loaded, imported, and exported.
- Audio can be played, interrupted, accessed programmatically, and exported.
- Other applications can integrate the engine without its demonstration interface.
- Numerical stability and resource usage have been tested.
- Documentation and verification procedures are available in the repository.

Verification should include appropriate numerical tests, signal analysis, linguistic test cases, performance measurements, and listening evaluations.

Automated acoustic measurements alone must not be presented as proof of speech intelligibility.

Provide representative generated audio samples and a reproducible listening evaluation procedure. If human listening evaluation is unavailable, explicitly document that limitation.

## 12. Out of scope

The following are explicitly outside the scope of this project:

- Character models.
- Facial animation.
- Three-dimensional visualization.
- Personality simulation.
- Dialogue generation.
- Large language models.
- Speech recognition.
- Voice cloning.
- Twitch integration.
- OBS integration.
- Autonomous conversational agents.

These systems may use VoxMachina through its programmatic interface but must remain independent projects.

## 13. Development autonomy

Implement the complete specification according to AGENTS.md.

Choose the architecture, algorithms, development strategy, task decomposition, implementation order, and progress tracking independently.

Do not treat intermediate demonstrations or partially implemented functionality as project completion.

Maintain persistent development and verification records so that interrupted work can be resumed by another agent without access to previous conversations.

Document technical limitations, unresolved requirements, and unverified assumptions explicitly.
