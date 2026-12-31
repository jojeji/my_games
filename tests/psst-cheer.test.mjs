// Psst!: who cheers at the Spielende (view.outcome) and the "+1" / penalty that pops up on the devices of the Rater.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, startedFfa, closeAll, until, sleep } from './helpers/mp-harness.mjs';
import { zugFlash } from '../games/psst/cheer.js';

after(closeAll);
const settle = () => sleep(25);
const tools = (T) => ({
  view: (n) => (n === 'Hanna' ? T.host.viewFor(T.host.id) : T.guests[n].client.view),
  act: (n, t, extra = {}) => (n === 'Hanna' ? T.host.intent(t, extra) : T.guests[n].client.act(t, extra)),
});
const outcomes = (D, names) => Object.fromEntries(names.map((n) => [n, D.view(n).outcome]));
async function finishZug(T, D) {
  T.clock.t += 61_000;
  T.host.tick();
  D.act('Hanna', 'zusammenfassung');
}
/** Run `fn` and return what pops up on the device of `n`. */
async function flash(D, n, fn) {
  const a = structuredClone(D.view(n));
  fn();
  await settle();
  return zugFlash(a, structuredClone(D.view(n)));
}

test('outcome: the winning team wins, the other loses, the Anzeige has none; a late correction decides', async () => {
  const T = await startedGame();
  const D = tools(T);
  D.act('Hanna', 'bereit');
  await finishZug(T, D);
  assert.equal(D.view('Hanna').outcome, undefined);
  D.act('Hanna', 'korrektur', { index: 0, result: 'buzzer' }); // the last word turns out to be a Buzzer
  D.act('Hanna', 'bestaetigen');
  D.act('Hanna', 'beenden');
  await until(() => Object.values(T.guests).every((g) => g.client.view.phase === 'ende'));
  assert.deepEqual(outcomes(D, ['Hanna', 'Anna', 'Ben', 'Cleo', 'TV']), { Hanna: 'lose', Anna: 'lose', Ben: 'win', Cleo: 'win', TV: null });
});

test('outcome: Gleichstand = everybody cheers', async () => {
  const T = await startedGame();
  const D = tools(T);
  D.act('Hanna', 'beenden');
  await until(() => Object.values(T.guests).every((g) => g.client.view.phase === 'ende'));
  assert.deepEqual(outcomes(D, ['Hanna', 'Ben']), { Hanna: 'win', Ben: 'win' });
});

test('Rater see +1 and penalties of the running Zug, never the Karte', async () => {
  const T = await startedGame({ settings: { skipMode: 'turn', skipFree: 1, skipPenalty: 1 } });
  const D = tools(T);
  assert.equal(await flash(D, 'Anna', () => D.act('Hanna', 'bereit')), null);
  const ref = () => ({ ref: D.view('Hanna').card.id });
  assert.deepEqual(await flash(D, 'Anna', () => D.act('Hanna', 'richtig', ref())), { kind: 'plus', text: '+1', label: 'Erraten!' });
  assert.equal(await flash(D, 'Anna', () => D.act('Hanna', 'ueberspringen', ref())), null, 'a free skip costs nothing');
  assert.deepEqual(await flash(D, 'Anna', () => D.act('Hanna', 'ueberspringen', ref())), { kind: 'minus', text: '−1', label: 'Übersprungen!' });
  // the Buzzer alone is no penalty yet; Einspruch = nothing, confirmed = −1
  T.clock.t += 2000; // the Buzzer belongs to the new Karte
  assert.equal(await flash(D, 'Anna', () => D.act('Ben', 'buzzer', ref())), null);
  T.clock.t += 2000; // the Vorrecht of the device that buzzed is over
  assert.equal(await flash(D, 'Anna', () => D.act('Hanna', 'einspruch-weiter', { ref: D.view('Hanna').zug.buzz.seq })), null);
  await flash(D, 'Anna', () => D.act('Ben', 'buzzer', ref()));
  T.clock.t += 2000; // the Vorrecht of the device that buzzed is over
  assert.deepEqual(await flash(D, 'Anna', () => D.act('Hanna', 'buzzer-bestaetigen', { ref: D.view('Hanna').zug.buzz.seq })), { kind: 'minus', text: '−1', label: 'Tabuwort!' });
  // nothing after the Zug, after a reload or in another Zug
  const v = structuredClone(D.view('Anna'));
  assert.equal(zugFlash(null, v), null);
  assert.equal(zugFlash({ ...v, turn: { ...v.turn, round: 9 }, zug: { ...v.zug, guessed: 0 } }, v), null);
  assert.equal(await flash(D, 'Anna', () => { T.clock.t += 61_000; T.host.tick(); }), null);
});

test('no Abzug set: a confirmed Buzzer is still visible', async () => {
  const T = await startedGame({ settings: { buzzPenalty: 0 } });
  const D = tools(T);
  D.act('Hanna', 'bereit');
  await settle();
  D.act('Ben', 'buzzer', { ref: D.view('Ben').card.id });
  await settle();
  T.clock.t += 2000; // the Vorrecht of the device that buzzed is over
  assert.deepEqual(await flash(D, 'Anna', () => D.act('Hanna', 'buzzer-bestaetigen', { ref: D.view('Hanna').zug.buzz.seq })), { kind: 'minus', text: '✕', label: 'Tabuwort! Kein Abzug' });
});

test('Jeder gegen jeden: names who guessed; the best player wins, the others lose', async () => {
  const T = await startedFfa({ names: ['Anna', 'Ben', 'Cleo'] });
  const D = tools(T);
  D.act('Hanna', 'bereit');
  await settle();
  const hit = () => D.act('Hanna', 'richtig', { ref: D.view('Hanna').card.id, guesser: 'Ben' });
  assert.equal((await flash(D, 'Ben', hit)).label, 'Punkt für dich!');
  assert.equal((await flash(D, 'Cleo', hit)).label, 'Ben hat’s erraten!');
  await finishZug(T, D);
  D.act('Hanna', 'bestaetigen');
  D.act('Hanna', 'beenden');
  await until(() => Object.values(T.guests).every((g) => g.client.view.phase === 'ende'));
  assert.deepEqual(outcomes(D, ['Hanna', 'Ben', 'Anna', 'Cleo', 'TV']), { Hanna: 'win', Ben: 'win', Anna: 'lose', Cleo: 'lose', TV: null });
});

test('Jubel and Trost: a tap reaches every other device at the same spot; winners and losers have their own pictures, the Anzeige and bad frames are ignored', async () => {
  const T = await startedGame();
  const D = tools(T);
  const pos = { e: 'herzen', x: 0.25, y: 0.75 };
  assert.equal(D.act('Hanna', 'jubel', pos), false, 'not during the game');
  D.act('Hanna', 'bereit');
  D.act('Hanna', 'richtig', { ref: D.view('Hanna').card.id });
  await finishZug(T, D);
  D.act('Hanna', 'bestaetigen');
  D.act('Hanna', 'beenden');
  await until(() => Object.values(T.guests).every((g) => g.client.view.phase === 'ende'));
  const got = [];
  for (const [n, g] of Object.entries(T.guests)) g.net.on('message', (m) => m.t === 'jubel' && got.push([n, m.by, m.unit, m.e, m.x, m.y]));
  const from = (n, m) => T.host.intentFrom(T.guests[n].net.id, 'jubel', m);
  assert.equal(from('Ben', pos), false, 'a loser has no Jubel');
  assert.equal(from('Anna', { ...pos, e: 'traenen' }), false, 'a winner has no Trost');
  assert.equal(from('TV', pos), false, 'Anzeige');
  for (const bad of [{ ...pos, e: 'x' }, { ...pos, x: 1.2 }, { ...pos, y: '0.5' }, {}]) assert.equal(from('Anna', bad), false);
  assert.equal(from('Anna', pos), true);
  assert.equal(from('Anna', pos), false, 'too fast');
  await settle();
  const id = T.guests.Anna.net.id;
  assert.deepEqual(got.map((x) => x[0]).sort(), ['Anna', 'Ben', 'Cleo', 'TV']);
  assert.deepEqual(got[0].slice(1), [id, 0, 'herzen', 0.25, 0.75]);
  T.clock.t += 100;
  assert.equal(from('Anna', pos), true);
  await settle();
  got.length = 0;
  assert.equal(from('Ben', { ...pos, e: 'traenen' }), true);
  await settle();
  assert.deepEqual(got.find((x) => x[0] === 'Anna').slice(1), [T.guests.Ben.net.id, 1, 'traenen', 0.25, 0.75]);
});
