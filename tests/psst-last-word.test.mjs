// The Karte that is on screen when the time runs out shows up in the summary and can still be scored.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createDeck, createGame, restoreGame, mulberry32 } from '../games/psst/logic.js';
import { startedGame, closeAll, sleep, WORDS } from './helpers/mp-harness.mjs';

after(closeAll);

function timedOut({ settings = {}, teams, hits = 1 } = {}) {
  const clock = { t: 0 };
  const deck = createDeck(WORDS, { rng: mulberry32(3) });
  const opts = { deck, now: () => clock.t };
  const game = createGame({ ...opts, settings: { turnSecs: 60, ...settings }, teams: teams || [{ name: 'A', color: '#111111', players: [] }, { name: 'B', color: '#222222', players: [] }] });
  game.bereit();
  for (let i = 0; i < hits; i++) game.richtig(settings.form === 'ffa' ? game.zug.raters[0] : undefined);
  const last = game.zug.current;
  clock.t += 60_000;
  game.tick();
  game.zusammenfassung();
  return { game, last, opts };
}

test('the open card is listed last, scores nothing and uses no free skip', () => {
  const { game, last } = timedOut({ settings: { skipMode: 'game', skipFree: 1, skipPenalty: 1 } });
  assert.equal(game.zug.cards.length, 2);
  assert.equal(game.zug.cards[1].card.id, last.id);
  assert.equal(game.zug.cards[1].result, 'offen');
  const sc = game.summaryScore();
  assert.deepEqual([sc.points, sc.guessed, sc.skipped, sc.buzzed, sc.quotaLeft], [1, 1, 0, 0, 1]);
  game.bestaetigen();
  assert.deepEqual(game.scores, [1, 0]);
});

test('guessed in the last second: richtig counts, a second thought takes it back, survives a reload', () => {
  const { game, opts } = timedOut();
  game.korrigiere(1, 'richtig');
  assert.equal(game.summaryScore().points, 2);
  game.korrigiere(1, 'offen');
  assert.equal(game.summaryScore().points, 1);
  assert.throws(() => game.korrigiere(0, 'offen'), /Unbekanntes Ergebnis/, 'only the last card can be open');
  const g2 = restoreGame(game.toJSON(), opts);
  g2.korrigiere(1, 'richtig');
  g2.bestaetigen();
  assert.deepEqual(g2.scores, [2, 0]);
});

test('Jeder gegen jeden: an open card needs no guesser, a scored one does', () => {
  const teams = ['A', 'B', 'C', 'D'].map((n) => ({ name: n, color: '#111111', players: [n] }));
  const { game } = timedOut({ settings: { form: 'ffa' }, teams });
  assert.equal(game.summaryScore().missing, 0);
  game.korrigiere(1, 'richtig');
  assert.equal(game.summaryScore().missing, 1);
  game.korrigiere(1, 'richtig', game.zug.raters[1]);
  game.bestaetigen();
  assert.equal(game.scores[game.zug.team], 2);
});

test('several devices: the word stays secret until the summary, only the Erklärer (or Gastgeber) scores it', async () => {
  const T = await startedGame();
  T.host.intent('bereit');
  await sleep(25);
  const word = T.host.viewFor(T.host.id).card.w;
  T.clock.t += 61_000;
  T.host.tick();
  await sleep(25);
  const anna = T.guests.Anna;
  assert.equal(anna.client.view.phase, 'vorbei');
  assert.equal(JSON.stringify(anna.client.view).includes(word), false);
  T.host.intent('zusammenfassung');
  await sleep(25);
  assert.deepEqual(anna.client.view.words.map((w) => [w.w, w.result, w.open]), [[word, 'offen', true]]);
  assert.equal(T.host.intentFrom(anna.net.id, 'korrektur', { index: 0, result: 'richtig' }), false);
  assert.equal(T.host.intent('korrektur', { index: 0, result: 'richtig' }), true);
  assert.equal(T.host.intent('korrektur', { index: 0, result: 'offen' }), true);
  assert.equal(T.host.intent('korrektur', { index: 0, result: 'richtig' }), true);
  T.host.intent('bestaetigen');
  assert.deepEqual(T.host.S.game.scores, [1, 0]);
});
