// Schermate principali: benvenuto, Oggi, Scale, Progressi.
import * as L from './logic.js';
import { esc } from './logic.js';
import { figure } from './figures.js';
import { actions, $, toast, confirmAction } from './dom.js';
import { startSession } from './player.js';
import { unlock, configure } from './audio.js';

export const DAY_NAMES = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const longDate = key => L.parseKey(key).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

export function dayPicker(selected) {
  return `<div class="days">${WEEK_ORDER.map(d => `<label><input type="checkbox" name="days" value="${d}" ${selected.includes(d) ? 'checked' : ''}><span>${DAY_NAMES[d]}</span></label>`).join('')}</div>`;
}

/* ---------- primo avvio ---------- */
export function welcome(ctx, root) {
  const { state } = ctx;
  root.innerHTML = `<form class="welcome">
    ${figure('jack')}
    <h1>Passo dopo passo</h1>
    <p>Mezz’ora per te, a casa tua. Ti guido io: conto, cronometro e faccio il tifo.</p>
    <label class="field">Come ti chiami?<input name="name" autocomplete="given-name" maxlength="30" value="${esc(state.profile.name)}"></label>
    <fieldset><legend>In quali giorni vuoi allenarti? Gli altri sono di riposo.</legend>${dayPicker(state.profile.trainingDays)}</fieldset>
    <label class="field">Quanti gradini ha una rampa delle tue scale?<input name="steps" type="number" inputmode="numeric" min="1" max="100" value="${state.profile.stepsPerFlight}"></label>
    <div class="notice"><b>Prima di cominciare</b><p>Se hai problemi di cuore, pressione, ginocchia o schiena, sei in gravidanza o dopo il parto, o sei ferma da molto tempo, chiedi prima al tuo medico. Fermati se senti dolore, dolore al petto o giramenti di testa.</p>
    <label class="check"><input type="checkbox" name="ok" required> Ho letto e voglio iniziare</label></div>
    <button class="btn primary huge">Entra</button>
  </form>`;
  $('form', root).onsubmit = e => {
    e.preventDefault();
    const data = new FormData(e.target);
    const days = data.getAll('days').map(Number);
    if (!days.length) { toast('Scegli almeno un giorno.'); return; }
    Object.assign(state.profile, {
      name: String(data.get('name')).trim(), trainingDays: days,
      stepsPerFlight: Math.min(100, Math.max(1, Number(data.get('steps')) || 15)), onboarded: true,
    });
    ctx.save();
    ctx.render();
    window.scrollTo(0, 0);
  };
}

/* ---------- la salita: settimana corrente come scala ---------- */
function weekClimb(state, today) {
  const monday = L.addDays(today, -((L.weekday(today) + 6) % 7));
  const done = new Set(state.history.map(h => h.date));
  return `<ol class="climb" aria-label="La tua settimana">${WEEK_ORDER.map((d, i) => {
    const key = L.addDays(monday, i);
    const planned = state.profile.trainingDays.includes(d);
    const cls = done.has(key) ? 'done' : !planned ? 'rest' : 'todo';
    const word = cls === 'done' ? 'fatto' : cls === 'rest' ? 'riposo' : 'previsto';
    return `<li class="${cls} ${key === today ? 'today' : ''}" style="--i:${i}"><i>${cls === 'done' ? '✓' : cls === 'rest' ? '☾' : ''}</i><span>${DAY_NAMES[d]}</span><em class="sr">${word}</em></li>`;
  }).join('')}</ol>`;
}

/* ---------- Oggi ---------- */
export function today(ctx, root) {
  const { state, view } = ctx;
  const key = L.dateKey();
  const last = state.history.at(-1);
  const away = last && last.date < L.addDays(key, -1) && L.streak(state.history, state.profile.trainingDays, key) === 0;
  const doneToday = state.history.some(h => h.date === key);
  const planned = state.profile.trainingDays.includes(L.weekday(key));
  const hello = L.pickPhrase(state.config, away ? 'bentornata' : !planned ? 'riposo' : 'apertura', state.profile.name)
    || (state.profile.name ? `Ciao ${state.profile.name}!` : 'Ciao!');
  const next = L.nextWorkout(state);
  const chosen = state.config.workouts.find(w => w.id === view.workoutId) || next;
  const flights = L.flightsFor(state, key);
  const s = L.stats(state, key);

  let card = '<section class="card"><h2>Nessuna scheda</h2><p>Creane una dalle Impostazioni.</p></section>';
  if (chosen) {
    const steps = L.buildSession(state.config, chosen.id, state.profile.level, { stairsFlights: flights });
    const minutes = Math.round(L.estimateSeconds(steps) / 60);
    const first = state.config.exercises.find(e => e.id === chosen.main[0]?.ex);
    card = `<section class="hero">
      <div class="hero-art">${figure(first?.figure)}</div>
      <p class="hero-when">${doneToday ? 'Oggi hai già fatto la tua parte. Se ne hai voglia:' : planned ? 'La seduta di oggi' : 'Oggi è riposo. Se ti va di muoverti:'}</p>
      <h2>${esc(chosen.name)}</h2>
      <p class="hero-meta">${minutes} minuti, livello ${state.profile.level}${flights ? `, ${flights} rampe` : ''}</p>
      <button class="btn primary huge" data-action="start">Inizia</button>
      <button class="btn secondary" data-action="quick">Ho solo 10 minuti</button>
      <p>${esc(chosen.focus)}</p>
    </section>
    <div class="chips" role="group" aria-label="Scegli la scheda">${state.config.workouts.map(w =>
      `<button class="chip" data-action="pick" data-id="${esc(w.id)}" aria-pressed="${w.id === chosen.id}">${esc(w.name)}</button>`).join('')}</div>`;
  }

  root.innerHTML = `<header class="top today-top"><p class="date">${esc(longDate(key))}</p><h1>${esc(hello)}</h1></header>
    ${weekClimb(state, key)}
    <p class="streak">${s.streak ? `🔥 <b>${s.streak}</b> ${s.streak === 1 ? 'giorno' : 'giorni'} di serie. Il riposo previsto non la interrompe.` : 'La prossima serie comincia con la prossima seduta.'}</p>
    ${card}
    ${isStandalone() ? '' : '<p class="notice">Per usarla come app su iPhone: in Safari tocca <b>Condividi</b>, poi <b>Aggiungi alla schermata Home</b>. Fallo prima di iniziare: l’app installata tiene i dati separati dal browser.</p>'}`;

  const run = quick => { configure(state); unlock(); startSession(ctx, { workoutId: chosen.id, level: state.profile.level, quick, stairsFlights: quick ? 0 : flights }); };
  actions(root, {
    start: () => run(false),
    quick: () => run(true),
    pick(el) { view.workoutId = el.dataset.id; ctx.render(); },
  });
}

const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/* ---------- Scale ---------- */
export function stairs(ctx, root) {
  const { state } = ctx;
  const key = L.dateKey();
  const now = L.stairsToday(state);
  if (!now) {
    root.innerHTML = '<header class="top"><h1>Scale</h1></header><section class="card"><p>Il programma scale è vuoto. Aggiungi le settimane dalle Impostazioni.</p></section>';
    root.onclick = null;
    return;
  }
  const planned = state.profile.trainingDays.includes(L.weekday(key));
  const climbedToday = state.history.some(h => h.date === key && h.stairsAdvanced);
  const complete = now.done >= now.total;
  const factor = L.stairsFactor(state.profile.stairsTest);
  let seen = 0;

  const rows = state.config.stairsPlan.map((week, w) => `<tr><th scope="row">Settimana ${w + 1}</th>${week.map(base => {
    const n = seen++;
    const value = base ? Math.max(1, Math.round(base * factor)) : '☾';
    const cls = n < state.stairsDone ? 'done' : n === state.stairsDone ? 'now' : '';
    return `<td class="${cls}">${value}${cls === 'done' ? '<span class="sr"> fatto</span>' : ''}</td>`;
  }).join('')}</tr>`).join('');

  let headline;
  if (climbedToday) headline = '<h2>Scale di oggi: fatte! ✓</h2><p>Il prossimo giorno del programma ti aspetta.</p>';
  else if (!planned) headline = '<h2>Oggi riposano anche le scale</h2><p>Se vuoi muoverti, basta una passeggiata.</p>';
  else headline = `<p class="big-number">${now.flights}</p><h2>${now.flights === 1 ? 'rampa' : 'rampe'} oggi</h2><p>Circa ${now.flights * state.profile.stepsPerFlight} gradini in salita, a un passo che ti lasci parlare.</p>`;

  root.innerHTML = `<header class="top"><p class="date">${complete ? 'Programma completato: si mantiene l’ultimo livello' : `Settimana ${now.week}, giorno ${now.day} del programma`}</p><h1>Scale</h1></header>
    <section class="hero center">${headline}
      ${now.flights ? `<button class="btn ${planned && !climbedToday ? 'primary huge' : 'secondary'}" data-action="go">${planned && !climbedToday ? 'Faccio solo le scale' : 'Faccio comunque delle rampe'}</button>` : ''}
    </section>
    <p>Le scale fanno già parte della seduta di 30 minuti. Il programma avanza quando completi le rampe del giorno: se salti, riparti da dove eri.</p>
    <p class="muted">Le scale aiutano a consumare energia. Per dimagrire contano molto anche l’alimentazione, il sonno e la costanza.</p>
    <section class="card"><h2>Prova iniziale</h2>
      <p>Sali e scendi con calma per 3 minuti e conta le rampe salite. Devi riuscire a parlare. Il programma si adatta al risultato.</p>
      <form class="inline" id="test"><label class="field">Rampe in 3 minuti<input name="n" type="number" inputmode="numeric" min="1" max="30" required value="${state.profile.stairsTest ?? ''}"></label><button class="btn secondary">Salva</button></form>
    </section>
    <section class="card"><h2>Il programma</h2><p class="muted">Rampe per ogni giorno di allenamento. Il giorno in evidenza è il prossimo.</p>
      <div class="scroll"><table class="plan"><tbody>${rows}</tbody></table></div>
      <div class="row"><button class="btn quiet" data-action="back" ${state.stairsDone ? '' : 'disabled'}>Indietro di un giorno</button><button class="btn quiet" data-action="restart">Ricomincia il programma</button></div>
    </section>`;

  $('#test', root).onsubmit = e => {
    e.preventDefault();
    state.profile.stairsTest = Number(new FormData(e.target).get('n'));
    ctx.save();
    toast('Programma adattato alla tua prova.');
    ctx.render();
  };
  actions(root, {
    go() { configure(state); unlock(); startSession(ctx, { level: state.profile.level, stairsOnly: true, stairsFlights: now.flights }); },
    back() { state.stairsDone = Math.max(0, state.stairsDone - 1); ctx.save(); ctx.render(); },
    async restart() {
      if (!await confirmAction('Ricominciare?', 'Il programma scale torna alla settimana 1. Lo storico resta.', 'Ricomincia')) return;
      state.stairsDone = 0; ctx.save(); ctx.render();
    },
  });
}

/* ---------- Progressi ---------- */
const MEASURES = [['vita', 'Vita', 'cm'], ['fianchi', 'Fianchi', 'cm'], ['cosce', 'Coscia', 'cm'], ['peso', 'Peso', 'kg']];

function calendar(state, month) {
  const [y, m] = month.split('-').map(Number);
  const done = new Set(state.history.map(h => h.date));
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const length = new Date(y, m, 0).getDate();
  const cells = Array(lead).fill('<span></span>');
  for (let d = 1; d <= length; d++) {
    const key = `${month}-${String(d).padStart(2, '0')}`;
    const cls = done.has(key) ? 'done' : state.profile.trainingDays.includes(L.weekday(key)) ? '' : 'rest';
    cells.push(`<span class="${cls} ${key === L.dateKey() ? 'today' : ''}">${d}${done.has(key) ? '<em class="sr"> allenata</em>' : ''}</span>`);
  }
  const title = new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  return `<div class="cal-head"><button class="btn quiet" data-action="month" data-n="-1" aria-label="Mese precedente">‹</button><h2>${esc(title)}</h2><button class="btn quiet" data-action="month" data-n="1" aria-label="Mese successivo">›</button></div>
    <div class="cal">${WEEK_ORDER.map(d => `<b>${DAY_NAMES[d]}</b>`).join('')}${cells.join('')}</div>`;
}

function chart(points, unit) {
  if (points.length < 2) return '';
  const values = points.map(p => p.value);
  const min = Math.min(...values), span = Math.max(...values) - min || 1;
  const xy = points.map((p, i) => [8 + (284 * i) / (points.length - 1), 62 - (50 * (p.value - min)) / span]);
  return `<svg class="chart" viewBox="0 0 300 74" role="img" aria-label="Andamento da ${values[0]} a ${values.at(-1)} ${unit}"><polyline points="${xy.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}"/>${xy.map(([x, yy]) => `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="3.5"/>`).join('')}</svg>`;
}

export function progress(ctx, root) {
  const { state, view } = ctx;
  const key = L.dateKey();
  const s = L.stats(state, key);
  view.month ||= key.slice(0, 7);
  const f = state.config.features;
  const ordered = [...state.measures].sort((a, b) => a.date.localeCompare(b.date));

  const badges = f.badge ? `<section><h2>I tuoi traguardi</h2><ul class="badges">${state.config.badges.map(b => {
    const got = state.badges[b.id];
    const now = Math.min(s[b.metric] ?? 0, b.threshold);
    return `<li class="${got ? 'got' : ''}"><span aria-hidden="true">${esc(b.icon)}</span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small>${got ? '<small class="ok">Conquistato</small>' : `<progress max="${b.threshold}" value="${now}"></progress><small>${now} di ${b.threshold}</small>`}</li>`;
  }).join('')}</ul></section>` : '';

  const measures = f.misure ? `<section class="card"><h2>Misure</h2>
    <p class="muted">Per la tonificazione il metro da sarta racconta più della bilancia. Misurati ogni 2 settimane, la mattina, nello stesso punto. Compila solo quello che vuoi.</p>
    <form id="measure" class="grid2">${MEASURES.map(([id, label, unit]) => `<label class="field">${label} (${unit})<input name="${id}" type="number" inputmode="decimal" step="0.1" min="1" max="400"></label>`).join('')}<button class="btn secondary span2">Salva le misure di oggi</button></form>
    ${MEASURES.map(([id, label, unit]) => {
      const points = ordered.filter(x => typeof x[id] === 'number').map(x => ({ date: x.date, value: x[id] }));
      if (!points.length) return '';
      const diff = Math.round((points.at(-1).value - points[0].value) * 10) / 10;
      return `<div class="measure"><p><b>${label}</b> ${points.at(-1).value} ${unit}${points.length > 1 ? ` <small>(${diff > 0 ? '+' : ''}${diff} dall’inizio)</small>` : ''}</p>${chart(points, unit)}</div>`;
    }).join('')}
    ${ordered.length ? '<button class="btn quiet" data-action="unmeasure">Elimina l’ultima misura</button>' : ''}
  </section>` : '';

  const recent = [...state.history].reverse().slice(0, 10).map(h => {
    const w = state.config.workouts.find(x => x.id === h.workoutId);
    const what = h.stairsOnly ? 'Solo scale' : `${w?.name || 'Allenamento'}${h.quick ? ' (rapida)' : ''}${h.partial ? ' (in parte)' : ''}`;
    return `<li><b>${esc(what)}</b><small>${esc(longDate(h.date))} · ${Number(h.minutes) || 0} min${h.flights ? ` · ${Number(h.flights)} rampe` : ''}</small></li>`;
  }).join('');

  root.innerHTML = `<header class="top"><h1>I tuoi progressi</h1></header>
    <dl class="totals"><div><dt>sedute</dt><dd>${s.sessions}</dd></div><div><dt>minuti</dt><dd>${s.minutes}</dd></div><div><dt>rampe</dt><dd>${s.flights}</dd></div><div><dt>giorni di serie</dt><dd>${s.streak}</dd></div></dl>
    <section class="card">${calendar(state, view.month)}</section>
    ${badges}${measures}
    <section class="card"><h2>Ultime sedute</h2>${recent ? `<ul class="log">${recent}</ul>` : '<p>Qui comparirà la tua prima seduta.</p>'}</section>`;

  const form = $('#measure', root);
  if (form) form.onsubmit = e => {
    e.preventDefault();
    const entry = { date: key };
    for (const [k, v] of new FormData(e.target)) if (v !== '' && Number(v) > 0) entry[k] = Number(v);
    if (Object.keys(entry).length === 1) { toast('Scrivi almeno una misura.'); return; }
    const old = state.measures.find(x => x.date === key);
    if (old) Object.assign(old, entry); else state.measures.push(entry);
    ctx.save(); toast('Misure salvate.'); ctx.render();
  };
  actions(root, {
    month(el) {
      const [y, m] = view.month.split('-').map(Number);
      view.month = L.dateKey(new Date(y, m - 1 + Number(el.dataset.n), 1, 12)).slice(0, 7);
      ctx.render();
    },
    async unmeasure() {
      const last = ordered.at(-1);
      if (!await confirmAction('Eliminare?', `Elimino le misure del ${longDate(last.date)}.`, 'Elimina', 'danger')) return;
      state.measures = state.measures.filter(x => x !== last); ctx.save(); ctx.render();
    },
  });
}
