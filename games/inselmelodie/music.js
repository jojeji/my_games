// Noten als Daten (DOM-frei): Melodie-Kurzschrift, Lage im Notensystem, Farben, Fingernummern.
import { noteName } from './notes.js';

/** Farbe je Tonname (Hilfe "farbige Notenköpfe"). Passt zu den Inseltieren: C grün (Chamäleon), D blau (Delfin),
 *  E orange (Eule), F pink (Flamingo), G gelb (Gecko), A braun (Affe), H rot (Hummer). Das hohe C ist ein C: grün. */
export const NOTE_COLORS = {
  C: '#4fae2f',
  D: '#2b86d9',
  E: '#f08c12',
  F: '#e2559c',
  G: '#e2b616',
  A: '#9a6438',
  H: '#dc3f2c',
  Fis: '#119c9c', // Fisch (türkis)
  B: '#7a4fd0', // Biene im Lavendelfeld (lila)
};
const GREY = '#8a9aa0';
export const noteColor = (midi) => NOTE_COLORS[noteName(midi)] || GREY;

const NAT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, H: 11 };
const STEP_IN_OCT = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 };

/** 'C4' / 'Cis4' / 'H4' / 'B4' (= erniedrigtes H) -> MIDI */
export function parseNote(s) {
  if (/^B\d$/.test(s)) return 12 * (+s[1] + 1) + 10;
  const m = /^([CDEFGAH])(is)?(\d)$/.exec(s);
  if (!m) throw new Error('Unbekannte Note: ' + s);
  return 12 * (+m[3] + 1) + NAT[m[1]] + (m[2] ? 1 : 0);
}
/** Vorzeichen, mit dem eine Note geschrieben wird: 'B4' -> 'b' (♭ auf dem H), 'Fis4' -> '#', sonst keins. */
export const accOf = (s) => (/^B\d$/.test(s) ? 'b' : /is\d$/.test(s) ? '#' : undefined);

/** 'F4' / 'F4^1' / 'C5:4^5': Note, Dauer, Fingernummer ausdrücklich (Daumenuntersatz, Lagenwechsel im Stück) */
function parseTone(tok) {
  const [nd, fg] = tok.split('^');
  const [n, d] = nd.split(':');
  const tone = { midi: parseNote(n), beats: d ? +d : 1 };
  if (accOf(n)) tone.acc = accOf(n);
  if (fg) tone.finger = +fg;
  return tone;
}

/**
 * Melodie-Kurzschrift: Noten mit Oktave, Dauer nach dem Doppelpunkt in Vierteln (Standard 1), '|' = Taktstrich.
 * 'G4 E4 E4:2 | F4 D4 D4:2' -> [{midi, beats, bar}] (bar = Taktstrich NACH dieser Note).
 */
export function parseMelody(str) {
  const out = [];
  for (const tok of str.trim().split(/\s+/)) {
    if (tok === '|') {
      if (out.length) out[out.length - 1].bar = true;
      continue;
    }
    // Pause: 'P' (Viertel), 'P:2', 'P:0.5' …
    const rp = /^P(?::([\d.]+))?$/.exec(tok);
    if (rp) { out.push({ midi: null, rest: true, beats: rp[1] ? +rp[1] : 1, bar: false }); continue; }
    // 'E4+C3:4': rechte Hand E4, gleichzeitig links ein langes C3 (nur ein Ton je Hand)
    const [right, left] = tok.split('+');
    const note = { ...parseTone(right), bar: false };
    if (left) note.bass = parseTone(left);
    out.push(note);
  }
  if (out.length) out[out.length - 1].bar = true;
  return out;
}

/** Diatonische Stufe: C4 = 0, D4 = 1 ... C5 = 7. */
export function staffStep(midi, acc) {
  // Vorzeichen-Töne: als Kreuz auf dem Ton darunter (Cis = C♯) oder, bei acc 'b', als ♭ auf dem Ton darüber (B = H♭)
  const flatUp = acc === 'b' && !((midi % 12) in STEP_IN_OCT);
  const m = flatUp ? midi + 1 : midi;
  const oct = Math.floor(m / 12) - 1;
  let pc = m % 12;
  const sharp = !(pc in STEP_IN_OCT);
  if (sharp) pc -= 1;
  return { step: (oct - 4) * 7 + STEP_IN_OCT[pc], sharp, flat: flatUp };
}

/** Handlagen der rechten Hand: die fünf Töne unter Daumen..kleinem Finger. */
export const POSITIONS = {
  C4: [60, 62, 64, 65, 67], // Mittel-C-Lage (Inseln 1–3, 5)
  C5: [72, 74, 76, 77, 79], // obere Lage (Gipfelinsel)
  F4: [65, 67, 69, 70, 72], // F-Lage mit B (Blumeninsel)
  D4: [62, 64, 66, 67, 69], // D-Lage mit Fis (Korallenriff)
};

/**
 * Fingernummer: rechte Hand in der Lage `pos` (Standard C-Lage, Daumen auf dem Mittel-C),
 * linke Hand C3..G3 = 5..1 (kleiner Finger auf dem tiefen C, Daumen auf dem G). Töne außerhalb der Lage: null.
 */
export function fingerOf(midi, pos = 'C4') {
  const r = (POSITIONS[pos] || POSITIONS.C4).indexOf(midi);
  if (r >= 0) return r + 1;
  const l = [48, 50, 52, 53, 55].indexOf(midi);
  return l < 0 ? null : 5 - l;
}
/** Hand für eine Note: unter dem Mittel-C links, sonst rechts. */
export const handOf = (midi) => (midi < 60 ? 'L' : 'R');

/** Notenwert-Name für Erklärungen. */
export const valueName = (beats) => ({ 0.5: 'Achtel', 1: 'Viertel', 1.5: 'punktierte Viertel', 2: 'Halbe', 3: 'punktierte Halbe', 4: 'Ganze' })[beats] || 'Note';
/** Töne, die bei dieser Note zusammen angeschlagen werden: [Melodie] oder [Bass, Melodie]. */
export const tonesOf = (n) => (n.bass ? [n.bass.midi, n.midi] : [n.midi]);
/** Bass, der bei Note i noch liegt (vorher angeschlagen, seine Schläge sind noch nicht um), sonst null. */
export function bassUnder(notes, i) {
  let beats = 0;
  for (let k = i - 1; k >= 0; k--) {
    beats += notes[k].beats;
    if (notes[k].bass) return !notes[i]?.bass && notes[k].bass.beats > beats + 1e-6 ? notes[k].bass.midi : null;
  }
  return null;
}
/** Töne eines Stücks ohne Pausen */
export const sounding = (notes) => notes.filter((n) => !n.rest);
