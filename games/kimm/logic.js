// Hinter der Kimm: Regeln, DOM-frei und deterministisch (Seed im Spielstand). Ein Schritt = ein Jahr.
// Grundsatz: `sys` ist die Wahrheit vor Ort, `known` ist, was im Hafen angekommen ist. Die Oberfläche liest NUR `known`
// (und `sys[0]`, den Hafen selbst). Jede Meldung und jeder Funkspruch braucht `lag` Jahre.
import { rngRoll, rngInt, rngPick, rngShuffle, toSeed } from '../../engine/kit/rng.js';
import { TUNE as T } from './tune.js';
import { TRAIT_IDS, ASKS, SAY, RESULTS, LETTERS, ARK_LETTERS, ARK_WATCH, COPY_NAMES, STAR_NAMES, INSIGHTS, TRAITS } from './data.js';

export const SAVE_VERSION = 1;
export const HOME = 0;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const chance = (g, p) => rngRoll(g.rng) < p;
const roman = ['', ' I', ' II', ' III', ' IV', ' V'];

/* ---------------- Karte ---------------- */

/** Erreichbarkeit über Leuchtfeuer-Sprünge: Menge aller Sterne, die von Hafen aus über `lit` erreichbar sind (Ziel selbst muss brennen). */
export function chain(stars, lit, range) {
  const seen = new Set([HOME]);
  const from = {};
  const todo = [HOME];
  while (todo.length) {
    const a = todo.shift();
    for (const b of stars) {
      if (seen.has(b.id) || !lit.has(b.id) || dist(stars[a], b) > range + 1e-9) continue;
      seen.add(b.id);
      from[b.id] = a;
      todo.push(b.id);
    }
  }
  return { seen, from };
}

function tryMap(rng) {
  const stars = [{ id: 0, name: 'Hafen', x: 0, y: 0, lag: 0 }];
  for (let tries = 0; stars.length < T.stars && tries < 900; tries++) {
    const p = { x: (rngRoll(rng) - 0.5) * T.width, y: 1.2 + rngRoll(rng) * (T.depth - 1.2) };
    if (stars.every((s) => dist(s, p) >= T.minGap)) stars.push({ id: stars.length, ...p });
  }
  if (stars.length < T.stars) return null;
  if (chain(stars, new Set(stars.map((s) => s.id)), T.range).seen.size < T.stars) return null;
  for (const s of stars) s.lag = Math.ceil(dist(s, stars[0]));
  // zwei Sterne in Reichweite für den Anfang
  if (stars.filter((s) => s.id && dist(s, stars[0]) <= T.range).length < 2) return null;
  const pick = (f, n) => rngShuffle(rng, stars.filter((s) => s.id && !s.life && f(s))).slice(0, n);
  const mild = pick((s) => s.lag >= 10 && s.lag <= 14, 1);
  if (!mild.length) return null;
  mild[0].life = 'mild';
  const rau = pick((s) => s.lag >= 6 && s.lag <= 12, 2);
  if (rau.length < 2) return null;
  for (const s of rau) s.life = 'rau';
  // Vermutung aus der Ferne: drei echte und drei falsche Fährten
  for (const s of [...mild, ...rau, ...pick((s) => s.lag >= 5, 3)]) s.hope = true;
  const names = rngShuffle(rng, STAR_NAMES);
  const feats = rngShuffle(rng, ['wrack', 'signal', 'signal', 'flare', 'kometen', 'ader', 'ader', 'wrack', 'flare', 'kometen']);
  for (const s of stars) {
    if (!s.id) continue;
    s.name = names.pop();
    const kinds = [];
    for (let i = rngInt(rng, 2, 3); i > 0; i--) kinds.push(rngPick(rng, ['fels', 'fels', 'guertel', 'eis']));
    if (chance({ rng }, 0.45)) kinds.push('gas');
    s.bodies = kinds.map((k) => ({ k, rich: k === 'gas' ? 0 : rngInt(rng, 1, 3) }));
    if (s.life) s.bodies.splice(1, 0, { k: s.life, rich: 0 });
    s.bodies.forEach((b, i) => (b.name = s.name + roman[i + 1]));
    s.feat = s.life ? 'matten' : feats.pop() || 'signal';
  }
  stars[0].bodies = [['fels', 3, 'Kleiner Felsen'], ['guertel', 2, 'Gürtel'], ['eis', 1, 'Eismond'], ['gas', 0, 'Dicker']].map(([k, rich, name]) => ({ k, rich, name }));
  return stars;
}

export function createGame(seed) {
  const rng = { seed: toSeed(seed) };
  let stars = null;
  while (!stars) stars = tryMap(rng);
  const g = {
    v: SAVE_VERSION, seed: toSeed(seed), rng, year: 0, stars, sys: {}, known: {}, ships: [], freight: [], orders: [], sent: {}, mail: [], inbox: [], nextId: 1,
    tech: {}, techPick: [], names: rngShuffle(rng, COPY_NAMES), letters: rngShuffle(rng, LETTERS.map((_, i) => i)), cand: null, done: null, intro: false,
  };
  g.sys[HOME] = newSys(g, stars[HOME], { name: 'Du', trait: null }, null);
  g.sys[HOME].ore = T.startOre;
  g.sys[HOME].lv[0] = 1;
  g.sys[HOME].werft = 1;
  g.sys[HOME].teleskop = 1;
  scan(g);
  for (const l of ARK_LETTERS) g.mail.push({ id: g.nextId++, at: Math.ceil(l.w + 0.1 * (T.years - l.w)), year: l.w, star: null, from: ARK_WATCH, kind: 'ark', text: l.t, stop: true });
  g.mail[0].at = 1;
  g.mail[0].year = -11; // Funk von der Arche, 12 Lichtjahre weit weg
  g.mail[0].at = 1;
  rollCandidates(g);
  return g;
}

const newSys = (g, star, copy, mandate) => ({
  id: star.id, copy, mandate, since: g.year, ore: T.landOre, lv: star.bodies.map(() => 0), rich: star.bodies.map((b) => b.rich),
  sent: 0, werft: 0, feuer: 0, siedlung: 0, teleskop: 0, job: null, trips: [], ask: null, asks: [], rest: 0, twin: false, matten: star.life ? 'da' : null, wandered: false,
});

const rollCandidates = (g) => { g.cand = rngShuffle(g.rng, TRAIT_IDS).slice(0, 2); };

/* ---------------- Rechnen ---------------- */

/** Eine Einsicht gilt im Hafen sofort, anderswo erst, wenn der Funk dort ist. */
export const hasTech = (g, id, star = HOME) => g.tech[id] != null && g.year >= g.tech[id] + g.stars[star].lag;
export const range = (g) => T.range + (g.tech.linse != null ? T.rangePlus : 0);

export function income(g, s) {
  if (s.rest > 0) return 0;
  let m = 0;
  s.lv.forEach((l, i) => { if (l) m += T.mine.out[l - 1] * s.rich[i]; });
  let x = (s.id === HOME ? T.homeBase : T.base) + m * (hasTech(g, 'bohrer', s.id) ? T.bohrer : 1);
  if (s.copy.trait === 'eigensinnig') x *= T.eigensinnig;
  if (s.twin) x *= T.twinOut;
  if (s.lonely && !s.twin) x *= T.lonely;
  return x;
}

/** Was als Nächstes möglich ist. job = { k, body? , to? } -> { cost, time, level } oder null. */
export function plan(g, s, job) {
  const tr = s.copy.trait;
  let cost, time, level = 1;
  if (job.k === 'probe') {
    if (!s.werft) return null;
    cost = T.probe.cost * T.probe.grow ** s.sent * (s.werft > 1 ? T.werft2Cost : 1);
    time = T.probe.time;
  } else if (job.k === 'fracht') {
    if (job.to == null || job.to === s.id) return null;
    ({ cost, time } = T.fracht);
    return { cost, time, level }; // Bauteile sind für alle gleich teuer
  } else {
    const have = job.k === 'mine' ? s.lv[job.body] : s[job.k];
    const t = T[job.k];
    if (have >= t.cost.length) return null;
    if (job.k === 'mine' && !s.rich[job.body]) return null;
    if (job.k === 'siedlung' && !g.stars[s.id].life) return null;
    level = have + 1;
    cost = t.cost[have];
    time = t.time[have];
    if (job.k === 'siedlung') {
      if (s.matten === 'geschont') cost *= T.mattenCost;
      if (hasTech(g, 'bauplan', s.id)) cost *= T.bauplan;
      if (tr === 'fuersorglich') cost *= T.fuersorglich;
    }
  }
  if (tr === 'gruendlich') { cost *= T.gruendlichCost; time *= T.gruendlichTime; }
  if (tr === 'vorsichtig') time *= T.vorsichtigTime;
  return { cost: Math.round(cost), time: Math.max(1, Math.round(time)), level };
}

export function flight(g, from, to, trait, yard = 1) {
  let v = T.speed + (hasTech(g, 'antrieb', from) ? T.speedPlus : 0);
  if (yard > 1) v *= T.werft2Speed;
  if (trait === 'fernweh') v *= T.fernwehSpeed;
  return Math.max(1, Math.ceil(dist(g.stars[from], g.stars[to]) / Math.min(v, 0.95)));
}

export const places = (g, id, lv) => (g.stars[id].life ? T.cap[g.stars[id].life] * lv : 0);

/** Was die Arche von Hafen aus sieht: nur bekannte Leuchtfeuer und Siedlungen zählen. */
export function arkView(g) {
  const lit = new Set(Object.values(g.known).filter((k) => k.feuer).map((k) => k.id));
  const net = chain(g.stars, lit, range(g));
  let total = 0;
  const worlds = [];
  for (const k of Object.values(g.known)) {
    if (!k.siedlung) continue;
    const p = places(g, k.id, k.siedlung), ok = net.seen.has(k.id);
    worlds.push({ id: k.id, places: p, ok });
    if (ok) total += p;
  }
  return { lit, net, worlds, total: Math.min(total, T.sleepers), raw: total };
}

/* ---------------- Meldungen ---------------- */

const fill = (t, v) => t.replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');
const snapshot = (g, s) => ({
  id: s.id, year: g.year, copy: { ...s.copy }, mandate: s.mandate, fracht: s.fracht ?? null, ore: Math.floor(s.ore), inc: income(g, s), lv: s.lv.slice(), rich: s.rich.slice(),
  werft: s.werft, feuer: s.feuer, siedlung: s.siedlung, twin: s.twin, matten: s.matten, job: s.job && { ...s.job }, trips: s.trips.map((t) => t.to),
});

/** Schickt eine Meldung vom Stern in den Hafen. m.stop: Uhr hält an, m.quiet: nur der Stand auf der Karte. */
function report(g, s, m) {
  if (s.id === HOME) {
    g.mail.push({ id: g.nextId++, at: g.year, year: g.year, star: HOME, from: 'Hafen', ...m });
    return;
  }
  g.mail.push({ id: g.nextId++, at: g.year + g.stars[s.id].lag, year: g.year, star: s.id, from: s.copy.name, trait: s.copy.trait, snap: snapshot(g, s), ...m });
}

const say = (g, s, key, v = {}) => {
  const set = SAY[key];
  return fill(rngPick(g.rng, set[s.copy.trait] || set['*']), { n: s.copy.name, s: g.stars[s.id].name, ...v });
};

/* ---------------- Arbeit vor Ort ---------------- */

/** Reihenfolge der Kopien je Auftrag. Dieselbe Funktion zeigt der Oberfläche, was als Nächstes kommt. */
export function nextJob(g, s) {
  if (s.trips.length) return s.werft ? { k: 'probe', ...s.trips[0] } : { k: 'werft' };
  const life = !!g.stars[s.id].life;
  const mines = s.lv.map((l, i) => ({ l, i, r: s.rich[i] })).filter((m) => m.r);
  const levels = mines.reduce((a, m) => a + m.l, 0);
  const bestMine = (max) => {
    let best = null;
    for (const m of mines) {
      const p = plan(g, s, { k: 'mine', body: m.i });
      if (!p || m.l >= max) continue;
      const v = ((T.mine.out[m.l] - (m.l ? T.mine.out[m.l - 1] : 0)) * m.r) / p.cost;
      if (!best || v > best.v) best = { v, body: m.i };
    }
    return best && { k: 'mine', body: best.body };
  };
  const feuer = !s.feuer && { k: 'feuer' };
  const haus = (n) => life && s.siedlung < n && { k: 'siedlung' };
  const mine = (n) => levels < n && bestMine(3);
  const m = s.mandate === 'siedlung' && !life ? 'minen' : s.mandate;
  const order = {
    feuer: [mine(1), feuer, mine(3), haus(1), mine(5), haus(3), mine(9)],
    fracht: [mine(4), feuer, s.fracht != null && s.fracht !== s.id && { k: 'fracht', to: s.fracht }],
    minen: [mine(4), feuer, haus(1), mine(6), haus(3), mine(9)],
    siedlung: [mine(1), haus(1), feuer, mine(3), haus(3), mine(9)],
  }[m];
  return order.find(Boolean) || null;
}

function finish(g, s, job) {
  if (job.k === 'probe') {
    s.sent++;
    const trait = job.trait || (chance(g, T.likeParent) && s.copy.trait) || rngPick(g.rng, TRAIT_IDS);
    const copy = { name: job.name || g.names.pop() || 'Kopie ' + g.nextId, trait };
    const ship = { id: g.nextId++, from: s.id, to: job.to, dep: g.year, arr: g.year + flight(g, s.id, job.to, trait, s.werft), copy, mandate: job.mandate, knownAt: g.year + g.stars[s.id].lag };
    g.ships.push(ship);
    if (s.id !== HOME) {
      s.trips.shift();
      report(g, s, { kind: 'launch', text: say(g, s, job.own ? 'wander' : 'launch', { z: g.stars[job.to].name, c: copy.name, t: TRAITS[trait].name }), stop: true });
    }
    return;
  }
  if (job.k === 'fracht') {
    g.freight.push({ id: g.nextId++, from: s.id, to: job.to, dep: g.year, arr: g.year + flight(g, s.id, job.to, null, s.werft), knownAt: g.year + g.stars[s.id].lag });
    if (s.id !== HOME) report(g, s, { quiet: true });
    return;
  }
  if (job.k === 'mine') s.lv[job.body]++;
  else s[job.k]++;
  if (s.id === HOME) {
    if (job.k === 'teleskop') scan(g);
    if (job.k === 'feuer') g.known[HOME] = { id: HOME, feuer: 0 };
    return;
  }
  if (job.k === 'feuer') {
    report(g, s, { kind: 'feuer', text: say(g, s, 'feuer'), stop: true });
    if (s.copy.trait === 'fernweh' && !s.wandered) wander(g, s);
  } else if (job.k === 'siedlung') {
    const p = places(g, s.id, s.siedlung) * 1000;
    report(g, s, { kind: 'siedlung', text: say(g, s, 'siedlung', { p: p.toLocaleString('de-DE') }), stop: true });
  } else report(g, s, { quiet: true });
}

/** Fernweh: ungefragt zum nächsten Stern, an dem vor Ort niemand bekannt ist. */
function wander(g, s) {
  s.wandered = true;
  const free = g.stars.filter((x) => x.id && !g.sys[x.id] && !g.ships.some((h) => h.to === x.id)).sort((a, b) => dist(a, g.stars[s.id]) - dist(b, g.stars[s.id]));
  if (free.length) s.trips.push({ to: free[0].id, mandate: 'feuer', own: true });
}

/** Vorhaben starten/wechseln: Es spart selbst, bis das Erz reicht. Im Bau befindliches lässt sich nicht tauschen. */
export function setHomeJob(g, job) {
  const s = g.sys[HOME];
  if (s.job?.left > 0 || g.done || !plan(g, s, job)) return false;
  if (job.k === 'probe') {
    if (!g.cand.includes(job.trait) || !g.stars[job.to] || job.to === HOME) return false;
    s.job = { k: 'probe', to: job.to, trait: job.trait, mandate: job.mandate, left: 0 };
  } else if (job.k === 'fracht' && !g.known[job.to]) return false;
  else s.job = { k: job.k, body: job.body, to: job.to, left: 0 };
  pay(g, s);
  return true;
}
export function cancelHomeJob(g) {
  const s = g.sys[HOME];
  if (!s.job || s.job.left > 0) return false;
  s.job = null;
  return true;
}

function pay(g, s) {
  const p = s.job && !s.job.left && plan(g, s, s.job);
  if (!p || s.ore < p.cost) return;
  s.ore -= p.cost;
  s.job.left = s.job.time = p.time;
  if (s.id === HOME && s.job.k === 'probe') {
    s.job.name = g.names.pop() || 'Kopie ' + g.nextId;
    rollCandidates(g);
  }
}

function work(g, s) {
  if (s.rest > 0) { s.rest--; return; }
  s.ore += income(g, s);
  const home = s.id === HOME;
  if (!home && !s.job && g.year >= (s.busy || 0)) {
    const j = nextJob(g, s);
    if (j) s.job = { ...j, left: 0 };
  }
  if (!s.job) return;
  if (s.job.left > 0) {
    s.job.left--;
    if (s.job.left <= 0) {
      const j = s.job;
      s.job = null;
      finish(g, s, j);
      if (home) report(g, s, { kind: 'home', job: j, stop: true });
    }
  } else {
    if (!plan(g, s, s.job)) s.job = null; // z. B. Leuchtfeuer inzwischen anders entschieden
    else pay(g, s);
  }
}

/* ---------------- Karten und Einsichten ---------------- */

export const isScanned = (g, id) => id === HOME || !!g.scan?.[id] || !!g.known[id];
function scan(g) {
  const r = T.teleskop.reach[g.sys[HOME].teleskop - 1] || 0;
  g.scan = g.scan || {};
  for (const s of g.stars) if (dist(s, g.stars[HOME]) <= r) g.scan[s.id] = 1;
}
function insightArrives(g) {
  const open = rngShuffle(g.rng, Object.keys(INSIGHTS).filter((k) => g.tech[k] == null && !g.techPick.flat().includes(k)));
  if (!open.length) { g.sys[HOME].ore += T.allInsightsOre; return; }
  g.techPick.push(open.slice(0, 2));
}
export function pickInsight(g, id) {
  if (!g.techPick[0]?.includes(id)) return false;
  g.techPick.shift();
  g.tech[id] = g.year;
  return true;
}

/* ---------------- Fragen ---------------- */

const riskOf = (s, p) => p * (s.copy.trait === 'vorsichtig' ? T.vorsichtigRisk : 1);
const hitMine = (s) => { let b = -1; s.lv.forEach((l, i) => { if (l && (b < 0 || l > s.lv[b])) b = i; }); if (b >= 0) s.lv[b]--; };
export const defaultOf = (id, trait) => T.force?.[id] ?? ASKS[id].dflt[trait] ?? ASKS[id].dflt['*'];

function decide(g, s, id, opt) {
  const c = (x) => { s.ore = Math.max(0, s.ore - x); };
  let key = id + opt, insight = false, charts = false;
  if (id === 'matten') { s.matten = opt ? 'weg' : 'geschont'; if (!opt) s.mattenAt = g.year + T.mattenYears; }
  if (id === 'wrack') { if (opt) { c(T.wrackCost); charts = true; } else s.ore += T.wrackOre; }
  if (id === 'signal' && !opt) { if (chance(g, riskOf(s, 1 - T.signalWin))) { key = 'signal2'; s.ore = 0; hitMine(s); } else insight = true; }
  if (id === 'flare') { if (!opt) s.rest = T.flareRest; else if (chance(g, riskOf(s, T.flareRisk))) { key = 'flare2'; hitMine(s); } }
  if (id === 'kometen') {
    if (!opt) c(T.cometCost);
    else if (chance(g, riskOf(s, T.cometRisk))) { if (s.feuer) { s.feuer = 0; key = 'kometen2'; } else { hitMine(s); key = 'kometen3'; } }
  }
  if (id === 'allein') { if (!opt) { c(T.twinCost); s.twin = true; } else { s.lonely = true; if (s.copy.trait !== 'eigensinnig' && chance(g, 0.35)) { s.copy.trait = 'eigensinnig'; key = 'allein2'; } } }
  if (id === 'ader' && !opt) { if (chance(g, riskOf(s, T.aderRisk))) { key = 'ader2'; s.rest = T.aderYears; } else { let b = 0; s.rich.forEach((r, i) => { if (r > s.rich[b]) b = i; }); s.rich[b]++; } }
  return { text: RESULTS[key], insight, charts };
}

function resolve(g, s, id, opt, answered) {
  const r = decide(g, s, id, opt);
  s.ask = null;
  const quote = `${ASKS[id].title}: ${ASKS[id].opts[opt].label}.`;
  report(g, s, { kind: 'result', head: quote, text: r.text, answered, insight: r.insight, charts: r.charts, stop: true });
}

function openAsk(g, s, id) {
  if (id === 'flare' && !s.lv.some(Boolean)) return;
  const wait = T.force ? 0 : T.patience[s.copy.trait];
  if (!wait) return resolve(g, s, id, defaultOf(id, s.copy.trait), false);
  s.ask = { id, until: g.year + wait };
  report(g, s, { kind: 'ask', ask: id, until: s.ask.until, stop: true });
}

/** Antwort auf eine Frage. Gibt zurück, in welchem Jahr sie ankommt. */
export function answer(g, mailId, opt) {
  const m = g.inbox.find((x) => x.id === mailId);
  if (!m || m.kind !== 'ask' || m.sent != null || g.done) return null;
  const at = g.year + g.stars[m.star].lag;
  m.sent = opt;
  if (at <= m.until) g.orders.push({ at, dep: g.year, star: m.star, type: 'answer', ask: m.ask, opt });
  return at;
}
export const answerInTime = (g, m) => g.year + g.stars[m.star].lag <= m.until;

/** Funkspruch: neuer Auftrag oder Kopie zu einem Stern schicken. */
export function sendOrder(g, star, order) {
  const k = g.known[star];
  if (!k || star === HOME || g.done) return null;
  const at = g.year + g.stars[star].lag;
  g.orders.push({ at, dep: g.year, star, ...order });
  if (order.type === 'mandate') g.sent[star] = { mandate: order.mandate, to: order.to ?? null, at };
  return at;
}

/** Zuletzt gefunkter Auftrag, solange der Hafen noch nicht weiß, was daraus wurde; sonst null. Er bleibt also auch offen, während die Antwort zurückfliegt. */
export function openMandate(g, star) {
  const o = g.sent[star];
  return o && g.known[star].year < o.at ? o : null;
}

/** Spielstände von vor `sent`: aus unterwegs befindlichen Funksprüchen und Bestätigungen nachtragen. */
export function adopt(g) {
  if (g.sent) return g;
  g.sent = {};
  for (const m of g.mail) if (m.kind === 'obey' && m.snap) g.sent[m.star] = { mandate: m.snap.mandate, to: m.snap.fracht ?? null, at: m.year };
  for (const o of g.orders) if (o.type === 'mandate') g.sent[o.star] = { mandate: o.mandate, to: o.to ?? null, at: o.at };
  return g;
}

function receive(g, o) {
  const s = g.sys[o.star];
  if (!s) return;
  if (o.type === 'answer') {
    if (s.ask?.id === o.ask) resolve(g, s, o.ask, o.opt, true);
    else report(g, s, { kind: 'letter', text: say(g, s, 'late') });
    return;
  }
  if (s.copy.trait === 'eigensinnig') return report(g, s, { kind: 'refuse', text: say(g, s, 'refuse'), stop: true });
  if (o.type === 'mandate') {
    s.mandate = o.mandate;
    s.fracht = o.to ?? null;
    if (s.job && !s.job.left && s.job.k !== 'probe') s.job = null;
    report(g, s, { kind: 'obey', text: say(g, s, 'obey') });
  }
  if (o.type === 'trip') {
    if (g.sys[o.to]) return report(g, s, { kind: 'refuse', text: say(g, s, 'full'), stop: true });
    s.trips.push({ to: o.to, mandate: o.mandate });
    if (s.job && !s.job.left) s.job = null;
    report(g, s, { kind: 'obey', text: say(g, s, 'obey') });
  }
}

/* ---------------- Ein Jahr ---------------- */

function land(g, h) {
  const there = g.sys[h.to];
  if (there) {
    there.twin = true;
    there.ore += T.landOre;
    report(g, there, { kind: 'arrive', from: h.copy.name, trait: h.copy.trait, text: say(g, { ...there, copy: h.copy }, 'join'), stop: true, ship: h.id });
    return;
  }
  const s = (g.sys[h.to] = newSys(g, g.stars[h.to], h.copy, h.mandate));
  report(g, s, { kind: 'arrive', text: say(g, s, 'arrive'), stop: true, ship: h.id });
  if (h.copy.trait === 'neugierig') { s.busy = g.year + T.neugierigDelay; s.asks.push({ at: s.busy, id: 'neugier' }); }
  s.asks.push({ at: g.year + rngInt(g.rng, 2, 5) + (s.busy ? T.neugierigDelay : 0), id: g.stars[h.to].feat });
  s.asks.push({ at: g.year + rngInt(g.rng, 11, 15), id: 'brief' });
  s.asks.push({ at: g.year + rngInt(g.rng, 20, 30), id: rngPick(g.rng, ['allein', 'allein', 'flare', 'kometen', 'ader'].filter((x) => x !== g.stars[h.to].feat)) });
}

function events(g, s) {
  if (s.ask && g.year >= s.ask.until) resolve(g, s, s.ask.id, defaultOf(s.ask.id, s.copy.trait), false);
  if (s.mattenAt === g.year) report(g, s, { kind: 'result', text: RESULTS.matten2, insight: true, stop: true });
  if (s.ask) return;
  const i = s.asks.findIndex((a) => a.at <= g.year);
  if (i < 0) return;
  const [a] = s.asks.splice(i, 1);
  if (a.id === 'brief') { if (g.letters.length) report(g, s, { kind: 'letter', text: LETTERS[g.letters.pop()] }); }
  else if (a.id === 'neugier') report(g, s, { kind: 'result', text: say(g, s, 'curious'), insight: true, stop: true });
  else openAsk(g, s, a.id);
}

/** Ein Jahr weiter. Gibt die in diesem Jahr im Hafen angekommenen Meldungen zurück. */
export function step(g) {
  if (g.done) return [];
  g.year++;
  const take = (arr, f) => { const out = arr.filter(f); for (const x of out) arr.splice(arr.indexOf(x), 1); return out; };
  for (const h of g.ships) if (h.arr === g.year) land(g, h);
  for (const f of take(g.freight, (f) => f.arr <= g.year)) {
    const s = g.sys[f.to];
    s.ore += T.fracht.cost;
    s.loads = (s.loads || 0) + 1;
    report(g, s, { quiet: true });
  }
  for (const o of take(g.orders, (o) => o.at <= g.year)) receive(g, o);
  for (const s of Object.values(g.sys)) {
    if (s.id !== HOME) events(g, s);
    work(g, s);
  }
  const got = take(g.mail, (m) => m.at <= g.year);
  for (const m of got) {
    if (m.snap) { if (!g.known[m.star] || g.known[m.star].year <= m.snap.year) g.known[m.star] = m.snap; delete m.snap; }
    if (m.ship) { const i = g.ships.findIndex((h) => h.id === m.ship); if (i >= 0) g.ships.splice(i, 1); }
    if (m.insight) insightArrives(g);
    if (m.charts) {
      g.scan = g.scan || {};
      for (const x of g.stars.filter((x) => !isScanned(g, x.id)).sort((a, b) => a.lag - b.lag).slice(0, 3)) g.scan[x.id] = 1;
    }
    if (!m.quiet) g.inbox.push(m);
  }
  if (g.year >= T.years) end(g);
  return got.filter((m) => !m.quiet);
}

function end(g) {
  const v = arkView(g);
  // Was nie rechtzeitig ankam: Feuer und Häuser, die es gibt, von denen der Hafen aber nichts weiß.
  const late = g.mail.filter((m) => m.star && ['feuer', 'siedlung'].includes(m.kind)).map((m) => ({ kind: m.kind, star: m.star, from: m.from, year: m.year, at: m.at }));
  g.done = { places: v.total, raw: v.raw, worlds: v.worlds, late, copies: Object.keys(g.sys).length - 1, matten: Object.values(g.sys).filter((s) => s.matten === 'geschont').length, dark: Object.values(g.sys).filter((s) => s.matten === 'weg').length };
}
