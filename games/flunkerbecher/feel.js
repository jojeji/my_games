// Flunkerbecher: Vibration und Töne. Muster sind reine Funktionen (Test), alles andere scheitert still.
// Vorrang: Ein laufendes Muster lässt nur gleich wichtige oder wichtigere durch. Das Flüstern ist am wichtigsten,
// sonst ließe sich das Brummen unter dem Herzklopfen nicht zählen.
import { TUNE } from './tune.js';

export const PRIO = { heart: 1, rattle: 2, normal: 3, whisper: 4 };

/* Muster wie bei navigator.vibrate: an, aus, an, aus ... in ms */
/** Würfel fallen und rollen aus: Schläge werden kürzer und seltener. */
export function landPattern(dice) {
  const p = [55];
  for (let i = 0; i < dice + 2; i++) p.push(35 + i * 16, Math.max(8, 30 - i * 3));
  return p;
}
/** Trommelwirbel, der immer dichter wird und mit einem Schlag endet. Länge ~ms. */
export function drumPattern(ms = TUNE.reveal.drumMs) {
  const p = [];
  let t = 0;
  while (t < ms - 260) {
    const k = t / ms;
    const on = Math.round(18 + 14 * k);
    const off = Math.round(110 - 78 * k);
    p.push(on, off);
    t += on + off;
  }
  p.push(Math.max(120, ms - t));
  return p;
}
export function whisperPattern(value, W = TUNE.whisper) {
  const p = [];
  for (let i = 0; i < value; i++) p.push(...(i ? [W.offMs] : []), W.onMs);
  return p;
}
export const booPattern = [70, 40, 70, 40, 320];
export const heartPattern = [35, 95, 55];
export const duration = (p) => p.reduce((a, b) => a + b, 0);

export function createFeel(prefs, now = () => performance.now()) {
  let ctx = null;
  let noise = null;
  let busyPrio = 0;
  let busyUntil = 0;
  const canVibrate = () => !!prefs().vibrate && typeof navigator.vibrate === 'function';

  function vib(pattern, prio = PRIO.normal, quietAfter = 0) {
    const t = now();
    if (t < busyUntil && prio < busyPrio) return false;
    if (!canVibrate()) return false;
    try {
      navigator.vibrate(pattern);
    } catch {
      return false;
    }
    busyPrio = prio;
    busyUntil = t + duration([].concat(pattern)) + quietAfter;
    return true;
  }
  const audio = () => {
    if (!prefs().sound) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ctx && AC) ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  };
  function tone(freq, dur, { type = 'sine', gain = 0.15, delay = 0, slideTo = null } = {}) {
    const c = audio();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  /** Kurzer Schlag aus gefiltertem Rauschen: Würfel auf Holz (hell) oder Trommelfell (dunkel). */
  function knock(freq, gain, delay = 0, dur = 0.05) {
    const c = audio();
    if (!c) return;
    if (!noise) {
      noise = c.createBuffer(1, c.sampleRate * 0.25, c.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = c.currentTime + delay;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = noise;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 2.5;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t0, Math.random() * 0.1, dur + 0.02);
  }
  /** Schläge eines Musters als Ton, damit man hört, was man fühlt. */
  const along = (pattern, fn) => {
    let t = 0;
    pattern.forEach((ms, i) => {
      if (i % 2 === 0) fn(t / 1000, i / Math.max(1, pattern.length - 1));
      t += ms;
    });
  };
  const rnd = (a, b) => a + Math.random() * (b - a);

  return {
    canVibrate,
    /** Aus einem Tipp heraus aufrufen, sonst bleibt der Ton auf iOS stumm. */
    unlock() {
      const c = audio();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    stop() {
      busyUntil = 0;
      try {
        if (canVibrate()) navigator.vibrate(0);
      } catch {
        /* egal */
      }
    },
    /** Ein Würfel schlägt im Becher an, Stärke 0..1. */
    clack(k = 0.5) {
      vib(Math.round(8 + 30 * k), PRIO.rattle);
      knock(rnd(1500, 3400), 0.35 + 0.6 * k);
      if (k > 0.5) knock(rnd(1200, 2600), 0.4 * k, rnd(0.015, 0.04));
    },
    land(dice) {
      const p = landPattern(dice);
      vib(p);
      knock(300, 1.4, 0, 0.12);
      along(p, (t, x) => t && knock(rnd(1700, 3000), 0.7 * (1 - x) + 0.1, t));
    },
    yourTurn() {
      vib([45, 70, 45], PRIO.normal, 400);
      tone(523, 0.12, { type: 'triangle' });
      tone(784, 0.18, { type: 'triangle', delay: 0.12 });
    },
    bid() {
      vib(18);
      knock(700, 0.6, 0, 0.08);
    },
    drum() {
      const p = drumPattern();
      vib(p);
      along(p, (t, x) => knock(210, x === 1 ? 2.2 : 0.5 + 0.9 * x, t, x === 1 ? 0.2 : 0.07));
    },
    /** Beim Zählen: jeder passende Würfel ein Schlag, immer höher. */
    count(i) {
      vib(28);
      tone(440 * 2 ** (Math.min(i, 24) / 12), 0.12, { type: 'triangle' });
    },
    curse() {
      vib([20, 40, 20, 40, 20, 40, 240]);
      tone(620, 0.9, { type: 'sawtooth', gain: 0.06, slideTo: 70 });
      tone(655, 0.9, { type: 'sine', gain: 0.1, slideTo: 74 });
    },
    /** Ein Geist erschreckt dich. Unterbricht das Flüstern nicht. */
    boo() {
      vib(booPattern);
      tone(330, 0.75, { gain: 0.16, slideTo: 760 });
      tone(338, 0.75, { type: 'triangle', gain: 0.08, slideTo: 740 });
    },
    lose() {
      vib([350, 90, 500]);
      tone(300, 0.6, { type: 'sawtooth', gain: 0.1, slideTo: 90 });
    },
    safe() {
      vib([30, 50, 30]);
      tone(660, 0.1, { type: 'triangle' });
      tone(990, 0.16, { type: 'triangle', delay: 0.1 });
    },
    win() {
      vib([60, 50, 60, 50, 60, 50, 350]);
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, { type: 'triangle', delay: i * 0.13 }));
    },
    /** Kein Ton: den würden die anderen mitzählen. */
    whisper: (value) => vib(whisperPattern(value), PRIO.whisper, 600),
    heartbeat() {
      if (now() < busyUntil && busyPrio > PRIO.heart) return;
      vib(heartPattern, PRIO.heart);
      tone(62, 0.12, { gain: 0.35, slideTo: 42 });
      tone(56, 0.16, { gain: 0.3, slideTo: 38, delay: 0.13 });
    },
  };
}
