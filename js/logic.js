// Logica pura: niente DOM, niente archivio.
import { defaultConfig } from './defaults.js';
import { STYLES } from './music.js';

export const APP_ID = 'passo-dopo-passo';
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const arr = v => (Array.isArray(v) ? v : []);
const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const str = (v, fallback = '') => (typeof v === 'string' ? v : fallback);

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- date ---------- */
const pad = n => String(n).padStart(2, '0');
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = k => { const [y, mo, d] = k.split('-').map(Number); return new Date(y, mo - 1, d, 12); };
export const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
export const weekday = k => parseKey(k).getDay();

/* ---------- stato ---------- */
function mergeSettings(base, raw) {
  const out = { ...base };
  if (isObj(raw)) for (const k of Object.keys(base)) if (typeof raw[k] === typeof base[k]) out[k] = raw[k];
  return out;
}

function normalizeConfig(raw) {
  const base = defaultConfig();
  if (!isObj(raw)) return base;
  const list = (key, ok) => (Array.isArray(raw[key]) ? raw[key].filter(x => isObj(x) && ok(x)) : base[key]);
  const named = x => typeof x.id === 'string' && x.id !== '' && typeof x.name === 'string';
  const phrases = {};
  for (const [cat, def] of Object.entries(base.phrases)) {
    const given = isObj(raw.phrases) ? raw.phrases[cat] : undefined;
    phrases[cat] = Array.isArray(given) ? given.filter(p => typeof p === 'string') : def;
  }
  return {
    exercises: list('exercises', named).map(e => ({ ...e, secPerRep: num(e.secPerRep, 3) })),
    workouts: list('workouts', named).map(w => ({
      ...w, focus: str(w.focus),
      warmup: arr(w.warmup).filter(isObj), main: arr(w.main).filter(isObj), cooldown: arr(w.cooldown).filter(isObj),
    })),
    stairsPlan: Array.isArray(raw.stairsPlan)
      ? raw.stairsPlan.filter(Array.isArray).map(w => w.map(v => clamp(Math.round(num(v, 0)), 0, 200))).filter(w => w.length)
      : base.stairsPlan,
    phrases,
    badges: list('badges', named).map(b => ({ ...b, threshold: num(b.threshold, 0) })),
    features: mergeSettings(base.features, raw.features),
    timing: mergeSettings(base.timing, raw.timing),
  };
}

export function normalizeState(raw) {
  const s = isObj(raw) ? raw : {};
  const p = isObj(s.profile) ? s.profile : {};
  const dated = x => isObj(x) && /^\d{4}-\d{2}-\d{2}$/.test(x.date);
  return {
    version: 1,
    profile: {
      name: str(p.name),
      level: clamp(Math.round(num(p.level, 1)), 1, 3),
      stairsTest: num(p.stairsTest, null),
      stepsPerFlight: clamp(Math.round(num(p.stepsPerFlight, 15)), 1, 100),
      trainingDays: Array.isArray(p.trainingDays) ? p.trainingDays.filter(d => ALL_DAYS.includes(d)) : [1, 2, 4, 5, 6],
      reminderTime: /^\d{2}:\d{2}$/.test(p.reminderTime) ? p.reminderTime : '18:00',
      theme: ['auto', 'chiaro', 'scuro'].includes(p.theme) ? p.theme : 'auto',
      voiceRate: clamp(num(p.voiceRate, 1), 0.6, 1.4),
      musicVolume: clamp(num(p.musicVolume, 0.5), 0, 1),
      musicStyle: Object.hasOwn(STYLES, p.musicStyle) ? p.musicStyle : 'pop',
      onboarded: p.onboarded === true,
    },
    history: arr(s.history).filter(dated),
    measures: arr(s.measures).filter(dated),
    badges: isObj(s.badges) ? { ...s.badges } : {},
    stairsDone: Math.max(0, Math.round(num(s.stairsDone, 0))),
    ideas: str(s.ideas),
    config: normalizeConfig(s.config),
  };
}

export const makeBackup = state => ({ app: APP_ID, version: 1, state });
export const validateBackup = o => isObj(o) && o.app === APP_ID && isObj(o.state) && isObj(o.state.config) && Array.isArray(o.state.history);

/* ---------- sessione ---------- */
export const estimateSeconds = steps => steps.reduce((n, s) => n + s.seconds, 0);

function workStep(exercise, value, phase, extra = {}) {
  const sides = exercise.perSide ? 2 : 1;
  if (exercise.type === 'reps') {
    return { kind: 'work', phase, exId: exercise.id, reps: value, seconds: value * (exercise.secPerRep || 3) * sides, ...extra };
  }
  return { kind: 'work', phase, exId: exercise.id, seconds: value * sides, ...extra };
}

export function buildSession(config, workoutId, level, { quick = false, stairsFlights = 0 } = {}) {
  const workout = config.workouts.find(w => w.id === workoutId);
  if (!workout) return [];
  const byId = new Map(config.exercises.map(e => [e.id, e]));
  const t = config.timing;
  const known = list => list.filter(i => byId.has(i.ex));

  // riscaldamento e allungamento: sec è la durata totale della voce, anche se si fa per lato
  const timed = (list, phase) => known(list).map(i => ({ kind: 'work', phase, exId: i.ex, seconds: Math.max(5, num(i.sec, 45)) }));
  let warmup = timed(workout.warmup, 'riscaldamento');
  let cooldown = timed(workout.cooldown, 'allungamento');
  if (quick) {
    warmup = warmup.slice(0, 3).map(s => ({ ...s, seconds: 40 }));
    cooldown = cooldown.slice(0, 2).map(s => ({ ...s, seconds: 30 }));
  }

  const items = known(workout.main).map(i => {
    const value = Math.max(1, num(arr(i.values)[level - 1], 10));
    return { exercise: byId.get(i.ex), value, sets: clamp(Math.round(num(i.sets, 2)), 1, 10) };
  });
  const main = quick ? quickMain(items, t) : fullMain(items, t);

  const stairs = !quick && config.features.scale && stairsFlights > 0
    ? [{ kind: 'stairs', phase: 'scale', exId: null, flights: stairsFlights, seconds: t.stairsMinutes * 60 }]
    : [];

  return [...warmup, ...main, ...stairs, ...cooldown];
}

function fullMain(items, t) {
  const steps = [];
  items.forEach(({ exercise, value, sets }) => {
    steps.push({ kind: 'prep', phase: 'corpo libero', exId: exercise.id, seconds: t.prep });
    for (let set = 1; set <= sets; set++) {
      steps.push(workStep(exercise, value, 'corpo libero', { set, sets }));
      if (set < sets) steps.push({ kind: 'rest', phase: 'corpo libero', exId: exercise.id, seconds: t.rest });
    }
  });
  const rests = steps.filter(s => s.kind === 'rest');
  if (t.autoFit && rests.length) {
    // i recuperi si allungano o accorciano per far stare il blocco nel tempo previsto
    const fixed = estimateSeconds(steps) - estimateSeconds(rests);
    const each = clamp(Math.round((t.mainMinutes * 60 - fixed) / rests.length), 12, 75);
    rests.forEach(s => { s.seconds = each; });
  }
  return steps;
}

// circuito: una serie per esercizio, a giro, fino a circa 7 minuti
function quickMain(items, t) {
  const steps = [];
  const budget = 420, pause = 15;
  let total = 0;
  for (let i = 0; items.length && i < 100; i++) {
    const { exercise, value } = items[i % items.length];
    const work = workStep(exercise, value, 'corpo libero', { set: Math.floor(i / items.length) + 1 });
    const cost = work.seconds + pause;
    if (total + cost > budget + 20) break;
    steps.push({ kind: 'prep', phase: 'corpo libero', exId: exercise.id, seconds: pause }, work);
    total += cost;
  }
  return steps;
}

/* ---------- scale ---------- */
export const stairsFactor = test => (test === null || test === undefined ? 1 : clamp(test / 4, 0.7, 1.3));

export function stairsToday(state) {
  const plan = state.config.stairsPlan;
  const total = plan.reduce((n, w) => n + w.length, 0);
  if (!total) return null;
  let index = Math.min(state.stairsDone, total - 1);
  let week = 0;
  while (index >= plan[week].length) index -= plan[week++].length;
  const base = plan[week][index];
  const flights = base > 0 ? Math.max(1, Math.round(base * stairsFactor(state.profile.stairsTest))) : 0;
  return { week: week + 1, day: index + 1, flights, done: state.stairsDone, total };
}

export function stairsWeeksDone(state) {
  let left = state.stairsDone, weeks = 0;
  for (const w of state.config.stairsPlan) { if (left < w.length) break; left -= w.length; weeks++; }
  return weeks;
}

// rampe da proporre oggi: zero nei giorni di riposo o con la funzione spenta
export function flightsFor(state, today) {
  const days = state.profile.trainingDays.length ? state.profile.trainingDays : ALL_DAYS;
  if (!state.config.features.scale || !days.includes(weekday(today))) return 0;
  return stairsToday(state)?.flights ?? 0;
}

/* ---------- serie, statistiche, badge ---------- */
export function streak(history, trainingDays, today) {
  const days = new Set(history.map(h => h.date));
  if (!days.size) return 0;
  const planned = trainingDays.length ? trainingDays : ALL_DAYS;
  const first = [...days].sort()[0];
  let count = days.has(today) ? 1 : 0;
  for (let d = addDays(today, -1); d >= first; d = addDays(d, -1)) {
    if (days.has(d)) count++;
    else if (planned.includes(weekday(d))) break;
  }
  return count;
}

export function stats(state, today) {
  const h = state.history;
  return {
    sessions: h.length,
    flights: h.reduce((n, x) => n + num(x.flights, 0), 0),
    minutes: h.reduce((n, x) => n + num(x.minutes, 0), 0),
    streak: streak(h, state.profile.trainingDays, today),
    weeks: stairsWeeksDone(state),
  };
}

export function earnedBadges(state, today) {
  const s = stats(state, today);
  return state.config.badges.filter(b => b.threshold > 0 && s[b.metric] >= b.threshold).map(b => b.id);
}

// Aggiunge la seduta allo storico. Il programma scale avanza al massimo di un giorno per data.
export function applySession(state, result, today) {
  const advanced = result.flightsTarget > 0 && result.flights >= result.flightsTarget
    && !state.history.some(h => h.date === today && h.stairsAdvanced);
  const entry = { ...result, date: today, stairsAdvanced: advanced, feedback: null };
  state.history.push(entry);
  if (advanced) state.stairsDone++;
  const newBadges = [];
  for (const id of earnedBadges(state, today)) {
    if (state.badges[id]) continue;
    state.badges[id] = today;
    newBadges.push(state.config.badges.find(b => b.id === id));
  }
  return { entry, newBadges };
}

export function nextWorkout(state) {
  const list = state.config.workouts;
  if (!list.length) return null;
  const last = [...state.history].reverse().find(h => !h.quick && !h.stairsOnly && !h.partial);
  const i = last ? list.findIndex(w => w.id === last.workoutId) : -1;
  return list[(i + 1) % list.length];
}

export function suggestLevel(state) {
  const [a, b] = state.history.filter(h => h.feedback).slice(-2);
  const level = state.profile.level;
  if (!b || a.feedback !== b.feedback || a.level !== level || b.level !== level) return null;
  if (b.feedback === 'facile' && level < 3) return level + 1;
  if (b.feedback === 'duro' && level > 1) return level - 1;
  return null;
}

export function pickPhrase(config, category, name, rnd = Math.random) {
  const list = config.phrases[category] || [];
  if (!config.features.frasi || !list.length) return '';
  const phrase = list[Math.floor(rnd() * list.length)] || '';
  if (name) return phrase.replaceAll('{nome}', name);
  const bare = phrase.replace(/\s*\{nome\}/g, '').replace(/^[,!.:\s]+/, '').trim();
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}

/* ---------- promemoria ---------- */
export function buildIcs(trainingDays, time, today) {
  const days = trainingDays.length ? trainingDays : ALL_DAYS;
  let first = today;
  while (!days.includes(weekday(first))) first = addDays(first, 1);
  const stamp = `${first.replaceAll('-', '')}T${time.replace(':', '')}00`;
  const names = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const byDay = [1, 2, 3, 4, 5, 6, 0].filter(d => days.includes(d)).map(d => names[d]).join(',');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP_ID}//IT`, 'BEGIN:VEVENT',
    `UID:allenamento-${stamp}@${APP_ID}`, `DTSTAMP:${stamp}`, `DTSTART:${stamp}`, 'DURATION:PT30M',
    `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`, 'SUMMARY:La tua mezz’ora di allenamento',
    'DESCRIPTION:Un passo alla volta. Ti aspetto!',
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:È il momento del tuo allenamento', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
