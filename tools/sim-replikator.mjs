#!/usr/bin/env node
// Pacing simulation for Replikator (games/replikator, real logic, real offline path).
//   node tools/sim-replikator.mjs [--days 14] [--seed 1] [--fixed] [--no-night] [--visit 180] [--verbose]
// Player: day 7:00-23:00, a visit every 60-150 min of --visit seconds, night 10 h (last visit about 21:00). Between visits only g.tick with offlineNow.
// --fixed: never changes the plan for a barrier (generic modules only). --no-night: the 10 h of the night do not count (what is a night worth?).
import { pathToFileURL } from 'node:url';
import * as L from '../games/replikator/logic.js';
import { TUNE as T } from '../games/replikator/tune.js';
import { rngRoll } from '../engine/kit/rng.js';

const hrs = (t) => (t / 86400).toFixed(2);

/** All Daten back, then level the plan evenly (cheapest level first; useless-in-fight modules last). */
function allocate(g, plan) {
  const s = g.state;
  for (const id of Object.keys(s.mods)) g.refund(id);
  const ids = plan.filter(Boolean);
  for (let n = 0; n < 500 && ids.length; n++) {
    const id = ids.reduce((a, b) => (s.mods[b] < s.mods[a] ? b : a));
    if (!g.levelUp(id)) break;
  }
}
const evalPlan = (g, plan, opt) => { allocate(g, plan); return L.forecast(g.state, plan, { dt: 0.4, ...opt }).score; };
/** Hill climbing over single exchanges. */
export function bestPlan(g, opt = {}, only = null) {
  const s = g.state;
  const n = L.slots(s);
  const own = Object.keys(s.mods).filter((id) => (!only || only.includes(id)) && !['sammler', 'spule'].includes(id));
  let best = s.plan.slice(0, n).map((id) => (id && own.includes(id) ? id : null));
  while (best.length < n) best.push(null);
  let bs = evalPlan(g, best, opt);
  for (let round = 0; round < 4; round++) {
    let better = null;
    for (let i = 0; i < n; i++) for (const id of own) {
      if (best[i] === id) continue;
      const c = best.slice();
      const j = c.indexOf(id);
      if (j >= 0) c[j] = c[i];
      c[i] = id;
      const v = evalPlan(g, c, opt);
      if (v > bs + 1e-6) { bs = v; better = c; }
    }
    if (!better) break;
    best = better;
  }
  allocate(g, best);
  while (best.length < 5) best.push(null);
  s.plan = best;
  return bs;
}

export function runSim({ days = 14, seed = 1, fixed = false, night = true, visit = 180, zones = 8, verbose = false, continuous = false } = {}) {
  const g = L.createReplikator();
  const rng = { seed };
  let t = 0, visits = 0, active = 0;
  const out = { breaks: [], visits: [], nights: [], sectors: [], away: 0 };
  let news = [];
  g.emit = (type, p) => {
    if (type === 'break') { out.breaks.push({ z: p.z, t, active, visits, tries: g.state.tries }); news.push('break'); }
    if (type === 'drop' || type === 'crack') news.push(type);
    if (type === 'break' && verbose) console.log(`  Durchbruch ${p.z} nach ${hrs(t)} Tagen, Besuch ${visits}, aktiv ${(active / 60).toFixed(0)} min, Kopien ${g.state.copies}, Werft ${g.state.werft.atk}/${g.state.werft.hull}, Plan ${g.state.plan.filter(Boolean).map((i) => i + g.state.mods[i])}`);
  };
  const GENERIC = ['bohr', 'platten', 'nano', 'schild', 'ueberlad', 'reson', 'verst'];
  const shop = () => {
    const s = g.state;
    while (s.picks.length) g.pick(s.picks[0][0]);
    const inc = Math.max(L.income(s), 0.5);
    for (let n = 0; n < 60; n++) {
      // machine with the best payback; Werft when machines need more than half an hour to pay back
      let b = -1, pb = Infinity;
      for (let i = 0; i < s.mach.length; i++) if (L.machVisible(s, i)) {
        const left = T.machStep - (s.mach[i] % T.machStep);
        const gain1 = (T.machRate[i] * L.machMult(s.mach[i])) * L.globalMult(s);
        const c = L.machPrice(s, i, 1);
        const cAll = L.machPrice(s, i, left);
        const gainAll = (L.machRate({ ...s, mach: s.mach.map((x, k) => (k === i ? x + left : x)) }, i) - L.machRate(s, i)) * L.globalMult(s);
        const p = Math.min(c / gain1, cAll / gainAll);
        if (p < pb) { pb = p; b = i; }
      }
      const k = s.werft.atk <= s.werft.hull ? 'atk' : 'hull';
      if (pb < 1500 && g.buyMachine(b, 1)) continue;
      if ((pb >= 1500 || L.werftPrice(s, k) < s.matter * 0.25) && g.buyWerft(k)) continue;
      break;
    }
    const gain = L.repGain(s);
    if (!s.fight && gain >= Math.max(4, 0.6 * s.copies)) { while (g.buyWerft('atk') | g.buyWerft('hull')); g.replicate(); news.push('rep'); }
  };
  const doVisit = (secs) => {
    visits++;
    news = [];
    const w0 = g.state.werft.atk + g.state.werft.hull, d0 = g.state.dataTotal, best0 = g.state.zone * 10 + g.state.best;
    let planned = '';
    for (let e = 0; e < secs; e += 0.5) {
      if (e % 2 === 0) shop();
      const s = g.state;
      if (!s.fight && e < secs - 20) {
        const key = [s.zone, s.best > 6, Object.keys(s.mods).length, Math.floor(Math.log(1 + s.dataTotal) * 6)].join();
        if (key !== planned) { bestPlan(g, {}, fixed ? GENERIC : null); planned = key; }
        let z = s.zone;
        if (L.broken(s) >= 4 && !L.forecast(s, s.plan, { dt: 0.4 }).win) for (let q = 1; q < s.zone; q++) if ((s.stars[q] || 0) < T.maxStars && L.forecast(s, s.plan, { z: q, from: 8, grade: (s.stars[q] || 0) + 1, dt: 0.4 }).win) { z = q; news.push('star'); break; }
        g.attack(z);
      } else if (s.fight && L.broken(s) >= 3) {
        if (s.fight.ts > 1) g.command(0);
        if (s.fight.hull < 0.7) g.command(1);
      }
      g.tick(0.5);
      t += 0.5; active += 0.5;
    }
    if (g.state.fight) g.retreat();
    const s = g.state;
    if (s.zone * 10 + s.best > best0) news.push('sector');
    out.visits.push({ t, news, werft: s.werft.atk + s.werft.hull - w0, data: s.dataTotal / Math.max(1, d0) });
  };
  const away = (secs, count = true) => {
    const m0 = g.state.matter;
    if (count) { g.offlineNow = true; for (let r = secs; r > 0; r -= 60) g.tick(Math.min(60, r)); g.offlineNow = false; }
    t += secs;
    return [m0, g.state.matter];
  };
  while (t < days * 86400 && g.state.zone <= zones) {
    let clock = 7 * 3600;
    const day0 = t;
    if (continuous) { doVisit(3600); continue; }
    while (clock < 21 * 3600 && g.state.zone <= zones) {
      const t0 = t;
      doVisit(visit);
      away(3600 + rngRoll(rng) * 5400);
      clock += t - t0;
    }
    const s = g.state;
    const strength = L.stats(s).atk * L.stats(s).hull;
    away(Math.max(0, 86400 - (t - day0)), night);
    out.nights.push({ strength });
    if (verbose) console.log(`Tag ${out.nights.length}: Zone ${s.zone} Sektor ${s.best}, Kopien ${s.copies}, Werft ${s.werft.atk}/${s.werft.hull}, Daten ${s.dataTotal.toFixed(0)}, Materie/s ${L.income(s).toExponential(1)}, Sterne ${L.starCount(s)}`);
  }
  out.game = g; out.t = t; out.active = active;
  return out;
}

/** Target day of each breakthrough for the player above. Every barrier in turn is moved until the median of the seeds hits its day. */
export const TARGETS = [0.1, 0.6, 1.6, 2.8, 4.2, 5.8, 7.5, 9.5, 11.5, 13.5];
export function calibrate(from = 1, seeds = [1, 2, 3], to = T.zone.length) {
  for (let n = from; n <= to; n++) {
    let lo = Math.log10(n > 1 ? T.zone[n - 2] : 0.5), hi = lo + 6;
    T.zone.length = n;
    for (let k = 0; k < 11; k++) {
      const mid = (lo + hi) / 2;
      T.zone[n - 1] = 10 ** mid;
      const ts = seeds.map((seed) => runSim({ days: TARGETS[n - 1] * 1.3 + 0.2, seed, zones: n }).breaks[n - 1]?.t ?? Infinity).sort((a, b) => a - b);
      if (ts[1] < TARGETS[n - 1] * 86400) lo = mid; else hi = mid;
    }
    T.zone[n - 1] = Number((10 ** ((lo + hi) / 2)).toPrecision(3));
    console.log(n, T.zone[n - 1]);
  }
  return T.zone;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv;
  const v = (k, d) => (a.includes('--' + k) ? Number(a[a.indexOf('--' + k) + 1]) : d);
  if (a.includes('--calibrate')) { console.log(JSON.stringify(calibrate(v('from', 1), [1, 2, 3], v('to', 8)))); process.exit(0); }
  const r = runSim({ days: v('days', 14), seed: v('seed', 1), visit: v('visit', 180), zones: v('zones', 8), fixed: a.includes('--fixed'), night: !a.includes('--no-night'), continuous: a.includes('--continuous'), verbose: a.includes('--verbose') });
  console.log('Durchbrüche (Tage): ' + r.breaks.map((b) => hrs(b.t)).join(' ') + ` | aktiv ${(r.active / 3600).toFixed(1)} h | Versuche ${r.game.state.tries}`);
  let gap = 0, mx = 0;
  for (const x of r.visits) { if (x.news.length) gap = 0; else mx = Math.max(mx, ++gap); }
  console.log(`Besuche ${r.visits.length}, mit Neuem ${r.visits.filter((x) => x.news.length).length}, längste Folge ohne ${mx}; Besuche ganz ohne Werftstufe ${r.visits.filter((x) => !x.news.length && !x.werft).length}`);
}
