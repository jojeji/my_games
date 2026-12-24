// Spielt ein Signal wie im Browser durch: Fenster von WIN Werten alle HOP Werte (≈ 60 Bilder/s), Erkennung + Verfolger.
import { detectPitch, rms } from '../../games/inselmelodie/pitch.js';
import { createTracker } from '../../games/inselmelodie/tracker.js';
import { createSecondEar, DUO } from '../../games/inselmelodie/duo.js';
import { SR } from './piano-synth.mjs';

/** ctx: Spielkontext {want, lo, hi} oder Funktion (bisherige Ereignisse) -> Kontext (wie das Spiel nach jedem Treffer). */
export function runSignal(sig, { win = 2048, hop = 800, sr = SR, tracker = {}, ctx = null, ear = false } = {}) {
  const tr = createTracker(tracker);
  const second = ear ? createSecondEar(tr) : null; // wie mic.js: das zweite Ohr hört alle DUO.every ms mit
  let earAt = 0;
  const setCtx = (events) => {
    if (!ctx) return;
    const c = typeof ctx === 'function' ? ctx(events) : ctx;
    tr.setContext(c);
    second?.setContext(c);
  };
  const events = [];
  const frames = [];
  setCtx(events);
  for (let end = win; end <= sig.length; end += hop) {
    const buf = sig.subarray(end - win, end);
    const p = detectPitch(buf, sr);
    const f = { t: (end / sr) * 1000, rms: rms(buf), freq: p.freq, clarity: p.clarity };
    frames.push(f);
    const ev = tr.push(f);
    if (ev) { second?.heard(ev.midi, f.t); events.push(ev); setCtx(events); } else if (second && end >= 8192 && f.t - earAt >= DUO.every) {
      earAt = f.t;
      const soft = second.push({ t: f.t, buf: sig.subarray(end - 8192, end), sr });
      if (soft) { events.push(soft); setCtx(events); }
    }
  }
  return { events, frames };
}
