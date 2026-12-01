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
