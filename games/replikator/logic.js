// Replikator - rules (DOM-free, deterministic, plain numbers). Spec and measurements: docs/replikator.md
//  Fabrik (Materie) -> Werft (permanent fleet levels) -> Vorstoß (live fight through 10 sectors, the 10th is the barrier) -> Daten -> module levels.
//  A breakthrough only ever happens in a live fight: while the game is closed the machines run and tanks fill, nothing is bought, reset or unlocked.
import { TUNE as T } from './tune.js';
import { MACHINES, MODULES, MOD, ZONES, DEEP, TRAITS } from './data.js';
import { rngNext } from '../../engine/kit/rng.js';
import { mergeDefaults } from '../../engine/save.js';

export const SAVE_ID = 'replikator2'; // the classic game keeps its own save under 'replikator'
export const VERSION = 1;
const BAR = 10;

export const freshState = (now = Date.now()) => ({
  time: { played: 0, offline: 0, created: now },
  matter: T.startMatter, runMatter: 0, totalMatter: 0,
  mach: MACHINES.map(() => 0),
  werft: { atk: 0, hull: 0 },
  copies: 0, reps: 0,
  crack: 0, // quarters of the current barrier broken so far (Risse)
  zone: 1, best: 0, // zone being attacked, highest sector cleared in it
  data: 0, dataTotal: 0,
  tank: 3, tankT: 0,
  mods: { bohr: 1, platten: 1, sammler: 1 }, // owned modules -> level
  xp: {},
  plan: ['bohr', 'platten', null, null, null],
  plans: [null, null, null],
  picks: [], // [[a, b]] open choices of a module after a breakthrough
  stars: {}, // zone -> 1..maxStars
  tries: 0, wins: 0,
  fight: null,
  auto: { mach: true }, fast: false,
  seen: { log: 0 },
  settings: { notation: 'standard', autosave: 10, confirm: {} },
});

/* ---------------- zones ---------------- */
const TKEYS = Object.keys(TRAITS).filter((k) => k !== 'none');
export function zoneInfo(z) {
  if (z <= ZONES.length) return { ...ZONES[z - 1], n: z };
  // the deep: two different traits per zone from a fixed sequence, the same for everybody
  const [a, s] = rngNext(z * 7919);
  const [b] = rngNext(s);
  const i = Math.floor(a * TKEYS.length);
  const j = (i + 1 + Math.floor(b * (TKEYS.length - 1))) % TKEYS.length;
  return { n: z, name: `${DEEP[z % DEEP.length]} ${z - ZONES.length}`, trait: [TKEYS[i], TKEYS[j]], drop: null, pick: null };
}
export const zoneStr = (z) => (z <= T.zone.length ? T.zone[z - 1] : T.zone.at(-1) * Math.pow(T.zoneNext, z - T.zone.length));
export const traitsOf = (z, grade = 0) => {
  const t = zoneInfo(z).trait.filter((x) => x !== 'none');
  if (grade > 0) { // a repeated barrier adds a second trait
    const extra = TKEYS[(z * 3 + grade) % TKEYS.length];
    if (!t.includes(extra)) t.push(extra);
  }
  return t;
};
/** Resistance and damage per second of sector i. The sectors climb (geometrically) from below the last barrier to this one: a sprint first, then the wall (sector 10). */
export function enemy(z, i, grade = 0) {
  const bar = zoneStr(z) * (grade ? Math.pow(T.gradeStep, grade) : 1);
  const lo = z > 1 ? zoneStr(z - 1) * T.secStart : T.secFirst * zoneStr(1);
  const s = i >= BAR ? bar : lo * Math.pow(Math.max(1, bar / lo), (T.secTop * (i - 1)) / (BAR - 2));
  return { e: T.secE * s, d: T.secD * Math.pow(s, T.zoneD) };
}

/* ---------------- modules -> fleet ---------------- */
const sat = (q) => 1 - 1 / (1 + 1.5 * q);
export const broken = (s) => s.zone - 1; // number of breakthroughs
export const slots = (s) => (broken(s) >= 5 ? 5 : broken(s) >= 3 ? 4 : broken(s) >= 1 ? 3 : 2);
export const levelPower = (l) => Math.pow(T.lvlPow, l - 1);
const masteryOf = (xp) => Math.floor(Math.log2((xp || 0) / T.masterXp + 1));
export const mastery = (s, id) => (broken(s) >= 5 ? masteryOf(s.xp[id]) : 0);
export const starCount = (s) => Object.values(s.stars).reduce((a, b) => a + b, 0);
export const fleetBonus = (s) => (1 + T.starFleet * starCount(s)) * (1 + T.masterFleet * Object.keys(s.xp).reduce((a, id) => a + mastery(s, id), 0)) * Math.pow(T.breakAtk, broken(s));

/** Fleet values of a plan. `off` = slot index switched off by a Störfeld. */
export function stats(s, plan = s.plan, off = -1) {
  const p = plan.slice(0, slots(s));
  const lv = (id) => levelPower(s.mods[id] || 1);
  const q = {};
  p.forEach((id, i) => {
    if (!id || i === off) return;
    let v = lv(id);
    for (const k of [i - 1, i + 1]) if (id !== 'verst' && p[k] === 'verst' && k !== off) v *= 1 + 0.45 * Math.pow(1.04, (s.mods.verst || 1) - 1);
    q[id] = v;
  });
  const g = (id) => q[id] || 0;
  const f = fleetBonus(s);
  return {
    atk: T.atk0 * f * Math.pow(T.werftPow, s.werft.atk) * (1 + 0.65 * g('bohr')) * (1 + 0.32 * (g('ramm') + g('kette') + g('zersetz') + g('licht'))),
    hull: T.hull0 * f * Math.pow(T.werftPow, s.werft.hull) * (1 + 0.9 * g('platten')) * (1 + 0.35 * g('abschirm')) * (1 + 0.2 * g('ablenk')),
    wucht: sat(g('ramm')), streu: sat(g('kette')), schirm: sat(g('abschirm')), lenk: sat(g('ablenk')), zers: sat(g('zersetz')), licht: sat(g('licht')),
    heal: g('nano') ? Math.min(0.06, 0.012 * Math.pow(g('nano'), 0.6)) : 0,
    burst: 1.6 * g('ueberlad'), ramp: 0.035 * g('reson'), shield: 0.24 * g('schild'), revive: g('reserve') ? 0.3 + 0.7 * sat(g('reserve') / 3) : 0,
    dmg: 1 / (1 + 0.22 * g('ablenk')), data: 1 + 0.4 * g('spule'), loot: 1 + 1 * g('sammler'),
  };
}

/* ---------------- fight ---------------- */
export function newFight(s, z, from, grade = 0, plan = s.plan) {
  const f = { z, grade, i: from, plan: plan.slice(), t: 0, ts: 0, hull: 1, sh: 0, e: 0, rev: false, cd: [0, 0], fly: 0, cleared: 0, tank: false, got: 0, loot: 0, over: null };
  enter(s, f);
  return f;
}
const offSlot = (f) => (f.i >= BAR && traitsOf(f.z, f.grade).includes('stoer') ? 0 : -1);
function enter(s, f) {
  f.ts = 0;
  f.fly = T.fly;
  f.e = 1;
  f.sh = stats(s, f.plan, offSlot(f)).shield;
}
/** One step of the fight. hull / shield are shares of the full hull, e is the share of resistance left. Pure apart from `f`. Returns 'sector' | 'lost' | null. */
export function fightStep(s, f, dt, st = stats(s, f.plan, offSlot(f))) {
  if (f.fly > 0) { // approach: nobody shoots, the fleet repairs nothing
    f.fly -= dt;
    return null;
  }
  const tr = traitsOf(f.z, f.grade);
  const bar = f.i >= BAR;
  const p = bar ? 1 : T.soft;
  const en = enemy(f.z, f.i, f.grade);
  const has = (k) => tr.includes(k);
  let a = st.atk * (1 + st.ramp * f.t);
  if (st.burst) a *= f.ts < 6 ? 1 + st.burst : 0.75;
  if (has('panzer')) a *= 1 - p * 0.78 * (1 - st.wucht);
  if (has('schwarm')) a *= 1 - p * 0.78 * (1 - st.streu);
  if (has('dunkel') && f.ts < 8) a *= 1 - p * 0.92 * (1 - st.licht);
  let d = en.d * st.dmg;
  if (has('strahl')) d *= 1 + p * 0.28 * f.ts * (1 - st.schirm);
  if (has('spiegel')) d *= 1 + p * 2.6 * (1 - st.lenk);
  if (f.ts > T.rage) d *= Math.pow(2, (f.ts - T.rage) / 5);
  const healE = has('regen') ? p * 0.05 * (1 - st.zers) : 0;
  f.e -= ((a / en.e) - (f.e < 1 ? healE : 0)) * dt;
  if (f.e > 1) f.e = 1;
  let hit = (d / st.hull) * dt;
  const ab = Math.min(f.sh, hit);
  f.sh -= ab;
  hit -= ab;
  f.hull = Math.min(1, f.hull - hit + st.heal * dt);
  f.t += dt;
  f.ts += dt;
  f.cd[0] = Math.max(0, f.cd[0] - dt);
  f.cd[1] = Math.max(0, f.cd[1] - dt);
  if (f.e <= 0) {
    f.cleared++;
    return 'sector';
  }
  if (f.hull <= 0) {
    if (st.revive && !f.rev) {
      f.rev = true;
      f.hull = st.revive;
      return null;
    }
    return 'lost';
  }
  return null;
}
export function command(s, f, k) {
  if (broken(s) < 3 || f.cd[k] > 0 || f.fly > 0) return false;
  if (k === 0) {
    const st = stats(s, f.plan, offSlot(f));
    // four seconds of attack at once, through the same trait rules
    const keep = { hull: f.hull, sh: f.sh, t: f.t, ts: f.ts, cd: f.cd.slice() };
    const en = f.e;
    const c = { ...f, cd: [0, 0], e: en };
    fightStep({ ...s }, c, 0.001, { ...st, revive: 0 });
    f.e = Math.max(0.0001, en - Math.max(0, en - c.e) * 1000 * T.salve.secs);
    Object.assign(f, keep);
    f.cd[0] = T.salve.cd;
  } else {
    f.hull = Math.min(1, f.hull + T.repair.frac);
    f.cd[1] = T.repair.cd;
  }
  return true;
}
/** Forecast without side effects: how far does this plan get? (the sim's player and tests use it; the game never shows it) */
export function forecast(s, plan, { z = s.zone, from = startSector(s), grade = 0, cmds = true, dt = 0.2 } = {}) {
  const f = newFight(s, z, from, grade, plan);
  let st = stats(s, plan, offSlot(f));
  for (let n = 0; n < 6000; n++) {
    const r = fightStep(s, f, dt, st);
    if (cmds && !r && broken(s) >= 3) {
      if (f.cd[0] <= 0 && f.ts > 1) command(s, f, 0);
      if (f.cd[1] <= 0 && f.hull < 0.7) command(s, f, 1);
    }
    if (r === 'lost') return { win: false, at: f.i - 1, left: f.e, t: f.t, score: f.i - f.e };
    if (r === 'sector') {
      if (f.i >= BAR) return { win: true, at: BAR, left: 0, t: f.t, score: BAR + 1 + f.hull };
      f.i++;
      enter(s, f);
      st = stats(s, plan, offSlot(f));
    }
  }
  return { win: false, at: f.i - 1, left: f.e, t: f.t, score: f.i - f.e };
}
export const startSector = (s) => Math.max(1, Math.min(BAR - 1, s.best + 1 - T.lead));

/** What holds the fleet back at the barrier of zone z (`bar`) or in its sectors (half the trait): shares for the report after a lost attempt. */
export function diagnosis(s, plan, z, grade = 0, bar = true) {
  const st = stats(s, plan, bar && traitsOf(z, grade).includes('stoer') ? 0 : -1);
  const out = [];
  const p = bar ? 1 : T.soft;
  const pc = (x) => Math.round(x * 100) + ' %';
  for (const k of traitsOf(z, grade)) {
    if (k === 'panzer') out.push(`Panzerung: ${pc(1 - p * 0.78 * (1 - st.wucht))} deines Angriffs kommen durch.`);
    if (k === 'schwarm') out.push(`Schwarm: ${pc(1 - p * 0.78 * (1 - st.streu))} deines Angriffs treffen.`);
    if (k === 'dunkel') out.push(`Dunkelfeld: anfangs treffen nur ${pc(1 - p * 0.92 * (1 - st.licht))} deines Angriffs.`);
    if (k === 'strahl') out.push(`Strahlung: +${pc(p * 0.28 * (1 - st.schirm))} Schaden pro Sekunde.`);
    if (k === 'spiegel') out.push(`Spiegelhaut: du nimmst das ${(1 + p * 2.6 * (1 - st.lenk)).toFixed(1).replace('.', ',')}-Fache an Schaden.`);
    if (k === 'regen') out.push(`Selbstheilung: ${(p * 5 * (1 - st.zers)).toFixed(1).replace('.', ',')} % pro Sekunde.`);
    if (k === 'stoer' && bar) out.push(plan[0] ? `Störfeld: ${MOD[plan[0]].name} auf Platz 1 war aus.` : 'Störfeld: Platz 1 war leer, gut so.');
  }
  return out;
}

/** Effect of one module at a level (without neighbours), for the cards. */
export function moduleText(id, l) {
  const q = levelPower(l);
  const x = (v) => '×' + (v < 100 ? v.toFixed(2) : v.toFixed(0)).replace('.', ',');
  const pc = (v) => Math.round(v * 100) + ' %';
  switch (id) {
    case 'bohr': return `Angriff ${x(1 + 0.65 * q)}`;
    case 'platten': return `Hülle ${x(1 + 0.9 * q)}`;
    case 'sammler': return `Beute ${x(1 + q)}`;
    case 'nano': return `Heilt ${(100 * Math.min(0.06, 0.012 * Math.pow(q, 0.6))).toFixed(1).replace('.', ',')} % Hülle pro Sekunde`;
    case 'ramm': return `Angriff ${x(1 + 0.32 * q)}, hebt Panzerung zu ${pc(sat(q))} auf`;
    case 'kette': return `Angriff ${x(1 + 0.32 * q)}, hebt Schwarm zu ${pc(sat(q))} auf`;
    case 'zersetz': return `Angriff ${x(1 + 0.32 * q)}, stoppt ${pc(sat(q))} der Heilung`;
    case 'licht': return `Angriff ${x(1 + 0.32 * q)}, hebt Dunkelheit zu ${pc(sat(q))} auf`;
    case 'abschirm': return `Hülle ${x(1 + 0.35 * q)}, hält ${pc(sat(q))} der Strahlung ab`;
    case 'ablenk': return `Schaden ${x(1 / (1 + 0.22 * q))}, Hülle ${x(1 + 0.2 * q)}, ${pc(sat(q))} gegen Spiegel`;
    case 'reserve': return `Neustart mit ${pc(0.3 + 0.7 * sat(q / 3))} Hülle`;
    case 'ueberlad': return `Angriff ${x(1 + 1.6 * q)} für 6 s, danach ×0,75`;
    case 'reson': return `Angriff +${(3.5 * q).toFixed(1).replace('.', ',')} % pro Sekunde`;
    case 'schild': return `Schild ${pc(0.24 * q)} der Hülle pro Sektor`;
    case 'spule': return `Daten ${x(1 + 0.4 * q)}`;
    case 'verst': return `Nachbarn ${x(1 + 0.45 * Math.pow(1.04, l - 1))}`;
    default: return '';
  }
}

/* ---------------- economy ---------------- */
export const machVisible = (s, i) => broken(s) >= T.machZone[i] && (i === 0 || s.mach[i - 1] > 0 || s.mach[i] > 0);
export const machPrice = (s, i, n = 1) => (T.machCost[i] * Math.pow(T.machRatio, s.mach[i]) * (Math.pow(T.machRatio, n) - 1)) / (T.machRatio - 1);
export const machMult = (n) => Math.pow(2, Math.floor(n / T.machStep));
export const globalMult = (s) => (1 + T.copyMult * s.copies) * Math.pow(T.breakMult, broken(s)) * (1 + T.starProd * starCount(s));
export const machRate = (s, i) => s.mach[i] * T.machRate[i] * machMult(s.mach[i]);
export const income = (s) => s.mach.reduce((a, _, i) => a + machRate(s, i), 0) * globalMult(s);
export const machMax = (s, i) => {
  const n = Math.floor(Math.log((s.matter * (T.machRatio - 1)) / (T.machCost[i] * Math.pow(T.machRatio, s.mach[i])) + 1) / Math.log(T.machRatio) + 1e-9);
  return Math.max(0, n);
};
export const werftPrice = (s, k) => T.werftCost * Math.pow(T.werftRatio, s.werft[k]);
export const repGain = (s) => (s.runMatter < T.repAt ? 0 : Math.floor(Math.pow(s.runMatter / T.repAt, T.repExp) * 3));
export const lvlPrice = (l) => Math.ceil(T.lvlCost * Math.pow(T.lvlRatio, l - 1));
export const lvlSpent = (l) => { let n = 0; for (let k = 1; k < l; k++) n += lvlPrice(k); return n; };
export const sectorData = (z, i, grade = 0) => T.data0 * Math.pow(T.dataZone, z - 1) * (0.5 + 0.1 * i) * (i >= BAR ? 3 : 1) * (1 + grade);

/* ---------------- the game object for engine/core.js ---------------- */
export function createReplikator() {
  const g = {
    id: SAVE_ID, version: VERSION, migrations: {},
    def: { title: 'Replikator', layers: [], offlineCapSeconds: T.offlineCap },
    state: freshState(),
    offlineNow: false,
    emit() {},
    newGame() { g.state = freshState(); },
    load(d) {
      g.state = mergeDefaults(freshState(), d);
      if (g.state.fight?.tank) g.state.tank = Math.min(T.tankMax, g.state.tank + 1); // an interrupted attempt costs nothing, the tank comes back
      g.state.fight = null;
    },
    serialize: () => g.state,
    offlineCapSeconds: () => T.offlineCap,
    snapshot: () => ({ matter: g.state.matter, tank: g.state.tank }),

    tick(dt) {
      const s = g.state;
      s.time.played += dt;
      const m = income(s) * dt;
      s.matter += m; s.runMatter += m; s.totalMatter += m;
      if (s.tank < T.tankMax) {
        s.tankT += dt;
        while (s.tankT >= T.tankEvery && s.tank < T.tankMax) { s.tankT -= T.tankEvery; s.tank++; }
        if (s.tank >= T.tankMax) s.tankT = 0;
      }
      if (g.offlineNow) return; // away: machines and tanks only
      if (s.auto.mach && broken(s) >= 2) autoBuy(s);
      if (s.fight) {
        let rem = dt * (s.fast && broken(s) >= 7 ? 2 : 1);
        while (rem > 1e-9 && s.fight) {
          const d = Math.min(0.1, rem);
          rem -= d;
          stepFight(d);
        }
      }
    },

    buyMachine(i, n = 1) {
      const s = g.state;
      n = Math.min(n, machMax(s, i));
      if (n < 1 || !machVisible(s, i)) return false;
      s.matter -= machPrice(s, i, n);
      s.mach[i] += n;
      return true;
    },
    buyWerft(k) {
      const s = g.state;
      const c = werftPrice(s, k);
      if (s.matter < c) return false;
      s.matter -= c;
      s.werft[k]++;
      return true;
    },
    replicate() {
      const s = g.state;
      const n = repGain(s);
      if (broken(s) < 1 || n < 1 || s.fight) return 0;
      s.copies += n; s.reps++;
      s.matter = T.startMatter; s.runMatter = 0;
      s.mach = MACHINES.map(() => 0);
      g.emit('replicate', { n });
      return n;
    },
    levelUp(id) {
      const s = g.state;
      const c = lvlPrice(s.mods[id] || 0);
      if (!s.mods[id] || s.data < c || s.fight) return false;
      s.data -= c;
      s.mods[id]++;
      return true;
    },
    /** Full refund: trying another plan never costs Daten. */
    refund(id) {
      const s = g.state;
      if (!s.mods[id] || s.fight) return 0;
      const n = lvlSpent(s.mods[id]);
      s.mods[id] = 1;
      s.data += n;
      return n;
    },
    setSlot(i, id) {
      const s = g.state;
      if (s.fight || i >= slots(s) || (id && !s.mods[id])) return false;
      const j = id ? s.plan.indexOf(id) : -1;
      if (j >= 0) s.plan[j] = s.plan[i]; // already built in: swap places
      s.plan[i] = id;
      return true;
    },
    savePlan(k) { g.state.plans[k] = g.state.plan.slice(); },
    loadPlan(k) {
      const s = g.state;
      if (s.fight || !s.plans[k]) return false;
      s.plan = s.plans[k].slice();
      return true;
    },
    pick(id) {
      const s = g.state;
      if (!s.picks.length || !s.picks[0].includes(id)) return false;
      s.picks.shift();
      s.mods[id] = 1;
      return true;
    },
    /** Start an attempt; z < zone = a beaten barrier at the next grade. */
    attack(z = g.state.zone) {
      const s = g.state;
      if (s.fight) return false;
      const old = z < s.zone;
      if (z > s.zone || (old && (broken(s) < 4 || (s.stars[z] || 0) >= T.maxStars))) return false;
      s.fight = newFight(s, z, old ? 8 : startSector(s), old ? (s.stars[z] || 0) + 1 : 0);
      if (s.tank >= 1) { s.tank--; s.fight.tank = true; }
      s.tries++;
      return true;
    },
    retreat() { if (g.state.fight) end(false, true); },
    command: (k) => (g.state.fight ? command(g.state, g.state.fight, k) : false),
  };

  function autoBuy(s) {
    // plain helper, not a brain: cheapest visible machine, and it leaves nine tenths of the stock for the Werft and big purchases
    let b = -1;
    for (let i = 0; i < s.mach.length; i++) if (machVisible(s, i) && (b < 0 || machPrice(s, i) < machPrice(s, b))) b = i;
    if (b >= 0 && machPrice(s, b) <= s.matter * 0.1) g.buyMachine(b, 1);
  }

  function stepFight(d) {
    const s = g.state;
    const f = s.fight;
    const r = fightStep(s, f, d);
    if (r === 'sector') sectorDone(s, f);
    else if (r === 'lost') end(false);
  }

  function sectorDone(s, f) {
    const i = f.i;
    const st = stats(s, f.plan);
    const first = !f.grade && f.z === s.zone && i > s.best;
    const data = sectorData(f.z, i, f.grade) * st.data * (f.tank ? T.tankMult : 1) * (first ? T.dataFirst : 1);
    const loot = income(s) * T.lootSecs * (1 + 0.1 * i) * st.loot * (f.tank ? T.tankMult : 1);
    s.data += data; s.dataTotal += data; f.got += data;
    s.matter += loot; s.runMatter += loot; s.totalMatter += loot; f.loot += loot;
    for (const id of f.plan.slice(0, slots(s))) if (id) s.xp[id] = (s.xp[id] || 0) + 1;
    if (first) {
      s.best = i;
      const drop = i === 5 && zoneInfo(f.z).drop;
      if (drop && !s.mods[drop]) { s.mods[drop] = 1; g.emit('drop', { id: drop }); }
    }
    if (i >= BAR) return end(true);
    f.i++;
    enter(s, f);
  }

  function end(win, retreat = false) {
    const s = g.state;
    const f = s.fight;
    s.fight = null;
    const res = { win, plan: f.plan.slice(), first: false, retreat, z: f.z, grade: f.grade, at: f.i, left: Math.max(0, f.e), data: f.got, loot: f.loot, t: f.t, cleared: f.cleared, tank: f.tank };
    // a failed barrier is progress too: every quarter reached for the first time pays Daten
    if (!win && !f.grade && f.i >= BAR && f.z === s.zone) {
      const c = Math.min(3, Math.floor((1 - res.left) * 4));
      if (c > s.crack) {
        res.crack = c;
        res.crackData = (c - s.crack) * T.crackData * sectorData(f.z, BAR);
        s.crack = c;
        s.data += res.crackData; s.dataTotal += res.crackData;
        g.emit('crack', { c });
      }
    }
    if (win && f.grade) s.stars[f.z] = f.grade;
    else if (win) {
      s.wins++;
      const pk = (zoneInfo(f.z).pick || []).filter((id) => !s.mods[id]);
      s.zone++;
      s.best = 0;
      s.crack = 0;
      if (pk.length < 2) { // fill up with whatever is still missing, so that every breakthrough offers something until the collection is complete
        const late = new Set(ZONES.slice(s.zone - 1).map((x) => x.drop));
        for (const m of MODULES) if (pk.length < 2 && !s.mods[m.id] && !pk.includes(m.id) && !late.has(m.id)) pk.push(m.id);
      }
      if (pk.length) s.picks.push(pk);
      s.tank = T.tankMax;
      g.emit('break', { n: s.zone - 1, z: f.z });
    }
    g.last = res;
    g.emit('fight-end', res);
  }
  return g;
}
export { BAR, MOD };
