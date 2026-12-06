// Liest die Melodiestimme aus LilyPond-Notensatz (wie in Wikipedia-Artikeln über Lieder), DOM-frei und ohne Abhängigkeiten.
// Unterstützt: \relative (mit Startton) und absolute Notation, \language "deutsch"/nederlands, Punktierung, Bindebögen (~ =
// Haltebogen: Töne werden zusammengezogen), Akkorde <...> (höchster Ton = Melodie), Pausen, \repeat unfold/volta (+ \alternative),
// Variablen (melodie = \relative c' {...}). Alles andere (\key, \time, \markup, Text über Noten, Dynamik ...) wird übersprungen.
// Gibt [{midi, dur, rest?}] zurück (dur in Vierteln) oder wirft einen Fehler mit Grund.

const STEP = { c: 0, d: 1, e: 2, f: 3, g: 4, a: 5, h: 6, b: 6 };
const PC = [0, 2, 4, 5, 7, 9, 11];

/** Inhalt der passenden Klammer ab Position i (s[i] === open). */
function block(s, i, open = '{', close = '}') {
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === open) d++;
    else if (s[k] === close && --d === 0) return { body: s.slice(i + 1, k), end: k + 1 };
  }
  throw new Error('Klammer nicht geschlossen');
}

function stripComments(s) {
  return s.replace(/%\{[\s\S]*?%\}/g, ' ').replace(/%[^\n]*/g, ' ');
}

/** Melodie-Ausdruck finden: bevorzugt Variablen mit Melodie-Namen, sonst der erste \relative-Block, sonst die erste Notengruppe. */
export function findMelody(src) {
  const s = stripComments(src);
  const vars = {};
  const re = /(^|\n)\s*([A-Za-z]+)\s*=\s*(\\relative\s+[a-h](?:is|es|s)*[',]*\s*)?(\\(?:fixed|absolute)\s+[a-h][',]*\s*)?\{/g;
  let m;
  while ((m = re.exec(s))) {
    const at = re.lastIndex - 1;
    vars[m[2]] = { rel: m[3] ? m[3].trim().split(/\s+/)[1] : null, body: block(s, at).body, at };
  }
  const melNames = Object.keys(vars).filter((k) => /^(sopran|soprano|melod|melody|mel|stimme|oben|voice|tune|cantus)/i.test(k));
  if (melNames.length) return melNames.sort((a, b) => vars[a].at - vars[b].at).map((k) => ({ rel: vars[k].rel, body: vars[k].body, vars }));
  // erster \relative-Block außerhalb von Variablen-Definitionen
  const r = /\\relative\s+([a-h](?:is|es|s)*[',]*)\s*\{/.exec(s);
  if (r) return [{ rel: r[1], body: block(s, r.index + r[0].length - 1).body, vars }];
  const r2 = /\\relative\s*\{/.exec(s);
  if (r2) return [{ rel: "c'", body: block(s, r2.index + r2[0].length - 1).body, vars }];
  const b = s.indexOf('{');
  if (b >= 0) return [{ rel: null, body: block(s, b).body, vars }];
  throw new Error('keine Melodie gefunden');
}

/** Erste Stimme aus << { a } { b } >> oder << { \voiceOne ... } \\ { ... } >> */
function firstVoice(inner) {
  const i = inner.indexOf('{');
  if (i < 0) return inner;
  return block(inner, i).body;
}

/**
 * Noten eines Ausdrucks lesen.
 * @param {string} body
 * @param {{rel:string|null, lang:'deutsch'|'nederlands', vars:object}} opt
 */
export function parseLily(body, { rel = null, lang = 'nederlands', vars = {} } = {}) {
  const out = [];
  let last = rel ? pitchAbs(rel, lang) : null; // {step, oct} der letzten Note (relativ)
  let dur = 1;
  let tie = false;
  const read = (src) => {
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s|\||\(|\)|\[|\]/.test(c)) { i++; continue; }
      if (c === '~') { tie = true; i++; continue; }
      if (c === '"') { const e = src.indexOf('"', i + 1); i = e < 0 ? src.length : e + 1; continue; }
      if ((c === '^' || c === '_' || c === '-') && /["\\{.>^_!+-]/.test(src[i + 1] || '')) { i++; continue; } // Text/Artikulation über/unter der Note
      if (c === '{') { const b = block(src, i); read(b.body); i = b.end; continue; }
      if (c === '}' ) { i++; continue; }
      if (c === '<' && src[i + 1] === '<') {
        const e = matchDouble(src, i);
        read(firstVoice(src.slice(i + 2, e)));
        i = e + 2;
        continue;
      }
      if (c === '<') { // Akkord: höchster Ton = Melodie
        const e = src.indexOf('>', i);
        const inner = src.slice(i + 1, e);
        i = e + 1;
        const notes = [];
        let ref = last;
        let first = null;
        for (const tok of inner.trim().split(/\s+/).filter(Boolean)) {
          const p = notePitch(tok, ref, lang);
          if (!p) continue;
          notes.push(p);
          ref = p;
          if (!first) first = p;
        }
        if (first) last = first; // die nächste Note bezieht sich auf den ersten Ton des Akkords
        const d = durAt(src, i);
        i = d.end;
        if (d.dur) dur = d.dur;
        if (notes.length) push(Math.max(...notes.map(midiOf)), dur, false);
        continue;
      }
      if (c === '\\') {
        const w = /^\\([A-Za-z]+)/.exec(src.slice(i));
        const name = w ? w[1] : '';
        i += 1 + name.length;
        if (name === 'repeat') {
          const r = /^\s*(unfold|volta|percent|tremolo)\s+(\d+)\s*/.exec(src.slice(i));
          if (!r) continue;
          i += r[0].length;
          if (src[i] !== '{') continue;
          const b = block(src, i);
          i = b.end;
          const alt = /^\s*\\alternative\s*\{/.exec(src.slice(i));
          if (alt) {
            const ab = block(src, i + alt[0].length - 1);
            i = ab.end;
            const alts = [];
            let k = 0;
            while ((k = ab.body.indexOf('{', k)) >= 0) { const x = block(ab.body, k); alts.push(x.body); k = x.end; }
            for (let n = 0; n < +r[2]; n++) { read(b.body); read(alts[Math.min(n, alts.length - 1)] || ''); }
          } else for (let n = 0; n < +r[2]; n++) read(b.body);
          continue;
        }
        if (name === 'relative') {
          const r = /^\s*([a-h](?:is|es|s)*[',]*)?\s*\{/.exec(src.slice(i));
          if (r) { if (r[1]) last = pitchAbs(r[1], lang); i += r[0].length - 1; }
          continue;
        }
        if (['markup', 'mark', 'tempo', 'set', 'override', 'once', 'header', 'paper', 'layout', 'midi', 'addlyrics', 'lyricmode', 'lyricsto', 'new', 'with', 'context', 'chordmode', 'figuremode'].includes(name)) {
          if (name === 'new' || name === 'with' || name === 'context') { // \new Staff \with {...}
            const r = /^\s*[A-Za-z]+(\s*=\s*"[^"]*")?/.exec(src.slice(i));
            if (r && name !== 'with') i += r[0].length;
            const r2 = /^\s*\\with\s*\{/.exec(src.slice(i));
            if (name === 'with' || r2) { const j = name === 'with' ? src.indexOf('{', i) : i + r2[0].length - 1; i = block(src, j).end; }
            continue;
          }
          if (name === 'addlyrics' || name === 'lyricmode' || name === 'chordmode' || name === 'figuremode' || name === 'header' || name === 'paper' || name === 'layout' || name === 'midi' || name === 'markup' || name === 'mark') {
            const j = src.indexOf('{', i);
            const nl = /^\s*(\\[a-z]+\s*)?"[^"]*"/.exec(src.slice(i));
            if (nl && (j < 0 || nl.index + i < j)) { i += nl[0].length; continue; }
            if (j >= 0 && /^\s*$/.test(src.slice(i, j).replace(/\\[a-zA-Z]+|#?"[^"]*"|[A-Za-z]+/g, ''))) i = block(src, j).end;
            continue;
          }
          // \tempo 4 = 120, \set x = ..., \override ... = ...
          const e = src.slice(i).search(/\n|\|/);
          i += e < 0 ? src.length : e;
          continue;
        }
        if (['times', 'tuplet', 'grace', 'acciaccatura', 'appoggiatura', 'afterGrace', 'transpose', 'clef', 'key', 'time', 'partial', 'bar', 'fermata', 'breathe'].includes(name)) {
          if (name === 'times' || name === 'tuplet' || name === 'grace' || name === 'acciaccatura' || name === 'appoggiatura' || name === 'afterGrace' || name === 'transpose') throw new Error(`\\${name} wird nicht unterstützt`);
          if (name === 'key') { const r = /^\s*[a-h](?:is|es|s)*\s*\\[a-z]+/.exec(src.slice(i)); if (r) i += r[0].length; continue; }
          if (name === 'time') { const r = /^\s*\d+\/\d+/.exec(src.slice(i)); if (r) i += r[0].length; continue; }
          if (name === 'partial') { const r = /^\s*\d+\.*(\*\d+)?/.exec(src.slice(i)); if (r) i += r[0].length; continue; }
          if (name === 'bar') { const r = /^\s*"[^"]*"/.exec(src.slice(i)); if (r) i += r[0].length; continue; }
          if (name === 'clef') { const r = /^\s*("[^"]*"|[a-z]+)/.exec(src.slice(i)); if (r) i += r[0].length; continue; }
          continue;
        }
        if (vars[name]) { // Variable einsetzen (z. B. \global)
          if (vars[name].rel) { const save = last; last = pitchAbs(vars[name].rel, lang); read(vars[name].body); last = save ?? last; } else read(vars[name].body);
          continue;
        }
        continue; // übrige Befehle (\stemUp, \autoBeamOff, \voiceOne, \break, \fermata ...) ohne Argument
      }
      const t = /^([a-hsrR])((?:is|es|s)*)([',]*)(\d*)(\.*)(\*\d+(?:\/\d+)?)?/.exec(src.slice(i));
      if (t && t[0]) {
        i += t[0].length;
        if (t[4]) dur = (4 / +t[4]) * (2 - 1 / 2 ** t[5].length);
        const d = dur * (t[6] ? evalMul(t[6]) : 1);
        if (t[1] === 'r' || t[1] === 'R' || t[1] === 's') { push(null, d, true); continue; }
        const p = notePitch(t[1] + t[2] + t[3], last, lang);
        if (!p) throw new Error('Note nicht verstanden: ' + t[0]);
        last = p;
        push(midiOf(p), d, false);
        continue;
      }
      i++; // unbekanntes Zeichen überspringen
    }
  };
  function push(midi, d, rest) {
    if (rest) { // Pausen zusammenfassen
      const prev = out[out.length - 1];
      if (prev && prev.rest) prev.dur += d; else out.push({ midi: null, dur: d, rest: true });
      tie = false;
      return;
    }
    const prev = out[out.length - 1];
    if (tie && prev && !prev.rest && prev.midi === midi) { prev.dur += d; tie = false; return; }
    tie = false;
    out.push({ midi, dur: d });
  }
  read(body);
  return out;
}

function evalMul(s) {
  const [a, b] = s.slice(1).split('/');
  return +a / (b ? +b : 1);
}

function matchDouble(s, i) {
  let d = 0;
  for (let k = i; k < s.length - 1; k++) {
    if (s[k] === '<' && s[k + 1] === '<') { d++; k++; } else if (s[k] === '>' && s[k + 1] === '>') { if (--d === 0) return k; k++; }
  }
  throw new Error('<< ohne >>');
}

function durAt(src, i) {
  const r = /^(\d+)(\.*)/.exec(src.slice(i));
  if (!r) return { dur: 0, end: i };
  return { dur: (4 / +r[1]) * (2 - 1 / 2 ** r[2].length), end: i + r[0].length };
}

/** Tonname -> {step (0..6), alter (Halbtöne), oct} absolut; c' = Mittel-C (oct 4) */
function pitchAbs(tok, lang) {
  const m = /^([a-h])((?:is|es|s)*)([',]*)$/.exec(tok);
  if (!m) throw new Error('Startton nicht verstanden: ' + tok);
  const p = baseOf(m[1], m[2], lang);
  const oct = 3 + (m[3].match(/'/g) || []).length - (m[3].match(/,/g) || []).length;
  return { ...p, oct };
}

function baseOf(letter, acc, lang) {
  let step = STEP[letter];
  let alter = 0;
  if (letter === 'b' && lang === 'deutsch' && !acc) alter = -1; // deutsch: b = erniedrigtes h
  if (letter === 'h' && lang !== 'deutsch') throw new Error('h in nederlands');
  for (const a of acc.match(/is|es|s/g) || []) alter += a === 'is' ? 1 : -1;
  if ((letter === 'a' || letter === 'e') && acc.startsWith('s')) alter = -1; // as, es
  return { step, alter };
}

/** Note relativ zur vorigen (Quarte-Regel) oder absolut, wenn kein Bezug. */
function notePitch(tok, ref, lang) {
  const m = /^([a-h])((?:is|es|s)*)([',]*)$/.exec(tok);
  if (!m) return null;
  const p = baseOf(m[1], m[2], lang);
  const up = (m[3].match(/'/g) || []).length;
  const down = (m[3].match(/,/g) || []).length;
  let oct;
  if (!ref) oct = 3 + up - down;
  else {
    // Oktave so wählen, dass der Abstand in Stufen höchstens eine Quarte ist
    const refAbs = ref.oct * 7 + ref.step;
    let best = null;
    for (const o of [ref.oct - 1, ref.oct, ref.oct + 1]) {
      const d = o * 7 + p.step - refAbs;
      if (Math.abs(d) <= 3 && (best === null || Math.abs(d) < Math.abs(best.d))) best = { o, d };
    }
    oct = best.o + up - down;
  }
  return { ...p, oct };
}

const midiOf = (p) => 12 * (p.oct + 1) + PC[p.step] + p.alter;

/** Sprache des Notensatzes */
export const langOf = (src) => (/\\language\s+"deutsch"/.test(src) ? 'deutsch' : 'nederlands');

/** Bequem: kompletter <score>-Inhalt -> Melodie */
export function melodyFromScore(src) {
  const lang = langOf(src);
  const parts = findMelody(src);
  return parts.flatMap((p) => parseLily(p.body, { rel: p.rel, lang, vars: p.vars }));
}
