import test from 'node:test';
import assert from 'node:assert/strict';
import { createTimer } from '../js/timer.js';

function clock() { let t = 1000; const now = () => t; now.advance = s => { t += s * 1000; }; return now; }

test('conta alla rovescia usando l’orologio, anche dopo un salto lungo', () => {
  const now = clock(), t = createTimer(now);
  t.start(30); now.advance(10);
  assert.equal(t.remaining(), 20);
  now.advance(500); // app in secondo piano
  assert.equal(t.remaining(), 0);
  assert.equal(t.done(), true);
});

test('la pausa ferma il tempo e la ripresa continua da lì', () => {
  const now = clock(), t = createTimer(now);
  t.start(30); now.advance(5); t.pause(); now.advance(100);
  assert.equal(t.remaining(), 25);
  assert.equal(t.elapsed(), 5);
  t.pause(); t.resume(); now.advance(5);
  assert.equal(t.remaining(), 20);
  t.resume(); // doppia ripresa innocua
  assert.equal(t.elapsed(), 10);
});
