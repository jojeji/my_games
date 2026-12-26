// Flunkerbecher: die EINZIGE Stelle, die entscheidet, wer was sieht.
// Harte Regeln (Test tests/flunkerbecher-mp.test.mjs, auch auf dem Draht), alle bis zum Aufdecken:
//   - Fremde Würfel stehen in keiner Ansicht.
//   - Was geflüstert wurde, sieht nur, wer gelauscht hat; alle anderen sehen nur, DASS gelauscht wurde.
//   - Wer den verfluchten Würfel hat, weiß nur diese Person.
import { awards } from './logic.js';

export const VIEW_VERSION = 1;
export const idOfName = (S, name) => (S.nameToId && S.nameToId[name]) || null;

/** 'anzeige' | 'lobby' | 'spieler' | 'zuschauer' (ausgeschieden oder erst während des Spiels dazugekommen) */
export function roleOf(S, id) {
  const P = S.players[id];
  if (!P) return null;
  if (P.kind === 'display') return 'anzeige';
  if (S.phase !== 'game' || !S.game) return 'lobby';
  const p = S.game.state.players.find((x) => x.name === P.name);
  return p && (p.dice > 0 || S.game.state.hands[p.name]) ? 'spieler' : 'zuschauer';
}
const connectedName = (S, name) => {
  const P = S.players[idOfName(S, name)];
  return !!(P && P.connected);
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
    settings: { ...S.settings },
  };
}

export function buildView(S, id) {
  const P = S.players[id];
  if (!P) return null;
  if (S.closed) return { kind: 'closed', v: VIEW_VERSION };
  if (S.phase !== 'game' || !S.game) return lobbyView(S, id);
  const G = S.game.state;
  const me = P.kind === 'player' ? P.name : null;
  const open = G.phase === 'aufdecken';
  const view = {
    kind: 'game',
    v: VIEW_VERSION,
    code: S.code,
    role: roleOf(S, id),
    you: { name: me || '', display: P.kind === 'display', isHost: !!P.isHost },
    phase: G.phase,
    ref: G.move,
    round: G.round,
    settings: { ...G.settings },
    players: G.players.map((p) => ({ name: p.name, color: p.color, dice: p.dice, place: p.place, rolled: !!G.hands[p.name], whispered: !!G.whispers[p.name], connected: connectedName(S, p.name), me: p.name === me })),
    total: S.game.total(),
    turn: G.phase === 'bieten' ? G.turn : null,
    starter: G.starter,
    bid: G.bid,
    bids: G.bids.slice(-6),
    hand: (me && G.hands[me]) || null,
    whisper: (me && G.whispers[me]) || null,
    curse: me && !open && G.curse && G.curse.name === me && G.hands[me] ? G.curse.i : null,
  };
  if (open) {
    view.hands = G.hands;
    view.result = G.result;
    view.canNext = nextWho(S).includes(id);
  }
  if (G.phase === 'ende') {
    view.end = {
      ranking: [...G.players].sort((a, b) => a.place - b.place).map((p) => ({ name: p.name, color: p.color, place: p.place, dice: p.dice })),
      rounds: G.history.length,
      awards: awards(G),
      endedEarly: !!G.endedEarly,
    };
  }
  return view;
}

/** Wer nach dem Aufdecken die nächste Runde startet: wer verloren hat, und der Gastgeber. */
export function nextWho(S) {
  const r = S.game && S.game.state.result;
  return [S.hostId, r && idOfName(S, r.loser)].filter(Boolean);
}
