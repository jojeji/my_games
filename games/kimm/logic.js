// Hinter der Kimm: Regeln, DOM-frei und deterministisch (Seed im Spielstand). Ein Schritt = ein Jahr.
// Grundsatz: Du bist jede Kopie. Bauen und Entscheiden wirkt überall sofort. Zeit brauchen Bau, Flüge und neue Techniken
// (eine Idee breitet sich mit Lichtgeschwindigkeit aus, siehe `has`). Erz gehört allen, Nahrung und Gas sind Mengen je Jahr und
// werden von `supply` von selbst verteilt.
import { rngRoll, rngInt, rngPick, rngShuffle, toSeed } from '../../engine/kit/rng.js';
import { TUNE as T } from './tune.js';
import { TRAIT_IDS, ASKS, TECH, SKY, LETTERS, COPY_NAMES, STAR_NAMES } from './data.js';

export const SAVE_VERSION = 1;
export const HOME = 0;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const isLife = (k) => k === 'mild' || k === 'rau';
const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);

/* ---------------- Karte ---------------- */

// Bauplan statt Würfelglück: Nur Lage, Namen und Besonderheiten sind zufällig. Reihenfolge = Sprünge vom Hafen, dann Entfernung.
const TEMPLATE = [
  { b: ['mild', 'mild', 'fels'], ask: ['matten'] },
  { b: ['fels', 'eis', 'guertel'], ask: ['wrack', 'ader'] },
  { b: ['gas', 'fels', 'guertel'], ask: ['flare'] },
  { b: ['rau', 'rau', 'guertel'], ask: ['hoehle'] },
  { b: ['rau', 'rau', 'fels', 'eis'], ask: ['garten', 'allein'], klopf: true },
  { b: ['mild', 'mild', 'gas'], ask: ['turm', 'kometen'] },
  { b: ['rau', 'rau', 'fels', 'gas'], ask: ['allein', 'garten'], klopf: true },
  { b: ['fels', 'fels', 'eis', 'guertel'], ask: ['ader', 'wrack'], klopf: true },
  { b: ['rau', 'rau', 'guertel'], ask: ['kometen', 'turm'] },
];

function hopsFrom(stars, start, ok, near) {
  const d = { [start]: 0 }, todo = [start];
  while (todo.length) {
    const a = todo.shift();
    for (const b of stars) if (d[b.id] == null && ok(b.id) && near(stars[a], b)) { d[b.id] = d[a] + 1; todo.push(b.id); }
  }
  return d;
}

function tryMap(rng) {
  const pos = [{ id: 0, name: 'Hafen', x: 0, y: 0, b: ['fels', 'guertel', 'eis'] }];
  for (let i = 0; pos.length <= T.stars && i < 600; i++) {
    const p = { x: (rngRoll(rng) - 0.5) * T.width, y: 1 + rngRoll(rng) * (T.depth - 1) };
    if (pos.every((s) => dist(s, p) >= T.minGap)) pos.push({ id: pos.length, ...p });
  }
  if (pos.length <= T.stars) return null;
  const hops = hopsFrom(pos, 0, () => true, (a, b) => dist(a, b) <= T.range);
  if (Object.keys(hops).length <= T.stars) return null;
  const order = pos.slice(1).sort((a, b) => hops[a.id] - hops[b.id] || dist(a, pos[0]) - dist(b, pos[0]));
  if (dist(order[1], pos[0]) > T.near || Math.max(...Object.values(hops)) > 4) return null;
  // Gas muss vor der ersten rauen Welt erreichbar sein: C hängt am Hafen, an A oder an B.
  if (![pos[0], order[0], order[1]].some((s) => dist(s, order[2]) <= T.range)) return null;
  const names = rngShuffle(rng, STAR_NAMES), taken = new Set();
  order.forEach((s, i) => {
    const t = TEMPLATE[i], ask = t.ask.find((a) => !taken.has(a)) || t.ask[0];
    taken.add(ask);
    Object.assign(s, { name: names.pop(), b: t.b.slice(), life: t.b.find(isLife) || null, ask, klopf: !!t.klopf });
  });
  const a = order[0];
  return { stars: pos, first: a.id };
}

/** sky = Besonderheit der Karte ('klar' für die erste Partie, sonst ausgelost), level = Schwierigkeit 0..3. */
export function createGame(seed, { calm = false, sky = null, level = 0 } = {}) {
  const rng = { seed: toSeed(seed) };
  let m = null;
  while (!m) m = tryMap(rng);
  const g = {
    v: SAVE_VERSION, seed: toSeed(seed), calm, rng, year: 0, stars: m.stars, first: m.first, sys: {}, ore: T.ore0, ideas: 0, techs: {}, pick: null,
    flights: [], trips: [], ships: [], sent: 0, names: rngShuffle(rng, COPY_NAMES), letters: rngShuffle(rng, LETTERS.map((_, i) => i)), cand: [], wants: [], level,
    seen: {}, log: [], asks: [], nextId: 1, housed: 0, far: null, done: null, intro: false,
  };
  g.sky = sky || rngPick(rng, Object.keys(SKY).filter((k) => k !== 'klar'));
  if (g.sky === 'karg') g.ore += T.sky.karg.ore;
  g.sys[HOME] = newSys(g, 0, { name: 'Du', trait: null, by: null });
  g.sys[HOME].slots[0] = { b: 'mine', lv: 1 };
  const early = (s, i) => (i ? Math.round(s.at * (1 - level * T.levelAt)) - (g.sky === 'zug' ? T.sky.zug.early : 0) : s.at);
  T.ships.forEach((s, i) => g.ships.push({ id: i, n: s.n, all: s.n, at: early(s, i), wish: s.wish || null, state: 'far', until: null }));
  g.cand = rngShuffle(rng, TRAIT_IDS).slice(0, 2);
  if (g.sky === 'koepfe') { g.pick = rngShuffle(rng, Object.keys(TECH)).slice(0, 3); }
  look(g);
  return g;
}

const newSys = (g, id, copy) => ({ id, copy, since: g.year, slots: g.stars[id].b.map(() => ({ b: null, lv: 0 })), extra: [], queue: [], pop: 0, coming: 0, first: false, settled: null, own: 0, busy: 0, rest: 0, twin: false, fx: {}, askAt: null, hunger: 0, horch: null });
export const bodies = (g, s) => [...g.stars[s.id].b, ...s.extra];
/** Sichtbar ist, was höchstens einen Sprung von einer eigenen Kopie entfernt liegt. */
function look(g) { for (const s of g.stars) if (s.id !== 'far' && Object.values(g.sys).some((o) => near(g, g.stars[o.id], s))) g.seen[s.id] = 1; }

/* ---------------- Rechnen ---------------- */

/** Eine Technik gilt in einem System erst, wenn ihr Licht dort angekommen ist. */
export const has = (g, id, star = HOME) => !!g.techs[id] && g.year >= g.techs[id].year + dist(g.stars[g.techs[id].from], g.stars[star]);
export const range = (g, star = HOME) => T.range + (has(g, 'linse', star) ? T.rangePlus : 0);
export const near = (g, a, b) => a.id !== b.id && dist(a, b) <= Math.max(range(g, a.id), range(g, b.id)) + 1e-9;
export const hops = (g, from) => hopsFrom(g.stars, from, (i) => !!g.sys[i], (a, b) => near(g, a, b));
const val = (d, k, lv) => (Array.isArray(d.out) ? d.out : d.out[k] || [])[lv - 1] || 0;

/** Läuft hier ein Gewächshaus? Eispumpe im System, mit "Schmelzwasser" auch in einem Nachbarsystem. */
export function water(g, s) {
  const p = (o) => Math.max(0, ...o.slots.filter((x) => x.b === 'pumpe').map((x) => T.build.pumpe.out[x.lv - 1]));
  let w = p(s);
  if (!w && has(g, 'schmelz', s.id)) for (const o of Object.values(g.sys)) if (o !== s && near(g, g.stars[o.id], g.stars[s.id])) w = Math.max(w, p(o));
  return w;
}

/** Was ein Bauplatz bringt: { ore, food, gas, freight, places, ideas }. lv/b überschreiben den Ist-Zustand (für Vorschauen). */
export function yields(g, s, i, b = s.slots[i].b, lv = s.slots[i].lv) {
  const k = bodies(g, s)[i], r = { ore: 0, food: 0, gas: 0, freight: 0, places: 0, ideas: 0 };
  if (!b || !lv) return r;
  const rest = s.rest > g.year, twin = ['mine', 'haus', 'feld', 'gewaechs'].includes(b) && s.slots.some((x, q) => q !== i && x.b === b);
  const v = val(T.build[b], k, lv) + (twin ? T.pair : 0);
  if (b === 'haus') { r.places = v + (s.copy.trait === 'fuersorglich' ? T.care : 0) + (s.fx.dicht ? T.mattenPlace : 0) + (s.fx.hoehle ? T.caveOut : 0) + (k === 'rau' && g.sky === 'kalt' ? T.sky.kalt.place : 0); return r; }

  if (b === 'werft') r.freight = v + (has(g, 'container', s.id) ? T.tech.container : 0);
  if (rest) return r;
  if (b === 'mine') r.ore = v * (k === 'fels' && has(g, 'bohrer', s.id) ? T.tech.bohrer : 1) * (s.fx.ader === 'tief' ? 2 : 1) * (g.sky === 'karg' ? T.sky.karg.mine : 1);
  if (b === 'feld') r.food = Math.floor(v * (has(g, 'terrassen', s.id) ? T.tech.terrassen : 1));
  if (b === 'gewaechs') r.food = Math.floor(v * water(g, s));
  if (b === 'gas') r.gas = v;
  return r;
}
export function output(g, s) {
  const r = { ore: s.id === HOME ? T.homeOre : 0, food: 0, gas: 0, freight: s.id === HOME ? T.freight0 + (g.sky === 'erbe' ? T.sky.erbe.freight : 0) + (heard(g) > 0 ? T.horchFreight : 0) : 0, places: 0, ideas: 0 };
  s.slots.forEach((_, i) => { const y = yields(g, s, i); for (const k in r) r[k] += y[k]; });
  r.ore += (s.fx.ore || 0); r.food += (s.fx.food || 0); r.freight += (s.fx.freight || 0); r.ideas += (s.fx.ideas || 0);
  if (isCity(s)) { r.freight += T.cityFreight; r.ideas += T.cityIdeas; }
  return r;
}
export const isCity = (s) => s.pop >= T.city;
export const income = (g) => sum(Object.values(g.sys), (s) => output(g, s).ore);
export const people = (g) => sum(Object.values(g.sys), (s) => s.pop);
const gasNeed = (g, id, n) => (g.stars[id].life === 'rau' ? Math.ceil(n * (has(g, 'waende', id) ? T.tech.waende : 1) * (g.sky === 'kalt' ? T.sky.kalt.gas : 1)) : 0);

/**
 * Verteilt Nahrung und Gas von selbst: erst vor Ort, dann aus der nächsten Quelle mit Überschuss. Eine Einheit über einen Sprung bindet
 * einen Frachter. Reihenfolge der Welten: "zuerst versorgen", dann wer zuerst besiedelt wurde. add = { star, n } für Vorschauen.
 */
export function supply(g, add = null) {
  const all = Object.values(g.sys), left = {}, worlds = {}, flows = [];
  let cap = 0, used = 0;
  for (const s of all) { const o = output(g, s); left[s.id] = { food: o.food, gas: o.gas }; cap += o.freight; }
  const pop = (s) => s.pop + s.coming + (add?.star === s.id ? add.n : 0);
  const list = all.filter((s) => pop(s) > 0).sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0) || (a.settled ?? 1e9) - (b.settled ?? 1e9) || a.id - b.id);
  for (const s of list) {
    const need = { food: pop(s), gas: gasNeed(g, s.id, pop(s)) }, miss = {};
    for (const k of ['food', 'gas']) { const n = Math.min(need[k], left[s.id][k]); left[s.id][k] -= n; miss[k] = need[k] - n; }
    worlds[s.id] = { need, miss, why: {} };
  }
  for (const s of list) {
    const w = worlds[s.id], h = hops(g, s.id);
    for (const k of ['food', 'gas']) {
      const src = all.filter((o) => o !== s && left[o.id][k] > 0 && h[o.id]).sort((a, b) => h[a.id] - h[b.id] || a.id - b.id);
      for (const o of src) {
        if (!w.miss[k]) break;
        const wish = Math.min(w.miss[k], left[o.id][k]), n = Math.min(wish, Math.floor((cap - used) / h[o.id]));
        if (n < wish) w.why[k] = 'freight';
        if (n <= 0) continue;
        left[o.id][k] -= n; w.miss[k] -= n; used += n * h[o.id];
        flows.push({ from: o.id, to: s.id, k, n, hops: h[o.id] });
      }
      if (w.miss[k]) w.why[k] ||= 'source'; else delete w.why[k];
    }
    w.ok = !w.miss.food && !w.miss.gas;
  }
  return { worlds, flows, cap, used, left };
}

export const places = (g, s) => output(g, s).places;
export const free = (g, s) => Math.max(0, places(g, s) - s.pop - s.coming);
/** Wie viele Leute (höchstens max) diese Welt jetzt aufnehmen kann, ohne dass hier oder anderswo etwas fehlt. */
export function hostMax(g, id, max) {
  const s = g.sys[id], now = supply(g);
  if (!s || !g.stars[id].life) return 0;
  for (let n = Math.min(max, free(g, s)); n > 0; n--) {
    const v = supply(g, { star: id, n });
    if (v.worlds[id].ok && Object.keys(now.worlds).every((k) => !now.worlds[k].ok || v.worlds[k].ok)) return n;
  }
  return 0;
}

/* ---------------- Bauen ---------------- */

const jobsAt = (s, i) => s.queue.filter((j) => j.slot === i);
/** Was auf einem Bauplatz möglich ist: Liste von { b, lv, cost, time, no? } (no = Grund, warum gerade nicht). */
export function choices(g, s, i) {
  const k = bodies(g, s)[i], cur = s.slots[i], q = jobsAt(s, i).at(-1);
  const b0 = q ? q.b : cur.b, l0 = q ? q.lv : cur.lv;
  const max = (b) => Math.min(T.build[b].cost.length, s.copy.trait === 'gruendlich' ? 3 : 2);
  const list = b0 ? [b0] : { fels: ['mine', 'gewaechs'], guertel: ['mine', 'werft'], eis: ['pumpe', 'mine'], gas: ['gas'], mild: ['haus', 'feld'], rau: ['haus'] }[k];
  return list.map((b) => {
    const lv = b0 ? l0 + 1 : 1;
    if (lv > max(b)) return null;
    const t = T.build[b];
    const c = { b, lv, cost: Math.round(t.cost[lv - 1] * (s.copy.trait === 'eigensinnig' ? T.stubbornCost : 1) * (b === 'werft' && g.sky === 'erbe' ? T.sky.erbe.werft : 1)), time: Math.max(1, Math.round(t.time[lv - 1] * (s.copy.trait === 'gruendlich' ? T.slow : 1) * (has(g, 'bau', s.id) ? T.tech.bau : 1))) };
    if (b === 'mine' && s.copy.trait === 'fuersorglich') c.no = 'care';
    else if (b === 'gewaechs' && !water(g, s) && !s.queue.some((j) => j.b === 'pumpe')) c.no = 'water';
    else if (s.queue.length >= queueMax(s)) c.no = 'queue';
    return c;
  }).filter(Boolean);
}
export const queueMax = (s) => (s.copy.trait === 'fernweh' ? 1 : T.queue);

// Sparliste: höchstens drei Vorhaben, das erste kommt zuerst dran. Wer schon spart, stellt Neues hinten an.
let paying = false;
const sameWant = (a, b) => ['star', 'slot', 'b', 'to', 'far', 'horch'].every((k) => a[k] === b[k]);
function remember(g, w) {
  if (g.wants.some((x) => sameWant(x, w))) return false;
  // Ein Bauplatz trägt nur ein Gebäude: Wer sich umentscheidet, ersetzt den alten Eintrag an seiner Stelle.
  const same = w.slot == null ? -1 : g.wants.findIndex((x) => x.star === w.star && x.slot === w.slot);
  if (same >= 0) { g.wants[same] = w; return 'want'; }
  if (g.wants.length >= T.queue) return 'full';
  g.wants.push(w);
  return 'want';
}
export const wanted = (g, w) => g.wants.find((x) => sameWant(x, w)) || null;
export function forget(g, i) { g.wants.splice(i, 1); }

function enqueue(g, s, i, c, own = false) { s.queue.push({ slot: i, b: c.b, lv: c.lv, time: c.time, left: c.time, own }); }
/** Bauen oder ausbauen. Reicht das Erz nicht, wird es vorgemerkt und startet von selbst. Rückgabe 'ok' | 'want' | false. */
export function build(g, star, i, b) {
  const s = g.sys[star], c = s && choices(g, s, i).find((x) => x.b === b);
  if (!c || c.no) return false;
  if (g.ore < c.cost || (g.wants.length && !paying)) return remember(g, { star, slot: i, b });
  g.ore -= c.cost;
  enqueue(g, s, i, c);
  return 'ok';
}
/** Abreißen: halber Preis zurück. Bewohnte Häuser bleiben stehen. */
export function canClear(g, s, i) {
  const x = s.slots[i];
  if (!x.b || jobsAt(s, i).length || x.fixed || (x.b === 'pumpe' && s.queue.some((j) => j.b === 'gewaechs'))) return false;
  return x.b !== 'haus' || places(g, s) - yields(g, s, i).places >= s.pop + s.coming;
}
export const refund = (s, i) => Math.round(sum(T.build[s.slots[i].b].cost.slice(0, s.slots[i].lv), (x) => x) * T.back * (s.copy.trait === 'eigensinnig' ? T.stubbornCost : 1));
export function clear(g, star, i) {
  const s = g.sys[star];
  if (!canClear(g, s, i)) return false;
  g.ore += refund(s, i);
  s.slots[i] = { b: null, lv: 0 };
  return true;
}

function work(g, s, out) {
  if (g.year <= s.busy) return;
  const slots = new Set(); // zwei Hände bauen an zwei verschiedenen Plätzen
  let hands = s.twin ? 2 : 1;
  for (const j of s.queue.slice()) {
    if (!hands || slots.has(j.slot)) continue;
    slots.add(j.slot); hands--;
    if (--j.left > 0) continue;
    s.queue.splice(s.queue.indexOf(j), 1);
    s.slots[j.slot] = { b: j.b, lv: j.lv };
    out.push({ kind: 'built', star: s.id, b: j.b, lv: j.lv, own: j.own });
    if (!j.own) s.own++;
  }
  // Eigensinnig: Den dritten Bau sucht sie sich selbst aus und nimmt sich das Erz dafür.
  if (s.copy.trait === 'eigensinnig' && s.own >= 2 && s.queue.length < T.queue) {
    const opt = s.slots.flatMap((_, i) => choices(g, s, i).filter((c) => !c.no && c.cost <= g.ore).map((c) => ({ i, c })));
    if (opt.length) { const o = rngPick(g.rng, opt); s.own = 0; g.ore -= o.c.cost; enqueue(g, s, o.i, o.c, true); out.push({ kind: 'stubborn', star: s.id, b: o.c.b, lv: o.c.lv, cost: o.c.cost }); }
  }
}

/* ---------------- Kopien ---------------- */

export const copyCost = (g, from) => Math.round((g.sys[from]?.copy.trait === 'fernweh' ? T.wanderCost : 1) * (has(g, 'kopf', from) ? T.tech.kopf : 1) * (T.copy.cost + T.copy.grow * g.sent));
export const flight = (g, from, to) => Math.max(1, Math.ceil(dist(g.stars[from], g.stars[to]) / (has(g, 'antrieb', from) || g.sys[from]?.copy.trait === 'fernweh' ? T.fast : T.speed)));
/** Eigene Systeme, von denen aus `to` in Sprungweite liegt, die beste zuerst. */
export function origins(g, to) {
  const x = g.stars[to];
  if (!x || g.sys[to] || g.flights.some((f) => f.to === to)) return [];
  return Object.values(g.sys).filter((s) => near(g, g.stars[s.id], x)).map((s) => ({ from: s.id, cost: copyCost(g, s.id), time: flight(g, s.id, to) })).sort((a, b) => a.cost - b.cost || a.time - b.time || a.from - b.from);
}
export function send(g, to, trait, from) {
  const o = origins(g, to).find((x) => from == null || x.from === from);
  if (!o || (!paying && !g.cand.includes(trait))) return false;
  if (g.ore < o.cost || (g.wants.length && !paying)) { if (g.wants.some((w) => w.to === to)) return false; return remember(g, { to, trait, from: o.from }); }
  g.ore -= o.cost; g.sent++;
  const n = g.names.pop() || 'Kopie ' + g.nextId;
  g.flights.push({ id: g.nextId++, from: o.from, to, dep: g.year, arr: g.year + o.time, copy: { name: n, trait, by: g.sys[o.from].copy.name } });
  g.cand = rngShuffle(g.rng, TRAIT_IDS.filter((t) => t !== trait)).slice(0, 2);
  return 'ok';
}
/** Was ein vorgemerktes Vorhaben kostet, oder null, wenn es nicht mehr geht. */
export function wantCost(g, w) {
  if (w.far) return g.far && g.far.sent == null ? T.farCost : null;
  if (w.horch) return g.sys[w.star].horch == null ? T.horchCost : null;
  if (w.to != null) return origins(g, w.to).find((o) => o.from === w.from)?.cost ?? null;
  const c = choices(g, g.sys[w.star], w.slot).find((x) => x.b === w.b);
  return c && (!c.no || c.no === 'queue') ? c.cost : null;
}
function tryWants(g, out) {
  g.wants = g.wants.filter((w) => wantCost(g, w) != null);
  paying = true;
  while (g.wants.length) {
    const w = g.wants[0];
    if (g.ore < wantCost(g, w)) break;
    const r = w.far ? sendFar(g) : w.horch ? listen(g, w.star) : w.to != null ? send(g, w.to, w.trait, w.from) : build(g, w.star, w.slot, w.b);
    if (r !== 'ok') break; // Bauliste dort noch voll
    g.wants.shift();
    out.push({ ...w, kind: 'started' });
    g.wants = g.wants.filter((x) => wantCost(g, x) != null);
  }
  paying = false;
}

function land(g, f, out) {
  const s = (g.sys[f.to] = newSys(g, f.to, f.copy));
  s.askAt = g.year + rngInt(g.rng, ...T.askAfter);
  look(g);
  if (f.copy.trait === 'neugierig') { s.busy = g.year + T.look; g.ideas += T.lookIdeas; for (const x of g.stars) if (g.stars.some((m) => g.seen[m.id] && near(g, g.stars[f.to], m) && near(g, m, x))) g.seen[x.id] = 1; }
  g.ideas += T.ideaLand;
  out.push({ kind: 'land', star: f.to });
}

/* ---------------- Schiffe ---------------- */

export const nextShips = (g) => g.ships.filter((s) => s.state === 'dock' || (s.state === 'far' && s.at - g.year <= T.ahead));
export const wishOk = (g, ship, star) => ({ nah: () => hops(g, HOME)[star] === 1, neu: () => !g.sys[star].pop && !g.sys[star].coming, eins: () => true })[ship.wish]?.() ?? false;
/** Schickt k Tausend Leute eines wartenden Schiffs auf eine Welt. */
export function settle(g, shipId, star, k) {
  const h = g.ships[shipId], s = g.sys[star];
  if (h?.state !== 'dock' || !s || k < 1 || k > h.n || (h.wish === 'eins' && k < h.all) || hostMax(g, star, k) < k) return false;
  const wish = h.wish && wishOk(g, h, star);
  h.n -= k; s.coming += k;
  if (s.settled == null) s.settled = g.year;
  if (!h.n) h.state = 'sent';
  if (wish) g.ideas += (T.ideaWish * k) / h.all;
  g.trips.push({ id: g.nextId++, ship: shipId, to: star, k, wish: !!wish, dep: g.year, arr: g.year + Math.max(1, Math.ceil(dist(g.stars[star], g.stars[0]) / T.shipSpeed)) });
  return true;
}

function harbor(g, out) {
  for (const h of g.ships) {
    if (h.state === 'far' && g.year >= h.at && (!g.calm || g.ships.every((o) => o.id >= h.id || !['far', 'dock'].includes(o.state)))) {
      h.state = 'dock'; h.until = h.id === 0 || g.calm ? null : g.year + (h.guest ? T.guest.wait : Math.max(5, T.wait - g.level * T.levelWait + (g.sky === 'zug' ? T.sky.zug.wait : 0)));
      out.push({ kind: 'ship', ship: h.id });
    } else if (h.state === 'dock' && h.until != null && g.year >= h.until) {
      h.state = 'gone'; g.ore += T.drop;
      out.push({ kind: 'gone', ship: h.id, n: h.n });
    }
  }
}

/* ---------------- Fragen, Ideen, Klopfen ---------------- */

const asksOpen = (g, s, id) => {
  const has1 = (b) => s.slots.some((x) => x.b === b);
  if (id === 'ader') return has1('mine');
  if (id === 'flare') return s.slots.some((x) => x.lv > 1);
  if (id === 'kometen') return s.slots.some((x) => x.b);
  return true;
};
function questions(g, s, out) {
  if (s.id === HOME) return;
  const id = g.stars[s.id].ask;
  const open = (x) => { const a = { id: g.nextId++, star: s.id, ask: x, year: g.year, until: g.year + T.askYears, opt: null }; g.asks.push(a); out.push({ kind: 'ask', id: a.id, star: s.id }); };
  for (const a of g.asks) if (a.star === s.id && a.opt == null && g.year >= a.until) { const o = askCost(a.ask, 0) <= g.ore && a.ask !== 'kometen' && a.ask !== 'allein' ? 0 : 1; answer(g, a.id, askCost(a.ask, o) <= g.ore ? o : 1 - o); out.push({ kind: 'alone', star: s.id, id: a.id }); }
  if (s.askAt != null && g.year >= s.askAt && asksOpen(g, s, id)) { s.askAt = null; open(id); }
  if (!s.kids && s.pop && g.year >= s.settled + T.kidsAfter && !g.asks.some((a) => a.ask === 'kinder')) { s.kids = true; open('kinder'); }
  if (s.fx.aderEnd && g.year >= s.fx.aderEnd) {
    const i = s.slots.findIndex((x) => x.b === 'mine');
    delete s.fx.aderEnd; s.fx.ader = 'leer';
    if (i >= 0) { s.slots[i] = { b: null, lv: 0 }; s.queue = s.queue.filter((j) => j.slot !== i); }
    out.push({ kind: 'note', star: s.id, key: 'aderLeer' });
  }
}
export const askCost = (id, opt) => ({ wrack1: T.wrackCost, allein0: T.twinCost, kometen0: T.netCost })[id + opt] || 0;
export function answer(g, askId, opt) {
  const a = g.asks.find((x) => x.id === askId), s = a && g.sys[a.star];
  if (!a || a.opt != null || g.ore < askCost(a.ask, opt)) return false;
  g.ore -= askCost(a.ask, opt);
  a.opt = opt;
  const add = (k, n) => { s.fx[k] = (s.fx[k] || 0) + n; };
  const top = () => s.slots.map((x, i) => ({ ...x, i })).filter((x) => x.b && x.b !== 'haus').sort((x, y) => y.lv - x.lv)[0];
  const hit = (t, slot) => { if (!t) return; s.queue = s.queue.filter((j) => j.slot !== t.i); s.slots[t.i] = slot; };
  ({
    matten: [() => add('ideas', T.mattenIdeas), () => { s.fx.dicht = true; }],
    wrack: [() => { g.ore += T.wrackOre; }, () => add('freight', T.wrackFreight)],
    allein: [() => { s.twin = true; }, () => { s.copy.trait = 'eigensinnig'; }],
    ader: [() => { s.fx.ader = 'tief'; s.fx.aderEnd = g.year + T.aderYears; }, () => add('ore', T.aderPlus)],
    flare: [() => { s.rest = g.year + T.restYears; }, () => { const t = top(); hit(t, t?.lv > 1 ? { b: t.b, lv: t.lv - 1 } : { b: null, lv: 0 }); }],
    kometen: [() => {}, () => { const t = top(); hit(t, { b: null, lv: 0 }); s.extra.push('guertel'); s.slots.push({ b: null, lv: 0 }); }],
    hoehle: [() => { s.fx.hoehle = true; }, () => add('freight', T.caveFreight)],
    garten: [() => add('food', T.garden), () => add('ore', T.gardenOre)],
    turm: [() => { for (const x of g.stars) g.seen[x.id] = 1; g.ideas += T.towerIdeas; }, () => add('freight', T.towerFreight)],
    kinder: [() => add('freight', T.kidsFreight), () => add('ideas', T.kidsIdeas)],
  })[a.ask][opt]();
  return true;
}

export const ideaRate = (g, v = supply(g)) => sum(Object.values(g.sys), (s) => output(g, s).ideas + (v.worlds[s.id]?.ok ? s.pop : 0));
export const ideaGoal = (g) => { const c = T.ideaCost[Object.keys(g.techs).length - (g.sky === 'koepfe' ? 1 : 0)]; return c == null ? null : Math.round(c * (g.sky === 'koepfe' ? T.sky.koepfe.cost : 1)); };
function think(g, out) {
  const goal = ideaGoal(g);
  if (goal == null || g.pick || g.ideas < goal) return;
  const open = Object.keys(TECH).filter((t) => !g.techs[t]);
  if (!open.length) return;
  g.ideas -= goal;
  g.pick = rngShuffle(g.rng, open).slice(0, 3);
  out.push({ kind: 'idea' });
}
/** Neue Technik. Sie entsteht dort, wo die meisten Leute wohnen, und läuft von da als Lichtring über die Karte. */
export function pickTech(g, id) {
  if (!g.pick?.includes(id)) return false;
  g.pick = null;
  const from = Object.values(g.sys).sort((a, b) => b.pop - a.pop || a.id - b.id)[0].id;
  g.techs[id] = { year: g.year, from };
  return true;
}

/** Horchposten: braucht keinen Bauplatz. Der erste bringt Frachter, der zweite Ideen, der dritte zeigt das fremde Licht. */
export const heard = (g) => Object.values(g.sys).filter((s) => s.horch != null && s.horch <= g.year).length;
export function listen(g, star) {
  const s = g.sys[star];
  if (!s || !g.stars[star].klopf || s.horch != null) return false;
  if (g.ore < T.horchCost || (g.wants.length && !paying)) return remember(g, { star, horch: true });
  g.ore -= T.horchCost;
  s.horch = g.year + T.horchTime;
  return 'ok';
}
function hear(g, s, out) {
  if (s.horch !== g.year) return;
  const n = heard(g);
  if (n === 2) g.ideas += ideaGoal(g) ?? 0;
  if (n === 3) g.far = { x: 1.5, y: T.depth + 3.2, sent: null, arr: null };
  out.push({ kind: 'klopf', star: s.id, n });
}
/** Der letzte Flug: weiter als jeder Sprung, vom nächsten eigenen Stern aus. */
export function farFlight(g) {
  const from = Object.values(g.sys).sort((a, b) => dist(g.stars[a.id], g.far) - dist(g.stars[b.id], g.far))[0].id;
  return { from, time: Math.ceil(dist(g.stars[from], g.far) / T.fast) };
}
export function sendFar(g) {
  if (!g.far || g.far.sent != null) return false;
  if (g.ore < T.farCost || (g.wants.length && !paying)) return remember(g, { far: true });
  const f = farFlight(g);
  g.ore -= T.farCost;
  Object.assign(g.far, { sent: g.year, arr: g.year + f.time, from: f.from, name: g.names.pop() || 'Kopie ' + g.nextId });
  return 'ok';
}

/** Fehlt einer Welt fünf Jahre lang etwas, ziehen 1.000 Leute weiter. */
function hunger(g, s, v, out) {
  const w = v.worlds[s.id];
  if (!s.pop || !w || w.ok) { s.hunger = 0; return; }
  if (++s.hunger === 1) out.push({ kind: 'hunger', star: s.id });
  if (s.hunger >= T.hungerYears) { s.hunger = 1; s.pop--; g.left = (g.left || 0) + 1; out.push({ kind: 'left', star: s.id }); }
}

/* ---------------- Ein Jahr ---------------- */

const take = (arr, f) => { const out = arr.filter(f); for (const x of out) arr.splice(arr.indexOf(x), 1); return out; };
/** Ein Jahr weiter. Gibt zurück, was in diesem Jahr passiert ist. */
export function step(g) {
  g.year++;
  const out = [], v = supply(g);
  g.ideas += ideaRate(g, v);
  g.ore += income(g);
  for (const f of take(g.flights, (f) => f.arr <= g.year)) land(g, f, out);
  for (const t of take(g.trips, (t) => t.arr <= g.year)) {
    const s = g.sys[t.to];
    s.coming -= t.k; s.pop += t.k; g.ideas += T.ideaShip;
    out.push({ kind: 'settled', star: t.to, ship: t.ship, k: t.k, wish: t.wish });
  }
  for (const s of Object.values(g.sys)) { work(g, s, out); questions(g, s, out); hear(g, s, out); hunger(g, s, v, out); }
  g.housed = people(g);
  tryWants(g, out);
  harbor(g, out);
  think(g, out);
  if (g.letters.length && g.year % 17 === 9) { const s = rngPick(g.rng, Object.values(g.sys).filter((x) => x.id)); if (s) out.push({ kind: 'letter', star: s.id, i: g.letters.pop() }); }
  if (g.far?.arr === g.year) {
    // Die fremden Lichter haben ein verirrtes Schiff gefunden und schicken es her.
    g.ships.push({ id: g.ships.length, guest: true, n: T.guest.n, all: T.guest.n, at: g.year + T.guest.after, wish: null, state: 'far', until: null });
    g.done = null;
    out.push({ kind: 'far' });
  }
  if (!g.done && g.ships.every((h) => h.state === 'gone' || h.state === 'sent') && !g.trips.length) { g.done = { year: g.year, people: g.housed, rank: T.ranks.filter((r) => g.housed >= r).length }; out.push({ kind: 'end' }); }
  for (const e of out) if (!['built', 'started'].includes(e.kind)) g.log.push({ ...e, year: g.year });
  if (g.log.length > 80) g.log.splice(0, g.log.length - 80);
  return out;
}

/* ---------------- Was als Nächstes? ---------------- */

/** Der Stand, wenn alles fertig gebaut ist, was schon läuft (für Liste und Vorschläge). */
function ahead(g) {
  const sys = {};
  for (const s of Object.values(g.sys)) {
    const slots = s.slots.slice();
    for (const j of s.queue) slots[j.slot] = { b: j.b, lv: j.lv };
    sys[s.id] = { ...s, slots, queue: [], real: s };
  }
  return { ...g, sys };
}
const lifeOf = (g) => Object.values(g.sys).filter((s) => g.stars[s.id].life);

/** Wie viele von n Tausend jetzt untergebracht werden könnten. */
export function canHost(g, n, together = false) {
  const t = { ...g, sys: Object.fromEntries(Object.entries(g.sys).map(([k, s]) => [k, { ...s }])) };
  const w = lifeOf(t).sort((a, b) => (t.stars[a.id].life === 'mild' ? 0 : 1) - (t.stars[b.id].life === 'mild' ? 0 : 1) || a.id - b.id);
  if (together) return Math.max(0, ...w.map((s) => hostMax(t, s.id, n)));
  let got = 0;
  for (const s of w) { const k = hostMax(t, s.id, n - got); if (k) { t.sys[s.id].coming += k; t.sys[s.id].settled ??= t.year; got += k; } }
  return got;
}

function needs(g, n, together) {
  const v = supply(g), all = Object.values(g.sys);
  const mild = lifeOf(g).filter((s) => g.stars[s.id].life === 'mild'), rau = lifeOf(g).filter((s) => g.stars[s.id].life === 'rau');
  const fm = sum(mild, (s) => free(g, s)), fr = sum(rau, (s) => free(g, s)), best = Math.max(0, ...lifeOf(g).map((s) => free(g, s)));
  const missing = (k) => sum(Object.values(v.worlds), (w) => w.miss[k]);
  const left = (k) => sum(all, (s) => v.left[s.id][k]);
  const inRau = Math.min(fr, Math.max(0, n - fm));
  return { place: together ? best : fm + fr, food: left('food') - missing('food'), gas: left('gas') - missing('gas'), gasNeed: inRau ? Math.ceil(inRau * (g.techs.waende ? T.tech.waende : 1) * (g.sky === 'kalt' ? T.sky.kalt.gas : 1)) : 0, host: canHost(g, n, together), used: v.used, cap: v.cap };
}
/** Gewünschtes Einkommen je Jahr: Richtwert für die Zeile "Erz". */
export const oreGoal = (g) => Math.min(T.oreMax, Math.round(T.oreBase + g.year * T.oreGrow));

/**
 * Die Liste zum nächsten Schiff: { ship, lines: [{ k, have, want, state: 'ok'|'soon'|'miss', tip }] }. tip = konkreter Vorschlag
 * { star, slot, b, cost } oder { to } oder { waitFor }. Dieselbe Funktion führt den Listen-Bot der Simulation.
 */
export function tasks(g, extra = 0) {
  const ship = g.ships.filter((h) => h.state === 'dock').sort((a, b) => (a.until ?? 1e9) - (b.until ?? 1e9))[0] || g.ships.find((h) => h.state === 'far');
  if (!ship) return null;
  const n = ship.n + extra, one = ship.wish === 'eins', now = needs(g, n, one), a = ahead(g), then = needs(a, n, one);
  const line = (k, have, want, h2, w2 = want) => ({ k, have, want, state: have >= want ? 'ok' : h2 >= w2 ? 'soon' : 'miss' });
  const lines = [line('place', now.place, n, then.place), line('food', now.food, n, then.food)];
  if (then.gasNeed || now.gasNeed) lines.push(line('gas', now.gas, Math.max(now.gasNeed, then.gasNeed), then.gas));
  const rest = lines.every((l) => l.state === 'ok'), restSoon = lines.every((l) => l.state !== 'miss');
  if (now.used || (restSoon && then.host < n)) lines.push({ k: 'freight', have: now.cap - now.used, want: null, state: rest && now.host >= n ? 'ok' : restSoon && then.host >= n ? 'soon' : restSoon ? 'miss' : 'ok' });
  const inc = income(g), goal = oreGoal(g);
  if (inc < goal && g.year < T.oreUntil) lines.push({ k: 'ore', have: Math.round(inc), want: goal, state: income(a) >= goal ? 'soon' : 'miss' });
  for (const l of lines) if (l.state === 'miss') l.tip = tip(g, a, l.k, one);
  return { ship, lines, ready: now.host >= n, soon: then.host >= n, host: now.host, n };
}

const GIVES = { place: ['haus'], food: ['feld', 'gewaechs'], gas: ['gas'], freight: ['werft'], ore: ['mine'] };
const PART = { place: 'places', food: 'food', gas: 'gas', freight: 'freight', ore: 'ore' };
/** Der günstigste nächste Schritt für einen Mangel. */
function tip(g, a, k, one) {
  let best = null, busy = null;
  const put = (x, gain) => { const v = gain / x.cost; if (gain > 0 && (!best || v > best.v)) best = { ...x, v }; };
  for (const s of Object.values(g.sys)) {
    const p = a.sys[s.id];
    bodies(g, s).forEach((_, i) => {
      for (const c of choices(g, s, i)) {
        if (c.no && c.no !== 'queue' && c.no !== 'water') continue;
        if (!GIVES[k].includes(c.b)) continue;
        // Milde Welten: Ein Bauplatz bleibt für Felder, solange es sonst keine Nahrung gibt, und umgekehrt.
        if (c.lv === 1 && ['haus', 'feld'].includes(c.b) && g.stars[s.id].life === 'mild' && p.slots.some((x) => x.b === c.b) && p.slots.filter((x) => !x.b).length <= 1 && !p.slots.some((x) => x.b === (c.b === 'haus' ? 'feld' : 'haus'))) continue;
        const gain = yields(a, p, i, c.b, c.lv)[PART[k]] - (p.slots[i].b ? yields(a, p, i)[PART[k]] : 0);
        if (c.no === 'water') { if (s.queue.length >= queueMax(s)) continue; const j = bodies(g, s).findIndex((x, q) => x === 'eis' && !p.slots[q].b); if (j >= 0) put({ star: s.id, slot: j, b: 'pumpe', lv: 1, cost: T.build.pumpe.cost[0] * 2 }, T.build.gewaechs.out[0]); continue; }
        if (c.no === 'queue') { if (gain > 0) busy ||= { wait: s.id, year: g.year + s.queue[0].left, busy: true }; continue; }
        put({ star: s.id, slot: i, b: c.b, lv: c.lv, cost: c.cost }, one && k === 'place' ? gain * (1 + free(a, p)) : gain);
      }
    });
  }
  const want = { place: (s) => (s.life ? (s.life === 'mild' ? 6 : 3) : 0), food: (s) => (s.life === 'mild' || (s.b.includes('eis') && s.b.includes('fels')) ? 5 : 0), gas: (s) => (s.b.includes('gas') ? 6 : 0), freight: (s) => (s.b.includes('guertel') ? 7 : 0), ore: (s) => (s.b.includes('guertel') ? 5 : s.b.includes('fels') ? 3 : 0) }[k];
  const coming = g.flights.find((f) => want(g.stars[f.to]) > 0);
  if (coming && k !== 'ore') return best && best.cost <= 70 ? best : { wait: coming.to, year: coming.arr };
  for (const s of g.stars) {
    const o = g.seen[s.id] && origins(g, s.id)[0];
    if (o) put({ to: s.id, cost: o.cost + (k === 'place' ? 45 : 40), price: o.cost }, want(s));
  }
  if (!best && busy) return busy;
  if (!best && k !== 'ore') { // Umbauen: etwas Entbehrliches abreißen (Minen zuerst)
    for (const s of Object.values(g.sys)) bodies(g, s).forEach((kind, i) => {
      if (best || s.slots[i].b !== 'mine' || !canClear(g, s, i) || s.queue.length >= queueMax(s)) return;
      const b = { fels: 'gewaechs', guertel: 'werft' }[kind];
      if (GIVES[k].includes(b) && (b !== 'gewaechs' || water(g, s))) best = { star: s.id, slot: i, b, lv: 1, swap: true, cost: 1 };
    });
  }
  if (!best && k !== 'ore') { // Nichts Passendes in Sicht: weiter hinaus
    const o = g.stars.filter((s) => g.seen[s.id] && origins(g, s.id).length).sort((x, y) => y.y - x.y)[0];
    if (o) best = { to: o.id, cost: origins(g, o.id)[0].cost, scout: true };
  }
  return best;
}
