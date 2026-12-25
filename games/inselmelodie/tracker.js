// Notenverfolger (DOM-frei): macht aus einer Folge von Messfenstern ("Frames": Pegel, Frequenz, Klarheit)
// Anschlag-Ereignisse. Ein Ereignis = "eine Taste wurde angeschlagen", genau einmal pro Anschlag, auch wenn
// dieselbe Taste zweimal hintereinander gespielt wird (G-G in "Hänschen klein").
//
// Erkennung eines Anschlags:
//  (a) Pegelsprung: der Pegel steigt um `onsetRatio` über das Minimum der letzten Frames (ein Klavierton klingt
//      nur ab, ein neuer Anschlag ist ein Sprung nach oben). Danach muss die Tonhöhe `stableFrames` Frames lang
//      gleich sein, dann wird gemeldet.
//  (b) Tonwechsel ohne deutlichen Sprung (gebunden gespielt, leise): andere Note, `stableFrames + 1` Frames stabil.
// Ein Ton gilt als beendet, wenn der Pegel unter das Tor fällt oder die Klarheit länger fehlt.

// Störfestigkeit gegen Sprache im Raum (Fassung 4, siehe docs/inselmelodie.md „Hintergrundgeräusche“):
//  - Tonhöhe muss stillstehen: alle Fenster eines Kandidaten innerhalb `jitterCents` (Sprache gleitet, Klavier nicht).
//  - Mit Kontext (Spiel): nur Töne im Tastenbereich der Aufgabe, nur Töne nah an der kalibrierten Stimmung (`tuneCents`),
//    und eine FALSCHE Note braucht mehr Beweise als die gesuchte (Anschlag + `strictFrames` + `strictClarity`).
import { freqToMidi } from './notes.js';

export const TRACKER_DEFAULTS = {
  minClarity: 0.8, // Fenster mit geringerer Klarheit zählen nicht als Ton
  onsetRatio: 1.6, // Pegelsprung für einen neuen Anschlag
  onsetLookback: 5, // Frames, über die das Minimum für den Pegelsprung gesucht wird
  stableFrames: 2, // gleiche Note in so vielen Fenstern, bevor gemeldet wird
  armMs: 260, // so lange nach einem Pegelsprung auf eine stabile Tonhöhe warten
  gateAbs: 0.002, // absolutes Mindest-Pegel (RMS)
  gateFloor: 3, // Tor = gateFloor × Grundrauschen
  releaseMs: 180, // so lange ohne Ton, dann gilt die Taste als losgelassen
  minMidi: 36,
  maxMidi: 96,
  jitterCents: 15, // so weit darf die Tonhöhe innerhalb eines Kandidaten wandern
  tuneCents: 30, // mit Kontext: so weit darf ein Ton von der kalibrierten Note abweichen
  strictFrames: 6, // mit Kontext: so viele stabile Fenster (~100 ms) braucht eine falsche Note (4: Kinderstimmen 7,9 Fehlgriffe/min, 6: 0,8)
  strictClarity: 0.9, // mit Kontext: Mindest-Klarheit (in allen Fenstern) für eine falsche Note
  rangePad: 2, // mit Kontext: Halbtöne Spielraum um den Tastenbereich
  strictJitter: 10, // mit Kontext: so ruhig muss die Tonhöhe einer falschen Note sein (Cent)
  // Toleranz für verstimmte Klaviere (Einstellung „großzügig“): die GESUCHTE Note zählt auch, wenn der Ton bis
  // `wantCents` von ihr entfernt liegt (normal 50 = nur der nächste Halbton), und ihre Tonhöhe darf um `wantJitter` schwanken
  // (schlecht gestimmte Saitenchöre schweben). Falsche Noten bleiben streng.
  wantCents: 50,
  wantJitter: 15,
  // Dieselbe Taste noch einmal, während sie noch klingt: der Pegel muss von einem Fenster zum nächsten um `retrigJump`
  // springen (ein Hammer schlägt plötzlich an). Das Schweben eines unsauber gestimmten Saitenchors (alte Klaviere) schwillt
  // über mehrere Fenster an (gemessen höchstens ×1,57 je Fenster) und wurde sonst als neuer Anschlag gemeldet.
  // Künstliche Töne: echte Wiederholungen ab ×1,8 verloren (legato ohne Lücke), ×1,7 hält beides (docs „Schwebung“).
  retrigFrac: 0,
  retrigJump: 1.7,
};

/** Einstellung „Erkennung“ -> Verfolger-Optionen. */
export const TOLERANCE = {
  normal: {},
  gross: { wantCents: 75, wantJitter: 30 },
};

export function createTracker(opt = {}) {
  const o = { ...TRACKER_DEFAULTS, ...opt };
  const st = {
    floor: 0.001, // Grundrauschen (RMS), folgt langsam
    hist: [], // letzte Pegel
    armedAt: -1,
    armedRms: 0, // Pegel beim letzten Anschlag
    peak: 0, // lautester Pegel seit der letzten Meldung (klingender Ton)
    cand: null, // {midi, n, cents[]}
    active: null, // Note, die gerade klingt (gemeldet)
    under: null, // lauter Ton, der unter einer vom zweiten Ohr gemeldeten Note noch weiterklingt
    lastGood: -1,
    offset: opt.offsetCents ?? 0,
    noteOffs: opt.noteOffsets || null, // Klavier-Check: Abweichung einzelner Tasten (Cent, relativ zu `offset`)
    ctx: null, // {want, lo, hi} aus dem Spiel, sonst null (Probe, Kalibrierung)
  };

  function gate() {
    return Math.max(o.gateAbs, st.floor * o.gateFloor);
  }

  /**
   * @param {{t:number, rms:number, freq:number, clarity:number}} f t in ms
   * @returns {null | {midi:number, cents:number, t:number, rms:number, clarity:number, onset:boolean}}
   */
  function push(f) {
    const minRecent = st.hist.length ? Math.min(...st.hist) : f.rms;
    const prev = st.hist.length ? st.hist[st.hist.length - 1] : f.rms;
    st.hist.push(f.rms);
    if (st.hist.length > o.onsetLookback) st.hist.shift();

    const voiced = f.freq > 0 && f.clarity >= o.minClarity && f.rms >= gate();
    // Grundrauschen nur aus Fenstern ohne Ton schätzen: schnell nach unten, langsam nach oben
    if (!voiced) st.floor = f.rms < st.floor ? st.floor * 0.7 + f.rms * 0.3 : st.floor * 0.995 + f.rms * 0.005;

    if (st.active !== null) st.peak = Math.max(st.peak, f.rms);
    if (f.rms >= gate() && f.rms > minRecent * o.onsetRatio) {
      const jump = f.rms / Math.max(prev, 1e-6);
      // ein Anschlag steigt über mehrere Fenster: stärkster Sprung und höchster Pegel dieses Anschlags zählen
      const again = st.armedAt >= 0 && f.t - st.armedAt <= o.armMs;
      st.armedJump = again ? Math.max(st.armedJump, jump) : jump;
      st.armedRms = again ? Math.max(st.armedRms, f.rms) : f.rms;
      st.armedAt = f.t;
      st.cand = null;
      return null; // das Fenster des Anschlags selbst enthält oft noch den alten Ton
    }
    if (st.armedAt >= 0 && f.t - st.armedAt > o.armMs) st.armedAt = -1;

    if (!voiced) {
      if (st.active !== null && f.t - st.lastGood > o.releaseMs) st.active = st.under = null;
      if (st.armedAt < 0) st.cand = null;
      return null;
    }
    st.lastGood = f.t;
    let { midi, cents } = pickNote(f.freq);
    const ctx = st.ctx;
    if (ctx && ctx.want != null && ctx.want >= 0 && Math.abs(midi - ctx.want) === 1) {
      const c = cents + (midi - ctx.want) * 100; // Abstand zur gesuchten Note
      if (Math.abs(c) <= o.wantCents) { midi = ctx.want; cents = c; }
    }
    if (midi < o.minMidi || midi > o.maxMidi) return null;
    if (ctx) {
      if (midi < ctx.lo - o.rangePad || midi > ctx.hi + o.rangePad) return reject();
      // Stimmungsfilter nur für FALSCHE Noten: ein einzelner schief gestimmter Ton des Klaviers darf das Spiel nie blockieren
      if (midi !== ctx.want && Math.abs(cents) > o.tuneCents) return reject();
    }

    if (st.cand && st.cand.midi === midi && Math.abs(cents - st.cand.c0) <= (ctx && midi === ctx.want ? Math.max(o.jitterCents, o.wantJitter) : o.jitterCents)) {
      st.cand.n++;
      st.cand.cents.push(cents);
      st.cand.minClar = Math.min(st.cand.minClar, f.clarity);
      st.cand.lo = Math.min(st.cand.lo, cents);
      st.cand.hi = Math.max(st.cand.hi, cents);
    } else st.cand = { midi, n: 1, cents: [cents], c0: cents, lo: cents, hi: cents, minClar: f.clarity };
    const jit = ctx && midi === ctx.want ? Math.max(o.jitterCents, o.wantJitter) : o.jitterCents;
    if (st.cand.hi - st.cand.lo > jit) { st.cand = null; return null; } // Tonhöhe gleitet: Sprache

    // gleiche Note wie die klingende: nur ein kräftiger Anschlag zählt als neuer Tastendruck (Schweben ist keiner)
    const armed = st.armedAt >= 0 && !(midi === st.active && (st.armedRms < o.retrigFrac * st.peak || st.armedJump < o.retrigJump));
    const wanted = !ctx || ctx.want == null || midi === ctx.want;
    let need = armed ? o.stableFrames : o.stableFrames + 1;
    if (!wanted) {
      // falsche Note: nur mit deutlichem Anschlag, länger stabil und sehr klar (sonst zählt Gerede als Fehlgriff)
      if (!armed && midi !== st.active) need = Infinity;
      need = Math.max(need, o.strictFrames);
      if (st.cand.minClar < o.strictClarity) need = Infinity;
      if (st.cand.hi - st.cand.lo > o.strictJitter) need = Infinity;
    }
    // Oktave (oder Duodezime) des klingenden Tons ohne neuen Anschlag: das ist die Tonhöhenerkennung, die beim Ausklingen
    // auf einen Teilton springt, kein neuer Tastendruck (sonst zählt ein G4 auch als das folgende G3)
    const harmonic = st.active !== null && [12, 19, 24].includes(Math.abs(midi - st.active));
    if (!armed && (harmonic || midi === st.under)) return null;
    if (st.cand.n >= need && (armed || midi !== st.active)) {
      const cs = st.cand.cents.slice().sort((a, b) => a - b);
      const ev = { midi, cents: cs[cs.length >> 1], t: f.t, rms: f.rms, clarity: f.clarity, onset: armed };
      st.active = midi;
      st.under = null;
      st.peak = f.rms;
      st.armedAt = -1;
      st.cand = null;
      return ev;
    }
    return null;
  }

  /** Nächste Taste; mit Einzelton-Kalibrierung wird jede Taste an ihrer gemessenen Stimmung gemessen. */
  function pickNote(freq) {
    const m0 = freqToMidi(freq, st.offset);
    const r = Math.round(m0);
    if (!st.noteOffs) return { midi: r, cents: (m0 - r) * 100 };
    let best = null;
    for (const k of [r - 1, r, r + 1]) {
      const c = (m0 - k) * 100 - (st.noteOffs[k] || 0);
      if (!best || Math.abs(c) < Math.abs(best.cents)) best = { midi: k, cents: c };
    }
    return best;
  }

  function reject() {
    st.cand = null;
    return null;
  }

  return {
    push,
    /** Das zweite Ohr (duo.js) hat diese Taste gehört: gemeldet, der bisherige Ton klingt darunter nur nach. */
    heard(midi) {
      if (st.active !== null && st.active !== midi) st.under = st.active;
      st.active = midi;
      st.armedAt = -1;
      st.cand = null;
    },
    /** Kontext aus dem Spiel: gesuchte Note und Tastenbereich (null = ohne Kontext, wie die Probe). */
    setContext(c) { st.ctx = c ? { want: c.want ?? null, lo: c.lo ?? o.minMidi, hi: c.hi ?? o.maxMidi } : null; },
    setOffset(c) { st.offset = c; },
    setNoteOffsets(m) { st.noteOffs = m && Object.keys(m).length ? m : null; },
    get offset() { return st.offset; },
    get floor() { return st.floor; },
    get gate() { return gate(); },
    get active() { return st.active; },
    options: o,
  };
}
