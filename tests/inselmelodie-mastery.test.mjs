import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultProgress, islandOpen, nextTask, record, masteryGate, songStages, pendingReveal, MASTER_STARS } from '../games/inselmelodie/session.js';
import { ISLANDS, findTask } from '../games/inselmelodie/world.js';
import { statsReport, addTaskTime, addTime } from '../games/inselmelodie/stats.js';

const finish = (p, idx, stars) => { for (const t of ISLANDS[idx].tasks) p.tasks[t.id] = { stars, plays: 1 }; };

test('Nächste Insel erst mit 2 Sternen überall; Weiter-Üben führt zum schwächsten Stück', () => {
  const p = defaultProgress();
  finish(p, 0, 3);
  finish(p, 1, 1); // alles gespielt, aber nur 1 Stern
  p.revealed = ['i0', 'i1'];
  assert.equal(islandOpen(p, 2), false);
  const nx = nextTask(p);
  assert.ok(nx.mastery);
  assert.equal(nx.island.id, 'i1');
  assert.ok(['song', 'game', 'echo'].includes(nx.task.kind));
  assert.ok(masteryGate(p).missing.length >= 4);
  for (const t of masteryGate(p).missing) p.tasks[t.id].stars = MASTER_STARS;
  assert.equal(islandOpen(p, 2), true);
  assert.equal(pendingReveal(p).id, 'i2');
});

test('Bereits geöffnete Inseln bleiben offen (keine Sperre im Nachhinein)', () => {
  const p = defaultProgress();
  for (let i = 0; i < 9; i++) finish(p, i, 1);
  p.revealed = ISLANDS.slice(0, 9).map((i) => i.id);
  for (let i = 1; i < 9; i++) assert.equal(islandOpen(p, i), true, ISLANDS[i].id);
  assert.equal(islandOpen(p, 9), false); // die neue Insel braucht die Meisterschaft der letzten
  assert.equal(nextTask(p).island.id, 'i8');
});

test('Meisterschaft bei einer Wiederholung schaltet die nächste Insel frei', () => {
  const p = defaultProgress();
  finish(p, 0, 3);
  for (const t of ISLANDS[1].tasks) p.tasks[t.id] = { stars: 3, plays: 1 };
  const last = ISLANDS[1].tasks.find((t) => t.kind === 'song');
  p.tasks[last.id].stars = 1;
  p.collect.push('seestern');
  const r = record(p, last.id, 2);
  assert.equal(r.unlocked, true);
  assert.equal(r.next, 'i2');
});

test('Stufen eines Stücks: Noten, Gefestigt, Takt langsam, Takt mittel', () => {
  const t = findTask('wellenreiten').task;
  assert.deepEqual(songStages({ stars: 2 }, t).map((s) => s.done), [true, false, false, false]);
  assert.deepEqual(songStages({ stars: 3, days: ['a', 'b', 'c'], tempoBy: { langsam: 2, mittel: 1 } }, t).map((s) => s.done), [true, true, true, false]);
  assert.equal(songStages({ stars: 3 }, findTask('saints').task).length, 2); // vereinfachter Rhythmus: keine Takt-Stufen
});

test('Festigen: gute Tage zählen einmal je Tag, Takt-Abzeichen bleiben beim Wiederholen erhalten, Liste zum Festigen', async () => {
  const { reviewList, FEST_DAYS } = await import('../games/inselmelodie/session.js');
  const p = defaultProgress();
  p.revealed = ['i0', 'i1'];
  const d = (n) => new Date(2026, 11, n, 15);
  record(p, 'wellenreiten', 2, d(1));
  p.tasks.wellenreiten.tempoBy = { langsam: 3 };
  assert.equal(record(p, 'wellenreiten', 3, d(1)).fest, null); // gleicher Tag zählt nicht doppelt
  assert.deepEqual(p.tasks.wellenreiten.tempoBy, { langsam: 3 });
  assert.equal(record(p, 'wellenreiten', 1, d(2)).fest, null); // schlechter Tag zählt nicht
  assert.deepEqual(reviewList(p, d(2)).map((x) => x.task.id), ['wellenreiten']);
  assert.equal(record(p, 'wellenreiten', 2, d(2)).fest.again, true);
  assert.deepEqual(reviewList(p, d(2)), []); // heute schon gut gespielt
  const r = record(p, 'wellenreiten', 2, d(5));
  assert.ok(r.fest.done);
  assert.equal(p.tasks.wellenreiten.days.length, FEST_DAYS);
  assert.deepEqual(reviewList(p, d(10)), []);
  assert.equal(reviewList(p, d(25))[0].refresh, true); // nach über 14 Tagen auffrischen
});

test('Statistik-Export: Minuten je Tag, Insel und Aufgabe, ohne Namen', () => {
  const p = defaultProgress();
  p.birdName = 'Kiki';
  finish(p, 0, 2);
  addTime(p, 300, new Date(2026, 11, 5));
  addTaskTime(p, 'erster-ton', 120);
  addTaskTime(p, 'takt:erster-ton', 60);
  addTaskTime(p, 'spielwiese', 90);
  const r = statsReport(p, ISLANDS, new Date(2026, 11, 5, 12));
  assert.equal(r.minutenGesamt, 5);
  assert.equal(r.inseln[0].min, 3);
  const t = r.inseln[0].aufgaben.find((a) => a.id === 'erster-ton');
  assert.equal(t.min, 2);
  assert.equal(t.taktMin, 1);
  assert.equal(r.sonstiges.spielwiese, 1.5);
  assert.ok(!JSON.stringify(r).includes('Kiki'));
});
