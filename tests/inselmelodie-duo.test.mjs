// Beide Hände gleichzeitig: Notenschrift, Wartemodus mit zwei Tönen und das Zuhören (duo.js) mit künstlichen Klaviertönen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMelody, tonesOf, bassUnder } from '../games/inselmelodie/music.js';
import { createRun } from '../games/inselmelodie/session.js';
import { createDuo, related, DUO } from '../games/inselmelodie/duo.js';
import { ISLANDS } from '../games/inselmelodie/world.js';
import { staffLayout } from '../games/inselmelodie/staff.js';
import { render, speech, mix, SR } from './helpers/piano-synth.mjs';
import { runSignal } from './helpers/inselmelodie-run.mjs';

const N = 8192;
const SONGS = ISLANDS.flatMap((i) => i.tasks).filter((t) => t.notes?.some((n) => n.bass));

/** Fenster alle 50 ms wie in mic.js; handler(ev, t) liefert die nächste Vorgabe oder undefined. */
function listen(sig, duo, handler, { from = 0.2, to = sig.length / SR } = {}) {
  for (let t = from; t < to; t += DUO.every / 1000) {
    const e = Math.round(t * SR);
    if (e < N) continue;
    const ev = duo.push({ t: t * 1000, buf: sig.subarray(e - N, e), sr: SR });
    if (ev && handler(ev, t) === false) return;
  }
}
const spec = (want, hold = []) => ({ want, hold, lo: 48, hi: 72 });
/** Ereignisse für einen Griff ab 0,5 s */
function grip(play, want, { gap = 0, vel = 0.15, noise = 0.0015 } = {}) {
  const sig = render(play.map((midi, i) => ({ midi, at: 0.5 + i * gap, dur: 1.4, vel })), { seconds: 2.2, noise, weakFundamental: 0.4 });
  const duo = createDuo();
  duo.set(spec(want));
  const out = [];
  listen(sig, duo, (ev) => { out.push(ev); return ev.type !== 'hit'; });
  return out;
}

test('Notenschrift: Bass unter der Melodie, liegender Bass', () => {
  const m = parseMelody('E4+C3:4^5 D4 E4:2 | C4');
  assert.deepEqual(m[0], { midi: 64, beats: 1, bar: false, bass: { midi: 48, beats: 4, finger: 5 } });
  assert.deepEqual(tonesOf(m[0]), [48, 64]);
  assert.deepEqual(tonesOf(m[1]), [62]);
  assert.deepEqual(m.map((_, i) => bassUnder(m, i)), [null, 48, 48, null]);
  assert.equal(staffLayout([48, 64], 'duo').kind, 'grand');
});

test('Wartemodus: beide Töne in beliebiger Reihenfolge, eine falsche Taste verwirft den richtigen nicht', () => {
  for (const order of [[48, 64], [64, 48]]) {
    const run = createRun(parseMelody('E4+C3:4 D4'));
    assert.deepEqual(run.wants, [48, 64]);
    assert.equal(run.input(order[0]).result, 'part');
    assert.equal(run.input(order[0]).result, 'part'); // dieselbe Taste noch einmal: kein Fehlgriff
    assert.equal(run.index, 0);
    assert.equal(run.input(65).result, 'miss');
    assert.deepEqual(run.wants, [order[1]]);
    assert.equal(run.input(order[1]).result, 'hit');
    assert.equal(run.want, 62);
    assert.equal(run.input(62).result, 'hit');
    assert.ok(run.done);
    assert.equal(run.misses, 1);
  }
});

test('Stücke: nur Griffe, die das Mikrofon unterscheiden kann; Bässe füllen ihren Takt', () => {
  assert.ok(SONGS.length >= 5);
  for (const t of SONGS) {
    let bar = 0;
    let bass = 0;
    for (const n of t.notes) {
      if (n.bass) assert.ok(!related(n.bass.midi, n.midi), `${t.title}: ${n.bass.midi}+${n.midi} (Oktave oder Duodezime)`);
      bar += n.beats;
      bass += n.bass?.beats || 0;
      if (n.bar) { assert.equal(bar, 4, t.title); assert.equal(bass, 4, `${t.title}: Bass füllt den Takt`); bar = 0; bass = 0; }
    }
  }
});

test('Griffe: zusammen oder bis 0,3 s versetzt erkannt, halbe Griffe und falsche Tasten nicht', () => {
  const pairs = [...new Set(SONGS.flatMap((t) => t.notes.filter((n) => n.bass).map((n) => tonesOf(n).join())))].map((s) => s.split(',').map(Number));
  for (const [a, b] of pairs) {
    for (const gap of [0, 0.15, 0.3]) assert.equal(grip([a, b], [a, b], { gap }).at(-1)?.type, 'hit', `${a}+${b} Versatz ${gap}`);
    for (const only of [a, b]) {
      const ev = grip([only], [a, b]);
      assert.ok(!ev.some((e) => e.type === 'hit'), `${a}+${b}, nur ${only}`);
      assert.deepEqual(ev[0], { type: 'part', have: [only], missing: [a + b - only] });
    }
    for (const x of [b - 2, b + 1, b + 2]) {
      const ev = grip([a, x], [a, b]);
      assert.ok(!ev.some((e) => e.type === 'hit'), `${a}+${b}, gespielt ${a}+${x}`);
    }
  }
});

test('Ganze Stücke: liegender Bass stört die Melodie nicht, keine falschen Tasten gemeldet', () => {
  for (const t of SONGS) for (const bassVel of [0.1, 0.2]) {
    const gap = 0.8;
    const ns = [];
    const at = [];
    let s = 0.5;
    for (const n of t.notes) {
      at.push(s);
      ns.push({ midi: n.midi, at: s, dur: n.beats * gap * 0.95, vel: 0.15 });
      if (n.bass) ns.push({ midi: n.bass.midi, at: s + 0.03, dur: n.bass.beats * gap * 0.97, vel: bassVel });
      s += n.beats * gap;
    }
    const sig = render(ns, { seconds: s + 1, weakFundamental: 0.4 });
    const duo = createDuo();
    const run = createRun(t.notes);
    const next = () => { const u = bassUnder(t.notes, run.index); duo.set(run.done ? null : spec(run.wants, u === null ? [] : [u])); };
    next();
    let late = 0;
    listen(sig, duo, (ev, now) => {
      assert.notEqual(ev.type, 'wrong', `${t.title} bei Note ${run.index}: ${ev.midi}`);
      if (ev.type !== 'hit') return true;
      late = Math.max(late, now - at[run.index]);
      ev.midis.forEach((m) => run.input(m));
      next();
      return !run.done;
    });
    assert.ok(run.done, `${t.title} (Bass ${bassVel}): nur ${run.index} von ${t.notes.length}`);
    assert.ok(late < 0.5, `${t.title}: ${late.toFixed(2)} s verzögert`);
  }
});

test('Weiterklingen und Sprache lösen nichts aus', () => {
  // C3 und E4 klingen aus; gesucht werden dieselben Töne noch einmal und ein Oberton (G4)
  const sig = render([{ midi: 48, at: 0.5, dur: 3, vel: 0.25 }, { midi: 64, at: 0.5, dur: 3, vel: 0.2 }], { seconds: 3.6 });
  for (const want of [[48, 64], [64], [67]]) {
    const duo = createDuo();
    duo.set(spec([48, 64]));
    let first = true;
    const after = [];
    listen(sig, duo, (ev) => { if (first) { assert.equal(ev.type, 'hit'); first = false; duo.set(spec(want, [48])); } else after.push(ev); });
    assert.deepEqual(after.filter((e) => e.type !== 'none'), [], `gesucht ${want}`);
  }
  let hits = 0;
  let wrong = 0;
  for (const [seed, f0] of [[7, [110, 220]], [8, [165, 260]], [9, [250, 400]]]) for (const want of [[48, 64], [55, 62]]) {
    const talk = mix(speech({ seconds: 20, seed, f0 }), render([], { seconds: 20 }));
    const duo = createDuo();
    duo.set(spec(want));
    listen(talk, duo, (ev) => { if (ev.type === 'hit') hits++; if (ev.type === 'wrong') wrong++; duo.set(spec(want)); });
  }
  assert.equal(hits, 0, 'Sprache als Griff gewertet');
  assert.ok(wrong <= 4, `Sprache als falsche Taste gewertet: ${wrong} in 2 min`);
});

/** Einstimmig, jede zweite Note leise; der alte Ton klingt `hold` s weiter. want = was das Spiel erwartet. */
function melody(played, want, { hold = 1.5, soft = 0.3, wf = 0.25, step = 0.9, ear = true } = {}) {
  const sig = render(played.map((midi, i) => ({ midi, at: 0.3 + i * step, dur: step + hold, vel: 0.2 * (i % 2 ? soft : 1) })), { seconds: 1.4 + played.length * step, weakFundamental: wf });
  const ctx = (ev) => { let i = 0; for (const e of ev) if (i < want.length && e.midi === want[i]) i++; return { want: want[Math.min(i, want.length - 1)], lo: 60, hi: 72 }; };
  return runSignal(sig, { ctx, ear }).events.map((e) => e.midi);
}

test('zweites Ohr: leiser Ton unter lautem Nachklang zählt, normales Spiel bleibt gleich', () => {
  const song = [60, 67, 62, 65, 64];
  assert.notDeepEqual(melody(song, song, { ear: false }), song, 'ohne zweites Ohr wird etwas überhört (sonst prüft der Test nichts)');
  assert.deepEqual(melody(song, song), song);
  assert.deepEqual(melody(song, song, { wf: 1, soft: 0.5 }), song);
  // der Vergleich darf nicht in die Zeit vor dem letzten Anschlag reichen, sonst zählt der Nachbarton mit
  for (const s of [[60, 62, 64, 65, 67], [67, 65, 64, 62, 60]]) assert.deepEqual(melody(s, s, { soft: 1, hold: 0.5 }), s);
});

test('zweites Ohr: falsche Taste und einmal gedrückte Taste zählen nicht als gesuchter Ton', () => {
  for (const [a, b, w] of [[60, 62, 64], [64, 65, 67], [67, 62, 60], [60, 67, 65]]) assert.ok(!melody([a, b], [a, w], { soft: 0.4 }).includes(w), `${b} statt ${w}`);
  assert.deepEqual(melody([64], [64, 64], { hold: 2 }), [64]);
  assert.deepEqual(melody([64, 64, 64], [64, 64, 64], { hold: 0, soft: 0.5 }), [64, 64, 64]);
});
