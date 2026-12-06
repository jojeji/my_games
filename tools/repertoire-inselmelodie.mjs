// Baut games/inselmelodie/repertoire.js: gemeinfreie Lieder aus dem Notensatz der Wikipedia-Artikel (LilyPond),
// je Lied die früheste Insel, deren gelernte Noten (und Tastenbereich) es in einer Tonart abdecken.
//   node tools/repertoire-inselmelodie.mjs [--refresh] [--verbose]
// Braucht Netz zu de/en.wikipedia.org (Cache: <tmp>/inselmelodie-lieder). Melodien gemeinfrei, Notensatz: Wikipedia (CC BY-SA),
// übernommen werden nur Tonhöhen und Dauern.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { melodyFromScore } from './lily-inselmelodie.mjs';
import { ISLANDS } from '../games/inselmelodie/world.js';
import { POSITIONS } from '../games/inselmelodie/music.js';

const args = process.argv.slice(2);
const REFRESH = args.includes('--refresh');
const VERBOSE = args.includes('--verbose');
const CACHE = join(tmpdir(), 'inselmelodie-lieder');
mkdirSync(CACHE, { recursive: true });

// [Wiki, Artikel, Anzeigename, Herkunft, Optionen]
// Optionen: form = Reihenfolge der Melodie-Variablen/Teile (z. B. Da-capo), maxNotes
const LIEDER = [
  ['de', 'Alle Vögel sind schon da', 'Alle Vögel sind schon da', 'Volkslied'],
  ['de', 'Kuckuck, Kuckuck, ruft’s aus dem Wald', 'Kuckuck, Kuckuck', 'Volkslied'],
  ['de', 'Summ, summ, summ', 'Summ, summ, summ', 'Volkslied'],
  ['de', 'Fuchs, du hast die Gans gestohlen', 'Fuchs, du hast die Gans gestohlen', 'Volkslied'],
  ['de', 'O Tannenbaum', 'O Tannenbaum', 'Volkslied', { form: [0, 1, 0] }],
  ['de', 'Stille Nacht, heilige Nacht', 'Stille Nacht', 'Franz Xaver Gruber'],
  ['de', 'Der Mond ist aufgegangen', 'Der Mond ist aufgegangen', 'Johann Abraham Peter Schulz'],
  ['de', 'Weißt du, wie viel Sternlein stehen', 'Weißt du, wie viel Sternlein stehen', 'Volkslied'],
  ['de', 'Ein Männlein steht im Walde', 'Ein Männlein steht im Walde', 'Volkslied'],
  ['de', 'Kommt ein Vogel geflogen', 'Kommt ein Vogel geflogen', 'Volkslied'],
  ['de', 'Hänsel und Gretel (Lied)', 'Hänsel und Gretel', 'Volkslied'],
  ['de', 'Ein Vogel wollte Hochzeit machen', 'Die Vogelhochzeit', 'Volkslied'],
  ['de', 'Auf der Mauer, auf der Lauer', 'Auf der Mauer, auf der Lauer', 'Volkslied'],
  ['de', 'Backe, backe Kuchen', 'Backe, backe Kuchen', 'Volkslied'],
  ['de', 'Hoppe, hoppe Reiter', 'Hoppe, hoppe Reiter', 'Volkslied'],
  ['de', 'Schlaf, Kindlein, schlaf', 'Schlaf, Kindlein, schlaf', 'Volkslied'],
  ['de', 'Kling, Glöckchen, klingelingeling', 'Kling, Glöckchen', 'Volkslied'],
  ['de', 'Ihr Kinderlein, kommet', 'Ihr Kinderlein, kommet', 'Johann Abraham Peter Schulz'],
  ['de', 'Leise rieselt der Schnee', 'Leise rieselt der Schnee', 'Eduard Ebel'],
  ['de', 'Morgen, Kinder, wird’s was geben', 'Morgen, Kinder, wird’s was geben', 'Carl Gottlieb Hering'],
  ['de', 'Süßer die Glocken nie klingen', 'Süßer die Glocken nie klingen', 'Volkslied'],
  ['de', 'Alle Jahre wieder', 'Alle Jahre wieder', 'Friedrich Silcher'],
  ['de', 'O du fröhliche', 'O du fröhliche', 'Volkslied aus Sizilien'],
  ['de', 'Lasst uns froh und munter sein', 'Lasst uns froh und munter sein', 'Volkslied'],
  ['de', 'Kommet, ihr Hirten', 'Kommet, ihr Hirten', 'Volkslied aus Böhmen'],
  ['de', 'Schneeflöckchen, Weißröckchen', 'Schneeflöckchen, Weißröckchen', 'Volkslied'],
  ['de', 'Laterne, Laterne', 'Laterne, Laterne', 'Volkslied'],
  ['de', 'Ich geh mit meiner Laterne', 'Ich geh mit meiner Laterne', 'Volkslied'],
  ['de', 'Sankt Martin (Lied)', 'Sankt Martin', 'Volkslied'],
  ['de', 'Grün, grün, grün sind alle meine Kleider', 'Grün, grün, grün', 'Volkslied'],
  ['de', 'Häschen in der Grube', 'Häschen in der Grube', 'Volkslied'],
  ['de', 'Hopp, hopp, hopp, Pferdchen lauf Galopp', 'Hopp, hopp, hopp', 'Carl Gottlieb Hering'],
  ['de', 'Taler, Taler, du musst wandern', 'Taler, Taler, du musst wandern', 'Volkslied'],
  ['de', 'Der Kuckuck und der Esel', 'Der Kuckuck und der Esel', 'Carl Friedrich Zelter'],
  ['de', 'Winter ade', 'Winter ade', 'Volkslied'],
  ['de', 'Komm, lieber Mai, und mache', 'Komm, lieber Mai', 'Wolfgang Amadeus Mozart'],
  ['de', 'Im Märzen der Bauer', 'Im Märzen der Bauer', 'Volkslied'],
  ['de', 'Das Wandern ist des Müllers Lust', 'Das Wandern ist des Müllers Lust', 'Carl Friedrich Zöllner'],
  ['de', 'Muss i denn', 'Muss i denn', 'Volkslied'],
  ['de', 'Froh zu sein bedarf es wenig', 'Froh zu sein bedarf es wenig', 'Kanon'],
  ['de', 'Es tönen die Lieder', 'Es tönen die Lieder', 'Kanon'],
  ['de', 'Hejo, spann den Wagen an', 'Hejo, spann den Wagen an', 'Kanon'],
  ['de', 'Ein Hund kam in die Küche', 'Ein Hund kam in die Küche', 'Volkslied'],
  ['de', 'Ringel, Ringel, Reihe', 'Ringel, Ringel, Reihe', 'Volkslied'],
  ['de', 'Wer will fleißige Handwerker sehn', 'Wer will fleißige Handwerker sehn', 'Volkslied'],
  ['de', 'Es war eine Mutter', 'Es war eine Mutter', 'Volkslied'],
  ['de', 'Guter Mond, du gehst so stille', 'Guter Mond, du gehst so stille', 'Volkslied'],
  ['de', 'Ein Jäger aus Kurpfalz', 'Ein Jäger aus Kurpfalz', 'Volkslied'],
  ['de', 'Hänschen klein', 'Hänschen klein (ganz)', 'Volkslied'],
  ['de', 'Ein Schneider fing ’ne Maus', 'Ein Schneider fing ’ne Maus', 'Volkslied'],
  ['de', 'Die Gedanken sind frei', 'Die Gedanken sind frei', 'Volkslied'],
  ['de', 'Kein schöner Land in dieser Zeit', 'Kein schöner Land', 'Volkslied'],
  ['de', 'Am Brunnen vor dem Tore', 'Der Lindenbaum', 'Franz Schubert'],
  ['de', 'Heidenröslein', 'Heidenröslein', 'Heinrich Werner'],
  ['de', 'Abendlied (Claudius)', 'Abendlied', 'Johann Abraham Peter Schulz'],
  ['de', 'Tochter Zion, freue dich', 'Tochter Zion', 'Georg Friedrich Händel'],
  ['de', 'Es ist ein Ros entsprungen', 'Es ist ein Ros entsprungen', 'Volkslied'],
  ['de', 'Vom Himmel hoch, da komm ich her', 'Vom Himmel hoch', 'Martin Luther'],
  ['de', 'Dornröschen war ein schönes Kind', 'Dornröschen war ein schönes Kind', 'Volkslied'],
  ['de', 'Der Kuckuck und der Esel', 'Der Kuckuck und der Esel', 'Carl Friedrich Zelter'],
  ['en', 'Twinkle, Twinkle, Little Star', 'Twinkle, Twinkle, Little Star', 'Volkslied aus Frankreich'],
  ['en', 'Mary Had a Little Lamb', 'Mary Had a Little Lamb', 'Kinderlied aus den USA'],
  ['en', 'London Bridge Is Falling Down', 'London Bridge', 'Kinderlied aus England'],
  ['en', 'Row, Row, Row Your Boat', 'Row, Row, Row Your Boat', 'Kinderlied aus den USA'],
  ['en', 'Oh! Susanna', 'Oh! Susanna', 'Stephen Foster'],
  ['en', 'Yankee Doodle', 'Yankee Doodle', 'Volkslied aus den USA'],
  ['en', 'Old MacDonald Had a Farm', 'Old MacDonald Had a Farm', 'Kinderlied'],
  ['en', 'Pop Goes the Weasel', 'Pop Goes the Weasel', 'Kinderlied aus England'],
  ['en', 'Baa, Baa, Black Sheep', 'Baa, Baa, Black Sheep', 'Kinderlied aus England'],
  ['en', 'Hot Cross Buns', 'Hot Cross Buns', 'Kinderlied aus England'],
  ['en', 'Frère Jacques', 'Frère Jacques', 'Volkslied aus Frankreich'],
  ['en', 'Au clair de la lune', 'Au clair de la lune', 'Volkslied aus Frankreich'],
  ['en', 'Scarborough Fair (ballad)', 'Scarborough Fair', 'Volkslied aus England'],
  ['en', 'Greensleeves', 'Greensleeves', 'Volkslied aus England'],
  ['en', 'Amazing Grace', 'Amazing Grace', 'Volkslied aus den USA'],
  ['en', 'Auld Lang Syne', 'Auld Lang Syne', 'Volkslied aus Schottland'],
  ['en', 'Swing Low, Sweet Chariot', 'Swing Low, Sweet Chariot', 'Spiritual'],
  ['en', 'Kumbaya', 'Kumbaya', 'Spiritual'],
  ['en', 'Michael, Row the Boat Ashore', 'Michael, Row the Boat Ashore', 'Spiritual'],
  ['en', 'Jingle Bells', 'Jingle Bells (ganz)', 'James Lord Pierpont'],
  ['en', 'Deck the Halls', 'Deck the Halls', 'Volkslied aus Wales'],
  ['en', 'We Wish You a Merry Christmas', 'We Wish You a Merry Christmas', 'Volkslied aus England'],
  ['en', 'The First Noel', 'The First Noel', 'Volkslied aus England'],
  ['en', 'Good King Wenceslas', 'Good King Wenceslas', 'Volkslied'],
  ['en', 'Joy to the World', 'Joy to the World', 'Lowell Mason'],
  ['en', 'Brahms’ Lullaby', 'Wiegenlied (ganz)', 'Johannes Brahms'],
  ['en', 'The Farmer in the Dell', 'The Farmer in the Dell', 'Kinderlied'],
  ['en', 'Here We Go Round the Mulberry Bush', 'Here We Go Round the Mulberry Bush', 'Kinderlied aus England'],
  ['en', 'This Old Man', 'This Old Man', 'Kinderlied aus England'],
];

function fetchRaw(wiki, title, depth = 0) {
  const f = join(CACHE, `${wiki}-${title.replace(/[^\p{L}\p{N}]+/gu, '_')}.wiki`);
  if (!REFRESH && existsSync(f)) return readFileSync(f, 'utf8');
  let t = '';
  try {
    t = execFileSync('curl', ['-sS', '-m', '25', '-G', `https://${wiki}.wikipedia.org/w/index.php`, '--data-urlencode', `title=${title}`, '--data-urlencode', 'action=raw'], { encoding: 'utf8' });
  } catch (e) { return ''; }
  const red = /^#(?:WEITERLEITUNG|REDIRECT)\s*\[\[([^\]#|]+)/i.exec(t.trim());
  if (red && depth < 2) t = fetchRaw(wiki, red[1], depth + 1);
  writeFileSync(f, t);
  return t;
}

const scoreOf = (t) => [...t.matchAll(/<score[^>]*>([\s\S]*?)<\/score>/g)].map((m) => m[1]);
const timeOf = (src) => { const m = /\\time\s+(\d+)\/(\d+)/.exec(src); return m ? (+m[1] * 4) / +m[2] : 4; };
const partialOf = (src) => { const m = /\\partial\s+(\d+)(\.*)/.exec(src); return m ? (4 / +m[1]) * (2 - 1 / 2 ** m[2].length) : 0; };

// gelernte Noten je Insel (kumulativ) aus den Lernaufgaben
const KNOWN = [];
{
  const k = new Set();
  for (const isl of ISLANDS) {
    for (const t of isl.tasks) if (t.kind === 'learn') k.add(t.note);
    KNOWN.push(new Set(k));
  }
}

/** Rhythmusmeer: alle Noten bis Insel 11 bekannt, Tastatur G3–G5, möglichst in der C-Lage */
function fitRhythm(midis) {
  const known = KNOWN[ISLANDS.findIndex((i) => i.id === 'i11')];
  let best = null;
  for (let t = -14; t <= 14; t++) {
    const ms = midis.map((m) => m + t);
    if (!ms.every((m) => known.has(m) && m >= 55 && m <= 79)) continue;
    const score = ms.filter((m) => POSITIONS.C4.includes(m)).length / ms.length - Math.abs(t) * 0.002;
    if (!best || score > best.score) best = { t, score };
  }
  return best ? best.t : null;
}

/** Früheste Insel + Transposition, in der alle Töne gelernt sind und auf der Tastatur der Insel liegen. */
function fit(midis) {
  let best = null;
  for (let k = 0; k < ISLANDS.length; k++) {
    const isl = ISLANDS[k];
    const pos = POSITIONS[isl.pos || 'C4'];
    for (let t = -14; t <= 14; t++) {
      const ms = midis.map((m) => m + t);
      if (!ms.every((m) => KNOWN[k].has(m) && m >= isl.range[0] && m <= isl.range[1])) continue;
      const inPos = ms.filter((m) => pos.includes(m)).length / ms.length;
      const score = inPos - Math.abs(t) * 0.002;
      if (!best || best.k > k || (best.k === k && score > best.score)) best = { k, t, score };
    }
    if (best) return best;
  }
  return null;
}

const SPELL = { 61: 'Cis', 63: 'Es', 66: 'Fis', 68: 'Gis', 70: 'B' };
function token(midi) {
  const pc = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  const name = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'H' }[pc] || SPELL[60 + pc];
  return name + oct;
}

const out = [];
const rhythm = [];
const log = [];
const seen = new Set();
for (const [wiki, title, name, trad, opt = {}] of LIEDER) {
  if (!name || seen.has(name)) continue;
  seen.add(name);
  const raw = fetchRaw(wiki, title);
  const scores = scoreOf(raw);
  if (!scores.length) { log.push(`– ${name}: kein Notensatz im Artikel (${raw.length} Zeichen)`); continue; }
  let mel;
  try {
    mel = melodyFromScore(scores[0]);
    if (opt.form) {
      // Teile = Abschnitte zwischen Variablen; einfache Form: Melodie in zwei Hälften (A B) nach den Variablen
      const parts = splitVars(scores[0]);
      if (parts) mel = opt.form.flatMap((i) => parts[i]);
    }
  } catch (e) { log.push(`– ${name}: ${e.message}`); continue; }
  const notes = mel.filter((n) => !n.rest);
  if (notes.length < 8) { log.push(`– ${name}: zu kurz (${notes.length})`); continue; }
  if (notes.length > (opt.maxNotes || 110)) { log.push(`– ${name}: zu lang (${notes.length} Töne)`); continue; }
  const f = fit(notes.map((n) => n.midi));
  if (!f) { log.push(`– ${name}: passt auf keine Insel (Umfang ${Math.max(...notes.map((n) => n.midi)) - Math.min(...notes.map((n) => n.midi))} Halbtöne)`); continue; }
  // Taktstriche nach den Originaldauern, Dauern für den Wartemodus gerundet (1–4 Viertel)
  const bar = timeOf(scores[0]);
  let pos = -partialOf(scores[0]);
  const toks = [];
  let exact = true;
  for (const n of mel) {
    pos += n.dur;
    if (!n.rest) {
      const b = Math.min(4, Math.max(1, Math.round(n.dur)));
      if (b !== n.dur) exact = false;
      toks.push(token(n.midi + f.t) + (b !== 1 ? ':' + b : ''));
    } else exact = false;
    if (Math.abs(pos / bar - Math.round(pos / bar)) < 1e-6 && pos > 0 && toks.length && toks[toks.length - 1] !== '|') toks.push('|');
  }
  while (toks[toks.length - 1] === '|') toks.pop();
  const id = 'r-' + name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  out.push({ id, title: name, trad, island: ISLANDS[f.k].id, melody: toks.join(' '), noTempo: !exact, source: `${wiki}.wikipedia.org: ${title}`, notes: notes.length, shift: f.t });
  // Rhythmusmeer: dasselbe Lied im echten Rhythmus (mit Pausen, Achteln, Punktierung), wenn die Notenwerte darstellbar sind
  const OK_NOTE = [0.5, 1, 1.5, 2, 3, 4];
  const OK_REST = [0.5, 1, 2, 4];
  if (!exact && mel.every((n) => (n.rest ? OK_REST : OK_NOTE).includes(n.dur))) {
    const g = fitRhythm(notes.map((n) => n.midi));
    if (g !== null) {
      const feat = { rest: mel.some((n) => n.rest), eighth: mel.some((n) => n.dur === 0.5), dotted: mel.some((n) => n.dur === 1.5), waltz: bar === 3, pickup: partialOf(scores[0]) > 0 };
      const isl = feat.dotted ? 'i15' : feat.waltz || feat.pickup ? 'i14' : feat.eighth ? 'i13' : feat.rest ? 'i12' : null;
      if (isl) {
        let p2 = -partialOf(scores[0]);
        const rt = [];
        for (const n of mel) {
          p2 += n.dur;
          rt.push(n.rest ? 'P' + (n.dur !== 1 ? ':' + n.dur : '') : token(n.midi + g) + (n.dur !== 1 ? ':' + n.dur : ''));
          if (Math.abs(p2 / bar - Math.round(p2 / bar)) < 1e-6 && p2 > 0) rt.push('|');
        }
        while (rt[rt.length - 1] === '|' || rt[rt.length - 1]?.startsWith('P')) rt.pop();
        rhythm.push({ id: id.replace(/^r-/, 'rh-'), title: name, trad, island: isl, melody: rt.join(' '), source: `${wiki}.wikipedia.org: ${title}`, notes: notes.length, feat: Object.keys(feat).filter((k) => feat[k]) });
        log.push(`  ♪ im Rhythmus -> ${isl} (${Object.keys(feat).filter((k) => feat[k]).join(', ')})`);
      }
    }
  }
  log.push(`+ ${name} -> ${ISLANDS[f.k].name} (${notes.length} Töne, ${f.t >= 0 ? '+' : ''}${f.t} Halbtöne${exact ? ', Rhythmus exakt' : ''})`);
}

/** Melodie-Variablen einzeln (für Da-capo-Formen) */
function splitVars(src) {
  const vars = [...src.matchAll(/(^|\n)\s*(sopran\w*|soprano\w*|melod\w*)\s*=\s*\\relative\s+([a-h](?:is|es|s)*[',]*)\s*\{/gi)];
  if (vars.length < 2) return null;
  return vars.map((m) => melodyFromScore(`${m[2]} = \\relative ${m[3]} {${blockAt(src, m.index + m[0].length - 1)}}`).filter(() => true));
}
function blockAt(s, i) { let d = 0; for (let k = i; k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) return s.slice(i + 1, k); } return ''; }

out.sort((a, b) => ISLANDS.findIndex((i) => i.id === a.island) - ISLANDS.findIndex((i) => i.id === b.island) || a.notes - b.notes);
const js = `// ERZEUGT von tools/repertoire-inselmelodie.mjs – nicht von Hand ändern (Ausnahmen in der Liste im Werkzeug).
// Gemeinfreie Melodien; Tonhöhen und Dauern aus dem Notensatz der genannten Wikipedia-Artikel (dort CC BY-SA),
// in die Tonart der jeweiligen Insel verschoben, Dauern für den Wartemodus auf ganze Viertel gerundet (noTempo, wenn ungenau).
export const REPERTOIRE = ${JSON.stringify(out.map(({ notes, shift, ...r }) => r), null, 1)};
// Im echten Rhythmus (Pausen 'P', Achtel ':0.5', punktierte Viertel ':1.5') für das Rhythmusmeer, nach dem, was rhythmisch neu ist
export const RHYTHM = ${JSON.stringify(rhythm.sort((a, b) => a.island.localeCompare(b.island) || a.notes - b.notes).map(({ notes, ...r }) => r), null, 1)};
`;
writeFileSync(new URL('../games/inselmelodie/repertoire.js', import.meta.url), js);
console.log(log.join('\n'));
console.log(`\n${out.length} Lieder übernommen, ${log.filter((l) => l.startsWith('–')).length} ausgelassen.`);
if (VERBOSE) for (const r of out) console.log(r.title, '|', r.melody);
