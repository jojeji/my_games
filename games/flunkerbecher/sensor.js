// Flunkerbecher: Schütteln und Ankippen aus dem Beschleunigungssensor. Die Erkenner sind rein (Zahlen rein, Ereignisse raus), nur `createMotion` fasst den Browser an.
import { TUNE } from './tune.js';

/**
 * Schüttel-Erkenner. feed(x, y, z, t) mit Beschleunigung inkl. Erdanziehung in m/s² und Zeit in ms
 * -> null | { hit: Stärke 0..1 } | { done: true } (nach genug Anschlägen liegt das Handy ruhig).
 */
export function createShake(S = TUNE.shake) {
  let last = null;
  let hits = 0;
  let lastHit = -Infinity;
  let lastMove = -Infinity;
  const reset = () => {
    last = null;
    hits = 0;
    lastHit = -Infinity;
    lastMove = -Infinity;
  };
  return {
    reset,
    get hits() {
      return hits;
    },
    feed(x, y, z, t) {
      const prev = last;
      last = [x, y, z];
      if (!prev) return null;
      const d = Math.hypot(x - prev[0], y - prev[1], z - prev[2]);
      if (d > S.calm) lastMove = t;
      if (d > S.hit && t - lastHit >= S.gapMs) {
        lastHit = t;
        hits++;
        return { hit: Math.min(1, (d - S.hit) / 25 + 0.25) };
      }
      if (hits >= S.minHits && t - lastMove >= S.calmMs) {
        reset();
        return { done: true };
      }
      if (hits && hits < S.minHits && t - lastHit > S.forgetMs) hits = 0;
      return null;
    },
  };
}

/**
 * Ankipp-Erkenner. feed(x, y, z, t) -> true (offen) | false (zu) | null (unverändert).
 * Offen wird erst, wenn das Handy seit `reset` einmal flach lag: in der Hand gehalten bliebe der Becher sonst dauernd offen.
 * Der Betrag von z reicht (iOS und Android haben verschiedene Vorzeichen).
 */
export function createTilt(C = TUNE.tilt) {
  let armed = false;
  let flatSince = null;
  let open = false;
  let g = null; // geglättet, damit ein Stoß an den Tisch nichts öffnet
  return {
    reset() {
      armed = false;
      flatSince = null;
      open = false;
    },
    get armed() {
      return armed;
    },
    feed(x, y, z, t) {
      g = g ? g.map((v, i) => v + ([x, y, z][i] - v) * 0.25) : [x, y, z];
      const len = Math.hypot(...g);
      if (len < 3) return null;
      const angle = (Math.acos(Math.min(1, Math.abs(g[2]) / len)) * 180) / Math.PI;
      if (angle <= C.flat) {
        flatSince ??= t;
        if (t - flatSince >= C.flatMs) armed = true;
      } else flatSince = null;
      if (!open && armed && angle >= C.open) return (open = true);
      if (open && angle <= C.close) return (open = false);
      return null;
    },
  };
}

/**
 * Browser-Anbindung. state: 'none' (kein Sensor) | 'wait' (noch keine Messung) | 'on' | 'ask' (Erlaubnis nötig) | 'denied'.
 * Erst zuhören, dann fragen: `requestPermission` gibt es auch in Chrome, wo die Messwerte schon ohne Nachfrage kommen (iOS fragt immer).
 */
export function createMotion(onSample, onState = () => {}) {
  const DM = globalThis.DeviceMotionEvent;
  const canAsk = !!DM && typeof DM.requestPermission === 'function';
  let state = DM ? 'wait' : 'none';
  let listening = false;
  const set = (s) => {
    if (s === state) return;
    state = s;
    onState();
  };
  const handler = (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x === null || a.y === null || a.z === null) return; // Desktop: Ereignis ohne Werte
    set('on');
    onSample(a.x, a.y, a.z, performance.now());
  };
  return {
    get state() {
      return state;
    },
    start() {
      if (!DM || listening) return;
      listening = true;
      window.addEventListener('devicemotion', handler);
      if (canAsk) setTimeout(() => state === 'wait' && set('ask'), 700);
    },
    /** Nur aus einem Tipp heraus aufrufen (Vorgabe von iOS). */
    async ask() {
      if (state !== 'ask') return;
      let ok = false;
      try {
        ok = (await DM.requestPermission()) === 'granted';
      } catch {
        ok = false;
      }
      if (state === 'ask') set(ok ? 'wait' : 'denied');
    },
    stop() {
      if (DM) window.removeEventListener('devicemotion', handler);
      listening = false;
    },
  };
}
