#!/usr/bin/env node
// Hinter der Kimm: simulierte Spieler. Sie sehen nur, was auch die Oberfläche zeigt.
//   node tools/sim-kimm.mjs [--seeds 100] [--from 1] [--trace] [--asks]
//   list = tut genau, was die Liste vorschlägt; plan = sieht zwei Schiffe voraus, wählt Wesen passend; random = baut wahllos
import { fileURLToPath } from 'node:url';
import { TUNE as T } from '../games/kimm/tune.js';
import * as L from '../games/kimm/logic.js';
import { rngPick, rngRoll } from '../engine/kit/rng.js';

const TECH_ORDER = ['bohrer', 'container', 'waende', 'bau', 'terrassen', 'schmelz', 'linse', 'kopf', 'antrieb'];

export function play(seed, { mode = 'plan', asks = null, trace = false, calm = false, far = true, horizon = 3, lead = 9, traits = true, sky = null, level = 0 } = {}) {
  const g = L.createGame(seed, { calm, sky, level }), rng = { seed: seed + 77 };
  const st = { idle: 0, sysYears: 0, builds: 0, stops: 0, longest: 0, waited: 0, missTips: 0, first: {} };
  let quiet = 0;
  const log = (...a) => { if (trace) console.log(String(g.year).padStart(4), ...a); };
  const trait = (to) => {
    if (mode !== 'plan' || !traits) return g.cand[0];
    const life = g.stars[to].life, pref = life ? ['fuersorglich', 'gruendlich', 'neugierig', 'fernweh', 'eigensinnig'] : ['gruendlich', 'fernweh', 'eigensinnig', 'neugierig', 'fuersorglich'];
    return g.cand.slice().sort((a, b) => pref.indexOf(a) - pref.indexOf(b))[0];
  };
  const doTip = (t) => {
    if (!t || t.wait != null) return false;
    if (t.swap) L.clear(g, t.star, t.slot);
    if (t.to != null) { const r = L.send(g, t.to, trait(t.to)); if (r === 'ok') log('Kopie nach', g.stars[t.to].name, g.stars[t.to].b.join('/')); return r; }
    const r = L.build(g, t.star, t.slot, t.b);
    if (r === 'ok') { st.builds++; log('baut', t.b, t.lv, 'bei', g.stars[t.star].name, `(${Math.round(g.ore)} Erz)`); }
    return r;
  };
  const act = () => {
    if (mode === 'random') {
      for (let i = 0; i < 6; i++) {
        const o = [];
        for (const s of Object.values(g.sys)) s.slots.forEach((_, q) => { for (const c of L.choices(g, s, q)) if (!c.no && c.cost <= g.ore) o.push(() => L.build(g, s.id, q, c.b)); });
        for (const s of g.stars) if (g.seen[s.id]) for (const x of L.origins(g, s.id).slice(0, 1)) if (x.cost <= g.ore) o.push(() => L.send(g, s.id, g.cand[0]));
        if (!o.length || rngRoll(rng) < 0.3) return;
        rngPick(rng, o)(); st.builds++;
      }
      return;
    }
    if (g.wants.length) return;
    for (let i = 0; i < 12; i++) {
      const next = L.tasks(g);
      if (!next) break;
      let l = next.lines.filter((x) => x.state === 'miss');
      if (mode === 'plan') {
        // Erz früh, dann die nächsten Schiffe mitplanen
        const left = (next.ship.until ?? next.ship.at) - g.year, ore = l.find((x) => x.k === 'ore');
        if (ore && left > lead) l = [ore, ...l.filter((x) => x !== ore)];
        let extra = 0;
        for (const h of g.ships.filter((x) => x.state === 'far' && x.id > next.ship.id).slice(0, horizon)) { if (l.length) break; extra += h.n; l = L.tasks(g, extra).lines.filter((x) => x.state === 'miss'); }
      }
      if (!l.length) break;
      let done = false;
      for (const x of l) { const r = doTip(x.tip); if (r === 'ok') { done = true; break; } if (r === 'want') { done = false; break; } }
      if (!done) break;
    }
    // Horchposten und letzter Flug
    if (far && mode === 'plan' && !g.wants.length && g.year > 28) {
      for (const x of Object.values(g.sys)) if (g.stars[x.id].klopf && x.horch == null && g.ore >= T.horchCost + 20) L.listen(g, x.id);
      if (g.far && g.far.sent == null) L.sendFar(g);
    }
  };
  const ship = () => {
    for (const h of g.ships) {
      if (h.state !== 'dock') continue;
      let guard = 0;
      while (h.n && guard++ < 9) {
        const w = Object.values(g.sys).filter((s) => g.stars[s.id].life).map((s) => ({ s, k: L.hostMax(g, s.id, h.n), w: h.wish && L.wishOk(g, h, s.id) ? 1 : 0 })).filter((x) => x.k && (h.wish !== 'eins' || x.k >= h.all)).sort((a, b) => (mode === 'plan' ? b.w - a.w : 0) || b.k - a.k)[0];
        if (!w || !L.settle(g, h.id, w.s.id, w.k)) break;
        log(`  ${w.k}k nach ${g.stars[w.s.id].name}, Rest ${h.n}`);
      }
    }
  };
  while (!g.done && g.year < 260) {
    for (const a of g.asks) if (a.opt == null) { const o = asks?.[a.ask] ?? (mode === 'random' ? 0 : { matten: 1, wrack: 1, allein: 0, ader: 1, flare: 1, kometen: 0, hoehle: 0, garten: 0, turm: 1, kinder: 0 }[a.ask]); if (!L.answer(g, a.id, o)) { const free = 1 - o; if (L.askCost(a.ask, free) <= g.ore && !asks) L.answer(g, a.id, free); } }
    if (g.pick) L.pickTech(g, mode === 'random' ? g.pick[0] : TECH_ORDER.find((t) => g.pick.includes(t)));
    act(); ship();
    const got = L.step(g);
    for (const e of got) if (e.kind === 'started') { if (e.star != null) st.builds++; log('spart fertig:', e.b || 'Kopie', 'bei', g.stars[e.star ?? e.to]?.name); }
    for (const e of got) if (['gone', 'ship', 'land', 'settled', 'idea', 'klopf', 'far'].includes(e.kind)) { log('  *', e.kind, e.star != null ? g.stars[e.star]?.name : '', e.k || e.n || ''); st.first[e.kind] ??= g.year; }
    quiet++;
    if (got.some((e) => ['land', 'ship', 'settled', 'idea', 'ask', 'klopf', 'gone', 'far'].includes(e.kind))) { st.stops++; st.longest = Math.max(st.longest, quiet); quiet = 0; }
    for (const s of Object.values(g.sys)) { st.sysYears++; if (!s.queue.length) st.idle++; }
  }
  return { g, st, people: g.done?.people ?? g.housed, rank: g.done?.rank ?? 0 };
}

export function table(opts, seeds, from = 1) {
  const r = Array.from({ length: seeds }, (_, i) => play(from + i, opts)), avg = (f) => r.reduce((a, x) => a + f(x), 0) / r.length;
  const p = r.map((x) => x.people).sort((a, b) => a - b);
  return { r, p, mean: avg((x) => x.people), min: p[0], rank: [1, 2, 3].map((k) => avg((x) => (x.rank >= k ? 1 : 0))), stops: avg((x) => x.st.stops), longest: Math.max(...r.map((x) => x.st.longest)), builds: avg((x) => x.st.builds), copies: avg((x) => Object.keys(x.g.sys).length - 1), techs: avg((x) => Object.keys(x.g.techs).length), ore: avg((x) => x.g.ore), end: avg((x) => x.g.year), far: avg((x) => (x.g.far?.sent != null ? 1 : 0)), left: avg((x) => x.g.left || 0), missed: T.ships.map((_, i) => avg((x) => (x.g.ships[i].state === 'gone' ? 1 : 0))), firstSettled: Math.max(...r.map((x) => x.st.first.settled ?? 999)) };
}
/** Obergrenze: das beste Ergebnis aus mehreren Spielstilen auf derselben Karte. Zeigt, wie viel Luft über der Liste ist. */
export function best(seed) {
  const keep = [T.oreBase, T.oreGrow];
  let b = null;
  for (const oreBase of [4, 7, 10, 14]) for (const horizon of [0, 1, 3]) for (const lead of [4, 12]) for (const traits of [true, false]) {
    T.oreBase = oreBase;
    const x = play(seed, { horizon, lead, traits });
    if (!b || x.people > b.people) b = x;
  }
  [T.oreBase, T.oreGrow] = keep;
  return b;
}
const pct = (x) => (x * 100).toFixed(0) + ' %';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : Number(process.argv[i + 1]); };
  if (process.env.TUNE_OVERRIDE) Object.assign(T, JSON.parse(process.env.TUNE_OVERRIDE));
  const seeds = arg('--seeds', 100), from = arg('--from', 1), mode = process.argv.includes('--list') ? 'list' : 'plan';
  if (process.argv.includes('--trace')) { const x = play(from, { trace: true, mode }); console.log(x.people, 'Tausend, Rang', x.rank, 'Jahr', x.g.year, 'Erz', Math.round(x.g.ore)); process.exit(0); }
  if (process.argv.includes('--asks')) {
    for (const id of ['matten', 'wrack', 'allein', 'ader', 'flare', 'kometen', 'hoehle', 'garten', 'turm', 'kinder']) {
      const v = [0, 1].map((k) => table({ mode, asks: { [id]: k } }, seeds, from));
      console.log(id.padEnd(9), v.map((t, i) => `Wahl ${i + 1}: ${t.mean.toFixed(2)} (Rang 3 ${pct(t.rank[2])})`).join('   '));
    }
    process.exit(0);
  }
  if (process.argv.includes('--best')) { const r = Array.from({ length: seeds }, (_, i) => best(from + i)); console.log('beste Spielweise', (r.reduce((a, x) => a + x.people, 0) / seeds).toFixed(1), 'min', Math.min(...r.map((x) => x.people)), 'Rang 3', pct(r.filter((x) => x.rank > 2).length / seeds), 'alle 28', pct(r.filter((x) => x.people >= T.ships.reduce((a, s) => a + s.n, 0) + T.guest.n).length / seeds)); process.exit(0); }
  for (const m of ['list', 'plan', 'random']) {
    const t = table({ mode: m, sky: process.argv.includes('--sky') ? process.argv[process.argv.indexOf('--sky') + 1] : null, level: arg('--level', 0) }, seeds, from);
    console.log(`${m.padEnd(7)} Leute Ø ${t.mean.toFixed(1)} min ${t.min} | Rang 1/2/3 ${t.rank.map(pct).join(' / ')} | Halte ${t.stops.toFixed(0)}, längste Ruhe ${t.longest} J | Bauten ${t.builds.toFixed(0)}, Kopien ${t.copies.toFixed(1)}, Techniken ${t.techs.toFixed(1)} | Erz übrig ${t.ore.toFixed(0)}, Ende Jahr ${t.end.toFixed(0)}, letzter Flug ${pct(t.far)} | erstes Schiff spätestens ${t.firstSettled}\n        weggezogen ${t.left.toFixed(1)}, verpasst je Schiff ${t.missed.map(pct).join(' ')}`);
  }
}
