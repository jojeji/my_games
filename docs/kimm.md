# Hinter der Kimm (zweite Fassung, Probeversion)

Aufbau und Erkundung mit Kopien des eigenen Geistes. Eigene Welt, eigene Figuren, eigener Name (bitte so lassen: keine Namen, Figuren oder Handlung aus Büchern übernehmen). Richtung vom Besitzer gewählt am 23.12.2026: „Aufbau und Erkundung“.

## Warum neu
Urteil des Besitzers zur ersten Fassung (25.12.2026): Kern spannend, aber „absolut lost“, „keine Ahnung, was ich mit den erschlossenen Systemen machen kann, ich lande immer wieder im Hafen“, „es fehlt der Sinn“. Ursache: Je Station gab es genau eine Wahl (Auftrag), gebaut wurde ohne den Spieler, abgerechnet erst in Jahr 120. Der Befehlsverzug per Funk machte das nur schlimmer. Die alte Fassung steht im Git-Verlauf (Commit 1e73d78).

## Regeln
1. **Du bist jede Kopie.** Sterne antippen, dort bauen, sofort. Zeit brauchen Bau und Flüge. Landen schließt ans gemeinsame Erzlager an.
2. **Licht bleibt die Grenze, aber als Vorfreude:** Eine neue Technik entsteht auf der größten Welt und läuft als Ring mit Lichtgeschwindigkeit über die Karte (`has(g, id, star)`). Nie wieder als Befehlssperre einbauen.
3. **Immer ein nächstes Ziel:** Neun Schiffe nach Kalender. `tasks(g)` vergleicht Platz, Nahrung, Gas, Frachter mit dem Bedarf und schlägt den nächsten Schritt vor. Bei den ersten zwei Schiffen steht der Vorschlag offen da, danach nur der Mangel, der Vorschlag hinter „Hilf mir“.
4. **Systeme brauchen einander:** Erz ist gemeinsam, Nahrung und Gas sind Mengen je Jahr und werden von `supply` von selbst verteilt (1 Frachter je Einheit und Sprung). Der Spieler entscheidet, WO er baut, und legt nie Linien.
5. **Mangel hat Folgen, aber keine Todesspirale:** keine Ideen, nach je 5 Jahren ziehen 1.000 Leute weiter, bis es wieder reicht. Das erste Schiff wartet ewig, ein verpasstes lässt 40 Erz da.
6. **Schwerpunkte lohnen sich:** Zwei gleiche Gebäude im System bringen je 1 mehr, ab 6.000 Leuten wird eine Welt zur Stadt (Frachter, Ideen).
7. **Wesen sind Regeln** (Stufe 3, keine Minen, baut eigenmächtig), jede Kopie stellt eine Frage mit bleibender Folge. Ohne Antwort entscheidet sie nach 8 Jahren selbst.
8. **Klopfen:** drei Horchposten (Frachter, Ideen, fremdes Licht), ein letzter Flug, dafür ein zehntes Schiff mit 4.000 Leuten. Senke für das Erz der zweiten Hälfte.
9. **Noch eine Runde:** sechs Himmel (`SKY`, die erste Partie ist immer klar), vier Schwierigkeiten (frei nach Rang 3), nur ein Teil der Techniken je Partie.

## Dateien (`games/kimm`)
`tune.js` alle Zahlen, `data.js` alle Texte, `logic.js` Regeln (DOM-frei, `step` = ein Jahr, Seed im Spielstand), `map.js` Karte, `art.js` gezeichnete Planeten, `ui.js`, `style.css`. Speicher-ID `kimm2` (die Stände der ersten Fassung unter `kimm` bleiben unangetastet, passen aber nicht).
Karte = Bauplan (`TEMPLATE`): Nur Lage, Namen, Himmel und Wesen sind zufällig, damit jede Karte lösbar ist.

## Messungen (Sim, 60 Karten, Himmel gemischt, Leute in Tausend, 24 auf dem Kalender, 28 mit dem zehnten Schiff)
`node tools/sim-kimm.mjs [--seeds N] [--level 0..3] [--sky karg] [--asks] [--best] [--trace [--list]]`

| Spielweise | Ø Leute | schlechteste Karte | Rang 1 / 2 / 3 |
|---|---|---|---|
| folgt nur der Liste | 22,3 | 17 | 100 % / 98 % / 37 % |
| denkt drei Schiffe voraus | 22,9 | 17 | 100 % / 98 % / 48 % |
| baut wahllos | 13,8 | 2 | 87 % / 22 % / 0 % |

- Ränge ab 10, 18 und 24. „list“ tut nur, was die Liste vorschlägt, „plan“ denkt drei Schiffe voraus, „beste Spielweise“ (`--best`, 48 Spielstile je Karte, 12 Karten) kommt im Mittel auf 27,2 und immer auf Rang 3: Die Karten sind lösbar, und über der Liste ist Luft.
- Die Fragen machen einzeln meist unter 1 (Tausend) aus, am stärksten Wrack und Garten. Weiterhin mehr Geschichte als Strategie.
- Am Ende bleiben im Mittel 600 bis 800 Erz übrig.
- Nicht gemessen: Dauer einer Runde bei einem Menschen und ob es Spaß macht.

## Geprüft und eingearbeitet
Das Konzept und die spielbare Fassung wurden je einmal von einem zweiten Agenten zerlegt. Übernommen: keine handgelegten Linien, Landen schließt an, Karte nach Bauplan, Wesen als Regeln, Lichtring, keine toten Vorschläge (Test), Sparliste, Folgen bei Mangel, Klopfen ohne Bauplatz, Himmel und Stufen. Nicht übernommen: Anhalten bei jedem fertigen Bau (die Uhr hält stattdessen, wenn nach einer Pause wieder etwas Nützliches bezahlbar ist).

## Falls es weitergeht
- Fragen, die zwei Kopien betreffen oder später zurückkommen.
- Lange Welt über Wochen statt einzelner Partien (Entscheidung des Besitzers).
- Mehr Karten-Baupläne.
