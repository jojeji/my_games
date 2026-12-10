// Pi mal Daumen: alle Zahlen an einer Stelle (Spezifikation docs/pimaldaumen.md).
export const TUNE = {
  // Punktzonen [höchster Abstand, Punkte] auf der Skala 0..100.
  // Geprüft: ein blinder Tipp in die Mitte bringt im Schnitt 0,88 (Linie) bzw. 0,40 (Feld) Punkte,
  // ein Tipp mit ~8 Punkten Streuung je Achse 2,7 Punkte (Linie und Feld gleich schwer).
  zones1: [[3, 4], [7, 3], [12, 2], [18, 1]],
  zones2: [[5, 4], [11, 3], [18, 2], [26, 1]],
  targetMin: 3, // kein Ziel genau auf einem Pol (ohne Pol-Wort nicht lösbar)
  targetMax: 97,
  // Uhren in Sekunden. hart = die Phase endet von selbst, sanft = die Uhr läuft nur sichtbar ab.
  secs: { hinweis: 60, geheim: 30, diskussion: 60, nachjustieren: 45 },
  hard: { hinweis: false, geheim: true, diskussion: false, nachjustieren: true },
  tempo: { entspannt: 1.5, normal: 1, zuegig: 0.7 },
  mixEvery: 3, // Spielfläche "Gemischt": jeder dritte Zug ist ein Feld
  hintMax: 40,
  giverGraceMs: 20000, // Hinweisgeber so lange weg -> der Gastgeber kann den Zug überspringen
  recentPlayedMax: 100, // so viele zuletzt gespielte Pol-Paare merkt sich das Gerät des Gastgebers
  standhaftAt: 3, // Jeder gegen jeden: +1, wer nicht nachjustiert und mit dem Geheimtipp mindestens so viele Punkte holt
};

/** Runden: 1 ab 7 Spielern, sonst 2 (wenn nicht in der Lobby gewählt). */
export const autoRounds = (n) => (n >= 7 ? 1 : 2);
