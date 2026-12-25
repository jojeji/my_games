import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNE as T } from '../games/kimm/tune.js';
import * as D from '../games/kimm/data.js';
import * as L from '../games/kimm/logic.js';
import { stringify, parse } from '../engine/save.js';
import { play, table } from '../tools/sim-kimm.mjs';

const game = (seed = 5, o = {}) => L.createGame(seed, { sky: 'klar', ...o });
/** Setzt eine Kopie direkt auf einen Stern. */
function put(g, id, trait = 'neugierig') {
  g.cand = [trait, 'fernweh']; g.ore = 1e4;
  assert.equal(L.send(g, id, trait), 'ok');
  while (!g.sys[id]) L.step(g);
  g.sys[id].busy = 0; g.sys[id].askAt = null;
  return g.sys[id];
}
const slot = (g, s, k, n = 0) => L.bodies(g, s).map((b, i) => (b === k ? i : -1)).filter((i) => i >= 0)[n];
const set = (g, s, k, b, lv = 1, n = 0) => { s.slots[slot(g, s, k, n)] = { b, lv }; };

test('Karten: jeder Stern erreichbar, erste Welt mild und nah, genug Bauplätze für alle Schiffe', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const g = L.createGame(seed);
    assert.equal(g.stars.length, T.stars + 1);
    const seen = new Set([0]), todo = [0];
    while (todo.length) { const a = todo.pop(); for (const b of g.stars) if (!seen.has(b.id) && L.near(g, g.stars[a], b)) { seen.add(b.id); todo.push(b.id); } }
    assert.equal(seen.size, g.stars.length);
    assert.equal(g.stars[g.first].life, 'mild');
    assert.ok(g.seen[g.first] && L.origins(g, g.first).length);
    assert.equal(g.stars.filter((s) => s.klopf).length, 3);
    const room = g.stars.flatMap((s) => s.b).reduce((n, k) => n + (L.isLife(k) ? T.build.haus.out[k][1] : 0), 0);
    assert.ok(room >= T.ships.reduce((n, s) => n + s.n, 0), `Plätze ${room}`);
  }
});

test('landen schließt sofort an, bauen kostet gemeinsames Erz', () => {
  const g = game(), s = put(g, g.first), i = slot(g, s, 'mild');
  g.ore = 40;
  assert.equal(L.build(g, s.id, i, 'haus'), 'ok');
  assert.equal(g.ore, 40 - T.build.haus.cost[0]);
  for (let y = 0; y < T.build.haus.time[0]; y++) L.step(g);
  assert.deepEqual(s.slots[i], { b: 'haus', lv: 1 });
  assert.equal(L.places(g, s), T.build.haus.out.mild[0]);
});

test('Sparliste: der Reihe nach, höchstens drei, startet von selbst', () => {
  const g = game(), s = put(g, g.first);
  g.ore = 0;
  const [a, b] = [slot(g, s, 'mild', 0), slot(g, s, 'mild', 1)];
  assert.equal(L.build(g, s.id, a, 'haus'), 'want');
  assert.equal(L.build(g, s.id, a, 'haus'), false, 'nicht doppelt');
  assert.equal(L.build(g, s.id, b, 'feld'), 'want');
  assert.equal(L.build(g, s.id, slot(g, s, 'fels'), 'mine'), 'want');
  assert.equal(L.build(g, 0, 1, 'mine'), 'full');
  assert.equal(L.build(g, s.id, a, 'feld'), 'want', 'umentscheiden ersetzt den Eintrag, auch bei voller Liste');
  assert.deepEqual(g.wants.map((w) => w.b), ['feld', 'feld', 'mine']);
  assert.equal(L.build(g, s.id, a, 'haus'), 'want');
  while (g.wants.length === 3) L.step(g);
  assert.equal(s.queue[0].b, 'haus', 'das Erste zuerst');
  assert.ok(g.ore >= 0);
  g.ore = 1e4; L.step(g);
  assert.equal(g.wants.length, 0);
});

test('Versorgung: erst vor Ort, dann über Frachter, Kosten je Sprung, Mangel wird begründet', () => {
  const g = game(), s = put(g, g.first);
  set(g, s, 'mild', 'haus', 2); s.pop = 3; s.settled = 1;
  assert.deepEqual(L.supply(g).worlds[s.id].miss, { food: 3, gas: 0 });
  assert.equal(L.supply(g).worlds[s.id].why.food, 'source');
  const home = g.sys[0];
  set(g, home, 'eis', 'pumpe'); set(g, home, 'fels', 'gewaechs', 2);
  const v = L.supply(g);
  assert.ok(v.worlds[s.id].ok);
  assert.deepEqual(v.flows, [{ from: 0, to: s.id, k: 'food', n: 3, hops: 1 }]);
  assert.equal(v.used, 3);
  s.pop = 5; // unter Stadtgröße, 4 Frachter reichen nicht
  g.sys[0].fx.food = 10;
  assert.equal(L.supply(g).worlds[s.id].why.food, 'freight');
  assert.ok(L.supply(g).used <= L.supply(g).cap);
});

test('fünf Jahre Mangel: Leute ziehen weiter, bis es wieder reicht', () => {
  const g = game(), s = put(g, g.first);
  set(g, s, 'mild', 'haus', 2); set(g, s, 'mild', 'feld', 1, 1); s.pop = 4; s.settled = g.year; s.kids = true;
  let hungry = 0;
  for (let y = 0; y < 40; y++) { for (const e of L.step(g)) if (e.kind === 'hunger') hungry++; g.pick = null; }
  assert.equal(s.pop, T.build.feld.out[0]);
  assert.equal(hungry, 1);
  assert.equal(g.housed, L.people(g));
});

test('Schiffe: nur wo Platz und Nahrung reichen, Wünsche bringen Ideen, das letzte will zusammenbleiben', () => {
  const g = game(), s = put(g, g.first);
  set(g, s, 'mild', 'haus', 2);
  const h = g.ships[4];
  h.state = 'dock'; h.until = 999;
  assert.equal(L.hostMax(g, s.id, 3), 0, 'ohne Nahrung');
  set(g, s, 'mild', 'feld', 2, 1);
  assert.equal(L.hostMax(g, s.id, 9), T.build.feld.out[1]);
  const before = g.ideas;
  assert.ok(L.settle(g, 4, s.id, 3));
  assert.ok(Math.abs(g.ideas - before - T.ideaWish) < 1e-9);
  assert.equal(s.coming, 3);
  const last = g.ships.at(-1);
  last.state = 'dock';
  assert.equal(L.settle(g, last.id, s.id, 1), false);
});

test('eine Technik gilt erst, wenn ihr Licht angekommen ist', () => {
  const g = game(), far = g.stars.slice().sort((a, b) => b.y - a.y)[0];
  g.pick = ['bau'];
  assert.ok(L.pickTech(g, 'bau'));
  assert.ok(L.has(g, 'bau', 0));
  assert.ok(!L.has(g, 'bau', far.id));
  while (!L.has(g, 'bau', far.id)) L.step(g);
  assert.equal(g.year, Math.ceil(L.dist(g.stars[0], far)));
});

test('Klopfen: drei Posten, ein letzter Flug, ein zehntes Schiff', () => {
  const g = game();
  for (const s of g.stars.filter((x) => x.klopf)) g.sys[s.id] ||= { ...parse(stringify(g.sys[0])), id: s.id, copy: { name: 'Test', trait: 'neugierig', by: 'Du' }, slots: s.b.map(() => ({ b: null, lv: 0 })) };
  g.ore = 1e4;
  const cap = L.supply(g).cap;
  for (const s of g.stars.filter((x) => x.klopf)) { assert.equal(L.listen(g, s.id), 'ok'); while (g.sys[s.id].horch > g.year) L.step(g); }
  assert.equal(L.supply(g).cap, cap + T.horchFreight);
  assert.ok(g.far);
  g.ore = 1e4;
  assert.equal(L.sendFar(g), 'ok');
  while (g.year < g.far.arr) L.step(g);
  assert.equal(g.ships.length, T.ships.length + 1);
  assert.equal(D.SHIPS.length, g.ships.length);
});

test('jede Frage hat zwei Folgen, unbeantwortet entscheidet die Kopie selbst', () => {
  for (const id of Object.keys(D.ASKS)) for (const opt of [0, 1]) {
    const g = game(), s = put(g, g.first);
    set(g, s, 'mild', 'feld', 2); set(g, s, 'fels', 'mine', 2);
    const snap = () => stringify([s.slots, s.fx, s.copy.trait, s.twin, s.rest, g.ore, g.ideas, s.extra]);
    const before = snap();
    g.asks.push({ id: 900, star: s.id, ask: id, year: g.year, until: g.year + 2, opt: null });
    assert.ok(L.answer(g, 900, opt)); assert.notEqual(snap(), before, id + opt);
    assert.equal(L.answer(g, 900, opt), false, 'nur einmal');
    g.asks.push({ id: 901, star: s.id, ask: id, year: g.year, until: g.year + 1, opt: null }); g.ore = 0;
    assert.ok(L.step(g).some((e) => e.kind === 'alone'), id);
    assert.ok(g.asks.at(-1).opt != null);
    assert.ok(g.ore >= 0);
  }
});

test('Vorschläge sind nie tot: jeder lässt sich ausführen', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const g = L.createGame(seed);
    while (g.year < 90) {
      if (g.pick) L.pickTech(g, g.pick[0]);
      const t = L.tasks(g);
      for (const l of t?.lines || []) {
        if (!l.tip || l.tip.wait != null) continue;
        const c = parse(stringify(g)); c.ore = 1e5; c.wants = [];
        if (l.tip.swap) assert.ok(L.clear(c, l.tip.star, l.tip.slot));
        assert.equal(l.tip.to != null ? L.send(c, l.tip.to, c.cand[0]) : L.build(c, l.tip.star, l.tip.slot, l.tip.b), 'ok', `Karte ${seed}, Jahr ${g.year}: ${JSON.stringify(l.tip)}`);
      }
      const l = t?.lines.find((x) => x.tip && x.tip.wait == null && !x.tip.swap)?.tip;
      if (l && !g.wants.length) (l.to != null ? L.send(g, l.to, g.cand[0]) : L.build(g, l.star, l.slot, l.b));
      const h = g.ships.find((x) => x.state === 'dock');
      if (h) for (const s of Object.values(g.sys)) { const k = h.n && L.hostMax(g, s.id, h.n); if (k) L.settle(g, h.id, s.id, k); }
      L.step(g);
    }
  }
});

test('gleicher Seed, gleiches Spiel, auch über Speichern und Laden hinweg', () => {
  const run = (reload) => {
    let g = game(21);
    g.cand = ['eigensinnig', 'fernweh'];
    L.send(g, g.first, 'eigensinnig');
    while (g.year < 80) {
      if (reload && g.year % 7 === 0) g = parse(stringify(g));
      if (g.sys[g.first] && !g.sys[g.first].queue.length) L.build(g, g.first, g.year % 3, g.year % 3 === 2 ? 'mine' : 'feld');
      if (g.pick) L.pickTech(g, g.pick[0]);
      L.step(g);
    }
    return stringify(g);
  };
  assert.equal(run(false), run(true));
});

test('Texte vollständig: Schiffe, Fragen, Wesen, Himmel', () => {
  assert.equal(D.SHIPS.length, T.ships.length + 1);
  assert.equal(D.ENDS.length, T.ranks.length + 1);
  for (const t of D.TRAIT_IDS) for (const k of ['land', 'idle', 'busy']) assert.ok(D.SAY[k][t], k + t);
  for (const s of game().stars) if (s.id) assert.ok(D.ASKS[s.ask], s.ask);
  for (const a of Object.values(D.ASKS)) for (const o of a.opts) assert.ok(o.label && o.hint && o.then);
  T.ships.forEach((s) => assert.ok(!s.wish || D.WISHES[s.wish]));
});

test('Balance: Wer der Liste folgt, scheitert nie. Vorausdenken lohnt sich, wahllos reicht nicht weit', () => {
  const list = table({ mode: 'list', sky: 'klar' }, 40), plan = table({ sky: 'klar' }, 40), random = table({ mode: 'random', sky: 'klar' }, 40);
  assert.equal(list.rank[0], 1, 'Liste erreicht immer Rang 1');
  assert.ok(list.firstSettled <= 30, `erstes Schiff ${list.firstSettled}`);
  assert.ok(list.rank[2] <= 0.6, `Liste allein zu gut ${list.rank[2]}`);
  assert.ok(plan.mean >= list.mean, `${plan.mean} gegen ${list.mean}`);
  assert.ok(random.mean <= list.mean * 0.75, `wahllos ${random.mean}`);
  assert.ok(list.longest <= 18 && list.stops >= 30, `Rhythmus ${list.longest}/${list.stops}`);
  assert.ok(play(3, { level: 3 }).people >= T.ranks[0] - 3);
});
