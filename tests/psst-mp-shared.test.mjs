// Geteilte Handys: fewer devices than persons. A device stands for its team, one device per team is enough.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { makeHost, makeGuest, closeAll, createMemoryRoom, until, sleep, WORDS } from './helpers/mp-harness.mjs';

after(closeAll);
const settle = () => sleep(25);

/** Host "Hanna" (Rot) + guests [name, team]; started unless `start` is false. */
async function room(guests, { settings = {}, options, start = true } = {}) {
  const R = createMemoryRoom();
  const H = makeHost(R, { settings: { shared: true, ...settings }, options });
  H.host.addSelf('Hanna', 0);
  await until(() => H.net.status === 'online');
  const G = {};
  for (const [name, team, kind] of guests) {
    const g = makeGuest(R, 'guest' + name.toLowerCase().padEnd(6, '0'));
    await until(() => g.net.status === 'online');
    g.client.join(kind ? { kind } : { name, team });
    await until(() => g.client.view);
    G[name] = g;
  }
  if (start) {
    await H.host.startGame();
    await until(() => Object.values(G).every((g) => g.client.view.kind === 'game'));
  }
  const view = (n) => (n === 'Hanna' ? H.host.viewFor(H.host.id) : G[n].client.view);
  const act = (n, t, extra = {}) => (n === 'Hanna' ? H.host.intent(t, extra) : H.host.intentFrom(G[n].net.id, t, extra));
  const roles = () => Object.fromEntries(['Hanna', ...Object.keys(G)].map((n) => [n, view(n).role]));
  return { R, ...H, G, view, act, roles };
}

async function playZug(T, e) {
  assert.equal(T.act(e, 'bereit'), true);
  await settle();
  assert.equal(T.act(e, 'richtig', { ref: T.view(e).card.id }), true);
  T.clock.t += 61_000;
  T.host.tick();
  T.act(e, 'zusammenfassung');
  T.act(e, 'bestaetigen');
  await settle();
}

test('two devices, one per team: start is allowed, roles swap every Zug, points go to the team', async () => {
  const T = await room([['Ben', 1]]);
  assert.deepEqual(T.roles(), { Hanna: 'erklaerer', Ben: 'waechter' });
  assert.equal(T.view('Ben').shared, true);
  assert.equal(T.view('Hanna').warn, null, 'one device per team is not short-handed');
  await playZug(T, 'Hanna');
  assert.deepEqual(T.host.S.game.scores, [1, 0]);
  assert.deepEqual(T.view('Hanna').weiterNames, ['Rot', 'Blau'], 'teams are named, not devices');
  T.act('Ben', 'weiter');
  await settle();
  assert.deepEqual(T.roles(), { Hanna: 'waechter', Ben: 'erklaerer' });
});

test('three devices: the second device of the explaining team is Rater and never gets the Karte (views and wire)', async () => {
  const T = await room([['Anna', 0], ['Ben', 1], ['TV', null, 'display']]);
  assert.deepEqual(T.roles(), { Hanna: 'erklaerer', Anna: 'rater', Ben: 'waechter', TV: 'anzeige' });
  T.act('Hanna', 'bereit');
  await settle();
  const w = T.view('Hanna').card.w;
  assert.equal(T.view('Ben').card.w, w);
  assert.equal(T.view('Anna').card, undefined);
  const secret = T.R.log.filter((f) => [T.G.Anna.net.id, T.G.TV.net.id].includes(f.to) && WORDS.some((c) => f.text.includes(c.w)));
  assert.equal(secret.length, 0);
  // the Buzzer is announced by team
  assert.equal(T.act('Ben', 'buzzer', { ref: T.view('Ben').card.id }), true);
  assert.equal(T.view('Hanna').zug.buzz.by, 'Blau');
});

test('four devices in two teams: the Erklärer device rotates inside the team', async () => {
  const T = await room([['Anna', 0], ['Ben', 1], ['Cleo', 1]]);
  const order = [];
  for (let i = 0; i < 4; i++) {
    const e = Object.entries(T.roles()).find(([, r]) => r === 'erklaerer')[0];
    order.push(e);
    await playZug(T, e);
    T.act('Hanna', 'weiter');
    await settle();
  }
  assert.deepEqual(order, ['Hanna', 'Ben', 'Anna', 'Cleo']);
});

test('hier-erklaeren: another device of the team takes the Zug before it starts, and only then', async () => {
  const T = await room([['Anna', 0], ['Ben', 1]]);
  assert.equal(T.act('Ben', 'hier-erklaeren', { ref: 'Hanna' }), false, 'not from the other team');
  assert.equal(T.act('Anna', 'hier-erklaeren', { ref: 'Ben' }), false, 'stale ref');
  assert.equal(T.act('Anna', 'hier-erklaeren', { ref: 'Hanna' }), true);
  await settle();
  assert.deepEqual(T.roles(), { Hanna: 'rater', Anna: 'erklaerer', Ben: 'waechter' });
  T.act('Anna', 'bereit');
  await settle();
  assert.equal(T.act('Hanna', 'hier-erklaeren', { ref: 'Anna' }), false, 'the Zug is running');
  assert.equal(T.view('Hanna').card, undefined);
});

test('hier-erklaeren does not exist when everybody has an own device', async () => {
  const T = await room([['Anna', 0], ['Ben', 1], ['Cleo', 1]], { settings: { shared: false } });
  assert.equal(T.view('Anna').shared, false);
  assert.equal(T.act('Anna', 'hier-erklaeren', { ref: 'Hanna' }), false);
});

test('lobby: the switch lifts the two-player rule, is suggested when it helps, and Jeder gegen jeden ignores it', async () => {
  const T = await room([], { settings: { shared: false }, start: false });
  assert.equal(T.host.check().suggestShared, false, 'one device alone cannot play');
  const g = makeGuest(T.R, 'guestben0000');
  await until(() => g.net.status === 'online');
  g.client.join({ name: 'Ben', team: 1 });
  await until(() => g.client.view);
  assert.equal(T.host.check().ok, false);
  assert.equal(T.host.check().suggestShared, true);
  T.host.lobby.setSettings({ shared: true });
  assert.equal(T.host.check().ok, true);
  T.host.lobby.setTeam(g.net.id, 0);
  assert.deepEqual(T.host.check().errors, ['Blau braucht noch ein Handy.']);
  T.host.lobby.setSettings({ form: 'ffa' });
  assert.match(T.host.check().errors[0], /mindestens 3 Spieler/);
  await until(() => g.client.view.settings.shared === false);
});

test('lobby: the name of a shared device is optional, names stay unique', async () => {
  const T = await room([['', 1]], { start: false });
  const g = makeGuest(T.R, 'guestzwei000');
  await until(() => g.net.status === 'online');
  assert.equal((await g.client.probe()).shared, true);
  g.client.join({ name: '', team: 0 });
  await until(() => g.client.view);
  assert.equal(T.view('').you.name, 'Nr. 2');
  assert.equal(g.client.view.you.name, 'Nr. 3');
});

test('the only device of a team goes offline: the Gastgeber is warned and can skip its Zug', async () => {
  const T = await room([['Ben', 1]]);
  T.G.Ben.net.close();
  await until(() => T.view('Hanna').offline.length === 1);
  assert.deepEqual(T.view('Hanna').warn, { kind: 'team', n: 0, names: ['Blau'], blocked: false });
  await playZug(T, 'Hanna');
  T.act('Hanna', 'weiter');
  assert.equal(T.view('Hanna').warn.blocked, true);
  assert.equal(T.act('Hanna', 'zug-aussetzen'), true);
  assert.equal(T.view('Hanna').phase, 'tabelle');
});
