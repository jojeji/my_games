import test from 'node:test';
import assert from 'node:assert/strict';
import { noteSeen, sureness, weightOf, weakest, addTime, lastDays, defaultStats, SLOW_MS } from '../games/inselmelodie/stats.js';
import { noteGameNotes, defaultProgress } from '../games/inselmelodie/session.js';

test('Sicherheit: Fehlgriffe und langes Zögern senken sie, wenige Versuche zählen vorsichtig', () => {
  const p = { stats: defaultStats() };
  assert.ok(Math.abs(sureness(p, 60) - 0.8) < 1e-9); // ungeübt: Startwert
  for (let i = 0; i < 10; i++) noteSeen(p, 60, { firstTry: true, ms: 900 });
  for (let i = 0; i < 10; i++) noteSeen(p, 62, { firstTry: i % 2 === 0, ms: 900 });
  for (let i = 0; i < 10; i++) noteSeen(p, 64, { firstTry: true, ms: SLOW_MS + 500 });
  assert.ok(sureness(p, 60) > 0.9);
  assert.ok(sureness(p, 62) < 0.6);
  assert.ok(sureness(p, 64) < sureness(p, 60)); // getroffen, aber lange gesucht
  noteSeen(p, 65, { firstTry: false, ms: 900 });
  assert.ok(sureness(p, 65) > 0.5, 'ein einzelner Fehlgriff macht eine Note nicht gleich unsicher');
  assert.deepEqual(weakest(p, [60, 62, 64], 2), [62, 64]);
  assert.ok(weightOf(p, 62) > 2.5 && weightOf(p, 60) === 1);
});

test('Notenspiel bringt unsichere Noten öfter, aber jede Note mindestens einmal und nie doppelt hintereinander', () => {
  const p = { stats: defaultStats() };
  for (let i = 0; i < 12; i++) noteSeen(p, 62, { firstTry: false, ms: 4000 });
  let d = 0, c = 0;
  for (let seed = 1; seed < 200; seed++) {
    const ns = noteGameNotes([60, 62, 64, 65, 67], 16, (seed * 2654435761) >>> 0, (m) => weightOf(p, m)).map((n) => n.midi); // gestreute Seeds (aufeinanderfolgende ähneln sich)
    assert.equal(ns.length, 16);
    for (const m of [60, 62, 64, 65, 67]) assert.ok(ns.includes(m));
    for (let i = 1; i < ns.length; i++) assert.notEqual(ns[i], ns[i - 1]);
    d += ns.filter((m) => m === 62).length;
    c += ns.filter((m) => m === 60).length;
  }
  // C ist ungeübt (leicht erhöhtes Gewicht), D sehr unsicher: D kommt deutlich öfter
  assert.ok(d > 1.6 * c, `D ${d} mal, C ${c} mal`);
});

test('Übungszeit je Tag, letzte 7 Tage', () => {
  const p = defaultProgress();
  const day = new Date(2026, 10, 28, 15);
  addTime(p, 30, day);
  addTime(p, 25, day);
  addTime(p, 60, new Date(2026, 10, 26, 9));
  const w = lastDays(p, 7, day);
  assert.equal(w.length, 7);
  assert.equal(w[6].secs, 55);
  assert.equal(w[4].secs, 60);
  assert.equal(w[6].label, 'Sa');
});
