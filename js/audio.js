// Voce, bip e schermo acceso. Su iPhone l'audio parte solo dopo un tocco: vedi unlock().
let ctx = null;
let lock = null;
let wantLock = false;
let prefs = { voice: true, sounds: true, rate: 1 };

export function configure(state) {
  prefs = { voice: state.config.features.voce, sounds: state.config.features.suoni, rate: state.profile.voiceRate };
}

// Su iPhone, col tasto silenzioso o in vibrazione, una pagina "ambientale" resta muta.
// Dichiararsi "riproduzione" chiede di suonare come un video o la musica (iOS recenti).
function playbackMode() {
  try { if (globalThis.navigator?.audioSession) navigator.audioSession.type = 'playback'; } catch { /* non modificabile */ }
}

// Va chiamata dentro un tocco. Se c'è un testo è lui la prima frase: niente frasi mute da annullare subito.
export function unlock(text = '', onStatus) {
  playbackMode();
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
  if (onStatus) {
    u.onstart = () => onStatus('partita');
    u.onerror = e => onStatus(`errore: ${e.error || 'sconosciuto'}`);
  }
  speechSynthesis.speak(u);
}

export const hush = () => window.speechSynthesis?.cancel();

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

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', requestLock);
