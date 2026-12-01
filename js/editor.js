// Impostazioni: tutto il contenuto dell'app si modifica da qui.
import * as L from './logic.js';
import { esc } from './logic.js';
import { defaultConfig } from './defaults.js';
import { figure, FIGURES } from './figures.js';
import { STYLES } from './music.js';
import { actions, $, toast, confirmAction, download } from './dom.js';
import { dayPicker } from './views.js';
import { unlock, configure, beep, diagnostics, musicPreview, musicOff, release, fileBeep, engineState, engineTime } from './audio.js';

const AREAS = { riscaldamento: 'Riscaldamento', gambe: 'Gambe e glutei', addome: 'Addome', braccia: 'Braccia', allungamento: 'Allungamento' };
const FEATURES = { voce: 'Voce che guida', suoni: 'Suoni', musica: 'Musica di sottofondo', frasi: 'Frasi di incoraggiamento', coriandoli: 'Coriandoli a fine seduta', scale: 'Programma scale', misure: 'Misure e grafici', badge: 'Badge e traguardi' };
const PHRASE_LABELS = { apertura: 'Quando apri l’app', bentornata: 'Dopo qualche giorno di pausa', prima: 'Prima di iniziare', durante: 'Durante gli esercizi', fatica: 'Nei momenti di fatica', recupero: 'Nel recupero', scale: 'Sulle scale', dopo: 'A seduta completata', riposo: 'Nei giorni di riposo' };
const METRICS = { sessions: 'Sedute completate', streak: 'Giorni di serie', flights: 'Rampe totali', weeks: 'Settimane di scale' };
const PAGES = [
  ['profilo', '👤', 'Profilo e preferenze', 'Nome, giorni, livello, tema, voce'],
  ['funzioni', '🎛️', 'Funzioni e tempi', 'Accendi, spegni, durate e recuperi'],
  ['esercizi', '🤸', 'Esercizi', 'Aggiungi, modifica, elimina'],
  ['schede', '📋', 'Schede di allenamento', 'Componi le tue sedute'],
  ['scale', '🪜', 'Programma scale', 'Settimane e rampe'],
  ['frasi', '💬', 'Frasi motivazionali', 'Le parole che ti accompagnano'],
  ['badge', '🏅', 'Badge', 'Traguardi e soglie'],
  ['promemoria', '⏰', 'Promemoria', 'Nel calendario del telefono'],
  ['idee', '💡', 'Idee per nuove funzioni', 'Annota cosa vorresti aggiungere'],
  ['dati', '💾', 'Copia di sicurezza e ripristino', 'Esporta, importa, azzera'],
];

const options = (map, selected) => Object.entries(map).map(([v, label]) => `<option value="${esc(v)}" ${v === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');
const field = (label, input) => `<label class="field">${label}${input}</label>`;
const number = (name, value, min, max, step = 1) => `<input name="${name}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${esc(value)}" required>`;
const check = (name, label, on) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> ${label}</label>`;
const newId = prefix => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function shareOrDownload(filename, text, type) {
  const file = new File([text], filename, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  download(filename, text, type);
  return true;
}

export function settings(ctx, root) {
  const { view } = ctx;
  if (!view.page) return index(ctx, root);
  const pages = { profilo, funzioni, esercizi, esercizio, schede, scheda, scale, frasi, badge, premio, promemoria, idee, dati };
  (pages[view.page] || index)(ctx, root);
}

function index(ctx, root) {
  root.innerHTML = `<header class="top"><h1>Impostazioni</h1></header>
    <ul class="menu">${PAGES.map(([id, icon, title, sub]) => `<li><button data-action="open" data-page="${id}"><span aria-hidden="true">${icon}</span><b>${title}</b><small>${sub}</small></button></li>`).join('')}</ul>
    <p class="muted">I tuoi dati restano solo su questo telefono. Versione 1.4</p>`;
  actions(root, { open: el => go(ctx, el.dataset.page) });
}

function go(ctx, page, id) {
  Object.assign(ctx.view, { page, id, draft: null });
  ctx.render();
  window.scrollTo(0, 0);
}

// cornice comune: titolo, indietro, invio del modulo, azioni
function page(ctx, root, title, back, html, { submit, map = {} } = {}) {
  root.innerHTML = `<header class="top"><button class="btn quiet back" data-action="goBack">‹ Indietro</button><h1>${title}</h1></header>${html}`;
  const form = $('form.main', root);
  if (form) form.onsubmit = e => { e.preventDefault(); submit(new FormData(form), form); };
  actions(root, { goBack: () => go(ctx, back), ...map });
}

const saved = (ctx, text = 'Salvato.') => { if (ctx.save()) toast(text); else toast('Non riesco a salvare: controlla lo spazio del telefono.'); };

/* ---------- profilo ---------- */
function profilo(ctx, root) {
  const p = ctx.state.profile;
  // resoconto tecnico: dopo un secondo si controlla se il motore audio sta davvero andando
  const phoneInfo = () => `Modalità riproduzione: ${diagnostics().playbackMode ? 'sì' : 'no'}. Sistema: ${navigator.userAgent.match(/OS [\d_]+|Version\/[\d.]+/g)?.join(', ') || 'non rilevato'}.`;
  const engineReport = label => {
    const start = engineTime();
    $('#audio-status', root).textContent = `${label} in corso…`;
    setTimeout(() => {
      const box = $('#audio-status', root);
      if (box) box.textContent = `${label}: motore ${engineState()}, ${engineTime() > start ? 'in movimento' : 'fermo'}. ${phoneInfo()}`;
    }, 1000);
  };
  // la prova usa la velocità scelta anche prima di salvare
  const trial = () => ({ ...ctx.state, profile: { ...p, voiceRate: Number($('[name=rate]', root).value), musicVolume: Number($('[name=music]', root).value), musicStyle: $('[name=song]', root).value } });
  page(ctx, root, 'Profilo e preferenze', null, `<form class="main card">
    ${field('Nome', `<input name="name" maxlength="30" value="${esc(p.name)}">`)}
    <fieldset><legend>Giorni di allenamento</legend>${dayPicker(p.trainingDays)}</fieldset>
    ${field('Livello', `<select name="level">${options({ 1: '1, per cominciare', 2: '2, intermedio', 3: '3, avanzato' }, String(p.level))}</select>`)}
    ${field('Gradini per rampa', number('steps', p.stepsPerFlight, 1, 100))}
    ${field('Tema', `<select name="theme">${options({ auto: 'Come il telefono', chiaro: 'Chiaro', scuro: 'Scuro' }, p.theme)}</select>`)}
    ${field('Velocità della voce', `<input name="rate" type="range" min="0.6" max="1.4" step="0.1" value="${p.voiceRate}">`)}
    <button type="button" class="btn secondary" data-action="listen">Ascolta la voce</button>
    <button type="button" class="btn secondary" data-action="tone">Prova il bip</button>
    <button type="button" class="btn secondary" data-action="filetone">Prova il bip 2 (file audio)</button>
    <p class="notice" id="audio-status" role="status">Alza il volume con i tasti laterali mentre ascolti.</p>
    ${field('Brano', `<select name="song">${options(Object.fromEntries(Object.entries(STYLES).map(([id, s]) => [id, s.name])), p.musicStyle)}</select>`)}
    ${field('Volume della musica', `<input name="music" type="range" min="0" max="1" step="0.1" value="${p.musicVolume}">`)}
    <button type="button" class="btn secondary" data-action="song">Ascolta la musica</button>
    <button class="btn primary">Salva</button></form>`, {
    submit(data) {
      const days = data.getAll('days').map(Number);
      if (!days.length) { toast('Scegli almeno un giorno.'); return; }
      Object.assign(p, { name: String(data.get('name')).trim(), trainingDays: days, level: Number(data.get('level')), stepsPerFlight: Number(data.get('steps')), theme: data.get('theme'), voiceRate: Number(data.get('rate')), musicVolume: Number(data.get('music')), musicStyle: data.get('song') });
      saved(ctx); ctx.applyTheme();
    },
    map: {
      listen() {
        if (!ctx.state.config.features.voce) { toast('La voce è spenta: accendila in Funzioni e tempi.'); return; }
        configure(trial());
        const box = $('#audio-status', root);
        let result = '';
        const report = () => {
          const d = diagnostics();
          box.textContent = `Voce: ${result || (d.speech ? 'non è partita' : 'non disponibile su questo telefono')}. Suono col silenzioso: ${d.playbackMode ? 'richiesto' : 'non richiedibile (aggiorna iOS)'}. Voci italiane trovate: ${d.italianVoices}.`;
        };
        box.textContent = 'Avvio della voce…';
        release(20000);
        unlock(`Ciao${p.name ? ` ${p.name}` : ''}! Sono qui per fare il tifo per te.`, status => { result = status; report(); });
        setTimeout(() => { if (!result) report(); }, 3000);
        release(20000);
      },
      song() {
        if (!ctx.state.config.features.musica) { toast('La musica è spenta: accendila in Funzioni e tempi.'); return; }
        musicOff();
        configure(trial());
        unlock();
        musicPreview();
        release(12000);
        engineReport('Musica');
      },
      tone() {
        if (!ctx.state.config.features.suoni) { toast('I suoni sono spenti: accendili in Funzioni e tempi.'); return; }
        configure(trial());
        unlock();
        [0, 0.5, 1].forEach(delay => beep(880, 0.35, delay));
        release(6000);
        engineReport('Bip 1');
      },
      async filetone() {
        const result = await fileBeep();
        $('#audio-status', root).textContent = `Bip 2 (file audio): ${result}. ${phoneInfo()}`;
      },
    },
  });
}

/* ---------- funzioni e tempi ---------- */
function funzioni(ctx, root) {
  const { features, timing } = ctx.state.config;
  page(ctx, root, 'Funzioni e tempi', null, `<form class="main">
    <section class="card"><h2>Funzioni</h2>${Object.entries(FEATURES).map(([k, label]) => check(k, label, features[k])).join('')}</section>
    <section class="card"><h2>Tempi</h2>
      ${check('countReps', 'Conta le ripetizioni al posto mio, a ritmo', timing.countReps)}
      ${field('Secondi per prepararsi', number('prep', timing.prep, 3, 60))}
      ${check('autoFit', 'Adatta i recuperi per rispettare la durata', timing.autoFit)}
      ${field('Minuti di corpo libero (con recuperi adattati)', number('mainMinutes', timing.mainMinutes, 5, 40))}
      ${field('Secondi di recupero (se non adattati)', number('rest', timing.rest, 5, 180))}
      ${field('Minuti per le scale', number('stairsMinutes', timing.stairsMinutes, 1, 40))}
      <p class="muted">Con 13 minuti di corpo libero e 9 di scale la seduta dura circa 30 minuti.</p></section>
    <button class="btn primary">Salva</button></form>`, {
    submit(data) {
      for (const k of Object.keys(FEATURES)) features[k] = data.has(k);
      timing.countReps = data.has('countReps');
      timing.autoFit = data.has('autoFit');
      for (const k of ['prep', 'mainMinutes', 'rest', 'stairsMinutes']) timing[k] = Number(data.get(k));
      saved(ctx);
      ctx.render(); // le sezioni spente spariscono subito
    },
  });
}

/* ---------- esercizi ---------- */
function esercizi(ctx, root) {
  const list = ctx.state.config.exercises;
  page(ctx, root, 'Esercizi', null, `<button class="btn primary" data-action="edit">+ Nuovo esercizio</button>
    ${Object.entries(AREAS).map(([area, label]) => `<h2>${label}</h2><ul class="menu compact">${list.filter(e => e.area === area).map(e => `<li><button data-action="edit" data-id="${esc(e.id)}"><b>${esc(e.name)}</b><small>${e.type === 'reps' ? 'a ripetizioni' : 'a tempo'}</small></button></li>`).join('') || '<li class="muted">Nessun esercizio.</li>'}</ul>`).join('')}`,
  { map: { edit: el => go(ctx, 'esercizio', el.dataset.id) } });
}

function esercizio(ctx, root) {
  const config = ctx.state.config;
  const existing = config.exercises.find(e => e.id === ctx.view.id);
  const e = existing || { name: '', area: 'gambe', type: 'reps', secPerRep: 3, perSide: false, figure: 'squat', cue: '', gentle: '' };
  const gentle = Object.fromEntries([['', 'Nessuna'], ...config.exercises.filter(x => x.id !== e.id).map(x => [x.id, x.name])]);
  page(ctx, root, existing ? 'Modifica esercizio' : 'Nuovo esercizio', 'esercizi', `<form class="main card">
    ${field('Nome', `<input name="name" required maxlength="60" value="${esc(e.name)}">`)}
    ${field('Zona', `<select name="area">${options(AREAS, e.area)}</select>`)}
    ${field('Tipo', `<select name="type">${options({ reps: 'A ripetizioni', time: 'A tempo' }, e.type)}</select>`)}
    ${field('Secondi per ripetizione (ritmo)', number('secPerRep', e.secPerRep || 3, 1, 15, 0.5))}
    ${check('perSide', 'Si fa prima da un lato, poi dall’altro', e.perSide)}
    ${field('Come si fa', `<textarea name="cue" rows="3" maxlength="300">${esc(e.cue)}</textarea>`)}
    ${field('Figura', `<select name="figure">${options(Object.fromEntries(FIGURES.map(f => [f, f])), e.figure)}</select>`)}
    <div class="preview">${figure(e.figure)}</div>
    ${field('Versione delicata', `<select name="gentle">${options(gentle, e.gentle || '')}</select>`)}
    <button class="btn primary">Salva esercizio</button>
    ${existing ? '<button type="button" class="btn quiet danger-text" data-action="remove">Elimina esercizio</button>' : '<p class="muted">Dopo averlo salvato, aggiungilo a una scheda.</p>'}</form>`, {
    submit(data) {
      const value = { id: existing?.id || newId('es'), name: String(data.get('name')).trim(), area: data.get('area'), type: data.get('type'), secPerRep: Number(data.get('secPerRep')), perSide: data.has('perSide'), figure: data.get('figure'), cue: String(data.get('cue')).trim(), gentle: data.get('gentle') };
      if (!value.name) { toast('Scrivi un nome.'); return; }
      if (existing) Object.assign(existing, value); else config.exercises.push(value);
      saved(ctx, 'Esercizio salvato.'); go(ctx, 'esercizi');
    },
    map: {
      async remove() {
        const used = config.workouts.filter(w => [...w.warmup, ...w.main, ...w.cooldown].some(i => i.ex === existing.id)).map(w => w.name);
        if (!await confirmAction('Eliminare l’esercizio?', used.length ? `Verrà tolto anche da: ${used.join(', ')}.` : existing.name, 'Elimina', 'danger')) return;
        config.exercises = config.exercises.filter(x => x !== existing);
        for (const x of config.exercises) if (x.gentle === existing.id) x.gentle = '';
        for (const w of config.workouts) for (const k of ['warmup', 'main', 'cooldown']) w[k] = w[k].filter(i => i.ex !== existing.id);
        saved(ctx, 'Esercizio eliminato.'); go(ctx, 'esercizi');
      },
    },
  });
  $('[name=figure]', root).onchange = ev => { $('.preview', root).innerHTML = figure(ev.target.value); };
}

/* ---------- schede ---------- */
function schede(ctx, root) {
  const list = ctx.state.config.workouts;
  page(ctx, root, 'Schede di allenamento', null, `<p class="muted">L’app le propone a rotazione, in quest’ordine.</p>
    <ul class="menu compact">${list.map((w, i) => `<li><button data-action="edit" data-id="${esc(w.id)}"><b>${esc(w.name)}</b><small>${w.main.length} esercizi di corpo libero</small></button>${i ? `<button class="mini" data-action="up" data-i="${i}" aria-label="Sposta su">↑</button>` : ''}</li>`).join('')}</ul>
    <button class="btn primary" data-action="edit">+ Nuova scheda</button>`, {
    map: {
      edit: el => go(ctx, 'scheda', el.dataset.id),
      up(el) { const i = Number(el.dataset.i); [list[i - 1], list[i]] = [list[i], list[i - 1]]; saved(ctx, 'Ordine aggiornato.'); ctx.render(); },
    },
  });
}

const BLOCKS = [['warmup', 'Riscaldamento'], ['main', 'Corpo libero'], ['cooldown', 'Allungamento']];

function scheda(ctx, root) {
  const config = ctx.state.config;
  const existing = config.workouts.find(w => w.id === ctx.view.id);
  ctx.view.draft ||= structuredClone(existing || { id: newId('sc'), name: '', focus: '', warmup: config.workouts[0]?.warmup || [], main: [], cooldown: config.workouts[0]?.cooldown || [] });
  const d = ctx.view.draft;
  const names = new Map(config.exercises.map(e => [e.id, e]));
  const small = (block, i, key, label, value, max) => `<label>${label}<input type="number" inputmode="numeric" min="1" max="${max}" data-block="${block}" data-i="${i}" data-key="${key}" value="${esc(value)}"></label>`;

  const rows = block => d[block].map((item, i) => {
    const ex = names.get(item.ex);
    if (!ex) return '';
    const unit = ex.type === 'reps' ? 'rip.' : 'sec.';
    const inputs = block === 'main'
      ? small(block, i, 'sets', 'Serie', item.sets, 10) + [0, 1, 2].map(l => small(block, i, `v${l}`, `Liv. ${l + 1} ${unit}`, item.values?.[l] ?? 10, 600)).join('')
      : small(block, i, 'sec', 'Secondi', item.sec, 600);
    return `<li><div class="row between"><b>${esc(ex.name)}</b><span>${i ? `<button type="button" class="mini" data-action="up" data-block="${block}" data-i="${i}" aria-label="Sposta su">↑</button>` : ''}<button type="button" class="mini" data-action="drop" data-block="${block}" data-i="${i}" aria-label="Togli">✕</button></span></div><div class="nums">${inputs}</div></li>`;
  }).join('');

  const minutes = [1, 2, 3].map(l => `livello ${l}: ${Math.round(L.estimateSeconds(L.buildSession({ ...config, workouts: [d] }, d.id, l, { stairsFlights: 1 })) / 60)} min`).join(', ');

  page(ctx, root, existing ? 'Modifica scheda' : 'Nuova scheda', 'schede', `<form class="main">
    <section class="card">${field('Nome', `<input name="name" required maxlength="40" value="${esc(d.name)}">`)}
    ${field('Descrizione', `<input name="focus" maxlength="120" value="${esc(d.focus)}">`)}
    <p class="muted">Durata prevista con le scale, ${minutes}.</p></section>
    ${BLOCKS.map(([block, label]) => `<section class="card"><h2>${label}</h2><ul class="items">${rows(block)}</ul>
      <label class="field">Aggiungi un esercizio<select data-add="${block}"><option value="">Scegli…</option>${Object.entries(AREAS).map(([area, title]) => `<optgroup label="${title}">${config.exercises.filter(e => e.area === area).map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}</optgroup>`).join('')}</select></label></section>`).join('')}
    <button class="btn primary">Salva scheda</button>
    ${existing ? '<button type="button" class="btn quiet danger-text" data-action="remove">Elimina scheda</button>' : ''}</form>`, {
    submit() {
      if (!d.name.trim()) { toast('Scrivi un nome.'); return; }
      if (existing) config.workouts[config.workouts.indexOf(existing)] = d; else config.workouts.push(d);
      saved(ctx, 'Scheda salvata.'); go(ctx, 'schede');
    },
    map: {
      up(el) { const list = d[el.dataset.block], i = Number(el.dataset.i); [list[i - 1], list[i]] = [list[i], list[i - 1]]; ctx.render(); },
      drop(el) { d[el.dataset.block].splice(Number(el.dataset.i), 1); ctx.render(); },
      async remove() {
        if (!await confirmAction('Eliminare la scheda?', existing.name, 'Elimina', 'danger')) return;
        config.workouts = config.workouts.filter(w => w !== existing);
        saved(ctx, 'Scheda eliminata.'); go(ctx, 'schede');
      },
    },
  });

  root.oninput = e => {
    const t = e.target;
    if (t.name === 'name' || t.name === 'focus') d[t.name] = t.value;
    if (!t.dataset.key) return;
    const item = d[t.dataset.block][Number(t.dataset.i)];
    const value = Math.max(1, Number(t.value) || 1);
    if (t.dataset.key.startsWith('v')) { item.values = [...(item.values || [10, 10, 10])]; item.values[Number(t.dataset.key[1])] = value; }
    else item[t.dataset.key] = value;
  };
  root.onchange = e => {
    const block = e.target.dataset.add;
    if (!block || !e.target.value) return;
    const type = names.get(e.target.value).type;
    const start = type === 'reps' ? [10, 11, 12] : [20, 25, 30];
    d[block].push(block === 'main' ? { ex: e.target.value, sets: 2, values: start } : { ex: e.target.value, sec: block === 'warmup' ? 60 : 45 });
    ctx.render();
  };
}

/* ---------- programma scale ---------- */
function scale(ctx, root) {
  const config = ctx.state.config;
  ctx.view.draft ||= config.stairsPlan.map(w => w.join(', '));
  const d = ctx.view.draft;
  page(ctx, root, 'Programma scale', null, `<form class="main card">
    <p>Una riga per settimana: le rampe di ogni giorno di allenamento, separate da virgole.</p>
    ${d.map((w, i) => `<div class="row"><label class="field grow">Settimana ${i + 1}<input data-week="${i}" inputmode="text" value="${esc(w)}"></label><button type="button" class="mini" data-action="drop" data-i="${i}" aria-label="Elimina settimana ${i + 1}">✕</button></div>`).join('')}
    <button type="button" class="btn secondary" data-action="add">+ Aggiungi settimana</button>
    <button class="btn primary">Salva programma</button>
    <button type="button" class="btn quiet" data-action="factory">Ripristina il programma di base</button></form>`, {
    submit() {
      const plan = d.map(line => line.split(/[^0-9]+/).filter(Boolean).map(n => Math.min(200, Number(n)))).filter(w => w.length);
      config.stairsPlan = plan;
      saved(ctx, 'Programma salvato.'); go(ctx, 'scale');
    },
    map: {
      drop(el) { d.splice(Number(el.dataset.i), 1); ctx.render(); },
      add() { d.push(d.at(-1) || '5, 5, 4, 6, 6'); ctx.render(); },
      factory() { ctx.view.draft = defaultConfig().stairsPlan.map(w => w.join(', ')); ctx.render(); toast('Premi Salva per confermare.'); },
    },
  });
  root.oninput = e => { if (e.target.dataset.week !== undefined) d[Number(e.target.dataset.week)] = e.target.value; };
}

/* ---------- frasi ---------- */
function frasi(ctx, root) {
  const phrases = ctx.state.config.phrases;
  page(ctx, root, 'Frasi motivazionali', null, `<form class="main">
    <p>Una frase per riga. Scrivi <b>{nome}</b> dove vuoi che compaia il tuo nome.</p>
    ${Object.entries(PHRASE_LABELS).map(([k, label]) => `<section class="card">${field(label, `<textarea name="${k}" rows="6">${esc(phrases[k].join('\n'))}</textarea>`)}</section>`).join('')}
    <button class="btn primary">Salva le frasi</button></form>`, {
    submit(data) {
      for (const k of Object.keys(PHRASE_LABELS)) phrases[k] = String(data.get(k)).split('\n').map(s => s.trim()).filter(Boolean);
      saved(ctx, 'Frasi salvate.');
    },
  });
}

/* ---------- badge ---------- */
function badge(ctx, root) {
  page(ctx, root, 'Badge', null, `<button class="btn primary" data-action="edit">+ Nuovo badge</button>
    <ul class="menu">${ctx.state.config.badges.map(b => `<li><button data-action="edit" data-id="${esc(b.id)}"><span aria-hidden="true">${esc(b.icon)}</span><b>${esc(b.name)}</b><small>${METRICS[b.metric] || ''}: ${b.threshold}</small></button></li>`).join('')}</ul>`,
  { map: { edit: el => go(ctx, 'premio', el.dataset.id) } });
}

function premio(ctx, root) {
  const config = ctx.state.config;
  const existing = config.badges.find(b => b.id === ctx.view.id);
  const b = existing || { name: '', desc: '', icon: '🎖️', metric: 'sessions', threshold: 3 };
  page(ctx, root, existing ? 'Modifica badge' : 'Nuovo badge', 'badge', `<form class="main card">
    ${field('Nome', `<input name="name" required maxlength="40" value="${esc(b.name)}">`)}
    ${field('Descrizione', `<input name="desc" maxlength="80" value="${esc(b.desc)}">`)}
    ${field('Simbolo (una emoji)', `<input name="icon" maxlength="4" value="${esc(b.icon)}">`)}
    ${field('Si conquista contando', `<select name="metric">${options(METRICS, b.metric)}</select>`)}
    ${field('Quanti ne servono', number('threshold', b.threshold, 1, 100000))}
    <button class="btn primary">Salva badge</button>
    ${existing ? '<button type="button" class="btn quiet danger-text" data-action="remove">Elimina badge</button>' : ''}</form>`, {
    submit(data) {
      const value = { id: existing?.id || newId('bd'), name: String(data.get('name')).trim(), desc: String(data.get('desc')).trim(), icon: String(data.get('icon')), metric: data.get('metric'), threshold: Number(data.get('threshold')) };
      if (!value.name) { toast('Scrivi un nome.'); return; }
      if (existing) Object.assign(existing, value); else config.badges.push(value);
      saved(ctx, 'Badge salvato.'); go(ctx, 'badge');
    },
    map: {
      async remove() {
        if (!await confirmAction('Eliminare il badge?', existing.name, 'Elimina', 'danger')) return;
        config.badges = config.badges.filter(x => x !== existing);
        delete ctx.state.badges[existing.id];
        saved(ctx, 'Badge eliminato.'); go(ctx, 'badge');
      },
    },
  });
}

/* ---------- promemoria ---------- */
function promemoria(ctx, root) {
  const p = ctx.state.profile;
  page(ctx, root, 'Promemoria', null, `<form class="main card">
    <p>Creo un appuntamento ripetuto nei tuoi giorni di allenamento. Aggiungilo al Calendario dell’iPhone: sarà lui ad avvisarti, anche ad app chiusa.</p>
    ${field('A che ora?', `<input name="time" type="time" required value="${p.reminderTime}">`)}
    <button class="btn primary">Aggiungi al calendario</button>
    <p class="muted">Se cambi giorni o orario, elimina il vecchio evento dal Calendario prima di aggiungere il nuovo.</p></form>`, {
    submit(data) {
      p.reminderTime = data.get('time');
      ctx.save();
      shareOrDownload('allenamento.ics', L.buildIcs(p.trainingDays, p.reminderTime, L.dateKey()), 'text/calendar');
    },
  });
}

/* ---------- idee ---------- */
function idee(ctx, root) {
  page(ctx, root, 'Idee per nuove funzioni', null, `<form class="main card">
    <p>Contenuti e funzioni esistenti si cambiano dalle Impostazioni. Una funzione del tutto nuova va invece programmata: scrivila qui, poi condividi la nota con chi aggiorna l’app.</p>
    ${field('Le mie idee', `<textarea name="ideas" rows="10" placeholder="Vorrei che l’app…">${esc(ctx.state.ideas)}</textarea>`)}
    <button class="btn primary">Salva</button>
    <button type="button" class="btn secondary" data-action="share">Condividi la nota</button></form>`, {
    submit(data) { ctx.state.ideas = String(data.get('ideas')); saved(ctx); },
    map: {
      share() {
        ctx.state.ideas = $('[name=ideas]', root).value;
        ctx.save();
        if (!ctx.state.ideas.trim()) { toast('La nota è vuota.'); return; }
        shareOrDownload('idee-app.txt', ctx.state.ideas, 'text/plain');
      },
    },
  });
}

/* ---------- dati ---------- */
function dati(ctx, root) {
  page(ctx, root, 'Copia di sicurezza e ripristino', null, `
    <section class="card"><h2>Copia di sicurezza</h2><p>Salva ogni tanto una copia in File o iCloud Drive: contiene impostazioni, storico, misure e badge.</p>
      <button class="btn primary" data-action="export">Esporta una copia</button>
      <label class="field">Importa una copia<input type="file" id="import" accept=".json,application/json"></label></section>
    <section class="card"><h2>Ripristino</h2>
      <button class="btn secondary" data-action="content">Contenuti di base (tiene i progressi)</button>
      <button class="btn quiet danger-text" data-action="wipe">Cancella tutto</button></section>`, {
    map: {
      export() { shareOrDownload(`passo-dopo-passo-${L.dateKey()}.json`, JSON.stringify(L.makeBackup(ctx.state)), 'application/json'); },
      async content() {
        if (!await confirmAction('Ripristinare i contenuti di base?', 'Perdi le modifiche a esercizi, schede, scale, frasi, badge, tempi e funzioni. Storico e misure restano.', 'Ripristina', 'danger')) return;
        ctx.state.config = defaultConfig();
        saved(ctx, 'Contenuti ripristinati.');
      },
      async wipe() {
        if (!await confirmAction('Cancellare tutto?', 'Spariscono storico, misure, badge e impostazioni. Non si può annullare.', 'Cancella tutto', 'danger')) return;
        ctx.replace(L.normalizeState(null));
        Object.assign(ctx.view, { tab: 'oggi', page: null });
        ctx.render();
      },
    },
  });
  $('#import', root).onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let data = null;
    try { data = JSON.parse(await file.text()); } catch { /* file non leggibile */ }
    if (!L.validateBackup(data)) { toast('Questo file non è una copia dell’app. I tuoi dati non sono cambiati.'); return; }
    if (!await confirmAction('Importare la copia?', 'Sostituisce i dati attuali su questo telefono.', 'Importa')) return;
    ctx.replace(L.normalizeState(data.state));
    ctx.render();
    toast('Copia importata.');
  };
}
