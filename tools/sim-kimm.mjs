#!/usr/bin/env node
// Hinter der Kimm: simulierte Spieler. Der Bot liest nur, was auch die Oberfläche zeigt (known, scan, hope).
//   node tools/sim-kimm.mjs [--seeds 60] [--from 1] [--verbose]
//   node tools/sim-kimm.mjs --asks --seeds 300      Wirkung jeder Frage: alle Kopien entscheiden gleich
//   TUNE_OVERRIDE='{"range":5}' node tools/sim-kimm.mjs
import { fileURLToPath } from 'node:url';
import { TUNE as T } from '../games/kimm/tune.js';
import * as L from '../games/kimm/logic.js';
import { rngRoll, rngPick } from '../engine/kit/rng.js';

/** Kürzester Weg vom Hafen zu `to` über Sprünge <= Reichweite, bekannte/unterwegs befindliche Sterne kosten weniger. */
export function pathTo(g, to, used) {
  const D = { 0: 0 }, prev = {}, open = new Set(g.stars.map((s) => s.id));
  while (open.size) {
    let a = null;
    for (const i of open) if (D[i] != null && (a == null || D[i] < D[a])) a = i;
    if (a == null) return null;
    open.delete(a);
    if (a === to) break;
    for (const b of g.stars) {
      const d = L.dist(g.stars[a], b);
      if (d > L.range(g)) continue;
      const w = D[a] + d + (used.has(b.id) ? 0 : 6);
      if (D[b.id] == null || w < D[b.id]) { D[b.id] = w; prev[b.id] = a; }
    }
  }
  if (D[to] == null) return null;
  const p = [];
  for (let i = to; i; i = prev[i]) p.unshift(i);
  return p;
}

/** opts: plan (Kette planen), traits (Wesen passend wählen), scope (Teleskop), relay (Funksprüche nutzen), answers ('good'|'none'). */
export function play(seed, opts = {}) {
  const o = { plan: true, traits: true, scope: true, relay: true, answers: 'good', ...opts };
  const g = L.createGame(seed);
  const rng = { seed: seed + 99 };
  const st = { stops: 0, asks: 0, inTime: 0, first: {}, idle: 0, longest: 0, last: 0 };
  const home = g.sys[0];
  const used = () => new Set([...Object.keys(g.known).map(Number), ...g.ships.filter((h) => h.knownAt <= g.year).map((h) => h.to), ...g.orders.filter((x) => x.type === 'trip').map((x) => x.to), ...Object.values(g.known).flatMap((k) => k.trips || []), ...(home.job?.k === 'probe' ? [home.job.to] : []), ...(st.sent || [])]);
  const wish = () => {
    const u = used(), t = [];
    if (!o.plan) { const f = g.stars.filter((s) => s.id && !u.has(s.id)); return f.length ? rngPick(rng, f).id : null; }
    const living = g.stars.filter((s) => s.id && (L.isScanned(g, s.id) ? s.life : s.hope));
    for (const s of living) {
      const p = pathTo(g, s.id, u);
      if (!p) continue;
      const miss = p.filter((i) => !u.has(i));
      if (!miss.length) continue;
      const sure = L.isScanned(g, s.id) ? 1 : 0.5;
      t.push({ v: (sure * T.cap[L.isScanned(g, s.id) ? s.life : 'rau']) / (miss.length * 8 + s.lag), miss });
    }
    t.sort((a, b) => b.v - a.v);
    if (!t.length) return null;
    const m = t[0].miss;
    // Erst die lebende Welt (braucht am längsten), dann die Zwischenfeuer.
    return m.slice().sort((a, b) => (L.isScanned(g, b) && g.stars[b].life ? 1 : 0) - (L.isScanned(g, a) && g.stars[a].life ? 1 : 0) || g.stars[b].lag - g.stars[a].lag)[0];
  };
  const mineJob = (cap) => {
    let b = null;
    home.lv.forEach((l, i) => { const p = L.plan(g, home, { k: 'mine', body: i }); if (!p || p.cost > cap) return; const v = ((T.mine.out[l] - (l ? T.mine.out[l - 1] : 0)) * home.rich[i]) / p.cost; if (!b || v > b.v) b = { v, i }; });
    return b && { k: 'mine', body: b.i };
  };
  /** Beste bekannte Siedlung für Nachschub, der noch rechtzeitig wirkt. */
  const supply = (from) => {
    let b = null;
    for (const k of Object.values(g.known)) {
      if (!k.id || k.id === from || !g.stars[k.id].life || k.siedlung >= 3) continue;
      const t = L.flight(g, from, k.id, null) + g.stars[k.id].lag + (from ? g.stars[from].lag : 0) + 9;
      if (g.year + t > T.years) continue;
      const v = T.cap[g.stars[k.id].life] / t;
      if (!b || v > b.v) b = { v, to: k.id };
    }
    return b && { k: 'fracht', to: b.to };
  };
  const pickHome = () => {
    const left = T.years - g.year;
    const lv = home.lv.reduce((a, b) => a + b, 0);
    if (lv < 3 && g.sys[0].sent) { const m = mineJob(60); if (m) return m; }
    if (o.scope && home.teleskop < 2) return { k: 'teleskop' };
    const to = wish();
    if (to != null && left > g.stars[to].lag * 3 + 6) {
      const life = L.isScanned(g, to) && g.stars[to].life;
      const pref = life ? ['fuersorglich', 'gruendlich', 'eigensinnig', 'neugierig', 'vorsichtig', 'fernweh'] : ['fernweh', 'neugierig', 'gruendlich', 'eigensinnig', 'vorsichtig', 'fuersorglich'];
      const trait = o.traits ? g.cand.slice().sort((a, b) => pref.indexOf(a) - pref.indexOf(b))[0] : g.cand[0];
      return { k: 'probe', to, trait, mandate: o.plan ? (life ? 'siedlung' : 'feuer') : rngPick(rng, ['feuer', 'minen', 'siedlung']) };
    }
    const m = left > 25 && lv < 7 && mineJob(999);
    return m || (o.freight !== false && supply(0)) || null;
  };
  let run = 0;
  while (!g.done) {
    while (g.techPick.length) { const p = g.techPick[0]; L.pickInsight(g, ['antrieb', 'bohrer', 'linse', 'bauplan'].find((k) => p.includes(k))); st.stops++; }
    if (!home.job) { const j = pickHome(); if (j) { if (!L.setHomeJob(g, j)) throw new Error('job ' + JSON.stringify(j)); } }
    const got = L.step(g);
    run++;
    if (got.some((m) => m.stop)) { st.stops++; st.longest = Math.max(st.longest, run); run = 0; }
    if (o.relay) for (const k of Object.values(g.known)) {
      if (!k.id || !k.feuer || g.stars[k.id].life || k.copy.trait === 'eigensinnig' || (st.told ||= {})[k.id]) continue;
      const j = supply(k.id);
      if (j) { st.told[k.id] = 1; L.sendOrder(g, k.id, { type: 'mandate', mandate: 'fracht', to: j.to }); }
    }
    for (const m of got) {
      if (m.kind === 'ask') {
        st.asks++;
        const ok = L.answerInTime(g, m);
        if (ok) st.inTime++;
        const bad = o.answers === 'bad';
        const good = { matten: 0, wrack: 0, signal: 0, flare: 0, kometen: 0, allein: 0, ader: 0 }[m.ask];
        if (o.answers !== 'none' && ok) L.answer(g, m.id, bad ? 1 - good : good);
      }
      if (m.kind === 'feuer' || m.kind === 'siedlung' || m.kind === 'arrive') st.first[m.kind] ??= g.year;
      // Relais: von einer bekannten Station aus weiterschicken, wenn das schneller ist
      if (o.relay && m.kind === 'arrive' && m.trait !== 'eigensinnig') {
        const to = wish();
        if (to != null && L.dist(g.stars[m.star], g.stars[to]) < g.stars[to].lag * (o.relayAt ?? 0.8) && g.stars[m.star].lag < 8) {
          L.sendOrder(g, m.star, { type: 'trip', to, mandate: L.isScanned(g, to) && g.stars[to].life ? 'siedlung' : 'feuer' });
          (st.sent ||= []).push(to);
        }
      }
    }
  }
  return { g, st, places: g.done.places };
}

export function table(opts, seeds, from = 1) {
  const r = Array.from({ length: seeds }, (_, i) => play(from + i, opts));
  const p = r.map((x) => x.places).sort((a, b) => a - b);
  const avg = (f) => r.reduce((a, x) => a + f(x), 0) / r.length;
  return { p, raw: avg((x) => x.g.done.raw), mean: avg((x) => x.places), median: p[p.length >> 1], zero: p.filter((x) => !x).length / seeds, full: p.filter((x) => x >= T.sleepers).length / seeds, stops: avg((x) => x.st.stops), asks: avg((x) => x.st.asks), inTime: avg((x) => x.st.inTime), copies: avg((x) => x.g.done.copies), late: avg((x) => x.g.done.late.length), longest: Math.max(...r.map((x) => x.st.longest)), arrive: avg((x) => x.st.first.arrive ?? 120), feuer: avg((x) => x.st.first.feuer ?? 120), haus: avg((x) => x.st.first.siedlung ?? 120) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : Number(process.argv[i + 1]); };
  if (process.env.TUNE_OVERRIDE) Object.assign(T, JSON.parse(process.env.TUNE_OVERRIDE));
  const seeds = arg('--seeds', 60), from = arg('--from', 1);
  if (process.argv.includes('--asks')) {
    for (const id of ['matten', 'wrack', 'signal', 'flare', 'kometen', 'allein', 'ader']) {
      const v = [0, 1].map((k) => { T.force = { [id]: k }; return table({}, seeds, from).raw; });
      console.log(id.padEnd(10), 'erste Wahl', v[0].toFixed(1), 'zweite Wahl', v[1].toFixed(1));
    }
    process.exit(0);
  }
  const rows = { 'plant alles': {}, 'antwortet nie': { answers: 'none' }, 'antwortet schlecht': { answers: 'bad' }, 'Wesen egal': { traits: false }, 'ohne Teleskop': { scope: false }, 'ohne Funksprüche': { relay: false }, 'kein Nachschub': { freight: false, relay: false }, 'schickt wahllos': { plan: false, traits: false, scope: false, relay: false, freight: false } };
  for (const [n, o] of Object.entries(rows)) {
    const t = table(o, seeds, from);
    console.log(n.padEnd(19), `Plätze Ø ${t.mean.toFixed(1)} (ungedeckelt ${t.raw.toFixed(1)}) Median ${t.median} | leer ${(t.zero * 100).toFixed(0)} % voll ${(t.full * 100).toFixed(0)} % | Halte ${t.stops.toFixed(0)} (längste Ruhe ${t.longest} J) | Fragen ${t.asks.toFixed(1)}, rechtzeitig ${t.inTime.toFixed(1)} | Kopien ${t.copies.toFixed(1)}, zu spät ${t.late.toFixed(1)} | erste Ankunft/Feuer/Haus ${t.arrive.toFixed(0)}/${t.feuer.toFixed(0)}/${t.haus.toFixed(0)}`);
    if (process.argv.includes('--verbose')) console.log('   ', t.p.join(' '));
  }
}
