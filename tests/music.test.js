import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createMusic, eventsAt, renderLoop, loopSteps, STYLES, RATE } from '../js/music.js';
import { normalizeState } from '../js/logic.js';

const rms = a => Math.sqrt(a.reduce((n, v) => n + v * v, 0) / a.length);
const ids = Object.keys(STYLES);

test('ci sono 4 brani a scelta, ognuno con un nome', () => {
  assert.equal(ids.length, 4);
  assert.ok(ids.every(id => STYLES[id].name));
});

test('ogni brano dura almeno 12 secondi, senza buchi di silenzio né distorsioni', () => {
  for (const id of [...ids, 'calma']) {
    const loop = renderLoop(id, 1);
    assert.ok(loop.length >= RATE * 12, `${id}: troppo corto`);
    for (let at = 0; at + RATE <= loop.length; at += RATE) assert.ok(rms(loop.subarray(at, at + RATE)) > 150, `${id}: silenzio al secondo ${at / RATE}`);
    assert.ok(loop.reduce((m, v) => Math.max(m, Math.abs(v)), 0) < 32767, `${id}: distorce`);
  }
});

test('i brani sono davvero diversi fra loro', () => {
  const prints = ids.map(id => JSON.stringify(Array.from({ length: loopSteps }, (_, i) => eventsAt(i, id))));
  assert.equal(new Set(prints).size, 4);
});

test('il volume scelto è dentro il brano (su iPhone non si regola dal lettore)', () => {
  assert.ok(rms(renderLoop('pop', 1)) > 1.8 * rms(renderLoop('pop', 0.4)));
});

test('la versione per l’allungamento non ha percussioni', () => {
  const all = Array.from({ length: loopSteps }, (_, i) => eventsAt(i, 'calma')).flat();
  assert.ok(all.length > 0);
  assert.ok(!all.some(e => ['cassa', 'piatto', 'battito'].includes(e.kind)));
});

function rig({ refuse = false } = {}) {
  const made = [];
  let watch = null;
  const element = () => {
    const el = { src: '', loop: false, paused: true, plays: 0, setAttribute() {}, pause() { this.paused = true; },
      play() { this.plays++; if (refuse) return Promise.reject(new Error('no')); this.paused = false; return Promise.resolve(); } };
    made.push(el);
    return el;
  };
  const music = createMusic({ element, url: key => `blob:${key}`, every: fn => { watch = fn; return 1; }, cancel: () => { watch = null; } });
  return { made, music, check: () => watch?.(), watching: () => watch !== null };
}

test('la musica parte in ciclo continuo con un solo lettore', () => {
  const { made, music } = rig();
  music.start('pop', 0.5); music.start('pop', 0.5);
  assert.equal(made.length, 1);
  assert.equal(made[0].loop, true);
  assert.equal(made[0].plays, 1);
  assert.equal(music.playing, true);
});

test('se il telefono la ferma (per esempio quando parla la voce), riparte da sola', () => {
  const { made, music, check } = rig();
  music.start('pop', 0.5);
  made[0].paused = true;
  check();
  assert.equal(made[0].paused, false);
});

test('spenta resta spenta', () => {
  const { made, music, check, watching } = rig();
  music.start('pop', 0.5); music.stop(); check();
  assert.equal(made[0].paused, true);
  assert.equal(watching(), false);
  assert.equal(music.playing, false);
});

test('cambiare brano o passare all’allungamento usa lo stesso lettore', () => {
  const { made, music } = rig();
  music.start('pop', 0.5);
  const first = made[0].src;
  music.start('dance', 0.5);
  assert.notEqual(made[0].src, first);
  music.mood('calma');
  assert.match(made[0].src, /calma/);
  music.mood('carica');
  assert.match(made[0].src, /dance/);
  assert.equal(made.length, 1);
});

test('a volume zero non parte; un rifiuto del telefono non dà errori', () => {
  const quiet = rig();
  quiet.music.start('pop', 0);
  assert.equal(quiet.music.playing, false);
  assert.doesNotThrow(() => rig({ refuse: true }).music.start('pop', 0.5));
});

test('chi aveva già l’app riceve musica accesa, volume e brano di partenza', () => {
  const old = normalizeState({ profile: { name: 'A' }, config: { features: { voce: false } } });
  assert.equal(old.config.features.musica, true);
  assert.equal(old.config.features.voce, false);
  assert.equal(old.profile.musicVolume, 0.5);
  assert.equal(old.profile.musicStyle, 'pop');
  assert.equal(normalizeState({ profile: { musicStyle: 'latina' } }).profile.musicStyle, 'latina');
  assert.equal(normalizeState({ profile: { musicStyle: '<x>', musicVolume: 9 } }).profile.musicStyle, 'pop');
  assert.equal(normalizeState({ profile: { musicVolume: 9 } }).profile.musicVolume, 1);
});

test('tutti i file dell’app sono salvati per l’uso senza internet', () => {
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of fs.readdirSync(new URL('../js/', import.meta.url))) assert.ok(sw.includes(`'js/${f}'`), f);
});
