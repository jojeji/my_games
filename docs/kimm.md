# Hinter der Kimm (Probeversion)

Aufbau und Erkundung mit Kopien des eigenen Geistes. Eigene Welt, eigene Figuren, eigener Name (bitte so lassen: keine Namen, Figuren oder Handlung aus Büchern übernehmen). Richtung vom Besitzer gewählt am 23.12.2026: „Aufbau und Erkundung“. Offen ist, ob daraus ein ganzes Spiel wird.

## Idee
Du bist die Kopie der Leuchtturmwärterin Gesche Brodersen in einer Station namens Hafen. In 120 Jahren kommt eine Arche mit 40.000 Schlafenden vorbei. Bis dahin braucht sie eine Kette von Leuchtfeuern zu einer lebenden Welt mit Häusern.

## Regeln, die das Spiel ausmachen
1. **Licht ist die Grenze.** Meldungen und Funksprüche brauchen ein Jahr je Lichtjahr. Die Karte zeigt nur, was angekommen ist. Auch das Ziel zählt so: Ein Feuer in 12 Lichtjahren muss 12 Jahre vor dem Ende brennen.
2. **Kopien entscheiden selbst.** Sechs Wesen, je ein Vorteil und ein Haken. Sie fragen, warten aber nur so lange, wie es zu ihnen passt. Nah am Hafen führst du, weit draußen zählt, wen du geschickt hast.
3. **Jedes System ist eine eigene Wirtschaft.** Erz bleibt vor Ort, außer es fliegt als Fracht. Jede weitere Sonde derselben Werft wird teurer, deshalb lohnt es sich, Stationen selbst jemanden schicken zu lassen.
4. **Keine Wartezeit, kein Offline-Fortschritt.** Die Uhr läuft nur, solange man spielt, und hält an, wenn etwas zu entscheiden ist. Eine Runde hat ein Ende. Das ist der Unterschied zum Replikator.

## Dateien (`games/kimm`)
`tune.js` Zahlen, `data.js` alle Texte und Inhalte, `logic.js` Regeln (DOM-frei, ein Schritt = ein Jahr, Seed im Spielstand), `map.js` Karte (SVG), `ui.js`, `style.css`. Speicher-ID `kimm`.
`g.sys` ist die Wahrheit vor Ort, `g.known` das, was im Hafen angekommen ist. **Die Oberfläche liest nie `g.sys` außer `g.sys[0]` (Hafen).** `nextJob` ist die Baureihenfolge der Kopien.

## Messungen
`node tools/sim-kimm.mjs [--seeds 200] [--asks]`, 200 Karten je Zeile. Der Bot liest nur, was auch die Oberfläche zeigt. Plätze in Tausend, höchstens 40.

| Spielweise | Ø Plätze | volle 40 |
|---|---|---|
| plant alles | 33,7 | 47 % |
| antwortet absichtlich schlecht | 32,5 | 39 % |
| achtet nicht auf Wesen | 31,6 | 35 % |
| keine Funksprüche an Stationen | 31,8 | 36 % |
| kein Nachschub | 30,7 | 31 % |
| schickt wahllos los | 6,8 | 2 % |

- Die Route ist der große Hebel (Faktor 5). In der ersten Fassung war wahlloses Losschicken genauso gut wie Planen, weil am Ende jeder Stern besetzt war. Steigende Sondenpreise und mehr Sterne haben das behoben.
- **Schwachpunkt:** Die Fragen der Kopien ändern das Ergebnis kaum. Spürbar sind nur die Matten und die zweite Kopie (rund 2 bis 3 Tausend Plätze, wenn alle Kopien gleich entscheiden), die anderen fünf liegen unter 1. Sie tragen bisher die Geschichte, nicht das Spiel.
- Rund 50 Halte je Runde, höchstens 16 Jahre ohne Halt. Etwa jede zweite Frage lässt sich rechtzeitig beantworten.
- Wie lange eine Runde dauert und ob sie Spaß macht, ist nicht gemessen.

## Falls es weitergeht
- Fragen mit Folgen, die sich über Jahrzehnte ziehen und zwei Kopien betreffen.
- Kopien entfremden sich, wenn sie lange nichts von dir hören.
- Zweite Ressource und mehr Gebäude, damit der Ausbau eines Systems mehr als eine Reihenfolge ist.
- Umzug: Du verlegst deinen Hafen und siehst die Welt von dort.
- Mehrere Fahrten mit bleibenden Veränderungen, für die Langzeitmotivation.
