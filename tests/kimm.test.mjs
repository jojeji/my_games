import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNE as T } from '../games/kimm/tune.js';
import * as D from '../games/kimm/data.js';
import * as L from '../games/kimm/logic.js';
import { stringify, parse } from '../engine/save.js';
import { play, table } from '../tools/sim-kimm.mjs';

const launch = (g, to, trait = 'gruendlich', mandate = 'feuer') => { g.cand = [trait, 'fernweh']; assert.ok(L.setHomeJob(g, { k: 'probe', to, trait, mandate })); };
const near = (g) => g.stars.slice(1).sort((a, b) => a.lag - b.lag)[0];

test('Karten: jeder Stern ist über Leuchtfeuer erreichbar, eine milde und zwei raue Welten', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const g = L.createGame(seed);
    assert.equal(g.stars.length, T.stars);
    assert.equal(L.chain(g.stars, new Set(g.stars.map((s) => s.id)), T.range).seen.size, T.stars);
    assert.deepEqual(g.stars.map((s) => s.life).filter(Boolean).sort(), ['mild', 'rau', 'rau']);
    assert.ok(g.stars.slice(1).every((s) => D.ASKS[s.feat] && s.bodies.some((b) => b.rich)));
  }
});

test('nichts erreicht den Hafen schneller als das Licht, und die Karte zeigt nur Angekommenes', () => {
  for (const seed of [3, 4, 5]) {
    const g = L.createGame(seed), s = near(g);
    launch(g, s.id);
    let landed = null;
    while (!g.known[s.id]) {
      for (const m of L.step(g)) if (m.star) assert.equal(m.at - m.year, g.stars[m.star].lag);
      if (g.sys[s.id] && landed == null) landed = g.year;
      assert.ok(g.year < 60);
    }
    assert.equal(g.year, landed + s.lag);
    for (let i = 0; i < 40; i++) { L.step(g); assert.ok(g.known[s.id].year <= g.year - s.lag); }
  }
});

test('Funksprüche brauchen den Funkweg, eigensinnige Kopien hören nicht', () => {
  for (const [trait, want] of [['gruendlich', 'minen'], ['eigensinnig', 'feuer']]) {
    const g = L.createGame(8), s = near(g);
    launch(g, s.id, trait);
    while (!g.known[s.id]) L.step(g);
    const at = L.sendOrder(g, s.id, { type: 'mandate', mandate: 'minen' });
    assert.equal(at, g.year + s.lag);
    while (g.year < at - 1) L.step(g);
    assert.equal(g.sys[s.id].mandate, 'feuer');
    L.step(g);
    assert.equal(g.sys[s.id].mandate, want);
  }
});

test('eine Antwort zählt nur, wenn sie rechtzeitig dort ist', () => {
  let early = 0, late = 0;
  for (let seed = 1; seed < 40; seed++) {
    const g = L.createGame(seed), s = g.stars.slice(1).sort((a, b) => a.lag - b.lag)[seed % 2 ? 0 : 5];
    launch(g, s.id, seed % 2 ? 'vorsichtig' : 'fernweh');
    let ask = null;
    while (!ask && !g.done) ask = L.step(g).find((m) => m.kind === 'ask' && m.star === s.id);
    if (!ask) continue;
    const ok = L.answerInTime(g, ask), before = g.orders.length;
    const opt = 1 - L.defaultOf(ask.ask, ask.trait);
    L.answer(g, ask.id, opt);
    assert.equal(g.orders.length, before + (ok ? 1 : 0));
    let res = null;
    while (!res && !g.done) res = L.step(g).find((m) => m.kind === 'result' && m.star === s.id && m.head?.startsWith(D.ASKS[ask.ask].title));
    if (!res) continue;
    assert.equal(res.answered, ok);
    if (ok) { early++; assert.ok(res.head.includes(D.ASKS[ask.ask].opts[opt].label)); } else late++;
  }
  assert.ok(early > 5 && late > 5, `${early}/${late}`);
});

test('gleicher Seed, gleiches Spiel, auch über Speichern und Laden hinweg', () => {
  const run = (reload) => {
    let g = L.createGame(21);
    launch(g, near(g).id, 'neugierig');
    while (!g.done) {
      if (reload && g.year % 7 === 0) g = parse(stringify(g));
      L.step(g);
      while (g.techPick.length) L.pickInsight(g, g.techPick[0][0]);
    }
    return stringify(g);
  };
  assert.equal(run(false), run(true));
});

test('die Arche folgt nur einer lückenlosen Kette', () => {
  const g = L.createGame(2), life = g.stars.find((s) => s.life);
  g.known[life.id] = { id: life.id, feuer: 1, siedlung: 2 };
  assert.equal(L.arkView(g).total, L.dist(life, g.stars[0]) <= T.range ? L.places(g, life.id, 2) : 0);
  for (const s of g.stars) if (s.id) g.known[s.id] ||= { id: s.id, feuer: 1, siedlung: 0 };
  assert.equal(L.arkView(g).total, L.places(g, life.id, 2));
});

test('Texte: jedes Wesen, jede Frage und jeder Ausgang ist beschrieben, keine offenen Platzhalter', () => {
  for (const [id, a] of Object.entries(D.ASKS)) {
    assert.equal(a.opts.length, 2);
    for (const k of [0, 1]) assert.ok(D.RESULTS[id + k], id + k);
    for (const t of D.TRAIT_IDS) assert.ok([0, 1].includes(L.defaultOf(id, t)));
  }
  for (let seed = 1; seed <= 12; seed++) for (const m of play(seed).g.inbox) if (m.kind !== 'home' && m.kind !== 'ask') assert.ok(m.text && !/[{}]|undefined/.test(m.text), JSON.stringify(m));
});

test('Balance: Planen zählt, wahlloses Losschicken reicht nicht', () => {
  const good = table({}, 60), noSupply = table({ freight: false, relay: false }, 60), random = table({ plan: false, traits: false, scope: false, relay: false, freight: false }, 60);
  assert.ok(good.mean >= 27, 'geplant ' + good.mean);
  assert.ok(good.full <= 0.65, 'zu leicht ' + good.full);
  assert.ok(random.mean <= good.mean * 0.45, 'wahllos ' + random.mean);
  assert.ok(noSupply.raw < good.raw, 'Nachschub wirkt');
  assert.ok(good.longest <= 18 && good.stops >= 35, `Rhythmus ${good.longest}/${good.stops}`);
});

test('Widerruf: der bisherige Auftrag lässt sich hinterherfunken, bis die Antwort da ist', () => {
  const g = L.createGame(8), s = near(g);
  launch(g, s.id);
  while (!g.known[s.id]) L.step(g);
  assert.equal(L.openMandate(g, s.id), null);
  const at = L.sendOrder(g, s.id, { type: 'mandate', mandate: 'minen' });
  L.step(g);
  assert.equal(L.openMandate(g, s.id).mandate, 'minen');
  const back = L.sendOrder(g, s.id, { type: 'mandate', mandate: 'feuer' });
  assert.equal(back, at + 1);
  while (g.year < at) L.step(g);
  assert.equal(g.sys[s.id].mandate, 'minen', 'der erste Funkspruch gilt zunächst');
  while (g.year < back) L.step(g);
  assert.equal(g.sys[s.id].mandate, 'feuer');
  assert.ok(L.openMandate(g, s.id), 'offen, bis die Bestätigung im Hafen ist');
  while (g.year < back + s.lag) L.step(g);
  assert.equal(L.openMandate(g, s.id), null);
  assert.equal(g.known[s.id].mandate, 'feuer');
});

test('laufende Spielstände ohne `sent` werden übernommen, auch wenn nur noch die Bestätigung fliegt', () => {
  const g = L.createGame(8), s = near(g);
  launch(g, s.id);
  while (!g.known[s.id]) L.step(g);
  const at = L.sendOrder(g, s.id, { type: 'mandate', mandate: 'minen' });
  const old = () => { const o = parse(stringify(g)); delete o.sent; return L.adopt(o); };
  assert.equal(L.openMandate(old(), s.id).mandate, 'minen');
  while (g.year < at) L.step(g);
  const o = old();
  assert.equal(L.openMandate(o, s.id).mandate, 'minen');
  L.sendOrder(o, s.id, { type: 'mandate', mandate: 'feuer' });
  while (!o.done) L.step(o);
});
