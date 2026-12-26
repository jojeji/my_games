# Flunkerbecher – Würfeln und bluffen, jeder am eigenen Handy

Id `flunkerbecher`, Ordner `games/flunkerbecher/`. Drittes Online-Partyspiel nach Psst! und Pi mal Daumen, derselbe Spielraum-Worker. Begriffe: `games/flunkerbecher/GLOSSARY.md`.
Grundregel ist das alte, freie Bluff-Würfelprinzip (verdeckt würfeln, reihum höher bieten, anzweifeln). Name, Texte, Zeichnungen und die drei Zutaten sind eigen; keine Namen, Spielpläne oder Texte eines Verlagsspiels übernehmen.

## Wünsche des Besitzers
- Jede Person würfelt am eigenen Handy, mit Vibration als Rückmeldung.
- Alle drei Zutaten (Flüsterwürfel, Herzklopfen, Verfluchter Würfel) sind drin und beim Spielstart einzeln einstellbar. Was sich ausschließt, soll gesperrt werden (es schließt sich nichts aus, siehe unten).

## Regeln
- 2–12 Spieler, je 3–6 Würfel (Standard 5). Phasen `wuerfeln -> bieten -> aufdecken`, am Ende `ende`.
- Höher bieten: mehr Würfel (Augenzahl beliebig) oder gleich viele mit höherer Augenzahl. Nur wer dran ist, bietet oder zweifelt an („Geflunkert!“).
- Joker (Standard an): Eins zählt für alles, auf Einsen kann man dann nicht bieten.
- Verlust: ein Würfel (Standard) oder so viele, wie das Gebot danebenlag (mindestens einer). Wer verliert, fängt an; wer als Letzter Würfel hat, gewinnt.

## Zutaten
- **Flüsterwürfel:** einmal pro Runde und Person ein zufälliger fremder Würfel als Brummen (Augenzahl = Zahl der Schläge), ohne Namen und ohne Ton. Darf wiederholt werden, solange die Runde läuft: Verzählen soll nicht am Motor liegen. Ohne Vibration blinkt es. Alle anderen sehen nur 👂.
- **Herzklopfen:** Chance des Gebots aus Zahl der Würfel und Joker-Regel (`bidChance`, exakt binomial), **nie** aus den echten Würfeln. Unter 50 % pocht es, 60 bis 150 Schläge/min; Vibration und Ton nur 7 s nach jedem Gebot, das Bild pocht weiter.
- **Verfluchter Würfel:** pro Runde ein zufälliger Würfel; nur die Person, die ihn hat, sieht ihn (lila, nur unter dem offenen Becher). Beim Aufdecken springt er auf eine andere Zahl, gezählt wird danach.
- **Zusammen:** Kein Ausschluss. Flüstern hat Vorrang vor jeder anderen Vibration (`feel.js PRIO`), sonst wäre es nicht zählbar. Der Flüsterwürfel darf den verfluchten Würfel treffen, der Tipp ist dann beim Aufdecken falsch (Absicht, steht in der Anleitung).

## Haptik: was Browser können (Stand 26.12.2026)
- Android Chrome: `navigator.vibrate`, Muster an/aus, keine Stärke. Stärke wird über die Länge nachgebildet (8–38 ms je Anschlag).
- iPhone: keine Vibration API. Der Trick mit dem versteckten Schalter (`<input type="checkbox" switch>` per Skript klicken) geht seit iOS 26.5 nicht mehr, nur ein echter Tipp auf den Schalter gibt noch einen Impuls. Deshalb Ton und Blinken als Ersatz.
- Bewegungssensor: `DeviceMotionEvent.requestPermission` gibt es auch in Chromium. Erst zuhören, den Knopf nur zeigen, wenn nach 0,7 s nichts kommt.

## Technik
- `tune.js` (alle Zahlen), `logic.js` (pure Zustandsmaschine), `views.js` (**einzige** Stelle für Sichtbarkeit), `host.js` (`GAME_ID`, Rollenprüfung, `ref` = `view.ref`), `sensor.js` (`createShake`, `createTilt` rein; `createMotion` Browser), `feel.js` (Muster rein, Vibration + Ton mit Vorrang), `dice.js` (SVG), `play-view.js`, `ui.js`, `help.js`, `store.js` (Schlüssel `flunkerbecher:*`).
- Nachsehen: Finger auf dem Becher, oder ankippen (öffnet erst, nachdem das Handy flach lag, sonst stünde der Becher in der Hand dauernd offen). Abschaltbar im Menü.
- Was nur eine Person wissen darf, gehört unter den Becher, nie in den sichtbaren Text daneben.
- Verbindung weg: beim Würfeln fallen die Würfel von selbst, beim Bieten kann der Gastgeber die Person herausnehmen (Runde wird neu gewürfelt). Wer während des Spiels dazukommt, schaut bis zum nächsten Spiel zu.

## Geprüft
`tests/flunkerbecher-logic.test.mjs`, `tests/flunkerbecher-mp.test.mjs` (alle Frames auf Geheimnisse). Browser: 3 Handys (390×844, 360×740) + Fernseher über den echten Worker lokal, ganzes Spiel ohne Konsolenfehler, Sensor und Motor nachgestellt.
**Offen, nur an echten Geräten zu klären:** Schwellen in `T.shake` und `T.tilt`, Gefühl der Muster, ob das Flüstern gut zählbar ist. Hub-Status `beta` bis dahin.
