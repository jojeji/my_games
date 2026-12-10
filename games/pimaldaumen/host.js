// Pi mal Daumen: die Host-Session auf dem Handy des Gastgebers. Besitzt das Spiel (logic.js), prüft bei jeder Nachricht die Rolle des
// Absenders und schickt jedem Gerät seine eigene Ansicht (views.js). DOM-frei, in Node mit einem In-Memory-Raum testbar.
//
// Host -> Gerät (immer mit `to` = eine Client-ID, außer `pos`, das öffentlich ist):
//   view {epoch, seq, view} | info {...} | rejected {reason} | pos {ref, v} (gemeinsamer Regler live) | host-hello | room-closed
// Gerät -> Host: join {name, kind, game}, info, leave, resync, ping und die Spielaktionen, jede mit `ref` = Zug-Nummer:
//   swap, hint {text}, tip {v}, lock {v}, slide {v}, commit, adjust {v|null}, void, next; nur Gastgeber: skip, forward, end.
import { createGame, restoreGame, DEFAULT_SETTINGS, MIN_PLAYERS, MAX_PLAYERS } from './logic.js';
import { buildView, roleOf, idOfName, nextWho } from './views.js';

export const GAME_ID = 'pimaldaumen';
export const MAX_DEVICES = 20;
export const MAX_NAME = 16;
const OFFLINE_MS = 12000;
const POS_PUSH_MS = 350; // nach dem letzten Reglerzug bekommen alle wieder eine volle Ansicht

export const cleanName = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
const sameName = (a, b) => a.toLocaleLowerCase('de') === b.toLocaleLowerCase('de');

/**
 * deps: net, code, hostKey, hostId, now, seed?, settings, avoid() -> zuletzt gespielte Paar-IDs, storage {save, clear}, onUpdate(host), onTaken()
 */
export function createHostSession(deps) {
  const { net, storage = null, onUpdate = null } = deps;
  const now = deps.now || (() => Date.now());
  const hostId = deps.hostId || net.id;
  const epoch = now();
  let seq = 0;
  let lastSweep = 0;
  let restoring = false;
  let quiet = false; // Reglerbewegung: keine volle Ansicht an alle, nur `pos`
  let posTimer = null;

  const S = {
    code: deps.code,
    hostId,
    phase: 'lobby',
    closed: false,
    players: {},
    order: [],
    settings: { ...DEFAULT_SETTINGS, ...(deps.settings || {}) },
    game: null,
    nameToId: null,
  };

  /* ---------- Spieler ---------- */

  function addPlayer(id, name, kind) {
    const P = { id, name, kind, connected: true, lastSeen: now(), isHost: id === hostId };
    S.players[id] = P;
    S.order.push(id);
    return P;
  }
  const playerList = () => S.order.map((id) => S.players[id]).filter((p) => p && p.kind === 'player');
  function uniqueName(name, exceptId) {
    const taken = (n) => Object.values(S.players).some((p) => p.id !== exceptId && p.kind === 'player' && sameName(p.name, n));
    if (!taken(name)) return name;
    for (let i = 2; i < 100; i++) {
      const suffix = ' ' + i;
      const n = name.slice(0, MAX_NAME - suffix.length) + suffix;
      if (!taken(n)) return n;
    }
    return name;
  }
  function takeOver(old, newId) {
    delete S.players[old.id];
    S.order = S.order.map((id) => (id === old.id ? newId : id));
    old.id = newId;
    S.players[newId] = old;
    if (S.nameToId) S.nameToId[old.name] = newId;
  }
  const isActive = (name) => {
    const P = S.players[idOfName(S, name)];
    return !!(P && P.connected);
  };

  /* ---------- Senden ---------- */

  const send = (msg) => net.send(msg);
  function sendView(id) {
    if (id === hostId) return;
    const view = buildView(S, id, now());
    if (view) send({ to: id, t: 'view', epoch, seq: ++seq, view });
  }
  function pushAll() {
    for (const id of S.order) {
      const P = S.players[id];
      if (P && P.connected && id !== hostId) sendView(id);
    }
  }
  function persist() {
    if (storage && !S.closed) {
      try {
        storage.save(host.snapshot());
      } catch {
        /* optional */
      }
    }
  }
  function changed() {
    if (quiet) {
      // Regler: alle sehen die Position über `pos`; die volle Ansicht kommt, wenn der Sprecher kurz loslässt
      clearTimeout(posTimer);
      posTimer = setTimeout(() => {
        posTimer = null;
        persist();
        pushAll();
      }, POS_PUSH_MS);
      if (onUpdate) onUpdate(host);
      return;
    }
    clearTimeout(posTimer);
    posTimer = null;
    persist();
    pushAll();
    if (onUpdate) onUpdate(host);
  }
  const reject = (to, reason) => send({ to, t: 'rejected', reason });

  /* ---------- Eingang ---------- */

  function touch(from) {
    const P = S.players[from];
    if (!P) return null;
    P.lastSeen = now();
    if (!P.connected) {
      P.connected = true;
      changed();
    }
    return P;
  }

  function infoFor() {
    return {
      game: GAME_ID,
      running: S.phase === 'game',
      rejoin: S.phase === 'game' ? playerList().filter((p) => !p.isHost).sort((a, b) => Number(a.connected) - Number(b.connected)).map((p) => p.name) : [],
      full: Object.keys(S.players).length >= MAX_DEVICES,
      hostName: (S.players[hostId] || {}).name || '',
      players: playerList().length,
      form: S.settings.form,
    };
  }

  function onJoin(from, msg) {
    if (msg.game !== GAME_ID) return reject(from, 'wrong-game');
    const kind = msg.kind === 'display' ? 'display' : 'player';
    let P = S.players[from];
    if (!P) {
      if (S.closed) return reject(from, 'closed');
      if (Object.keys(S.players).length >= MAX_DEVICES) return reject(from, 'full');
      if (kind === 'display') P = addPlayer(from, 'Anzeige', 'display');
      else {
        const name = cleanName(msg.name);
        if (!name) return reject(from, 'name');
        const old = S.phase === 'game' ? playerList().find((p) => !p.isHost && sameName(p.name, name)) : null;
        if (old) {
          takeOver(old, from); // nach Reload / neuem Tab: der Platz gehört wieder dir
          P = S.players[from];
        } else {
          if (playerList().length >= MAX_PLAYERS) return reject(from, 'full');
          P = addPlayer(from, uniqueName(name, from), 'player');
          if (S.phase === 'game' && S.game) {
            S.nameToId[P.name] = from;
            S.game.addPlayer(P.name); // rät sofort mit, ist ab der nächsten Runde Hinweisgeber
          }
        }
      }
    } else if (S.phase === 'lobby' && P.kind === 'player' && !P.isHost && msg.name && cleanName(msg.name) && !sameName(cleanName(msg.name), P.name)) {
      P.name = uniqueName(cleanName(msg.name), from);
    }
    P.connected = true;
    P.lastSeen = now();
    changed();
  }

  function lostDevice(P) {
    if (!P || !P.connected) return;
    P.connected = false;
    if (S.game) S.game.recheck();
    changed();
  }

  function handle(msg) {
    const from = msg.from;
    if (restoring || typeof from !== 'string' || from === hostId) return;
    switch (msg.t) {
      case 'peer-join':
      case 'ping':
        touch(from);
        return;
      case 'peer-leave':
        lostDevice(S.players[from]);
        return;
      case 'info':
        send({ to: from, t: 'info', ...infoFor() });
        return;
      case 'join':
        onJoin(from, msg);
        return;
      case 'leave': {
        const P = S.players[from];
        if (!P) return;
        if (S.phase === 'lobby') {
          delete S.players[from];
          S.order = S.order.filter((id) => id !== from);
          changed();
        } else lostDevice(P);
        return;
      }
      case 'resync':
        if (touch(from)) sendView(from);
        return;
      default:
        if (touch(from)) intent(from, msg.t, msg);
    }
  }

  /* ---------- Spielaktionen (Rolle geprüft) ---------- */

  function intent(from, t, m = {}) {
    const P = S.players[from];
    const g = S.game;
    if (!P || !g || S.phase !== 'game' || P.kind !== 'player') return false;
    const role = roleOf(S, from);
    const isHost = !!P.isHost;
    const z = g.zug;
    const refOk = z && m.ref === z.id;
    try {
      switch (t) {
        case 'swap':
          if (role !== 'hinweisgeber' || !refOk) return false;
          g.swapPair();
          return true;
        case 'hint':
          if (role !== 'hinweisgeber' || !refOk) return false;
          g.hintDone(typeof m.text === 'string' ? m.text : '');
          return true;
        case 'tip':
        case 'lock':
          if (role !== 'rater' || !refOk) return false;
          if (t === 'tip') g.tip(P.name, m.v);
          else g.lock(P.name, m.v);
          return true;
        case 'slide': {
          if (!refOk || g.phase !== 'diskussion' || z.sprecher !== P.name) return false;
          quiet = true;
          try {
            g.slide(m.v);
          } finally {
            quiet = false;
          }
          send({ to: 'all', t: 'pos', ref: z.id, v: z.shared });
          return true;
        }
        case 'commit': {
          if (!refOk || g.phase !== 'diskussion') return false;
          const sprecherGone = !isActive(z.sprecher);
          if (z.sprecher !== P.name && !(isHost && sprecherGone)) return false;
          if (m.v !== undefined && m.v !== null && z.sprecher === P.name) {
            quiet = true;
            try {
              g.slide(m.v); // letzte Position mitschicken: kein Rennen mit einem verlorenen `slide`
            } finally {
              quiet = false;
            }
          }
          g.commit();
          return true;
        }
        case 'adjust':
          if (role !== 'rater' || !refOk) return false;
          g.adjust(P.name, m.v === undefined ? null : m.v);
          return true;
        case 'void':
          if (!refOk || !(role === 'hinweisgeber' || isHost)) return false;
          g.voidZug();
          return true;
        case 'next':
          if (!refOk || !nextWho(S).includes(from)) return false;
          g.next();
          return true;
        case 'skip':
          if (!isHost || !refOk) return false;
          g.skipZug();
          return true;
        case 'forward':
          if (!isHost || !refOk) return false;
          g.forward();
          return true;
        case 'end':
          if (!isHost) return false;
          g.end();
          return true;
        default:
          return false;
      }
    } catch {
      return false; // veraltet oder doppelt: die erste gültige Aktion hat gewonnen
    }
  }

  /* ---------- Lobby ---------- */

  const inLobby = () => S.phase === 'lobby' && !S.closed;
  const lobby = {
    setName(id, name) {
      const P = S.players[id];
      if (!inLobby() || !P || !cleanName(name)) return;
      P.name = uniqueName(cleanName(name), id);
      changed();
    },
    kick(id) {
      if (id === hostId || !S.players[id]) return;
      if (!inLobby()) return;
      reject(id, 'kicked');
      delete S.players[id];
      S.order = S.order.filter((x) => x !== id);
      changed();
    },
    /** Reihenfolge = Reihenfolge der Hinweisgeber (und Sitzordnung für den Sprecher). */
    move(id, dir) {
      if (!inLobby()) return;
      const ids = playerList().map((p) => p.id);
      const i = ids.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      const displays = S.order.filter((x) => S.players[x].kind === 'display');
      S.order = [...ids, ...displays];
      changed();
    },
    setSettings(s) {
      if (!inLobby()) return;
      S.settings = { ...S.settings, ...s };
      changed();
    },
  };

  function check() {
    const errors = [];
    const n = playerList().length;
    if (n < MIN_PLAYERS) errors.push(`Ihr braucht mindestens ${MIN_PLAYERS} Spieler (noch ${MIN_PLAYERS - n}).`);
    if (n > MAX_PLAYERS) errors.push(`Höchstens ${MAX_PLAYERS} Spieler.`);
    return { ok: errors.length === 0, errors };
  }

  function startGame() {
    if (S.closed) throw new Error('Raum geschlossen.');
    const c = check();
    if (!c.ok) throw new Error(c.errors[0]);
    const players = playerList();
    S.nameToId = Object.fromEntries(players.map((p) => [p.name, p.id]));
    S.game = createGame({
      players: players.map((p) => p.name),
      settings: { ...S.settings },
      seed: deps.seed,
      avoid: deps.avoid ? deps.avoid() : [],
      now,
      isActive,
      onChange: changed,
    });
    S.phase = 'game';
    changed();
  }
  function backToLobby() {
    S.game = null;
    S.nameToId = null;
    S.phase = 'lobby';
    changed();
  }
  function rematch() {
    S.game = null;
    S.phase = 'lobby';
    startGame();
  }
  function endRoom() {
    send({ t: 'room-closed' });
    S.closed = true;
    clearTimeout(posTimer);
    if (storage) storage.clear();
    if (onUpdate) onUpdate(host);
    setTimeout(() => net.close(), 50);
  }

  /* ---------- Zeit ---------- */

  function tick() {
    if (S.closed) return;
    const t = now();
    if (S.game && S.phase === 'game') S.game.tick();
    if (t - lastSweep < 1000) return;
    lastSweep = t;
    for (const P of Object.values(S.players)) {
      if (!P.isHost && P.connected && t - P.lastSeen > OFFLINE_MS) lostDevice(P);
    }
  }

  /* ---------- Speichern ---------- */

  function snapshot() {
    return {
      v: 1,
      game: GAME_ID,
      code: S.code,
      hostKey: deps.hostKey,
      hostId,
      savedAt: now(),
      phase: S.phase,
      players: S.order.map((id) => {
        const p = S.players[id];
        return { id: p.id, name: p.name, kind: p.kind, isHost: !!p.isHost };
      }),
      settings: S.settings,
      nameToId: S.nameToId,
      state: S.game ? S.game.toJSON() : null,
    };
  }
  /** Nach einem Reload des Gastgebers: Zustand laden, die Uhr der laufenden Phase beginnt neu. */
  function restore(snap) {
    restoring = true;
    try {
      S.phase = snap.phase;
      S.players = {};
      S.order = [];
      for (const p of snap.players) {
        S.players[p.id] = { ...p, connected: p.id === hostId, lastSeen: now() };
        S.order.push(p.id);
      }
      S.settings = { ...DEFAULT_SETTINGS, ...snap.settings };
      S.nameToId = snap.nameToId || null;
      S.game = null;
      if (snap.state) {
        const st = snap.state;
        if (st.timer) st.timer = { ...st.timer, endsAt: now() + st.timer.totalMs };
        S.game = restoreGame(st, { now, isActive, onChange: changed });
      }
    } finally {
      restoring = false;
    }
    if (onUpdate) onUpdate(host);
    if (net.status === 'online') announce();
  }

  /* ---------- Verdrahtung ---------- */

  function announce() {
    if (restoring) return;
    send({ t: 'host-hello', hostKey: deps.hostKey });
    pushAll();
  }
  const offs = [
    net.on('message', handle),
    net.on('ready', announce),
    net.on('error', (e) => {
      if (e.code === 'host-taken' && deps.onTaken) deps.onTaken();
    }),
  ];

  const host = {
    S,
    id: hostId,
    code: S.code,
    net,
    epoch,
    lobby,
    check,
    startGame,
    backToLobby,
    rematch,
    endRoom,
    tick,
    snapshot,
    restore,
    handle,
    intent: (t, m) => intent(hostId, t, m),
    intentFrom: intent,
    viewFor: (id) => buildView(S, id, now()),
    pushAll,
    announce,
    addSelf(name) {
      return addPlayer(hostId, uniqueName(cleanName(name) || 'Gastgeber', hostId), 'player');
    },
    stop() {
      clearTimeout(posTimer);
      offs.forEach((f) => f());
    },
  };
  return host;
}
