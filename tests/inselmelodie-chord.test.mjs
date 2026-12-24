// Probe „zwei Töne gleichzeitig“ (chord.js) mit künstlichen Klaviertönen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { render, SR } from './helpers/piano-synth.mjs';
import { checkChord, chordPresent, createChordCheck, createOnset, CHORD_CHECK, CHORD_STEPS, stepCorrect } from '../games/inselmelodie/chord.js';

const N = 8192;
function play(midis, { soft = 1, detune = [0, 0], noise = 0.004, at = 0.2, spread = 0.03 } = {}) {
  const buf = render(midis.map((m, i) => ({ midi: m, at: 0.05 + i * spread, dur: 1.5, detune: detune[i] ?? 0, vel: 0.2 * (i === 0 ? soft : 1) })), { seconds: 1.8, noise });
  return buf.subarray(Math.floor(at * SR), Math.floor(at * SR) + N);
}
const PAIRS = [[60, 64], [60, 67], [64, 67], [62, 65], [48, 64], [55, 64], [53, 57], [48, 55], [52, 60]];

test('beide Töne gehört, auch mit leiserer linker Hand, Rauschen und Verstimmung', () => {
  for (const [a, b] of PAIRS) for (const soft of [1, 0.35]) for (const noise of [0.004, 0.02]) for (const det of [[0, 0], [15, -12]]) {
    const r = checkChord(play([a, b], { soft, noise, detune: det }), SR, [a, b]);
    assert.ok(chordPresent(r), `${a}+${b} soft ${soft} noise ${noise}: ${r.map((x) => x.ratio.toFixed(2))}`);
  }
});

test('ein fehlender oder falscher Ton wird bemerkt', () => {
  for (const [a, b] of PAIRS) for (const alt of [[a], [b], [a, b + 1], [a, b - 1], [a - 1, b], [a + 1, b]]) for (const noise of [0.004, 0.02]) {
    const r = checkChord(play(alt, { noise }), SR, [a, b]);
    assert.ok(!chordPresent(r), `${a}+${b} gespielt ${alt}: ${r.map((x) => x.ratio.toFixed(2))}`);
  }
});

test('später im Ausklang noch erkannt', () => {
  for (const [a, b] of PAIRS) assert.ok(chordPresent(checkChord(play([a, b], { at: 0.7 }), SR, [a, b])), `${a}+${b}`);
});

test('Oktave: der obere Ton lässt sich nicht prüfen (ambiguous), statt ihn zu raten', () => {
  const r = checkChord(play([48]), SR, [48, 60]);
  assert.equal(r[1].ambiguous, true);
  assert.equal(r[1].present, false);
});

test('Grundstimmung des Klaviers wird über offsetCents ausgeglichen', () => {
  const r = checkChord(play([60, 64], { detune: [-45, -45] }), SR, [60, 64], { offsetCents: -45 });
  assert.ok(chordPresent(r));
});

test('Probe-Ablauf: jeder Schritt wird bei sauberem Spiel richtig beurteilt', () => {
  assert.ok(CHORD_STEPS.some((s) => s.play.length < s.want.length || s.play.some((m) => !s.want.includes(m))), 'Gegenproben vorhanden');
  for (const st of CHORD_STEPS) {
    const r = checkChord(play(st.play), SR, st.want);
    assert.ok(stepCorrect(st, r), `${st.text}: ${r.map((x) => x.ratio.toFixed(2))}`);
    assert.ok(!r.some((x) => x.ambiguous), `${st.text} ist prüfbar`);
  }
});

test('Anschlag: Pegelsprung zählt einmal, dann Ruhe', () => {
  const o = createOnset({ hold: 500 });
  const ev = [];
  const lvl = (t) => (t < 200 ? 0.001 : t < 260 ? 0.05 : 0.05 * Math.exp(-(t - 260) / 400)) + (t >= 1000 && t < 1040 ? 0.06 : 0);
  for (let t = 0; t < 1400; t += 16) if (o.push({ t, rms: lvl(t) })) ev.push(t);
  assert.equal(ev.length, 2, String(ev));
  assert.ok(ev[0] >= 200 && ev[0] < 230);
  assert.ok(ev[1] >= 1000 && ev[1] < 1040);
});

test('schnell genug für ein Fenster je Anschlag', () => {
  const buf = play([60, 64]);
  let best = Infinity;
  for (let k = 0; k < 4; k++) { const t = performance.now(); checkChord(buf, SR, [48, 64]); best = Math.min(best, performance.now() - t); }
  assert.ok(best < 60, `${best.toFixed(1)} ms`);
});

// Ein Anschlag bei `on` s, geprüft wie in der Probe (mehrmals, Fenster endet jeweils „jetzt“)
function checkOver(buf, want, on) {
  const c = createChordCheck();
  for (let ms = CHORD_CHECK.first; ms <= CHORD_CHECK.until; ms += CHORD_CHECK.every) {
    const end = Math.floor((on + ms / 1000) * SR);
    if (c.push(checkChord(buf.subarray(end - N, end), SR, want))) break;
  }
  return c.result();
}
const two = (a, b, gap, noise = 0.004) => render([{ midi: a, at: 0.3, dur: 1.5 }, { midi: b, at: 0.3 + gap, dur: 1.5 }], { seconds: 1.8, noise });

test('mehrmals prüfen: der zweite Finger darf bis 0,3 s später kommen, einmal prüfen reicht dafür nicht', () => {
  let late = 0;
  for (const [a, b] of PAIRS) for (const gap of [0, 0.15, 0.3]) {
    const buf = two(a, b, gap);
    const r = checkOver(buf, [a, b], 0.3);
    assert.ok(chordPresent(r), `${a}+${b} Versatz ${gap}: ${r.map((x) => x.ratio.toFixed(2))}`);
    const end = Math.floor((0.3 + 0.22) * SR);
    if (gap === 0.3 && !chordPresent(checkChord(buf.subarray(end - N, end), SR, [a, b]))) late++;
  }
  assert.equal(late, PAIRS.length);
});

test('mehrmals prüfen: ein fehlender oder falscher Ton wird weiter bemerkt', () => {
  for (const [a, b] of PAIRS) for (const alt of [[a, a], [b, b], [a, b + 1], [a, b - 1], [a - 1, b], [a + 1, b]]) for (const gap of [0, 0.2]) {
    const r = checkOver(two(alt[0], alt[1], gap, 0.02), [a, b], 0.3);
    assert.ok(!chordPresent(r), `${a}+${b} gespielt ${alt} Versatz ${gap}: ${r.map((x) => x.ratio.toFixed(2))}`);
  }
});

test('mehrmals prüfen: ein einzelner Ausreißer zählt nicht, die Gegenprobe bleibt richtig', () => {
  const c = createChordCheck();
  const res = (x, y) => [{ midi: 60, ratio: x, present: x >= 2 }, { midi: 64, ratio: y, present: y >= 2 }];
  assert.equal(c.push(res(9, 0.5)), false);
  assert.equal(c.push(res(9, 5)), false);
  assert.equal(c.push(res(9, 0.4)), false);
  assert.ok(stepCorrect({ play: [60], want: [60, 64] }, c.result()));
  c.push(res(9, 5));
  assert.equal(c.push(res(9, 4)), true);
  assert.equal(c.result()[1].ratio, 4);
});

test('tiefer Ton: der Vergleich leckt nicht in den Nachbarn, die Nachbartaste wird trotzdem bemerkt', () => {
  const near = checkChord(play([48, 64]), SR, [48, 64], { lobe: 0 })[0].ratio;
  const r = checkChord(play([48, 64]), SR, [48, 64])[0].ratio;
  assert.ok(r > 1.5 * near && r > 6, `${near.toFixed(1)} -> ${r.toFixed(1)}`);
  for (const w of [46, 47, 49, 50]) assert.ok(!checkChord(play([w, 64]), SR, [48, 64])[0].present, `${w} statt 48`);
});

test('ein fremder Ton, der einzelne Teiltöne trifft, täuscht den tieferen Ton nicht vor (E + G ist nicht C + E)', () => {
  for (const alt of [[64, 67], [67, 64]]) for (const want of [[60, 64], [60, 67]]) {
    const r = checkChord(play(alt), SR, want);
    assert.ok(!r[0].present, `${want} gespielt ${alt}: ${r.map((x) => x.ratio.toFixed(2))}`);
  }
});
