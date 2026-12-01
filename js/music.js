// Brani originali generati dal telefono e riprodotti in ciclo come un normale file audio:
// niente da scaricare, funziona senza internet e continua per tutta la seduta.
import { wavBytes } from './wav.js';

export const RATE = 22050;
export const loopSteps = 16 * 8; // otto battute di sedicesimi

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const note = (kind, midi, length, level) => ({ kind, freq: midi ? hz(midi) : 0, length, level });
const drum = (kind, length, level) => note(kind, 0, length, level);

// per ogni brano: velocità, accordi (basso, note) e che cosa suona a ogni sedicesimo
export const STYLES = {
  pop: {
    name: 'Carica pop', bpm: 122,
    chords: [[48, [60, 64, 67]], [43, [59, 62, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]]],
    melody: [
      [76, 0, 79, 76, 0, 72, 74, 76], [74, 0, 79, 74, 0, 71, 72, 74], [72, 0, 76, 72, 0, 69, 72, 76], [77, 0, 76, 72, 0, 74, 72, 0],
      [79, 79, 0, 76, 79, 0, 84, 0], [79, 79, 0, 74, 79, 0, 83, 0], [81, 81, 0, 76, 81, 0, 84, 81], [81, 0, 79, 77, 0, 76, 74, 0],
    ],
    drums: beat => [
      beat % 4 === 0 && drum('cassa', 0.16, 0.55), beat % 4 === 2 && drum('piatto', 0.05, 0.12), (beat === 4 || beat === 12) && drum('battito', 0.11, 0.22),
    ],
    bass: (beat, root) => beat % 2 === 0 && note('basso', beat % 4 === 2 ? root + 12 : root, 0.18, 0.2),
    stab: beat => (beat === 2 || beat === 10) && 0.2,
  },
  dance: {
    name: 'Dance', bpm: 128,
    chords: [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]]],
    melody: [
      [69, 72, 76, 72, 69, 72, 76, 81], [69, 72, 77, 72, 69, 72, 77, 81], [67, 72, 76, 72, 67, 72, 76, 79], [67, 71, 74, 71, 67, 71, 74, 79],
      [81, 0, 81, 0, 79, 76, 0, 72], [81, 0, 81, 0, 79, 77, 0, 72], [79, 0, 79, 0, 76, 72, 0, 67], [79, 0, 79, 0, 74, 71, 74, 79],
    ],
    drums: beat => [
      beat % 4 === 0 && drum('cassa', 0.19, 0.65), beat % 2 === 1 && drum('piatto', 0.03, 0.06), beat % 4 === 2 && drum('piatto', 0.11, 0.15),
      (beat === 4 || beat === 12) && drum('battito', 0.13, 0.24),
    ],
    bass: (beat, root) => beat % 4 >= 2 && note('basso', root, 0.11, 0.26),
    stab: beat => beat % 4 === 2 && 0.1,
  },
  latina: {
    name: 'Latina', bpm: 100,
    chords: [[50, [62, 65, 69]], [46, [58, 62, 65]], [41, [60, 65, 69]], [48, [60, 64, 67]]],
    melody: [
      [74, 0, 77, 0, 81, 77, 0, 74], [70, 0, 74, 0, 77, 74, 0, 70], [72, 0, 77, 0, 81, 77, 0, 72], [72, 0, 76, 0, 79, 76, 72, 0],
      [81, 81, 0, 79, 77, 0, 74, 77], [82, 82, 0, 81, 77, 0, 74, 0], [81, 81, 0, 79, 77, 0, 72, 77], [79, 0, 76, 72, 0, 76, 79, 0],
    ],
    drums: beat => [
      beat % 4 === 0 && drum('cassa', 0.18, 0.55), [3, 6, 11, 14].includes(beat) && drum('battito', 0.1, 0.24), beat % 2 === 0 && drum('piatto', 0.04, 0.1),
    ],
    bass: (beat, root) => [0, 6, 8, 14].includes(beat) && note('basso', beat % 8 === 6 ? root + 7 : root, 0.28, 0.26),
    stab: beat => [3, 7, 11, 15].includes(beat) && 0.12,
  },
  rock: {
    name: 'Rock', bpm: 112,
    chords: [[40, [52, 59, 64]], [43, [55, 62, 67]], [45, [57, 64, 69]], [38, [50, 57, 62]]],
    melody: [
      [64, 0, 67, 64, 69, 0, 67, 0], [67, 0, 71, 67, 74, 0, 71, 0], [69, 0, 72, 69, 76, 0, 72, 0], [62, 0, 66, 69, 74, 0, 69, 66],
      [76, 0, 76, 74, 71, 0, 67, 71], [79, 0, 79, 74, 71, 0, 67, 74], [81, 0, 81, 76, 72, 0, 69, 76], [78, 0, 74, 0, 69, 66, 62, 0],
    ],
    drums: beat => [
      [0, 8, 10].includes(beat) && drum('cassa', 0.18, 0.65), (beat === 4 || beat === 12) && drum('battito', 0.18, 0.34), beat % 2 === 0 && drum('piatto', 0.06, 0.11),
    ],
    bass: (beat, root) => beat % 2 === 0 && note('basso', root, 0.22, 0.24),
    stab: beat => beat % 8 === 0 && 0.8,
  },
};

// versione tranquilla per l'allungamento, sugli accordi del primo brano
const CALM_BPM = 84;

export function eventsAt(index, style) {
  const i = index % loopSteps;
  const bar = Math.floor(i / 16), beat = i % 16;
  if (style === 'calma') {
    const [, chord] = STYLES.pop.chords[bar % 4];
    return [
      ...(beat === 0 ? chord.map(n => note('accordo', n, 2.7, 0.09)) : []),
      ...(beat % 4 === 0 ? [note('melodia', chord[(beat / 4) % 3] + 12, 0.75, 0.09)] : []),
    ];
  }
  const s = STYLES[style] || STYLES.pop;
  const [root, chord] = s.chords[bar % s.chords.length];
  const events = [...s.drums(beat), s.bass(beat, root)].filter(Boolean);
  const hold = s.stab(beat);
  if (hold) chord.forEach(n => events.push(note('accordo', n, hold, 0.07)));
  const lead = beat % 2 === 0 ? s.melody[bar][beat / 2] : 0;
  if (lead) events.push(note('melodia', lead, 0.2, 0.1));
  return events;
}

const WAVES = {
  basso: p => 1 - 4 * Math.abs(p - 0.5),
  accordo: p => 2 * p - 1,
  melodia: p => (p < 0.5 ? 0.7 : -0.7),
};

// Il volume è scritto nel brano: su iPhone il volume del lettore non si può cambiare dall'app.
export function renderLoop(style, volume) {
  const stepSeconds = 60 / (style === 'calma' ? CALM_BPM : (STYLES[style] || STYLES.pop).bpm) / 4;
  const mix = new Float32Array(Math.round(loopSteps * stepSeconds * RATE));
  let seed = 1;
  const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };

  for (let step = 0; step < loopSteps; step++) {
    const start = Math.round(step * stepSeconds * RATE);
    for (const e of eventsAt(step, style)) {
      const length = Math.floor(e.length * RATE);
      let phase = 0, last = 0;
      for (let n = 0; n < length; n++) {
        const t = n / RATE;
        const envelope = Math.min(1, n / 60) * Math.exp(-6.9 * (t / e.length));
        let value;
        if (e.kind === 'piatto' || e.kind === 'battito') {
          const raw = noise();
          value = e.kind === 'piatto' ? (raw - last) * 0.7 : (raw + last) * 0.7;
          last = raw;
        } else {
          const freq = e.kind === 'cassa' ? 45 + 95 * Math.exp(-t * 22) : e.freq;
          phase = (phase + freq / RATE) % 1;
          value = e.kind === 'cassa' ? Math.sin(2 * Math.PI * phase) : WAVES[e.kind](phase);
        }
        // le code in fondo rientrano all'inizio: il ciclo non ha stacchi
        mix[(start + n) % mix.length] += value * envelope * e.level;
      }
    }
  }
  return Int16Array.from(mix, v => Math.round(Math.tanh(v * 1.7) * 29000 * Math.min(1, Math.max(0, volume))));
}

const browser = () => {
  const urls = new Map();
  return {
    element: () => new globalThis.Audio(),
    url(key, style, volume) {
      if (!urls.has(key)) urls.set(key, URL.createObjectURL(new Blob([wavBytes(renderLoop(style, volume), RATE)], { type: 'audio/wav' })));
      return urls.get(key);
    },
    every: (fn, ms) => setInterval(fn, ms),
    cancel: id => clearInterval(id),
  };
};

export function createMusic(deps = browser()) {
  let el = null, key = '', timer = null, wanted = false, style = 'pop', volume = 0, mood = 'carica';

  const resume = () => {
    if (!wanted || !el?.paused) return;
    try { el.play()?.catch(() => {}); } catch { /* si riprova al controllo successivo */ }
  };

  function apply() {
    const name = mood === 'calma' ? 'calma' : style;
    const next = `${name}-${volume}`;
    if (next !== key) {
      el.src = deps.url(next, name, volume);
      key = next;
      el.pause();
    }
    resume();
  }

  function stop() {
    wanted = false;
    if (timer !== null) deps.cancel(timer);
    timer = null;
    el?.pause();
  }

  return {
    // il primo avvio deve avvenire dentro un tocco; poi lo stesso lettore resta autorizzato
    start(nextStyle, nextVolume) {
      style = STYLES[nextStyle] ? nextStyle : 'pop';
      volume = Math.min(1, Math.max(0, nextVolume));
      if (!volume) { stop(); return; }
      if (!el) {
        el = deps.element();
        el.loop = true;
        el.setAttribute('playsinline', '');
      }
      wanted = true;
      apply();
      // controllo continuo: se il sistema mette in pausa il brano (voce, notifiche) lo si fa ripartire
      if (timer === null) timer = deps.every(resume, 700);
    },
    stop,
    mood(name) {
      if (name === mood) return;
      mood = name;
      if (wanted) apply();
    },
    get playing() { return wanted; },
  };
}
