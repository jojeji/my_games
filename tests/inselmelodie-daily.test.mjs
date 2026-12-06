import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyQuests, dailyEvent, dailyWeek, dailyPool, learnedNotes } from '../games/inselmelodie/daily.js';
import { defaultProgress } from '../games/inselmelodie/session.js';
import { ISLANDS } from '../games/inselmelodie/world.js';

const day = (d) => new Date(2026, 10, d, 15);
const doneUpTo = (p, n) => { for (const isl of ISLANDS.slice(0, n)) for (const t of isl.tasks) p.tasks[t.id] = { stars: 2, plays: 1, tempoBy: { langsam: 2 } }; };

test('Anfängerin: Aufgaben passen zum Stand (nichts, was sie noch nicht kann)', () => {
  const p = defaultProgress();
  const q = dailyQuests(p, day(28));
  assert.equal(q[0].kind, 'new');
  for (const x of q) assert.ok(['new', 'time'].includes(x.kind), x.kind);
  assert.equal(q.find((x) => x.kind === 'time').need, 180); // 3 Minuten
});

test('Fortgeschritten: drei verschiedene Aufgaben, erste treibt den Lernweg, gleich am selben Tag, neu am nächsten', () => {
  const p = defaultProgress();
  doneUpTo(p, 3);
  const a = dailyQuests(p, day(28)).map((q) => q.kind);
  assert.equal(a.length, 3);
  assert.equal(new Set(a).size, 3);
  assert.equal(a[0], 'new');
  assert.deepEqual(dailyQuests(p, day(28)).map((q) => q.kind), a);
  const seen = new Set();
  for (let d = 1; d <= 20; d++) { p.daily.day = ''; for (const q of dailyQuests(p, day(d))) seen.add(q.kind); }
  assert.ok(seen.size >= 6, [...seen].join(','));
  // Notenaufgabe nur mit gelernten Noten
  for (let d = 1; d <= 20; d++) { p.daily.day = ''; for (const q of dailyQuests(p, day(d))) if (q.kind === 'note') assert.ok(learnedNotes(p).includes(q.note)); }
});

test('Alles geschafft: kein „neuer Schritt“, dafür Sterne verbessern', () => {
  const p = defaultProgress();
  doneUpTo(p, ISLANDS.length);
  assert.equal(dailyQuests(p, day(28))[0].kind, 'better');
});

test('Ereignisse zählen, alle drei = Tagesschatz (einmal), Wochenleiste ohne Strafe', () => {
  const p = defaultProgress();
  doneUpTo(p, 2);
  p.daily.day = '2026-11-28';
  p.daily.quests = [
    { kind: 'songs', need: 2, have: 0, done: false },
    { kind: 'note', note: 62, need: 2, have: 0, done: false },
    { kind: 'time', need: 60, have: 0, done: false },
  ];
  const now = day(28);
  assert.equal(dailyEvent(p, { t: 'task', kind: 'game', stars: 3 }, now).done.length, 0);
  dailyEvent(p, { t: 'task', kind: 'song', stars: 1 }, now);
  assert.equal(dailyEvent(p, { t: 'task', kind: 'song', stars: 1 }, now).done[0].kind, 'songs');
  dailyEvent(p, { t: 'hit', midi: 60 }, now);
  dailyEvent(p, { t: 'hit', midi: 62 }, now);
  dailyEvent(p, { t: 'hit', midi: 62 }, now);
  for (let i = 0; i < 11; i++) assert.equal(dailyEvent(p, { t: 'time', secs: 5 }, now).chest, false);
  const r = dailyEvent(p, { t: 'time', secs: 5 }, now);
  assert.ok(r.chest);
  assert.equal(dailyEvent(p, { t: 'time', secs: 5 }, now).chest, false);
  assert.deepEqual(p.daily.days, ['2026-11-28']);
  const w = dailyWeek(p, 7, now);
  assert.equal(w.length, 7);
  assert.ok(w[6].chest && w[6].today);
  assert.equal(w.filter((d) => d.chest).length, 1);
});

test('Tagesübung: gelernte Noten im Bereich der aktuellen Insel', () => {
  const p = defaultProgress();
  assert.equal(dailyPool(p), null);
  doneUpTo(p, 3);
  p.boat = 'i2';
  const d = dailyPool(p);
  assert.deepEqual(d.pool, [60, 62, 64, 65, 67]);
  doneUpTo(p, 5);
  p.boat = 'i4';
  assert.ok(dailyPool(p).pool.every((m) => m >= 48 && m <= 60));
});

test('Alter Spielstand ohne Tagesaufgaben funktioniert', () => {
  const p = defaultProgress();
  delete p.daily;
  assert.equal(dailyQuests(p, day(28)).length > 0, true);
});
