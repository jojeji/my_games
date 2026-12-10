// Pi mal Daumen: die EINZIGE Stelle, die entscheidet, wer was sieht.
// Harte Regeln (Test tests/pimaldaumen-mp.test.mjs, auch auf dem Draht):
//   - Das Ziel sieht vor der Auflösung nur der Hinweisgeber.
//   - Fremde Geheimtipps sieht vor der Punktwolke niemand (auch der Hinweisgeber nur Haken).
//   - Jeder gegen jeden: nachjustierte Tipps der anderen erst bei der Auflösung.
import { pairById, ranking, awards, teamAverage } from './logic.js';

export const VIEW_VERSION = 1;

export function roleOf(S, id) {
  const P = S.players[id];
  if (!P) return null;
  if (P.kind === 'display') return 'anzeige';
  if (S.phase !== 'game' || !S.game) return 'lobby';
  const z = S.game.zug;
  return z && z.giver === P.name ? 'hinweisgeber' : 'rater';
}
export const idOfName = (S, name) => (S.nameToId && S.nameToId[name]) || null;
const connectedName = (S, name) => {
  const P = S.players[idOfName(S, name)];
  return !!(P && P.connected);
};
const label = (id) => {
  const p = pairById(id);
  return p ? { links: p.links, rechts: p.rechts } : { links: '?', rechts: '?' };
};

function lobbyView(S, id) {
  const P = S.players[id];
  const players = S.order.map((pid) => S.players[pid]).filter((p) => p && p.kind === 'player');
  return {
    kind: 'lobby',
    v: VIEW_VERSION,
    code: S.code,
    hostName: (S.players[S.hostId] || {}).name || '',
    you: { name: P.kind === 'display' ? '' : P.name, display: P.kind === 'display', isHost: !!P.isHost },
    players: players.map((p) => ({ name: p.name, connected: p.connected, me: p.id === id, isHost: !!p.isHost })),
    displays: S.order.filter((pid) => S.players[pid] && S.players[pid].kind === 'display').length,
    settings: { ...S.settings },
  };
}

export function buildView(S, id, nowMs = Date.now()) {
  const P = S.players[id];
  if (!P) return null;
  if (S.closed) return { kind: 'closed', v: VIEW_VERSION };
  if (S.phase !== 'game' || !S.game) return lobbyView(S, id);
  const G = S.game.state;
  const role = roleOf(S, id);
  const me = P.kind === 'player' ? P.name : null;
  const ffa = G.settings.form === 'ffa';
  const colorOf = Object.fromEntries(G.players.map((p) => [p.name, p.color]));
  const view = {
    kind: 'game',
    v: VIEW_VERSION,
    code: S.code,
    role,
    you: { name: me || '', display: P.kind === 'display', isHost: !!P.isHost, color: me ? colorOf[me] : null },
    phase: G.phase,
    form: G.settings.form,
    settings: { surface: G.settings.surface, tempo: G.settings.tempo, typeHint: G.settings.typeHint },
    round: Math.min(G.round, G.rounds),
    rounds: G.rounds,
    turn: G.turn + 1,
    turns: G.roundOrder.length,
    players: G.players.map((p) => ({ name: p.name, color: p.color, connected: connectedName(S, p.name), me: p.name === me, score: ffa ? G.scores[p.name] || 0 : undefined })),
    team: ffa ? null : { points: G.team.points, zuege: G.team.zuege },
    timer: G.timer ? { endsAt: G.timer.endsAt, totalMs: G.timer.totalMs, soft: G.timer.soft } : null,
    now: nowMs,
    over: G.over,
  };
  const z = G.zug;
  if (z) {
    const reveal = G.phase === 'aufloesung';
    const cloudOpen = ['diskussion', 'nachjustieren', 'aufloesung'].includes(G.phase);
    const tipOf = (n) => (z.tips[n] && z.tips[n].v !== null ? z.tips[n].v : null);
    const Z = {
      id: z.id,
      giver: z.giver,
      giverColor: colorOf[z.giver],
      giverConnected: connectedName(S, z.giver),
      dims: z.dims,
      pairs: z.pairs.map(label),
      swapped: z.swapped,
      hint: G.phase === 'hinweis' ? '' : z.hint,
      locked: Object.entries(z.tips).filter(([, t]) => t.locked).map(([n]) => n),
      raters: S.game.raters().length,
    };
    if (role === 'hinweisgeber' || reveal) Z.target = z.target;
    if (me && role === 'rater') {
      const t = z.tips[me];
      Z.myTip = t ? { v: t.v, locked: !!t.locked } : null;
      if (z.adjust[me]) Z.myAdjust = { v: z.adjust[me].v };
    }
    if (cloudOpen) {
      Z.cloud = Object.keys(z.tips).filter((n) => tipOf(n) !== null).map((n) => ({ name: n, color: colorOf[n], v: tipOf(n) }));
    }
    if (G.phase === 'diskussion' || (reveal && !ffa)) {
      Z.sprecher = z.sprecher;
      Z.shared = z.shared;
    }
    if (G.phase === 'nachjustieren') Z.adjustDone = Object.keys(z.adjust);
    if (reveal && z.result) {
      const r = z.result;
      Z.result = { valid: r.valid, points: r.points, bonus: r.bonus, finals: r.finals, teamPts: r.teamPts, giverPts: r.giverPts };
      if (!ffa) Z.shared = z.shared;
    }
    view.zug = Z;
  }
  view.canNext = G.phase === 'aufloesung' && (role === 'hinweisgeber' || !!P.isHost);
  if (G.phase === 'ende') {
    view.end = {
      ranking: ffa ? ranking(G) : null,
      team: ffa ? null : { points: G.team.points, zuege: G.team.zuege, avg: teamAverage(G) },
      awards: awards(G),
      endedEarly: G.endedEarly,
      history: G.history.map((h) => ({
        giver: h.giver,
        dims: h.dims,
        pairs: h.pairs.map(label),
        target: h.target,
        hint: h.hint,
        valid: h.valid,
        shared: ffa ? undefined : h.shared,
        pts: ffa ? h.giverPts : h.teamPts,
      })),
    };
  }
  return view;
}

/** Wer darf nach der Auflösung weiter (Gerät-IDs): Hinweisgeber und Gastgeber. */
export function nextWho(S) {
  const z = S.game && S.game.zug;
  const ids = [S.hostId];
  if (z) {
    const gid = idOfName(S, z.giver);
    if (gid) ids.push(gid);
  }
  return ids;
}
