// Flunkerbecher: alle Zahlen an einer Stelle (Regeln und Begründungen: docs/flunkerbecher.md).
export const TUNE = {
  minPlayers: 2,
  maxPlayers: 12,
  jokerWorth: 2, // Rang eines Gebots auf Joker: so viele andere Würfel ist ein Joker wert
  // Schütteln (m/s², Zeiten in ms)
  shake: {
    hit: 9, // so stark muss sich die Beschleunigung zwischen zwei Messungen ändern, damit ein Würfel anschlägt
    calm: 4, // darunter gilt das Handy als ruhig (über dem Zittern des Vibrationsmotors)
    calmMs: 450, // so lange ruhig nach dem Schütteln: der Becher steht, die Würfel fallen
    minHits: 5, // weniger ist Aufheben oder Weiterreichen, kein Wurf
    gapMs: 45, // Mindestabstand zweier Anschläge
    forgetMs: 1500, // so lange ohne Anschlag: angefangenes Schütteln verfällt
  },
  hold: { minMs: 650, everyMs: 85 }, // Ersatz ohne Sensor: Becher gedrückt halten
  // Ankippen: Winkel zwischen Display und Tischplatte in Grad (0 = liegt flach)
  tilt: { flat: 14, flatMs: 350, open: 30, close: 20 },
  // Flüsterwürfel: so oft Brummen, wie der fremde Würfel Augen zeigt
  whisper: { onMs: 170, offMs: 300 },
  // Herzklopfen: ab einer Chance unter `from` schlägt es, von minBpm bis maxBpm (Chance 0)
  heart: { from: 0.5, minBpm: 60, maxBpm: 150, vibrateMs: 7000 },
  // So viele richtige Tipps bringen einen Geist (einmal pro Spiel) mit `dice` Würfeln zurück; in großen Runden bleibt mehr Zeit, deshalb mehr (Messung: docs)
  ghost: { need: 2, needBig: 3, bigFrom: 6, dice: 1, booMs: 1100 },
  curseMs: 1300, // Pause beim Aufdecken, in der der verfluchte Würfel umspringt
  reveal: { drumMs: 1900, firstMs: 420, stepMs: 330, minStepMs: 130, countMaxMs: 3600, verdictMs: 550 },
};
