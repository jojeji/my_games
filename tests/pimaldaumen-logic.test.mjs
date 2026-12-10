// Pi mal Daumen: Spiellogik (Wertung, Ablauf, Reihenfolge, Pol-Paare).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, restoreGame, zonePoints, distance, cleanTip, meanTip, choosePairs, poolFor, pairById, awards, ranking, teamAverage, DEFAULT_SETTINGS } from '../games/pimaldaumen/logic.js';
import { TUNE } from '../games/pimaldaumen/tune.js';
import { POLE } from '../games/pimaldaumen/data/pole.js';

const game = (n = 4, settings = {}, extra = {}) => {
  const clock = { t: 1000 };
  const names = ['Ada', 'Ben', 'Cleo', 'Dan', 'Eva', 'Finn', 'Gil', 'Hal', 'Ida', 'Jo', 'Kai', 'Lu'].slice(0, n);
  const g = createGame({ players: names, settings, seed: 42, now: () => clock.t, ...extra });
  return { g, clock, names };
};
/** Spielt einen Zug: alle Rater tippen `v(name)` fest, Gemeinsam: Sprecher legt `shared` fest. */
function playZug(g, { v = () => 50, shared = null, adjust = () => null } = {}) {
  const z = g.zug;
  g.hintDone('Sauna');
  for (const n of g.raters()) g.lock(n, v(n));
  if (g.phase === 'diskussion') {
    if (shared !== null) g.slide(shared);
    g.commit();
  } else if (g.phase === 'nachjustieren') {
    for (const n of g.raters()) g.adjust(n, adjust(n));
  }
  assert.equal(g.phase, 'aufloesung');
  return z;
}

test('Punktzonen: Grenzen inklusive, Feld mit eigenen Zonen', () => {
  assert.equal(zonePoints(0), 4);
  assert.equal(zonePoints(3), 4);
  assert.equal(zonePoints(3.01), 3);
  assert.equal(zonePoints(7), 3);
  assert.equal(zonePoints(12), 2);
  assert.equal(zonePoints(18), 1);
  assert.equal(zonePoints(18.5), 0);
  assert.equal(zonePoints(5, 2), 4);
  assert.equal(zonePoints(26, 2), 1);
  assert.equal(zonePoints(27, 2), 0);
  assert.equal(distance([0, 0], [3, 4]), 5);
  assert.equal(distance(10, 25), 15);
});

test('Zonen sind so schmal, dass blindes Raten in die Mitte unter 1 Punkt bleibt', () => {
  let s = 0;
  let n = 0;
  for (let t = TUNE.targetMin; t <= TUNE.targetMax; t++, n++) s += zonePoints(Math.abs(t - 50), 1);
  assert.ok(s / n < 0.9, `Linie ${s / n}`);
  s = 0;
  n = 0;
  for (let x = TUNE.targetMin; x <= TUNE.targetMax; x += 2) for (let y = TUNE.targetMin; y <= TUNE.targetMax; y += 2, n++) s += zonePoints(Math.hypot(x - 50, y - 50), 2);
  assert.ok(s / n < 0.6, `Feld ${s / n}`);
});

test('cleanTip / meanTip', () => {
  assert.equal(cleanTip(120, 1), 100);
  assert.equal(cleanTip('7.6', 1), 8);
  assert.equal(cleanTip(null, 1), null);
  assert.equal(cleanTip([1, 2], 1), null);
  assert.deepEqual(cleanTip([-5, 50.4], 2), [0, 50]);
  assert.equal(cleanTip(5, 2), null);
  assert.equal(meanTip([10, 20, 60], 1), 30);
  assert.deepEqual(meanTip([[0, 10], [10, 30]], 2), [5, 20]);
  assert.equal(meanTip([], 1), 50);
});

test('Gemeinsam: Ablauf eines Zugs, Sprecher sitzt links vom Hinweisgeber, Regler startet in der Mitte der Punktwolke', () => {
  const { g } = game(4);
  assert.equal(g.phase, 'hinweis');
  assert.equal(g.zug.giver, 'Ada');
  assert.throws(() => g.lock('Ben', 10)); // erst nach dem Hinweis
  g.hintDone('  Sauna   im  Sommer ');
  assert.equal(g.zug.hint, 'Sauna im Sommer');
  assert.equal(g.phase, 'geheim');
  assert.throws(() => g.lock('Ada', 10)); // der Hinweisgeber tippt nicht
  g.lock('Ben', 20);
  g.tip('Cleo', 40);
  assert.equal(g.phase, 'geheim');
  g.lock('Cleo', 40);
  g.lock('Dan', 60);
  assert.equal(g.phase, 'diskussion');
  assert.equal(g.zug.sprecher, 'Ben');
  assert.equal(g.zug.shared, 40);
  const target = g.zug.target;
  g.slide(target + 2 > 100 ? target - 2 : target + 2);
  g.commit();
  assert.equal(g.phase, 'aufloesung');
  assert.equal(g.zug.result.teamPts, 4);
  assert.equal(g.state.team.points, 4);
  g.next();
  assert.equal(g.zug.giver, 'Ben');
  assert.equal(g.zug.sprecher, null);
});

test('Geheimtipp: Uhr läuft ab, gesetzte Tipps zählen, unberührte nicht', () => {
  const { g, clock } = game(4);
  g.hintDone('');
  g.tip('Ben', 30);
  g.lock('Cleo', 70);
  clock.t += TUNE.secs.geheim * 1000 - 1;
  g.tick();
  assert.equal(g.phase, 'geheim');
  clock.t += 2;
  g.tick();
  assert.equal(g.phase, 'diskussion');
  assert.deepEqual(Object.keys(g.zug.tips).sort(), ['Ben', 'Cleo']);
  assert.ok(g.zug.tips.Ben.locked);
  assert.equal(g.zug.shared, 50);
});

test('Uhren: Tempo entspannt verlängert, Hinweis und Diskussion sind sanft (enden nicht von selbst)', () => {
  const { g, clock } = game(3, { tempo: 'entspannt' });
  assert.equal(g.state.timer.totalMs, TUNE.secs.hinweis * 1500);
  clock.t += 10 * 60 * 1000;
  g.tick();
  assert.equal(g.phase, 'hinweis');
  g.hintDone('x');
  assert.equal(g.state.timer.totalMs, TUNE.secs.geheim * 1500);
  for (const n of g.raters()) g.lock(n, 10);
  clock.t += 10 * 60 * 1000;
  g.tick();
  assert.equal(g.phase, 'diskussion');
});

test('Nur verbundene Rater werden abgewartet; recheck nach einem Abgang', () => {
  const online = new Set(['Ada', 'Ben', 'Cleo', 'Dan']);
  const { g } = game(4, {}, { isActive: (n) => online.has(n) });
  g.hintDone('');
  g.lock('Ben', 10);
  g.lock('Cleo', 20);
  assert.equal(g.phase, 'geheim');
  online.delete('Dan');
  g.recheck();
  assert.equal(g.phase, 'diskussion');
});

test('Sprecher wechselt, wenn sein Handy weg ist', () => {
  const online = new Set(['Ada', 'Ben', 'Cleo', 'Dan']);
  const { g } = game(4, {}, { isActive: (n) => online.has(n) });
  g.hintDone('');
  for (const n of g.raters()) g.lock(n, 10);
  assert.equal(g.zug.sprecher, 'Ben');
  online.delete('Ben');
  g.tick();
  assert.equal(g.zug.sprecher, 'Cleo');
});

test('Jeder gegen jeden: Zonen, Standhaft-Bonus, Hinweisgeber bekommt den aufgerundeten Schnitt', () => {
  const { g } = game(4, { form: 'ffa' });
  const T = g.zug.target;
  const off = (d) => Math.min(100, Math.max(0, T + (T > 50 ? -d : d)));
  playZug(g, {
    v: (n) => ({ Ben: off(2), Cleo: off(2), Dan: off(40) })[n],
    adjust: (n) => ({ Ben: null, Cleo: off(9), Dan: off(1) })[n],
  });
  const r = g.zug.result;
  assert.equal(r.points.Ben, 5); // 4 + Standhaft
  assert.equal(r.bonus.Ben, 1);
  assert.equal(r.points.Cleo, 2); // nachjustiert: kein Bonus
  assert.equal(r.points.Dan, 4); // nachjustiert auf Treffer, kein Bonus
  assert.equal(r.giverPts, Math.ceil((4 + 2 + 4) / 3));
  assert.equal(g.state.scores.Ada, 4);
  assert.equal(g.state.scores.Ben, 5);
});

test('Jeder gegen jeden: auf denselben Punkt "nachjustieren" zählt als geblieben', () => {
  const { g } = game(3, { form: 'ffa' });
  const T = g.zug.target;
  playZug(g, { v: () => T, adjust: () => T });
  assert.equal(g.zug.result.bonus.Ben, 1);
  assert.equal(g.zug.result.bonus.Cleo, 1);
});

test('Reihenfolge: jeder genau einmal pro Runde Hinweisgeber, Spielende nach den Runden (n = 3..12)', () => {
  for (let n = 3; n <= 12; n++) {
    const { g, names } = game(n, { rounds: 2 });
    const givers = [];
    while (!g.over) {
      givers.push(g.zug.giver);
      playZug(g);
      g.next();
    }
    assert.equal(givers.length, 2 * n);
    for (const nm of names) assert.equal(givers.filter((x) => x === nm).length, 2, `n=${n} ${nm}`);
    assert.deepEqual(givers.slice(0, n), names);
    assert.equal(g.phase, 'ende');
  }
});

test('Runden automatisch: 2 bis 6 Spieler, 1 ab 7', () => {
  assert.equal(game(6).g.state.rounds, 2);
  assert.equal(game(7).g.state.rounds, 1);
  assert.equal(game(4, { rounds: 3 }).g.state.rounds, 3);
});

test('Nachzügler rät sofort mit und ist ab der nächsten Runde Hinweisgeber', () => {
  const { g } = game(3, { rounds: 2 });
  g.addPlayer('Zoe');
  assert.ok(g.raters().includes('Zoe'));
  const givers = [];
  while (!g.over) {
    givers.push(g.zug.giver);
    playZug(g);
    g.next();
  }
  assert.deepEqual(givers, ['Ada', 'Ben', 'Cleo', 'Ada', 'Ben', 'Cleo', 'Zoe']);
});

test('Zug ungültig: keine Punkte, Ziel wird trotzdem aufgelöst; Zug überspringen', () => {
  const { g } = game(3);
  g.hintDone('heiß');
  g.lock('Ben', 10);
  g.voidZug();
  assert.equal(g.phase, 'aufloesung');
  assert.equal(g.zug.result.valid, false);
  assert.equal(g.state.team.points, 0);
  assert.equal(g.state.team.zuege, 0);
  g.next();
  assert.equal(g.zug.giver, 'Ben');
  g.skipZug();
  assert.equal(g.zug.giver, 'Cleo');
  assert.equal(g.state.history.length, 1);
});

test('Pol-Paar tauschen: einmal pro Zug, nur vor dem Hinweis, Ziel bleibt', () => {
  const { g } = game(3);
  const before = g.zug.pairs[0];
  const target = g.zug.target;
  g.swapPair();
  assert.notEqual(g.zug.pairs[0], before);
  assert.equal(g.zug.target, target);
  assert.throws(() => g.swapPair());
  g.hintDone('');
  assert.throws(() => g.swapPair());
});

test('Feld: zwei Achsen mit feld-Eignung und verschiedener Dimension; Gemischt = jeder dritte Zug', () => {
  const { g } = game(4, { surface: 'feld' });
  for (let i = 0; i < 8 && !g.over; i++) {
    const [a, b] = g.zug.pairs.map(pairById);
    assert.ok(a.feld && b.feld);
    assert.notEqual(a.dim, b.dim);
    assert.equal(g.zug.target.length, 2);
    playZug(g, { v: () => [50, 50] });
    g.next();
  }
  const m = game(6, { surface: 'mix' }).g;
  const dims = [];
  for (let i = 0; i < 6; i++) {
    dims.push(m.zug.dims);
    playZug(m, { v: (n) => (m.zug.dims === 2 ? [40, 60] : 40) });
    m.next();
  }
  assert.deepEqual(dims, [1, 1, 2, 1, 1, 2]);
});

test('Pol-Paare: keine Wiederholung im Spiel, nie zweimal dieselbe Dimension hintereinander, Schalter für Party/Über uns', () => {
  const { g } = game(12, { rounds: 3 });
  const seen = new Set();
  let lastDim = null;
  while (!g.over) {
    const p = pairById(g.zug.pairs[0]);
    assert.ok(!seen.has(p.id), 'doppelt: ' + p.id);
    assert.notEqual(p.dim, lastDim);
    assert.equal(p.tag, 'alle');
    seen.add(p.id);
    lastDim = p.dim;
    playZug(g);
    g.next();
  }
  assert.ok(poolFor({ ...DEFAULT_SETTINGS }).every((p) => p.tag === 'alle'));
  assert.ok(poolFor({ ...DEFAULT_SETTINGS, party: true }).some((p) => p.tag === 'party'));
  assert.ok(poolFor({ ...DEFAULT_SETTINGS, uns: true }).some((p) => p.tag === 'uns'));
});

test('choosePairs meidet zuletzt gespielte Paare (avoid), solange es Alternativen gibt', () => {
  const rng = { seed: 1 };
  const all = poolFor(DEFAULT_SETTINGS).map((p) => p.id);
  const avoid = all.slice(0, all.length - 3);
  for (let i = 0; i < 20; i++) {
    const [id] = choosePairs(rng, { settings: DEFAULT_SETTINGS, dims: 1, avoid });
    assert.ok(!avoid.includes(id));
  }
});

test('Spielstand übersteht toJSON/restoreGame mitten im Zug', () => {
  const { g, clock } = game(4);
  g.hintDone('Eis');
  g.lock('Ben', 33);
  const json = JSON.parse(JSON.stringify(g.toJSON()));
  const h = restoreGame(json, { now: () => clock.t });
  h.lock('Cleo', 40);
  h.lock('Dan', 41);
  assert.equal(h.phase, 'diskussion');
  assert.equal(h.zug.tips.Ben.v, 33);
});

test('Auswertung: Rangliste mit gleichen Rängen, Auszeichnungen, Schnitt', () => {
  const { g } = game(3, { form: 'ffa', rounds: 1 });
  while (!g.over) {
    const T = g.zug.target;
    playZug(g, { v: (n) => (n === 'Ben' ? T : T > 50 ? T - 30 : T + 30) });
    g.next();
  }
  const r = ranking(g.state);
  assert.equal(r[0].rank, 1);
  const a = awards(g.state);
  assert.deepEqual(a.gedankenleser.names, ['Ben']);
  assert.ok(a.hinweisgeber.names.length >= 1);
  const c = game(3, { rounds: 1 }).g;
  while (!c.over) {
    playZug(c, { shared: c.zug.target });
    c.next();
  }
  assert.equal(teamAverage(c.state), 4);
});

test('Pol-Paare: Format, eindeutig, Längen, Mindestmengen', () => {
  const ids = new Set();
  const pairs = new Set();
  for (const p of POLE) {
    assert.ok(!ids.has(p.id), 'doppelte id ' + p.id);
    ids.add(p.id);
    const k = [p.links, p.rechts].map((s) => s.toLowerCase()).sort().join('|');
    assert.ok(!pairs.has(k), 'doppeltes Paar ' + k);
    pairs.add(k);
    assert.ok(['alle', 'party', 'uns'].includes(p.tag), p.id);
    assert.ok(p.dim && /^[a-z-]+$/.test(p.dim), p.id);
    assert.ok(p.links.length <= 32 && p.rechts.length <= 32, 'zu lang: ' + p.id);
    if (p.feld) assert.ok(p.links.length <= 22 && p.rechts.length <= 22, 'Feldachse zu lang: ' + p.id);
    assert.notEqual(p.links, p.rechts);
  }
  const n = (f) => POLE.filter(f).length;
  assert.ok(POLE.length >= 150, 'insgesamt ' + POLE.length);
  assert.ok(n((p) => p.tag === 'alle') >= 100);
  assert.ok(n((p) => p.feld && p.tag === 'alle') >= 60);
  // jede feld-Dimension braucht Partner mit anderer Dimension
  assert.ok(new Set(POLE.filter((p) => p.feld).map((p) => p.dim)).size >= 20);
});
