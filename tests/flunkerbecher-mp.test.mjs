// Flunkerbecher Mehrspieler: Host + Gäste über den In-Memory-Raum (echtes routing.js des Workers).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNet } from '../engine/party/net.js';
import { createClient } from '../engine/party/client.js';
import { createHostSession, GAME_ID } from '../games/flunkerbecher/host.js';
import { createMemoryRoom, until } from './helpers/memory-room.mjs';

const FAST = { handshakeMs: 40, backoffMs: [10, 20, 40], pingMs: 40, hostLostMs: 250, quietMs: 400, jitter: 0 };
const ALL = [];
test.after(() => {
  while (ALL.length) {
    const x = ALL.pop();
    if (x.stop) x.stop();
    else x.close();
  }
});

function makeHost(room, { code = 'FBCHR', clock = { t: 1_000_000 }, settings = {}, storage = null, hostId = 'hosthost0001' } = {}) {
  const net = createNet({ transport: room.transport(), code, clientId: hostId, isHost: true, opts: FAST, expectTraffic: () => true });
  const host = createHostSession({ net, code, hostKey: 'key-fb-1', hostId, now: () => clock.t, seed: 7, settings, storage });
  net.connect();
  ALL.push(net, host);
  return { net, host, clock };
}
function makeGuest(room, id, code = 'FBCHR') {
  const net = createNet({ transport: room.transport(), code, clientId: id, opts: FAST });
  const client = createClient({ net, retryMs: 30, probeEveryMs: 15 });
  net.connect();
  ALL.push(net, client);
  return { net, client };
}
const gid = (name) => 'guest' + name.toLowerCase().padEnd(7, '0');


async function started({ settings = {}, tv = true, names = ['Anna', 'Ben', 'Cleo'], storage = null } = {}) {
  const room = createMemoryRoom();
  const H = makeHost(room, { settings, storage });
  H.host.addSelf('Hanna');
  await until(() => H.net.status === 'online', 1000, 'host online');
  const guests = {};
  for (const name of [...names, ...(tv ? ['TV'] : [])]) {
    const g = makeGuest(room, gid(name));
    await until(() => g.net.status === 'online', 1000, name + ' online');
    g.client.join(name === 'TV' ? { kind: 'display', game: GAME_ID } : { name, game: GAME_ID });
    guests[name] = g;
  }
  for (const g of Object.values(guests)) await until(() => g.client.view, 1500, 'first view');
  H.host.startGame();
  await until(() => Object.values(guests).every((g) => g.client.view.kind === 'game'), 1500, 'game views');
  return { room, ...H, guests };
}
const act = (H, name, t, m = {}) => H.host.intentFrom(name === 'Hanna' ? H.host.id : gid(name), t, { ref: H.host.S.game.state.move, round: H.host.S.game.state.round, ...m });
const rollAll = (H) => H.host.S.game.alive().forEach((p) => act(H, p.name, 'roll'));

test('eine ganze Runde über den Draht: fremde Würfel, Geflüstertes und der Fluch sind vor dem Aufdecken in keinem Frame', async () => {
  const H = await started();
  const { host, guests, room } = H;
  const G = host.S.game.state;
  guests.Anna.client.act('roll', { ref: G.move });
  await until(() => guests.Anna.client.view.hand, 1000, 'Annas Würfel');
  assert.equal(guests.Ben.client.view.hand, null);
  rollAll(H);
  assert.equal(G.phase, 'bieten');
  for (const n of ['Anna', 'Ben', 'Hanna']) assert.equal(act(H, n, 'whisper'), true);
  assert.equal(act(H, 'Anna', 'whisper'), false, 'nur einmal pro Runde');
  assert.equal(act(H, G.turn, 'bid', { n: 2, f: 5 }), true);
  await until(() => guests.TV.client.view.bid, 1000, 'Gebot auf der Anzeige');
  const curse = { ...G.curse };
  const hands = structuredClone(G.hands);
  const whispers = { ...G.whispers };
  // alles, was bis hierher auf dem Draht war
  const frames = room.log.map((f) => JSON.parse(f.text)).filter((m) => m.t === 'view' && m.view.kind === 'game');
  assert.ok(frames.length > 10);
  for (const m of frames) {
    const v = m.view;
    const me = v.you.name;
    assert.equal(m.to, v.you.display ? gid('TV') : gid(me), 'an genau ein Gerät adressiert');
    assert.equal(v.hands, undefined);
    assert.equal(v.result, undefined);
    if (v.hand) assert.deepEqual(v.hand, hands[me]);
    if (v.whisper) assert.equal(v.whisper, whispers[me]);
    if (v.curse !== null) assert.equal(me, curse.name);
    const { hand, whisper, curse: c, ...pub } = v;
    assert.ok(!/"(hands|whispers|curse|seed|rng)":(?!true|false)/.test(JSON.stringify(pub)));
  }
  assert.equal(guests.TV.client.view.hand, null);
  assert.equal(guests.Cleo.client.view.players.find((p) => p.name === 'Anna').whispered, true);
  act(H, G.turn, 'doubt');
  await until(() => guests.TV.client.view.phase === 'aufdecken', 1000, 'aufdecken');
  assert.deepEqual(Object.keys(guests.TV.client.view.hands).sort(), ['Anna', 'Ben', 'Cleo', 'Hanna']);
});

test('Rollen und veraltete Aktionen: nur wer dran ist, nur mit aktueller ref, Rausnehmen nur durch den Gastgeber', async () => {
  const H = await started({ tv: true });
  const G = H.host.S.game.state;
  assert.equal(act(H, 'Anna', 'roll', { ref: G.move - 1 }), false);
  assert.equal(act(H, 'TV', 'roll'), false);
  rollAll(H);
  const other = G.players.find((p) => p.name !== G.turn).name;
  assert.equal(act(H, other, 'bid', { n: 1, f: 2 }), false);
  assert.equal(act(H, G.turn, 'doubt'), false, 'ohne Gebot nichts anzuzweifeln');
  for (const bad of [{ n: 1, f: 1 }, { n: 0, f: 3 }, { n: 99, f: 3 }, { n: 1.5, f: 3 }, { n: '2', f: 3 }, {}]) assert.equal(act(H, G.turn, 'bid', bad), false);
  const ref = G.move;
  const first = G.turn;
  assert.equal(act(H, first, 'bid', { n: 3, f: 4 }), true);
  assert.equal(act(H, G.turn, 'doubt', { ref }), false, 'Doppeltipp mit alter ref');
  assert.equal(act(H, 'Anna', 'remove', { name: 'Ben' }), false);
  assert.equal(act(H, 'Anna', 'end'), false);
  act(H, G.turn, 'doubt');
  const bystander = ['Anna', 'Ben', 'Cleo'].find((n) => n !== G.result.loser);
  assert.equal(act(H, bystander, 'next'), false);
  assert.equal(act(H, 'Hanna', 'next'), true);
  assert.equal(act(H, 'Hanna', 'remove', { name: 'Ben' }), true);
  assert.equal(H.host.S.game.alive().length, 3);
});

test('wer beim Würfeln die Verbindung verliert, hält niemanden auf und bekommt seine Würfel beim Wiederkommen', async () => {
  const H = await started({ tv: false });
  const G = H.host.S.game.state;
  for (const n of ['Hanna', 'Anna', 'Cleo']) act(H, n, 'roll');
  assert.equal(G.phase, 'wuerfeln');
  H.guests.Ben.net.close();
  await until(() => G.phase === 'bieten', 1500, 'weiter ohne Ben');
  const ben2 = makeGuest(H.room, 'guestbennew01');
  await until(() => ben2.net.status === 'online', 1000, 'ben2 online');
  ben2.client.join({ name: 'ben', game: GAME_ID });
  await until(() => ben2.client.view && ben2.client.view.hand, 1000, 'Bens Würfel');
  assert.deepEqual(ben2.client.view.hand, G.hands.Ben);
  const late = makeGuest(H.room, 'guestlate0001');
  await until(() => late.net.status === 'online', 1000, 'late online');
  late.client.join({ name: 'Dora', game: GAME_ID });
  await until(() => late.client.view, 1000, 'late view');
  assert.equal(late.client.view.role, 'zuschauer');
  assert.equal(late.client.view.hand, null);
});

test('Gastgeber lädt mitten im Bieten neu: Würfel, Gebot, Geflüstertes und Fluch bleiben', async () => {
  let saved = null;
  const storage = { save: (s) => (saved = JSON.parse(JSON.stringify(s))), clear() {} };
  const H = await started({ storage });
  rollAll(H);
  act(H, 'Anna', 'whisper');
  act(H, H.host.S.game.state.turn, 'bid', { n: 2, f: 3 });
  const before = JSON.parse(JSON.stringify(H.host.S.game.state));
  H.host.stop();
  H.net.close();
  const net = createNet({ transport: H.room.transport(), code: 'FBCHR', clientId: 'hosthost0001', isHost: true, opts: FAST, expectTraffic: () => true });
  const host = createHostSession({ net, code: 'FBCHR', hostKey: 'key-fb-1', hostId: 'hosthost0001', now: () => H.clock.t, storage });
  ALL.push(net, host);
  host.restore(saved);
  net.connect();
  await until(() => Object.values(host.S.players).filter((p) => p.connected).length === 5, 2000, 'alle zurück');
  assert.deepEqual(JSON.parse(JSON.stringify(host.S.game.state)), before);
  assert.equal(host.intentFrom(gid(before.turn), 'doubt', { ref: before.move }) || host.intent('doubt', { ref: before.move }), true);
});

test('ein Gast eines anderen Spiels wird abgewiesen', async () => {
  const room = createMemoryRoom();
  const H = makeHost(room);
  H.host.addSelf('Hanna');
  await until(() => H.net.status === 'online', 1000, 'host online');
  const a = makeGuest(room, 'guestpsst0001');
  await until(() => a.net.status === 'online', 1000, 'online');
  a.client.join({ name: 'Peter', game: 'psst' });
  await until(() => a.client.st.stage === 'rejected', 1500, 'rejected');
  assert.equal(a.client.st.reason, 'wrong-game');
});

test('Ansicht bleibt mit 12 Spielern und 6 Würfeln weit unter der Grenze des Workers', async () => {
  const { createGame } = await import('../games/flunkerbecher/logic.js');
  const { buildView } = await import('../games/flunkerbecher/views.js');
  const names = Array.from({ length: 12 }, (_, i) => 'Spielerin Nr ' + (10 + i));
  const S = { code: 'ABCDE', hostId: 'i0', phase: 'game', players: {}, order: [], nameToId: {} };
  names.forEach((n, i) => {
    S.players['i' + i] = { id: 'i' + i, name: n, kind: 'player', connected: true, isHost: !i };
    S.order.push('i' + i);
    S.nameToId[n] = 'i' + i;
  });
  const g = (S.game = createGame({ players: names, settings: { dice: 6 }, seed: 1 }));
  names.forEach((n) => g.roll(n));
  for (let n = 1; n < 30; n++) g.bid(g.state.turn, { n, f: 2 });
  g.doubt(g.state.turn);
  assert.ok(JSON.stringify(buildView(S, 'i1')).length < 8000);
});

test('Geister über den Draht: der Tipp bleibt bis zum Aufdecken geheim, der Schreck erreicht nur ein Handy, fremde Würfel nie', async () => {
  const H = await started();
  const { host, guests, room } = H;
  const G = host.S.game.state;
  const anna = G.players.find((p) => p.name === 'Anna');
  anna.dice = 0;
  anna.place = 4;
  if (G.starter === 'Anna') G.starter = G.turn = 'Ben';
  if (G.curse.name === 'Anna') G.curse = { name: 'Ben', i: 0 };
  const from = room.log.length;
  rollAll(H);
  assert.equal(act(H, 'Ben', 'spook', { name: 'Cleo' }), false, 'wer Würfel hat, spukt nicht');
  assert.equal(act(H, 'TV', 'spook', { name: 'Cleo' }), false);
  assert.equal(act(H, 'Anna', 'tip', { truth: true }), false, 'noch kein Gebot');
  assert.equal(act(H, 'Anna', 'spook', { name: 'Ben' }), true);
  act(H, G.turn, 'bid', { n: 2, f: 5 });
  assert.equal(act(H, 'Anna', 'tip', { truth: true, round: G.round - 1 }), false, 'alte Runde');
  assert.equal(act(H, 'Anna', 'tip', { truth: true }), true);
  assert.equal(act(H, 'Anna', 'bid', { n: 3, f: 5 }), false);
  await until(() => guests.Cleo.client.view.players.find((p) => p.name === 'Anna').tipped, 1000, 'Tipp gemeldet');
  assert.equal(guests.Anna.client.view.role, 'geist');
  assert.equal(guests.Anna.client.view.ghost.tip, true);
  assert.deepEqual(guests.Ben.client.view.boo, { n: 1, by: 'Anna' });
  for (const { view: v } of room.log.slice(from).map((f) => JSON.parse(f.text)).filter((m) => m.t === 'view')) {
    assert.equal(v.hands, undefined);
    assert.equal(v.tips, undefined);
    if (v.you.name !== 'Anna') assert.equal(v.ghost, undefined);
    else assert.equal(v.hand, null);
    if (v.you.name !== 'Ben') assert.equal(v.boo, undefined);
  }
  assert.equal(act(H, G.turn, 'spot'), true);
  await until(() => guests.TV.client.view.phase === 'aufdecken', 1000, 'aufdecken');
  assert.equal(guests.TV.client.view.result.tips[0].name, 'Anna');
  assert.equal(guests.TV.client.view.result.spot, true);
});

test('Spielstand von vor den Geistern lädt weiter', async () => {
  const { restoreGame } = await import('../games/flunkerbecher/logic.js');
  const { createGame } = await import('../games/flunkerbecher/logic.js');
  const old = JSON.parse(JSON.stringify(createGame({ players: ['Anna', 'Ben'], seed: 3 }).state));
  delete old.tips;
  delete old.spooks;
  delete old.settings.spot;
  delete old.settings.ghosts;
  const g = restoreGame(old, {});
  g.roll('Anna');
  g.roll('Ben');
  g.bid(g.state.turn, { n: 1, f: 2 });
  assert.throws(() => g.spot(g.state.turn));
  g.doubt(g.state.turn);
  g.next();
  assert.equal(g.phase, 'wuerfeln');
});
