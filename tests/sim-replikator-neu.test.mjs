// Pacing of Replikator (docs/replikator.md): walls of about a day or two, the plan matters, a night does not carry the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runSim } from '../tools/sim-replikator.mjs';

const days = (r) => r.breaks.map((b) => b.t / 86400);
const base = runSim({ days: 14, seed: 1 });

test('eight breakthroughs in 7 to 12 days, never more than 3 days apart', () => {
  const d = days(base);
  assert.equal(d.length, 8);
  assert.ok(d[0] < 0.3 && d[7] > 7 && d[7] < 12, d.join(' '));
  d.forEach((x, i) => assert.ok(x - (d[i - 1] || 0) < 3, d.join(' ')));
});
test('most visits bring something new, never more than 5 in a row without', () => {
  let gap = 0, max = 0, n = 0;
  for (const v of base.visits) { if (v.news.length) { gap = 0; n++; } else max = Math.max(max, ++gap); }
  assert.ok(max <= 5, String(max));
  assert.ok(n / base.visits.length > 0.65);
});
test('a player who never changes the plan needs at least 1.5 times as long', () => {
  const f = days(runSim({ days: 14, seed: 1, fixed: true }));
  assert.ok((f[5] ?? 14) > 1.5 * days(base)[5], f.join(' '));
});
test('without the nights the game takes at most 40 % longer', () => {
  const n = days(runSim({ days: 14, seed: 1, night: false }));
  assert.ok(n[7] / days(base)[7] < 1.4, n.join(' '));
});
