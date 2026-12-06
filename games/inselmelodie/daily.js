// Tagesaufgaben (DOM-frei): jeden Tag drei kleine Aufgaben, passend zum Lernstand, plus die Tagesübung.
// Keine bestrafende Serie (Rahmen): gezählt werden Tage mit Tagesschatz, verpasste Tage nehmen nichts weg.
import { rngNext } from '../../engine/kit/rng.js';
import { ISLANDS, ANIMALS } from './world.js';
import { parseNote } from './music.js';
import { nextTask, taskDone, reviewList } from './session.js';
import { dayKey, sureness, weakest } from './stats.js';

export const defaultDaily = () => ({ day: '', quests: [], days: [] });

/** Gelernte Noten (Lernaufgabe geschafft), aufsteigend. */
export const learnedNotes = (p) => Object.keys(ANIMALS).filter((k) => taskDone(p, 'learn-' + k)).map(parseNote).sort((a, b) => a - b);
/** gespieltes Stück/Notenspiel mit weniger als 3 Sternen, die wenigsten zuerst */
function improvable(p) {
  let best = null;
  for (const isl of ISLANDS) for (const t of isl.tasks) {
    const r = p.tasks[t.id];
    if ((t.kind === 'song' || t.kind === 'game') && r && r.stars < 3 && (!best || r.stars < best.s)) best = { task: t, s: r.stars };
  }
  return best;
}
const songsDone = (p) => ISLANDS.flatMap((i) => i.tasks).filter((t) => t.kind === 'song' && taskDone(p, t.id));

/**
 * Aufgaben-Arten. `ok(p)` = passt zum Lernstand, `make(p, rnd)` = Aufgabe mit Ziel. Texte für ein Kind, kurz.
 * have/need zählen; done, sobald have >= need.
 */
const KINDS = {
  new: { ok: (p) => !!nextTask(p), make: () => ({ need: 1, label: 'Mach den nächsten Schritt auf deiner Insel' }) },
  songs: {
    ok: (p) => songsDone(p).length >= 1,
    make: (p) => { const n = songsDone(p).length >= 6 ? 3 : 2; return { need: n, label: `Spiel ${n} Stücke` }; },
  },
  better: {
    ok: (p) => !!improvable(p),
    make: (p) => { const w = improvable(p); return { need: 1, task: w.task.id, label: `Hol mehr Sterne bei „${w.task.title}“` }; },
  },
  note: {
    ok: (p) => learnedNotes(p).length >= 2,
    make: (p, rnd) => {
      const ln = learnedNotes(p);
      const tried = ln.filter((m) => (p.stats?.notes?.[m]?.n || 0) >= 3);
      // die unsicherste schon geübte Note, sonst eine der zuletzt gelernten
      const m = tried.length && sureness(p, weakest(p, tried, 1)[0]) < 0.9 ? weakest(p, tried, 1)[0] : ln[Math.floor(rnd() * Math.min(3, ln.length)) + Math.max(0, ln.length - 3)];
      return { need: 8, note: m, label: '' }; // Text baut die Oberfläche (Notenname + Lage)
    },
  },
  daily: { ok: (p) => learnedNotes(p).length >= 3, make: () => ({ need: 1, label: 'Spiel die Tagesübung' }) },
  game: {
    ok: (p) => ISLANDS.some((i) => i.tasks.some((t) => t.kind === 'game' && taskDone(p, t.id))),
    make: () => ({ need: 1, label: 'Schaff ein Notenspiel mit mindestens 2 Sternen' }),
  },
  tempo: {
    ok: (p) => songsDone(p).some((t) => !t.noTempo) && Object.keys(p.tasks).length >= 8,
    make: () => ({ need: 1, label: 'Spiel ein Stück im Takt' }),
  },
  time: {
    ok: () => true,
    make: (p) => { const min = Object.keys(p.tasks).length < 4 ? 3 : Object.keys(p.tasks).length < 15 ? 5 : 8; return { need: min * 60, label: `Übe ${min} Minuten` }; },
  },
  mine: { ok: (p) => (p.myLieder || []).length > 0, make: () => ({ need: 1, label: 'Spiel eins von deinen eigenen Liedern' }) },
  bucht: {
    ok: (p) => ISLANDS.some((i) => i.bucht.length && i.tasks.every((t) => taskDone(p, t.id)) && i.bucht.some((t) => !taskDone(p, t.id))),
    make: () => ({ need: 1, label: 'Lern ein neues Lied aus einer Bucht' }),
  },
  review: { ok: (p) => reviewList(p).length >= 2, make: () => ({ need: 2, label: 'Festige 2 Stücke, die du schon kannst' }) },
  sight: { ok: (p) => learnedNotes(p).length >= 5, make: () => ({ need: 2, label: 'Spiel 2 neue Stücke vom Blatt' }) },
};

function hash(s) {
  let x = 2166136261;
  for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0;
  return x;
}

/** Aufgaben des Tages (neu würfeln, wenn ein neuer Tag ist). Liefert p.daily.quests. */
export function dailyQuests(p, now = new Date()) {
  p.daily ||= defaultDaily();
  const key = dayKey(now);
  if (p.daily.day === key && p.daily.quests.length) return p.daily.quests;
  let s = hash(key);
  const rnd = () => { const [v, n] = rngNext(s); s = n; return v; };
  const ok = Object.keys(KINDS).filter((k) => KINDS[k].ok(p));
  // die erste Aufgabe treibt den Lernweg voran (wie „nächste Lektion“), sonst Sterne verbessern
  const first = ok.includes('new') ? 'new' : ok.includes('better') ? 'better' : null;
  const rest = ok.filter((k) => k !== first && k !== 'new');
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  // „time“ nur, wenn sonst zu wenig da ist (ist immer möglich, aber langweilig)
  rest.sort((a, b) => (a === 'time') - (b === 'time'));
  const kinds = [first, ...rest].filter(Boolean).slice(0, 3);
  p.daily.day = key;
  p.daily.quests = kinds.map((k) => ({ kind: k, have: 0, done: false, ...KINDS[k].make(p, rnd) }));
  return p.daily.quests;
}

/**
 * Ereignis aus dem Spiel. ev:
 *  {t:'task', kind:'song'|'game'|'learn'|'tour', id, stars, first, better, mine, daily}
 *  {t:'hit', midi}  {t:'time', secs}  {t:'tempo', stars}
 * @returns {{done: object[], chest: boolean}} neu geschaffte Aufgaben; chest = alle drei heute geschafft (einmal)
 */
export function dailyEvent(p, ev, now = new Date()) {
  const qs = dailyQuests(p, now);
  const before = qs.every((q) => q.done);
  const done = [];
  for (const q of qs) {
    if (q.done) continue;
    let add = 0;
    if (q.kind === 'new' && ev.t === 'task' && ev.first) add = 1;
    else if (q.kind === 'songs' && ev.t === 'task' && ev.kind === 'song') add = 1;
    else if (q.kind === 'better' && ev.t === 'task' && ev.id === q.task && (ev.better || ev.stars === 3)) add = 1;
    else if (q.kind === 'note' && ev.t === 'hit' && ev.midi === q.note) add = 1;
    else if (q.kind === 'daily' && ev.t === 'task' && ev.daily) add = 1;
    else if (q.kind === 'game' && ev.t === 'task' && ev.kind === 'game' && ev.stars >= 2) add = 1;
    else if (q.kind === 'tempo' && ev.t === 'tempo' && ev.stars >= 1) add = 1;
    else if (q.kind === 'time' && ev.t === 'time') add = ev.secs;
    else if (q.kind === 'mine' && ev.t === 'task' && ev.mine) add = 1;
    else if (q.kind === 'sight' && ev.t === 'task' && ev.sight) add = 1;
    else if (q.kind === 'bucht' && ev.t === 'task' && ev.bucht && ev.first) add = 1;
    else if (q.kind === 'review' && ev.t === 'task' && ev.fest?.again) add = 1;
    if (!add) continue;
    q.have = Math.min(q.need, q.have + add);
    if (q.have >= q.need) { q.done = true; done.push(q); }
  }
  const chest = !before && qs.length > 0 && qs.every((q) => q.done);
  if (chest && !p.daily.days.includes(p.daily.day)) {
    p.daily.days.push(p.daily.day);
    if (p.daily.days.length > 400) p.daily.days.splice(0, p.daily.days.length - 400);
  }
  return { done, chest };
}

/** Tage mit Tagesschatz in den letzten n Tagen (für die Wochenleiste), ältester zuerst. */
export function dailyWeek(p, n = 7, now = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const k = dayKey(d);
    out.push({ key: k, label: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()], chest: (p.daily?.days || []).includes(k), today: i === 0 });
  }
  return out;
}

/**
 * Noten der Tagesübung: gelernte Noten im Tastenbereich der Insel, auf der das Boot liegt (sonst der letzten mit
 * genug gelernten Noten), höchstens 8, unsichere zuerst. Liefert {pool, range} oder null.
 */
export function dailyPool(p) {
  const ln = learnedNotes(p);
  const order = [ISLANDS.findIndex((i) => i.id === p.boat), ...ISLANDS.map((_, i) => ISLANDS.length - 1 - i)];
  for (const idx of order) {
    const isl = ISLANDS[idx];
    if (!isl) continue;
    const pool = ln.filter((m) => m >= isl.range[0] && m <= isl.range[1]);
    if (pool.length >= 3) return { pool: pool.length > 8 ? weakest(p, pool, 8).sort((a, b) => a - b) : pool, range: isl.range, pos: isl.pos };
  }
  return null;
}
