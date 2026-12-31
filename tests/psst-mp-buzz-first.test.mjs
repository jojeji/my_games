// Vorrecht: for 2 s after a Buzzer only the device that buzzed decides, and a Buzzer beats an Überspringen of the same moment.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, closeAll, sleep } from './helpers/mp-harness.mjs';

after(closeAll);
const settle = () => sleep(25);

async function running(opts) {
  const T = await startedGame(opts);
  const view = (n) => (n === 'Hanna' ? T.host.viewFor(T.host.id) : T.guests[n].client.view);
  const act = async (n, t, extra = {}) => {
    if (n === 'Hanna') T.host.intent(t, extra);
    else T.guests[n].client.act(t, extra);
    await settle();
  };
  await act('Hanna', 'bereit'); // Hanna explains, Anna guesses, Ben and Cleo are Wächter
  return { T, view, act, card: () => view('Hanna').card.id };
}

test('for 2 s only the device that buzzed answers the dialog', async () => {
  const { T, view, act, card } = await running();
  const ref = card();
  await act('Ben', 'buzzer', { ref });
  const seq = view('Hanna').zug.buzz.seq;
  assert.deepEqual(['Hanna', 'Anna', 'Ben', 'Cleo'].map((n) => view(n).zug.buzz.mine), [false, false, true, false]);
  await act('Hanna', 'ueberspringen', { ref });
  await act('Hanna', 'einspruch-neu', { ref: seq });
  T.clock.t += 1999;
  await act('Cleo', 'buzzer-bestaetigen', { ref: seq });
  assert.equal(view('Hanna').phase, 'pausiert');
  assert.equal(card(), ref);
  assert.equal(view('Hanna').zug.skipped, 0);
  await act('Ben', 'einspruch-weiter', { ref: seq });
  assert.equal(view('Hanna').phase, 'laeuft');

  await act('Ben', 'buzzer', { ref });
  T.clock.t += 2000;
  await act('Hanna', 'einspruch-weiter', { ref: seq + 1 });
  assert.equal(view('Hanna').phase, 'laeuft', 'afterwards everybody may answer');
});

test('a Buzzer that arrives just after the Überspringen takes the skip back', async () => {
  const { T, view, act, card } = await running({ settings: { skipFree: 0, skipPenalty: 1 } });
  const ref = card();
  T.host.intent('ueberspringen', { ref }); // Ben still sees the old Karte
  T.clock.t += 150;
  await act('Ben', 'buzzer', { ref });
  assert.equal(view('Hanna').phase, 'pausiert');
  assert.equal(card(), ref, 'the skipped Karte is back');
  assert.equal(view('Ben').card.id, ref);
  assert.equal(view('Hanna').zug.points, 0);
  await act('Ben', 'buzzer-bestaetigen', { ref: view('Ben').zug.buzz.seq });
  assert.deepEqual([view('Hanna').zug.skipped, view('Hanna').zug.buzzed, view('Hanna').zug.points], [0, 1, -1]);
});

test('a Buzzer on a Karte that just came up means the skipped one; later it means the new one', async () => {
  const { T, view, act, card } = await running();
  const first = card();
  await act('Hanna', 'ueberspringen', { ref: first });
  T.clock.t += 400;
  await act('Ben', 'buzzer', { ref: view('Ben').card.id });
  assert.equal(card(), first);
  await act('Ben', 'einspruch-weiter', { ref: view('Ben').zug.buzz.seq });
  await act('Hanna', 'ueberspringen', { ref: first });
  const second = card();
  T.clock.t += 900;
  await act('Ben', 'buzzer', { ref: second });
  assert.equal(card(), second);
  assert.equal(view('Hanna').zug.skipped, 1);
});

test('a stale Buzzer stays ignored: too late, or a Karte was guessed in between', async () => {
  const { T, view, act, card } = await running();
  const a = card();
  await act('Hanna', 'ueberspringen', { ref: a });
  T.clock.t += 2000;
  await act('Ben', 'buzzer', { ref: a });
  assert.equal(view('Hanna').phase, 'laeuft');
  const b = card();
  await act('Hanna', 'ueberspringen', { ref: b });
  await act('Hanna', 'richtig', { ref: card() });
  await act('Ben', 'buzzer', { ref: b });
  assert.equal(view('Hanna').phase, 'laeuft');
  assert.deepEqual([view('Hanna').zug.skipped, view('Hanna').zug.guessed], [2, 1]);
});

test('without Buzzer-Pause the skipped Karte counts as buzzed and the new one stays', async () => {
  const { view, act, card } = await running({ settings: { buzzPause: false } });
  const ref = card();
  await act('Hanna', 'ueberspringen', { ref });
  const next = card();
  await act('Ben', 'buzzer', { ref });
  assert.equal(card(), next);
  assert.deepEqual([view('Hanna').zug.skipped, view('Hanna').zug.buzzed, view('Hanna').phase], [0, 1, 'laeuft']);
});
