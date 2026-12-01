const byId = id => document.getElementById(id);

function card(entry, label, { note, answer } = {}) {
  const region = document.createElement('article');
  region.className = 'sample';
  const heading = document.createElement('h3');
  heading.textContent = label;
  region.append(heading);
  if (note) {
    const details = document.createElement('p');
    details.className = 'hint';
    details.textContent = note;
    region.append(details);
  }
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.preload = 'none';
  audio.src = new URL(entry.file, location.href);
  audio.setAttribute('aria-label', label);
  audio.addEventListener('play', () => {
    for (const other of document.querySelectorAll('audio')) {
      if (other !== audio) other.pause();
    }
  });
  region.append(audio);
  if (answer) {
    const disclosure = document.createElement('details');
    const summary = document.createElement('summary');
    const result = document.createElement('p');
    summary.textContent = 'Reveal answer';
    result.lang = 'de';
    result.textContent = answer;
    disclosure.append(summary, result);
    region.append(disclosure);
  }
  return region;
}

try {
  const response = await fetch('./manifest.json');
  if (!response.ok) throw new Error('Sample catalog unavailable.');
  const catalog = await response.json();
  byId('voice-text').textContent = catalog.presetPrompt;
  catalog.sentences.forEach((entry, i) => byId('sample-sentences').append(
    card(entry, `Sentence ${i + 1}`, { answer: entry.text })));
  catalog.contrasts.forEach((entry, i) => byId('sample-contrasts').append(
    card(entry, `Contrast ${i + 1}`, { note: entry.choices.join(' / '), answer: entry.text })));
  catalog.voices.forEach(entry => byId('sample-voices').append(
    card(entry, entry.name, { note: entry.category })));
} catch (error) {
  byId('sample-error').textContent = error.message;
}
