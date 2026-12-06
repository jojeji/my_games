import test from 'node:test';
import assert from 'node:assert/strict';
import { createTempoRun, noteTimes, TEMPO } from '../games/inselmelodie/tempo.js';
import { parseMelody } from '../games/inselmelodie/music.js';
import { ISLANDS } from '../games/inselmelodie/world.js';

const mel = parseMelody('C4 D4 E4:2 | G4 G4 C4:2');

test('Zeitpunkte nach Notenwerten', () => {
  assert.deepEqual(noteTimes(mel, 60), [0, 1, 2, 4, 5, 6]);
});

test('Genau im Takt: drei Sterne; Abweichungen werden abgestuft', () => {
  const run = createTempoRun(mel, { bpm: 60 });
  run.times.forEach((t, i) => run.input(mel[i].midi, t + 0.03));
  const s = run.summary();
  assert.equal(s.perfekt, 6);
  assert.equal(s.stars, 3);
  assert.equal(s.tendency, 'genau');
  const r2 = createTempoRun(mel, { bpm: 60 });
  assert.equal(r2.input(60, 0.18).grade, 'gut');
  assert.equal(r2.input(62, 1 - 0.28).grade, 'knapp');
});

test('Zu spät = verpasst, das Stück läuft weiter; nur falsche Tasten kosten extra', () => {
  const run = createTempoRun(mel, { bpm: 60 });
  run.input(60, 0);
  assert.deepEqual(run.tick(1 + TEMPO.late + 0.01), [1]); // D nie gespielt
  assert.equal(run.want, 64);
  assert.equal(run.input(62, 1.5).type, 'late'); // D kommt zu spät: Zeitfehler (schon verpasst), kein Fehlgriff
  assert.equal(run.input(65, 1.6).type, 'wrong'); // F gibt es hier nicht: Fehlgriff
  run.input(64, 2);
  run.input(67, 4.3); // knapp spät
  run.input(67, 5);
  run.input(60, 6);
  const s = run.summary();
  assert.equal(s.missed, 1);
  assert.equal(s.wrong, 1);
  assert.equal(s.knapp, 1);
  assert.equal(s.stars, 2);
  assert.ok(run.done);
});

test('Ein Ton für eine spätere Note überspringt die verpassten; Einzählen zählt nicht', () => {
  const run = createTempoRun(mel, { bpm: 60 });
  assert.equal(run.input(55, -2).type, 'ignored');
  run.input(60, 0);
  const r = run.input(64, 2.05); // D ausgelassen
  assert.equal(r.index, 2);
  assert.equal(run.result(1).grade, 'missed');
});

test('Wiederholte Töne: zwei G hintereinander werden einzeln gewertet', () => {
  const run = createTempoRun(mel, { bpm: 92 });
  const t = run.times;
  assert.equal(run.input(67, t[3]).index, 3);
  assert.notEqual(run.input(67, t[3] + 0.05).type, 'hit', 'derselbe Anschlag doppelt erkannt darf die nächste Note nicht vorwegnehmen');
  assert.equal(run.result(4), null);
  assert.equal(run.wrong, 0);
});

test('Zeitfenster benachbarter Noten überlappen bei der höchsten Stufe nicht (Achtel gibt es nicht)', () => {
  const spb = 60 / Math.max(...TEMPO.speeds.map((s) => s.bpm));
  assert.ok(TEMPO.early + TEMPO.late < spb + 0.1);
  for (const isl of ISLANDS.filter((i) => !i.tempoGate)) for (const t of isl.tasks) if (t.kind === 'song') for (const n of t.notes) assert.ok(n.beats >= 1, t.id); // Achtel nur im Rhythmusmeer (dort engere Fenster je Note)
});

test('Richtige Taste deutlich zu früh: „zu früh“, kein Fehlgriff, die Note bleibt offen', () => {
  const run = createTempoRun(mel, { bpm: 60 });
  run.input(60, 0);
  assert.equal(run.input(62, 0.5).type, 'early');
  assert.equal(run.wrong, 0);
  assert.equal(run.input(62, 1).grade, 'perfekt');
});

test('Pausen und Achtel im Takt-Modus: Pausen zählen nicht, Fenster bei Achteln enger', async () => {
  const { parseMelody: pm } = await import('../games/inselmelodie/music.js');
  const notes = pm('C4 P C4:0.5 C4:0.5 D4');
  const run = createTempoRun(notes, { bpm: 60 });
  assert.deepEqual(run.times, [0, 1, 2, 2.5, 3]);
  assert.equal(run.input(60, 0.02).grade, 'perfekt');
  assert.equal(run.want, 60); // die Pause wird übersprungen
  assert.equal(run.input(60, 2.0).index, 2);
  assert.equal(run.input(60, 2.1).type, 'early', 'doppelt erkannter Anschlag nimmt die nächste Achtel nicht vorweg');
  assert.equal(run.input(60, 2.52).index, 3);
  run.input(62, 3);
  const s = run.summary();
  assert.equal(s.perfekt, 4);
  assert.equal(s.stars, 3);
});
