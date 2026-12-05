import test from 'node:test';
import assert from 'node:assert/strict';
import { makePiece, sightPieces, sightRecord, sightPool } from '../games/inselmelodie/sightread.js';
import { defaultProgress } from '../games/inselmelodie/session.js';
import { ISLANDS } from '../games/inselmelodie/world.js';
import { dailyEvent } from '../games/inselmelodie/daily.js';

const doneUpTo = (p, n) => { for (const isl of ISLANDS.slice(0, n)) for (const t of isl.tasks) p.tasks[t.id] = { stars: 2, plays: 1 }; };

test('Vom-Blatt-Stücke: nur gelernte Noten, volle Takte, Anfang und Schluss auf dem Grundton', () => {
  const pool = [60, 62, 64, 65, 67];
  for (let seed = 1; seed < 200; seed++) {
    const n = makePiece(pool, seed * 2654435761, 4);
    assert.ok(n.every((x) => pool.includes(x.midi)));
    assert.equal(n.reduce((a, x) => a + x.beats, 0), 16);
    assert.equal(n.filter((x) => x.bar).length, 4);
    assert.equal(n[0].midi, 60);
    assert.equal(n.at(-1).midi, 60);
    for (let i = 1; i < n.length; i++) assert.ok(Math.abs(pool.indexOf(n[i].midi) - pool.indexOf(n[i - 1].midi)) <= 3);
  }
});

test('Heute drei feste Stücke, morgen andere, mehr auf Wunsch; passend zur Insel', () => {
  const p = defaultProgress();
  assert.equal(sightPieces(p), null); // noch nichts gelernt
  doneUpTo(p, 3);
  p.boat = 'i2';
  const a = sightPieces(p, new Date(2026, 11, 5, 9));
  assert.equal(a.pieces.length, 3);
  assert.deepEqual(sightPieces(p, new Date(2026, 11, 5, 18)).pieces[0].notes, a.pieces[0].notes);
  assert.notDeepEqual(sightPieces(p, new Date(2026, 11, 6, 9)).pieces[0].notes, a.pieces[0].notes);
  p.sight.more = 2;
  assert.equal(sightPieces(p, new Date(2026, 11, 6, 10)).pieces.length, 5);
  doneUpTo(p, 8);
  p.boat = 'i7';
  assert.ok(sightPool(p).pool.includes(70)); // B auf der Blumeninsel
  const withB = sightPieces(p, new Date(2026, 11, 7)).pieces.flatMap((x) => x.notes).filter((x) => x.midi === 70);
  assert.ok(withB.every((x) => x.acc === 'b'));
});

test('Ergebnis und Tagesaufgabe', () => {
  const p = defaultProgress();
  doneUpTo(p, 3);
  sightPieces(p);
  sightRecord(p, 1, 2);
  sightRecord(p, 1, 3);
  assert.equal(p.sight.stars[1], 3);
  assert.equal(p.sight.total, 1);
  p.daily = { day: p.sight.day, quests: [{ kind: 'sight', need: 2, have: 0, done: false }], days: [] };
  dailyEvent(p, { t: 'task', kind: 'song', sight: true });
  assert.equal(p.daily.quests[0].have, 1);
});

test('Die Stücke des Tages bleiben gleich, auch wenn das Boot weiterfährt', () => {
  const p = defaultProgress();
  doneUpTo(p, 8);
  p.boat = 'i7';
  const day = new Date(2026, 11, 5, 9);
  const a = sightPieces(p, day).pieces.map((x) => x.notes.map((n) => n.midi).join());
  p.boat = 'i8';
  assert.deepEqual(sightPieces(p, day).pieces.map((x) => x.notes.map((n) => n.midi).join()), a);
});
