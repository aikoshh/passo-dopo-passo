// Guida passo passo della seduta.
import { buildSession, estimateSeconds, pickPhrase, applySession, suggestLevel, stats, dateKey, esc } from './logic.js';
import { createTimer } from './timer.js';
import { figure } from './figures.js';
import * as audio from './audio.js';
import { STYLES } from './music.js';
import { $, actions, choose, confetti, toast } from './dom.js';

const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const PHASE = { riscaldamento: 'Riscaldamento', 'corpo libero': 'Corpo libero', scale: 'Scale', allungamento: 'Allungamento' };

export function startSession(ctx, { workoutId, level, quick = false, stairsFlights = 0, stairsOnly = false }) {
  const { state } = ctx;
  const config = state.config;
  const workout = config.workouts.find(w => w.id === workoutId);
  const steps = stairsOnly
    ? [{ kind: 'stairs', phase: 'scale', exId: null, flights: stairsFlights, seconds: config.timing.stairsMinutes * 60 }]
    : buildSession(config, workoutId, level, { quick, stairsFlights });
  if (!steps.length) { toast('Questa scheda non ha esercizi: aggiungili dalle Impostazioni.'); return; }

  const root = $('#player');
  const timer = createTimer();
  const byId = new Map(config.exercises.map(e => [e.id, e]));
  const name = state.profile.name;
  const phrase = cat => pickPhrase(config, cat, name);
  const total = estimateSeconds(steps);

  let index = -1, step = null, ticker = null, ui = {}, activeSeconds = 0, workDone = 0, flights = 0, finished = false, busy = false;

  audio.configure(state);
  root.hidden = false;
  document.body.classList.add('playing');
  intro();

  function intro() {
    const text = phrase('prima');
    root.innerHTML = `<div class="p-intro">
      <button class="p-close" data-action="close" aria-label="Chiudi">✕</button>
      ${figure(stairsOnly ? 'marcia' : 'cerchi')}
      <h1>${esc(stairsOnly ? 'Le scale di oggi' : quick ? `${workout.name}, versione rapida` : workout.name)}</h1>
      <p class="phrase">${esc(text)}</p>
      <p class="muted">Circa ${Math.round(total / 60)} minuti${stairsFlights && !quick ? `, con ${stairsFlights} rampe` : ''}. Tieni lo schermo acceso e il volume alto.</p>
      <fieldset class="songs"><legend>Musica</legend>
        <button class="chip power" data-action="music" aria-pressed="${config.features.musica}">${musicLabel()}</button>
        ${Object.entries(STYLES).map(([id, s]) => `<button class="chip" data-action="song" data-id="${id}" aria-pressed="${state.profile.musicStyle === id}">${s.name}</button>`).join('')}
      </fieldset>
      <button class="btn primary huge" data-action="begin">Iniziamo</button>
    </div>`;
    actions(root, {
      close,
      music: toggleMusic,
      song(el) {
        state.profile.musicStyle = el.dataset.id;
        ctx.save();
        root.querySelectorAll('[data-action="song"]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
      },
      begin() {
        audio.configure(state);
        audio.unlock(text);
        audio.musicOn();
        audio.keepAwake(true);
        ticker = setInterval(tick, 200);
        next();
      },
    });
  }

  const exerciseOf = s => byId.get(s.exId);
  function upcoming() {
    const s = steps.slice(index + 1).find(x => x.kind === 'work' || x.kind === 'stairs');
    if (!s) return '';
    return s.kind === 'stairs' ? `Scale: ${s.flights} rampe` : exerciseOf(s).name;
  }

  function next() {
    if (finished) return;
    countTime();
    index++;
    if (index >= steps.length) return finish();
    step = steps[index];
    ui = { second: null, rep: 0, side: 0, halfway: false, cheered: false };
    timer.start(step.seconds);
    draw();
    announce();
  }

  // minuti realmente passati nel passo in corso (giusti anche se l'app va in secondo piano)
  function countTime() {
    if (!step) return;
    activeSeconds += Math.min(timer.elapsed(), step.kind === 'stairs' ? step.seconds * 2 : step.seconds);
    step = null;
  }

  function previous() {
    // si torna all'inizio dell'esercizio o del passo precedente
    index = Math.max(-1, index - 2);
    next();
  }

  const counting = () => step.kind === 'work' && step.reps && config.timing.countReps;
  const manual = () => step.kind === 'stairs' || (step.kind === 'work' && step.reps && !config.timing.countReps);

  function announce() {
    const ex = exerciseOf(step);
    // il primo annuncio si mette in coda: non taglia la frase di partenza
    const say = text => audio.say(text, { interrupt: index > 0 });
    if (step.kind === 'prep') say(`Prossimo: ${ex.name}. ${ex.cue}`);
    else if (step.kind === 'rest') say(phrase('recupero') || 'Recupero.');
    else if (step.kind === 'stairs') say(`È il momento delle scale: ${step.flights} rampe. ${phrase('scale')}`);
    else {
      const serie = step.sets > 1 ? `Serie ${step.set} di ${step.sets}. ` : step.phase === 'corpo libero' ? '' : `${ex.name}. `;
      const target = step.reps ? `${step.reps} ripetizioni${ex.perSide ? ' per lato' : ''}.` : `${step.seconds} secondi.`;
      say(`${serie}${target} Via!`);
      audio.beep(1175, 0.25);
    }
  }

  function draw() {
    const ex = step.kind === 'stairs' ? null : exerciseOf(step);
    const workIndex = steps.slice(0, index).reduce((n, s) => n + s.seconds, 0);
    const gentle = ex?.gentle && byId.get(ex.gentle);
    audio.musicMood(step.phase === 'allungamento' ? 'calma' : 'carica');
    let title, sub, big, label, primary, extra = '', say = '';

    if (step.kind === 'prep') {
      title = ex.name; sub = ex.cue; label = 'Preparati'; big = Math.ceil(timer.remaining()); primary = ['next', 'Sono pronta'];
      say = phrase('durante');
    } else if (step.kind === 'rest') {
      title = 'Recupero'; sub = `Poi: ${upcoming()}`; label = 'Respira'; big = Math.ceil(timer.remaining()); primary = ['next', 'Salta il recupero'];
      extra = '<button class="btn quiet" data-action="more">Aggiungi 15 secondi</button>';
      say = phrase('recupero');
    } else if (step.kind === 'stairs') {
      title = 'Scale'; sub = 'Un tocco a ogni rampa salita. La discesa è il recupero.'; label = `rampe su ${step.flights}`; big = flights;
      primary = ['flight', 'Rampa salita'];
      extra = '<button class="btn quiet" data-action="unflight">Togli una rampa</button><button class="btn quiet" data-action="endStairs">Finisco le scale qui</button>';
      say = phrase('scale');
    } else {
      title = ex.name; sub = ex.cue;
      const hard = step.sets > 1 && step.set === step.sets;
      say = phrase(hard ? 'fatica' : 'durante');
      if (step.reps) {
        label = counting() ? `su ${step.reps}${ex.perSide ? ' per lato' : ''}` : `ripetizioni${ex.perSide ? ' per lato' : ''}`;
        big = counting() ? 0 : step.reps;
      } else { label = 'secondi'; big = Math.ceil(timer.remaining()); }
      primary = ['next', 'Fatto'];
    }

    const sets = step.sets > 1 ? `<div class="sets" role="img" aria-label="Serie ${step.set} di ${step.sets}">${Array.from({ length: step.sets }, (_, i) =>
      `<i class="${i + 1 < step.set || (step.kind === 'rest' && i + 1 === step.set) ? 'done' : i + 1 === step.set ? 'now' : ''}"></i>`).join('')}<span>serie</span></div>` : '';

    root.innerHTML = `<div class="p-screen kind-${step.kind}">
      <header>
        <button class="p-close" data-action="close" aria-label="Chiudi la seduta">✕</button>
        <div class="p-progress"><span>${PHASE[step.phase] || ''}</span><progress max="${total}" value="${workIndex}"></progress></div>
        <button class="p-close" data-action="pause" id="pause" aria-label="${timer.paused ? 'Riprendi' : 'Pausa'}">${timer.paused ? '▶' : '❚❚'}</button>
      </header>
      <div class="p-music">
        <button class="chip power" data-action="music" aria-pressed="${config.features.musica}">${musicLabel()}</button>
        <button class="chip" data-action="nextSong" aria-label="Cambia brano">${STYLES[state.profile.musicStyle].name} ⏭</button>
      </div>
      <div class="p-stage">${step.kind === 'stairs' ? stairsArt(step.flights, flights) : figure(ex.figure)}</div>
      <h1>${esc(title)}</h1>
      <p class="cue">${esc(sub)}</p>
      ${sets}
      <div class="p-count" aria-live="off"><strong id="big">${big}</strong><span id="label">${esc(label)}</span></div>
      <p class="phrase" id="phrase">${esc(say)}</p>
      <div class="p-controls">
        <button class="btn primary huge" data-action="${primary[0]}">${primary[1]}</button>
        ${extra ? `<div class="row">${extra}</div>` : ''}
        <div class="row">
          <button class="btn quiet" data-action="prev" ${index === 0 ? 'disabled' : ''}>Indietro</button>
          ${gentle && step.kind !== 'rest' ? '<button class="btn quiet" data-action="gentle">Versione delicata</button>' : ''}
          <button class="btn quiet" data-action="skip">Salta</button>
          <button class="btn quiet danger-text" data-action="hurt">Fa male</button>
        </div>
      </div>
    </div>`;

    actions(root, {
      close, music: toggleMusic, nextSong, pause: togglePause, prev: previous, gentle: useGentle, hurt,
      next() { if (step.kind === 'work') workDone++; resumeIfPaused(); next(); },
      skip() { resumeIfPaused(); skipExercise(); },
      more() { activeSeconds += timer.elapsed(); const left = timer.remaining() + 15; step = { ...step, seconds: left }; timer.start(left); ui.second = null; },
      flight() { flights++; audio.beep(988, 0.1); refreshStairs(); if (flights === step.flights) { endStairs(); audio.say(`Obiettivo scale raggiunto! Ora allunghiamo.`); } else if (flights % 2 === 0) { const p = phrase(flights >= step.flights / 2 ? 'fatica' : 'scale'); $('#phrase', root).textContent = p; audio.say(`${flights}. ${p}`); } else audio.say(String(flights)); },
      unflight() { flights = Math.max(0, flights - 1); refreshStairs(); },
      endStairs,
    });
  }

  function stairsArt(target, climbed) {
    const n = Math.max(1, target);
    const w = 120 / n;
    const rects = Array.from({ length: n }, (_, i) => {
      const h = 14 + (76 * (i + 1)) / n;
      return `<rect class="${i < climbed ? 'on' : ''}" x="${(i * w + 0.6).toFixed(2)}" y="${(95 - h).toFixed(2)}" width="${Math.max(0.8, w - 1.2).toFixed(2)}" height="${h.toFixed(2)}" rx="1.5"/>`;
    }).join('');
    return `<svg class="stairs-art" viewBox="0 0 120 100" aria-hidden="true">${rects}</svg>`;
  }

  function refreshStairs() {
    $('#big', root).textContent = flights;
    $('.p-stage', root).innerHTML = stairsArt(step.flights, flights);
  }

  function endStairs() { workDone++; next(); }

  function skipExercise() {
    // "Salta" passa all'esercizio successivo, non solo alla serie successiva
    const { exId, phase } = step;
    if (step.kind !== 'stairs') while (steps[index + 1] && steps[index + 1].exId === exId && steps[index + 1].phase === phase) index++;
    next();
  }

  function useGentle() {
    const ex = exerciseOf(step);
    const gentle = ex?.gentle && byId.get(ex.gentle);
    if (!gentle) return;
    for (let i = index; i < steps.length; i++) if (steps[i].exId === ex.id) steps[i] = { ...steps[i], exId: gentle.id };
    step = steps[index];
    ui = { second: null, rep: 0, side: 0, halfway: false, cheered: false };
    resumeIfPaused();
    timer.start(step.seconds);
    draw();
    audio.say(`Va benissimo così. ${gentle.name}. ${gentle.cue}`);
  }

  async function hurt() {
    if (busy) return;
    busy = true;
    const wasPaused = timer.paused;
    timer.pause();
    audio.hush();
    audio.musicOff();
    const ex = step.kind === 'stairs' ? null : exerciseOf(step);
    const gentle = ex?.gentle && byId.get(ex.gentle);
    const choice = await choose('Fermati un momento',
      'Un muscolo che lavora si fa sentire; un dolore netto no, non va forzato. Con dolore al petto, giramento di testa o fiato che non torna, smetti subito e chiama un medico (emergenze: 112).',
      [
        gentle && { label: `Passa a: ${gentle.name}`, value: 'gentle', kind: 'primary' },
        { label: step.kind === 'stairs' ? 'Finisco le scale qui' : 'Salta questo esercizio', value: 'skip' },
        { label: 'Chiudo la seduta', value: 'stop' },
        { label: 'Sto bene, continuo', value: 'go', kind: 'quiet' },
      ].filter(Boolean));
    busy = false;
    if (!wasPaused) { timer.resume(); audio.musicOn(); }
    if (choice === 'gentle') useGentle();
    else if (choice === 'skip') { resumeIfPaused(); skipExercise(); }
    else if (choice === 'stop') close();
  }

  function musicLabel() { return `♫ Musica ${config.features.musica ? 'ON' : 'OFF'}`; }

  // durante la seduta la musica segue subito la scelta; nella schermata iniziale parte con "Iniziamo"
  function refreshMusic() {
    ctx.save();
    audio.configure(state);
    if (index < 0) return;
    if (config.features.musica && !timer.paused) audio.musicOn(); else audio.musicOff();
  }

  function nextSong(button) {
    const ids = Object.keys(STYLES);
    state.profile.musicStyle = ids[(ids.indexOf(state.profile.musicStyle) + 1) % ids.length];
    config.features.musica = true; // chi sceglie un brano vuole sentirlo
    const power = $('[data-action="music"]', root);
    power.textContent = musicLabel();
    power.setAttribute('aria-pressed', 'true');
    button.textContent = `${STYLES[state.profile.musicStyle].name} ⏭`;
    refreshMusic();
    if (step?.phase === 'allungamento') toast('Il nuovo brano si sentirà nella prossima seduta: ora c’è la musica calma.');
  }

  function toggleMusic(button) {
    config.features.musica = !config.features.musica;
    button.textContent = musicLabel();
    button.setAttribute('aria-pressed', String(config.features.musica));
    refreshMusic();
    if (config.features.musica && !state.profile.musicVolume) toast('Il volume della musica è a zero: alzalo dal Profilo.');
  }

  function togglePause() {
    if (timer.paused) { timer.resume(); audio.musicOn(); } else { timer.pause(); audio.hush(); audio.musicOff(); }
    showPause();
  }
  function showPause() {
    const b = $('#pause', root);
    if (!b) return;
    b.textContent = timer.paused ? '▶' : '❚❚';
    b.setAttribute('aria-label', timer.paused ? 'Riprendi' : 'Pausa');
    root.classList.toggle('is-paused', timer.paused);
  }
  function resumeIfPaused() { if (timer.paused) { timer.resume(); audio.musicOn(); showPause(); } }

  function tick() {
    if (finished || !step || timer.paused || busy) return;
    const elapsed = timer.elapsed();
    const big = $('#big', root);
    if (!big) return;

    if (step.kind === 'stairs') {
      $('#label', root).textContent = `rampe su ${step.flights} · ${mmss(elapsed)} di ${mmss(step.seconds)}`;
      if (!ui.cheered && elapsed >= step.seconds) {
        ui.cheered = true;
        audio.say('Il tempo previsto è passato. Puoi finire con calma oppure fermarti qui.');
      }
      return;
    }
    if (manual()) return;

    const ex = exerciseOf(step);
    const remaining = timer.remaining();
    if (counting()) {
      const perRep = step.seconds / (step.reps * (ex.perSide ? 2 : 1));
      const doneReps = Math.min(step.reps * (ex.perSide ? 2 : 1), Math.floor(elapsed / perRep));
      const side = ex.perSide && doneReps >= step.reps ? 1 : 0;
      const shown = doneReps - side * step.reps;
      if (side !== ui.side) { ui.side = side; ui.rep = 0; audio.beep(660, 0.3); audio.say('Cambia lato!'); }
      else if (shown > ui.rep) {
        ui.rep = shown;
        // il primo numero non taglia la presentazione della serie
        audio.say(shown === step.reps - 2 && step.reps > 4 ? `${shown}. ${phrase('fatica')}` : String(shown), { interrupt: shown > 1 });
      }
      big.textContent = ex.perSide && side === 1 && doneReps >= step.reps * 2 ? step.reps : shown;
    } else {
      const second = Math.ceil(remaining);
      big.textContent = second;
      if (second !== ui.second) {
        ui.second = second;
        if (second <= 3 && second >= 1 && step.seconds > 8) audio.beep(784, 0.12);
      }
      if (step.kind === 'work' && !ui.halfway && step.seconds >= 20 && elapsed >= step.seconds / 2) {
        ui.halfway = true;
        const p = ex.perSide ? 'Cambia lato!' : phrase('fatica') || 'Metà!';
        $('#phrase', root).textContent = p;
        audio.say(p);
      }
    }
    if (remaining <= 0) {
      if (step.kind === 'work') workDone++;
      next();
    }
  }

  function record(partial) {
    const target = steps.find(s => s.kind === 'stairs')?.flights || 0;
    const outcome = applySession(state, {
      workoutId: stairsOnly ? '' : workoutId, level, quick, stairsOnly, partial,
      flights, flightsTarget: target, minutes: Math.max(1, Math.round(activeSeconds / 60)),
    }, dateKey());
    if (!ctx.save()) toast('Non riesco a salvare: controlla lo spazio del telefono.');
    return outcome;
  }

  function finish() {
    if (workDone === 0 && flights === 0) { leave(); toast('Nessun esercizio completato: la seduta non è stata registrata.'); return; }
    finished = true;
    clearInterval(ticker);
    const { entry, newBadges } = record(false);
    const s = stats(state, dateKey());
    const text = phrase('dopo');
    const showBadges = config.features.badge ? newBadges : [];
    root.classList.remove('is-paused');
    root.innerHTML = `<div class="p-done">
      <div class="sun" aria-hidden="true">🎉</div>
      <h1>Seduta completata!</h1>
      <p class="phrase">${esc(text)}</p>
      <dl class="totals">
        <div><dt>minuti</dt><dd>${entry.minutes}</dd></div>
        <div><dt>rampe</dt><dd>${entry.flights}</dd></div>
        <div><dt>giorni di serie</dt><dd>${s.streak}</dd></div>
      </dl>
      ${showBadges.map(b => `<div class="badge-new"><span>${esc(b.icon)}</span><p><b>Nuovo badge: ${esc(b.name)}</b><br>${esc(b.desc)}</p></div>`).join('')}
      <fieldset class="feedback"><legend>Com’è andata oggi?</legend>
        <button class="btn secondary" data-action="feel" data-v="facile">😌 Facile</button>
        <button class="btn secondary" data-action="feel" data-v="giusto">💪 Giusta</button>
        <button class="btn secondary" data-action="feel" data-v="duro">🥵 Dura</button>
      </fieldset>
      <button class="btn primary huge" data-action="done">Fine</button>
    </div>`;
    audio.musicOff();
    audio.fanfare();
    setTimeout(() => audio.say(`Seduta completata! ${text}`), 600);
    if (config.features.coriandoli) confetti(root);
    actions(root, {
      async feel(el) {
        entry.feedback = el.dataset.v;
        ctx.save();
        root.querySelectorAll('[data-action="feel"]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
        const proposal = suggestLevel(state);
        if (!proposal) { toast('Grazie, me lo segno.'); return; }
        const up = proposal > state.profile.level;
        const yes = await choose(up ? 'Sei pronta per un passo in più?' : 'Rendiamola più comoda?',
          up ? `Le ultime sedute ti sono sembrate facili. Vuoi passare al livello ${proposal}?` : `Le ultime sedute sono state dure, e va bene dirlo. Vuoi tornare al livello ${proposal}?`,
          [{ label: `Sì, livello ${proposal}`, value: true, kind: 'primary' }, { label: 'Resto così', value: false, kind: 'quiet' }]);
        if (yes) { state.profile.level = proposal; ctx.save(); toast(`Livello ${proposal} impostato.`); }
      },
      done: leave,
    });
  }

  async function close() {
    if (finished || index < 0) return leave();
    if (busy) return;
    busy = true;
    const wasPaused = timer.paused;
    timer.pause();
    audio.hush();
    audio.musicOff();
    const worth = workDone > 0 || flights > 0;
    const choice = await choose('Vuoi fermarti?', worth ? 'Quello che hai fatto vale. Puoi salvarlo.' : 'Puoi riprovare quando vuoi.', [
      { label: 'Continuo l’allenamento', value: 'go', kind: 'primary' },
      worth && { label: 'Salva quello che ho fatto', value: 'save' },
      { label: 'Esci senza salvare', value: 'drop', kind: 'quiet' },
    ].filter(Boolean));
    busy = false;
    if (choice === 'save') { countTime(); record(true); leave(); toast('Salvato. Ben fatto per quello che hai fatto!'); }
    else if (choice === 'drop') leave();
    else if (!wasPaused) { timer.resume(); audio.musicOn(); }
    showPause();
  }

  function leave() {
    finished = true;
    clearInterval(ticker);
    audio.hush();
    audio.musicOff();
    audio.keepAwake(false);
    audio.release();
    root.hidden = true;
    root.innerHTML = '';
    root.onclick = null;
    root.classList.remove('is-paused');
    document.body.classList.remove('playing');
    ctx.render();
  }
}
