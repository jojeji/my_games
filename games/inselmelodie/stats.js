// Übungsstatistik (DOM-frei): wie sicher ist jede Note, wie lange wurde geübt. Grundlage für „Üben, wo es hakt“
// (unsichere Noten kommen im Notenspiel öfter) und die Übersicht für Erwachsene. Liegt im Spielstand unter p.stats.

export const SLOW_MS = 2500; // länger gezögert = „noch nicht sicher“, auch wenn die Note dann stimmt
const PRIOR_N = 3; // so viele gedachte Versuche mit PRIOR_RATE, damit wenige Versuche nicht überbewertet werden
const PRIOR_RATE = 0.8;

export const defaultStats = () => ({ notes: {}, days: {} });

const ensure = (p) => (p.stats ||= defaultStats());

/** Eine gesuchte Note wurde getroffen. firstTry: ohne Fehlgriff davor; ms: Zeit vom Erscheinen bis zum Treffer. */
export function noteSeen(p, midi, { firstTry, ms }) {
  const s = ensure(p);
  const r = (s.notes[midi] ||= { n: 0, first: 0, slow: 0, ms: 0 });
  r.n++;
  if (firstTry) r.first++;
  if (ms > SLOW_MS) r.slow++;
  r.ms = r.ms ? Math.round(r.ms * 0.8 + Math.min(ms, 10000) * 0.2) : Math.round(Math.min(ms, 10000));
}

/** Sicherheit 0..1 einer Note (Anteil auf Anhieb ohne langes Zögern, mit vorsichtigem Startwert). */
export function sureness(p, midi) {
  const r = p.stats?.notes?.[midi];
  if (!r) return PRIOR_RATE;
  const good = Math.max(0, r.first - r.slow * 0.5);
  return (good + PRIOR_N * PRIOR_RATE) / (r.n + PRIOR_N);
}

/** Gewicht für die Auswahl im Notenspiel: unsichere Noten bis zu 4× so oft. */
export const weightOf = (p, midi) => 1 + 3 * Math.max(0, Math.min(1, (0.95 - sureness(p, midi)) / 0.6));

/** Die unsichersten Noten aus `pool` (aufsteigend nach Sicherheit). */
export function weakest(p, pool, k = 4) {
  return [...pool].sort((a, b) => sureness(p, a) - sureness(p, b)).slice(0, k);
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Übungszeit addieren (Sekunden). */
export function addTime(p, secs, d = new Date()) {
  const s = ensure(p);
  const k = dayKey(d);
  s.days[k] = (s.days[k] || 0) + secs;
}

/** Übungszeit je Aufgabe (id, bei „Im Takt“ mit Vorsilbe `takt:`). */
export function addTaskTime(p, id, secs) {
  const s = ensure(p);
  s.tasks ||= {};
  s.tasks[id] = (s.tasks[id] || 0) + secs;
}

/**
 * Statistik zum Weitergeben (keine Namen, kein Papagei-Name): Minuten je Tag, je Insel und je Aufgabe mit Sternen,
 * Versuchen und Takt-Stufen. Für den Export-Text in der Übungsübersicht.
 */
export function statsReport(p, islands, now = new Date()) {
  const s = ensure(p);
  const min = (x) => Math.round((x || 0) / 6) / 10; // Minuten mit einer Nachkommastelle
  const tt = s.tasks || {};
  const isl = islands.map((i) => {
    const tasks = i.tasks.filter((t) => p.tasks[t.id] || tt[t.id]).map((t) => {
      const r = p.tasks[t.id] || {};
      const o = { id: t.id, art: t.kind, sterne: r.stars ?? null, versuche: r.plays || 0, min: min(tt[t.id]) };
      if (tt['takt:' + t.id]) o.taktMin = min(tt['takt:' + t.id]);
      if (r.tempoBy) o.takt = r.tempoBy;
      return o;
    });
    return { insel: i.id, name: i.name, min: min(tasks.reduce((a, t) => a + (tt[t.id] || 0) + (tt['takt:' + t.id] || 0), 0)), aufgaben: tasks };
  }).filter((i) => i.aufgaben.length);
  const extra = Object.fromEntries(Object.entries(tt).filter(([k]) => !islands.some((i) => i.tasks.some((t) => k === t.id || k === 'takt:' + t.id))).map(([k, v]) => [k, min(v)]));
  return {
    app: 'Inselmelodie', exportiert: now.toISOString().slice(0, 16),
    minutenGesamt: min(Object.values(s.days).reduce((a, b) => a + b, 0)),
    tage: Object.fromEntries(Object.entries(s.days).sort().map(([k, v]) => [k, min(v)])),
    inseln: isl, sonstiges: extra,
  };
}

/** Die letzten n Tage (ältester zuerst): [{key, label, secs}]. */
export function lastDays(p, n = 7, now = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = dayKey(d);
    out.push({ key, label: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()], secs: p.stats?.days?.[key] || 0 });
  }
  return out;
}
