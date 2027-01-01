#!/usr/bin/env node
// Checks curated/myswow.txt against the MySWOW raw data: every Tabuwort must have been named by at least 2 of the 8 participants.
// Also checks the new words of myswow-swaps.txt (old cards) and, with --apply, writes those swaps into curated.json ("fix").
//   node tools/psst-data/myswow.mjs <associations.csv> [--apply]      (data: https://doi.org/10.17605/OSF.IO/VKWPS, never commit it)
import fs from 'node:fs';
import path from 'node:path';
import { HERE, slug, pluralKey } from './lib.mjs';
import { checkCard, loadData } from './check.mjs';

const MIN_PEOPLE = 2;
const file = process.argv[2];
if (!file) { console.error('usage: node tools/psst-data/myswow.mjs <associations.csv> [--apply]'); process.exit(2); }

const cells = line => [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'));
const [head, ...rows] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
const col = Object.fromEntries(cells(head).map((name, i) => [name, i]));
const people = new Map(); // cue slug -> Map(word key -> Set(participant))
for (const row of rows) {
  const c = cells(row);
  const word = (c[col.correct] || '').trim();
  if (!word || word === 'NA') continue;
  const cue = slug(c[col.cue]);
  if (!people.has(cue)) people.set(cue, new Map());
  const m = people.get(cue), k = pluralKey(word);
  if (!m.has(k)) m.set(k, new Set());
  m.get(k).add(c[col.id]);
}

const named = (w, t) => people.get(slug(w))?.get(pluralKey(t))?.size || 0;
const read = f => fs.readFileSync(path.join(HERE, f), 'utf8').split('\n').map((line, i) => [line.trim(), `${f}:${i + 1}`]).filter(([l]) => l && !l.startsWith('#'));
let bad = 0;
const fail = m => { bad++; console.error(m); };

const cards = read('curated/myswow.txt');
for (const [line, where] of cards) {
  const [w, tabus] = line.split('|').map(s => s.trim());
  for (const t of tabus.split(',').map(s => s.trim())) if (named(w, t) < MIN_PEOPLE) fail(`${where}: ${w}: "${t}" named by ${named(w, t)} (min ${MIN_PEOPLE})`);
}

const byWord = new Map(Object.values(loadData().packs).flat().map(c => [c.w, c]));
const fixFile = path.join(HERE, 'curated.json');
const json = JSON.parse(fs.readFileSync(fixFile, 'utf8'));
const swaps = read('myswow-swaps.txt');
for (const [line, where] of swaps) {
  const [w, ...pairs] = line.split('|').map(s => s.trim());
  const card = byWord.get(w);
  if (!card) { fail(`${where}: no card "${w}"`); continue; }
  const t = card.t.slice();
  for (const p of pairs) {
    const [from, to] = p.split('>').map(s => s.trim());
    if (named(w, to) < MIN_PEOPLE) fail(`${where}: ${w}: "${to}" named by ${named(w, to)} (min ${MIN_PEOPLE})`);
    if (t.includes(to)) continue; // already applied
    if (!t.includes(from)) { fail(`${where}: "${from}" is not on the card`); continue; }
    t[t.indexOf(from)] = to;
  }
  checkCard({ ...card, t }).forEach(x => fail(`${where}: ${x}`));
  json.fix[card.id] = { ...json.fix[card.id], t };
}
console.log(`${cards.length} cards and ${swaps.length} swapped cards checked, ${bad} problem(s)`);
if (bad) process.exitCode = 1;
else if (process.argv.includes('--apply')) {
  fs.writeFileSync(fixFile, JSON.stringify(json, null, 2) + '\n');
  console.log('swaps written to curated.json, now run build.mjs');
}
