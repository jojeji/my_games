// Flunkerbecher: Regeln, Zutaten, Sensor-Erkenner und Vibrationsmuster.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, bidOk, bidRank, faces, lowestBid, minCount, bidChance, heartBpm, countFace, awards } from '../games/flunkerbecher/logic.js';
import { createShake, createTilt } from '../games/flunkerbecher/sensor.js';
import { createFeel, drumPattern, whisperPattern, landPattern, duration, PRIO } from '../games/flunkerbecher/feel.js';
import { TUNE } from '../games/flunkerbecher/tune.js';

const PLAIN = { whisper: false, heart: false, curse: false };
/** Spiel in der Bietphase mit festen Würfeln; Anna fängt an. */
function game(hands, settings = {}) {
  const names = Object.keys(hands);
  const g = createGame({ players: names, settings: { ...PLAIN, ...settings }, seed: 1 });
  g.state.starter = g.state.turn = names[0];
  names.forEach((n) => (g.state.players.find((p) => p.name === n).dice = hands[n].length));
  names.forEach((n) => g.roll(n));
  names.forEach((n) => (g.state.hands[n] = hands[n].slice()));
  return g;
}

test('Gebote: mehr Würfel oder gleich viele mit höherer Augenzahl', () => {
  assert.ok(bidOk({ n: 3, f: 2 }, { n: 2, f: 6 }, 10, true));
  assert.ok(bidOk({ n: 2, f: 6 }, { n: 2, f: 5 }, 10, true));
  assert.ok(!bidOk({ n: 2, f: 5 }, { n: 2, f: 5 }, 10, true));
  assert.ok(!bidOk({ n: 1, f: 6 }, { n: 2, f: 2 }, 10, true));
  assert.ok(!bidOk({ n: 11, f: 2 }, null, 10, true));
  assert.ok(bidOk({ n: 1, f: 1 }, null, 10, false));
  assert.deepEqual(lowestBid({ n: 2, f: 6 }, 10, false), { n: 3, f: 1 });
  assert.equal(lowestBid({ n: 10, f: 6 }, 10, false), null);
  assert.equal(minCount(2, { n: 3, f: 5 }, 10, true), 4); // kleinere Augenzahl: ein Würfel mehr
  assert.equal(minCount(6, { n: 3, f: 5 }, 10, true), 3);
});

test('Gebot auf Joker: ein Joker ist zwei Würfel wert, auch als Eröffnung', () => {
  assert.ok(bidOk({ n: 1, f: 1 }, null, 10, true));
  assert.ok(bidOk({ n: 3, f: 1 }, { n: 6, f: 6 }, 10, true));
  assert.ok(!bidOk({ n: 3, f: 1 }, { n: 7, f: 2 }, 10, true));
  assert.ok(!bidOk({ n: 6, f: 6 }, { n: 3, f: 1 }, 10, true));
  assert.deepEqual(lowestBid({ n: 6, f: 6 }, 10, true), { n: 3, f: 1 });
  assert.deepEqual(lowestBid({ n: 3, f: 1 }, 10, true), { n: 7, f: 2 });
  assert.deepEqual(lowestBid({ n: 10, f: 6 }, 10, true), { n: 5, f: 1 }); // über allen Würfeln geht es nur noch mit Jokern weiter
  assert.equal(lowestBid({ n: 10, f: 1 }, 10, true), null);
  for (const joker of [true, false]) {
    // Vom kleinsten Gebot aus kommt jedes Gebot genau einmal dran.
    const seen = [];
    for (let b = lowestBid(null, 8, joker); b; b = lowestBid(b, 8, joker)) seen.push(bidRank(b, joker));
    assert.equal(seen.length, 8 * faces(joker).length);
    assert.equal(new Set(seen).size, seen.length);
  }
});

test('Gebot auf Joker: nur echte Joker zählen, beim Anzweifeln, nach Abstand und bei der Punktlandung', () => {
  const hands = { Anna: [1, 5, 5, 2], Ben: [1, 3, 3, 6] };
  let g = game(hands, { loss: 'abstand' });
  g.bid('Anna', { n: 3, f: 1 });
  g.doubt('Ben');
  assert.equal(g.state.result.count, 2);
  assert.equal(g.state.result.loser, 'Anna');
  assert.equal(g.state.result.lost, 1);
  g = game(hands, { spot: true });
  g.bid('Anna', { n: 2, f: 1 });
  g.spot('Ben');
  assert.equal(g.state.result.loser, null);
});

test('Anzweifeln: wahr kostet den Zweifler einen Würfel, falsch den Bieter; der Verlierer fängt an', () => {
  const hands = { Anna: [1, 3, 5], Ben: [5, 5, 2] };
  assert.equal(countFace([1, 5, 5], 5, true), 3);
  let g = game(hands);
  g.bid('Anna', { n: 4, f: 5 }); // drei Fünfen + ein Joker
  g.doubt('Ben');
  assert.equal(g.state.result.count, 4);
  assert.equal(g.state.result.loser, 'Ben');
  g.next();
  assert.equal(g.state.starter, 'Ben');
  assert.equal(g.total(), 5);
  g = game(hands, { joker: false });
  g.bid('Anna', { n: 4, f: 5 });
  g.doubt('Ben');
  assert.equal(g.state.result.loser, 'Anna');
});

test('Verlust nach Abstand, Ausscheiden und Spielende mit Plätzen', () => {
  const g = game({ Anna: [2, 3], Ben: [2, 3], Cleo: [4, 4] }, { loss: 'abstand' });
  g.bid('Anna', { n: 5, f: 6 });
  g.doubt('Ben');
  assert.equal(g.state.result.lost, 2); // fehlt um 5, hat aber nur 2
  assert.equal(g.state.players[0].place, 3);
  g.next();
  assert.equal(g.state.starter, 'Ben'); // Anna ist raus: der Nächste fängt an
  g.remove('Cleo');
  assert.ok(g.over);
  assert.deepEqual(g.state.players.map((p) => p.place), [3, 1, 2]);
});

test('Verfluchter Würfel: springt beim Aufdecken immer um, gezählt wird danach', () => {
  for (let seed = 0; seed < 60; seed++) {
    const g = createGame({ players: ['Anna', 'Ben'], settings: { ...PLAIN, curse: true }, seed });
    g.roll('Anna');
    g.roll('Ben');
    const before = structuredClone(g.state.hands);
    const { name, i } = g.state.curse;
    g.bid(g.state.turn, { n: 4, f: 4 });
    g.doubt(g.state.turn);
    const r = g.state.result;
    assert.notEqual(r.curse.to, r.curse.from);
    assert.equal(before[name][i], r.curse.from);
    assert.equal(g.state.hands[name][i], r.curse.to);
    assert.equal(r.count, countFace([...g.state.hands.Anna, ...g.state.hands.Ben], 4, true));
    const was = countFace([...before.Anna, ...before.Ben], 4, true) >= 4;
    assert.equal(r.curse.turned, was !== r.truth);
  }
});

test('Flüsterwürfel: ein fremder Würfel, einmal pro Runde, nur wenn eingeschaltet', () => {
  const g = game({ Anna: [2, 2], Ben: [6, 6], Cleo: [6, 6] }, { whisper: true });
  g.whisper('Anna');
  assert.equal(g.state.whispers.Anna, 6);
  assert.throws(() => g.whisper('Anna'));
  assert.throws(() => game({ Anna: [2], Ben: [3] }).whisper('Anna'));
});

test('Herzklopfen: exakte Chance aus öffentlichen Zahlen, je unwahrscheinlicher, desto schneller', () => {
  assert.ok(Math.abs(bidChance(1, 2, false) - 11 / 36) < 1e-12);
  assert.ok(Math.abs(bidChance(2, 2, true) - 1 / 9) < 1e-12);
  assert.equal(heartBpm(0.6), 0);
  let last = -1;
  for (let n = 1; n <= 20; n++) {
    const b = heartBpm(bidChance(n, 20, true));
    assert.ok(b >= last);
    last = b;
  }
  assert.ok(last > 145);
});

test('jede Kombination der Zutaten und Regeln läuft bis zum Ende', () => {
  for (let k = 0; k < 256; k++) {
    const g = createGame({ players: ['A', 'B', 'C', 'D', 'E'].slice(0, 2 + (k % 4)), seed: k, settings: { dice: 3 + (k % 4), whisper: !!(k & 1), heart: !!(k & 2), curse: !!(k & 4), joker: !!(k & 8), loss: k & 16 ? 'abstand' : 'eins' } });
    const S = g.state;
    let i = 0;
    while (!g.over && i++ < 3000) {
      if (g.phase === 'wuerfeln') g.alive().forEach((p) => g.roll(p.name));
      else if (g.phase === 'aufdecken') g.next();
      else {
        if (S.settings.whisper && !S.whispers[S.turn]) g.whisper(S.turn);
        const low = lowestBid(S.bid, g.total(), S.settings.joker);
        if (S.bid && (!low || bidChance(S.bid.n, g.total(), S.settings.joker) < 0.3)) g.doubt(S.turn);
        else g.bid(S.turn, low);
      }
    }
    assert.ok(g.over, 'Kombination ' + k);
    assert.deepEqual(S.players.map((p) => p.place).sort(), S.players.map((_, j) => j + 1));
    awards(S);
  }
});

/* ---------- Sensor ---------- */
const run = (d, samples) => samples.map((s) => d.feed(...s)).filter((x) => x !== null);
test('Schütteln: genug Anschläge und dann Ruhe = Wurf; Aufheben allein nicht; Zittern des Motors stört die Ruhe nicht', () => {
  const shakeS = [];
  let t = 0;
  for (let i = 0; i < 60; i++, t += 16) shakeS.push([i % 8 < 4 ? 14 : -14, 2, 9, t]);
  for (let i = 0; i < 60; i++, t += 16) shakeS.push([i % 2 ? 1 : -1, 0, 9.8, t]); // Motor: ±1
  const ev = run(createShake(), shakeS);
  assert.ok(ev.filter((e) => e.hit).length >= 5);
  assert.equal(ev.filter((e) => e.done).length, 1);
  const lift = Array.from({ length: 200 }, (_, i) => [0, i < 5 ? i * 4 : 6, 8, i * 16]);
  assert.equal(run(createShake(), lift).filter((e) => e.done).length, 0);
});
test('Ankippen: öffnet erst, nachdem das Handy flach lag; beide Vorzeichen (Android, iOS)', () => {
  const at = (deg, from, n, sign) => Array.from({ length: n }, (_, i) => [0, sign * 9.8 * Math.sin((deg * Math.PI) / 180), sign * 9.8 * Math.cos((deg * Math.PI) / 180), from + i * 16]);
  for (const sign of [1, -1]) {
    const d = createTilt();
    assert.deepEqual(run(d, at(45, 0, 60, sign)), []); // in der Hand: bleibt zu
    assert.deepEqual(run(d, at(2, 1000, 60, sign)), []);
    assert.deepEqual(run(d, at(45, 2000, 60, sign)), [true]);
    assert.deepEqual(run(d, at(3, 3000, 60, sign)), [false]);
  }
});

/* ---------- Vibration ---------- */
test('Muster: höchstens 99 Einträge (Browser-Grenze), Flüstern hat genau so viele Schläge wie Augen', () => {
  for (let v = 1; v <= 6; v++) assert.equal(whisperPattern(v).filter((_, i) => i % 2 === 0).length, v);
  for (const p of [drumPattern(), landPattern(6), whisperPattern(6)]) {
    assert.ok(p.length < 99);
    assert.equal(p.length % 2, 1);
    assert.ok(p.every((x) => Number.isInteger(x) && x > 0));
  }
  assert.ok(Math.abs(duration(drumPattern()) - TUNE.reveal.drumMs) < 200);
});
test('Vorrang: Herzklopfen und Gebote unterbrechen das Flüstern nie', () => {
  const calls = [];
  const had = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: (p) => calls.push(p) }, configurable: true });
  try {
    let t = 0;
    const f = createFeel(() => ({ vibrate: true, sound: false }), () => t);
    f.heartbeat();
    f.whisper(4);
    assert.deepEqual(calls.at(-1), whisperPattern(4));
    const n = calls.length;
    const end = duration(whisperPattern(4)) + 600;
    for (t = 50; t < end; t += 100) {
      f.heartbeat();
      f.bid();
      f.clack(1);
    }
    assert.equal(calls.length, n);
    t = end + 1;
    f.heartbeat();
    assert.equal(calls.length, n + 1);
    assert.ok(PRIO.whisper > PRIO.normal && PRIO.normal > PRIO.heart);
  } finally {
    if (had) Object.defineProperty(globalThis, 'navigator', had);
    else delete globalThis.navigator;
  }
});

/* ---------- Punktlandung und Geister ---------- */
const player = (g, name) => g.state.players.find((p) => p.name === name);

test('Punktlandung: genau bringt einen Würfel zurück (nie über den Anfang), zu viel und zu wenig kosten genau einen', () => {
  const hands = { Anna: [5, 5, 2], Ben: [5, 3], Cleo: [4, 4] };
  const call = (n, settings) => {
    const g = game(hands, { spot: true, dice: 3, loss: 'abstand', ...settings });
    g.bid('Anna', { n, f: 5 });
    g.spot('Ben');
    return g;
  };
  let g = call(3);
  assert.deepEqual([g.state.result.loser, g.state.result.gain, player(g, 'Ben').dice], [null, 1, 3]);
  g.next();
  assert.equal(g.state.starter, 'Ben');
  for (const n of [2, 6]) {
    g = call(n);
    assert.deepEqual([g.state.result.loser, g.state.result.lost, player(g, 'Ben').dice], ['Ben', 1, 1]);
  }
  g = game({ Anna: [5, 5, 2], Ben: [5, 3, 3] }, { spot: true, dice: 3 });
  g.bid('Anna', { n: 3, f: 5 });
  assert.throws(() => g.spot('Anna'), 'nicht am Zug');
  g.spot('Ben');
  assert.deepEqual([g.state.result.gain, player(g, 'Ben').dice], [0, 3]);
  assert.deepEqual(awards(g.state).punkt, { names: ['Ben'], n: 1 });
  assert.equal(awards(g.state).spuernase, null);
  assert.throws(() => call(3, { spot: false }));
});

/** Vier Personen, Anna ist nach Runde 1 raus. */
function haunted(settings = {}) {
  const g = game({ Anna: [2], Ben: [3, 3, 3, 3, 3], Cleo: [4, 4, 4, 4, 4], Dora: [6, 6, 6, 6, 6] }, { ghosts: true, dice: 5, ...settings });
  g.bid('Anna', { n: 16, f: 5 });
  g.doubt('Ben');
  return g;
}
const rollAll = (g) => g.alive().forEach((p) => g.roll(p.name));
/** Nächste Runde bis zum Aufdecken; Anna tippt `right` ? richtig : falsch. */
function ghostRound(g, right) {
  g.next();
  rollAll(g);
  const n = g.total();
  g.bid(g.state.turn, { n, f: 2 });
  const truth = g.alive().every((p) => g.state.hands[p.name].every((d) => d === 1 || d === 2));
  g.tip('Anna', right ? truth : !truth);
  g.doubt(g.state.turn);
}

test('Geister: ein Tipp und ein Schreck pro Runde, nur ausgeschieden und nur beim Bieten', () => {
  const g = haunted();
  assert.throws(() => g.tip('Anna', true), 'nicht beim Aufdecken');
  g.next();
  rollAll(g);
  assert.throws(() => g.tip('Anna', true), 'erst nach einem Gebot');
  assert.throws(() => g.spook('Ben', 'Cleo'), 'Lebende spuken nicht');
  assert.throws(() => g.spook('Anna', 'Anna'));
  g.spook('Anna', 'Ben');
  assert.throws(() => g.spook('Anna', 'Cleo'));
  g.bid(g.state.turn, { n: 1, f: 2 });
  assert.throws(() => g.tip('Ben', true));
  assert.throws(() => g.tip('Anna', 'ja'));
  g.tip('Anna', false);
  assert.throws(() => g.tip('Anna', true));
  // der Tipp gilt für das letzte Gebot, nicht für das, bei dem getippt wurde
  g.bid(g.state.turn, { n: g.total(), f: 6 });
  g.doubt(g.state.turn);
  assert.equal(g.state.result.tips[0].ok, !g.state.result.truth);
  const off = haunted({ ghosts: false });
  off.next();
  rollAll(off);
  assert.throws(() => off.spook('Anna', 'Ben'));
});

test('Geister: genug richtige Tipps bringen einmal zurück, Plätze bleiben eindeutig; wer nach Hause geht, spukt nicht', () => {
  const g = haunted();
  ghostRound(g, false);
  assert.equal(player(g, 'Anna').right || 0, 0);
  ghostRound(g, true);
  assert.deepEqual(g.state.result.back, []);
  ghostRound(g, true);
  assert.deepEqual(g.state.result.back, ['Anna']);
  g.remove('Dora'); // Platz 3, Anna hatte 4
  assert.equal(player(g, 'Dora').place, 3);
  g.next();
  assert.deepEqual([player(g, 'Anna').dice, player(g, 'Anna').place, player(g, 'Dora').place], [1, null, 4]);
  rollAll(g);
  g.bid(g.state.turn, { n: 1, f: 2 });
  assert.throws(() => g.tip('Dora', true));
  // zweites Mal raus: spukt, kommt aber nicht wieder
  player(g, 'Anna').dice = 0;
  player(g, 'Anna').place = 3;
  g.tip('Anna', true);
  g.doubt(g.state.turn);
  assert.deepEqual(g.state.result.back, []);
});

test('Geister und Punktlandung: Zufallsspiele enden immer, mit eindeutigen Plätzen', () => {
  let back = 0;
  for (let k = 0; k < 150; k++) {
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].slice(0, 2 + (k % 6));
    const g = createGame({ players: names, seed: k, settings: { dice: 3, curse: !!(k & 1), loss: k & 2 ? 'abstand' : 'eins' } });
    const S = g.state;
    let i = 0;
    while (!g.over && i++ < 5000) {
      if (g.phase === 'wuerfeln') rollAll(g);
      else if (g.phase === 'aufdecken') g.next();
      else {
        if (S.bid) S.players.filter((p) => !p.dice && !(p.name in S.tips)).forEach((p) => g.tip(p.name, bidChance(S.bid.n, g.total(), true) > 0.4));
        const low = lowestBid(S.bid, g.total(), true);
        if (S.bid && i % 11 === 0) g.spot(S.turn);
        else if (S.bid && (!low || bidChance(S.bid.n, g.total(), true) < 0.4)) g.doubt(S.turn);
        else g.bid(S.turn, low);
      }
      assert.ok(S.players.every((p) => p.dice <= 3));
    }
    assert.ok(g.over, 'Spiel ' + k);
    assert.deepEqual(S.players.map((p) => p.place).sort(), names.map((_, j) => j + 1));
    back += S.players.filter((p) => p.returned).length;
  }
  assert.ok(back > 10);
});
