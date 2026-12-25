// Mikrofon-Eingabe: dieselbe Erkennung wie die Probe (pitch.js + tracker.js), meldet Anschläge als MIDI-Nummern.
import { detectPitch, rms } from './pitch.js';
import { createTracker } from './tracker.js';
import { createDuo, createSecondEar, DUO } from './duo.js';

export function createMic() {
  let ctx = null;
  let analyser = null;
  let longAn = null; // langes Fenster für die Zwei-Töne-Probe (chord.js)
  let stream = null;
  let buf = null;
  let nsdf = null;
  let tracker = createTracker();
  let tol = {};
  let noteOffsets = null;
  let raf = 0;
  let onNote = null;
  let onFrame = null;
  let mutedUntil = 0;
  let context = null;
  const duo = createDuo(); // beide Hände gleichzeitig (duo.js); hört nur zu, wenn setDuo() aktiv ist
  let duoOn = false;
  let duoAt = 0;
  let onDuo = null;
  let ear = null; // zweites Ohr für leise Töne unter einem lauten Nachklang

  function grab() {
    if (!longAn) return null;
    const b = new Float32Array(longAn.fftSize);
    longAn.getFloatTimeDomainData(b);
    return { buf: b, sr: ctx.sampleRate };
  }

  function loop() {
    if (!stream || !ctx) return; // gestoppt (auch mitten in einem Durchlauf, z. B. am Ende eines Stücks)
    analyser.getFloatTimeDomainData(buf);
    const t = performance.now();
    if (duoOn) { // die bekannten Töne prüfen statt einer Tonhöhe verfolgen
      if (t > mutedUntil && t - duoAt >= DUO.every) {
        duoAt = t;
        const ev = duo.push({ t, ...grab() });
        if (ev) onDuo?.(ev);
      }
      if (stream) raf = requestAnimationFrame(loop);
      return;
    }
    const p = detectPitch(buf, ctx.sampleRate, { nsdf });
    const f = { t, rms: rms(buf), freq: p.freq, clarity: p.clarity };
    const ev = tracker.push(f);
    onFrame?.(f, tracker);
    if (ev && t > mutedUntil) { ear.heard(ev.midi, t); onNote?.(ev.midi, ev); } else if (ear.on && t > mutedUntil && t - duoAt >= DUO.every) {
      duoAt = t;
      const soft = ear.push({ t, ...grab() });
      if (soft) onNote?.(soft.midi, soft);
    }
    if (stream) raf = requestAnimationFrame(loop); // onNote kann das Mikrofon gestoppt haben
  }

  return {
    get running() { return !!stream; },
    /** @returns {Promise<string|null>} Fehlermeldung oder null */
    async start(offsetCents = 0) {
      tracker = createTracker({ offsetCents, noteOffsets, ...tol });
      tracker.setContext(context);
      ear = createSecondEar(tracker, { offsetCents });
      ear.setContext(context);
      duo.setOffset(offsetCents);
      if (stream) return null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
      } catch (e) {
        return e.name === 'NotAllowedError' ? 'Das Mikrofon wurde nicht erlaubt.' : 'Kein Mikrofon gefunden.';
      }
      ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      longAn = ctx.createAnalyser();
      longAn.fftSize = 8192;
      src.connect(longAn);
      buf = new Float32Array(analyser.fftSize);
      nsdf = new Float32Array(1200);
      raf = requestAnimationFrame(loop);
      return null;
    },
    stop() {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close();
      stream = null;
      ctx = null;
      longAn = null;
    },
    /** Die letzten 8192 Werte (bei 48 kHz 170 ms) für die Zwei-Töne-Probe, oder null. */
    grab,
    /** Meldungen für ms ignorieren (z. B. während die App selbst einen Ton spielt). */
    mute(ms) { mutedUntil = performance.now() + ms; },
    set onNote(fn) { onNote = fn; },
    set onFrame(fn) { onFrame = fn; },
    setOffset(c) { tracker.setOffset(c); duo.setOffset(c); ear?.setOffset(c); },
    /** Verfolger-Optionen für die Toleranz (TOLERANCE in tracker.js); gilt ab dem nächsten start() */
    setTolerance(t) { tol = t || {}; },
    /** Klavier-Check: gemessene Abweichung je Taste {midi: Cent} relativ zur Grundstimmung */
    setNoteOffsets(m) { noteOffsets = m && Object.keys(m).length ? m : null; tracker.setNoteOffsets(noteOffsets); },
    /** Beide Hände gleichzeitig: {want:[midi…], hold:[midi…], lo, hi} oder null (= wieder der normale Verfolger). */
    setDuo(s) { duoOn = !!s; duo.set(s); },
    /** Ereignisse von duo.js: hit | part | wrong | none */
    set onDuo(fn) { onDuo = fn; },
    /** Spielkontext für die Störfestigkeit: {want, lo, hi} (gesuchte Note, Tastenbereich) oder null. */
    setContext(c) { context = c; tracker.setContext(c); ear?.setContext(c); },
  };
}
