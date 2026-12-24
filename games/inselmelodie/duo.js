// Zuhören beim beidhändigen Spiel (DOM-frei): Der Verfolger in tracker.js hört nur EINEN Ton. Klingt links ein langer Ton
// weiter, verwechselt er die Töne. Hier weiß das Spiel, welche Töne als Nächstes kommen, und prüft nur diese (chord.js).
//
// Ein gesuchter Ton gilt als angeschlagen, wenn mehrere Prüfungen in Folge beides zeigen:
//  - er steckt im Klang (checkChord, Vergleich mit den Nachbartasten), und
//  - seine Teiltöne sind gerade lauter geworden (ein weiterklingender Ton wird nur leiser).
import { checkChord, toneLevel } from './chord.js';

export const DUO = {
  every: 50, // ms zwischen zwei Prüfungen
  minRatio: 3, // strenger als CHORD.minRatio (2): hier wird pausenlos zugehört, auch wenn jemand spricht
  rise: 1.5, // so viel lauter als vorher
  hold: 4, // so viele Prüfungen in Folge (Sprache gleitet, ein Klavierton steht)
  together: 700, // ms: so weit dürfen die beiden Hände auseinander liegen
  rest: 250, // ms nachdem ein Ton zu klingen begann: derselbe (oder ein verwandter) Ton zählt erst danach wieder
  after: 0, // ms nach dem letzten Treffer: erst Fenster danach gelten als „vorher“ (zweites Ohr: der letzte Anschlag steckt sonst im Vergleich)
  history: 9, // Fenster für den Vergleich „vorher“
  onset: 1.5, // Pegelsprung, ab dem ein Versuch beginnt
  gateMin: 0.0006, // leiser gilt nichts (leises Tablet-Mikrofon, gemessen: Griffe klingen mit 0,002 aus)
  gateFloor: 4, // … und mindestens so viel mal lauter als der Raum
  settle: 900, // ms nach dem Anschlag ohne Treffer: Versuch auswerten
  under: 0.2, // so laut (Anteil am gesuchten Ton) darf eine tiefere Taste mit denselben Teiltönen mitgestiegen sein
  wrongRatio: 4, // ein falscher Ton muss viel deutlicher da sein als ein richtiger
  wrongRise: 2.5,
  wrongShare: 0.3, // … und mindestens so laut wie dieser Anteil des lautesten bekannten Tons
  wrongAt: 300, // ms nach dem Anschlag: hier klingt der Griff am klarsten
  wrongHold: 200, // … und so viel später muss dieselbe falsche Taste noch zu hören sein
  around: 7, // nur so weit neben den gesuchten Tönen (Halbtöne) nach falschen suchen
  ringMs: 2500, // so lange gilt ein gespielter Ton als „klingt vielleicht noch“
};

/**
 * Oktave, Duodezime, Doppeloktave …: die Teiltöne des höheren Tons sind auch Teiltöne des tieferen. Gleichzeitig
 * angeschlagen lassen sich solche Paare nicht prüfen, darum kommen sie in den Stücken nicht vor (Test).
 */
const OVERTONES = [0, 12, 19, 24, 28, 31, 36];
export const related = (a, b) => OVERTONES.includes(Math.abs(a - b));

const rmsOf = (b) => {
  let s = 0;
  const from = b.length - 2048 > 0 ? b.length - 2048 : 0; // nur das Ende: reagiert schneller
  for (let i = from; i < b.length; i++) s += b[i] * b[i];
  return Math.sqrt(s / (b.length - from));
};

/**
 * set({want:[midi…], hold:[midi…], lo, hi}) = die nächsten Töne; hold = Töne, die noch klingen dürfen.
 * push({t, buf, sr}) alle DUO.every ms ->
 *   null | {type:'hit', midis} | {type:'part', have, missing} (nur eine Hand gehört) | {type:'wrong', midi} |
 *   {type:'none'} (es klang etwas, aber kein erwarteter Ton: Geräusch oder zu leise)
 */
export function createDuo(opts = {}) {
  const o = { ...DUO, ...opts };
  const cal = { offsetCents: opts.offsetCents ?? 0 };
  let frames = []; // {t, buf, rms}
  let spec = null;
  let tones = []; // je gesuchtem Ton {midi, from, streak, at}
  let played = []; // {midi, t} zuletzt getroffene Töne
  let onset = null; // {t, before}
  let quiet = 0;
  let floor = Infinity; // Grundrauschen: leisestes Fenster, steigt nur langsam

  function set(s) {
    spec = s && s.want.length ? s : null;
    onset = null;
    tones = (spec?.want || []).map((midi) => ({
      midi, streak: 0, at: -1, since: -1,
      from: Math.max(-1, ...played.map((p) => p.t + (related(p.midi, midi) ? o.rest : o.after || -Infinity))),
    }));
  }

  /** Töne, die gerade noch klingen können, ohne die gesuchten. */
  const ringing = (t) => [...new Set([...(spec.hold || []), ...played.filter((p) => t - p.t < o.ringMs).map((p) => p.midi)])]
    .filter((m) => !spec.want.includes(m));

  function present(f, midi, others, ring, minRatio) {
    let r = checkChord(f.buf, f.sr, [midi, ...others], { ...cal, ringing: ring })[0];
    // Steckt der gesuchte Ton ganz in einem weiterklingenden, entscheidet der Anstieg
    if (r.ambiguous) r = checkChord(f.buf, f.sr, [midi, ...others], { ...cal, ringing: ring.filter((x) => !related(x, midi)) })[0];
    return !r.ambiguous && r.ratio >= minRatio;
  }
  /** Wurde statt des gesuchten Tons die Oktave (Duodezime …) DARUNTER angeschlagen? Deren Obertöne klingen wie er. */
  function struckBelow(f, base, midi, co) {
    return OVERTONES.slice(1).some((d) => {
      const low = midi - d;
      if (low < 36 || co.includes(low)) return false;
      const avoid = [midi, ...co];
      const now = level(f, low, avoid);
      return now > o.under * level(f, midi, co) && now >= o.rise * Math.min(...base.map((x) => level(x, low, avoid)));
    });
  }
  const level = (f, midi, avoid) => (f.lv[midi + ':' + avoid] ??= toneLevel(f.buf, f.sr, midi, avoid, cal));

  function hit(t) {
    const midis = tones.map((n) => n.midi);
    played = [...played.filter((p) => t - p.t < o.ringMs && !midis.includes(p.midi)), ...tones.map((n) => ({ midi: n.midi, t: n.since }))];
    spec = null; // bis zum nächsten set()
    onset = null;
    quiet = Math.max(...tones.map((n) => n.since)) + o.rest;
    return { type: 'hit', midis };
  }

  function push({ t, buf, sr }) {
    const f = { t, buf, sr, rms: rmsOf(buf), lv: {} };
    const prev = frames;
    frames = [...prev, f].slice(-o.history);
    if (!spec) return null;
    floor = Math.min(f.rms, floor * 1.002);
    const gate = Math.max(o.gateMin, o.gateFloor * floor);
    const calm = prev.filter((x) => x.t >= quiet); // Fenster vor dem letzten Treffer taugen nicht als „vorher“
    if (!onset && calm.length && f.rms > gate && f.rms > o.onset * Math.min(...calm.map((x) => x.rms))) onset = { t, before: calm[0] };
    if (f.rms > gate) {
      const ring = ringing(t);
      for (const n of tones) {
        const co = spec.want.filter((m) => m !== n.midi);
        const base = frames.filter((x) => x !== f && x.t >= n.from);
        const loud = base.length > 0 && level(f, n.midi, co) >= o.rise * Math.min(...base.map((x) => level(x, n.midi, co)));
        const ok = loud && present(f, n.midi, co, ring, o.minRatio) && !struckBelow(f, base, n.midi, co);
        n.streak = ok ? n.streak + 1 : 0;
        if (n.streak === 1) n.since = t;
        if (n.streak >= o.hold) n.at = t;
      }
      if (tones.every((n) => n.at >= 0 && t - n.at <= o.together)) return hit(t);
    }
    if (onset && !onset.peak && t - onset.t >= o.wrongAt) onset.peak = f;
    if (onset?.peak && !onset.later && t - onset.peak.t >= o.wrongHold) onset.later = f;
    if (onset && t - onset.t >= o.settle) {
      const { before, peak, later } = onset;
      onset = null;
      quiet = t + o.rest;
      const have = tones.filter((n) => n.at >= 0).map((n) => n.midi);
      const missing = tones.filter((n) => n.at < 0).map((n) => n.midi);
      tones.forEach((n) => { n.at = -1; n.streak = 0; });
      const wrong = findWrong(peak, before, have);
      if (wrong !== null && findWrong(later || f, before, have) === wrong) return { type: 'wrong', midi: wrong };
      return have.length ? { type: 'part', have, missing } : { type: 'none' };
    }
    return null;
  }

  /** Deutlich angeschlagene falsche Taste in der Nähe der gesuchten, sonst null (Geräusche zählen nicht). */
  function findWrong(f, before, have) {
    const known = [...new Set([...spec.want, ...ringing(f.t)])];
    const loudest = Math.max(0, ...known.map((m) => toneLevel(f.buf, f.sr, m, [], cal)));
    let best = null;
    for (let m = spec.lo; m <= spec.hi; m++) {
      if (known.includes(m) || !spec.want.some((w) => Math.abs(w - m) <= o.around)) continue;
      // Obertöne eines gespielten oder klingenden Tons sind keine falsche Taste
      if (known.some((k) => k < m && related(k, m)) || (best && related(best.midi, m))) continue;
      const others = [...new Set([...have, ...ringing(f.t)])];
      const lv = toneLevel(f.buf, f.sr, m, others, cal);
      if (lv < o.wrongShare * loudest || lv < o.wrongRise * toneLevel(before.buf, before.sr, m, others, cal)) continue;
      // Der Grundton selbst muss da sein, sonst ist es die Taste eine Oktave höher
      const ground = (x) => toneLevel(f.buf, f.sr, x, [], { ...cal, partials: 1 });
      if (ground(m) < 2 * Math.max(ground(m - 1), ground(m + 1)) || ground(m) < 0.06 * ground(m + 12)) continue;
      const r = checkChord(f.buf, f.sr, [m, ...others], cal)[0];
      if (!r.ambiguous && r.ratio >= o.wrongRatio && (!best || lv > best.lv)) best = { midi: m, lv };
    }
    return best && best.midi;
  }

  return {
    set,
    push,
    /** Kalibrierung des Klaviers (Cent) */
    setOffset(c) { cal.offsetCents = c || 0; },
    /** Ein Ton wurde auf anderem Weg erkannt (Verfolger): er klingt jetzt und zählt nicht noch einmal. */
    heard(midi, t) {
      played = [...played.filter((p) => t - p.t < o.ringMs && p.midi !== midi), { midi, t }];
      quiet = t + o.rest;
      onset = null;
    },
    /** Klingt vom letzten erkannten Ton vielleicht noch etwas nach? */
    ringing: (t) => played.some((p) => t - p.t < o.ringMs),
  };
}

/**
 * Zweites Ohr für einstimmige Stücke (DOM-frei): Der Verfolger hört nur den lautesten Ton. Klingt der vorige laut nach (Pedal,
 * liegende Taste), überhört er einen leise gespielten nächsten. Dann prüft createDuo, ob der GESUCHTE Ton dazugekommen ist.
 * Nur solange etwas nachklingen kann, nur Treffer, nie Fehlgriffe. push() -> {midi, …} wie der Verfolger oder null.
 */
export function createSecondEar(tracker, opts = {}) {
  const duo = createDuo({ after: 120, ...opts });
  let want = null;
  let range = null;
  const arm = () => duo.set(want === null ? null : { want: [want], hold: [], ...range });
  return {
    /** wie tracker.setContext; `timed` (Takt-Modus) schaltet das zweite Ohr ab: es antwortet dafür zu spät */
    setContext(c) {
      want = c && !c.timed && c.want != null && c.want >= 0 ? c.want : null;
      range = c && { lo: c.lo, hi: c.hi };
      arm();
    },
    get on() { return want !== null; },
    setOffset: duo.setOffset,
    /** der Verfolger hat einen Anschlag gemeldet */
    heard: duo.heard,
    push(f) {
      const ringing = duo.ringing(f.t);
      const ev = duo.push(f);
      if (want === null || ev?.type !== 'hit') return null;
      arm();
      if (!ringing) return null; // nichts klingt nach: das ist Sache des Verfolgers
      tracker.heard(want);
      return { midi: want, t: f.t, soft: true };
    },
  };
}
