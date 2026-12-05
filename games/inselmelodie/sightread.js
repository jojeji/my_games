// Vom Blatt spielen (DOM-frei): erzeugt kurze, neue Stücke aus den Noten, die das Kind schon kann.
// Jeden Tag drei feste Stücke (Seed = Datum), auf Wunsch beliebig viele weitere. Passend zur Insel, auf der das Boot liegt.
import { rngNext } from '../../engine/kit/rng.js';
import { learnedNotes } from './daily.js';
import { ISLANDS } from './world.js';
import { POSITIONS } from './music.js';
import { dayKey } from './stats.js';

export const SIGHT_PER_DAY = 3;
export const defaultSight = () => ({ day: '', stars: [], more: 0, total: 0, isl: null });

// Rhythmus je Takt (4 Viertel); der letzte Takt endet lang
const BARS = [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1], [2, 2], [1, 1, 1, 1], [1, 2, 1]];
const ENDS = [[2, 2], [1, 1, 2], [4]];

function hash(s) {
  let x = 2166136261;
  for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0;
  return x;
}

/** Noten für die Stücke: gelernte Noten im Bereich der aktuellen Insel (sonst der letzten mit genug Noten), höchstens 8. */
export function sightPool(p, islandId = p.boat) {
  const ln = learnedNotes(p);
  const order = [ISLANDS.findIndex((i) => i.id === islandId), ...ISLANDS.map((_, i) => ISLANDS.length - 1 - i)];
  for (const idx of order) {
    const isl = ISLANDS[idx];
    if (!isl) continue;
    let pool = ln.filter((m) => m >= isl.range[0] && m <= isl.range[1]);
    if (pool.length < 3) continue;
    // in einer Handlage bleiben, wenn die Insel eine hat (dann passen die Fingernummern)
    const pos = POSITIONS[isl.pos || 'C4'];
    const inPos = pool.filter((m) => pos.includes(m));
    if (inPos.length >= 4 && pool.length > 8) pool = inPos;
    if (pool.length > 8) pool = pool.slice(-8);
    return { pool, range: isl.range, pos: isl.pos, island: isl };
  }
  return null;
}

/**
 * Ein Stück: `bars` Takte, beginnt und endet auf dem tiefsten Ton des Vorrats, meist Schritte, manchmal Sprünge.
 * @returns {{midi:number, beats:number, bar:boolean, acc?:string}[]}
 */
export function makePiece(pool, seed, bars = 4) {
  let s = seed >>> 0;
  const rnd = () => { const [v, n] = rngNext(s); s = n; return v; };
  const ps = [...pool].sort((a, b) => a - b);
  // erst der Rhythmus, dann die Töne (so weiß jede Note, wie viele noch bis zum Schluss kommen)
  const rhythm = [];
  for (let b = 0; b < bars; b++) {
    const rh = b === bars - 1 ? ENDS[Math.floor(rnd() * ENDS.length)] : BARS[Math.floor(rnd() * BARS.length)];
    rh.forEach((beats, k) => rhythm.push({ beats, bar: k === rh.length - 1 }));
  }
  let i = 0; // Anfang auf dem Grundton
  return rhythm.map((r, k) => {
    const left = rhythm.length - 1 - k; // Noten nach dieser
    if (k === rhythm.length - 1) i = 0; // Schluss auf dem Grundton
    else if (k > 0) {
      const x = rnd();
      const step = x < 0.6 ? 1 : x < 0.85 ? 2 : x < 0.93 ? 0 : 3; // Schritt, Terz, Wiederholung, Sprung
      let dir = rnd() < 0.5 ? -1 : 1;
      if (i + dir * step < 0 || i + dir * step >= ps.length) dir = -dir;
      let j = Math.max(0, Math.min(ps.length - 1, i + dir * step));
      // rechtzeitig heim: höchstens 2 Stufen je verbleibender Note bis zum Grundton
      if (j > 2 * left) j = Math.max(0, i - 2);
      i = j;
    }
    const n = { midi: ps[i], beats: r.beats, bar: r.bar };
    if (ps[i] % 12 === 10) n.acc = 'b';
    return n;
  });
}

/** Die Stücke von heute (und weitere, `more` zählt die zusätzlich erzeugten). Länge wächst mit dem Lernstand. */
export function sightPieces(p, now = new Date()) {
  p.sight ||= defaultSight();
  const key = dayKey(now);
  if (p.sight.day !== key) { p.sight.day = key; p.sight.stars = []; p.sight.more = 0; p.sight.isl = null; }
  // die Insel gilt für den ganzen Tag (fährt das Boot weiter, bleiben die Stücke von heute gleich)
  const sp = sightPool(p, p.sight.isl || p.boat);
  if (!sp) return null;
  p.sight.isl = sp.island.id;
  const bars = learnedNotes(p).length >= 10 ? 6 : 4;
  const n = SIGHT_PER_DAY + p.sight.more;
  const pieces = [];
  for (let k = 0; k < n; k++) pieces.push({ index: k, notes: makePiece(sp.pool, hash(key + ':' + k + ':' + sp.pool.join(',')), bars), stars: p.sight.stars[k] || 0 });
  return { ...sp, pieces };
}

/** Ergebnis eines Stücks eintragen. */
export function sightRecord(p, index, stars) {
  p.sight ||= defaultSight();
  const first = !p.sight.stars[index];
  p.sight.stars[index] = Math.max(p.sight.stars[index] || 0, stars);
  if (first) p.sight.total++;
}
