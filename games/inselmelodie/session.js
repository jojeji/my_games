// Ablauf einer Aufgabe im Wartemodus und Fortschritt (DOM-frei).
import { rngNext } from '../../engine/kit/rng.js';
import { ISLANDS, findTask, BUCHT } from './world.js';
import { dayKey } from './stats.js';
import { tonesOf } from './music.js';

/**
 * Sterne nach Fehlgriffen. Gezählt werden NOTEN mit mindestens einem Fehlgriff (wer dreimal dieselbe falsche Taste drückt,
 * verliert nicht dreimal). Stück: 0 -> 3, bis 25 % (mind. 1) -> 2, sonst 1. Notenspiel (lenient): bis 1 -> 3, bis 30 % -> 2.
 */
export function starsFor(misses, n, lenient = false) {
  if (lenient) return misses <= 1 ? 3 : misses <= Math.max(3, Math.round(n * 0.3)) ? 2 : 1;
  if (misses === 0) return 3;
  if (misses <= Math.max(1, Math.round(n * 0.25))) return 2;
  return 1;
}

/**
 * Wartemodus: die Noten warten, bis der richtige Ton kommt. Ein falscher Ton ist ein Fehlgriff (zählt nur für die Sterne).
 * Mit `bass` an der Note (beide Hände gleichzeitig) müssen beide Töne kommen, in beliebiger Reihenfolge.
 * @param {{midi:number, beats:number, bass?:{midi:number}}[]} notes
 */
export function createRun(notes, { lenient = false } = {}) {
  // Pausen werden übersprungen (im Wartemodus gibt es keine Zeit); index zeigt immer auf einen Ton
  const skip = (i) => { while (i < notes.length && notes[i].rest) i++; return i; };
  const st = { i: skip(0), presses: 0, missAt: new Set(), got: new Set() };
  const total = notes.filter((n) => !n.rest).length;
  return {
    notes,
    get index() { return st.i; },
    /** Noten mit mindestens einem Fehlgriff */
    get misses() { return st.missAt.size; },
    /** alle falschen Tastendrücke */
    get wrongPresses() { return st.presses; },
    get done() { return st.i >= notes.length; },
    /** der (nächste) fehlende Ton: erst die Melodie, dann der Bass */
    get want() { return this.wants.at(-1) ?? null; },
    /** alle Töne, die bei der aktuellen Note noch fehlen */
    get wants() { return st.i < notes.length ? tonesOf(notes[st.i]).filter((m) => !st.got.has(m)) : []; },
    missedAt: (i) => st.missAt.has(i),
    /** Fehlversuch ohne bestimmte falsche Taste (z. B. wiederholt nur eine Hand gehört) */
    fail() { if (st.i < notes.length) { st.presses++; st.missAt.add(st.i); } },
    /** @returns {{result:'hit'|'part'|'miss'|'done', index:number, want:number|null}} part = eine Hand stimmt, die andere fehlt noch */
    input(midi) {
      if (st.i >= notes.length) return { result: 'done', index: st.i, want: null };
      const want = this.want;
      const tones = tonesOf(notes[st.i]);
      if (tones.includes(midi)) {
        const index = st.i;
        st.got.add(midi);
        if (st.got.size < tones.length) return { result: 'part', index, want: this.want };
        st.got.clear();
        st.i = skip(st.i + 1);
        return { result: 'hit', index, want };
      }
      st.presses++;
      st.missAt.add(st.i);
      return { result: 'miss', index: st.i, want };
    },
    stars: () => starsFor(st.missAt.size, total, lenient),
  };
}

/**
 * Noten für das Notenspiel: jede Note des Vorrats kommt mindestens einmal vor, die übrigen Plätze nach `weight(midi)`
 * (unsichere Noten öfter, siehe stats.js), nie zweimal dieselbe hintereinander, fester Seed.
 */
export function noteGameNotes(pool, count, seed, weight = () => 1) {
  let s = seed >>> 0;
  const rnd = () => {
    const [v, n] = rngNext(s);
    s = n;
    return v;
  };
  // wie oft kommt jede Note vor: jede einmal, der Rest nach Gewicht (höchstens die Hälfte der Plätze je Note)
  const cnt = new Map(pool.map((m) => [m, 1]));
  const cap = Math.ceil(count / 2);
  let total = pool.length;
  while (total < count) {
    const free = pool.filter((m) => cnt.get(m) < cap);
    const ws = free.map(weight);
    let r = rnd() * ws.reduce((x, y) => x + y, 0);
    let k = 0;
    while (r > ws[k] && k < ws.length - 1) r -= ws[k++];
    cnt.set(free[k], cnt.get(free[k]) + 1);
    total++;
  }
  // Reihenfolge Note für Note: nie dieselbe wie zuvor; wird eine Note knapp (mehr als die halben Restplätze), muss sie jetzt
  const bag = [];
  let prev = null;
  for (let left = count; left > 0; left--) {
    const cand = [...cnt].filter(([m, c]) => c > 0 && m !== prev);
    const urgent = cand.find(([, c]) => c > (left - 1) / 2);
    let pick;
    if (urgent) pick = urgent[0];
    else {
      let r = rnd() * cand.reduce((x, [, c]) => x + c, 0);
      let k = 0;
      while (r > cand[k][1] && k < cand.length - 1) r -= cand[k++][1];
      pick = cand[k][0];
    }
    bag.push(pick);
    cnt.set(pick, cnt.get(pick) - 1);
    prev = pick;
  }
  return bag.slice(0, count).map((midi) => ({ midi, beats: 1, bar: false }));
}

/**
 * Echo (Nachspielen nach Gehör): `rounds` kurze Motive aus `pool`. Jedes Motiv beginnt mit einem Ton aus dem Vorrat,
 * danach meist Schritte (Nachbartöne im Vorrat), manchmal ein Sprung; nie zweimal derselbe Ton hintereinander.
 */
export function echoMotifs(pool, len, rounds, seed) {
  let s = seed >>> 0;
  const rnd = () => { const [v, n] = rngNext(s); s = n; return v; };
  const ps = [...pool].sort((a, b) => a - b);
  const out = [];
  for (let r = 0; r < rounds; r++) {
    let i = Math.floor(rnd() * ps.length);
    const m = [ps[i]];
    while (m.length < len) {
      const step = rnd() < 0.7 ? (rnd() < 0.5 ? -1 : 1) : (rnd() < 0.5 ? -2 : 2);
      let j = i + step;
      if (j < 0 || j >= ps.length) j = i - step;
      if (j < 0 || j >= ps.length || j === i) continue;
      i = j;
      m.push(ps[i]);
    }
    out.push(m.map((midi) => ({ midi, beats: 1, bar: false })));
  }
  return out;
}

// ---- Fortschritt ----------------------------------------------------------

export const COLLECT = { i0: 'muschel', i1: 'seestern', i2: 'schneckenhaus', i3: 'truhe', i4: 'kristall', i5: 'kompass', i6: 'feder', i7: 'honig', i8: 'perle', i9: 'fernrohr', i10: 'glocke', i11: 'krone', i12: 'sanduhr', i13: 'trommel', i14: 'spieluhr', i15: 'trompete', i16: 'harfe' };

export function defaultProgress() {
  return {
    birdName: '',
    tasks: {}, // id -> {stars, plays}
    collect: [],
    settings: {
      input: 'touch', // 'touch' | 'mic'
      sound: true,
      allOpen: false, // Vorschau-Schalter: alle Inseln offen
      haptics: true, // Vibration bei Treffern (Android)
      tolerance: 'normal', // Mikrofon-Erkennung: 'normal' | 'gross' (verstimmtes Klavier, tracker.js TOLERANCE)
      help: { colors: true, names: true, fingers: true, keys: true },
    },
    calib: { offset: 0, done: false },
    boat: 'i0', // hier liegt das Boot
    finale: 0, // Anzahl Inseln bei der letzten Abschlussfeier (neue Inseln = neue Feier am Ende)
    collectShow: null, // Sammelstück, dessen Feier noch nicht gezeigt wurde (überlebt Neu laden)
    stats: { notes: {}, days: {} }, // Übungsstatistik (stats.js)
    daily: { day: '', quests: [], days: [] }, // Tagesaufgaben (daily.js)
    sight: { day: '', stars: [], more: 0, total: 0, isl: null }, // Vom Blatt spielen (sightread.js)
    myLieder: [], // eigene Lieder: {id, title, code, stars, tempo} – NUR auf diesem Gerät (songcode.js)
    revealed: ['i0'], // Inseln, deren Freischaltung schon gezeigt wurde
  };
}

export const taskDone = (p, id) => !!p.tasks[id];
export const islandDone = (p, isl) => isl.tasks.length > 0 && isl.tasks.every((t) => taskDone(p, t.id));

/** Ab hier zählt für das Weiterkommen: jedes Stück/Spiel/Echo der Insel mit mindestens so vielen Sternen. */
export const MASTER_STARS = 2;
const scored = (t) => t.kind === 'song' || t.kind === 'game' || t.kind === 'echo';
/** Aufgaben der Insel, die noch unter der Meisterschafts-Schwelle liegen (gespielt oder nicht). */
export const unmastered = (p, isl) => isl.tasks.filter((t) => scored(t) && ((p.tasks[t.id]?.stars || 0) < MASTER_STARS || needsTempo(p, isl, t)));
/** Rhythmusmeer (`island.tempoGate`): ein Stück zählt erst, wenn es auch „Im Takt langsam“ mindestens MASTER_STARS hat. */
export const needsTempo = (p, isl, t) => !!isl.tempoGate && t.kind === 'song' && !t.noTempo && (p.tasks[t.id]?.tempoBy?.langsam || 0) < MASTER_STARS;
export const islandMastered = (p, isl) => islandDone(p, isl) && unmastered(p, isl).length === 0;

export function islandOpen(p, idx) {
  const isl = ISLANDS[idx];
  if (!isl || isl.soon) return false;
  if (idx === 0 || p.settings.allOpen) return true;
  if (p.revealed?.includes(isl.id)) return true; // schon einmal geöffnet: bleibt offen (alte Spielstände, keine Sperre im Nachhinein)
  return islandMastered(p, ISLANDS[idx - 1]);
}

/** Nächste sinnvolle Aufgabe ("Weiter üben"): die erste offene, noch nicht geschaffte, in Reihenfolge. */
export function nextTask(p) {
  for (let i = 0; i < ISLANDS.length; i++) {
    if (!islandOpen(p, i) && !(i === 0)) continue;
    for (const t of ISLANDS[i].tasks) if (!taskDone(p, t.id)) return { island: ISLANDS[i], task: t };
  }
  // alles Offene gespielt: die Insel, die den Weg versperrt, braucht noch Sterne (Meisterschaft)
  const gate = masteryGate(p);
  if (gate) return { island: gate.island, task: gate.missing[0], mastery: true };
  return null;
}

/** Insel, deren Meisterschaft die nächste Insel noch versperrt: {island, missing[]} oder null. */
export function masteryGate(p) {
  for (let i = 0; i < ISLANDS.length - 1; i++) {
    const nx = ISLANDS[i + 1];
    if (nx.soon || islandOpen(p, i + 1) || !islandOpen(p, i) || !islandDone(p, ISLANDS[i])) continue;
    const missing = unmastered(p, ISLANDS[i]).sort((a, b) => (p.tasks[a.id]?.stars || 0) - (p.tasks[b.id]?.stars || 0));
    if (missing.length) return { island: ISLANDS[i], missing };
  }
  return null;
}

/**
 * Stücke zum Festigen (heute noch nicht gut gespielt): gut gespielte, aber noch keine FEST_DAYS Tage, und gefestigte,
 * deren letzter guter Tag länger als 14 Tage her ist („auffrischen“). Älteste zuerst.
 */
export function reviewList(p, now = new Date(), extra = BUCHT) {
  const today = dayKey(now);
  const old = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 14));
  const out = [];
  for (const t of [...ISLANDS.flatMap((i) => i.tasks), ...extra]) {
    if (t.kind !== 'song') continue;
    const r = p.tasks[t.id];
    if (!r || r.stars < MASTER_STARS) continue;
    const days = r.days || [];
    const last = days[days.length - 1] || '';
    if (last === today) continue;
    if (days.length < FEST_DAYS || last < old) out.push({ task: t, last, refresh: days.length >= FEST_DAYS });
  }
  return out.sort((a, b) => (a.last < b.last ? -1 : a.last > b.last ? 1 : 0));
}

/** Stufen eines Stücks: Noten (Wartemodus), im Takt langsam, im Takt mittel – je ab MASTER_STARS geschafft. */
export function songStages(rec, task) {
  const by = rec?.tempoBy || {};
  const st = [
    { id: 'noten', name: 'Noten', done: (rec?.stars || 0) >= MASTER_STARS },
    { id: 'fest', name: 'Gefestigt', done: (rec?.days?.length || 0) >= FEST_DAYS },
  ];
  if (!task.noTempo) {
    st.push({ id: 'langsam', name: 'Im Takt langsam', done: (by.langsam || 0) >= MASTER_STARS });
    st.push({ id: 'mittel', name: 'Im Takt mittel', done: (by.mittel || 0) >= MASTER_STARS });
  }
  return st;
}

/** Ergebnis eintragen. Liefert, was neu ist: {first, better, islandDone, collect}. */
export const FEST_DAYS = 3; // ein Stück sitzt, wenn es an so vielen verschiedenen Tagen gut lief

export function record(p, taskId, stars, now = new Date()) {
  const prev = p.tasks[taskId];
  const first = !prev;
  const better = !!prev && stars > prev.stars;
  // vorhandene Felder (Takt-Abzeichen, Tage) bleiben erhalten
  const rec = { ...(prev || {}), stars: Math.max(stars, prev ? prev.stars : 0), plays: (prev ? prev.plays : 0) + 1 };
  // Festigen: Tage, an denen es gut lief (mind. MASTER_STARS)
  const today = dayKey(now);
  const days = rec.days || [];
  const newDay = stars >= MASTER_STARS && !days.includes(today);
  if (newDay) rec.days = [...days, today].slice(-12);
  p.tasks[taskId] = rec;
  const fest = newDay ? { day: Math.min(rec.days.length, FEST_DAYS), done: rec.days.length === FEST_DAYS, again: days.length > 0 } : null;
  const { island } = findTask(taskId);
  let collect = null;
  const done = islandDone(p, island);
  if (done && COLLECT[island.id] && !p.collect.includes(COLLECT[island.id])) {
    collect = COLLECT[island.id];
    p.collect.push(collect);
    p.collectShow = collect;
  }
  const idx = ISLANDS.indexOf(island);
  const nx = ISLANDS[idx + 1];
  // Freischaltung: wenn die Insel gemeistert ist (das kann auch erst bei einer Wiederholung passieren)
  const unlocked = !!nx && !nx.soon && islandOpen(p, idx + 1) && !p.revealed.includes(nx.id);
  return { first, better, islandDone: done && !!collect, collect, next: unlocked ? nx.id : null, mastered: islandMastered(p, island), unlocked, fest };
}

/** Insel offen UND ihre Freischaltung schon gezeigt (oder Vorschau-Schalter). */
export const islandShown = (p, idx) => islandOpen(p, idx) && (p.settings.allOpen || p.revealed.includes(ISLANDS[idx].id));

/** Die nächste Insel, die geöffnet, aber noch nicht feierlich freigeschaltet wurde (Bootsfahrt auf der Karte). */
export function pendingReveal(p) {
  if (p.settings.allOpen) return null;
  for (let i = 1; i < ISLANDS.length; i++) if (islandOpen(p, i) && !p.revealed.includes(ISLANDS[i].id)) return ISLANDS[i];
  return null;
}

/** Aufgabe mit den wenigsten Sternen (zum Nachspielen, wenn alles geschafft ist). */
export function weakestTask(p) {
  let best = null;
  for (const isl of ISLANDS) for (const t of isl.tasks) {
    if (t.kind !== 'song' && t.kind !== 'game' && t.kind !== 'echo') continue;
    const s = p.tasks[t.id]?.stars ?? 0;
    if (s < 3 && (!best || s < best.s)) best = { island: isl, task: t, s };
  }
  return best;
}
export const allDone = (p) => ISLANDS.every((isl) => isl.soon || islandDone(p, isl));

export const starsTotal = (p) => Object.values(p.tasks).reduce((s, t) => s + (t.stars || 0), 0);
