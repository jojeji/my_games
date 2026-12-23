// Generic, DOM-free game model driven by a declarative definition ("def").
// Subsystems: currencies, tiered generators, upgrades/research, prestige layers,
// milestones, challenges, achievements, story, autobuyers.
// A game provides data plus a few hook functions (see games/replikator-klassik/def.js).
import { D, ZERO, ONE, Decimal } from '../decimal.js';
import { mergeDefaults } from '../save.js';
import { createState } from './state.js';
import { generatorMethods } from './generators.js';
import { upgradeMethods } from './upgrades.js';
import { challengeMethods } from './challenges.js';
import { producerMethods } from './producers.js';
import { spellMethods } from './spells.js';
import { tapMethods } from './tap.js';
import { storyMethods } from './story.js';
import { playlogMethods } from './playlog.js';
import { incomeMethods } from './income.js';
import { forkMethods } from './forks.js';

const byId = (arr = []) => Object.fromEntries(arr.map((x) => [x.id, x]));

export class Game {
  /** @param {object} def game definition */
  constructor(def) {
    this.def = def;
    this.id = def.id;
    this.version = def.version;
    this.migrations = def.migrations || {};
    this.hooks = def.hooks || {};
    this.currencyById = byId(def.currencies);
    this.chainById = byId(def.chains);
    this.producerById = byId(def.producers);
    this.spellById = byId(def.spells);
    this.layerById = byId(def.layers);
    this.upgById = byId(def.upgrades);
    this.chalById = byId(def.challenges);
    this.achById = byId(def.achievements);
    this.msById = byId(def.milestones);
    this.autoById = byId(def.autos);
    this.cache = { mult: {}, own: {}, rate: {}, maxTier: {}, global: {}, prod: {} };
    this.slow = 0;
    this.offlineNow = false; // true while the runtime (or a sim) catches up an absence (engine/core.js simulateOffline)
    this.tickDt = 0; // length of the tick in progress (0 between ticks): lets a time-varying multiplier hook average over the step (large offline steps)
    this.out = () => {}; // event sink, replaced by the runtime (engine/core.js)
    this.state = createState(def);
    this.refresh();
  }

  /* ---------------- lifecycle ---------------- */

  newGame() {
    this.state = createState(this.def);
    this._lastInput = 0;
    this.hook('onNewGame');
    this.refresh();
  }

  serialize() {
    return this.state;
  }

  load(obj) {
    const fresh = createState(this.def);
    const s = mergeDefaults(fresh, obj);
    // tier arrays: keep saved entries, pad if the game got new tiers
    for (const chain of this.def.chains || []) {
      const saved = Array.isArray(obj?.gens?.[chain.id]) ? obj.gens[chain.id] : [];
      s.gens[chain.id] = chain.tiers.map((_, i) => mergeDefaults({ bought: 0, amount: ZERO }, saved[i]));
    }
    for (const p of this.def.producers || []) {
      const saved = Array.isArray(obj?.prod?.[p.id]) ? obj.prod[p.id] : [];
      s.prod[p.id] = p.slots.map((_, i) => mergeDefaults({ n: 0 }, saved[i]));
    }
    this.state = s;
    this.legacyAutos(obj);
    this._lastInput = s.time.played;
    this.hook('onLoad');
    this.refresh();
  }

  /**
   * Saves from before the `seen` flag: autos that are already unlocked keep their on/off state and count as announced;
   * with def.autosStartOff the not-yet-unlocked ones are switched off (they would otherwise start running unannounced).
   */
  legacyAutos(obj) {
    for (const a of this.def.autos || []) {
      const old = obj?.auto?.[a.id];
      if (!old || 'seen' in old) continue;
      const st = this.state.auto[a.id];
      if (this.autoUnlocked(a.id)) st.seen = true;
      else if (this.def.autosStartOff) st.on = false;
    }
  }

  /** Game event: goes into the playtest log, then out to the runtime's bus. */
  emit(type, payload) {
    this.plogEvent(type, payload);
    this.out(type, payload);
  }

  hook(name, ...args) {
    return this.hooks[name] ? this.hooks[name](this, ...args) : undefined;
  }

  offlineCapSeconds() {
    // def.offlineCapSeconds (number): a fixed cap that neither the settings nor upgrades change (Myzel: 3 h)
    if (typeof this.def.offlineCapSeconds === 'number') return this.def.offlineCapSeconds;
    const bonus = this.hooks.offlineCapBonusHours ? this.hooks.offlineCapBonusHours(this) : 0;
    return Math.max(0, (this.state.settings.offlineCapHours + bonus) * 3600);
  }

  /** Compact numbers for the "while you were away" summary. */
  snapshot() {
    const cur = {};
    for (const c of this.def.currencies) cur[c.id] = this.state.cur[c.id].amount;
    const layers = {};
    for (const l of this.def.layers || []) layers[l.id] = this.state.layers[l.id].count;
    return {
      cur,
      layers,
      ach: this.achCount(),
      challenges: this.chDoneCount(),
      income: this.def.currencies.map((c) => this.incomePerSec(c.id)),
    };
  }

  /* ---------------- currencies ---------------- */

  get(id) {
    return this.state.cur[id].amount;
  }

  canAfford(id, amt) {
    return this.state.cur[id].amount.gte(amt);
  }

  /** Earn: counts for run/total statistics (used for prestige gain basis). */
  add(id, amt) {
    const c = this.state.cur[id];
    c.amount = c.amount.add(amt);
    c.run = c.run.add(amt);
    c.total = c.total.add(amt);
    if (c.amount.gt(c.best)) c.best = c.amount;
  }

  /** Give without counting as earned (starting resources, refunds). */
  grant(id, amt) {
    const c = this.state.cur[id];
    c.amount = c.amount.add(amt);
    if (c.amount.gt(c.best)) c.best = c.amount;
  }

  spend(id, amt) {
    const c = this.state.cur[id];
    if (c.amount.lt(amt)) return false;
    c.amount = c.amount.sub(amt);
    if (c.amount.lt(0)) c.amount = ZERO;
    return true;
  }

  /* ---------------- tick ---------------- */

  refresh() {
    this.refreshGenerators();
    if (this.def.producers) this.refreshProducers();
  }

  /** Advance the simulation by dt seconds (real delta time). */
  tick(dt) {
    const s = this.state;
    s.time.played += dt;
    for (const l of this.def.layers || []) s.layers[l.id].runTime += dt;
    this.tickDt = dt;
    this.refresh();
    this.produce(dt);
    if (this.def.producers) this.produceProducers(dt);
    if (this.def.tap) this.tapTick(dt);
    if (this.def.income) this.produceIncome(dt);
    this.hook('onTick', dt);
    // spells count down BEFORE the autos run: an auto-cast then keeps its full duration (after the cast tick the effect starts with the next one);
    // with the large steps of the offline catch-up a cast that is counted down in the same tick would never have an effect
    if (this.def.spells) this.spellsTick(dt);
    this.runAutos(dt);
    this.slow += dt;
    if (this.slow >= 0.25) {
      this.slow = 0;
      this.slowChecks();
    }
    this.tickDt = 0;
  }

  /** Cheap-enough periodic checks: unlocks, milestones, achievements, story, challenge goal. */
  slowChecks() {
    for (const l of this.def.layers || []) {
      const ls = this.state.layers[l.id];
      if (!ls.unlocked) {
        const ok = l.unlockWhen ? l.unlockWhen(this) : this.prestigeGain(l.id).gte(1);
        if (ok) {
          ls.unlocked = true;
          this.emit('layer-unlocked', { id: l.id });
        }
      }
    }
    for (const m of this.def.milestones || []) {
      if (this.state.ms[m.id]) continue;
      const ok = m.cond ? m.cond(this) : this.state.layers[m.layer].count >= m.at;
      if (ok) {
        this.state.ms[m.id] = true;
        this.emit('milestone', { id: m.id, def: m });
      }
    }
    for (const a of this.def.achievements || []) {
      if (this.state.ach[a.id]) continue;
      if (a.cond(this)) {
        this.state.ach[a.id] = this.state.time.played;
        this.emit('achievement', { id: a.id, def: a });
      }
    }
    for (const st of this.def.story || []) {
      if (this.state.story[st.id]) continue;
      if (st.cond(this)) {
        this.state.story[st.id] = this.state.time.played;
        this.emit('story', { id: st.id, def: st });
      }
    }
    for (const a of this.def.autos || []) {
      const st = this.state.auto[a.id];
      if (!st.seen && this.autoUnlocked(a.id)) {
        st.seen = true;
        this.emit('auto-unlocked', { id: a.id, def: a });
      }
    }
    this.chCheckGoal();
  }

  /* ---------------- prestige layers ---------------- */

  layerUnlocked(id) {
    const ls = this.state.layers[id];
    return ls.unlocked || ls.count > 0;
  }

  /** Metric the layer's gain is computed from (run total of its basis currency). */
  prestigeBasis(id) {
    const l = this.layerById[id];
    return l.basisFn ? D(l.basisFn(this)) : this.state.cur[l.basis].run; // basisFn(g): a game-computed basis (e.g. "H earned since the last reset of this row")
  }

  prestigeMult(id) {
    const l = this.layerById[id];
    return l.mult ? D(l.mult(this)) : ONE;
  }

  /**
   * Power-law gain: floor(mult * (basis / threshold) ^ exp), 0 below the threshold.
   * Optional formula.softcap = { at, pow }: above `at` the gain only grows with exponent `pow`.
   * Optional layer.postMult(g) -> number|Decimal: a factor applied AFTER the softcap (so the softcap cannot flatten it).
   */
  prestigeGain(id) {
    const l = this.layerById[id];
    if (l.static) return this.staticGain(id);
    const b = this.prestigeBasis(id);
    const f = l.formula;
    const exp = typeof f.exp === 'function' ? f.exp(this) : f.exp;
    const th = this.prestigeThreshold(id);
    if (b.lt(th)) return ZERO;
    let raw = b.div(th).pow(exp).mul(this.prestigeMult(id));
    const sc = this.prestigeSoftcap(id);
    if (sc && raw.gt(sc.at)) raw = D(sc.at).mul(raw.div(sc.at).pow(sc.pow));
    if (l.postMult) raw = raw.mul(l.postMult(this));
    return raw.lt(1) ? ZERO : raw.floor();
  }

  /** formula.softcap = { at, pow } (each may be a function of the game). */
  prestigeSoftcap(id) {
    const sc = this.layerById[id].formula.softcap;
    if (!sc) return null;
    return { at: typeof sc.at === 'function' ? sc.at(this) : sc.at, pow: typeof sc.pow === 'function' ? sc.pow(this) : sc.pow };
  }

  /** formula.threshold may be a number or a function of the game (e.g. depends on the current era). */
  prestigeThreshold(id) {
    const l = this.layerById[id];
    if (l.static) return this.staticCost(id, this.state.layers[id].units);
    const t = l.formula.threshold;
    return D(typeof t === 'function' ? t(this) : t);
  }

  /**
   * STATIC layers (l.static = { base, grow } or { cost(k, g) }): every unit costs `base * grow^k` of the basis amount (k = units owned so far,
   * `state.layers[id].units`); a prestige pays for as many units as the basis affords at once (gain = units, "max" mode). Units are never
   * spent (upgrades spend the currency, the cost scale and effects use `units`) and are wiped by a reset of a higher row.
   */
  staticCost(id, k) {
    const st = this.layerById[id].static;
    if (st.cost) return D(st.cost(k, this));
    const base = typeof st.base === 'function' ? st.base(this) : st.base;
    const grow = typeof st.grow === 'function' ? st.grow(this) : st.grow;
    return D(base).mul(D(grow).pow(Math.pow(k, st.exp ?? 1))); // static.exp > 1 makes the climb steeper and steeper
  }

  staticGain(id) {
    const l = this.layerById[id];
    const st = l.static;
    const k = this.state.layers[id].units;
    const b = this.prestigeBasis(id);
    const c0 = this.staticCost(id, k);
    if (b.lt(c0)) return ZERO;
    let n = 1;
    if (!st.cost) {
      // units affordable at once: the largest index j with cost(j) <= basis (the basis is the amount in hand, not a sum), minus the ones owned
      const base = typeof st.base === 'function' ? st.base(this) : st.base;
      const grow = typeof st.grow === 'function' ? st.grow(this) : st.grow;
      const j = Math.pow(Math.max(0, b.div(base).log10() / D(grow).log10() + 1e-9), 1 / (st.exp ?? 1));
      n = Math.max(1, Math.floor(j + 1e-9) + 1 - k);
    } else while (n < 1000 && b.gte(this.staticCost(id, k + n))) n++;
    if (st.maxGain) n = Math.min(n, st.maxGain(this));
    return D(n);
  }

  /** Basis value at which the gain would reach `gain` (inverse of the formula). */
  prestigeBasisFor(id, gain) {
    const l = this.layerById[id];
    if (l.static) return this.staticCost(id, this.state.layers[id].units + Math.max(0, Math.round(D(gain).toNumber()) - 1));
    const f = l.formula;
    const exp = typeof f.exp === 'function' ? f.exp(this) : f.exp;
    let want = D(gain);
    if (l.postMult) want = want.div(l.postMult(this));
    const sc = this.prestigeSoftcap(id);
    if (sc && want.gt(sc.at)) want = D(sc.at).mul(want.div(sc.at).pow(1 / sc.pow));
    return this.prestigeThreshold(id).mul(want.div(this.prestigeMult(id)).pow(1 / exp));
  }

  /** Challenge restrictions: layers at or above the challenge's reset layer are locked. */
  prestigeBlocked(id) {
    const c = this.chActive();
    return !!c && this.layerById[id].layer >= c.resetLayer;
  }

  canPrestige(id) {
    const l = this.layerById[id];
    return this.layerUnlocked(id) && !this.prestigeBlocked(id) && (!l.available || !!l.available(this)) && this.prestigeGain(id).gte(1);
  }

  /**
   * Wipe everything belonging to layers below `layerIdx`: currencies, generators,
   * non-kept upgrades and the run timers. Does NOT award anything.
   */
  resetBelow(layerIdx) {
    const s = this.state;
    for (const c of this.def.currencies) {
      if (c.layer < layerIdx) {
        const start = D(c.start ?? 0);
        s.cur[c.id] = { ...s.cur[c.id], amount: start, run: ZERO };
        if (start.gt(s.cur[c.id].best)) s.cur[c.id].best = start;
      }
    }
    for (const chain of this.def.chains || []) {
      if ((chain.layer ?? 0) < layerIdx) s.gens[chain.id] = chain.tiers.map(() => ({ bought: 0, amount: ZERO }));
    }
    for (const p of this.def.producers || []) {
      if ((p.layer ?? 0) < layerIdx) s.prod[p.id] = p.slots.map(() => ({ n: 0 }));
    }
    for (const u of this.def.upgrades) {
      if (u.layer < layerIdx && this.upgLevel(u.id) > 0) {
        if (!(u.keep && u.keep(this, layerIdx))) delete s.upg[u.id];
      }
    }
    for (const l of this.def.layers || []) {
      if (l.layer < layerIdx) {
        s.layers[l.id].runTime = 0;
        if (l.static) s.layers[l.id].units = 0;
      }
    }
    for (const a of this.def.autos || []) s.auto[a.id].t = 0;
  }

  /**
   * Perform a prestige reset of the given layer.
   * @returns {Decimal|false} gain on success
   */
  prestige(id) {
    if (!this.canPrestige(id)) return false;
    const l = this.layerById[id];
    const ls = this.state.layers[id];
    const gain = this.prestigeGain(id);
    this.hook('beforePrestige', id, gain); // the state before the reset (a game can record what the run earned)
    ls.count += 1;
    ls.lastGain = gain;
    ls.lastTime = ls.runTime;
    if (!ls.fastest || ls.runTime < ls.fastest) ls.fastest = ls.runTime;
    if (gain.gt(ls.bestGain)) ls.bestGain = gain;
    if (!l.noReset) this.resetBelow(l.layer); // layer.noReset: a prestige that only awards (a goal layer, e.g. Myzel's Hexenring)
    ls.runTime = 0;
    if (l.static) ls.units += gain.toNumber();
    this.add(l.currency, gain);
    if (!l.noReset) this.hook('afterReset', l.layer);
    this.hook('onPrestige', id, gain); // after the reward is in (afterReset runs for any reset of the row, e.g. challenges, without a gain)
    this.refresh();
    this.emit('prestige', { id, gain });
    return gain;
  }

  /* ---------------- milestones / achievements ---------------- */

  hasMs(id) {
    return !!this.state.ms[id];
  }

  hasAch(id) {
    return !!this.state.ach[id];
  }

  achCount() {
    return Object.keys(this.state.ach).length;
  }

  /* ---------------- autobuyers ---------------- */

  autoUnlocked(id) {
    const a = this.autoById[id];
    return !!a.unlock(this);
  }

  autoActive(id) {
    return this.state.auto[id].on && this.autoUnlocked(id) && !this.rule('noAuto', false);
  }

  runAutos(dt) {
    for (const a of this.def.autos || []) {
      if (!this.autoActive(a.id)) continue;
      const st = this.state.auto[a.id];
      st.t += dt;
      const interval = a.interval ? a.interval(this) : 1;
      if (st.t >= interval) {
        st.t = 0;
        a.run(this, st);
      }
    }
  }
}

/**
 * Build an autobuyer definition for "prestige automatically".
 * Config lives in state.auto[id]: mode 'amount' (gain >= value) | 'mult' (gain >= value * layer currency run total, at least minGain)
 * | 'time' (run time of the layer >= value seconds; enable via `modes: ['time', ...]`).
 * `on`/`mode`/`value` are the defaults a fresh save gets.
 */
export function prestigeAuto({ id, layer, name, desc, unlock, interval, group, where, on = false, mode = 'amount', value = 1, minGain = 1, modes, hold, holdText }) {
  return {
    id,
    name,
    desc,
    where,
    group: group || layer,
    layer,
    kind: 'prestige',
    modes: modes || ['amount', 'mult'],
    unlock,
    interval: interval || (() => 1),
    defaults: { on, mode, value: D(value) },
    // hold(g) -> true: the game wants the run to go on (e.g. a map sector is almost affordable); status(g) says so in the config row
    status: hold ? (g) => (hold(g) && g.prestigeGain(layer).gte(1) ? holdText || 'Wartet.' : '') : undefined,
    run(g, st) {
      const gain = g.prestigeGain(layer);
      if (gain.lt(1) || g.prestigeBlocked(layer)) return;
      if (hold && hold(g)) return;
      const l = g.layerById[layer];
      if (st.mode === 'time') {
        if (g.state.layers[layer].runTime >= Number(st.value.toString())) g.prestige(layer);
        return;
      }
      const need = st.mode === 'mult' ? g.state.cur[l.currency].run.mul(st.value).max(minGain) : D(st.value);
      if (gain.gte(need)) g.prestige(layer);
    },
  };
}

Object.assign(Game.prototype, generatorMethods, upgradeMethods, challengeMethods, producerMethods, spellMethods, tapMethods, storyMethods, playlogMethods, incomeMethods, forkMethods);

export { Decimal };
