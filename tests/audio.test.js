// Audio con un telefono simulato: si controlla cosa l'app chiede al sistema.
import test from 'node:test';
import assert from 'node:assert/strict';

const log = [];
const synth = {
  speaking: false, pending: false, last: null,
  speak(u) { this.last = u; log.push(`speak:${u.text}`); },
  cancel() { log.push('cancel'); },
  getVoices: () => [{ lang: 'it-IT', name: 'Alice' }, { lang: 'en-US', name: 'Sam' }],
};
globalThis.window = { speechSynthesis: synth };
globalThis.speechSynthesis = synth;
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.volume = 1; } };
const phone = value => Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });

const audio = await import('../js/audio.js');
const reset = () => { log.length = 0; synth.speaking = false; synth.pending = false; };

test('allo sblocco l’audio chiede la modalità riproduzione, che suona anche col silenzioso', () => {
  reset(); phone({ audioSession: { type: 'auto' } });
  audio.unlock();
  assert.equal(navigator.audioSession.type, 'playback');
});

test('su telefoni senza quella funzione lo sblocco non dà errori', () => {
  reset(); phone({});
  assert.doesNotThrow(() => audio.unlock('Ciao'));
});

test('la prima frase parte nel tocco, senza frasi mute né annullamenti prima', () => {
  reset(); phone({});
  audio.unlock('Ciao!');
  assert.deepEqual(log, ['speak:Ciao!']);
});

test('senza testo lo sblocco usa una frase muta', () => {
  reset(); phone({});
  audio.unlock('');
  assert.deepEqual(log, ['speak: ']);
  assert.equal(synth.last.volume, 0);
});

test('si annulla solo se c’è davvero una frase in corso o in coda', () => {
  reset();
  audio.say('uno');
  assert.deepEqual(log, ['speak:uno']);
  reset(); synth.speaking = true;
  audio.say('due');
  assert.deepEqual(log, ['cancel', 'speak:due']);
});

test('la prova audio riferisce se la voce parte o dà errore', () => {
  reset();
  const seen = [];
  audio.unlock('prova', status => seen.push(status));
  synth.last.onstart();
  synth.last.onerror({ error: 'not-allowed' });
  assert.deepEqual(seen, ['partita', 'errore: not-allowed']);
});

test('il resoconto dice se il silenzioso si può superare e quante voci italiane ci sono', () => {
  phone({ audioSession: { type: 'auto' } });
  assert.deepEqual(audio.diagnostics(), { playbackMode: true, speech: true, italianVoices: 1 });
  phone({});
  assert.equal(audio.diagnostics().playbackMode, false);
});

// lettore di file audio simulato
const players = [];
class FakeAudio {
  constructor(src) { this.src = src; this.loop = false; this.plays = 0; this.paused = true; this.fail = null; players.push(this); }
  setAttribute() {}
  play() { this.plays++; if (FakeAudio.refuse) return Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })); this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

test('il file audio generato ha un’intestazione WAV corretta', () => {
  const bytes = audio.wavBytes(new Int16Array([0, 1000, -1000]), 8000);
  const view = new DataView(bytes.buffer);
  const text = (from, to) => String.fromCharCode(...bytes.slice(from, to));
  assert.equal(text(0, 4), 'RIFF');
  assert.equal(text(8, 16), 'WAVEfmt ');
  assert.equal(view.getUint32(24, true), 8000);
  assert.equal(view.getUint32(40, true), 6);
  assert.equal(bytes.length, 50);
  assert.equal(view.getInt16(46, true), 1000);
});

test('senza lettore di file lo sblocco non dà errori', () => {
  phone({});
  delete globalThis.Audio;
  assert.doesNotThrow(() => { audio.unlock('x'); audio.release(); });
});

test('allo sblocco parte una sola traccia silenziosa in ciclo, e si ferma al rilascio', () => {
  phone({}); globalThis.Audio = FakeAudio; players.length = 0;
  audio.unlock(); audio.unlock();
  assert.equal(players.length, 1);
  assert.equal(players[0].loop, true);
  assert.equal(players[0].paused, false);
  audio.release();
  assert.equal(players[0].paused, true);
  audio.unlock();
  assert.equal(players[0].paused, false);
});

test('la prova col file audio riferisce se il telefono lo avvia o lo rifiuta', async () => {
  phone({}); globalThis.Audio = FakeAudio;
  FakeAudio.refuse = false;
  assert.equal(await audio.fileBeep(), 'avviato');
  FakeAudio.refuse = true;
  assert.equal(await audio.fileBeep(), 'errore: NotAllowedError');
  FakeAudio.refuse = false;
});

test('il resoconto dei suoni dice in che stato è il motore audio', () => {
  assert.equal(audio.engineState(), 'assente');
});

test('avviare la musica dall’app fa partire davvero un brano in ciclo, e spegnerla lo ferma', () => {
  phone({}); globalThis.Audio = FakeAudio; players.length = 0;
  audio.configure({ config: { features: { voce: true, suoni: true, musica: true } }, profile: { voiceRate: 1, musicVolume: 0.5, musicStyle: 'dance' } });
  audio.musicOn();
  const song = players.find(p => p.loop && String(p.src).startsWith('blob:'));
  assert.ok(song, 'nessun lettore creato');
  assert.equal(song.paused, false);
  audio.musicOff();
  assert.equal(song.paused, true);
});
