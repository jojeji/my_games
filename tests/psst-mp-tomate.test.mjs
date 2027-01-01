// Psst! Tomaten: the opponents cover the Karte of the Erklärer for a moment (host rules, views, messages).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { startedGame, startedFfa, closeAll, sleep } from './helpers/mp-harness.mjs';
import { TOMATEN, TOMATE_GAP_MS } from '../games/psst/views.js';

after(closeAll);
const settle = () => sleep(25);
const throwBy = (T, n) => (n === 'Hanna' ? T.host.intent('tomate') : T.host.intentFrom(T.guests[n].net.id, 'tomate', {}));
const view = (T, n) => (n === 'Hanna' ? T.host.viewFor(T.host.id) : T.guests[n].client.view);
function listen(T) {
  const got = [];
  for (const [n, g] of Object.entries(T.guests)) g.net.on('message', (m) => m.t === 'tomate' && got.push([n, m]));
  return got;
}

test('only opponents throw, only while the clock runs, with a pause in between; 3 per Zug for all together, fresh ones in the next Zug', async () => {
  const T = await startedGame({ options: { tomaten: true } });
  const got = listen(T);
  assert.equal(throwBy(T, 'Ben'), false, 'before the Zug');
  T.host.intent('bereit');
  for (const n of ['Hanna', 'Anna', 'TV']) assert.equal(throwBy(T, n), false, n);
  await settle();
  assert.deepEqual(view(T, 'Ben').tomaten, { left: TOMATEN });
  for (const n of ['Hanna', 'Anna', 'TV']) assert.equal(view(T, n).tomaten, undefined, n);
  const left = T.host.viewFor(T.host.id).timer.leftMs;
  assert.equal(throwBy(T, 'Ben'), true);
  assert.equal(throwBy(T, 'Cleo'), false, 'the Karte is still covered');
  await settle();
  assert.deepEqual(got.map((x) => x[0]).sort(), ['Anna', 'Ben', 'Cleo', 'TV']);
  for (const [, m] of got) {
    assert.equal(m.name, 'Ben');
    assert.ok(!/Suchwort|Tabu/.test(JSON.stringify(m)), 'never carries the Karte');
  }
  assert.equal(view(T, 'Cleo').tomaten.left, TOMATEN - 1);
  assert.equal(T.host.viewFor(T.host.id).timer.leftMs, left, 'the clock is not touched');
  T.clock.t += TOMATE_GAP_MS;
  T.host.intent('pause');
  assert.equal(throwBy(T, 'Cleo'), false, 'paused');
  T.host.intent('fortsetzen');
  for (let i = 1; i < TOMATEN; i++) {
    assert.equal(throwBy(T, 'Cleo'), true);
    T.clock.t += TOMATE_GAP_MS;
  }
  assert.equal(throwBy(T, 'Ben'), false, 'none left');
  T.clock.t += 61_000;
  T.host.tick();
  for (const t of ['zusammenfassung', 'bestaetigen', 'weiter']) assert.equal(T.host.intent(t), true, t);
  T.host.intentFrom(T.guests.Ben.net.id, 'bereit', {});
  assert.equal(view(T, 'Hanna').role, 'waechter');
  assert.equal(view(T, 'Hanna').tomaten.left, TOMATEN);
  assert.equal(throwBy(T, 'Hanna'), true);
});

test('switched off (default of the host session, old saves): no button, no throw', async () => {
  const T = await startedGame();
  T.host.intent('bereit');
  await settle();
  assert.equal(view(T, 'Ben').tomaten, undefined);
  assert.equal(throwBy(T, 'Ben'), false);
});

test('one Wächter per Zug: the Zuschauer throws too; Jeder gegen jeden: only the Wächter', async () => {
  const T = await startedGame({ options: { oneGuard: true, tomaten: true } });
  T.host.intent('bereit');
  await settle();
  const watcher = ['Ben', 'Cleo'].find((n) => view(T, n).role === 'zuschauer');
  assert.equal(throwBy(T, watcher), true);

  const F = await startedFfa({ names: ['Anna', 'Ben'] });
  F.host.S.options.tomaten = true;
  F.host.intent('bereit');
  const role = (r) => ['Anna', 'Ben'].find((n) => F.host.viewFor(F.guests[n].net.id).role === r);
  assert.equal(throwBy(F, role('rater')), false);
  assert.equal(throwBy(F, role('waechter')), true);
});

test('a reload of the host keeps what is left and does not block the next Tomate', async () => {
  const T = await startedGame({ options: { tomaten: true } });
  T.host.intent('bereit');
  throwBy(T, 'Ben');
  await T.host.restore(JSON.parse(JSON.stringify(T.host.snapshot())));
  T.host.intent('fortsetzen');
  assert.equal(T.host.viewFor(T.guests.Ben.net.id).tomaten.left, TOMATEN - 1);
  assert.equal(throwBy(T, 'Ben'), true);
});
