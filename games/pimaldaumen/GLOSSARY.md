# Pi mal Daumen

Schätzspiel für Gruppen im selben Raum, jeder am eigenen Handy: Eine Person kennt ein Ziel auf einer Skala zwischen zwei Polen und sagt laut einen Hinweis, die anderen tippen geheim, sehen dann die Punktwolke und legen sich fest. Spezifikation: `docs/pimaldaumen.md`.

## Begriffe

**Skala**:
Strecke von 0 bis 100 zwischen zwei Polen.
_Avoid_: Spektrum, Regler (das ist das UI-Element)

**Pol**, **Pol-Paar**:
die beiden Enden einer Skala, z. B. „kalt“ / „heiß“.
_Avoid_: Kategorie, Karte

**Feld**:
zwei Skalen über Kreuz (x und y), Ziel ist ein Punkt.
_Avoid_: Raster, Koordinatensystem

**Ziel**:
die geheime Position (Linie: eine Zahl, Feld: zwei).
_Avoid_: Lösung

**Hinweisgeber**:
wer in diesem Zug das Ziel sieht und den Hinweis sagt.
_Avoid_: Erklärer (das ist Psst!)

**Hinweis**:
der eine Begriff, den der Hinweisgeber laut sagt.
_Avoid_: Wort, Tipp

**Rater**:
alle anderen Spieler im Zug.

**Geheimtipp**:
der erste Tipp jedes Raters, den niemand sonst sieht, bis alle fest sind.
_Avoid_: Schätzung

**Punktwolke**:
Ansicht aller Geheimtipps mit Namen, nach dem Festlegen.
_Avoid_: Verteilung

**Sprecher**:
Rater, der im Modus Gemeinsam den gemeinsamen Tipp einstellt (wechselt jeden Zug).
_Avoid_: Kapitän

**Gemeinsamer Tipp**:
der Tipp der Gruppe nach der Diskussion (nur Gemeinsam).

**Nachjustieren**:
einmalige Änderung des eigenen Tipps nach der Punktwolke (nur Jeder gegen jeden).

**Auflösung**:
Ziel wird gezeigt, Punkte werden vergeben.

**Zug**:
ein Hinweisgeber, ein Ziel, eine Auflösung.
_Avoid_: Runde

**Runde**:
jeder Spieler war genau einmal Hinweisgeber.

**Spielform**:
Gemeinsam oder Jeder gegen jeden.
_Avoid_: Modus

**Spielfläche**:
Linie (eine Skala) oder Feld (zwei Skalen).

**Anzeige**:
optionales Gerät (Fernseher, Tablet), das nur öffentlichen Zustand zeigt.
_Avoid_: TV

**Rückblick**:
Liste aller Züge am Spielende (Pole, Hinweis, Ziel, Tipps).

**Gemeinsam** / **Jeder gegen jeden**:
Die beiden Spielformen (`form` = `coop` | `ffa`).

**Anzeige**:
Ein Gerät (Fernseher, Tablet), das mitschaut, aber nicht spielt.
_Avoid_: TV-Modus
