// Voce, bip, musica e schermo acceso. Su iPhone l'audio parte solo dopo un tocco: vedi unlock().
import { createMusic } from './music.js';

let ctx = null;
let lock = null;
let wantLock = false;
let prefs = { voice: true, sounds: true, rate: 1, music: 0.5 };
let duckTimer = null;
let previewTimer = null;
const music = createMusic(() => ctx);

export function configure(state) {
  const { voce, suoni, musica } = state.config.features;
  prefs = { voice: voce, sounds: suoni, rate: state.profile.voiceRate, music: musica ? state.profile.musicVolume : 0 };
}

// Su iPhone, col tasto silenzioso o in vibrazione, una pagina "ambientale" resta muta.
// Dichiararsi "riproduzione" chiede di suonare come un video o la musica (iOS recenti).
function playbackMode() {
  try { if (globalThis.navigator?.audioSession) navigator.audioSession.type = 'playback'; } catch { /* non modificabile */ }
}

/* ---------- file audio veri ---------- */
const RATE = 8000;
let keeper = null;
let releaseTimer = null;

export function wavBytes(samples, rate) {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at, s) => [...s].forEach((c, i) => { bytes[at + i] = c.charCodeAt(0); });
  text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, v, true));
  return bytes;
}

const player = samples => {
  const a = new globalThis.Audio(URL.createObjectURL(new Blob([wavBytes(samples, RATE)], { type: 'audio/wav' })));
  a.setAttribute('playsinline', '');
  return a;
};

// Una traccia muta in ciclo: serve a spostare anche bip e musica sul canale "multimediale" dell'iPhone.
function keepMediaChannel() {
  clearTimeout(releaseTimer);
  if (!globalThis.Audio) return;
  try {
    if (!keeper) { keeper = player(new Int16Array(RATE)); keeper.loop = true; }
    if (keeper.paused) keeper.play()?.catch(() => {});
  } catch { keeper = null; }
}

export function release(afterMs = 0) {
  clearTimeout(releaseTimer);
  if (!afterMs) { keeper?.pause(); return; }
  releaseTimer = setTimeout(() => keeper?.pause(), afterMs);
}

// Prova di confronto: tre bip riprodotti come file, senza passare dal motore audio.
export async function fileBeep() {
  const samples = Int16Array.from({ length: RATE * 1.4 }, (_, i) => {
    const t = i / RATE;
    return t % 0.5 < 0.3 ? Math.round(Math.sin(2 * Math.PI * 880 * t) * 12000) : 0;
  });
  try { await player(samples).play(); return 'avviato'; } catch (e) { return `errore: ${e.name}`; }
}

export const engineState = () => ctx?.state ?? 'assente';
export const engineTime = () => ctx?.currentTime ?? 0;

// Va chiamata dentro un tocco. Se c'è un testo è lui la prima frase: niente frasi mute da annullare subito.
export function unlock(text = '', onStatus) {
  playbackMode();
  keepMediaChannel();
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (Context) ctx ||= new Context();
    if (ctx && ctx.state !== 'running') ctx.resume();
  } catch { /* suoni non disponibili: l'app continua */ }
  try {
    if (!prefs.voice || !window.speechSynthesis) return;
    if (text) { say(text, { onStatus }); return; }
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    speechSynthesis.speak(silent);
  } catch { /* voce non disponibile */ }
}

function italianVoices() {
  return speechSynthesis.getVoices().filter(v => v.lang?.toLowerCase().startsWith('it'));
}

export function diagnostics() {
  const speech = Boolean(window.speechSynthesis);
  return { playbackMode: Boolean(globalThis.navigator?.audioSession), speech, italianVoices: speech ? italianVoices().length : 0 };
}

export function say(text, { interrupt = true, onStatus } = {}) {
  if (!prefs.voice || !text || !window.speechSynthesis) return;
  // annullare a vuoto può far perdere la frase successiva su iPhone
  if (interrupt && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text));
  u.lang = 'it-IT';
  const voices = italianVoices();
  const voice = voices.find(v => /alice|federica|emma/i.test(v.name)) || voices[0];
  if (voice) u.voice = voice;
  u.rate = prefs.rate;
  u.pitch = 1.05;
  // la musica si abbassa mentre si parla; il timer copre i telefoni che non avvisano della fine
  duck(true, (String(text).length * 90) / prefs.rate + 1500);
  if (onStatus) u.onstart = () => onStatus('partita');
  u.onend = () => { if (!speechSynthesis.pending) duck(false); };
  u.onerror = e => onStatus?.(`errore: ${e.error || 'sconosciuto'}`);
  speechSynthesis.speak(u);
}

function duck(on, forMs) {
  clearTimeout(duckTimer);
  music.duck(on);
  if (on && forMs) {
    duckTimer = setTimeout(() => music.duck(false), forMs);
    duckTimer.unref?.();
  }
}

export const hush = () => { window.speechSynthesis?.cancel(); duck(false); };

export function musicOn() {
  clearTimeout(previewTimer);
  try { music.start(prefs.music); } catch { music.stop(); }
}
export const musicOff = () => { clearTimeout(previewTimer); music.stop(); };
export const musicMood = name => music.mood(name);
export function musicPreview(seconds = 8) {
  music.mood('carica');
  musicOn();
  previewTimer = setTimeout(musicOff, seconds * 1000);
}

export function beep(freq = 880, seconds = 0.12, delay = 0) {
  if (!prefs.sounds || !ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.25, i * 0.14));

async function requestLock() {
  if (!wantLock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; }
}

export function keepAwake(on) {
  wantLock = on;
  if (on) requestLock();
  else { lock?.release().catch(() => {}); lock = null; }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    // dopo una telefonata o un cambio app, iPhone può lasciare l'audio fermo
    if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    requestLock();
  });
}
