// Psst!: the Gastgeber's phone is gone (app minimised, screen locked) -> another device goes on with the running game.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, makeHost, makeGuest, closeAll, until, sleep, FAST, WORDS, createMemoryRoom } from './helpers/mp-harness.mjs';
import { createTakeover } from '../engine/party/takeover.js';
import { createHostSession, adoptSnapshot } from '../games/psst/host.js';
import { createNet } from '../engine/party/net.js';
import { createDeck, mulberry32 } from '../games/psst/logic.js';
import { MAX_VAULT_BYTES } from '../workers/psst-room/src/routing.js';

const open = [];
after(() => {
  open.forEach((f) => f());
  closeAll();
});
const NEW_KEY = 'hostkey-of-the-new-host';
const watch = (g, onGrant, active = () => true) => {
  const w = createTakeover({ net: g.net, active, makeKey: () => NEW_KEY, onGrant, opts: { graceMs: 40, spreadMs: 0, retryMs: 60, checkMs: 10 } });
  open.push(w.stop);
  return w;
};
/** What mp-ui.js does with a grant. */
async function goOn(T, name, snap, hostKey, clock) {
  const id = T.guests[name].net.id;
  T.guests[name].client.stop();
  T.guests[name].net.close();
  const net = createNet({ transport: T.room.transport(), code: 'ABCDE', clientId: id, isHost: true, opts: FAST });
  const rng = mulberry32(3);
  const host = createHostSession({ net, code: 'ABCDE', hostKey, hostId: id, now: () => clock.t, rng, deckFactory: async () => createDeck(WORDS, { rng }) });
  open.push(() => { host.stop(); net.close(); });
  net.connect();
  await host.restore(adoptSnapshot(snap, id));
  return { net, host };
}

test('the host drops out of a running Zug: one device goes on, nobody loses points or the clock, the old host comes back as a player', async () => {
  const T = await startedGame();
  const taken = [];
  T.host.intent('bereit');
  T.clock.t += 20_000;
  const card = T.host.viewFor(T.host.id).card;
  T.host.intent('richtig', { ref: card.id });
  await sleep(30);
  assert.equal(T.room.vault.game.zug.timeLeftMs, 40_000);
  assert.ok(!JSON.stringify(T.room.vault).includes(T.host.snapshot().hostKey), 'the secret of the host stays on his phone');
  assert.ok(!T.room.log.some((l) => /"t":"vault/.test(l.text)), 'the deposit reaches no device while the host is there');

  const grants = [];
  for (const n of ['Anna', 'Ben', 'Cleo']) watch(T.guests[n], (snap, key) => grants.push([n, snap, key]));
  await sleep(150);
  assert.equal(grants.length, 0, 'nobody claims while the host is there');

  T.net.close();
  T.host.stop();
  await until(() => grants.length, 2000, 'takeover');
  await sleep(100);
  assert.equal(grants.length, 1, 'exactly one device goes on');
  const [name, snap, key] = grants[0];
  // the new phone's clock is a minute behind: its views must still count as newer
  const N = await goOn(T, name, snap, key, { t: T.clock.t - 60_000 });
  assert.ok(N.host.epoch > T.host.epoch);
  const others = ['Anna', 'Ben', 'Cleo', 'TV'].filter((n) => n !== name);
  await until(() => others.every((n) => T.guests[n].client.view.hostName === name), 2000, 'views of the new host');
  const v = T.guests[others[0]].client.view;
  assert.equal(v.phase, 'pausiert');
  assert.equal(v.zug.guessed, 1);
  assert.equal(v.timer.leftMs, 40_000);
  assert.deepEqual(v.offline, ['Hanna']);
  // cards the old host already showed do not come again
  assert.ok(N.host.S.game.deck.played.has(card.id));

  // the old host wakes up with his old key: refused, and back on his seat as a guest
  const old = makeHost(T.room, { hostId: T.host.id });
  old.net.on('error', (e) => taken.push(e.code));
  await until(() => taken.includes('host-taken'), 1500, 'refused');
  old.host.stop();
  old.net.close();
  const back = makeGuest(T.room, T.host.id);
  await until(() => back.net.status === 'online');
  back.client.join({ name: 'Hanna' });
  await until(() => back.client.view, 1500, 'old host is back');
  assert.equal(back.client.view.you.isHost, false);
  assert.equal(back.client.view.role, 'erklaerer');
  back.client.act('fortsetzen');
  await until(() => back.client.view.phase === 'laeuft' && back.client.view.card, 1500, 'the Zug goes on');
});

test('a frozen host with an open socket is replaced too; hidden devices and the lobby never take over', async () => {
  const T = await startedGame();
  T.room.blackhole(T.host.id);
  let got = null;
  const hidden = watch(T.guests.Anna, () => assert.fail('hidden'), () => false);
  assert.equal(hidden.possible(), false);
  watch(T.guests.Ben, (snap) => (got = snap));
  await until(() => !T.guests.Ben.net.hostAlive, 1500, 'silence noticed');
  await sleep(150);
  assert.equal(got, null, 'the room waits its 8 s'); // the limit itself: psst-mp-worker.test.mjs
  assert.equal(adoptSnapshot(T.room.vault, T.guests.TV.net.id), null, 'an Anzeige is no Gastgeber');
  assert.equal(adoptSnapshot(T.room.vault, 'stranger0001'), null);
});

test('silent host: the claim succeeds once the room has not heard him long enough', async () => {
  const room = createMemoryRoom({ silentMs: 200 });
  const H = makeHost(room);
  H.host.addSelf('Hanna', 0);
  const gs = {};
  for (const [n, team] of [['Anna', 0], ['Ben', 1], ['Cleo', 1]]) {
    gs[n] = makeGuest(room, 'guest' + n.toLowerCase() + '000');
    await until(() => gs[n].net.status === 'online');
    gs[n].client.join({ name: n, team });
  }
  await until(() => Object.values(gs).every((g) => g.client.view));
  assert.equal(room.vault, null, 'nothing is deposited in the lobby');
  await H.host.startGame();
  await until(() => room.vault, 1000, 'deposit');
  let got = null;
  watch(gs.Ben, (snap) => (got = snap));
  room.blackhole(H.host.id);
  await until(() => got, 3000, 'takeover');
  assert.equal(adoptSnapshot(got, gs.Ben.net.id).players.find((p) => p.isHost).name, 'Ben');
});

test('the deposit is cleared when the game goes back to the lobby or the room is closed, and stays small', async () => {
  const T = await startedGame({ settings: { mode: 'frei' } });
  await until(() => T.room.vault);
  T.host.backToLobby();
  await until(() => !T.room.vault, 1000, 'cleared in the lobby');
  await T.host.startGame();
  await until(() => T.room.vault);
  // a long evening: 200 Züge with 12 cards each
  for (let i = 0; i < 200; i++) {
    T.host.intent('bereit');
    for (let k = 0; k < 12; k++) T.host.S.game.richtig();
    T.clock.t += 61_000;
    T.host.tick();
    T.host.S.game.zusammenfassung();
    T.host.S.game.bestaetigen();
    if (T.host.S.game.over) break;
    T.host.S.game.weiter();
  }
  assert.equal(T.host.S.game.log.length, 200);
  assert.ok(JSON.stringify(T.room.vault).length < MAX_VAULT_BYTES / 2);
  T.host.endRoom();
  await until(() => !T.room.vault, 1000, 'cleared when closed');
});

test('thaw: the phone of the Gastgeber was frozen, the Zug goes on from there', async () => {
  const T = await startedGame();
  T.host.intent('bereit');
  T.clock.t += 10_000;
  const at = T.clock.t;
  T.clock.t += 300_000;
  T.host.thaw(at);
  T.host.tick();
  const v = T.host.viewFor(T.host.id);
  assert.equal(v.phase, 'pausiert');
  assert.equal(v.timer.leftMs, 50_000);
});
