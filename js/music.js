// Musica di sottofondo originale, generata dal telefono: niente file da scaricare, funziona senza internet.
export const STEP_SECONDS = 60 / 122 / 4; // sedicesimi a 122 battiti al minuto
export const LOOP = 16 * 8; // otto battute

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
// giro allegro: Do, Sol, La minore, Fa
const CHORDS = [[48, [60, 64, 67]], [43, [59, 62, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]]];
// una nota ogni ottavo (0 = pausa): prima e seconda metà del giro
const MELODY = [
  [76, 0, 79, 76, 0, 72, 74, 76], [74, 0, 79, 74, 0, 71, 72, 74], [72, 0, 76, 72, 0, 69, 72, 76], [77, 0, 76, 72, 0, 74, 72, 0],
  [79, 79, 0, 76, 79, 0, 84, 0], [79, 79, 0, 74, 79, 0, 83, 0], [81, 81, 0, 76, 81, 0, 84, 81], [81, 0, 79, 77, 0, 76, 74, 0],
];

const note = (kind, midi, length, level) => ({ kind, freq: midi ? hz(midi) : 0, length, level });

export function eventsAt(index, mood = 'carica') {
  const i = index % LOOP;
  const bar = Math.floor(i / 16), beat = i % 16;
  const [root, chord] = CHORDS[bar % CHORDS.length];
  const events = [];
  if (mood === 'calma') {
    if (beat === 0) chord.forEach(n => events.push(note('accordo', n, 1.9, 0.07)));
    if (beat % 4 === 0) events.push(note('melodia', chord[(beat / 4) % 3] + 12, 0.45, 0.05));
    return events;
  }
  if (beat % 4 === 0) events.push(note('cassa', 0, 0.16, 0.55));
  if (beat % 4 === 2) events.push(note('piatto', 0, 0.05, 0.12));
  if (beat === 4 || beat === 12) events.push(note('battito', 0, 0.11, 0.22));
  if (beat % 2 === 0) events.push(note('basso', beat % 4 === 2 ? root + 12 : root, 0.18, 0.2));
  if (beat === 2 || beat === 10) chord.forEach(n => events.push(note('accordo', n, 0.2, 0.05)));
  const lead = beat % 2 === 0 ? MELODY[bar][beat / 2] : 0;
  if (lead) events.push(note('melodia', lead, 0.2, 0.09));
  return events;
}

const WAVES = { basso: 'triangle', accordo: 'sawtooth', melodia: 'square' };

export function createMusic(getContext, clock = { every: (fn, ms) => setInterval(fn, ms), cancel: id => clearInterval(id) }) {
  let timer = null, master = null, noise = null, ctx = null;
  let index = 0, nextTime = 0, level = 0, ducked = false, mood = 'carica';

  const target = () => level * (ducked ? 0.18 : 0.6);
  const applyLevel = () => master?.gain.setTargetAtTime(target(), ctx.currentTime, 0.12);

  function noiseBuffer() {
    if (noise) return noise;
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate / 4), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return noise;
  }

  function play(e, time) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(e.level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + e.length);
    gain.connect(master);
    let source;
    if (e.kind === 'piatto' || e.kind === 'battito') {
      source = ctx.createBufferSource();
      source.buffer = noiseBuffer();
      const filter = ctx.createBiquadFilter();
      filter.type = e.kind === 'piatto' ? 'highpass' : 'bandpass';
      filter.frequency.value = e.kind === 'piatto' ? 7000 : 1600;
      source.connect(filter);
      filter.connect(gain);
    } else {
      source = ctx.createOscillator();
      if (e.kind === 'cassa') {
        source.type = 'sine';
        source.frequency.setValueAtTime(140, time);
        source.frequency.exponentialRampToValueAtTime(45, time + e.length);
      } else {
        source.type = WAVES[e.kind];
        source.frequency.value = e.freq;
      }
      source.connect(gain);
    }
    source.start(time);
    source.stop(time + e.length + 0.02);
  }

  function schedule() {
    // dopo una sospensione si riparte da adesso, senza recuperare le note perse
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.25) {
      eventsAt(index, mood).forEach(e => play(e, nextTime));
      index = (index + 1) % LOOP;
      nextTime += STEP_SECONDS;
    }
  }

  function stop() {
    if (timer !== null) clock.cancel(timer);
    timer = null;
    const old = master;
    master = null;
    if (!old) return;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    setTimeout(() => old.disconnect(), 400);
  }

  return {
    start(volume) {
      level = Math.min(1, Math.max(0, volume));
      ctx = getContext();
      if (!ctx || !level) { stop(); return; }
      if (timer !== null) { applyLevel(); return; }
      master = ctx.createGain();
      master.gain.value = target();
      master.connect(ctx.destination);
      nextTime = ctx.currentTime + 0.05;
      timer = clock.every(schedule, 50);
      schedule();
    },
    stop,
    duck(on) { ducked = on; applyLevel(); },
    mood(name) { mood = name; },
    get playing() { return timer !== null; },
  };
}
