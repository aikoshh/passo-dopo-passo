// Voce, bip e schermo acceso. Su iPhone l'audio parte solo dopo un tocco: vedi unlock().
let ctx = null;
let lock = null;
let wantLock = false;
let prefs = { voice: true, sounds: true, rate: 1 };

export function configure(state) {
  prefs = { voice: state.config.features.voce, sounds: state.config.features.suoni, rate: state.profile.voiceRate };
}

export function unlock() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume();
    if (prefs.voice && window.speechSynthesis) {
      const silent = new SpeechSynthesisUtterance(' ');
      silent.volume = 0;
      speechSynthesis.speak(silent);
    }
  } catch { /* audio non disponibile: l'app continua in silenzio */ }
}

function italianVoice() {
  const voices = speechSynthesis.getVoices().filter(v => v.lang?.toLowerCase().startsWith('it'));
  return voices.find(v => /alice|federica|emma/i.test(v.name)) || voices[0] || null;
}

export function say(text, { interrupt = true } = {}) {
  if (!prefs.voice || !text || !window.speechSynthesis) return;
  if (interrupt) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text));
  u.lang = 'it-IT';
  const voice = italianVoice();
  if (voice) u.voice = voice;
  u.rate = prefs.rate;
  u.pitch = 1.05;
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
