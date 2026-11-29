// Klavier-Check (DOM-frei): misst jede Taste einzeln, berechnet Grundstimmung und Abweichung der einzelnen Töne.
// Mikrofon + Teiltöne des Klaviers: Messgenauigkeit etwa ±3–5 Cent; Klaviere werden absichtlich leicht gespreizt gestimmt
// (Bass etwas tiefer, Diskant etwas höher), Abweichungen bis ~15 Cent sind darum normal.
import { midiToFreq } from './notes.js';

/** Geprüfte Tasten: alles, was im Spiel vorkommt (C3–G5 weiß, dazu Fis4 und B4). */
export const CHECK_NOTES = [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 66, 67, 69, 70, 71, 72, 74, 76, 77, 79];
export const CHECK = { frames: 24, window: 80, ok: 15, slight: 30, beat: 12 };

/** Abweichung eines Messfensters von der Taste in Cent (gegen A = 440 Hz). */
export const centsOf = (freq, midi) => 1200 * Math.log2(freq / midiToFreq(midi));

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
const quant = (xs, q) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

/** Ergebnis einer Taste aus ihren Messfenstern (Cent gegen A = 440). spread = wie unruhig (Schwebung). */
export function noteResult(cents) {
  return { med: median(cents), spread: quant(cents, 0.85) - quant(cents, 0.15) };
}

/**
 * Auswertung. results: {midi: {med, spread}}. Grundstimmung = Median aller Tasten; je Taste die Abweichung davon.
 * @returns {{base:number, notes:{midi:number, dev:number, spread:number, level:'ok'|'leicht'|'deutlich', beats:boolean}[], offsets:Object}}
 */
export function evaluate(results) {
  const ms = Object.keys(results).map(Number).sort((a, b) => a - b);
  const base = Math.round(median(ms.map((m) => results[m].med)));
  const notes = ms.map((m) => {
    const dev = Math.round(results[m].med - base);
    const a = Math.abs(dev);
    return { midi: m, dev, spread: Math.round(results[m].spread), level: a <= CHECK.ok ? 'ok' : a <= CHECK.slight ? 'leicht' : 'deutlich', beats: results[m].spread > CHECK.beat };
  });
  const offsets = {};
  for (const n of notes) if (Math.abs(n.dev) >= 5) offsets[n.midi] = n.dev;
  return { base, notes, offsets };
}
