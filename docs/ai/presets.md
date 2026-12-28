# Built-in voices

Use the exact case-sensitive id with `getPreset(id)` or `createVoice({preset: id})`. Unknown IDs throw RangeError. Each frozen record has id, name, category, description and a complete frozen parameters object. Start with [Studio defaults](synthesis_parameters.md), then replace exactly the fields below. Descriptions express design intent. Browser copies live separately in localStorage.

| ID | Name | Category | Description | Overrides (JSON) |
|---|---|---|---|---|
|`studio`|Studio|Masculine|Balanced mid-range voice with clear releases.|`{}`|
|`basalt`|Basalt|Masculine|Low, steady pulses in a long, softly damped tract.|`{"tractLength":20,"damping":1.17,"pitch":87,"pitchRange":3.8,"glottalTilt":0.65,"intensity":1.04,"rate":0.88}`|
|`reed`|Reed|Masculine|Quick, bright diction with a forward, slightly nasal tone.|`{"tractLength":16.4,"tractShape":1.09,"nasalCoupling":0.59,"pitch":151,"pitchRange":6.4,"glottalTilt":0.18,"precision":0.97,"rate":1.19}`|
|`linden`|Linden|Feminine|Clear upper register with a light breath edge.|`{"tractLength":14.8,"pitch":207,"pitchRange":6.4,"glottalOpen":0.66,"breathiness":0.23,"coarticulation":0.73}`|
|`opal`|Opal|Feminine|Measured low alto with soft edges and broader resonances.|`{"tractLength":15.8,"vowelOpenness":0.91,"damping":1.54,"pitch":161,"glottalTilt":0.58,"breathiness":0.23,"transitionMs":52,"rate":0.89}`|
|`copper`|Copper|Feminine|Bright, emphatic phrasing with crisp consonants.|`{"tractLength":14.2,"resonance":1.12,"pitch":234,"pitchRange":8,"glottalTilt":0.16,"noise":1.13,"rate":1.09,"dynamics":1.25}`|
|`kite`|Kite|Childlike|Short tract and buoyant, quick accents.|`{"tractLength":12.2,"tractShape":1.05,"pitch":293,"pitchRange":8.6,"glottalOpen":0.63,"rate":1.08,"pitchVariation":1.26,"rhythm":1.15}`|
|`acorn`|Acorn|Childlike|Small, rounded resonances and uneven, gentle phrasing.|`{"tractLength":11.6,"tractShape":0.88,"damping":1.38,"pitch":256,"instability":0.23,"precision":0.61,"rate":0.94,"rhythm":1.27}`|
|`willow`|Willow|Elderly|Slow phrasing with flutter and an airy glottal source.|`{"tractLength":16.1,"pitch":172,"breathiness":0.32,"roughness":0.36,"instability":0.46,"transitionMs":54,"rate":0.76,"pause":1.24}`|
|`vellum`|Vellum|Elderly|Low, irregular pulses and narrow pitch excursions.|`{"tractLength":18.5,"damping":1.53,"pitch":98,"pitchRange":2.9,"glottalTilt":0.64,"roughness":0.58,"instability":0.54,"rate":0.82}`|
|`relay`|Relay|Robotic|Flat pitch and evenly timed, crisp articulation.|`{"damping":0.68,"pitch":116,"pitchRange":0,"roughness":0,"periodicity":1,"instability":0,"precision":1,"transitionMs":15,"rhythm":0,"dynamics":0.25}`|
|`ratchet`|Ratchet|Mechanical|Alternating pulses, short transitions and hard releases.|`{"tractLength":19,"damping":0.71,"pitch":178,"pitchRange":1.2,"glottalOpen":0.27,"glottalTilt":0.05,"roughness":0.83,"transitionMs":9,"release":1.68}`|
|`terminal`|Terminal|Robotic|High, narrow resonances and restrained syllable dynamics.|`{"tractLength":13.9,"resonance":1.28,"damping":0.53,"pitch":250,"pitchRange":0.5,"articulation":1.21,"rate":1.21,"dynamics":0.05}`|
|`parallax`|Parallax|Alien|Wide pitch sweeps over a long tract with bright upper modes.|`{"tractLength":23,"resonance":1.34,"nasalCoupling":0.69,"pitch":196,"pitchRange":12.8,"instability":0.28,"transitionMs":63,"pitchVariation":1.25}`|
|`vesper`|Vesper|Alien|High, fluttering pulses over a dark, tightly damped tract.|`{"tractLength":21,"tractShape":0.81,"resonance":0.8,"damping":0.61,"pitch":307,"breathiness":0.14,"instability":0.61,"rate":0.9,"intonation":0.66}`|
|`tideline`|Tideline|Alien|Nasal color and liquid transitions with a stretched rhythm.|`{"tractLength":14.1,"vowelOpenness":1.21,"nasalCoupling":0.96,"pitch":145,"transitionMs":78,"coarticulation":0.99,"rhythm":1.5,"pause":1.3}`|
|`grotto`|Grotto|Creature|Cavernous lows with growling alternating pulses.|`{"tractLength":25.5,"damping":1.51,"pitch":65,"glottalOpen":0.36,"roughness":0.92,"instability":0.39,"release":1.23,"rate":0.74}`|
|`bramble`|Bramble|Creature|Coarse mixed excitation with sharp, forward frication.|`{"tractLength":17.5,"tractShape":1.24,"pitch":83,"roughness":0.67,"periodicity":0.62,"instability":0.35,"noise":1.45,"precision":0.96,"rate":1.02}`|
|`goblin`|Goblin|Creature|Quick, serrated phonation and tightly spaced gestures.|`{"tractLength":13.3,"damping":0.78,"pitch":188,"pitchRange":8.6,"glottalOpen":0.31,"roughness":0.82,"transitionMs":24,"rate":1.31}`|
|`spring`|Spring|Cartoon|Bright, emphatic vowels and wide pitch jumps.|`{"tractLength":12.9,"vowelOpenness":1.24,"pitch":268,"pitchRange":13,"articulation":1.24,"pitchVariation":1.35,"stress":1.5,"rhythm":1.32}`|
|`balloon`|Balloon|Cartoon|Very short tract with rounded vowels and playful timing.|`{"tractLength":10.1,"tractShape":0.81,"nasalCoupling":0.67,"damping":0.82,"pitch":351,"rate":0.94,"intonation":1.3,"rhythm":1.49}`|
|`hush`|Hush|Whisper|Air-only excitation with deliberate consonants.|`{"tractLength":16.2,"damping":1.24,"breathiness":0.84,"periodicity":0,"noise":1.22,"intensity":1.08,"rate":0.87}`|
|`mist`|Mist|Breathy|Soft periodic tone under a sustained breath layer.|`{"tractLength":15.3,"damping":1.29,"pitch":184,"glottalOpen":0.78,"glottalTilt":0.67,"breathiness":0.69,"periodicity":0.74,"closure":0.75,"release":0.71}`|
|`ember`|Ember|Hoarse|Low husky voicing with irregular pulse timing.|`{"tractLength":18.6,"damping":1.41,"pitch":107,"glottalOpen":0.38,"glottalTilt":0.54,"breathiness":0.39,"roughness":0.65,"periodicity":0.83,"instability":0.38}`|
