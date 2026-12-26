// Flunkerbecher: reine Spiellogik (DOM-frei). Zustandsmaschine: wuerfeln -> bieten -> aufdecken -> wuerfeln ... -> ende.
// Wer eine Runde verliert, verliert Würfel; wer als Letzter noch Würfel hat, gewinnt.
import { newSeed, rngInt, rngPick } from '../../engine/kit/rng.js';
import { TUNE } from './tune.js';

export const MIN_PLAYERS = TUNE.minPlayers;
export const MAX_PLAYERS = TUNE.maxPlayers;
// loss: 'eins' | 'abstand'; whisper, heart, curse = die drei Zutaten (frei kombinierbar)
export const DEFAULT_SETTINGS = { dice: 5, joker: true, loss: 'eins', whisper: true, heart: true, curse: true };
export const COLORS = ['#e4572e', '#2e86ab', '#f2b134', '#3fa34d', '#9b5de5', '#ff7eb6', '#00a6a6', '#b5651d', '#6c8ae4', '#a3b18a', '#d62839', '#8d99ae'];

/** Zählt ein Würfel für die gebotene Augenzahl? Mit Jokern zählt die Eins für alles. */
export const matches = (die, face, joker) => die === face || (joker && die === 1);
export const countFace = (dice, face, joker) => dice.filter((d) => matches(d, face, joker)).length;

/** Erlaubte Augenzahlen: Joker selbst kann man nicht bieten. */
export const faces = (joker) => (joker ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6]);

/** Höher ist: mehr Würfel (Augenzahl beliebig) oder gleich viele mit höherer Augenzahl. */
export function isHigher(bid, prev) {
  return !prev || bid.n > prev.n || (bid.n === prev.n && bid.f > prev.f);
}
export function bidOk(bid, prev, total, joker) {
  return !!bid && Number.isInteger(bid.n) && Number.isInteger(bid.f) && bid.n >= 1 && bid.n <= total && faces(joker).includes(bid.f) && isHigher(bid, prev);
}
/** Kleinstes erlaubtes Gebot nach `prev` (null = es geht nicht höher, nur noch anzweifeln). */
export function lowestBid(prev, total, joker) {
  if (!prev) return { n: 1, f: faces(joker)[0] };
  if (prev.f < 6) return { n: prev.n, f: prev.f + 1 };
  return prev.n < total ? { n: prev.n + 1, f: faces(joker)[0] } : null;
}

/** Chance, dass unter `total` Würfeln mindestens `n` passen. NUR aus öffentlich Bekanntem, sonst verriete das Herzklopfen verdeckte Würfel. */
export function bidChance(n, total, joker) {
  const p = joker ? 1 / 3 : 1 / 6;
  let sum = 0;
  let term = (1 - p) ** total; // P(genau k)
  for (let k = 0; k < n; k++) {
    sum += term;
    term *= ((total - k) / (k + 1)) * (p / (1 - p));
  }
  return Math.max(0, Math.min(1, 1 - sum));
}
/** Herzschläge pro Minute zu einer Chance, 0 = ruhig. */
export function heartBpm(chance, H = TUNE.heart) {
  return chance >= H.from ? 0 : Math.round(H.minBpm + ((H.from - chance) / H.from) * (H.maxBpm - H.minBpm));
}

const cleanSettings = (s) => {
  const x = { ...DEFAULT_SETTINGS, ...s };
  return { dice: [3, 4, 5, 6].includes(x.dice) ? x.dice : DEFAULT_SETTINGS.dice, joker: !!x.joker, loss: x.loss === 'abstand' ? 'abstand' : 'eins', whisper: !!x.whisper, heart: !!x.heart, curse: !!x.curse };
};

export function createGame({ players, settings = {}, seed, isActive, onChange }) {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) throw new Error('Falsche Spielerzahl.');
  const set = cleanSettings(settings);
  const G = {
    players: players.map((name, i) => ({ name, color: COLORS[i % COLORS.length], dice: set.dice, place: null })),
    settings: set,
    rng: { seed: seed ?? newSeed() },
    round: 0,
    move: 0, // `ref` jeder Aktion: veraltete Taps laufen ins Leere
    phase: 'wuerfeln',
    turn: null,
    starter: null,
    hands: {},
    bid: null,
    bids: [],
    whispers: {}, // Flüsterwürfel dieser Runde: Name -> Augenzahl eines fremden Würfels
    curse: null, // { name, i }: dieser Würfel springt beim Aufdecken um
    result: null,
    history: [],
    frech: null, // dreisteste Lüge, die niemand angezweifelt hat
  };
  G.starter = G.players[rngInt(G.rng, 0, G.players.length - 1)].name;
  const game = wrap(G, { isActive, onChange });
  game._newRound();
  return game;
}
export const restoreGame = (state, deps) => wrap(state, deps);

function wrap(G, { isActive = () => true, onChange = () => {} }) {
  const P = (name) => G.players.find((p) => p.name === name);
  const alive = () => G.players.filter((p) => p.dice > 0);
  const total = () => alive().reduce((s, p) => s + p.dice, 0);
  const fail = (m) => {
    throw new Error(m);
  };
  function nextAlive(name) {
    const i = G.players.findIndex((p) => p.name === name);
    for (let k = 1; k <= G.players.length; k++) {
      const p = G.players[(i + k) % G.players.length];
      if (p.dice > 0) return p.name;
    }
    return null;
  }
  function newRound() {
    G.round++;
    G.move++;
    G.phase = 'wuerfeln';
    G.hands = {};
    G.bid = null;
    G.bids = [];
    G.result = null;
    if (!P(G.starter) || !P(G.starter).dice) G.starter = nextAlive(G.starter);
    G.turn = G.starter;
    G.whispers = {};
    G.curse = null;
    if (G.settings.curse) {
      const name = rngPick(G.rng, alive()).name;
      G.curse = { name, i: rngInt(G.rng, 0, P(name).dice - 1) };
    }
  }
  const throwDice = (name) => {
    G.hands[name] = Array.from({ length: P(name).dice }, () => rngInt(G.rng, 1, 6)).sort((a, b) => a - b);
  };
  /** Alle Anwesenden haben gewürfelt: für Abwesende fallen die Würfel von selbst, das Bieten beginnt. */
  function checkRolled() {
    if (G.phase !== 'wuerfeln') return;
    const open = alive().filter((p) => !G.hands[p.name]);
    if (open.some((p) => isActive(p.name))) return;
    open.forEach((p) => throwDice(p.name));
    G.phase = 'bieten';
    G.move++;
  }
  function eliminate(p) {
    p.place = alive().length + 1;
  }
  function finish() {
    G.phase = 'ende';
    G.turn = null;
    G.move++;
    const w = alive()[0];
    if (w) w.place = 1;
  }

  const game = {
    state: G,
    get phase() {
      return G.phase;
    },
    get over() {
      return G.phase === 'ende';
    },
    alive,
    total,
    roll(name) {
      const p = P(name);
      if (G.phase !== 'wuerfeln' || !p || !p.dice || G.hands[name]) fail('Jetzt nicht.');
      throwDice(name);
      checkRolled();
      onChange();
    },
    bid(name, bid) {
      if (G.phase !== 'bieten' || G.turn !== name) fail('Nicht am Zug.');
      if (!bidOk(bid, G.bid, total(), G.settings.joker)) fail('Das Gebot ist nicht höher.');
      if (G.bid) noteBluff(G.bid); // das vorige Gebot ist durchgekommen
      G.bid = { by: name, n: bid.n, f: bid.f };
      G.bids.push(G.bid);
      G.turn = nextAlive(name);
      G.move++;
      onChange();
    },
    doubt(name) {
      if (G.phase !== 'bieten' || G.turn !== name || !G.bid) fail('Jetzt nicht.');
      const { by, n, f } = G.bid;
      const countAll = () => alive().reduce((s, p) => s + countFace(G.hands[p.name], f, G.settings.joker), 0);
      let curse = null;
      const before = countAll();
      if (G.curse) {
        const hand = G.hands[G.curse.name];
        const from = hand[G.curse.i];
        const to = rngPick(G.rng, [1, 2, 3, 4, 5, 6].filter((x) => x !== from)); // springt immer um
        hand[G.curse.i] = to;
        curse = { ...G.curse, from, to };
      }
      const count = countAll();
      const truth = count >= n;
      const loser = truth ? name : by;
      const p = P(loser);
      const lost = Math.min(p.dice, G.settings.loss === 'abstand' ? Math.max(1, Math.abs(count - n)) : 1);
      p.dice -= lost;
      const out = p.dice === 0;
      if (out) eliminate(p);
      if (curse) curse.turned = before >= n !== truth; // der Fluch hat die Runde entschieden
      G.result = { by, n, f, doubter: name, count, truth, loser, lost, out, curse };
      G.history.push({ ...G.result, round: G.round });
      G.starter = loser;
      G.phase = 'aufdecken';
      G.move++;
      onChange();
    },
    /** Flüsterwürfel: einmal pro Runde einen zufälligen fremden Würfel erfahren (auch der verfluchte kann es sein, dann stimmt er bald nicht mehr). */
    whisper(name) {
      const p = P(name);
      if (!G.settings.whisper || G.phase !== 'bieten' || !p || !p.dice || G.whispers[name]) fail('Jetzt nicht.');
      G.whispers[name] = rngPick(G.rng, alive().filter((o) => o.name !== name).flatMap((o) => G.hands[o.name]));
      onChange();
    },
    next() {
      if (G.phase !== 'aufdecken') fail('Jetzt nicht.');
      if (alive().length <= 1) finish();
      else newRound();
      onChange();
    },
    /** Jemand geht nach Hause: Würfel weg. Eine laufende Runde wird ohne Verlust neu gewürfelt. */
    remove(name) {
      const p = P(name);
      if (!p || !p.dice || G.phase === 'ende') fail('Nicht im Spiel.');
      p.dice = 0;
      eliminate(p);
      if (G.phase !== 'aufdecken') {
        if (alive().length <= 1) finish();
        else newRound();
      }
      onChange();
    },
    /** Nach einem Verbindungsabbruch: wartet das Würfeln nur noch auf Abwesende? */
    recheck: checkRolled,
    end() {
      if (G.phase === 'ende') return;
      const left = alive().sort((a, b) => b.dice - a.dice);
      left.forEach((p) => (p.place = 1 + left.filter((q) => q.dice > p.dice).length));
      G.phase = 'ende';
      G.turn = null;
      G.endedEarly = true;
      G.move++;
      onChange();
    },
    toJSON: () => G,
    _newRound: newRound,
  };
  function noteBluff(b) {
    if (countFace(G.hands[b.by], b.f, G.settings.joker) > 0) return;
    if (!G.frech || b.n > G.frech.n) G.frech = { by: b.by, n: b.n, f: b.f, round: G.round };
  }
  return game;
}

/** Auszeichnungen für den Schluss; Gleichstand: alle genannt. */
export function awards(G) {
  const tally = (list) => {
    const m = {};
    list.forEach((n) => (m[n] = (m[n] || 0) + 1));
    const best = Math.max(0, ...Object.values(m));
    return best ? { names: Object.keys(m).filter((n) => m[n] === best), n: best } : null;
  };
  return {
    spuernase: tally(G.history.filter((r) => !r.truth).map((r) => r.doubter)),
    ertappt: tally(G.history.filter((r) => !r.truth).map((r) => r.by)),
    frech: G.frech,
  };
}
