// Contenuti di base dell'app. Tutto qui è modificabile dalle Impostazioni.

// [id, nome, zona, tipo, secondi per ripetizione, per lato, figura, come si fa, alternativa delicata]
const EXERCISES = [
  // riscaldamento
  ['marcia', 'Marcia sul posto', 'riscaldamento', 'time', 0, false, 'marcia', 'Ginocchia morbide, braccia che accompagnano il passo.'],
  ['spalle', 'Cerchi con le braccia', 'riscaldamento', 'time', 0, false, 'cerchi', 'Cerchi ampi e lenti, prima in avanti poi indietro.'],
  ['anche', 'Cerchi con il bacino', 'riscaldamento', 'time', 0, false, 'bacino', 'Mani sui fianchi, disegna cerchi grandi nei due versi.'],
  ['talloni', 'Talloni verso i glutei', 'riscaldamento', 'time', 0, false, 'talloni', 'Alterna le gambe con calma, senza saltare.', 'marcia'],
  ['passi-lato', 'Passi laterali con braccia', 'riscaldamento', 'time', 0, false, 'jack', 'Un passo di lato mentre apri le braccia, poi torna al centro.'],
  // gambe e glutei
  ['squat', 'Squat', 'gambe', 'reps', 3, false, 'squat', 'Piedi larghi come i fianchi. Scendi come per sederti, peso sui talloni, petto alto.', 'squat-sedia'],
  ['squat-sedia', 'Squat alla sedia', 'gambe', 'reps', 3, false, 'squat', 'Siediti piano sul bordo di una sedia stabile e rialzati spingendo sui talloni.'],
  ['affondi', 'Affondi indietro', 'gambe', 'reps', 3, true, 'affondo', 'Un passo indietro, scendi in verticale, risali spingendo sulla gamba davanti. Poi cambia gamba.', 'affondo-appoggio'],
  ['affondo-appoggio', 'Affondo corto con appoggio', 'gambe', 'reps', 3, true, 'affondo', 'Tieniti a una sedia o al muro, fai un passo corto e scendi solo un poco.'],
  ['ponte', 'Ponte per i glutei', 'gambe', 'reps', 3, false, 'ponte', 'Sdraiata, piedi a terra. Solleva il bacino stringendo i glutei, poi scendi piano.'],
  ['sumo', 'Squat sumo', 'gambe', 'reps', 3, false, 'sumo', 'Piedi larghi, punte in fuori. Scendi con le ginocchia nella direzione delle punte.', 'squat-sedia'],
  ['slanci-lato', 'Slanci laterali', 'gambe', 'reps', 2, true, 'slancio', 'Appoggiati al muro e porta la gamba di lato senza piegare il busto. Poi cambia lato.'],
  ['polpacci', 'Sollevamenti sulle punte', 'gambe', 'reps', 2, false, 'punte', 'Sali sulle punte, fermati un istante, scendi lentamente.'],
  ['sedia-muro', 'Sedia al muro', 'gambe', 'time', 0, false, 'muro', 'Schiena al muro, ginocchia piegate quanto riesci senza fastidio. Respira.', 'squat-sedia'],
  ['calcio-indietro', 'Slancio indietro a quattro zampe', 'gambe', 'reps', 2, true, 'quadrupedia', 'A quattro zampe, spingi il tallone verso l’alto senza inarcare la schiena.', 'ponte'],
  // addome
  ['crunch', 'Crunch', 'addome', 'reps', 3, false, 'crunch', 'Sguardo al soffitto, stacca le spalle da terra espirando. Il collo resta morbido.', 'tocco-talloni'],
  ['tocco-talloni', 'Appoggio dei talloni', 'addome', 'reps', 3, false, 'deadbug', 'Sdraiata, ginocchia piegate in aria: sfiora il pavimento con un tallone alla volta.'],
  ['dead-bug', 'Dead bug', 'addome', 'reps', 3, true, 'deadbug', 'Schiena aderente al pavimento. Allunga braccio e gamba opposti, poi cambia.', 'tocco-talloni'],
  ['plank', 'Plank', 'addome', 'time', 0, false, 'plank', 'Gomiti sotto le spalle, corpo in linea, addome attivo. Continua a respirare.', 'plank-ginocchia'],
  ['plank-ginocchia', 'Plank sulle ginocchia', 'addome', 'time', 0, false, 'plank', 'Come il plank, con le ginocchia appoggiate a terra.'],
  ['plank-lato', 'Plank laterale', 'addome', 'time', 0, true, 'planklato', 'Su un gomito, bacino sollevato. A metà tempo cambia lato.', 'tocco-talloni'],
  ['bicicletta', 'Crunch a bicicletta', 'addome', 'reps', 3, true, 'bicicletta', 'Gomito verso il ginocchio opposto, lentamente. La schiena resta aderente.', 'dead-bug'],
  ['ginocchia-petto', 'Ginocchia verso il petto', 'addome', 'reps', 3, false, 'ginocchia', 'Sdraiata, porta le ginocchia verso il petto e torna senza inarcare la schiena.', 'tocco-talloni'],
  ['torsioni', 'Torsioni da seduta', 'addome', 'reps', 2, true, 'torsioni', 'Seduta, busto leggermente indietro, ruota le spalle da un lato all’altro.', 'dead-bug'],
  ['scalatore', 'Scalatore lento', 'addome', 'time', 0, false, 'scalatore', 'In appoggio sulle mani, porta un ginocchio al petto alla volta, senza fretta.', 'plank-ginocchia'],
  // braccia
  ['flessioni-muro', 'Flessioni al muro', 'braccia', 'reps', 3, false, 'flessmuro', 'Mani al muro all’altezza delle spalle. Piega i gomiti e spingi via.'],
  ['flessioni-ginocchia', 'Flessioni sulle ginocchia', 'braccia', 'reps', 3, false, 'flessione', 'Mani poco più larghe delle spalle, corpo in linea dalle ginocchia alla testa.', 'flessioni-muro'],
  ['dip-sedia', 'Dip alla sedia', 'braccia', 'reps', 3, false, 'dip', 'Mani sul bordo di una sedia stabile, contro il muro. Piega i gomiti e risali.', 'flessioni-muro'],
  ['tocco-spalle', 'Plank con tocco alle spalle', 'braccia', 'reps', 2, true, 'plank', 'In appoggio sulle mani, tocca una spalla per volta tenendo il bacino fermo.', 'flessioni-muro'],
  // allungamento
  ['all-quadricipiti', 'Allungamento davanti alla coscia', 'allungamento', 'time', 0, true, 'quad', 'In piedi con un appoggio, porta il tallone verso il gluteo. A metà tempo cambia gamba.'],
  ['all-femorali', 'Allungamento dietro la coscia', 'allungamento', 'time', 0, true, 'femorali', 'Tallone avanti, punta in su, busto che scende piano. A metà tempo cambia gamba.'],
  ['bambino', 'Posizione del bambino', 'allungamento', 'time', 0, false, 'bambino', 'Glutei verso i talloni, braccia avanti, respiri lunghi.'],
  ['cobra', 'Cobra morbido', 'allungamento', 'time', 0, false, 'cobra', 'A pancia in giù, solleva il petto sui gomiti quanto è comodo.'],
];

const toExercise = ([id, name, area, type, secPerRep, perSide, figure, cue, gentle]) =>
  ({ id, name, area, type, secPerRep, perSide, figure, cue, gentle: gentle || '' });

const warm = ids => ids.map(ex => ({ ex, sec: 60 }));
const cool = ids => ids.map(ex => ({ ex, sec: 45 }));
// values: [livello 1, livello 2, livello 3] = ripetizioni (per lato se previsto) o secondi
const m = (ex, sets, ...values) => ({ ex, sets, values });

const WARMUP = ['marcia', 'spalle', 'anche', 'talloni', 'passi-lato'];
const COOLDOWN = ['all-quadricipiti', 'all-femorali', 'cobra', 'bambino'];

const WORKOUTS = [
  { id: 'gambe', name: 'Gambe e glutei', focus: 'Tonificazione di cosce e glutei, con un finale per l’addome.', main: [
    m('squat', 3, 10, 11, 12), m('affondi', 2, 6, 6, 7), m('ponte', 2, 10, 11, 12), m('sumo', 2, 10, 11, 12),
    m('slanci-lato', 2, 8, 9, 10), m('crunch', 2, 8, 10, 12), m('flessioni-muro', 1, 8, 10, 12),
  ] },
  { id: 'addome', name: 'Addome', focus: 'Centro forte e stabile, con un richiamo per le gambe.', main: [
    m('crunch', 2, 10, 11, 12), m('dead-bug', 2, 5, 6, 7), m('plank', 3, 20, 25, 30), m('bicicletta', 2, 5, 6, 7),
    m('ginocchia-petto', 2, 8, 9, 10), m('squat', 2, 10, 11, 12), m('ponte', 1, 10, 11, 12), m('flessioni-ginocchia', 1, 6, 8, 10),
  ] },
  { id: 'completa', name: 'Completa', focus: 'Gambe e addome in primo piano, braccia quanto basta.', main: [
    m('sumo', 3, 10, 11, 12), m('affondi', 2, 6, 6, 7), m('plank', 2, 20, 25, 30), m('calcio-indietro', 2, 8, 9, 10),
    m('torsioni', 2, 8, 9, 10), m('sedia-muro', 2, 20, 25, 30), m('dip-sedia', 1, 6, 8, 10), m('polpacci', 1, 12, 14, 16),
  ] },
].map(w => ({ ...w, warmup: warm(WARMUP), cooldown: cool(COOLDOWN) }));

// 8 settimane × 5 giorni: rampe in salita. Il terzo giorno è sempre leggero.
const STAIRS_PLAN = [
  [5, 5, 4, 6, 6],
  [6, 7, 5, 7, 7],
  [7, 8, 5, 8, 8],
  [8, 8, 6, 9, 9],
  [9, 10, 7, 10, 10],
  [10, 11, 8, 11, 11],
  [11, 12, 8, 12, 12],
  [12, 13, 9, 13, 14],
];

const PHRASES = {
  apertura: [
    'Che bello vederti, {nome}!', 'Ciao {nome}, oggi facciamo qualcosa di buono per te.', 'Eccoti! Il passo più difficile è già fatto: hai aperto l’app.',
    'Bentrovata {nome}. Mezz’ora tutta per te.', 'Pronta quando lo sei tu.',
  ],
  bentornata: [
    'Bentornata {nome}! Si riparte da dove eri, senza fretta.', 'Che gioia rivederti. Ogni ripartenza vale.',
    'La vita capita. Tu sei qui, ed è questo che conta.', 'Nessun conto da pagare: oggi si ricomincia con il sorriso.',
  ],
  prima: [
    'Respira, sorridi e partiamo.', 'Un passo alla volta, io ti accompagno.', 'Non serve essere perfetta, basta cominciare.',
    'Oggi lavori per la te di domani.', 'Forza {nome}, questa è la tua mezz’ora!',
  ],
  durante: [
    'Così, bel ritmo!', 'Stai andando benissimo.', 'Movimento pulito, brava.', 'Respira: espira nello sforzo.',
    'Qualità prima della velocità.', 'Ti vedo concentrata, continua così!',
  ],
  fatica: [
    'Lo senti? È il muscolo che lavora.', 'Ancora poco, {nome}, ce la fai!', 'Rallenta se serve, ma resta con me.',
    'Questa è la parte che ti rende più forte.', 'Un’altra, poi un’altra ancora. Brava!', 'Sei più forte di quanto pensavi stamattina.',
  ],
  recupero: [
    'Recupera, te lo sei guadagnato.', 'Respiro lungo. Sciogli le spalle.', 'Un sorso d’acqua se ti va.',
    'Ottimo lavoro, ora aria nei polmoni.', 'Scrolla le gambe e preparati con calma.',
  ],
  scale: [
    'Gradino dopo gradino si arriva in alto.', 'Appoggia tutto il piede e usa il corrimano se serve.', 'La discesa è il tuo recupero: falla con calma.',
    'Ogni rampa conta, {nome}!', 'Devi poter parlare mentre sali: se no, rallenta.',
  ],
  dopo: [
    'Ce l’hai fatta, {nome}! Sono fiera di te.', 'Che grinta! Questa seduta è tua per sempre.', 'Fatto! Goditi la sensazione.',
    'Oggi hai scelto te stessa. Bravissima.', 'Applauso meritato: un altro passo avanti!',
  ],
  riposo: [
    'Oggi riposo: è parte del programma. I muscoli ringraziano.', 'Giorno di recupero. Una passeggiata, se ti va.',
    'Riposare bene aiuta ad allenarsi bene.',
  ],
};

const BADGES = [
  ['primo-passo', 'Primo passo', 'La prima seduta è fatta', '👟', 'sessions', 1],
  ['sedute-5', 'Ci hai preso gusto', '5 sedute completate', '🌱', 'sessions', 5],
  ['sedute-10', 'Abitudine in arrivo', '10 sedute completate', '🌿', 'sessions', 10],
  ['sedute-25', 'Determinata', '25 sedute completate', '🌳', 'sessions', 25],
  ['sedute-50', 'Inarrestabile', '50 sedute completate', '🏆', 'sessions', 50],
  ['serie-3', 'Tre di fila', 'Serie di 3 giorni', '✨', 'streak', 3],
  ['serie-7', 'Settimana d’oro', 'Serie di 7 giorni', '🔥', 'streak', 7],
  ['serie-14', 'Costanza vera', 'Serie di 14 giorni', '💫', 'streak', 14],
  ['serie-30', 'Un mese di te', 'Serie di 30 giorni', '🌟', 'streak', 30],
  ['rampe-50', 'Primo piano panoramico', '50 rampe salite', '🪜', 'flights', 50],
  ['rampe-200', 'Come un grattacielo', '200 rampe salite', '🏙️', 'flights', 200],
  ['rampe-500', 'Sopra le nuvole', '500 rampe salite', '☁️', 'flights', 500],
  ['rampe-1000', 'In cima alla montagna', '1000 rampe salite', '⛰️', 'flights', 1000],
  ['settimana-1', 'Prima settimana di scale', 'Una settimana del programma', '🥉', 'weeks', 1],
  ['settimana-4', 'Metà salita', '4 settimane del programma', '🥈', 'weeks', 4],
  ['settimana-8', 'Programma completato', '8 settimane del programma', '🥇', 'weeks', 8],
].map(([id, name, desc, icon, metric, threshold]) => ({ id, name, desc, icon, metric, threshold }));

export function defaultConfig() {
  return structuredClone({
    exercises: EXERCISES.map(toExercise),
    workouts: WORKOUTS,
    stairsPlan: STAIRS_PLAN,
    phrases: PHRASES,
    badges: BADGES,
    features: { voce: true, suoni: true, musica: true, frasi: true, coriandoli: true, scale: true, misure: true, badge: true },
    // secondi, tranne stairsMinutes
    timing: { prep: 12, rest: 25, autoFit: true, mainMinutes: 13, stairsMinutes: 9, countReps: true },
  });
}
