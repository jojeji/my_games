// „Meine Lieder“: Liedcode lesen und schreiben (DOM-frei). Eigene Lieder liegen NUR im Spielstand auf dem Gerät,
// nie im Repo (Urheberrecht: private Bearbeitung zum Üben, keine Veröffentlichung).
//
// Liedcode (nachsichtig):
//   LIED: Titel                      (auch „Titel:“; fehlt er, fragt die App)
//   G4 E4 E4:2 | F4 D4 D4:2 | ...    Noten mit Oktave (fehlt sie: wie die Note davor, am Anfang 4),
//                                    Dauer nach „:“ in Vierteln (1 = Viertel, 2 = Halbe, 3 = punktierte Halbe, 4 = Ganze),
//                                    „|“ = Taktstrich, Vorzeichen deutsch: Cis Dis Fis Gis Ais / Des Es Ges As B;
//                                    Kleinbuchstaben, Kommas und Zeilenumbrüche sind egal; „P“/„-“ (Pausen) werden übersprungen.

const NAT = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, h: 11 };
const FLATS = { b: [11, -1], es: [4, -1], as: [9, -1], des: [2, -1], ges: [7, -1] }; // Basis + Erniedrigung
const LABEL_SHARP = { 1: 'Cis', 3: 'Dis', 6: 'Fis', 8: 'Gis', 10: 'Ais' };
const LABEL_FLAT = { 1: 'Des', 3: 'Es', 6: 'Ges', 8: 'As', 10: 'B' };

export const MIN_MIDI = 36;
export const MAX_MIDI = 96;

/**
 * @param {string} text
 * @returns {{title:string, notes:{midi:number, beats:number, bar:boolean, acc?:'#'|'b'}[], errors:string[]}}
 */
export function parseSongCode(text) {
  const errors = [];
  let title = '';
  const body = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    const m = /^(lied|titel)\s*:\s*(.*)$/i.exec(line);
    if (m) title = m[2].trim().slice(0, 40);
    else if (line && !line.startsWith('#')) body.push(line);
  }
  const notes = [];
  let oct = 4;
  for (const tok of body.join(' ').replace(/,/g, ' ').split(/\s+/).filter(Boolean)) {
    if (tok === '|') {
      if (notes.length) notes[notes.length - 1].bar = true;
      continue;
    }
    if (/^(p|-|_)(:\d)?$/i.test(tok)) continue; // Pause: im Wartemodus ohne Bedeutung
    const mm = /^([a-hA-H])(is|es|s)?(\d)?(?::(\d))?(\|)?$/.exec(tok);
    if (!mm) { errors.push(`„${tok}“ verstehe ich nicht`); continue; }
    const letter = mm[1].toLowerCase();
    const suf = (mm[2] || '').toLowerCase();
    let pc;
    let acc;
    if (letter === 'b' && !suf) { pc = 10; acc = 'b'; } // deutsches B = erniedrigtes H
    else if (suf === 'is') {
      if (letter === 'e' || letter === 'h' || letter === 'b') { errors.push(`„${tok}“: Eis und His gibt es hier nicht, nimm F bzw. C`); continue; }
      pc = (NAT[letter] + 1) % 12; acc = '#';
    } else if (suf === 'es' || suf === 's') {
      const key = letter === 'e' || letter === 'a' ? letter + 's' : letter + 'es';
      if (!FLATS[key]) { errors.push(`„${tok}“ verstehe ich nicht`); continue; }
      pc = (FLATS[key][0] + 12 + FLATS[key][1]) % 12; acc = 'b';
    } else {
      if (!(letter in NAT)) { errors.push(`„${tok}“ verstehe ich nicht`); continue; }
      pc = NAT[letter];
    }
    if (mm[3]) oct = +mm[3];
    // Oktave des Stammtons (Es4 = 63, B4 = 70); Ces/Fes kommen nicht vor
    const midi = 12 * (oct + 1) + pc;
    const beats = mm[4] ? +mm[4] : 1;
    if (![1, 2, 3, 4].includes(beats)) { errors.push(`Dauer „:${mm[4]}“ bei ${tok}: nur 1, 2, 3 oder 4`); continue; }
    if (midi < MIN_MIDI || midi > MAX_MIDI) { errors.push(`„${tok}“ ist zu tief oder zu hoch`); continue; }
    const n = { midi, beats, bar: !!mm[5] };
    if (acc) n.acc = acc;
    notes.push(n);
  }
  if (notes.length) notes[notes.length - 1].bar = true;
  if (!notes.length && !errors.length) errors.push('Keine Noten gefunden');
  return { title, notes, errors };
}

/** Deutscher Name einer Note mit Vorzeichen-Schreibweise. */
export function spell(n) {
  const pc = ((n.midi % 12) + 12) % 12;
  if (LABEL_SHARP[pc]) return n.acc === 'b' ? LABEL_FLAT[pc] : LABEL_SHARP[pc];
  return ['C', '', 'D', '', 'E', 'F', '', 'G', '', 'A', '', 'H'][pc];
}

/** Noten -> Liedcode (zum Speichern, Teilen, Bearbeiten). */
export function toSongCode(title, notes) {
  const toks = [];
  let oct = null;
  for (const n of notes) {
    const name = spell(n);
    const o = Math.floor(n.midi / 12) - 1; // Oktave nur schreiben, wenn sie wechselt
    let t = name + (o !== oct ? o : '');
    oct = o;
    if (n.beats !== 1) t += ':' + n.beats;
    toks.push(t);
    if (n.bar) toks.push('|');
  }
  if (toks[toks.length - 1] === '|') toks.pop();
  return `LIED: ${title || 'Mein Lied'}\n${toks.join(' ')}`;
}

/** Ganze Melodie um Oktaven verschieben (für die Lage auf dem Klavier). */
export const shiftOctave = (notes, k) => notes.map((n) => ({ ...n, midi: n.midi + 12 * k })).filter((n) => n.midi >= MIN_MIDI && n.midi <= MAX_MIDI);

/** Tastenbereich für ein Lied: von C unter dem tiefsten bis mindestens G über dem höchsten Ton, mindestens 8 weiße Tasten. */
export function songRange(notes) {
  const lo0 = Math.min(...notes.map((n) => n.midi));
  const hi0 = Math.max(...notes.map((n) => n.midi));
  let lo = lo0 - (((lo0 % 12) + 12) % 12); // C darunter
  let hi = hi0;
  while ([1, 3, 6, 8, 10].includes(((hi % 12) + 12) % 12)) hi++;
  if (hi - lo < 12) hi = lo + 12;
  return [lo, hi];
}
