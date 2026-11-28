import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSongCode, toSongCode, spell, shiftOctave, songRange } from '../games/inselmelodie/songcode.js';
import { parseMelody } from '../games/inselmelodie/music.js';

test('Liedcode: Titel, Noten, Dauern, Taktstriche', () => {
  const r = parseSongCode('LIED: Hänschen klein\nG4 E4 E4:2 | F4 D4 D4:2');
  assert.deepEqual(r.errors, []);
  assert.equal(r.title, 'Hänschen klein');
  assert.deepEqual(r.notes, parseMelody('G4 E4 E4:2 | F4 D4 D4:2'));
});

test('Liedcode ist nachsichtig: klein, ohne Oktave, Kommas, Zeilen, Pausen', () => {
  const r = parseSongCode('Titel: Test\n g e e:2, f d d:2\n| c3 d e P f');
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.notes.map((n) => n.midi), [67, 64, 64, 65, 62, 62, 48, 50, 52, 53]);
  assert.equal(r.notes[5].bar, true);
});

test('Vorzeichen deutsch: Fis, B, Es, As, Cis, Des', () => {
  const r = parseSongCode('Fis4 B4 Es4 As4 Cis5 Des5 Gis3 Ges3');
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.notes.map((n) => n.midi), [66, 70, 63, 68, 73, 73, 56, 54]);
  assert.deepEqual(r.notes.map(spell), ['Fis', 'B', 'Es', 'As', 'Cis', 'Des', 'Gis', 'Ges']);
});

test('Fehler werden mit dem Stück Text gemeldet', () => {
  const r = parseSongCode('C4 X4 D4:5 His4 C9');
  assert.equal(r.notes.length, 1);
  assert.equal(r.errors.length, 4);
  assert.ok(r.errors[0].includes('X4'));
  assert.ok(parseSongCode('').errors.length === 1);
});

test('Hin und zurück: toSongCode -> parseSongCode ergibt dieselben Noten', () => {
  const notes = parseSongCode('C4 D4 E4:2 | Fis4 B4 Es5:4 | C3 G3:3').notes;
  const back = parseSongCode(toSongCode('Hin und zurück', notes));
  assert.equal(back.title, 'Hin und zurück');
  assert.deepEqual(back.notes, notes);
});

test('Oktave verschieben und Tastenbereich', () => {
  const notes = parseSongCode('G4 A4 H4 Cis5').notes;
  assert.deepEqual(shiftOctave(notes, -1).map((n) => n.midi), [55, 57, 59, 61]);
  assert.deepEqual(songRange(notes), [60, 74]); // C4 bis D5 (Cis5 -> nächste weiße Taste)
  assert.deepEqual(songRange(parseSongCode('C4 D4').notes), [60, 72]); // mindestens eine Oktave
});
