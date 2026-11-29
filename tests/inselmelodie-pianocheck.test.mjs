import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, noteResult, centsOf, CHECK_NOTES } from '../games/inselmelodie/pianocheck.js';
import { createTracker } from '../games/inselmelodie/tracker.js';
import { midiToFreq } from '../games/inselmelodie/notes.js';

test('Klavier-Check: Grundstimmung, verstimmte und schwebende Tasten', () => {
  const res = {};
  for (const m of CHECK_NOTES) res[m] = noteResult(Array.from({ length: 24 }, (_, i) => -20 + (i % 3) - 1));
  res[64] = noteResult(Array.from({ length: 24 }, () => 22)); // E4 42 Cent höher als der Rest
  res[65] = noteResult(Array.from({ length: 24 }, (_, i) => -20 + (i % 2 ? 12 : -12))); // F4 schwebt
  const ev = evaluate(res);
  assert.equal(ev.base, -20);
  const e = ev.notes.find((n) => n.midi === 64);
  assert.equal(e.dev, 42);
  assert.equal(e.level, 'deutlich');
  assert.ok(ev.notes.find((n) => n.midi === 65).beats);
  assert.equal(ev.notes.find((n) => n.midi === 60).level, 'ok');
  assert.equal(ev.offsets[64], 42);
  assert.equal(ev.offsets[60], undefined); // unauffällige Tasten bleiben ohne Einzelwert
  assert.ok(Math.abs(centsOf(midiToFreq(64) * 2 ** (10 / 1200), 64) - 10) < 1e-9);
});

test('Einzelton-Kalibrierung: eine 60 Cent zu hohe E-Taste zählt als E, ein sauberes F bleibt F', () => {
  const feed = (tr, freq) => { let ev = null; let t = 0; for (let i = 0; i < 4; i++) tr.push({ t: (t += 16), rms: 0.0005, freq: 0, clarity: 0 }); for (let i = 0; i < 8; i++) ev = tr.push({ t: (t += 16), rms: 0.1, freq, clarity: 0.97 }) || ev; return ev?.midi; };
  const eSharp = midiToFreq(64) * 2 ** (60 / 1200);
  assert.equal(feed(createTracker(), eSharp), 65); // ohne Check: als F erkannt
  assert.equal(feed(createTracker({ noteOffsets: { 64: 60 } }), eSharp), 64);
  assert.equal(feed(createTracker({ noteOffsets: { 64: 60 } }), midiToFreq(65)), 65);
});
