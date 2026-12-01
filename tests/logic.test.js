import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultConfig } from '../js/defaults.js';
import * as L from '../js/logic.js';

const fresh = () => L.normalizeState(null);
const done = (date, extra = {}) => ({ date, workoutId: 'gambe', level: 1, flights: 0, quick: false, planned: true, minutes: 30, feedback: null, ...extra });
const WEEK = [1, 2, 4, 5, 6]; // lun mar gio ven sab; riposo mer e dom

test('ogni scheda a ogni livello dura fra 28 e 31 minuti', () => {
  const config = defaultConfig();
  for (const w of config.workouts) for (const level of [1, 2, 3]) {
    const min = L.estimateSeconds(L.buildSession(config, w.id, level, { stairsFlights: 8 })) / 60;
    assert.ok(min >= 28 && min <= 31, `${w.id} L${level}: ${min.toFixed(1)}`);
  }
});

test('la sessione rapida dura fra 9 e 11 minuti e non ha le scale', () => {
  const config = defaultConfig();
  for (const w of config.workouts) for (const level of [1, 2, 3]) {
    const steps = L.buildSession(config, w.id, level, { quick: true, stairsFlights: 8 });
    const min = L.estimateSeconds(steps) / 60;
    assert.ok(min >= 9 && min <= 11, `${w.id} L${level}: ${min.toFixed(1)}`);
    assert.ok(!steps.some(s => s.kind === 'stairs'));
  }
});

test('gambe e addome pesano più delle braccia in ogni scheda', () => {
  const config = defaultConfig();
  const area = Object.fromEntries(config.exercises.map(e => [e.id, e.area]));
  for (const w of config.workouts) {
    const sets = a => w.main.filter(m => area[m.ex] === a).reduce((n, m) => n + m.sets, 0);
    assert.ok(sets('gambe') + sets('addome') >= 3 * sets('braccia'), w.id);
  }
});

test('niente scale nella seduta nei giorni senza rampe o con funzione spenta', () => {
  const config = defaultConfig();
  assert.ok(!L.buildSession(config, 'gambe', 1, { stairsFlights: 0 }).some(s => s.kind === 'stairs'));
  config.features.scale = false;
  assert.ok(!L.buildSession(config, 'gambe', 1, { stairsFlights: 8 }).some(s => s.kind === 'stairs'));
});

test('un esercizio eliminato viene saltato; una scheda vuota non rompe nulla', () => {
  const config = defaultConfig();
  const gone = config.workouts[0].main[0].ex;
  config.exercises = config.exercises.filter(e => e.id !== gone);
  assert.ok(!L.buildSession(config, 'gambe', 1, {}).some(s => s.exId === gone));
  config.workouts[0] = { id: 'gambe', name: 'Vuota', warmup: [], main: [], cooldown: [] };
  assert.deepEqual(L.buildSession(config, 'gambe', 1, {}), []);
  assert.deepEqual(L.buildSession(config, 'non-esiste', 1, {}), []);
});

test('dati assenti o rovinati: stato completo con i valori di base', () => {
  for (const bad of [null, 'ciao', 42, [], { config: 'x', history: {}, profile: null }]) {
    const s = L.normalizeState(bad);
    assert.ok(s.config.exercises.length > 10);
    assert.deepEqual(s.history, []);
    assert.equal(s.profile.level, 1);
  }
  const s = L.normalizeState({ profile: { name: 'Anna' }, history: [done('2026-12-01'), null, { date: 5 }], config: { phrases: { prima: [] } } });
  assert.equal(s.profile.name, 'Anna');
  assert.equal(s.history.length, 1);
  assert.deepEqual(s.config.phrases.prima, []); // svuotata apposta: resta vuota
  assert.ok(s.config.phrases.dopo.length > 0);
});

test('il backup sbagliato viene rifiutato', () => {
  for (const bad of [null, {}, [], 'x', { app: 'altra', state: {} }, { app: 'passo-dopo-passo' }]) assert.equal(L.validateBackup(bad), false);
  assert.equal(L.validateBackup(L.makeBackup(fresh())), true);
});

test('dateKey usa la data locale, anche nel giorno del cambio d’ora', () => {
  assert.equal(L.dateKey(new Date(2026, 2, 29, 0, 30)), '2026-03-29');
  assert.equal(L.dateKey(new Date(2026, 9, 25, 23, 59)), '2026-10-25');
  assert.equal(L.addDays('2026-03-29', -1), '2026-03-28');
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
});

test('il riposo previsto non interrompe la serie di giorni', () => {
  // 2026-12-01 è martedì: lun 30/11, dom 29 riposo, sab 28
  const h = [done('2026-11-28'), done('2026-11-30'), done('2026-12-01')];
  assert.equal(L.streak(h, WEEK, '2026-12-01'), 3);
});

test('oggi non ancora fatto non rompe la serie; un giorno saltato sì', () => {
  assert.equal(L.streak([done('2026-11-28'), done('2026-11-30')], WEEK, '2026-12-01'), 2);
  assert.equal(L.streak([done('2026-11-28')], WEEK, '2026-12-01'), 0);
  assert.equal(L.streak([done('2026-11-29')], [], '2026-12-01'), 0);
  assert.equal(L.streak([], WEEK, '2026-12-01'), 0);
});

test('un allenamento nel giorno di riposo conta; due nello stesso giorno contano uno', () => {
  const h = [done('2026-11-28'), done('2026-11-29'), done('2026-11-30'), done('2026-11-30')];
  assert.equal(L.streak(h, WEEK, '2026-11-30'), 3);
});

test('il programma scale avanza per giorni completati, non per date', () => {
  const s = fresh();
  assert.deepEqual(L.stairsToday(s), { week: 1, day: 1, flights: s.config.stairsPlan[0][0], done: 0, total: 40 });
  s.stairsDone = 6;
  assert.equal(L.stairsToday(s).week, 2);
  assert.equal(L.stairsToday(s).day, 2);
  s.stairsDone = 40;
  assert.equal(L.stairsToday(s).week, 8); // programma finito: mantiene l'ultimo giorno
  s.config.stairsPlan = [];
  assert.equal(L.stairsToday(s), null);
});

test('la prova iniziale adatta il volume entro limiti prudenti', () => {
  assert.equal(L.stairsFactor(null), 1);
  assert.equal(L.stairsFactor(4), 1);
  assert.equal(L.stairsFactor(1), 0.7);
  assert.equal(L.stairsFactor(20), 1.3);
  const s = fresh(); s.profile.stairsTest = 1;
  assert.equal(L.stairsToday(s).flights, Math.max(1, Math.round(s.config.stairsPlan[0][0] * 0.7)));
});

test('il piano di base cresce con prudenza e ha giorni leggeri', () => {
  const plan = defaultConfig().stairsPlan;
  assert.equal(plan.length, 8);
  assert.ok(plan.every(w => w.length === 5 && w[2] < w[1]));
  assert.ok(Math.max(...plan.flat()) <= 14);
});

test('statistiche e badge', () => {
  const s = fresh();
  s.history = [done('2026-11-30', { flights: 30 }), done('2026-12-01', { flights: 25 })];
  const st = L.stats(s, '2026-12-01');
  assert.deepEqual([st.sessions, st.flights, st.streak, st.weeks], [2, 55, 2, 0]);
  const ids = L.earnedBadges(s, '2026-12-01');
  assert.ok(ids.includes('primo-passo'));
  assert.ok(ids.includes('rampe-50'));
  assert.ok(!ids.includes('sedute-10'));
});

test('le schede ruotano dopo ogni seduta completa; la rapida non conta', () => {
  const s = fresh();
  assert.equal(L.nextWorkout(s).id, 'gambe');
  s.history = [done('2026-11-30', { workoutId: 'gambe' })];
  assert.equal(L.nextWorkout(s).id, 'addome');
  s.history.push(done('2026-12-01', { workoutId: 'addome', quick: true }));
  assert.equal(L.nextWorkout(s).id, 'addome');
  s.history.push(done('2026-12-01', { workoutId: 'completa' }));
  assert.equal(L.nextWorkout(s).id, 'gambe');
  s.config.workouts = [];
  assert.equal(L.nextWorkout(s), null);
});

test('due pareri uguali di fila propongono un cambio di livello', () => {
  const s = fresh();
  s.history = [done('a', { feedback: 'facile' }), done('b', { feedback: 'facile' })];
  assert.equal(L.suggestLevel(s), 2);
  s.profile.level = 2;
  assert.equal(L.suggestLevel(s), null); // i pareri erano al livello 1
  s.history.push(done('c', { level: 2, feedback: 'duro' }), done('d', { level: 2, feedback: 'duro' }));
  assert.equal(L.suggestLevel(s), 1);
});

test('le frasi usano il nome e reggono un elenco vuoto', () => {
  const config = defaultConfig();
  config.phrases.prima = ['Dai {nome}, si parte!'];
  assert.equal(L.pickPhrase(config, 'prima', 'Anna', () => 0), 'Dai Anna, si parte!');
  assert.equal(L.pickPhrase(config, 'prima', '', () => 0), 'Dai, si parte!');
  config.phrases.prima = [];
  assert.equal(L.pickPhrase(config, 'prima', 'Anna'), '');
  config.features.frasi = false;
  assert.equal(L.pickPhrase(config, 'dopo', 'Anna'), '');
});

test('il calendario .ics ripete nei giorni scelti', () => {
  const ics = L.buildIcs(WEEK, '18:30', '2026-12-01');
  assert.match(ics, /BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261201T183000\r\n/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,TU,TH,FR,SA\r\n/);
  assert.match(ics, /BEGIN:VALARM/);
});

test('esc neutralizza HTML nei testi scritti a mano', () => {
  assert.equal(L.esc('<img src=x onerror="a()">&\''), '&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;');
});

test('le rampe si propongono solo nei giorni di allenamento e con la funzione attiva', () => {
  const s = fresh();
  assert.ok(L.flightsFor(s, '2026-12-01') > 0); // martedì
  assert.equal(L.flightsFor(s, '2026-12-02'), 0); // mercoledì, riposo
  s.config.features.scale = false;
  assert.equal(L.flightsFor(s, '2026-12-01'), 0);
});

const result = extra => ({ workoutId: 'gambe', level: 1, quick: false, stairsOnly: false, partial: false, flights: 5, flightsTarget: 5, minutes: 30, ...extra });

test('registrare una seduta salva storico, badge e avanza le scale una sola volta al giorno', () => {
  const s = fresh();
  const first = L.applySession(s, result(), '2026-12-01');
  assert.equal(s.history.length, 1);
  assert.equal(s.stairsDone, 1);
  assert.ok(first.newBadges.some(b => b.id === 'primo-passo'));
  assert.equal(s.badges['primo-passo'], '2026-12-01');
  const second = L.applySession(s, result({ stairsOnly: true }), '2026-12-01');
  assert.equal(s.stairsDone, 1);
  assert.ok(!second.newBadges.some(b => b.id === 'primo-passo'));
});

test('rampe incomplete non fanno avanzare il programma', () => {
  const s = fresh();
  L.applySession(s, result({ flights: 3 }), '2026-12-01');
  assert.equal(s.stairsDone, 0);
  L.applySession(s, result({ flights: 0, flightsTarget: 0 }), '2026-12-02');
  assert.equal(s.stairsDone, 0);
});

test('una seduta interrotta conta per la serie ma non fa ruotare le schede', () => {
  const s = fresh();
  L.applySession(s, result({ partial: true, flights: 0 }), '2026-12-01');
  assert.equal(L.streak(s.history, WEEK, '2026-12-01'), 1);
  assert.equal(L.nextWorkout(s).id, 'gambe');
});

test('i valori numerici di un file importato restano numeri', () => {
  const s = L.normalizeState({ config: { badges: [{ id: 'x', name: 'X', metric: 'sessions', threshold: '<img>' }], exercises: [{ id: 'a', name: 'A', secPerRep: '<b>' }] }, ideas: 'un diario' });
  assert.equal(s.config.badges[0].threshold, 0);
  assert.equal(s.config.exercises[0].secPerRep, 3);
  assert.equal(s.ideas, 'un diario');
  assert.equal(L.normalizeState(null).ideas, '');
});
