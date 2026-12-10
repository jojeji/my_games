// Pi mal Daumen: die Spiellogik (DOM-frei, läuft in Node). Kennt keine Geräte, nur Namen.
// Ablauf eines Zugs: hinweis -> geheim -> diskussion (Gemeinsam) | nachjustieren (Jeder gegen jeden) -> aufloesung -> nächster Zug | ende.
// Der Host (host.js) prüft, WER eine Aktion schicken darf; hier wird nur geprüft, ob sie in die Phase passt (sonst Fehler).
import { TUNE, autoRounds } from './tune.js';
import { POLE } from './data/pole.js';
import { rngRoll, rngInt, newSeed } from '../../engine/kit/rng.js';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 19; // 20 Geräte pro Raum, eins davon kann die Anzeige sein
export const DEFAULT_SETTINGS = { form: 'coop', surface: 'linie', rounds: 0, tempo: 'normal', party: false, uns: false, typeHint: true };
export const COLORS = ['#e4572e', '#2e86de', '#17a589', '#f4a300', '#8e44ad', '#d6336c', '#1b998b', '#6c5ce7', '#b9770e', '#2d3436', '#00a8cc', '#c0392b',
  '#16a34a', '#9333ea', '#ea580c', '#0f766e', '#be185d', '#4d7c0f', '#7c2d12'];
export const PHASES = ['hinweis', 'geheim', 'diskussion', 'nachjustieren', 'aufloesung', 'ende'];

const PAIRS = new Map(POLE.map((p) => [p.id, p]));
export const pairById = (id) => PAIRS.get(id) || null;

const fail = (msg) => {
  throw new Error(msg);
};

/* ---------- Geometrie und Wertung ---------- */

export const clampV = (v) => Math.max(0, Math.min(100, Math.round(Number(v))));
/** Gültiger Tipp für die Spielfläche (Linie: Zahl, Feld: [x, y]) oder null. */
export function cleanTip(v, dims) {
  if (dims === 2) {
    if (!Array.isArray(v) || v.length !== 2 || !v.every((x) => Number.isFinite(Number(x)))) return null;
    return [clampV(v[0]), clampV(v[1])];
  }
  if (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) return null;
  return clampV(v);
}
export function distance(a, b) {
  if (Array.isArray(a)) return Math.hypot(a[0] - b[0], a[1] - b[1]);
  return Math.abs(a - b);
}
export function zonePoints(d, dims = 1) {
  for (const [lim, pts] of dims === 2 ? TUNE.zones2 : TUNE.zones1) if (d <= lim + 1e-9) return pts;
  return 0;
}
/** Mitte einer Liste von Tipps (für den Startwert des gemeinsamen Reglers). */
export function meanTip(list, dims) {
  if (!list.length) return dims === 2 ? [50, 50] : 50;
  if (dims === 2) return [clampV(list.reduce((s, v) => s + v[0], 0) / list.length), clampV(list.reduce((s, v) => s + v[1], 0) / list.length)];
  return clampV(list.reduce((s, v) => s + v, 0) / list.length);
}
export const cleanHint = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, TUNE.hintMax);

/* ---------- Pol-Paare ---------- */

/** Welche Paare in diesem Spiel in Frage kommen (Schalter Party / Über uns). */
export function poolFor(settings) {
  return POLE.filter((p) => p.tag === 'alle' || (p.tag === 'party' && settings.party) || (p.tag === 'uns' && settings.uns));
}

/**
 * Pol-Paare für einen Zug: dims = 1 (Linie) oder 2 (Feld). Meidet die im Spiel schon gespielten Paare, die Dimensionen des letzten Zugs
 * und (schwächer) die zuletzt auf diesem Gerät gespielten Paare. Im Feld nur Paare mit `feld` und zwei verschiedenen Dimensionen.
 * Wenn nichts mehr passt, werden die Regeln der Reihe nach gelockert (nie die Feld-Regeln).
 */
export function choosePairs(rng, { settings, dims, used = [], recentDims = [], avoid = [], exclude = [] }) {
  const pool = poolFor(settings).filter((p) => !exclude.includes(p.id) && (dims === 1 || p.feld));
  const usedS = new Set(used);
  const avoidS = new Set(avoid);
  const dimS = new Set(recentDims);
  const tiers = [
    (p) => !usedS.has(p.id) && !dimS.has(p.dim) && !avoidS.has(p.id),
    (p) => !usedS.has(p.id) && !dimS.has(p.dim),
    (p) => !usedS.has(p.id),
    () => true,
  ];
  const pick = (list) => list[Math.floor(rngRoll(rng) * list.length)];
  for (const ok of tiers) {
    const cand = pool.filter(ok);
    if (dims === 1) {
      if (cand.length) return [pick(cand).id];
      continue;
    }
    if (cand.length < 2) continue;
    const a = pick(cand);
    const rest = cand.filter((p) => p.dim !== a.dim);
    if (!rest.length) continue;
    return [a.id, pick(rest).id];
  }
  return dims === 1 ? [pool[0].id] : [pool[0].id, pool.find((p) => p.dim !== pool[0].dim).id];
}

/* ---------- Spiel ---------- */

function freshState({ players, settings, seed, avoid }) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const names = players.slice();
  return {
    v: 1,
    settings: s,
    players: names.map((name, i) => ({ name, color: COLORS[i % COLORS.length] })),
    rng: { seed: seed >>> 0 },
    rounds: s.rounds > 0 ? s.rounds : autoRounds(names.length),
    round: 1,
    roundOrder: names.slice(),
    turn: 0,
    zugNo: 0,
    phase: 'hinweis',
    zug: null,
    timer: null,
    scores: Object.fromEntries(names.map((n) => [n, 0])),
    team: { points: 0, zuege: 0 },
    history: [],
    used: [],
    lastDims: [],
    avoid: (avoid || []).slice(-TUNE.recentPlayedMax),
    over: false,
    endedEarly: false,
  };
}

/**
 * @param {object} o
 *   players [names] (Reihenfolge = Reihenfolge der Hinweisgeber), settings, seed?, avoid? (zuletzt gespielte Paar-IDs),
 *   now() (Host-Zeit in ms), isActive(name) (Gerät verbunden?), onChange()
 */
export function createGame(o) {
  if (!o.players || o.players.length < MIN_PLAYERS) fail(`Mindestens ${MIN_PLAYERS} Spieler.`);
  const S = freshState({ players: o.players, settings: o.settings || {}, seed: o.seed ?? newSeed(), avoid: o.avoid });
  const g = wrap(S, o);
  g._startZug();
  return g;
}
export function restoreGame(json, o) {
  const S = JSON.parse(JSON.stringify(json));
  return wrap(S, o);
}

function wrap(S, o) {
  const now = o.now || (() => Date.now());
  const isActive = o.isActive || (() => true);
  const onChange = o.onChange || (() => {});
  const tempo = () => TUNE.tempo[S.settings.tempo] || 1;

  const names = () => S.players.map((p) => p.name);
  const has = (name) => S.players.some((p) => p.name === name);
  const raters = () => (S.zug ? names().filter((n) => n !== S.zug.giver) : []);
  const activeRaters = () => raters().filter((n) => isActive(n));

  function setTimer(phase) {
    const ms = Math.round(TUNE.secs[phase] * 1000 * tempo());
    S.timer = { endsAt: now() + ms, totalMs: ms, soft: !TUNE.hard[phase] };
  }
  function need(phase) {
    if (S.phase !== phase) fail(`Nicht in der Phase ${phase}.`);
  }
  function needRater(name) {
    if (!has(name) || name === S.zug.giver) fail('Kein Rater in diesem Zug.');
  }

  function dimsFor(zugNo) {
    if (S.settings.surface === 'feld') return 2;
    if (S.settings.surface === 'mix') return zugNo % TUNE.mixEvery === TUNE.mixEvery - 1 ? 2 : 1;
    return 1;
  }
  function newTarget(dims) {
    const t = () => rngInt(S.rng, TUNE.targetMin, TUNE.targetMax);
    return dims === 2 ? [t(), t()] : t();
  }

  /** Nächster Hinweisgeber, nächste Runde oder Spielende. */
  function startZug() {
    for (;;) {
      if (S.turn >= S.roundOrder.length) {
        S.round++;
        S.turn = 0;
        S.roundOrder = names();
        if (S.round > S.rounds) return finish();
      }
      const giver = S.roundOrder[S.turn];
      if (has(giver)) break;
      S.turn++;
    }
    const dims = dimsFor(S.zugNo);
    const pairs = choosePairs(S.rng, { settings: S.settings, dims, used: S.used, recentDims: S.lastDims, avoid: S.avoid });
    S.zugNo++;
    S.zug = {
      id: S.zugNo,
      giver: S.roundOrder[S.turn],
      dims,
      pairs,
      target: newTarget(dims),
      swapped: false,
      hint: '',
      tips: {},
      sprecher: null,
      shared: null,
      sharedMoved: false,
      adjust: {},
      result: null,
    };
    S.used.push(...pairs);
    S.phase = 'hinweis';
    setTimer('hinweis');
  }
  function finish() {
    S.phase = 'ende';
    S.over = true;
    S.zug = null;
    S.timer = null;
  }

  function pickSprecher() {
    const order = names();
    const gi = order.indexOf(S.zug.giver);
    for (let k = 1; k < order.length; k++) {
      const n = order[(gi + k) % order.length];
      if (n !== S.zug.giver && isActive(n)) return n;
    }
    return order.find((n) => n !== S.zug.giver) || null;
  }

  function toCloud() {
    const z = S.zug;
    for (const [n, t] of Object.entries(z.tips)) if (t.v !== null) t.locked = true; // was gesetzt ist, zählt
    const list = Object.values(z.tips).filter((t) => t.v !== null).map((t) => t.v);
    if (S.settings.form === 'ffa') {
      S.phase = 'nachjustieren';
      setTimer('nachjustieren');
    } else {
      S.phase = 'diskussion';
      z.sprecher = pickSprecher();
      z.shared = meanTip(list, z.dims);
      setTimer('diskussion');
    }
  }

  function resolve() {
    const z = S.zug;
    const r = { valid: true, points: {}, bonus: {}, dist: {}, finals: {}, giverPts: 0, teamPts: 0 };
    const secret = (n) => (z.tips[n] && z.tips[n].v !== null ? z.tips[n].v : null);
    for (const n of raters()) if (secret(n) !== null) r.dist[n] = distance(secret(n), z.target);
    if (S.settings.form === 'ffa') {
      const base = [];
      for (const n of raters()) {
        const a = z.adjust[n];
        const fin = a && a.v !== null ? a.v : secret(n);
        if (fin === null) continue;
        r.finals[n] = fin;
        const pts = zonePoints(distance(fin, z.target), z.dims);
        const moved = !!(a && a.changed);
        const steady = !moved && secret(n) !== null && pts >= TUNE.standhaftAt ? 1 : 0;
        r.points[n] = pts + steady;
        if (steady) r.bonus[n] = 1;
        base.push(pts);
      }
      r.giverPts = base.length ? Math.ceil(base.reduce((s, x) => s + x, 0) / base.length) : 0;
      r.points[z.giver] = r.giverPts;
      for (const [n, p] of Object.entries(r.points)) S.scores[n] = (S.scores[n] || 0) + p;
    } else {
      r.teamPts = zonePoints(distance(z.shared, z.target), z.dims);
      r.sharedDist = distance(z.shared, z.target);
      S.team.points += r.teamPts;
      S.team.zuege++;
    }
    z.result = r;
    record(z, r);
    S.phase = 'aufloesung';
    S.timer = null;
  }
  function record(z, r) {
    S.history.push({
      id: z.id,
      round: S.round,
      giver: z.giver,
      dims: z.dims,
      pairs: z.pairs.slice(),
      target: z.target,
      hint: z.hint,
      tips: Object.fromEntries(Object.entries(z.tips).filter(([, t]) => t.v !== null).map(([n, t]) => [n, t.v])),
      shared: z.shared,
      finals: r.finals || {},
      points: r.points || {},
      teamPts: r.teamPts || 0,
      giverPts: r.giverPts || 0,
      valid: r.valid,
      swapped: z.swapped,
    });
    S.lastDims = z.pairs.map((id) => pairById(id).dim);
  }

  const allDone = (map, done) => {
    const act = activeRaters();
    return act.length > 0 && act.every((n) => done(map[n]));
  };

  const g = {
    get state() {
      return S;
    },
    get phase() {
      return S.phase;
    },
    get zug() {
      return S.zug;
    },
    get over() {
      return S.over;
    },
    raters,
    activeRaters,
    _startZug: startZug,

    /** Hinweisgeber: anderes Pol-Paar (einmal pro Zug, nur bevor der Hinweis gesagt ist). Das Ziel bleibt. */
    swapPair() {
      need('hinweis');
      const z = S.zug;
      if (z.swapped) fail('Schon getauscht.');
      const pairs = choosePairs(S.rng, { settings: S.settings, dims: z.dims, used: S.used, recentDims: S.lastDims, avoid: S.avoid, exclude: z.pairs });
      z.pairs = pairs;
      z.swapped = true;
      S.used.push(...pairs);
      onChange();
    },
    /** Hinweisgeber hat den Hinweis laut gesagt (Text optional, für Anzeige und Rückblick). */
    hintDone(text = '') {
      need('hinweis');
      S.zug.hint = cleanHint(text);
      S.phase = 'geheim';
      setTimer('geheim');
      onChange();
    },
    /** Geheimtipp setzen (noch nicht fest). */
    tip(name, v) {
      need('geheim');
      needRater(name);
      const t = cleanTip(v, S.zug.dims);
      if (t === null) fail('Ungültiger Tipp.');
      const cur = S.zug.tips[name];
      if (cur && cur.locked) fail('Schon fest.');
      S.zug.tips[name] = { v: t, locked: false };
      onChange();
    },
    /** Geheimtipp festlegen. Wenn alle verbundenen Rater fest sind, kommt die Punktwolke. */
    lock(name, v) {
      need('geheim');
      needRater(name);
      const t = cleanTip(v, S.zug.dims);
      if (t === null) fail('Ungültiger Tipp.');
      S.zug.tips[name] = { v: t, locked: true };
      if (allDone(S.zug.tips, (x) => x && x.locked)) toCloud();
      onChange();
    },
    /** Gemeinsam: Sprecher bewegt den gemeinsamen Regler. */
    slide(v) {
      need('diskussion');
      const t = cleanTip(v, S.zug.dims);
      if (t === null) fail('Ungültiger Tipp.');
      S.zug.shared = t;
      S.zug.sharedMoved = true;
      onChange();
    },
    /** Gemeinsam: Sprecher legt den gemeinsamen Tipp fest -> Auflösung. */
    commit() {
      need('diskussion');
      resolve();
      onChange();
    },
    /** Jeder gegen jeden: nach der Punktwolke einmal nachjustieren (v) oder beim Geheimtipp bleiben (null). */
    adjust(name, v = null) {
      need('nachjustieren');
      needRater(name);
      const z = S.zug;
      if (z.adjust[name]) fail('Schon entschieden.');
      const secret = z.tips[name] && z.tips[name].v !== null ? z.tips[name].v : null;
      let t = v === null ? null : cleanTip(v, z.dims);
      if (v !== null && t === null) fail('Ungültiger Tipp.');
      if (t !== null && secret !== null && distance(t, secret) < 0.5) t = null; // nicht bewegt = geblieben
      z.adjust[name] = { v: t, changed: t !== null };
      if (allDone(z.adjust, (x) => !!x)) resolve();
      onChange();
    },
    /** Regelverstoß beim Hinweis: keine Punkte, das Ziel wird trotzdem gezeigt. */
    voidZug() {
      if (!['hinweis', 'geheim', 'diskussion', 'nachjustieren'].includes(S.phase)) fail('Kein laufender Zug.');
      const z = S.zug;
      z.result = { valid: false, points: {}, bonus: {}, dist: {}, finals: {}, giverPts: 0, teamPts: 0 };
      record(z, z.result);
      S.phase = 'aufloesung';
      S.timer = null;
      onChange();
    },
    /** Hinweisgeber ist nicht da: Zug auslassen (vor dem Hinweis). */
    skipZug() {
      need('hinweis');
      S.used = S.used.filter((id) => !S.zug.pairs.includes(id));
      S.turn++;
      startZug();
      onChange();
    },
    /** Gastgeber: nicht mehr auf die Letzten warten. */
    forward() {
      if (S.phase === 'geheim') toCloud();
      else if (S.phase === 'nachjustieren') resolve();
      else fail('Hier gibt es nichts zu überspringen.');
      onChange();
    },
    /** Nach der Auflösung: nächster Zug (oder Spielende). */
    next() {
      need('aufloesung');
      S.turn++;
      startZug();
      onChange();
    },
    /** Gastgeber beendet das Spiel vorzeitig. */
    end() {
      if (S.over) return;
      S.endedEarly = true;
      finish();
      onChange();
    },
    /** Neuer Spieler mitten im Spiel: ist ab der nächsten Runde Hinweisgeber, rät sofort mit. */
    addPlayer(name) {
      if (has(name)) return;
      S.players.push({ name, color: COLORS[S.players.length % COLORS.length] });
      S.scores[name] = S.scores[name] || 0;
      onChange();
    },
    /** Zeitgesteuerte Übergänge (harte Uhren) und Sprecher-Wechsel, wenn dessen Handy weg ist. Vom Host alle ~100 ms. */
    tick() {
      if (S.over || !S.timer) return;
      const z = S.zug;
      if (S.phase === 'diskussion' && z.sprecher && !isActive(z.sprecher)) {
        const n = pickSprecher();
        if (n && n !== z.sprecher) {
          z.sprecher = n;
          onChange();
        }
      }
      if (S.timer.soft || now() < S.timer.endsAt) return;
      if (S.phase === 'geheim') toCloud();
      else if (S.phase === 'nachjustieren') resolve();
      else return;
      onChange();
    },
    /** Nach einem Wechsel der Verbindungen: vielleicht warten wir auf niemanden mehr. */
    recheck() {
      if (S.phase === 'geheim' && allDone(S.zug.tips, (x) => x && x.locked)) {
        toCloud();
        onChange();
      } else if (S.phase === 'nachjustieren' && allDone(S.zug.adjust, (x) => !!x)) {
        resolve();
        onChange();
      }
    },
    toJSON() {
      return JSON.parse(JSON.stringify(S));
    },
  };
  return g;
}

/* ---------- Auswertung am Ende ---------- */

const norm = (d, dims) => (dims === 2 ? d / 1.45 : d); // Feld-Abstände sind bei gleicher Treffsicherheit größer

/**
 * Auszeichnungen (Spaß, keine Punkte): Gedankenleser (Geheimtipps am nächsten am Ziel), Bester Hinweisgeber (höchster Schnitt in den
 * eigenen Zügen), Einzelgänger (Geheimtipps am weitesten von den anderen). Nur gültige Züge, je Person mindestens zwei Werte.
 */
export function awards(S) {
  const valid = S.history.filter((h) => h.valid);
  const acc = {};
  const add = (k, n, v) => {
    acc[k] = acc[k] || {};
    (acc[k][n] = acc[k][n] || []).push(v);
  };
  for (const h of valid) {
    const tips = Object.entries(h.tips);
    for (const [n, v] of tips) {
      add('reader', n, norm(distance(v, h.target), h.dims));
      const others = tips.filter(([m]) => m !== n).map(([, w]) => w);
      if (others.length >= 2) add('loner', n, norm(distance(v, meanTip(others, h.dims)), h.dims));
    }
    add('giver', h.giver, S.settings.form === 'ffa' ? h.giverPts : h.teamPts);
  }
  const best = (k, dir, min = 2) => {
    const rows = Object.entries(acc[k] || {}).filter(([, l]) => l.length >= min).map(([n, l]) => [n, l.reduce((s, x) => s + x, 0) / l.length]);
    if (!rows.length) return null;
    rows.sort((a, b) => (dir > 0 ? b[1] - a[1] : a[1] - b[1]));
    if (rows.length > 1 && Math.abs(rows[0][1] - rows[1][1]) < 1e-9) return { names: rows.filter((r) => Math.abs(r[1] - rows[0][1]) < 1e-9).map((r) => r[0]), value: rows[0][1] };
    return { names: [rows[0][0]], value: rows[0][1] };
  };
  return {
    gedankenleser: best('reader', -1),
    hinweisgeber: best('giver', 1, 1),
    einzelgaenger: best('loner', 1),
  };
}

/** Rangliste Jeder gegen jeden: [{name, points, rank}] (gleiche Punkte = gleicher Rang). */
export function ranking(S) {
  const rows = S.players.map((p) => ({ name: p.name, color: p.color, points: S.scores[p.name] || 0 }));
  rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'de'));
  rows.forEach((r, i) => (r.rank = i > 0 && rows[i - 1].points === r.points ? rows[i - 1].rank : i + 1));
  return rows;
}

/** Gemeinsam: Schnitt pro gültigem Zug (für den Rekord, unabhängig von der Spielerzahl). */
export const teamAverage = (S) => (S.team.zuege ? S.team.points / S.team.zuege : 0);
