// Zwei (oder mehr) bekannte Töne gleichzeitig prüfen (DOM-frei). Kein freies Mehrstimmig-Hören: das Spiel weiß, welche
// Töne kommen sollen, und prüft nur, ob jeder davon im Klang steckt.
// Verfahren: Goertzel-Betrag an den Teiltönen (1–6) jeder Zielnote, aber nur an Teiltönen, die nicht mit einem Teilton
// einer anderen Zielnote zusammenfallen (sonst „hört“ man den einen Ton im anderen). Vergleich mit denselben Teiltönen
// einen Halbton höher und tiefer (Nachbartasten). Kleine Suche ±30 Cent für Stimmung und gespreizte Obertöne.
import { midiToFreq } from './notes.js';

// minRatio: Teiltöne müssen so viel stärker sein als an den Nachbartasten; ownCents: so weit muss ein Teilton von jedem
// Teilton der anderen Zieltöne weg sein, um zu zählen (Leckeffekt starker Nachbarn); clashCents: Nachbarfrequenzen, die
// so nah an einem Teilton eines anderen Zieltons liegen, taugen nicht als Vergleich; floor: Grundrauschen als Anteil des
// stärksten Teiltons (ohne das reicht bei nur einem prüfbaren Teilton zufälliges Rauschen); lobe: halbe Breite des
// Hann-Hauptzipfels in Frequenzschritten (sr / Fensterlänge).
export const CHORD = { partials: 6, minRatio: 2, ownCents: 120, clashCents: 35, floor: 0.01, lobe: 2, search: [-30, -15, 0, 15, 30] };

// Hann-Fenster gegen Leckeffekt, einmal je Länge berechnet (die Prüfung läuft mehrmals je Anschlag)
let hann = new Float64Array(0);
function hannOf(n) {
  if (hann.length !== n) hann = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  return hann;
}

function goertzel(buf, sr, f) {
  const w = (2 * Math.PI * f) / sr;
  const c = 2 * Math.cos(w);
  let s1 = 0, s2 = 0;
  const n = buf.length;
  const win = hannOf(n);
  for (let i = 0; i < n; i++) {
    const s0 = buf[i] * win[i] + c * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2));
}

const cents = (a, b) => 1200 * Math.abs(Math.log2(a / b));

/**
 * @param {Float32Array} buf Messfenster (8192 Werte bei 48 kHz = 170 ms; kürzere Fenster trennen tiefe Töne schlecht)
 * @param {number[]} midis erwartete Töne
 * @param {{offsetCents?:number, ringing?:number[]}} [o] ringing = Töne, die nur noch nachklingen: ihre Teiltöne taugen
 *   weder als Beweis noch als Vergleich, dürfen aber dicht neben einem Zielton liegen
 * @returns {{midi:number, ratio:number, present:boolean, ambiguous?:boolean}[]}
 *   ambiguous = der Ton lässt sich neben den anderen nicht prüfen (Oktave/Duodezime über einem anderen Zielton: alle
 *   seine Teiltöne sind auch Teiltöne des tieferen Tons)
 */
export function checkChord(buf, sr, midis, { offsetCents = 0, ringing = [], ...o } = {}) {
  const opt = { ...CHORD, ...o };
  const fmax = sr / 2.5;
  const f0s = midis.map((m) => midiToFreq(m, offsetCents));
  // Teiltöne der anderen Zieltöne weit hinauf (auch über `partials`), damit eine Oktave darüber nicht als „eigen“ gilt
  const wide = f0s.map((f) => Array.from({ length: Math.floor(fmax / f) }, (_, k) => f * (k + 1)));
  const near = (fp, f) => cents(fp, f * Math.max(1, Math.round(fp / f))) < opt.clashCents;
  const rings = ringing.map((m) => midiToFreq(m, offsetCents));
  const clash = (fp, i, lim = opt.clashCents) => rings.some((f) => near(fp, f)) || wide.some((ps, j) => j !== i && ps.some((q) => cents(fp, q) < lim));
  const g = (f) => Math.max(...opt.search.map((c) => goertzel(buf, sr, f * 2 ** (c / 1200))));
  const parts = midis.map((m, i) => {
    const out = [];
    for (let k = 1; k <= opt.partials; k++) {
      const fp = f0s[i] * k;
      if (fp > fmax || clash(fp, i, opt.ownCents)) continue;
      // Nachbartasten als Vergleich, aber nur dort, wo kein anderer Zielton klingt. Tief unten liegen sie näher als das
      // Fenster trennt (der Ton selbst leckt in den Vergleich): dann einen Ganzton weiter weg messen.
      const step = 2 ** ((fp * (2 ** (1 / 12) - 1) < (opt.lobe * sr) / buf.length ? 2 : 1) / 12);
      const nb = [fp / step, fp * step].filter((f) => !clash(f, i));
      if (nb.length) out.push({ at: g(fp), ref: nb.reduce((a, f) => a + g(f), 0) / nb.length });
    }
    return out;
  });
  const floor = opt.floor * Math.max(1e-9, ...parts.flat().map((p) => p.at));
  return midis.map((m, i) => {
    if (!parts[i].length) return { midi: m, ratio: 0, present: false, ambiguous: true };
    const at = parts[i].reduce((a, p) => a + p.at, 0);
    const ref = parts[i].reduce((a, p) => a + p.ref + floor, 0);
    // Ein fremder Ton trifft oft einzelne Teiltöne (ein G liefert den 3. und 6. des C darunter): die Hälfte der eigenen
    // Teiltöne muss für sich herausragen, nicht nur die Summe.
    const each = parts[i].map((p) => p.at / (p.ref + floor)).sort((a, b) => a - b);
    const mid = each[each.length >> 1];
    const ratio = Math.min(at / ref, mid);
    return { midi: m, ratio, present: ratio >= opt.minRatio };
  });
}

/**
 * Lautstärke eines Tons im Klang: Summe seiner ersten Teiltöne ohne die, die auch zu einem Ton in `avoid` gehören
 * (bleibt keiner übrig, zählen alle). Nur zum Vergleich desselben Tons zu zwei Zeitpunkten.
 */
export function toneLevel(buf, sr, midi, avoid = [], { offsetCents = 0, partials = 4 } = {}) {
  const f0 = midiToFreq(midi, offsetCents);
  const all = Array.from({ length: partials }, (_, k) => f0 * (k + 1)).filter((f) => f < sr / 2.5);
  const others = avoid.map((m) => midiToFreq(m, offsetCents));
  const own = all.filter((f) => !others.some((o) => cents(f, o * Math.max(1, Math.round(f / o))) < CHORD.ownCents));
  return (own.length ? own : all).reduce((a, f) => a + Math.max(...[-20, 0, 20].map((c) => goertzel(buf, sr, f * 2 ** (c / 1200)))), 0);
}

/** Sind alle erwarteten Töne da? */
export const chordPresent = (res) => res.every((r) => r.present);

// Mehrmals prüfen statt einmal: Finger landen nicht genau zusammen (am echten Klavier bis ~0,3 s versetzt gemessen), und
// ein Geräusch kurz vor dem Griff kann den Anschlag zu früh auslösen. first/until: ms nach dem Anschlag, every: Pause
// zwischen zwei Prüfungen, hold: so oft in Folge muss ein Ton da sein (ein einzelner Ausreißer zählt nicht).
export const CHORD_CHECK = { first: 220, every: 50, until: 720, hold: 2 };

/**
 * Sammelt die Prüfungen eines Anschlags (DOM-frei). push(res) mit dem Ergebnis von checkChord -> true, sobald alle Töne
 * gehört sind; result() = je Ton das beste über `hold` Prüfungen gehaltene Verhältnis (Form wie checkChord).
 */
export function createChordCheck({ hold = CHORD_CHECK.hold, minRatio = CHORD.minRatio } = {}) {
  const hist = [];
  let best = null;
  const result = () => (best || []).map((r) => ({ ...r, present: !r.ambiguous && r.ratio >= minRatio }));
  return {
    push(res) {
      hist.push(res);
      if (hist.length > hold) hist.shift();
      best ??= res.map((r) => ({ ...r, ratio: 0 }));
      if (hist.length === hold) best = best.map((b, i) => ({ ...b, ratio: Math.max(b.ratio, Math.min(...hist.map((h) => h[i].ratio))) }));
      return chordPresent(result());
    },
    result,
  };
}

/**
 * Anschlag für die Probe (DOM-frei): Pegel springt über das `jump`-fache des leisesten Werts der letzten `span` Fenster.
 * push({t, rms}) -> true beim Anschlag; danach `hold` ms Ruhe (der Klang klingt aus, neue Anschläge erst danach).
 */
export function createOnset({ jump = 2.2, gate = 0.003, span = 10, hold = 800 } = {}) {
  const hist = [];
  let until = 0;
  return {
    push({ t, rms }) {
      const lo = hist.length ? Math.min(...hist) : rms;
      hist.push(rms);
      if (hist.length > span) hist.shift();
      if (t < until || rms < gate || rms < jump * lo) return false;
      until = t + hold;
      return true;
    },
  };
}

/**
 * Ablauf der Probe am Klavier: was gespielt werden soll (`play`) und welche Töne geprüft werden (`want`). Die letzten
 * Schritte sind Gegenproben: dann muss die Prüfung merken, dass ein Ton FEHLT. Nur Paare, die sich prüfen lassen
 * (keine Oktaven, siehe `ambiguous`), und nur Töne, die auf den Inseln vorkommen.
 */
export const CHORD_STEPS = [
  { play: [60, 64], want: [60, 64], text: 'C und E zusammen' },
  { play: [60, 67], want: [60, 67], text: 'C und G zusammen' },
  { play: [64, 67], want: [64, 67], text: 'E und G zusammen' },
  { play: [62, 65], want: [62, 65], text: 'D und F zusammen' },
  { play: [48, 64], want: [48, 64], text: 'tiefes C (links) und E (rechts)' },
  { play: [55, 64], want: [55, 64], text: 'tiefes G (links) und E (rechts)' },
  { play: [60], want: [60, 64], text: 'nur das C (Gegenprobe: das E darf ich nicht hören)' },
  { play: [60, 65], want: [60, 64], text: 'C und F (Gegenprobe: absichtlich falsch)' },
];

/** Hat die Prüfung bei diesem Schritt richtig geurteilt? (gespielte Töne gehört, nicht gespielte nicht) */
export function stepCorrect(step, res) {
  return res.every((r) => r.present === step.play.includes(r.midi));
}
