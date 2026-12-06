// Tempomodus „Im Takt spielen“ (DOM-frei): jede Note hat einen Zeitpunkt; bewertet wird, wie genau sie kommt.
// Zeiten in Sekunden ab Beginn des ersten Taktes (nach dem Einzählen). Die Oberfläche zieht die Erkennungsverzögerung
// des Mikrofons ab, bevor sie input() ruft (siehe ui.js showTempo, TEMPO.micLatency).

export const TEMPO = {
  countIn: 4, // Schläge Einzählen
  perfect: 0.11, // |Abweichung| bis hier: „Perfekt“
  good: 0.22, // bis hier: „Gut“
  early: 0.3, // so früh darf eine Note kommen
  late: 0.38, // so spät darf sie kommen, danach gilt sie als verpasst
  micLatency: 0.13, // Erkennungsverzögerung des Verfolgers (mit künstlichen Klaviertönen gemessen: 126 ms); die Eingangslatenz des Tablets kommt dazu und ist nicht gemessen
  wrongCost: 0.25, // Abzug je falscher Taste (in Noten-Punkten)
  speeds: [
    { id: 'langsam', name: 'Langsam', bpm: 56 },
    { id: 'mittel', name: 'Mittel', bpm: 72 },
    { id: 'flott', name: 'Flott', bpm: 92 },
  ],
};

/** Zeitpunkt (s) jeder Note bei `bpm`. */
export function noteTimes(notes, bpm) {
  const spb = 60 / bpm;
  let t = 0;
  return notes.map((n) => {
    const at = t;
    t += n.beats * spb;
    return at;
  });
}

/**
 * @param {{midi:number, beats:number}[]} notes
 * @param {{bpm:number}} opt
 */
export function createTempoRun(notes, { bpm }) {
  const times = noteTimes(notes, bpm);
  const spb = 60 / bpm;
  const end = times[times.length - 1] + notes[notes.length - 1].beats * spb;
  // Pausen sind schon „erledigt“; Zeitfenster je Note: nie weiter als bis zur Hälfte des Abstands zum Nachbarton
  const res = notes.map((n) => (n.rest ? { grade: 'rest' } : null));
  const snd = notes.map((n, i) => (n.rest ? -1 : i)).filter((i) => i >= 0);
  const early = notes.map(() => TEMPO.early);
  const late = notes.map(() => TEMPO.late);
  snd.forEach((i, k) => {
    if (k > 0) early[i] = Math.min(TEMPO.early, 0.45 * (times[i] - times[snd[k - 1]]));
    const nxt = k < snd.length - 1 ? times[snd[k + 1]] : end + spb;
    late[i] = Math.min(TEMPO.late, 0.55 * (nxt - times[i]));
  });
  const first = snd.length ? times[snd[0]] : 0;
  let wrong = 0;
  let cursor = 0; // erste noch offene Note
  const advance = () => { while (cursor < notes.length && res[cursor]) cursor++; };
  advance();

  return {
    notes,
    times,
    bpm,
    end,
    get cursor() { return cursor; },
    get wrong() { return wrong; },
    result: (i) => res[i],
    /** die Note, die gerade erwartet wird (für Anzeige und Mikrofon-Kontext) */
    get want() { return cursor < notes.length ? notes[cursor].midi : null; },
    get done() { return cursor >= notes.length; },
    /** Zeit fortschreiben: Noten, deren Fenster vorbei ist, gelten als verpasst. Gibt die neu verpassten Indizes zurück. */
    tick(t) {
      const missed = [];
      for (let i = cursor; i < notes.length && times[i] + late[i] < t; i++) {
        if (!res[i]) { res[i] = { grade: 'missed' }; missed.push(i); }
      }
      advance();
      return missed;
    },
    /**
     * Ein Ton zur Zeit t. Passt er zu einer offenen Note in ihrem Zeitfenster, wird sie bewertet.
     * @returns {{type:'hit', index:number, grade:'perfekt'|'gut'|'knapp', delta:number} | {type:'late'|'early', index:number} | {type:'wrong'} | {type:'ignored'}}
     */
    input(midi, t) {
      for (let i = cursor; i < notes.length && times[i] - early[i] <= t; i++) {
        if (res[i]) continue;
        const d = t - times[i];
        if (d > late[i]) continue;
        if (notes[i].midi !== midi) continue;
        const a = Math.abs(d);
        const grade = a <= TEMPO.perfect ? 'perfekt' : a <= TEMPO.good ? 'gut' : 'knapp';
        res[i] = { grade, delta: d };
        // frühere, noch offene Noten wurden übersprungen
        for (let k = cursor; k < i; k++) if (!res[k]) res[k] = { grade: 'missed' };
        advance();
        return { type: 'hit', index: i, grade, delta: d };
      }
      if (t < first - TEMPO.early) return { type: 'ignored' }; // beim Einzählen zählt nichts
      // richtige Taste, nur außerhalb des Fensters: das ist ein Zeitfehler (schon als verpasst gezählt), kein Fehlgriff
      for (let i = cursor - 1; i >= 0 && times[i] > t - TEMPO.late - spb; i--) {
        if (notes[i].midi === midi && res[i]?.grade === 'missed') return { type: 'late', index: i };
      }
      if (cursor < notes.length && notes[cursor].midi === midi && times[cursor] - spb <= t) return { type: 'early', index: cursor };
      wrong++;
      return { type: 'wrong' };
    },
    summary() {
      const c = { perfekt: 0, gut: 0, knapp: 0, missed: 0 };
      for (const r of res) if (r?.grade !== 'rest') c[r ? r.grade : 'missed']++;
      const pts = c.perfekt + 0.75 * c.gut + 0.4 * c.knapp - TEMPO.wrongCost * wrong;
      const acc = Math.max(0, pts / Math.max(1, snd.length));
      const stars = acc >= 0.85 ? 3 : acc >= 0.6 ? 2 : acc >= 0.3 ? 1 : 0;
      const deltas = res.filter((r) => r && r.delta != null).map((r) => r.delta);
      const mean = deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0;
      return { ...c, wrong, acc, stars, tendency: Math.abs(mean) < 0.06 ? 'genau' : mean < 0 ? 'früh' : 'spät' };
    },
  };
}
