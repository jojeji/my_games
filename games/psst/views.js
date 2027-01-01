// Psst! multiplayer: what each device may see. Pure and DOM-free.
//   roleOf(S, id)        -> 'erklaerer' | 'waechter' | 'rater' | 'zuschauer' | 'anzeige' | 'lobby' | null
//   buildView(S, id, now) -> JSON view for exactly that device
// The Karte (Suchbegriff + Tabuwörter) is only ever part of the view of the Erklärer and the Wächter - never of Rater, Zuschauer or Anzeige.
// `S` is the host session state (see host.js): { phase, teams, players, options, settings, game, buzz, code, ... }.

import { zugDeltas, isSharedSettings, OPEN } from './logic.js';

export const VIEW_VERSION = 1;

/** True when the running game is Jeder gegen jeden. */
export const isFfa = (g) => !!g && g.settings.form === 'ffa';

/** True when the running game is played with Geteilte Handys (the "players" of a team are its devices). */
export const isShared = (g) => !!g && isSharedSettings(g.settings);

export function roleOf(S, id) {
  const P = S.players[id];
  if (!P) return null;
  if (P.kind === 'display') return 'anzeige';
  const g = S.game;
  if (S.phase !== 'game' || !g) return 'lobby';
  const info = g.turnInfo();
  if (isFfa(g)) return P.name === info.erklaerer ? 'erklaerer' : P.name === info.waechter ? 'waechter' : 'rater';
  if (P.team === info.team) return P.name === info.erklaerer ? 'erklaerer' : 'rater';
  if (S.options.oneGuard) return P.name === info.waechter && P.team === info.guardTeam ? 'waechter' : 'zuschauer';
  return 'waechter';
}

/** The Jubel a winner can choose from; the tapped one appears at the same spot on all other devices. `bits` = what flies apart (null = paper in the team colour). */
export const JUBEL = [
  { id: 'konfetti', name: 'Konfetti', icon: '\u{1F389}', bits: null },
  { id: 'feuerwerk', name: 'Feuerwerk', icon: '\u{1F386}', bits: ['\u2728', '\u2B50', '\u{1F4A5}'] },
  { id: 'herzen', name: 'Herzen', icon: '\u{1F496}', bits: ['\u2764\uFE0F', '\u{1F49B}', '\u{1F499}'] },
  { id: 'applaus', name: 'Applaus', icon: '\u{1F44F}', bits: ['\u{1F44F}', '\u{1F64C}'] },
  { id: 'party', name: 'Party', icon: '\u{1F973}', bits: ['\u{1F388}', '\u{1F3B6}', '\u{1F38A}'] },
  { id: 'pokal', name: 'Pokal', icon: '\u{1F3C6}', bits: ['\u{1F947}', '\u2B50'] },
];

/** What the losers can tap at the Spielende (same rules as the Jubel, other pictures). */
export const TROST = [
  { id: 'traenen', name: 'Tränen', icon: '\u{1F62D}', bits: ['\u{1F4A7}', '\u{1F4A6}'] },
  { id: 'tomate', name: 'Tomate', icon: '\u{1F345}', bits: ['\u{1F4A5}', '\u{1F345}'] },
  { id: 'wut', name: 'Wut', icon: '\u{1F624}', bits: ['\u{1F4A2}', '\u{1F4A8}'] },
  { id: 'schreck', name: 'Schreck', icon: '\u{1F631}', bits: ['\u2757', '\u2753'] },
  { id: 'revanche', name: 'Revanche', icon: '\u{1F4AA}', bits: ['\u{1F525}', '\u26A1'] },
  { id: 'respekt', name: 'Respekt', icon: '\u{1F91D}', bits: ['\u{1F44F}', '\u{1F44D}'] },
];
export const TOMATEN = 3; // thrown at the Erklärer per Zug, by all opponents together
export const TOMATE_MS = 2500; // this long the Karte of the Erklärer is covered
export const TOMATE_GAP_MS = 6000; // shortest time between two Tomaten, so the Karte can be read again
/** Who may throw: the opponents of the Erklärer, never somebody who guesses with him. */
export const canThrow = (role) => role === 'waechter' || role === 'zuschauer';

/** The pictures a device may tap on the final screen, by its outcome. */
export const tapKinds = (outcome) => (outcome === 'win' ? JUBEL : outcome === 'lose' ? TROST : []);

/** Did the player behind device `id` win the finished game? 'win' | 'lose' | null (Anzeige, no team, game not over). Several winners (Gleichstand) all win. */
export function outcomeOf(S, id) {
  const P = S.players[id];
  const g = S.game;
  if (!P || P.kind === 'display' || !g || g.phase !== 'ende') return null;
  const unit = isFfa(g) ? g.teams.findIndex((t) => t.players[0] === P.name) : P.team;
  if (!Number.isInteger(unit) || !g.teams[unit]) return null;
  return g.winners.includes(unit) ? 'win' : 'lose';
}

/** Id of the device that plays `name` in the running game (null when unknown). */
export const idOfName = (S, name) => (S.nameToId && S.nameToId[name]) || null;

const publicPlayer = (S, P) => ({ name: P.name, connected: !!P.connected, host: !!P.isHost });

function lobbyView(S, id) {
  const P = S.players[id];
  const teams = S.teams.map((t, i) => ({
    name: t.name,
    color: t.color,
    players: S.order.map((pid) => S.players[pid]).filter((p) => p && p.kind === 'player' && p.team === i).map((p) => ({ ...publicPlayer(S, p), me: p.id === id })),
  }));
  const loose = S.order.map((pid) => S.players[pid]).filter((p) => p && p.kind === 'player' && (p.team === null || p.team === undefined));
  return {
    kind: 'lobby',
    code: S.code,
    players: S.order.map((pid) => S.players[pid]).filter((p) => p && p.kind === 'player').map((p) => ({ ...publicPlayer(S, p), me: p.id === id })),
    you: { name: P.name, team: P.team ?? null, isHost: !!P.isHost, display: P.kind === 'display' },
    teams,
    loose: loose.map((p) => ({ ...publicPlayer(S, p), me: p.id === id })),
    displays: S.order.filter((pid) => S.players[pid] && S.players[pid].kind === 'display').length,
    settings: pickSettings(S.settings),
    options: { ...S.options },
    packLabels: S.packLabels || [],
    hostName: (S.players[S.hostId] || {}).name || '',
  };
}

const pickSettings = (s) => ({
  turnSecs: s.turnSecs,
  skipMode: s.skipMode,
  skipFree: s.skipFree,
  skipPenalty: s.skipPenalty,
  buzzPause: s.buzzPause,
  buzzPenalty: s.buzzPenalty,
  mode: s.mode,
  target: s.target,
  rounds: s.rounds,
  form: s.form === 'ffa' ? 'ffa' : 'teams',
  shared: isSharedSettings(s),
});

/** Hint for the Gastgeber before a Zug: a team (or, in Jeder gegen jeden, the whole group) is too small to play it. */
function shortHanded(S, g, info) {
  const online = (name) => {
    const p = S.players[idOfName(S, name)];
    return !!(p && p.connected);
  };
  if (isFfa(g)) {
    const n = g.teams.filter((t) => online(t.players[0])).length;
    return n < 3 ? { kind: 'ffa', n, names: [], blocked: true } : null;
  }
  const min = isShared(g) ? 1 : 2; // Geteilte Handys: one device is enough for a team
  const small = g.teams.map((t, i) => ({ i, name: t.name, n: t.players.filter(online).length })).filter((t) => t.n < min && g.teams[t.i].players.length > 0);
  if (!small.length) return null;
  return { kind: 'team', n: 0, names: small.map((t) => (min === 1 ? t.name : `${t.name} (${t.n})`)), blocked: small.some((t) => t.i === info.team) };
}

/** How the others call the player behind a device: by name, with Geteilte Handys by the name of the team. */
function speakerName(S, g, name) {
  if (!name || !isShared(g)) return name;
  const P = S.players[idOfName(S, name)];
  return P && g.teams[P.team] ? g.teams[P.team].name : name;
}

/** Build the view of device `id` at host time `nowMs`. */
export function buildView(S, id, nowMs) {
  const P = S.players[id];
  if (!P) return null;
  if (S.closed) return { kind: 'closed', code: S.code };
  if (S.phase !== 'game' || !S.game) return lobbyView(S, id);
  const g = S.game;
  const st = g.state;
  const ph = g.phase;
  const role = roleOf(S, id);
  const info = g.turnInfo();
  const next = g.turnInfo(st.turnIndex + 1);
  const z = g.zug;

  const v = {
    kind: 'game',
    role,
    phase: ph,
    code: S.code,
    form: isFfa(g) ? 'ffa' : 'teams',
    shared: isShared(g),
    hostName: (S.players[S.hostId] || {}).name || '',
    you: { name: P.name, team: isFfa(g) ? null : P.team ?? null, isHost: !!P.isHost },
    teams: g.teams.map((t, i) => ({ name: t.name, color: t.color, score: g.scores[i], players: t.players.slice() })),
    turn: {
      team: info.team, guardTeam: info.guardTeam, erklaerer: info.erklaerer, waechter: S.options.oneGuard || isFfa(g) ? info.waechter : null, round: info.round,
      ...(isFfa(g) ? { raters: info.raterNames } : {}),
    },
    next: { team: next.team, erklaerer: next.erklaerer },
    banner: {
      mode: g.settings.mode,
      round: g.round,
      rounds: g.settings.rounds + st.extra,
      target: g.settings.mode === 'punkte' ? g.settings.target : 0,
      lastRound: !!g.lastRound,
      verlaengerung: !!st.verlaengerung,
    },
    settings: pickSettings(g.settings),
    options: { ...S.options },
    over: !!g.over,
    offline: S.order.map((pid) => S.players[pid]).filter((p) => p && p.kind === 'player' && !p.connected).map((p) => p.name),
  };

  if (z && (ph === 'laeuft' || ph === 'pausiert' || ph === 'vorbei' || ph === 'zusammenfassung' || ph === 'tabelle')) {
    const sc = ph === 'zusammenfassung' || ph === 'tabelle' ? g.summaryScore() : g.zugScore();
    const left = g.timeLeft();
    v.zug = {
      team: z.team,
      erklaerer: z.erklaerer,
      points: sc.points,
      guessed: sc.guessed,
      skipped: sc.skipped,
      buzzed: sc.buzzed,
      pause: z.pause,
    };
    if (isFfa(g)) {
      v.zug.raters = z.raters.map((u) => g.teams[u].players[0]);
      v.zug.missing = sc.missing;
      const hit = z.cards.filter((e) => e.result === 'richtig').pop(); // everybody heard who it was, the Karte itself stays out
      v.zug.lastGuesser = hit && Number.isInteger(hit.guesser) ? g.teams[hit.guesser].players[0] : null;
    }
    v.timer = { totalMs: g.settings.turnSecs * 1000, leftMs: left, endsAt: ph === 'laeuft' ? nowMs + left : null };
    if (z.pause === 'buzzer') v.zug.buzz = { seq: S.buzz.seq, by: speakerName(S, g, S.buzz.by), mine: S.buzz.by === P.name };

    // the Karte: Erklärer and Wächter only; hidden while the Zug is paused because the app went to the background
    const sees = role === 'erklaerer' || role === 'waechter';
    if (sees && z.current && (ph === 'laeuft' || (ph === 'pausiert' && z.pause === 'buzzer'))) {
      v.card = { id: z.current.id, w: z.current.w, t: z.current.t.slice() };
    }
    if (S.options.tomaten && canThrow(role) && (ph === 'laeuft' || ph === 'pausiert')) v.tomaten = { left: S.tomaten.turn === st.turnIndex ? S.tomaten.left : TOMATEN };
    if (role === 'erklaerer' && ph !== 'tabelle') {
      const si = g.skipInfo();
      v.skip = { free: si.unlimited ? -1 : si.free, unlimited: si.unlimited, penalty: si.penalty };
    }
    // the cards of a finished Zug are public (summary, Anzeige list of guessed words)
    if (ph === 'zusammenfassung' || ph === 'tabelle') {
      v.words = z.cards.map((e, i) => ({ id: e.card.id, w: e.card.w, ...(ph === 'zusammenfassung' && role !== 'anzeige' ? { t: e.card.t.slice() } : {}), result: e.result, points: sc.per[i].points, free: sc.per[i].free, ...(e.open ? { open: true } : {}), ...(isFfa(g) ? { guesser: e.result === 'richtig' && Number.isInteger(e.guesser) ? g.teams[e.guesser].players[0] : null } : {}) }));
      if (ph === 'tabelle') v.words = v.words.filter((w) => w.result !== OPEN); // confirmed without a score: it did not count
    }
  }

  if (ph === 'tabelle') {
    const last = st.log[st.log.length - 1];
    v.last = last ? { team: last.team, points: last.points, erklaerer: last.erklaerer, deltas: zugDeltas(last), aussetzer: !!last.aussetzer } : null;
    const who = weiterWho(S);
    v.canWeiter = who.includes(id);
    v.weiterNames = who.map((x) => speakerName(S, g, (S.players[x] || {}).name)).filter(Boolean);
  }
  if (ph === 'bereit') {
    const eid = idOfName(S, info.erklaerer);
    v.erklaerer = { name: info.erklaerer, connected: !!(S.players[eid] && S.players[eid].connected) };
    v.warn = shortHanded(S, g, info);
  }
  if (ph === 'ende') {
    v.winners = g.winners.slice();
    v.outcome = outcomeOf(S, id);
    v.standings = g.standings();
    const best = isShared(g) ? null : g.bestErklaerer(); // Geteilte Handys: nobody knows who held the device
    v.best = best ? { name: best.name, team: best.team, guessed: best.guessed } : null;
  }
  return v;
}

/** Devices that may press "Weiter" on the Punktetafel: the host, the Erklärer who just played and the next Erklärer. */
export function weiterWho(S) {
  const g = S.game;
  const out = new Set();
  if (S.hostId) out.add(S.hostId);
  if (!g) return [...out];
  const last = g.zug && idOfName(S, g.zug.erklaerer);
  if (last) out.add(last);
  const next = g.turnInfo(g.state.turnIndex + 1);
  const nid = idOfName(S, next.erklaerer);
  if (nid) out.add(nid);
  return [...out].filter((x) => S.players[x]);
}
