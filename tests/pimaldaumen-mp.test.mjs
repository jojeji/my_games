// Pi mal Daumen Mehrspieler: Host + Gäste über den In-Memory-Raum (echtes routing.js des Workers).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNet } from '../engine/party/net.js';
import { createClient } from '../engine/party/client.js';
import { createHostSession, GAME_ID } from '../games/pimaldaumen/host.js';
import { createMemoryRoom, until, sleep } from './helpers/memory-room.mjs';

const FAST = { handshakeMs: 40, backoffMs: [10, 20, 40], pingMs: 40, hostLostMs: 250, quietMs: 400, jitter: 0 };
const ALL = [];
test.after(() => {
  while (ALL.length) {
    const x = ALL.pop();
    if (x.stop) x.stop();
    else x.close();
  }
});

function makeHost(room, { code = 'PMDAB', clock = { t: 1_000_000 }, settings = {}, storage = null, hostId = 'hosthost0001' } = {}) {
  const net = createNet({ transport: room.transport(), code, clientId: hostId, isHost: true, opts: FAST, expectTraffic: () => true });
  const host = createHostSession({ net, code, hostKey: 'key-pmd-1', hostId, now: () => clock.t, seed: 7, settings, storage });
  net.connect();
  ALL.push(net, host);
  return { net, host, clock };
}
function makeGuest(room, id, code = 'PMDAB') {
  const net = createNet({ transport: room.transport(), code, clientId: id, opts: FAST });
  const client = createClient({ net, retryMs: 30, probeEveryMs: 15 });
  net.connect();
  ALL.push(net, client);
  return { net, client };
}
const gid = (name) => 'guest' + name.toLowerCase().padEnd(7, '0');

/** Hanna (Gastgeberin) + Anna, Ben, Cleo + Anzeige. Reihenfolge der Hinweisgeber: Hanna, Anna, Ben, Cleo. */
async function started({ settings = {}, tv = true, names = ['Anna', 'Ben', 'Cleo'] } = {}) {
  const room = createMemoryRoom();
  const H = makeHost(room, { settings });
  H.host.addSelf('Hanna');
  await until(() => H.net.status === 'online', 1000, 'host online');
  const guests = {};
  for (const name of names) {
    const g = makeGuest(room, gid(name));
    await until(() => g.net.status === 'online', 1000, name + ' online');
    g.client.join({ name, game: GAME_ID });
    guests[name] = g;
  }
  if (tv) {
    const g = makeGuest(room, 'guesttv000001');
    await until(() => g.net.status === 'online', 1000, 'tv online');
    g.client.join({ kind: 'display', game: GAME_ID });
    guests.TV = g;
  }
  for (const g of Object.values(guests)) await until(() => g.client.view, 1500, 'first view');
  H.host.startGame();
  await until(() => Object.values(guests).every((g) => g.client.view && g.client.view.kind === 'game'), 1500, 'game views');
  return { room, ...H, guests };
}
const views = (room) =>
  room.log.map((f) => JSON.parse(f.text)).filter((m) => m.t === 'view' && m.view && m.view.kind === 'game').map((m) => m.view);
const ref = (H) => H.host.S.game.zug.id;

test('ein ganzer Zug Gemeinsam über den Draht: Ziel und fremde Geheimtipps sind nie zu früh irgendwo', async () => {
  const { room, host, guests } = await started();
  const G = host.S.game;
  assert.equal(G.zug.giver, 'Hanna');
  const target = G.zug.target;
  // Hinweisgeber (Gastgeberin) sieht das Ziel, alle anderen nicht
  assert.equal(host.viewFor(host.id).zug.target, target);
  for (const g of Object.values(guests)) assert.equal(g.client.view.zug.target, undefined);
  assert.equal(guests.TV.client.view.role, 'anzeige');

  host.intent('hint', { ref: ref({ host }), text: 'Sauna' });
  await until(() => guests.Anna.client.view.phase === 'geheim', 1000, 'geheim');
  assert.equal(guests.Ben.client.view.zug.hint, 'Sauna');
  guests.Anna.client.act('lock', { ref: G.zug.id, v: 10 });
  guests.Ben.client.act('tip', { ref: G.zug.id, v: 90 });
  await until(() => G.zug.tips.Ben, 1000, 'Ben tippt');
  // Geheimphase: Anna ist fest, aber niemand sieht ihren Wert
  await until(() => guests.Cleo.client.view.zug.locked.includes('Anna'), 1000, 'Haken');
  assert.equal(guests.Cleo.client.view.zug.cloud, undefined);
  assert.equal(host.viewFor(host.id).zug.cloud, undefined);
  assert.deepEqual(guests.Ben.client.view.zug.myTip, { v: 90, locked: false });
  guests.Ben.client.act('lock', { ref: G.zug.id, v: 90 });
  guests.Cleo.client.act('lock', { ref: G.zug.id, v: 50 });
  await until(() => guests.Anna.client.view.phase === 'diskussion', 1000, 'diskussion');
  const v = guests.Cleo.client.view;
  assert.equal(v.zug.cloud.length, 3);
  assert.equal(v.zug.sprecher, 'Anna'); // links von Hanna
  assert.equal(v.zug.shared, 50);
  assert.equal(v.zug.target, undefined);

  // Regler live: `pos` an alle
  const posSeen = new Promise((resolve) => guests.Ben.net.on('message', (m) => m.t === 'pos' && m.v === 77 && resolve(m)));
  guests.Anna.client.act('slide', { ref: G.zug.id, v: 77 });
  await posSeen;
  guests.Anna.client.act('commit', { ref: G.zug.id, v: 78 });
  await until(() => guests.TV.client.view.phase === 'aufloesung', 1000, 'aufloesung');
  assert.equal(G.zug.shared, 78);
  assert.equal(guests.TV.client.view.zug.target, target);
  assert.equal(guests.TV.client.view.zug.shared, 78);

  // Prüfung aller Frames, die je ein Gerät erreicht haben
  for (const vw of views(room)) {
    const z = vw.zug;
    if (!z) continue;
    if (vw.phase !== 'aufloesung' && vw.role !== 'hinweisgeber') assert.equal(z.target, undefined, `Ziel bei ${vw.role} in ${vw.phase}`);
    if (['hinweis', 'geheim'].includes(vw.phase)) assert.equal(z.cloud, undefined, `Punktwolke in ${vw.phase}`);
    if (vw.phase === 'geheim' && z.myTip) assert.ok(vw.you.name !== 'Anna' || z.myTip.v === 10);
  }
});

test('Rollenprüfung: nur der Hinweisgeber gibt den Hinweis, nur Rater tippen, nur der Sprecher bewegt den Regler, nur der Gastgeber überspringt', async () => {
  const { host, guests } = await started({ tv: false });
  const G = host.S.game;
  const id = (n) => gid(n);
  const r = G.zug.id;
  assert.equal(host.intentFrom(id('Anna'), 'hint', { ref: r, text: 'x' }), false);
  assert.equal(host.intentFrom(id('Anna'), 'skip', { ref: r }), false);
  assert.equal(host.intentFrom(id('Anna'), 'end', {}), false);
  assert.equal(host.intent('lock', { ref: r, v: 5 }), false); // Hanna ist Hinweisgeberin
  assert.equal(host.intent('hint', { ref: r + 1 }), false); // veraltete ref
  assert.equal(host.intent('hint', { ref: r, text: 'ok' }), true);
  assert.equal(host.intent('hint', { ref: r, text: 'nochmal' }), false); // zweiter Tap: falsche Phase
  for (const n of ['Anna', 'Ben', 'Cleo']) assert.equal(host.intentFrom(id(n), 'lock', { ref: r, v: 40 }), true);
  assert.equal(G.phase, 'diskussion');
  assert.equal(host.intentFrom(id('Ben'), 'slide', { ref: r, v: 10 }), false);
  assert.equal(host.intentFrom(id('Ben'), 'commit', { ref: r }), false);
  assert.equal(host.intent('commit', { ref: r }), false); // Sprecherin Anna ist da
  assert.equal(host.intentFrom(id('Anna'), 'commit', { ref: r }), true);
  assert.equal(host.intentFrom(id('Ben'), 'next', { ref: r }), false); // nur Hinweisgeber oder Gastgeber
  assert.equal(host.intent('next', { ref: r }), true);
  assert.equal(G.zug.giver, 'Anna');
  // die Anzeige darf nichts
  await sleep(5);
  void guests;
});

test('Jeder gegen jeden über den Draht: nachjustierte Tipps der anderen erst bei der Auflösung', async () => {
  const { room, host, guests } = await started({ settings: { form: 'ffa' } });
  const G = host.S.game;
  const r = G.zug.id;
  host.intent('hint', { ref: r, text: '' });
  for (const n of ['Anna', 'Ben', 'Cleo']) guests[n].client.act('lock', { ref: r, v: 30 });
  await until(() => guests.Anna.client.view.phase === 'nachjustieren', 1000, 'nachjustieren');
  guests.Anna.client.act('adjust', { ref: r, v: 70 });
  await until(() => guests.Ben.client.view.zug.adjustDone.includes('Anna'), 1000, 'Haken Anna');
  assert.equal(JSON.stringify(guests.Ben.client.view).includes('"finals"'), false);
  guests.Ben.client.act('adjust', { ref: r, v: null });
  guests.Cleo.client.act('adjust', { ref: r });
  await until(() => guests.TV.client.view.phase === 'aufloesung', 1000, 'aufloesung');
  assert.equal(guests.TV.client.view.zug.result.finals.Anna, 70);
  for (const vw of views(room)) {
    if (vw.phase === 'nachjustieren') {
      const s = JSON.stringify(vw.zug);
      assert.ok(!s.includes('"result"') && !s.includes('"finals"'));
      if (vw.you.name !== 'Anna') assert.ok(!s.includes(':70'), 'Annas neuer Tipp ist zu früh sichtbar');
    }
  }
});

test('Gast eines anderen Spiels (Psst!) wird abgewiesen; info nennt das Spiel', async () => {
  const room = createMemoryRoom();
  const H = makeHost(room);
  H.host.addSelf('Hanna');
  await until(() => H.net.status === 'online', 1000, 'host online');
  const a = makeGuest(room, 'guestpsst0001');
  const b = makeGuest(room, 'guestnogame01');
  await until(() => a.net.status === 'online' && b.net.status === 'online', 1000, 'online');
  const info = await a.client.probe();
  assert.equal(info.game, GAME_ID);
  a.client.join({ name: 'Peter', game: 'psst' });
  b.client.join({ name: 'Alt' }); // ohne Spielkennung (alter Psst!-Client)
  await until(() => a.client.st.stage === 'rejected' && b.client.st.stage === 'rejected', 1500, 'rejected');
  assert.equal(a.client.st.reason, 'wrong-game');
  assert.equal(Object.keys(H.host.S.players).length, 1);
});

test('Nachzügler im laufenden Spiel rät sofort mit; Rückkehrer bekommt seinen Platz per Name', async () => {
  const { room, host, guests } = await started({ tv: false });
  const late = makeGuest(room, 'guestlate0001');
  await until(() => late.net.status === 'online', 1000, 'late online');
  const info = await late.client.probe();
  assert.equal(info.running, true);
  late.client.join({ name: 'Dora', game: GAME_ID });
  await until(() => late.client.view && late.client.view.kind === 'game', 1000, 'late view');
  assert.equal(late.client.view.role, 'rater');
  assert.ok(host.S.game.raters().includes('Dora'));
  // Ben lädt neu (neue Client-ID) und tritt mit seinem Namen wieder bei
  guests.Ben.net.close();
  const ben2 = makeGuest(room, 'guestbennew01');
  await until(() => ben2.net.status === 'online', 1000, 'ben2 online');
  ben2.client.join({ name: 'ben', game: GAME_ID });
  await until(() => ben2.client.view && ben2.client.view.kind === 'game', 1000, 'ben2 view');
  assert.equal(ben2.client.view.you.name, 'Ben');
  assert.equal(host.S.game.state.players.length, 5);
});

test('Gastgeber lädt mitten im Zug neu: Zustand kommt zurück, die Gäste spielen weiter', async () => {
  let saved = null;
  const storage = { save: (s) => (saved = JSON.parse(JSON.stringify(s))), clear: () => (saved = null) };
  const room = createMemoryRoom();
  const H = makeHost(room, { storage });
  H.host.addSelf('Hanna');
  await until(() => H.net.status === 'online', 1000, 'host online');
  const guests = {};
  for (const name of ['Anna', 'Ben', 'Cleo']) {
    const g = makeGuest(room, gid(name));
    await until(() => g.net.status === 'online', 1000, 'online');
    g.client.join({ name, game: GAME_ID });
    guests[name] = g;
  }
  for (const g of Object.values(guests)) await until(() => g.client.view, 1500, 'view');
  H.host.startGame();
  const r = H.host.S.game.zug.id;
  H.host.intent('hint', { ref: r, text: 'Eis' });
  guests.Anna.client.act('lock', { ref: r, v: 12 });
  await until(() => saved && saved.state && saved.state.zug.tips.Anna, 1000, 'saved');
  const target = H.host.S.game.zug.target;
  // Reload: alter Host weg, neuer Host mit demselben Schlüssel und derselben ID
  H.host.stop();
  H.net.close();
  const net2 = createNet({ transport: room.transport(), code: 'PMDAB', clientId: 'hosthost0001', isHost: true, opts: FAST, expectTraffic: () => true });
  const host2 = createHostSession({ net: net2, code: 'PMDAB', hostKey: 'key-pmd-1', hostId: 'hosthost0001', now: () => H.clock.t, storage });
  ALL.push(net2, host2);
  host2.restore(saved);
  net2.connect();
  await until(() => net2.status === 'online', 1000, 'host2 online');
  await until(() => Object.values(host2.S.players).filter((p) => p.connected).length === 4, 2000, 'alle zurück');
  assert.equal(host2.S.game.zug.target, target);
  assert.equal(host2.S.game.phase, 'geheim');
  guests.Ben.client.act('lock', { ref: r, v: 40 });
  guests.Cleo.client.act('lock', { ref: r, v: 60 });
  await until(() => guests.Anna.client.view.phase === 'diskussion', 1500, 'weiter');
  assert.equal(guests.Anna.client.view.zug.cloud.find((c) => c.name === 'Anna').v, 12);
});

test('Ansicht am Spielende bleibt klein (18 Spieler, 3 Runden)', async () => {
  const { createGame } = await import('../games/pimaldaumen/logic.js');
  const { buildView } = await import('../games/pimaldaumen/views.js');
  const names = Array.from({ length: 18 }, (_, i) => 'Spielerin' + String(i).padStart(2, '0'));
  const S = { code: 'ABCDE', hostId: 'h', phase: 'game', closed: false, players: {}, order: [], nameToId: {} };
  names.forEach((n, i) => {
    S.players['id' + i] = { id: 'id' + i, name: n, kind: 'player', connected: true, isHost: i === 0 };
    S.order.push('id' + i);
    S.nameToId[n] = 'id' + i;
  });
  S.hostId = 'id0';
  S.game = createGame({ players: names, settings: { rounds: 3, surface: 'mix' }, seed: 3, now: () => 0 });
  let biggest = 0;
  while (!S.game.over) {
    S.game.hintDone('ein ziemlich langer Hinweis mit vierzig Z');
    for (const n of S.game.raters()) S.game.lock(n, S.game.zug.dims === 2 ? [33, 66] : 50);
    biggest = Math.max(biggest, JSON.stringify(buildView(S, 'id1')).length);
    S.game.commit();
    biggest = Math.max(biggest, JSON.stringify(buildView(S, 'id1')).length);
    S.game.next();
  }
  const end = JSON.stringify(buildView(S, 'id1')).length;
  assert.ok(Math.max(biggest, end) < 14000, `größte Ansicht ${Math.max(biggest, end)} Bytes (Worker-Grenze 16 KB)`);
});
