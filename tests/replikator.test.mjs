import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../games/replikator/logic.js';
import { TUNE as T } from '../games/replikator/tune.js';
import { MODULES, ZONES, TRAITS, MOD, LOG, UNLOCKS } from '../games/replikator/data.js';
import { createRuntime } from '../engine/core.js';
import { createStorage } from '../engine/save.js';

const game = (patch = {}) => { const g = L.createReplikator(); Object.assign(g.state, patch); return g; };
const run = (g, secs) => { for (let t = 0; t < secs && g.state.fight; t += 0.1) g.tick(0.1); };
const strong = { atk: 40, hull: 40 };

test('content: every module is obtainable, every counter exists, texts are complete', () => {
  const got = new Set(['bohr', 'platten', 'sammler', ...ZONES.flatMap((z) => [z.drop, ...z.pick])]);
  for (const m of MODULES) {
    assert.ok(got.has(m.id), m.id);
    assert.ok(L.moduleText(m.id, 5).length > 4, m.id);
  }
  for (const z of ZONES) for (const t of z.trait) assert.ok(TRAITS[t]);
  for (const t of Object.values(TRAITS)) if (t.counter) assert.ok(MOD[t.counter]);
  assert.equal(LOG.length, ZONES.length + 1);
  assert.equal(Object.keys(UNLOCKS).length, ZONES.length);
});

test('away: machines and tanks run, nothing is bought, fought or unlocked', () => {
  const g = game({ zone: 4, best: 9, werft: strong, tank: 0 });
  g.state.mach[0] = 50;
  g.attack();
  const before = structuredClone(g.state);
  g.offlineNow = true;
  for (let i = 0; i < 600; i++) g.tick(60);
  const s = g.state;
  assert.ok(s.matter > before.matter);
  assert.equal(s.tank, T.tankMax);
  for (const k of ['mach', 'werft', 'zone', 'best', 'data', 'copies', 'mods', 'fight']) assert.deepEqual(s[k], before[k], k);
});

test('ten hours away are linear: twice the time, twice the Materie', () => {
  const earn = (h) => { const g = game(); g.state.mach = [60, 40, 20, 0, 0, 0, 0, 0]; g.offlineNow = true; for (let i = 0; i < h * 60; i++) g.tick(60); return g.state.totalMatter; };
  assert.ok(Math.abs(earn(10) / earn(5) - 2) < 1e-6);
});

test('a breakthrough opens the next zone, pays once and offers a module', () => {
  const g = game({ werft: strong, best: 9 });
  assert.ok(g.attack());
  assert.equal(g.attack(), false, 'one attempt at a time');
  run(g, 300);
  assert.equal(g.state.zone, 2);
  assert.equal(g.state.best, 0);
  assert.equal(g.state.picks.length, 1);
  assert.equal(L.slots(g.state), 3);
  assert.ok(!g.pick('verst'));
  assert.ok(g.pick('spule'));
  assert.equal(g.state.mods.spule, 1);
});

test('a lost barrier leaves cracks, each paid only once', () => {
  const g = game({ best: 9, werft: { atk: 14, hull: 14 } });
  g.attack();
  g.state.fight.i = 10; g.state.fight.e = 0.45; g.state.fight.fly = 0; g.state.fight.hull = 1e-6;
  run(g, 5);
  assert.equal(g.state.crack, 2);
  const d = g.last.crackData;
  assert.ok(d > 0);
  g.attack();
  g.state.fight.i = 10; g.state.fight.e = 0.45; g.state.fight.fly = 0; g.state.fight.hull = 1e-6;
  run(g, 5);
  assert.equal(g.last.crackData, undefined);
});

test('the right module beats the wrong one at every barrier with a counter', () => {
  for (let z = 2; z <= 7; z++) {
    const c = TRAITS[ZONES[z - 1].trait[0]].counter;
    // the weakest fleet that wins with the counter must lose with a second general module instead
    const need = (third) => { for (let w = 0; w < 400; w++) { const g = game({ zone: z, best: 9, werft: { atk: w, hull: w } }); for (const id of ['bohr', 'platten', third]) g.state.mods[id] = 12; if (L.forecast(g.state, ['bohr', 'platten', third, null, null]).win) return w; } return Infinity; };
    const generic = c === 'ablenk' || c === 'abschirm' ? 'nano' : 'sammler';
    assert.ok(need(c) < need(generic), `zone ${z}: ${c} ${need(c)} vs ${need(generic)}`);
  }
});

test('Verstärker helps only its neighbours, the Störfeld switches off slot 1', () => {
  const g = game({ zone: 6 });
  for (const id of ['bohr', 'platten', 'verst', 'nano']) g.state.mods[id] = 5;
  const a = L.stats(g.state, ['bohr', 'verst', 'platten', null, null]);
  const b = L.stats(g.state, ['bohr', 'platten', 'nano', 'verst', null]);
  assert.ok(a.atk > b.atk);
  assert.ok(L.stats(g.state, ['bohr', 'platten', null, null, null], 0).atk < b.atk);
});

test('Daten: levelling and full refund, not during an attempt', () => {
  const g = game({ data: 100 });
  while (g.levelUp('bohr'));
  assert.ok(g.state.mods.bohr > 3);
  g.refund('bohr');
  assert.equal(g.state.data, 100);
  g.attack();
  assert.equal(g.levelUp('bohr'), false);
  assert.equal(g.setSlot(0, null), false);
});

test('Replikation keeps Werft, modules and Daten and speeds up the Fabrik', () => {
  const g = game({ zone: 2, runMatter: 1e9, matter: 5, data: 7, werft: { atk: 3, hull: 4 } });
  const m = L.globalMult(g.state);
  const n = g.replicate();
  assert.ok(n > 0);
  assert.ok(L.globalMult(g.state) > m);
  assert.deepEqual(g.state.werft, { atk: 3, hull: 4 });
  assert.equal(g.state.data, 7);
  assert.equal(g.state.runMatter, 0);
});

test('stars: a beaten barrier can be repeated at the next grade only', () => {
  const g = game({ zone: 6, werft: { atk: 90, hull: 90 } });
  assert.equal(g.attack(7), false);
  assert.ok(g.attack(1));
  assert.equal(g.state.fight.grade, 1);
  run(g, 300);
  assert.equal(g.state.stars[1], 1);
  assert.equal(g.state.zone, 6);
});

test('commands help and respect their cooldown', () => {
  const g = game({ zone: 5, best: 9, werft: { atk: 60, hull: 60 } });
  g.attack();
  while (g.state.fight && g.state.fight.fly > 0) g.tick(0.1);
  const e = g.state.fight.e, t = g.state.fight.t;
  assert.ok(g.command(0));
  assert.ok(g.state.fight.e < e);
  assert.equal(g.state.fight.t, t);
  assert.equal(g.command(0), false);
});

test('the deep: two different traits, always the same, finite numbers', () => {
  for (let z = 9; z < 200; z++) {
    const t = L.zoneInfo(z).trait;
    assert.equal(new Set(t).size, 2);
    assert.deepEqual(t, L.zoneInfo(z).trait);
    assert.ok(Number.isFinite(L.enemy(z, 10).e));
  }
});

test('save: own key, classic save untouched, an interrupted attempt gives the tank back', () => {
  const mem = new Map([['mg:replikator:save', 'classic']]);
  const storage = createStorage({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) });
  const a = game({ zone: 3, tank: 4 });
  a.attack();
  const now = () => 1e12;
  createRuntime(a, { storage, now }).save();
  assert.equal(mem.get('mg:replikator:save'), 'classic');
  const b = L.createReplikator();
  createRuntime(b, { storage, now }).load();
  assert.equal(b.state.zone, 3);
  assert.equal(b.state.fight, null);
  assert.equal(b.state.tank, 4);
});
