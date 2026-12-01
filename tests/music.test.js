import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMusic, eventsAt, LOOP, STEP_SECONDS } from '../js/music.js';
import { normalizeState } from '../js/logic.js';

// audio finto: registra quando partono le note
function fakeContext() {
  const starts = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime(v) { this.value = v; } });
  const node = () => ({ connect(next) { return next; }, disconnect() {}, gain: param(), frequency: param() });
  const source = () => ({ ...node(), type: '', buffer: null, start: t => starts.push(t), stop() {} });
  const gains = [];
  return {
    currentTime: 0, sampleRate: 8000, destination: node(), starts, gains,
    createGain() { const g = node(); gains.push(g); return g; },
    createOscillator: source, createBufferSource: source, createBiquadFilter: node,
    createBuffer: (c, length) => ({ getChannelData: () => new Float32Array(length) }),
  };
}
function rig() {
  const ctx = fakeContext();
  let tick = null;
  const music = createMusic(() => ctx, { every: fn => { tick = fn; return 1; }, cancel: () => { tick = null; } });
  return { ctx, music, run: () => tick?.(), running: () => tick !== null };
}

test('la base ha ritmo e melodia; la versione calma non ha percussioni', () => {
  const all = mood => Array.from({ length: LOOP }, (_, i) => eventsAt(i, mood)).flat();
  const kinds = new Set(all('carica').map(e => e.kind));
  for (const k of ['cassa', 'piatto', 'battito', 'basso', 'melodia']) assert.ok(kinds.has(k), k);
  const calm = all('calma');
  assert.ok(calm.length > 0);
  assert.ok(!calm.some(e => ['cassa', 'piatto', 'battito'].includes(e.kind)));
  assert.deepEqual(eventsAt(LOOP, 'carica'), eventsAt(0, 'carica'));
});

test('programma le note solo poco in anticipo e continua col passare del tempo', () => {
  const { ctx, music, run } = rig();
  music.start(0.5); run();
  assert.ok(ctx.starts.length > 0);
  assert.ok(Math.max(...ctx.starts) <= 0.4);
  const before = ctx.starts.length;
  ctx.currentTime = 1; run();
  assert.ok(ctx.starts.length > before);
});

test('al ritorno dal secondo piano non suona tutte le note arretrate insieme', () => {
  const { ctx, music, run } = rig();
  music.start(0.5); run();
  const before = ctx.starts.length;
  ctx.currentTime = 300; run();
  const added = ctx.starts.slice(before);
  assert.ok(added.every(t => t >= 300), 'nessuna nota nel passato');
  assert.ok(added.length < 6 * (0.4 / STEP_SECONDS + 1), `troppe note: ${added.length}`);
});

test('stop ferma la musica; volume zero non la avvia', () => {
  const { ctx, music, running } = rig();
  music.start(0.5); music.stop();
  assert.equal(running(), false);
  assert.equal(music.playing, false);
  ctx.starts.length = 0;
  music.start(0);
  assert.equal(running(), false);
});

test('si abbassa mentre parla la voce e poi torna al volume scelto', () => {
  const { ctx, music } = rig();
  music.start(0.8);
  const master = ctx.gains[0].gain;
  const full = master.value;
  music.duck(true);
  assert.ok(master.value < full / 2);
  music.duck(false);
  assert.equal(master.value, full);
});

test('chi aveva già l’app riceve la musica accesa con un volume di partenza', () => {
  const old = normalizeState({ profile: { name: 'A' }, config: { features: { voce: false } } });
  assert.equal(old.config.features.musica, true);
  assert.equal(old.config.features.voce, false);
  assert.equal(old.profile.musicVolume, 0.5);
  assert.equal(normalizeState({ profile: { musicVolume: 9 } }).profile.musicVolume, 1);
});

test('tutti i file dell’app sono salvati per l’uso senza internet', () => {
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of fs.readdirSync(new URL('../js/', import.meta.url))) assert.ok(sw.includes(`'js/${f}'`), f);
});
