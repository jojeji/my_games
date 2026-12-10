# Pi mal Daumen – Skala-Raten für die Runde (Spezifikation)

Name **Pi mal Daumen** (Arbeitstitel war „Gefühlt“), id `pimaldaumen`, Ordner `games/pimaldaumen/`. Paket 0 + 1 sind umgesetzt, siehe „Umsetzung“ am Ende.
Viertes Spiel, zweites Partyspiel nach Psst!. Vorher `docs/LESSONS.md` lesen, besonders die Abschnitte zu Psst! Mehrspieler.

## Idee in drei Sätzen
Zwischen zwei Polen liegt eine Skala, z. B. *kalt ↔ heiß*. Eine Person sieht heimlich eine Zielposition auf der Skala und sagt laut **einen** Hinweis,
der für sie genau dort liegt. Alle anderen tippen erst geheim, sehen dann die Tipps aller als Punktwolke, streiten darüber und legen sich fest.

## Rahmen (vom Besitzer gesetzt)
1. **Das Spiel findet am Tisch statt, nicht auf dem Display.** Das Handy hält Geheimnisse, gibt den Takt vor und zählt Punkte. Hinweis und Diskussion sind mündlich.
2. **Jeder spielt am eigenen Handy** (Mehrspieler über den Spielraum von Psst!, `workers/psst-room`). Ein Fernseher als „Anzeige“ ist optional.
3. Kein Nachbau eines bestehenden Spiels: Genre-Mechanik ja, aber eigene Dreh-Elemente (Geheimtipp + Punktwolke, Feld mit zwei Achsen),
   eigene Wertung, eigener Name, eigene Pol-Paare. Keine Inhalte aus kommerziellen Spielen übernehmen.

## Folgen, die man kennen muss
- **Braucht durchgehend Internet** (wie Psst! online). Kein Ein-Handy-Modus in Paket 1 (Begründung unten).
- Höchstens **20 Geräte pro Raum** (Worker-Grenze), also 19 Spieler oder 18 Spieler + Anzeige. Sinnvoll sind 3–12.
- Nachrichten bis 16 KB: hier unkritisch (Tipps sind Zahlen).

## Begriffe
Beim Umsetzen als `games/pimaldaumen/GLOSSARY.md` anlegen (Muster `games/psst/GLOSSARY.md`), im Code und UI nur diese Wörter.

| Begriff | Bedeutung | Nicht verwenden |
|---|---|---|
| **Skala** | Strecke von 0 bis 100 zwischen zwei Polen | Spektrum, Regler (das ist das UI-Element) |
| **Pol**, **Pol-Paar** | die beiden Enden einer Skala, z. B. „kalt“ / „heiß“ | Kategorie, Karte |
| **Feld** | zwei Skalen über Kreuz (x und y), Ziel ist ein Punkt | Raster, Koordinatensystem |
| **Ziel** | die geheime Position (Linie: eine Zahl, Feld: zwei) | Lösung |
| **Hinweisgeber** | wer in diesem Zug das Ziel sieht und den Hinweis sagt | Erklärer (das ist Psst!) |
| **Hinweis** | der eine Begriff, den der Hinweisgeber laut sagt | Wort, Tipp |
| **Rater** | alle anderen Spieler im Zug | |
| **Geheimtipp** | der erste Tipp jedes Raters, den niemand sonst sieht, bis alle fest sind | Schätzung |
| **Punktwolke** | Ansicht aller Geheimtipps mit Namen, nach dem Festlegen | Verteilung |
| **Sprecher** | Rater, der im Modus Gemeinsam den gemeinsamen Tipp einstellt (wechselt jeden Zug) | Kapitän |
| **Gemeinsamer Tipp** | der Tipp der Gruppe nach der Diskussion (nur Gemeinsam) | |
| **Nachjustieren** | einmalige Änderung des eigenen Tipps nach der Punktwolke (nur Jeder gegen jeden) | |
| **Auflösung** | Ziel wird gezeigt, Punkte werden vergeben | |
| **Zug** | ein Hinweisgeber, ein Ziel, eine Auflösung | Runde |
| **Runde** | jeder Spieler war genau einmal Hinweisgeber | |
| **Spielform** | Gemeinsam oder Jeder gegen jeden | Modus |
| **Spielfläche** | Linie (eine Skala) oder Feld (zwei Skalen) | |
| **Anzeige** | optionales Gerät (Fernseher, Tablet), das nur öffentlichen Zustand zeigt | TV |
| **Rückblick** | Liste aller Züge am Spielende (Pole, Hinweis, Ziel, Tipps) | |

## Ablauf eines Zugs
Der Takt kommt vom Handy: jede Phase hat eine Uhr (abschaltbar) und einen Ton beim Wechsel (`games/psst/audio.js` wiederverwenden).

| # | Phase | Hinweisgeber sieht | Rater sehen | Anzeige | Ende der Phase |
|---|---|---|---|---|---|
| 1 | **Hinweis** | Pole + Ziel, Knopf „Anderes Pol-Paar“ (1× pro Zug), optional Eingabefeld für den Hinweis, Knopf „Hinweis gesagt“ | Pole, „X denkt nach …“ | Pole, Name des Hinweisgebers | Hinweisgeber tippt „Hinweis gesagt“ (sanfte Uhr 60 s, läuft nur sichtbar ab, erzwingt nichts) |
| 2 | **Geheimtipp** | Ziel + wer schon fest ist (Haken, keine Positionen) | eigener Regler, Knopf „Fest“; wer schon fest ist | wer schon fest ist | alle fest oder Uhr (30 s) abgelaufen; wer den Regler nie bewegt hat, tippt nicht (0 Punkte) |
| 3 | **Punktwolke** | Ziel + Punktwolke | Punktwolke (Punkte mit Farbe + Initialen), eigener Punkt hervorgehoben | Punktwolke groß | – (geht direkt in Phase 4 über, gleiche Ansicht) |
| 4a | **Diskussion** (Gemeinsam) | wie 3, **darf nicht mitreden** (Regel steht auf dem Bildschirm) | Sprecher: gemeinsamer Regler + „Festlegen“; andere: Regler des Sprechers live, nur Ansicht | Punktwolke + Regler live | Sprecher tippt „Festlegen“ (Uhr 60 s als Druck, danach blinkt sie; erzwingt nichts) |
| 4b | **Nachjustieren** (Jeder gegen jeden) | wie 3 | eigener Regler startet am Geheimtipp, „Bleibt“ oder neue Position + „Fest“ | Punktwolke, Haken | alle fest oder Uhr (45 s) |
| 5 | **Auflösung** | alles | Ziel fährt animiert ein, Abstände, Punkte des Zugs, Gesamtstand | wie Rater, groß | Hinweisgeber oder Host tippt „Weiter“ |

**Regeln für den Hinweis** (stehen im Hinweisgeber-Bildschirm und in der Anleitung; die Gruppe wacht, die App prüft nichts):
ein Begriff (Wort, Name, kurzer Ausdruck), keine Zahlen oder Prozente, keine Pol-Wörter oder Teile davon, keine Steigerung der Pole („halb heiß“).
Bei einem Regelverstoß tippt der Hinweisgeber oder Host „Zug ungültig“: keine Punkte, nächster Hinweisgeber.

**Warum der Hinweisgeber in 4a schweigt:** Sonst verrät er das Ziel über Mimik und Einwürfe. Das ist eine Tischregel, die App kann sie nur anzeigen.

**Warum Geheimtipp vor der Punktwolke:** Die Punktwolke ist der Gesprächsstarter („Wieso liegt Tim bei 10?!“). Ohne den geheimen Schritt dominiert,
wer zuerst redet. Das ist das zentrale eigene Element gegenüber dem Genre-Standard (eine Gruppe, ein Regler).

## Spielformen und Wertung

### Punktzonen (Startwerte, im Spieltest justieren, alle in `tune.js`)
Abstand `d` zwischen Tipp und Ziel, Skala 0–100.

| Linie: `|d|` | Feld: euklidisch | Punkte |
|---|---|---|
| ≤ 3 | ≤ 6 | 4 („Volltreffer“) |
| ≤ 8 | ≤ 13 | 3 |
| ≤ 14 | ≤ 21 | 2 |
| ≤ 20 | ≤ 29 | 1 |
| darüber | darüber | 0 |

Ziele werden gleichverteilt aus 3–97 gezogen (Feld: je Achse), mit Seed-RNG (`engine/kit/rng.js`) auf dem Host. Kein Ziel genau auf einem Pol (unlösbar ohne Pol-Wort).
Vor dem Einbau per kleiner Rechnung prüfen: Erwartungswert eines blinden Tipps in der Mitte soll unter 1 Punkt liegen, sonst sind die Zonen zu breit.

### Gemeinsam (kooperativ, Standard, 3–19 Spieler)
- Gewertet wird nur der **gemeinsame Tipp**: Punkte für die Gruppe. Ziel: Rekord pro Spielerzahl und Spielfläche (lokal gespeichert, wie ein Highscore).
- Die Geheimtipps zählen nicht, liefern aber die **Auszeichnungen** am Ende (Spaß, keine Punkte): „Gedankenleser“ (Geheimtipps am nächsten am Ziel),
  „Bester Hinweisgeber“ (höchster Schnitt des gemeinsamen Tipps in seinen Zügen), „Einzelgänger“ (am weitesten von der Gruppe, Mitte der Punktwolke).
- Sprecher = der Rater links vom Hinweisgeber (Reihenfolge der Lobby), wechselt jeden Zug.

### Jeder gegen jeden (3–19 Spieler)
- Jeder Rater bekommt die Zonenpunkte seines **endgültigen** Tipps (nach dem Nachjustieren).
- **Standhaft-Bonus +1**: wer nicht nachjustiert und mit dem Geheimtipp mindestens 3 Punkte holt. Das belohnt Vertrauen ins eigene Gefühl
  und hält die Punktwolke spannend: Nur hinterherlaufen kostet den Bonus.
- **Hinweisgeber** bekommt den Durchschnitt der Rater-Punkte, aufgerundet (0–4). Damit lohnt sich ein ehrlich guter Hinweis.
- Diskussion ist erlaubt und darf taktisch sein (bluffen gehört dazu).

### Teams: nicht in Paket 1
Begründung: Mit Gemeinsam (große Gruppen) und Jeder gegen jeden (kleine Gruppen) ist jede Gruppengröße abgedeckt. Teams verdoppeln die Wartezeit
der Nicht-Aktiven, und die naheliegende Team-Mechanik (Gegner wetten auf eine Richtung) ist genau die des bekannten Vorbilds. Erst wenn der Spieltest danach fragt.

## Spielfläche: Linie und Feld
- **Linie** (Standard): eine Skala, waagerecht, Regler über die volle Breite, Tap-Ziel ≥ 44 px, Ziehen und Tippen auf die Linie setzt den Punkt.
- **Feld** (experimentell, im Spieltest prüfen): zwei Pol-Paare über Kreuz, quadratische Fläche, Ziel ist ein Punkt. Der Hinweis muss beide Achsen treffen
  („billig ↔ teuer“ × „gesund ↔ ungesund“: „Sushi vom Discounter“). Schwerer, und genau deshalb lustig. Wertung euklidisch (Tabelle oben).
  Bedingung für die Paarung: die beiden Pol-Paare haben **verschiedene `dim`** (siehe Inhalt) und sind beide `feld: true`.
- Einstellung in der Lobby: Linie | Feld | Gemischt (jeder dritte Zug Feld).

## Spieldauer und Takt
- Spiellänge = Anzahl Runden (1, 2, 3; Standard 1 bei ≥ 7 Spielern, sonst 2). Jeder ist pro Runde genau einmal Hinweisgeber.
- Ziel pro Zug **2–3 min** (Hinweis 30–60 s, Geheimtipp ≤ 30 s, Diskussion ~60 s, Auflösung ~20 s). 6 Spieler × 2 Runden ≈ 30 min.
- Uhren einzeln abschaltbar (Einstellung „Takt“: entspannt / normal / zügig = Faktor 1,5 / 1 / 0,7). „Entspannt“ ist für Familienrunden mit Kindern.
- Wake Lock in Lobby und Spiel (wie Psst!).

## Lobby, Beitritt, Ausfälle (von Psst! übernehmen)
- Raum erstellen → QR-Code + 5-stelliger Raumcode → Name eingeben → Spieler oder Anzeige. Host spielt selbst mit.
- **Spielkennung beim Beitritt:** Gemeinsamer Worker heißt gemeinsamer Raumcode-Raum. `join` trägt `game: 'pimaldaumen'`, der Host antwortet bei fremder
  Kennung mit `error {code:'wrong-game'}` und der Gast sieht „Dieser Raum ist ein Psst!-Spiel“. Psst! bekommt dieselbe Prüfung (`game` fehlt = Psst!, abwärtskompatibel).
  Der Worker bleibt unverändert.
- Nachzügler treten zwischen zwei Zügen bei und kommen ans Ende der Reihenfolge. Wer geht, fällt aus der Reihenfolge.
- Hinweisgeber offline: nach 20 s bietet der Host „Zug überspringen“ an. Sprecher offline: Sprecher-Rolle geht an den nächsten Rater.
- Reload von Host und Gästen, iOS-Sperrbildschirm, Uhr-Offset: alles wie in LESSONS „Psst! Mehrspieler umgesetzt“.

## Geheimhaltung (harte Regel, mit Test)
- Das **Ziel** steht vor der Auflösung nur in der Ansicht des Hinweisgebers, nie bei Ratern oder der Anzeige, auch nicht auf dem Draht
  (Frames mit dem Ziel nur mit `to` = Client-ID des Hinweisgebers).
- **Geheimtipps** anderer stehen vor der Punktwolke in keiner Ansicht und keinem Frame (auch der Hinweisgeber sieht nur Haken).
  Begründung: Wer früh sieht, wo die anderen liegen, kopiert. Ausnahme: der eigene Tipp.
- Die einzige Stelle, die entscheidet, wer was sieht, ist `views.js` (`buildView(S, id)`), wie bei Psst!.

## Inhalt: Pol-Paare
Das Spiel steht und fällt mit der Qualität der Paare (siehe LESSONS „Kartendaten“: Werkzeug schlägt vor, ein Mensch entscheidet).

**Format** (`games/pimaldaumen/data/pole.js`):
`{ id, links, rechts, dim, feld, tags }`, z. B. `{ id:'temp', links:'kalt', rechts:'heiß', dim:'temperatur', feld:true, tags:['alle'] }`.
- `dim`: die Dimension (Temperatur, Wert, Gefahr …). Zwei Paare mit gleicher `dim` nie im selben Feld und nie in zwei Zügen direkt hintereinander.
- `feld`: eignet sich als Achse im Feld (eindeutig, kurz, wenig Interpretation).
- `tags`: `alle` (familientauglich), `party` (Erwachsene), `ueber-uns` (Pole über die Runde selbst, nur wenn in der Lobby eingeschaltet).

**Kriterien für ein gutes Paar** (jedes Paar muss alle erfüllen, Prüfliste beim Schreiben):
1. **Stufenlos**: Es gibt leicht Dinge bei 30 % und bei 60 %, nicht nur an den Enden. Test: drei Begriffe für 25/50/75 % in 20 s finden.
2. **Eine Achse**: beide Pole sind Gegenteile derselben Eigenschaft (nicht „Hund ↔ Katze“).
3. **Etwas Meinung**: Nicht rein messbar (sonst wird es ein Quiz: „Gewicht in kg“), aber mit festen Ankern, damit Hinweise funktionieren.
4. **Kurz**: je Pol höchstens 3 Wörter, passt bei 360 px nebeneinander.
5. **Verständlich ab ~10 Jahren** für Tag `alle`.
6. **Nicht verletzend**: keine Pole über Personengruppen, Aussehen von Menschen, Herkunft, Politik (Familientisch!). Politik höchstens `party` und abschaltbar.

**Schlechte Beispiele** (Kriterium in Klammern): rund ↔ eckig (1, binär), lebendig ↔ tot (1), Hund ↔ Katze (2), rot ↔ grün (2), schwer ↔ leicht in kg (3, Quiz),
„für Leute mit Geschmack ↔ für Banausen“ (6, zielt auf Menschen).

**Umfang:** Paket 1 mit **≥ 150 Paaren** (davon ≥ 60 `feld`, ≥ 100 `alle`). Bei 2 Runden mit 8 Spielern = 16 Züge; ohne Wiederholung über mehrere Abende braucht es diese Menge.
Wiederholung vermeiden: zuletzt gespielte Paar-IDs lokal speichern (letzte 100), wie die Kartenpakete von Psst!.

**Stichprobe (zur Abnahme der Richtung, nicht endgültig):**

| links | rechts | dim | feld | tags |
|---|---|---|---|---|
| kalt | heiß | temperatur | ja | alle |
| billig | teuer | wert | ja | alle |
| Schnäppchen | Abzocke | wert | nein | alle |
| gesund | ungesund | gesundheit | ja | alle |
| eklig | lecker | geschmack | ja | alle |
| langweilig | spannend | reiz | ja | alle |
| leise | laut | klang | ja | alle |
| harmlos | gefährlich | gefahr | ja | alle |
| altmodisch | modern | zeit | ja | alle |
| kinderleicht | fast unmöglich | schwierigkeit | ja | alle |
| unnötig | unverzichtbar | nutzen | ja | alle |
| entspannend | stressig | stress | ja | alle |
| weich | hart | haptik | ja | alle |
| winzig | riesig | groesse | ja | alle |
| selten | alltäglich | haeufigkeit | ja | alle |
| natürlich | künstlich | natur | ja | alle |
| kurzlebig | für die Ewigkeit | dauer | ja | alle |
| ordentlich | chaotisch | ordnung | ja | alle |
| typisch Sommer | typisch Winter | jahreszeit | nein | alle |
| gehört zum Morgen | gehört zur Nacht | tageszeit | nein | alle |
| Kinderkram | Erwachsenensache | alter | nein | alle |
| Schurke | Held | moral | nein | alle |
| peinlich | cool | image | nein | alle |
| macht einsam | macht gesellig | sozial | nein | alle |
| Pflicht | Vergnügen | motivation | nein | alle |
| schlechte Idee | geniale Idee | qualitaet | nein | alle |
| schlicht | kitschig | stil | nein | alle |
| unterschätzt | überschätzt | ruf | nein | alle |
| unromantisch | romantisch | romantik | nein | party |
| nüchtern betrachtet harmlos | nach drei Bier eine gute Idee | party | nein | party |
| würde ich nie tun | habe ich diese Woche getan | ueber-uns | nein | ueber-uns |
| passt gar nicht zu uns | typisch wir | ueber-uns | nein | ueber-uns |

Offene Inhaltsfrage: Sollen Pole links/rechts zufällig vertauscht werden? Vorschlag **nein** (feste Lesrichtung „wenig → viel“ ist leichter am Tisch).

## Technik

### Unterbau (Paket 0, vor dem Spiel)
Der Psst!-Mehrspieler ist teils allgemein, teils spielspezifisch (geprüft im Code):
- **allgemein**, nach `engine/party/` verschieben: `net.js` (Transport, Reconnect, Uhr-Offset, Raumcode), `client.js` (Gast, `createLocalSession`),
  `qr.js` + `vendor/qrcode.js`, `tests/helpers/memory-room.mjs` bleibt und nutzt das echte `routing.js`. Psst! importiert von dort; alte Pfade nicht als Duplikat behalten.
- **spielspezifisch**, bleibt bei Psst!: `host.js` (Lobby + Spiel vermischt, 675 Zeilen), `views.js`, `mp-views.js`, `mp-ui.js`.
- **Bewusst noch keine allgemeine Host-Bibliothek.** Erst den Host von Pi mal Daumen schreiben, dann gemeinsam Benutztes (Spielerliste, Beitritt per Name,
  Wiederverbinden, Speichern `*:mp-host`, `host-hello`-Sperre beim Laden) herausziehen. Mit zwei echten Nutzern wird die Grenze richtig, mit einem geraten.
- Abnahme Paket 0: alle Psst!-Tests grün, Psst! E2E mit `wrangler dev --local` einmal durchgespielt, `node tools/update-precache.mjs`.

### Dateien `games/pimaldaumen/`
`tune.js` (Zonen, Uhren, Rundenzahl), `data/pole.js`, `logic.js` (DOM-frei: Zustandsmaschine `lobby → zug{hinweis, geheim, wolke, diskussion|nachjustieren, aufloesung} → ende`,
Wertung, Reihenfolge, Seed-RNG), `views.js` (`roleOf`, `buildView`), `host.js`, `mp-ui.js` (Start/Beitritt/Lobby, aus Psst! abgeleitet), `play-view.js`
(Skala/Feld als SVG, Regler, Punktwolke, Auflösungs-Animation), `index.html`, `main.js`, `style.css`, `manifest.webmanifest`, `icons/`, `GLOSSARY.md`.
Kein `engine/kit` (kein Inkrementalspiel), nur `engine/ui/dom.js`, `toast.js`, `modal.js`.

### Nachrichten (Gast → Host), jede mit Rollenprüfung im Host und Test
`join {name, kind, game}`, `pair-swap {ref}`, `hint-done {ref, text?}`, `tip {ref, v}` (Linie: Zahl, Feld: `[x,y]`), `lock {ref}`, `slide {ref, v}` (nur Sprecher, gedrosselt ~8/s),
`commit {ref}`, `void {ref}`, `next {ref}`, `skip {ref}`. `ref` = Zug-ID, damit veraltete Taps ins Leere gehen („erste gültige Aktion gewinnt“, LESSONS).
Live-Regler: der Host verteilt die Sprecher-Position als kleines Frame `{t:'pos', v}` an alle, nicht als volle Ansicht.

### Speichern
Host-Zustand `pimaldaumen:mp-host` (Fortsetzen nach Reload), Rekorde und zuletzt gespielte Paare in `pimaldaumen:local`. Kein `def.version`/Migration nötig, solange es
nur diese zwei Schlüssel gibt; bei Formatänderung trotzdem eine Versionsnummer im Objekt führen.

## Tests (Deploy-Sperre wie bei Psst!)
- `tests/pimaldaumen-logic.test.mjs`: Zonen (Grenzwerte inkl. Feld), Standhaft-Bonus, Hinweisgeber-Schnitt, Reihenfolge (jeder genau einmal pro Runde, n = 3..12),
  Sprecher-Wechsel, Paare (kein gleiches `dim` im Feld oder direkt hintereinander, keine Wiederholung im Spiel), Nachzügler/Abgang, „Zug ungültig“.
- `tests/pimaldaumen-mp.test.mjs` (mit `memory-room`): kompletter Zug mit 4 Geräten + Anzeige, **Ziel und fremde Geheimtipps in keiner Ansicht und keinem Frame** vor der jeweiligen Phase,
  Rollenprüfung jeder Nachricht (`host.intentFrom` liefert false), veraltete `ref`, Host-Reload mitten im Zug, `wrong-game` beim Psst!-Beitritt.
- `tests/pimaldaumen-pole.test.mjs`: Format, eindeutige IDs, Länge der Pole, Mindestmengen je Tag und `feld`, keine doppelten Paare (auch vertauscht).
- Playwright bei 390×844 **und** 360×740: Hinweisgeber, Rater, Sprecher, Anzeige, Auflösung, Feld. Screenshots selbst ansehen.

## Pakete
- **Paket 0 – Unterbau:** `engine/party/` herauslösen, Spielkennung im `join`, Psst! unverändert lauffähig.
- **Paket 1 – Spielbar:** Linie + Feld (experimentell), Gemeinsam + Jeder gegen jeden, Anzeige, Takt-Einstellung, ≥ 150 Pol-Paare, Rückblick + Auszeichnungen,
  Hub-Eintrag in `games.json` mit `status` „beta“ erst nach einem echten Spielabend.
- **Paket 2 – nach dem Spieltest:** Zonen und Uhren justieren, Feld behalten oder streichen, mehr Paare, ggf. Teams, ggf. Ein-Handy-Modus.

## Was im Spieltest gemessen bzw. beobachtet wird
Notizbogen für den ersten Abend (Ergebnisse als Nachtrag in LESSONS.md):
1. Dauer pro Zug (Ziel 2–3 min) und wo es hakt (wartet jemand auf das Handy statt auf die Gruppe?).
2. Wie oft liegt der gemeinsame Tipp in Zone ≥ 3? Unter ~30 % = zu schwer/zu schmale Zonen, über ~70 % = zu leicht.
3. Wird über die Punktwolke tatsächlich gestritten? (Das ist der Kern; wenn nicht, ist der Geheimtipp-Schritt nur Wartezeit.)
4. Feld: lachen oder stöhnen? Wie viele Hinweise treffen beide Achsen?
5. Welche Pol-Paare wurden getauscht („Anderes Pol-Paar“)? Die Tausch-Statistik im Rückblick speichern, schlechte Paare fliegen raus.

## Warum kein Ein-Handy-Modus in Paket 1
Mit einem Handy entfällt der Geheimtipp (alle sehen dasselbe Display), also genau das eigene Element. Übrig bliebe der Genre-Standard.
Wenn er später gewünscht ist (Hütte ohne Netz): Hinweisgeber schaut, gibt das Handy weiter, Gruppe stellt einen Regler ein; ~1 Tag Aufwand, eigener Einstieg.

## Entscheidungen des Besitzers
1. Name: **Pi mal Daumen**.
2. Standard-Spielform **Gemeinsam**, „Jeder gegen jeden“ wählbar.
3. Hinweis **optional eintippen** (Schalter in der Lobby, Standard an).
4. Party-Paare und „Über uns“: Entscheidung an Claude übergeben -> beide in Paket 1, als Schalter in der Lobby, Standard **aus**.

## Umsetzung (Paket 0 + 1)
- **Paket 0:** `engine/party/` = `net.js`, `client.js`, `qr.js` + `vendor/`, `widgets.js`, `audio.js`, `confetti.js` (aus Psst! verschoben, Psst! importiert von dort).
  `join` trägt `game`; ein Host mit anderer Kennung lehnt mit `wrong-game` ab, ein Beitritt ohne Kennung (alter Psst!-Client) wird von Psst! weiter angenommen.
- **Dateien:** `tune.js`, `data/pole.js` (156 Paare, Tags `alle`/`party`/`uns`, `feld`-Eignung), `logic.js`, `views.js`, `host.js`, `store.js`, `scale.js` (Linie/Feld als SVG),
  `play-view.js`, `ui.js` (Start, Beitritt, Lobby, Menü), `help.js` (**Anleitung**, Knopf „So geht’s“ auf dem Startbildschirm und im Menü), `main.js`, `style.css`, `GLOSSARY.md`.
- **Abweichungen von oben:** Die Wolke ist keine eigene Phase: Gemeinsam = `geheim -> diskussion` (Wolke sichtbar), Jeder gegen jeden = `geheim -> nachjustieren`.
  Nachzügler raten sofort mit und geben ab der nächsten Runde Hinweise. Der Sprecher-Regler läuft als `{t:'pos'}`-Frame, die volle Ansicht folgt gedrosselt (350 ms).
- **Hub:** Status `beta` (neu in `hub.js`: spielbar mit Abzeichen „Testversion“), bis ein echter Spielabend gelaufen ist; danach `playable`.
- **Tests:** `tests/pimaldaumen-logic.test.mjs`, `tests/pimaldaumen-mp.test.mjs` (ganzer Zug über das echte `routing.js`, Geheimhaltung in allen Frames, Rollen, `wrong-game`,
  Nachzügler, Host-Reload, Größe der Ansicht < 14 KB bei 18 Spielern). Browser-Durchlauf mit 4 Handys + Anzeige (390×844) und Jeder gegen jeden/Gemischt bis zum Ende (360×740) ohne Konsolenfehler.
