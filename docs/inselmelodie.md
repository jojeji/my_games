# Inselmelodie (Spezifikation)

Sechstes Spiel der Seite, **kein Inkrementalspiel**: ein Klavier-Übungsspiel für ein etwa 10-jähriges Mädchen, das gerade
Notenlesen lernt. Ein Android-Tablet liegt im Querformat auf dem Notenpult eines alten akustischen Klaviers und hört über das
Mikrofon zu. Die Spielerin reist mit einem Papagei über eine Inselkette; jede Insel ist ein Kapitel, auf jeder Insel lernt sie
neue Noten.

id `inselmelodie`, Ordner `games/inselmelodie/`. Begriffe: `games/inselmelodie/GLOSSARY.md` (verbindlich für Code, UI-Texte, Commits).
Architektur der Tonerkennung: `docs/adr/0004-inselmelodie-tonerkennung-per-mikrofon.md`. Bild-Prompt: `docs/inselmelodie-bilder.md`.
`docs/LESSONS.md` gilt für Mobile UI, PWA/Deploy und Arbeitsweise; Prestige, Idle und Story gelten hier nicht.

Entstanden aus einer Befragungsrunde mit dem Besitzer (2026-11-26). Alles unter „Rahmen“ und „Entscheidungen“ ist dort beschlossen.

## Rahmen des Besitzers (nicht verhandelbar)

1. **Ersatz für ein Abo-Lernprogramm, aber kein Nachbau.** Eigenes Konzept, eigene Welt, eigene Texte, keine Namen, Grafiken oder Abläufe
   einer bestehenden App. Kleiner persönlicher Übungsbegleiter statt Komplettkurs mit Hunderten Liedern.
2. **Akustisches Klavier, Erkennung über das Mikrofon.** Kein MIDI. Gerät: Android-Tablet mit Chrome, **Querformat**.
3. **Kein Lehrer.** Die App trägt den Lernweg selbst, inklusive Orientierung auf der Klaviatur, Fingernummern und Notenwerten.
4. **Kindgerecht, farbenfroh, ein durchgehendes Thema** (Inselkette) mit Kapiteln. Sie bedient alles allein.
5. **Kein Druck:** keine strafende Tagesserie, keine Zeitlimits in Stücken, kein Punktabzug im Wartemodus.
6. **Nur gemeinfreie oder frei lizenzierte Musik im Repo** (die Seite ist öffentlich). Melodien in eigener, vereinfachter Fassung setzen,
   nie fremde Arrangements abschreiben.
7. **Daten bleiben auf dem Tablet.** Kein Konto, kein Server, das Mikrofon wird nur lokal ausgewertet, nichts wird aufgenommen.

## Entscheidungen

| Thema | Entscheidung |
|---|---|
| Darstellung | **Echte Noten im Notensystem**, laufen von rechts nach links. Balkenmodus (fallende Balken auf einer Tastatur) später als zusätzlicher Modus. |
| Hilfen | Farbige Notenköpfe (eine Farbe je Tonname), Tonname neben der Note, Fingernummer über der Note, Mini-Tastatur am unteren Rand mit leuchtender Zieltaste, Inseltier als Merkhilfe. Die Hilfen fallen in späteren Kapiteln schrittweise weg. |
| Spielmodus | **Wartemodus** (die Musik wartet auf den richtigen Ton) als Standard. Tempomodus (im Takt spielen) ist das spätere Ziel. |
| Notenwerte | Von Anfang an richtig dargestellt (Viertel, Halbe, Ganze) und kurz erklärt, bewertet wird aber zunächst nur die richtige Taste. |
| Falsche Note | Die gespielte Note erscheint kurz als **Geisternote** an ihrer Stelle im Notensystem, die gesuchte Taste leuchtet unten auf. Kein Fehlerton. |
| Kalibrierung | Einmalig beim ersten Start (unter einer Minute), jederzeit wiederholbar: Sie spielt das Mittel-C, die App merkt sich die Verstimmung. Ist zugleich die Übung „Mittel-C finden“. |
| Ton aus dem Tablet | Beim Spielen in der ersten Fassung **keine Begleitmusik** (das Mikrofon würde sie mithören). „Anhören“ vor dem Stück, Effektklänge und Animationen bei Erfolgen ja. Begleitmusik später als Versuch. |
| Klang | Im Browser synthetisiert (WebAudio, Glockenspiel-/Spieluhr-Charakter). Echte Klavier-Samples mit freier Lizenz erst später. |
| Welt | **Inselkette**: Inselkarte, jede Insel ein Kapitel, je neue Note ein **Inseltier** mit dem Tonnamen als Anfangsbuchstaben. Begleiter ist ein Papagei mit Segelboot, **den die Spielerin beim ersten Start selbst benennt**. |
| Grafik | KI-Bilder des Besitzers (Prompt und Dateiliste in `docs/inselmelodie-bilder.md`, alle 23 Motive geliefert) als WebP in `games/inselmelodie/img/`. SVG nur noch als Ersatz, falls ein Bild fehlt oder nicht lädt (wie die Porträts bei Merlin). |
| Belohnung | 1–3 Sterne je Stück (nach Fehlgriffen; Schwellen nach den ersten Tests), Sammelstücke (Muscheln, Tiere im Inselalbum). Tagesserie nur sanft, nichts geht verloren. |
| Ablauf | Großer Knopf **„Weiter üben“** führt zur nächsten sinnvollen Aufgabe, Inselkarte für freie Wahl daneben. Eine Übungseinheit ~10–15 min, dann „Für heute geschafft“, weiterspielen erlaubt. |
| Notenpult | Tablet 50–70 cm vor ihr: Notensystem ~⅓ der Bildhöhe, Bildschirm bleibt an (Wake Lock), Querformat fest. Beim Spielen keine Hand am Tablet nötig: Start und Weiter über einen gespielten Ton. |
| Spielstand | Nur auf dem Tablet (`engine/save.js`), Export/Import als Sicherung, ein Profil. |
| Moderne Lieder | Erste Fassung nur gemeinfrei, mit bewusst vielen bekannten Klassik-Häppchen. Später **„Eigene Lieder“**: Eingabe oder Notendatei-Import (MusicXML), gespeichert nur auf dem Tablet, nie im Repo. |

## Lernweg (erste Fassung = Inseln 0–3)

Jede Insel: neue Note(n) kennenlernen (Tier, Lage im Notensystem, Taste) → **Notenspiel** → 2–4 kurze **Stücke** mit genau diesen Noten.
Eine Note gleichzeitig, rechte Hand, Violinschlüssel. Zwei gleichzeitige Töne erst, wenn sie am echten Klavier erprobt sind.

| Insel | Inhalt | Inseltiere |
|---|---|---|
| 0 Orientierung | Klaviatur (Zweier-/Dreiergruppen der schwarzen Tasten), **Mittel-C finden** (= Kalibrierung), Fingernummern 1–5, Haltung (Bild) | Papagei |
| 1 | C D E (Finger 1–3), Viertel und Halbe | Chamäleon, Delfin, Eule |
| 2 | F G (Fünftonraum C), Ganze, Pause | Flamingo, Gecko |
| 3 | A H C' | Affe, Hummer, Clownfisch |
| später 4 | Bassschlüssel, linke Hand (C3–C4) | |
| später 5 | beide Hände abwechselnd | |
| später 6 | einfache Zweistimmigkeit, Tempomodus | |

Die Tier-Merkhilfe wird mit den anderen Hilfen ausgeblendet (sonst wird sie zum Umweg „erst Tier, dann Note“).

### Stücke (Entwurf, der Besitzer streicht und ergänzt)

Alle Melodien vor dem Setzen am Original prüfen (Tonumfang, gemeinfrei). Jede Insel bekommt außerdem eigene kleine Übungsstücke mit Inselnamen.

| Insel | Stück | Hinweis |
|---|---|---|
| 1 | nur eigene Übungsstücke | bekannte Lieder mit nur C D E gibt es kaum |
| 2 | „Hänschen klein“, „Kuckuck, Kuckuck“, „Ode an die Freude“ (Beethoven), „Jingle Bells“ (Refrain) | Fünftonraum C bis G |
| 3 | „Alle meine Entchen“, „Morgen kommt der Weihnachtsmann“, Brahms' Wiegenlied („Guten Abend, gut' Nacht“) | braucht A, H, C' |
| später | „Happy Birthday“ (in der EU seit 2017 gemeinfrei), „Für Elise“ (Anfang), „In der Halle des Bergkönigs“, „The Entertainer“ (Joplin), Cancan (Offenbach), Nussknacker, Habanera („Carmen“), „Summ, summ, summ“ | größerer Tonumfang, Vorzeichen oder linke Hand |

## Ausbaustufen

1. **Machbarkeitsprobe** (umgesetzt, siehe unten): Testseite für die Tonerkennung am echten Klavier. **Ohne erfolgreiche Probe wird nichts weiter gebaut.**
2. **Erste spielbare Fassung**: Inseln 0–3, Kalibrierung, Notenspiel, Wartemodus, 8–12 Stücke, Inselkarte, Sterne, Sammelstücke,
   Effektklänge und Animationen, Begleiter mit eigenem Namen. Hub-Eintrag `status: "soon"` bis zur Abnahme.
3. **Später**: Bassschlüssel und linke Hand, beide Hände, Tempomodus, Balkenmodus, Begleitmusik (Versuch), Klavier-Samples, „Eigene Lieder“.

## Machbarkeitsprobe (Stufe 1)

Seite `games/inselmelodie/probe/` (nicht im Hub, nicht im Precache; direkter Link). Ablauf: Mikrofon starten → Mittel-C 3–4-mal spielen
(Kalibrierung) → Treffertests (Tonleiter, Wiederholungen, „Hänschen klein“, schwarze Tasten, tiefe und hohe Töne für später) →
„Bericht kopieren“ und in den Chat einfügen. Einstellungen (Tor, Mindest-Klarheit, Anschlag-Sprung) sind Schieberegler, damit ein
Fehlbild sofort eingeordnet werden kann.

**Abnahme (am echten Klavier, Tablet auf dem Notenpult, normal gespielt):**
- Tonleiter und „Hänschen klein“: ≥ 95 % richtig, höchstens 1 Falschmeldung je Durchgang, keine verpasste Note, die nach normalem Anschlag nicht kam.
- Wiederholte gleiche Töne werden einzeln gemeldet.
- Gefühlte Verzögerung stört nicht (gemessen bei künstlichen Tönen: ~0,13 s nach dem Anschlag).
- Leise gespielte Töne werden erkannt, Sprechen im Raum erzeugt keine Notenmeldungen (bzw. selten genug, um im Wartemodus nicht zu stören).

### Gemessen (künstliche Klaviertöne, `tests/inselmelodie-pitch.test.mjs`, Browser mit Testdatei statt Mikrofon)

- C3–C6 ohne Oktavfehler, auch mit fast fehlendem Grundton (5 % Amplitude); reiner Sinus auf < 1 Cent genau.
- Verstimmung -60 Cent: ohne Kalibrierung jede Note einen Halbton daneben, mit Kalibrierung alle richtig (gemessene Verstimmung -57: die
  gespreizten Obertöne heben die Messung um einige Cent, die Kalibrierung nimmt das mit).
- Gleiche Note mehrfach: einzeln erkannt bis 0,2 s Abstand, bei 0,15 s verschmelzen die Anschläge (für den Wartemodus unkritisch).
- Meldung ~126 ms nach dem Anschlag (Fenster 2048 Werte + 2 stabile Fenster).
- Chromium (Desktop): 1,2 ms Rechenzeit je Fenster bei 60 Fenstern/s; Kalibrierung auf 3 Cent genau, danach alle Noten bei 1–2 Cent.
- **Noch nicht gemessen: echtes Klavier, echtes Tablet-Mikrofon, Raumgeräusche.** Das ist die Aufgabe der Probe.

## Vorschau (2026-11-27): Spielwelt ohne Klavier

Auf Wunsch des Besitzers vor dem Bericht der Mikrofon-Probe gebaut, damit er die Welt sehen und durchklicken kann (er hat selbst kein
Klavier; geübt wird bei der Schwester). Direkter Link `games/inselmelodie/`, **nicht im Hub** (`games.json`) und nicht im Precache.

- **Eingabe „Bildschirm-Tastatur“ (Standard der Vorschau)**: die Mini-Tastatur ist spielbar und klingt (Glockenspiel). Umschalter in den
  Einstellungen auf „Mikrofon (Klavier)“ nutzt `mic.js` (= Probe-Erkennung) mit Kalibrierung „Mittel-C finden“ vor der ersten Aufgabe.
  Im Mikrofon-Modus spielt die App während des Zuhörens keine Töne (ADR 0004); „Anhören“ schaltet die Erkennung so lange stumm.
- **Inhalt**: Inseln 0–3 vollständig (Rundgang, 8 Noten mit Inseltier, 3 Notenspiele, 12 Stücke), Insel 4 „Höhleninsel“ als „bald“.
  Schalter „Alle Inseln offen (Vorschau)“ steht an; ausgeschaltet öffnet eine Insel erst, wenn die vorige geschafft ist.
- **Farben je Tonname** (`music.js NOTE_COLORS`) passen zu den Tieren: C grün, D blau, E orange, F pink, **G gelb** (damit Chamäleon und
  Gecko über die Farbe unterscheidbar sind), A braun, H rot.
- **Fingernummern** nur in der C-Lage (C1 … G5); A, H, hohes C ohne Nummer, bis Lagenwechsel geplant sind (offener Punkt).
- **Notenspiel**: ohne Notennamen und ohne leuchtende Taste (sonst wird abgelesen statt gelesen); die Taste leuchtet erst nach einem Fehlgriff.
- **Sterne**: 0 Fehlgriffe = 3, bis 10 % (mind. 1) = 2, sonst 1. **Sammelstück** je geschaffter Insel (Muschel, Seestern, Schneckenhaus, Truhe).
- Geprüft mit Playwright bei 1280×800 (Ziel), 844×390 und 390×844 (hochkant: Hinweis „quer halten“, nutzbar, aber eng).
- Dateien: `music.js`, `world.js` (alle Inhalte und Sätze des Papageis), `session.js` (Wartemodus, Notenspiel, Fortschritt), `staff.js`
  (SVG-Notenzeile, eigener Violinschlüssel als Linie, da 𝄞 auf Android nicht sicher vorhanden ist), `keyboard.js`, `audio.js`, `mic.js`,
  `ui.js`, `main.js`. Tests: `tests/inselmelodie-world.test.mjs` (u. a. „jedes Stück nutzt nur bis dahin eingeführte Noten“).

## Fassung 2 (2026-11-27): Abenteuerkarte, Führung, Spielgefühl

Rückmeldung des Besitzers zur ersten Vorschau: zu statisch und lieblos, der Papagei überdeckte Text („darf überhaupt nicht
passieren“), nach einer geschafften Insel fehlte die Führung zur nächsten; gewünscht: verschiebbare Karte mit Pfad, Bootsfahrt,
mehr Energie, Animationen mit Liebe, Prüfung durch spielende Agenten in mehreren Runden. Umgesetzt und in drei Spieltest-Runden
(Sonnet-Agenten spielen per Playwright, Berichte eingearbeitet) geprüft:

- **Karte** (`mapgeo.js` DOM-frei + `map-view.js`): Welt größer als der Bildschirm (quer waagrecht, hochkant senkrecht scrollbar,
  Maus: ziehen + Rad), Seeweg als Catmull-Rom-Kurve durch Wegpunkte, geschaffter Teil gold, Wellen/Felsen/Möwen, ab und zu ein
  springender Delfin. Inselgröße folgt der Bildschirmhöhe, Abstände so, dass sich Inseln nie überlappen (Test). Oben/unten Zonen
  für Kopfleiste und Papagei/Knopf (`padTop/padBottom`), damit Inseln dort nicht liegen.
- **Boot und Hafen**: das Boot liegt im Hafen NEBEN der Insel (nie auf dem Schild, unter der Inselebene), legt beim Fahren ab,
  folgt dem Weg und legt an; Kamera folgt; Tippen aufs Wasser oder „Weiter üben“ beschleunigt die Fahrt.
- **Führung**: Inseln öffnen nacheinander (`allOpen` nur noch unter „Für Erwachsene“). Letzte Aufgabe einer Insel → Ergebnis →
  Sammelstück („Leinen los!“) → Karte → Bootsfahrt → Freischaltung (Schloss springt weg, Insel wird bunt, Funken). `p.revealed`
  merkt sich gezeigte Freischaltungen, `p.boat` den Hafen. Nach allen Inseln einmalige Abschlussfeier (`p.finale`), danach
  „Sterne sammeln“ = Aufgabe mit den wenigsten Sternen (`weakestTask`). Spielstand Version 2 (Migration setzt alte Vorschau-
  Spielstände auf geführt zurück, Sterne bleiben).
- **Insel**: Aufgaben als Trittsteine mit gepunktetem Weg, „Hier weiter“ an der nächsten.
- **Spielen**: Fortschritt als Boot, Serien-Flamme mit Lob alle 5 Treffer, Funken beim Treffer, sanftes Wackeln beim Fehlgriff,
  Vibration (Android, abschaltbar), Abschluss-Welle über alle Noten, Sterne einzeln mit Klang. Fehlgriff = Geisternote (immer nur
  eine), Satz des Papageis erklärt gleiche Note in falscher Oktave („zu hoch, weiter links“). „Anhören“ ist abbrechbar (eine
  Taste stoppt nur, wird nicht gewertet).
- **Notenspiel**: ohne Namen, Fingernummern und leuchtende Taste; jede Note schwimmt von rechts heran (Bläschen, Wellen), darf
  schon beim Heranschwimmen gespielt werden; 16 Noten.
- **Sterne fairer**: gezählt werden Noten mit Fehlgriff, nicht Tastendrücke. Stück: 0 → 3, bis 25 % → 2; Notenspiel: bis 1 → 3,
  bis 30 % → 2. Lob passend zur Fehlgriffzahl, Sätze in Varianten (`LINES` in world.js, reihum).
- **Layout-Regel**: der Papagei hat überall eine eigene Spalte/Zeile. `tools/ui-inselmelodie.cjs` spielt den Ablauf in
  beliebiger Größe durch und meldet verdeckte oder abgeschnittene Texte (geprüft: 1280×800, 1024×600, 844×390, 390×844, 360×740).
- **Album**: Tiere antippbar (Karte mit Note im Notensystem und Ton), Sammelstücke sagen, woher sie stammen.

### Spieltest Runde 3 (eingearbeitet)

- Hochkant verdeckten Blase/Papagei auf der Karte Inselnamen (die Prüfung hatte Karteninhalt unter den Leisten pauschal
  ausgenommen): Fokus jetzt mittig im freien Band zwischen den Leisten, die Blase klappt nach 6 s ein (Tippen auf den Papagei
  zeigt sie wieder), die Prüfung meldet die Insel mit dem Boot (`.island.here`) wieder, wenn eine Leiste sie verdeckt.
- Anlegen: Boot wippt, Spritzer, Vibration; „Weiter üben“ pulsiert nach der Freischaltung; Sätze sagen, was als Nächstes kommt.
- Sammelstück-Feier überlebt Neu laden (`p.collectShow`), Ergebnis-Knöpfe erst nach den Sternen, Fahrten zu besuchten Inseln
  schneller (`travel(id, {fast})`), Zurück nach „Fortschritt löschen“ führt zum Start.
- Notenspiel: drei **Notenfische** (Notenkopf mit Schwanzflosse und Auge, ohne Hals) schwimmen gestaffelt heran.
- Erstes Stück heißt „Lang und kurz“ (C in Vierteln, Halben, Ganzen statt 7× derselbe Wert).

## Fassung 3 (2026-11-27): Höhleninsel und Brückeninsel

Nach „fühlt sich schon gut an, gerne so weiter“ (Besitzer): die nächsten zwei Inseln, ohne neue Technik am Mikrofon
(weiterhin ein Ton gleichzeitig; Akkorde und beide Hände gleichzeitig warten auf den Bericht vom echten Klavier).

- **Notensystem** (`staff.js`): `staffLayout(midis)` wählt Violinschlüssel (nur ab Mittel-C), Bassschlüssel (nur darunter) oder
  beide Zeilen (Klaviersystem, Höhe 560 statt 400). `clefFor`: Mittel-C gehört zur rechten Hand (oben). Bassschlüssel als
  gezeichneter F-Schlüssel (Punkt + Bogen + zwei Punkte um die F-Linie). Hilfslinien allgemein über die Stufe relativ zur untersten Linie.
- **Fingersatz** (`music.js fingerOf`): rechts C4..G4 = 1..5, links C3..G3 = 5..1. Stücke ab der Höhle bleiben in diesen
  Fünf-Finger-Lagen (Test).
- **Höhleninsel**: Rundgang „Die linke Hand“ (Bassschlüssel, gespiegelte Hand, tiefes C), Lernen C3/D3/E3 → Notenspiel → „Tropfen“ →
  F3/G3 → Notenspiel → „Höhlenecho“, „Hänschen klein (links)“, „Ode an die Freude (links)“. Tierkarten der tiefen Töne mit eigenen
  Texten zur Lage im Bassschlüssel (gleiches Tier wie oben, nicht doppelt im Album).
- **Brückeninsel**: Rundgang „Zwei Zeilen, zwei Hände“, Notenspiel über beide Zeilen, „Wellenschaukel“, „Frage und Antwort“,
  „Hänschen klein mit Echo“, „Ode an die Freude (zwei Hände)“: die Melodie wandert zwischen den Händen, nie beide zugleich.
- **Karte**: 6 Inseln (`mapgeo.js`, `L` 3450); Sammelstücke Höhlenkristall und Kompass; Abschlussfeier nach der Brückeninsel
  (`p.finale` = Anzahl Inseln bei der letzten Feier: kommen Inseln dazu, gibt es am neuen Ende wieder eine Feier).
- **Bilder**: Brückeninsel, Kristall, Kompass (seit 2026-12-23 echt, Prompt in `docs/inselmelodie-bilder.md` „Nachlieferung“).
- Spieltest (Sonnet-Agent, beide Inseln komplett): Musik, Notenlage, Fingersätze und Tierkarten korrekt. Eingearbeitet: Abschluss-
  feier in 3×2 (sechs Sammelstücke), Rundgang „sieben weiße Tasten“ statt „acht“ und Legendenfarben, neue Karte „Das Mittel-C wohnt
  dazwischen“ (`layout: 'grand'` erzwingt das Klaviersystem), Finger der linken Hand unter der Bass-Zeile, kürzere Notenspiel-Titel,
  hochkant: Klaviersystem höher (42vh) und Tastatur mit mindestens 44 px je weißer Taste, scrollt zur gesuchten Taste.

## Hintergrundgeräusche (2026-11-27, Rückmeldung vom echten Klavier)

Besitzer: „Im Mikrofonmodus funktioniert es im ersten Anlauf schon ganz gut. Wenn im Hintergrund Leute erzählen, trifft er oft
falsche Töne.“ Nachgestellt mit künstlicher Sprache (`tests/helpers/piano-synth.mjs speech()`: stimmhafte Silben mit gleitender
Tonhöhe, Vokal-Formanten, Silbenrhythmus, Zischlaute; Männer 90–170 Hz, Frauen 170–260 Hz, Kinder 240–400 Hz).

`tracker.js` hat jetzt vier Filter, `mic.setContext({want, lo, hi})` liefert dem Verfolger den Spielkontext (gesuchte Note,
Tastenbereich der Insel; Lernen und Spielen setzen ihn bei jedem Zielwechsel, Kalibrierung und Probe laufen ohne Kontext):
1. **Tonhöhe steht still**: alle Fenster eines Kandidaten innerhalb 15 Cent (`jitterCents`); Sprache gleitet.
2. **Tastenbereich**: mit Kontext nur Töne im Bereich der Insel ± 2 Halbtöne (`rangePad`).
3. **Stimmung**: mit Kontext muss eine FALSCHE Note innerhalb 30 Cent der kalibrierten Stimmung liegen (`tuneCents`). Bewusst nicht
   für die gesuchte Note: ein einzelner schief gestimmter Ton eines alten Klaviers darf das Spiel nie blockieren.
4. **Falsche Noten brauchen mehr Beweise**: deutlicher Anschlag, 6 stabile Fenster (`strictFrames`, ~100 ms), Klarheit ≥ 0,9 in
   allen Fenstern, Tonhöhe auf 10 Cent ruhig (`strictJitter`). Die gesuchte Note wird so schnell angenommen wie vorher.

Gemessen (synthetisch, je 20 s Dauergerede, Spiel wartet auf C4, Insel C4–C5; Fehlgriffe pro Minute):

| Stimmen | vorher | strictFrames 4 | **strictFrames 6 (gewählt)** |
|---|---|---|---|
| Männer | 97 | 0 | **0** |
| Frauen | 104 | 1,9 | **0** |
| Kinder | 110 | 7,9 | **0,8** |

„Hänschen klein“ mit Gerede darunter: alle Noten erkannt (65/65), echte Fehlgriffe am Klavier weiter alle gemeldet. Probiert und
verworfen: „falsche Note muss abklingen“ (keine messbare Wirkung). Browser-Probe mit WAV statt Mikrofon (zwei Stimmen reden
durch das Stück): 3 Sterne, alle Noten auf Anhieb. **Nicht gemessen: echte Sprache im echten Raum** – Grenzen der Nachbildung:
gesungene Töne oder ein Kind, das die Melodie mitsummt, sehen für die Erkennung aus wie Töne und werden weiter gemeldet.
Nebenbei behoben: die Mikrofon-Schleife plante sich nach `stop()` (am Stückende) noch einmal ein.

## Fassung 4 (2026-11-28): App, Meine Lieder, Üben wo es hakt, Im Takt

- **Als App + offline:** Hub-Eintrag `playable` in `games.json`, eigenes Manifest (quer), alle Dateien im Precache von `sw.js`. Auf dem Tablet: Chrome -> Menü -> „App installieren“ bzw. „Zum Startbildschirm“. Danach läuft es ohne Netz.
- **Sicherung:** Einstellungen -> Für Erwachsene -> „Sicherung kopieren / einspielen“ (Text mit Fortschritt, Papagei und eigenen Liedern). Spielstände liegen nur im Browser des Tablets; Browserdaten löschen = alles weg.
- **Meine Lieder** (`songcode.js`, Knopf oben auf der Karte): eigene Lieder liegen NUR im Spielstand (`p.myLieder`), nie im Repo. Zwei Wege: „Selbst eintippen“ (Bildschirm-Tastatur, Notenwerte Viertel/Halbe/Ganze, Taktstrich, Rückgängig) oder „Liedcode einfügen“. Liedcode-Format (für Claude, nachsichtig):
  ```
  LIED: Titel
  G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4
  ```
  Oktave fehlt = wie davor (Start 4), `:n` = Viertel (1–4), `|` Takt, deutsche Vorzeichen (Cis Dis Fis Gis Ais / Des Es Ges As B), Pausen `P`/`-` werden übersprungen. Vorzeichen werden im Notensystem gezeichnet (♯/♭). Sterne im Wartemodus und im Takt werden je Lied gespeichert.
- **Üben, wo es hakt** (`stats.js`): je Note Treffer auf Anhieb und Zögerzeit (> 2,5 s zählt als unsicher), „Sicherheit“ mit vorsichtigem Startwert. Das Notenspiel bringt unsichere Noten öfter (Gewicht 1–4, jede Note mindestens einmal, nie zweimal hintereinander). Übungsübersicht für Eltern: Minuten der letzten 7 Tage, Sicherheit je gelernter Note, „Extrarunde“ mit den schwächsten Noten (zählt nicht für den Fortschritt). Übungszeit zählt nur, wenn in den letzten 45 s gespielt wurde.
- **Im Takt spielen** (`tempo.js`, `ui.js showTempo`): für jedes schon geschaffte Stück (Knopf auf der Inselseite, im Ergebnis, in Meine Lieder). Langsam 56 / Mittel 72 / Flott 92 Schläge pro Minute, 4 Schläge Einzählen mit Lichtpunkten (Klick nur bei Bildschirm-Tastatur; mit Mikrofon kein Ton aus dem Tablet, ADR 0004). Die leuchtende Note folgt der Zeit. Bewertung je Note: perfekt ≤ 110 ms, gut ≤ 220 ms, knapp bis 300 ms zu früh bzw. 380 ms zu spät, danach verpasst; falsche Töne kosten 0,25 Punkte, halten aber nichts an. Sterne: ≥ 85 % / 60 % / 30 %. Tipp nach dem Lauf: eher früh / eher spät (mittlere Abweichung > 60 ms). Die Note leuchtet genau auf ihrem Schlag auf (nicht schon zu Beginn ihres Fensters, sonst gibt „spiel, wenn sie leuchtet“ nur „knapp“). Die richtige Taste außerhalb des Fensters ist „zu spät“/„zu früh“, kein Fehlgriff.
  - **Mikrofon-Verzögerung:** der Verfolger meldet einen Anschlag mit künstlichen Klaviertönen 126 ms nach Beginn (gemessen); `TEMPO.micLatency` 0,13 s wird abgezogen. Die Eingangslatenz des Tablets selbst ist NICHT gemessen (Android typisch einige zehn ms, je Gerät verschieden). Wenn die Bewertung am echten Klavier dauernd „zu spät“ sagt: `micLatency` erhöhen (oder später eine Einmess-Funktion „im Takt klopfen“).
  - Bewusst weggelassen: Abstand der Noten proportional zur Zeit, laufendes Notenband, Pausen, Achtel (es gibt in den Stücken keine).
- **Spieltest (Sonnet-Agent) eingearbeitet:** unlesbares Sicherungsfeld (dunkler Modus der Engine), Liedcode mit Fehlern nur nach Rückfrage speichern, geänderte Noten setzen die Sterne eines Liedes zurück, zu spät gespielte richtige Töne zählten doppelt (verpasst + daneben), Tipp „stell auf Langsam“ auf Langsam, Licht sprang 0,3 s zu früh, „Für Erwachsene“ ohne Aufklapp-Zeichen, Kopieren ohne Rückmeldung, Übungsübersicht zeigte bei ungeübten Noten 80 %-Balken und bot eine Extra-Runde ohne Daten an (jetzt erst ab 3 Versuchen je Note), Schalter 44 px hoch, größere Taktpunkte. Offen (bewusst): Recorder fragt beim Verlassen nicht nach, Sterne gelten unabhängig von der Geschwindigkeit (die Geschwindigkeit steht im Ergebnis).
- Tests: `tests/inselmelodie-stats|songcode|tempo.test.mjs`. Browser geprüft (Playwright, 1280×800, 844×390, 390×844): Tempolauf genau / 150 ms spät / 200 ms früh, Meine Lieder (Eintippen, Code, Spielen, Sicherung hin und zurück), Layout-Prüfung an fünf Größen ohne Befund. Am echten Tablet und Klavier noch nicht geprüft.

## Fassung 5 (2026-11-28): Inseln 6–8 – obere Lage, B, Fis

Weiter einstimmig, Wartemodus. Jede Insel hat eine eigene **Handlage** der rechten Hand (`island.pos`, `music.js POSITIONS`, `fingerOf(midi, pos)`), die Fingernummern folgen ihr.

| Insel | Neu | Lage | Stücke |
|---|---|---|---|
| 6 Wolkeninsel | D5 E5 F5 G5 (dieselben Tiere wie unten), erster Lagenwechsel, „Unten oder oben?“ | C5 | Wolkenleiter, Bis zum Gipfel, Echo vom Berg (eigene), Hänschen klein (oben), Zum Geburtstag (Melodie gemeinfrei, Rhythmus vereinfacht: nicht im Takt-Modus, `noTempo`) |
| 7 Blumeninsel | erste schwarze Taste **B** (♭), „B oder H?“ | F4 | Bienentanz, Summen und Brummen (eigene), Alle meine Entchen / Hänschen klein / Ode an die Freude in F |
| 8 Korallenriff | **Fis** (♯), „F oder Fis?“ (Dur/Moll hören) | D4 | Fischreigen, Fröhlich und traurig (eigene), Hänschen klein / Ode an die Freude in D |

- Bekannte Lieder in neuer Tonart sind Absicht: Sie kennt die Melodie, neu ist nur die schwarze Taste.
- Vorzeichen stehen an jeder Note (keine Tonart-Vorzeichnung): einfacher zu lesen; die Vorzeichnung kommt später.
- Notenfarben Fis türkis (Fisch), B lila (Biene). Schwarze Zieltasten leuchten in der Notenfarbe.
- Bilder: seit 2026-12-23 echt, Prompt in `docs/inselmelodie-bilder.md` „Nachlieferung 2“.
- Tests: `tests/inselmelodie-world.test.mjs` (Lagen, Vorzeichen, Reihenfolge der Noten). Browser: Inseln 6–8 durchgeklickt (1280×800, 390×844), Layout-Prüfung fünf Größen ohne Befund.

## Tagesaufgaben (2026-11-28)

Wunsch des Besitzers: tägliche Aufgaben wie bei Duolingo, passend zum Lernstand. `daily.js` (DOM-frei), Knopf mit Kalender und „n/3“ oben auf der Karte, Bildschirm „Tagesaufgaben“.

- **Drei Aufgaben je Kalendertag**, fest aus dem Datum gewürfelt (gleich bei jedem Öffnen). Die erste treibt den Lernweg („Mach den nächsten Schritt auf deiner Insel“), sind alle Inseln geschafft: „Hol mehr Sterne bei …“. Die anderen zwei aus dem, was zum Stand passt:
  Stücke spielen (2, später 3), Sterne verbessern, eine Note N-mal treffen (die unsicherste schon geübte Note aus `stats.js`, sonst eine der zuletzt gelernten), Tagesübung, Notenspiel mit ≥ 2 Sternen, ein Stück im Takt (erst ab 8 Aufgaben und einem Takt-fähigen Stück), eigenes Lied (nur mit eigenen Liedern), Übungszeit (3/5/8 Minuten je Stand; nur als Lückenfüller).
  Eine Anfängerin bekommt nur „nächster Schritt“ und „3 Minuten üben“.
- **Tagesübung:** 12 Noten im Notenspiel, gelernte Noten im Tastenbereich der Insel, auf der das Boot liegt (höchstens 8, die unsichersten), unsichere Noten kommen öfter. Zählt nicht für den Inselfortschritt.
- **Tagesschatz** bei allen drei Aufgaben. **Keine Serie, die reißt** (Rahmen „keine bestrafende Serie“): die Wochenleiste zeigt Tage mit Schatz, dazu „Ein Tag Pause ist kein Problem“.
- **Meldungen** („Tagesaufgabe geschafft“) liegen nie über Noten oder Text: während des Spiels warten sie und erscheinen als Zeile im Ergebnisfenster, sonst als Einblendung über der Karte.
- Spielstand: neuer Schlüssel `p.daily {day, quests, days}` (über `mergeDefaults`, keine Migration nötig). Tests `tests/inselmelodie-daily.test.mjs`.

## Liederbuch und Spielwiese (2026-11-29)

- **Liederbuch** (Knopf mit Buch oben auf der Karte, ersetzt dort „Meine Lieder“, das jetzt im Liederbuch steht): alle geschafften Stücke je Insel mit Sternen, „Spielen“ (Wartemodus, Sterne zählen, „Weiter“ führt zurück ins Buch statt zur nächsten Inselaufgabe: `task.fromBook`) und „Im Takt“; darunter die eigenen Lieder.
- **Spielwiese** (oben im Liederbuch, `ui.js showMeadow`): freies Spiel ohne Ziel und Bewertung. Jeder erkannte Ton erscheint als bunte Note (die letzten 6, Notenname, Tier groß daneben, der Papagei nennt Note und Tier); Tastatur passend zum Lernstand (tiefe Oktave erst nach der linken Hand, hohe erst nach der Wolkeninsel). Ein tiefer Ton schaltet auf beide Notenzeilen. „Als Lied speichern“ legt die letzten bis zu 64 Töne als eigenes Lied an und öffnet den Liedcode zum Benennen.
- Mikrofon: Kontext `want: -1` (keine Zielnote): jeder Ton braucht die strengen Regeln (Anschlag, ruhig, klar), damit Gerede nicht zu Noten wird. Nur Einzeltöne; Akkorde zeigt die Spielwiese unzuverlässig an.
- Geprüft im Browser (1280×800, 1024×600, 390×844): Stück aus dem Buch spielen und zurück, Spielwiese mit Kreuz/♭ und Bass, Speichern als Lied.

## Schwebung und Toleranz (2026-11-29, Rückmeldung vom echten Klavier)

Rückmeldung: „E und F werden manchmal nicht richtig getroffen, obwohl wir sie spielen.“ Mit künstlichen Tönen nachgestellt (Skripte im Verlauf, Tests in `tests/inselmelodie-pitch.test.mjs`):

- **Schwebung (Hauptverdacht):** die 2–3 Saiten einer Taste sind bei alten Klavieren nicht gleich gestimmt; der Ton schwillt an und ab. Der Verfolger hielt jedes Anschwellen (×1,6 über dem Minimum der letzten Fenster) für einen neuen Anschlag: ein Saitenchor mit ±8 Cent gab 3 Ereignisse statt 1, mit ±15 Cent 7. Folge im Spiel: bei „E E“ zählt das zweite E von selbst, bei „E F“ wird ein Geister-E als Fehlgriff gezählt.
  **Behoben:** dieselbe Taste zählt, solange sie klingt, nur dann erneut, wenn der Pegel von einem Fenster zum nächsten um `retrigJump` ×1,7 springt (Hammerschlag; Schwebung gemessen höchstens ×1,57). Echte Wiederholungen bleiben erhalten (gleich laut, leiser werdend, legato ohne Lücke); nicht erkannt werden sehr schnelle Wiederholungen mit 0,3 s Abstand ohne Pause (im Wartemodus kein Thema). Abstand zu beiden Seiten ist knapp und nur künstlich gemessen.
- **Verstimmung über 50 Cent:** eine Taste, die (nach der Kalibrierung auf das C) näher am Nachbarton liegt, wurde nie erkannt. **Neue Einstellung „Erkennung: Großzügig“** (Einstellungen, nur im Mikrofon-Modus, `settings.tolerance`, `tracker.js TOLERANCE`): die gesuchte Note zählt bis 75 Cent Abstand und darf in der Tonhöhe 30 statt 15 Cent schwanken; ein sauber gespielter Nachbarton (100 Cent) bleibt ein Fehlgriff.
- Nicht die Ursache (künstlich geprüft): wiederholte Töne bei gleichem oder leiserem Anschlag, schwacher Grundton (Oktavfehler).

## Doppelt gezähltes G und Klavier-Check (2026-11-29)

- **Rückmeldung:** „Ein G einmal gedrückt, hat doppelt gezählt“ (Wellenschaukel/Echo-Stücke: G4 und danach G3, oben und unten). Ursache: beim Ausklingen springt die Tonhöhenerkennung auf einen Teilton (Oktave darunter/darüber); der Verfolger erlaubt Tonwechsel ohne neuen Anschlag (gebundenes Spiel) und meldete die gesuchte G3. **Behoben:** Oktave, Duodezime und Doppeloktave des klingenden Tons zählen nur mit neuem Anschlag (`tracker.js`, Test „Oktavsprung der Erkennung“ schlägt ohne die Korrektur fehl). Künstliche Töne erzeugen den Sprung selbst nicht (nur nach oben mit Schwebung), am echten Klavier ist er bekannt.
- **Klavier-Check** (Einstellungen, Mikrofon-Modus, `pianocheck.js` + `ui.js showPianoCheck`): 21 Tasten (C3–G5 weiß, Fis4, B4) nacheinander anschlagen; je Taste 24 Messfenster (~0,4 s). Ergebnis: Grundstimmung (Median aller Tasten gegen A = 440 Hz) und Abweichung jeder Taste davon (bis 15 Cent grün = normal, Klaviere sind absichtlich leicht gespreizt gestimmt; bis 30 gelb; darüber rot). „Übernehmen“ speichert `p.calib = {offset, done, notes:{midi: Cent}}` (nur Tasten ab 5 Cent), der Verfolger misst jede Taste an ihrer eigenen Stimmung (`noteOffsets`, `pickNote`). Die einfache C-Kalibrierung verschiebt die Einzelwerte mit.
- Browser-Test mit Tondatei statt Mikrofon (ganzes Klavier −30 Cent, E4 +45): Grundstimmung −26 gemessen (Teiltöne heben die Messung um ~4 Cent), E4 +45 rot, alles andere 0–1. **Grenze:** die Anzeige „schwebt“ (〰) beruht auf der Unruhe der Tonhöhe; ein symmetrisch schwebender Saitenchor (±14 Cent) wurde künstlich NICHT erkannt, sie zeigt also nur deutliche Fälle.

## Fassung 6 (2026-12-05): Inseln 9–11 – Tonleiter, Gehör, Sprünge

Rückmeldung: die Schwester war nach etwa einer Woche am Ende von Insel 8. Neue Fähigkeiten statt mehr vom Gleichen:

| Insel | Neu | Stücke |
|---|---|---|
| 9 Sternenbucht | ganze C-Dur-Tonleiter mit **Daumenuntersatz** (Fingersatz im Stück: `'F4^1'`, `n.finger` hat Vorrang vor der Handlage) | Leiter hinauf/hinab, Auf und ab (eigene), When the Saints, Bruder Jakob, Ode an die Freude ganz (alle drei mit vereinfachtem Rhythmus: `noTempo`) |
| 10 Echoinsel | **Nachspielen nach Gehör**: neue Aufgabenart `echo` (`ui.js showEcho`, `session.js echoMotifs`): 6 Runden, der Papagei spielt ein Motiv (3–4 Töne, meist Schritte, nie zweimal derselbe Ton), nur der erste Ton ist verraten, die anderen Noten erscheinen erst, wenn sie gefunden sind; Hinweis „höher/tiefer“, nach 3 Fehlgriffen leuchtet die Taste. Vorspielen auch bei ausgeschalteten Effekten, Mikrofon währenddessen stumm (ADR 0004). | Ruf und Antwort (eigenes) |
| 11 Sprungfelsen | Schritt und Sprung lesen (Terz, Quinte, Oktave), großes Notenspiel C4–G5 | Froschhüpfer, Quintenhüpfer, Oktavrakete, Sternschnuppe (eigene) |

- Melodien aus dem Gedächtnis gesetzt und am Notenbild geprüft, nicht an einer Quelle; „When the Saints“ und „Bruder Jakob“ beim Anhören in der App gegenprüfen.
- Sammelstücke Sternenfernrohr, Echoglocke, Felsenkrone; Bilder seit 2026-12-23 echt (Prompt: `docs/inselmelodie-bilder.md` „Nachlieferung 3“).
- Tests: `tests/inselmelodie-world.test.mjs` (Fingersatz-Syntax, Echo-Motive). Browser: Karte mit Freischaltung, Tour, Leiter, Echo-Runde bis zum Ergebnis; Layout-Prüfung fünf Größen ohne Befund.

## Meisterschaft, Stufen, Statistik (2026-12-05)

Analyse (Inhalt gezählt): alle 12 Inseln = ~1.300 zu spielende Töne, ein Durchgang ≈ 2–4 Stunden, weil schon 1 Stern weiterführte. Echtes Klavierlernen braucht ein Vielfaches (erstes Jahr grob 100–150 Stunden bei 20–30 min/Tag, Faustwert). Darum Wiederholung statt nur mehr Inseln:

- **Meisterschaft** (`session.js MASTER_STARS` 2, `unmastered`, `islandMastered`, `masteryGate`): die nächste Insel öffnet erst, wenn jedes Stück, Notenspiel und Echo der Insel mindestens 2 Sterne hat. Schon einmal geöffnete Inseln (`p.revealed`) bleiben offen, kein Spielstand wird nachträglich gesperrt. `nextTask` führt nach allen Aufgaben zum schwächsten Stück (`mastery: true`), Karte/Inselseite sagen, was fehlt („Mehr Sterne“), die Freischaltung kann auch bei einer Wiederholung passieren (`record().unlocked` -> „Zur neuen Insel“).
- **Stufen je Stück** (`songStages`): Noten (Wartemodus ≥ 2 Sterne), Im Takt langsam, Im Takt mittel (je ≥ 2 Sterne, `p.tasks[id].tempoBy[speed]`). Anzeige: drei Punkte unter dem Stein, Abzeichen im Liederbuch, „Neues Abzeichen“ im Takt-Ergebnis; „Im Takt“ wählt die erste offene Stufe als Geschwindigkeit. Stücke mit `noTempo` haben nur die erste Stufe. Die Takt-Stufen sind KEINE Hürde (Mikrofon-Verzögerung am Tablet ungemessen).
- **Statistik** (`stats.js addTaskTime/statsReport`, Übungsübersicht „Statistik kopieren“): Minuten je Tag, je Insel und je Aufgabe (Takt getrennt als `takt:<id>`, Spielwiese), Sterne, Versuche, Takt-Stufen; ohne Namen, nur lokal, verlässt das Gerät nur beim Kopieren (Entscheidung des Besitzers: kein Server, keine Cloudflare-Messung).
- Tests `tests/inselmelodie-mastery.test.mjs`.

## Vom Blatt spielen (2026-12-05)

`sightread.js` (DOM-frei), Karte im Liederbuch: jeden Tag drei neue Stücke (Seed = Datum + Notenvorrat), „Noch ein neues Stück“ liefert beliebig viele weitere. Notenvorrat = gelernte Noten im Bereich der Insel, auf der das Boot morgens liegt (für den ganzen Tag fest, `p.sight.isl`), in der Handlage der Insel, höchstens 8. Stück = 4 Takte (ab 10 gelernten Noten 6), Rhythmus aus Viertel/Halben/Ganzen, Anfang und Schluss auf dem tiefsten Ton, meist Schritte, manchmal Terz/Sprung, rechtzeitige Rückkehr zum Grundton. Sterne je Stück in `p.sight.stars` (zählen nicht für Inseln). Tagesaufgabe „Spiel 2 neue Stücke vom Blatt“ (ab 5 gelernten Noten). Tests `tests/inselmelodie-sight.test.mjs`.

## Spielzeit-Messung (Sonnet-Agent, 2026-12-05) und Korrekturen

Agent spielte alle 12 Inseln im Browser durch (perfekte Töne) und rechnete mit einem Kind-Modell hoch (1,2 s je Ton, frisch gelernte Note 2,5 s, 6 % Fehlgriffe, Rundgang 15 s/Karte, Übergänge 8 s, Takt 2 Versuche je Stufe; Skripte im Scratchpad, nicht im Repo). **Ergebnis (Schätzung):** Pflichtweg mit Meisterschaft ≈ 62 min (≈ 3 Tage à 20 min), mit allen Takt-Abzeichen ≈ 153 min (≈ 8 Tage), alles 3 Sterne + Takt ≈ 216 min (≈ 11 Tage). Empfindlichkeit: 3 s je Ton und 15 % Fehlgriffe → Pflichtweg 109 min, mit Takt 200 min. Das Tempo des Kindes wirkt stärker als die Fehlerquote; die 2-Sterne-Hürde (≤ 25 % Noten mit Fehlgriff) ist für ein Kind, das gut trifft, fast immer im ersten Versuch geschafft. Dazu kommen Vom-Blatt-Stücke (unbegrenzt) und Tagesübungen. Folgerung: Spielzeit entsteht über Takt-Stufen, Vom Blatt und neue Fähigkeiten, nicht über die Hürde allein.
Korrigiert: (1) Echo zählte Runden mit Fehler, verglich aber mit der Notenzahl → Echos mit 4 Tönen gaben immer 2 Sterne; jetzt zählen Noten mit Fehlgriff wie bei Stücken. (2) Wer eine Insel einmal durchspielt, ohne überall 2 Sterne zu haben, bekam „Insel geschafft! Leinen los!“ und dann eine gesperrte Insel; jetzt „Alles einmal gespielt!“, das Sammelstück, die fehlenden Stücke und „Weiter üben“ zur Inselseite.

## Festigen über Tage (2026-12-06)

Besitzer-Entscheidung: nur Abzeichen, keine Sperre. `record()` merkt sich die Tage, an denen ein Stück mindestens 2 Sterne bekam (`p.tasks[id].days`, ein Eintrag je Tag); nach `FEST_DAYS` (3) Tagen ist es „Gefestigt“ (zweite Stufe in `songStages`). `reviewList` = gut gespielte Stücke, die heute noch keinen guten Tag hatten und noch nicht gefestigt sind, plus gefestigte, deren letzter guter Tag über 14 Tage zurückliegt („auffrischen“); Liederbuch-Karte „Heute festigen“ (bis 6, älteste zuerst), Ergebniszeile „Guter Tag n von 3“ bzw. „Neues Abzeichen: Gefestigt“, Tagesaufgabe „Festige 2 Stücke“. Nebenbei behoben: `record()` überschrieb den Eintrag und verlor dabei die Takt-Abzeichen, sobald ein Stück im Wartemodus wiederholt wurde.

## Buchten: Zusatzlieder aus Wikipedia-Notensatz (2026-12-06)

- **Quelle:** Lieder-Artikel der deutschen und englischen Wikipedia enthalten den Notensatz als LilyPond (`<score>`). `tools/lily-inselmelodie.mjs` liest daraus die Melodiestimme (relativ/absolut, deutsch/nederlands, Akkorde = höchster Ton, Haltebögen zusammengezogen, Wiederholungen, Variablen), `tools/repertoire-inselmelodie.mjs` holt die Artikel (Netz: eigene Umgebung „my_games“ mit de/en.wikipedia.org, Cache im Temp-Ordner), ordnet jedes Lied per Transposition der **frühesten Insel** zu, deren gelernte Noten und Tastatur es abdecken, setzt Taktstriche nach `\time`/`\partial` und rundet die Dauern für den Wartemodus auf ganze Viertel (`noTempo`, wenn das den Rhythmus verändert). Ergebnis: `games/inselmelodie/repertoire.js` (ERZEUGT, mit Quelle je Lied). Nur gemeinfreie Melodien (Volks-, Kinder-, Weihnachtslieder, Komponisten vor 1900); übernommen werden nur Tonhöhen und Dauern.
- **Stand:** 38 Lieder (z. B. Kuckuck, Summ summ summ, Fuchs du hast die Gans gestohlen, Alle Jahre wieder, Twinkle Twinkle, London Bridge, Amazing Grace, O Tannenbaum, Leise rieselt der Schnee, Die Gedanken sind frei, Scarborough Fair); 50 ausgelassen (kein Notensatz im Artikel, Umfang größer als jede Inseltastatur – „Alle Vögel“, „Stille Nacht“, „Frère Jacques“ –, zu lang). Stichproben gegen bekannte Melodien geprüft.
- **Im Spiel:** `island.bucht` (world.js), `findTask` findet sie, Knopf „Bucht: n Lieder“ auf der Inselseite (öffnet, wenn alle Inselaufgaben gespielt sind), Bildschirm `showBucht`, Liederbuch, Festigen und Takt wie bei Inselstücken, Tagesaufgabe „Lern ein neues Lied aus einer Bucht“. **Keine Pflicht** für das Weiterkommen. Test: Noten gelernt, im Bereich, Notenwerte, B mit ♭.
- Mehr Lieder: Titel in `LIEDER` (Werkzeug) ergänzen, `node tools/repertoire-inselmelodie.mjs`; ausgelassene mit großem Umfang kommen von selbst dazu, sobald spätere Inseln eine breitere Tastatur haben.

## Rhythmusmeer: Inseln 12–15 (2026-12-06)

Notenschrift: Pausen `P`, `P:2`, `P:0.5`, Achtel `:0.5`, punktierte Viertel `:1.5` (`music.js parseMelody`); Zeichnung in `staff.js` (Viertelpause als Zickzack, halbe Pause liegt auf, ganze hängt, Achtelpause, Fähnchen, Punkt, engere Abstände für Achtel). Wartemodus überspringt Pausen (`createRun`), Takt-Modus zählt sie mit, bewertet sie nicht und macht die Zeitfenster je Note enger, wenn der Nachbarton nah ist (Achtel; doppelt erkannte Anschläge nehmen die nächste gleiche Achtel nicht vorweg).

| Insel | Neu | eigene Stücke | bekannte Lieder im echten Rhythmus (Wikipedia-Notensatz) |
|---|---|---|---|
| 12 Stille Lagune | Pausen | Atem holen, Klopfen und lauschen, Halbe Stille, Ruf in die Lagune | – (kein Lied hat nur Pausen als Neues) |
| 13 Kolibriinsel | Achtel | Kolibriflügel, Trippelschritte, Lang und schnell | Summ summ summ, Grün grün grün, Häschen in der Grube, Lasst uns froh und munter sein (+3 Bucht) |
| 14 Walzerinsel | 3/4-Takt, Auftakt | Wiegewalzer, Karussell, Anlauf | Kuckuck, Schneeflöckchen, Kommt ein Vogel geflogen, Es tönen die Lieder (+2) |
| 15 Trommelinsel | punktierte Viertel | Hüpfender Ball, Galopp, Trommelmarsch | Michael Row, Alle Jahre wieder, Row Row Row, Pop Goes the Weasel (+8) |

- **Takt-Pflicht** (`island.tempoGate`, `session.js needsTempo`): ein Stück zählt für die Meisterschaft erst mit ≥ 2 Sternen im Wartemodus UND „Im Takt langsam“ ≥ 2; der Trittstein öffnet nach dem Wartemodus direkt den Takt-Modus. Ohne Zeit ergibt Rhythmus keinen Sinn; die Mikrofon-Verzögerung des Tablets ist weiter ungemessen (siehe Tempo-Abschnitt).
- Zuordnung der Lieder: `tools/repertoire-inselmelodie.mjs` (Export `RHYTHM`): Lied im echten Rhythmus, wenn alle Werte darstellbar sind (Noten 0,5/1/1,5/2/3/4, Pausen 0,5/1/2/4), nach dem schwersten Neuen: Punktierung → 15, 3/4 oder Auftakt → 14, Achtel → 13, nur Pausen → 12; Tonart mit Noten bis Insel 11, Tastatur G3–G5, möglichst in der C-Lage; die kürzesten vier werden Aufgaben, der Rest Bucht.
- Bilder: seit 2026-12-23 echt (Lagune, Kolibri, Walzer, Trommel; Sanduhr, Trommel, Spieluhr, Trompete).

## Probe: zwei Töne gleichzeitig (2026-12-06)

Ziel: vor dem Planen von „beide Hände gleichzeitig“ am echten Klavier messen, ob das Mikrofon zwei **bekannte** Töne zusammen erkennt. Kein freies mehrstimmiges Hören: das Spiel weiß immer, welche Töne kommen sollen, und prüft nur, ob jeder davon im Klang steckt.

- **Verfahren** (`chord.js checkChord`, DOM-frei): Fenster 8192 Werte (170 ms bei 48 kHz, eigener `AnalyserNode` in `mic.js grab()`), Goertzel mit Hann-Fenster an den Teiltönen 1–6 jedes Zieltons, ±30 Cent gesucht (Stimmung, gespreizte Obertöne). Gezählt werden nur Teiltöne, die mehr als 120 Cent von jedem Teilton der anderen Zieltöne entfernt sind (sonst leckt der starke Nachbar herein: ein C4 ließ das H4 eines E3 „klingen“). Vergleich mit denselben Frequenzen einen Halbton höher/tiefer (Nachbartasten, außer wo ein anderer Zielton klingt) plus Grundrauschen 1 % des stärksten Teiltons (ohne das reicht bei nur einem prüfbaren Teilton zufälliges Rauschen). Verhältnis ≥ 2 = Ton da.
- **Grenze:** Oktave (und Duodezime) über einem anderen Zielton ist **nicht prüfbar** (alle Teiltöne gehören auch dem tieferen Ton) → `ambiguous`. Für das Spiel heißt das: Oktav-Griffe nicht verlangen oder nur den tieferen Ton prüfen.
- **Messung mit künstlichen Klaviertönen** (`tests/inselmelodie-chord.test.mjs`, 9 Paare, Rauschen 0,004/0,02, linke Hand um 9 dB leiser, Verstimmung ±15 Cent): richtige Paare ≥ 4,8, fehlender/falscher Nachbarton ≤ 0,9; linke Hand 18 dB leiser und spätes Fenster: ≥ 2,5 bzw. ≤ 1,5. Rechenzeit ~20 ms je Prüfung (Node). Browser mit WAV statt Mikrofon (44,1 kHz): 8 von 8 Schritten im ersten Versuch.
- **Probe im Spiel:** Einstellungen → Mikrofon → „Zwei Töne (Probe)“ (`ui.js showChordProbe`): 6 Paare (C+E, C+G, E+G, D+F, tiefes C+E, tiefes G+E) und 2 Gegenproben (nur C → das E darf nicht gehört werden; C+F statt C+E). Anschlag = Pegelsprung (`createOnset`), Prüfung 220–720 ms danach, bis 3 Versuche je Schritt, Geräusche ohne einen der Töne zählen nicht. Am Ende Übersicht und „Ergebnis kopieren“ (nur Messwerte, kein Name, nichts wird gespeichert oder gesendet).
- **Erste Messung am echten Klavier (2026-12-24, Handy-Aufnahme des Besitzers, roh 48 kHz, 9 Griffe):** Schwelle 2 trägt. Einmal nach 220 ms geprüft: 7 von 9. Beide Aussetzer lagen am Zeitpunkt, nicht am Klang: einmal kam das C ~0,3 s nach dem G, einmal löste ein Geräusch vor dem Griff den Anschlag aus.
- **Seitdem mehrmals prüfen** (`createChordCheck`, `CHORD_CHECK`): ab 220 ms nach dem Anschlag, 50 ms Pause zwischen den Prüfungen, bis 720 ms; ein Ton zählt, wenn er 2 Prüfungen in Folge da ist. Dieselbe Aufnahme: 9 von 9. Preis: von 66 abgefragten falschen Griffen (ein Ton 1–2 weiße Tasten daneben) gehen 3 statt 1 durch (E+G als C+G, C+G als A+G und als C+E). Eingestellt und gemessen an derselben kleinen Aufnahme. Das Ergebnis zum Kopieren (`v: 2`) enthält je Versuch auch `ms` und `count` (Zahl der Prüfungen).
- **Probe des Besitzers mit der alten Prüfung (2026-12-24, `v: 1`):** von 8 Schritten 6 geschafft, nur 1 beim ersten Versuch; tiefes C + E in 4 Versuchen nie, tiefes G + E gar nicht geprüft. Dabei gefunden: (1) ein Anschlag in der Pause nach dem letzten Versuch zählte noch zum alten Schritt und übersprang den nächsten (behoben, `busy` bis zum Schrittwechsel); (2) tiefe Töne waren strukturell schwach: ein Halbton ist bei C3 7,8 Hz breit, das Fenster trennt nur ~12 Hz, der Ton leckte in seinen eigenen Vergleich. Jetzt Vergleich im Ganztonabstand, wo der Halbton im Hann-Hauptzipfel liegt (`CHORD.lobe`): tiefes C in der Aufnahme 4 -> 14, tiefes G 7 -> 18, falsche Griffe unverändert 3 von 66; (3) fremde Töne täuschten einen tieferen Ton vor (G liefert den 3. und 6. Teilton des C): zusätzlich muss die Hälfte der eigenen Teiltöne für sich herausragen (Median), falsche Griffe jetzt 1 von 66 (C+G als C+E) bei weiter 9 von 9 richtigen.
- **Nachklang im normalen Spiel (nur gemessen, nicht geändert, künstliche Töne):** Gleich laute Töne mit bis 0,5 s Nachklang: 0 falsche Meldungen. Klingt ein lauter Ton weiter (Taste gehalten, Pedal) und der nächste ist deutlich leiser, wird der leise überhört. Ansatz: die gesuchte Note zusätzlich mit `checkChord` prüfen.
- **Offen:** Probe mit der neuen Prüfung auf dem Tablet, leises Spiel.

## Zwillingsinsel: beide Hände gleichzeitig (Insel 16)

Anlass: Probe am echten Klavier (Abschnitt „Probe: zwei Töne gleichzeitig“) war gut genug; der Besitzer wählte diese Idee als Nächstes.

- **Inhalt:** Rundgang (übereinander = zusammen, links klingt lange, erst hinlegen dann drücken), sechs Stücke: Zwei Otter, Wellenwiege,
  Hänschen klein, Alle meine Entchen, Ode an die Freude, Ottertanz. Rechts C4–A4, links ein Ton C3–G3 (Ganze, dann Halbe). Sammelstück Harfe.
- **Schreibweise:** `'E4+C3:4'` = rechts E, zugleich links ein langes C (`note.bass`). `tonesOf(n)`, `bassUnder(notes, i)`. Alles andere
  liest weiter `midi` (Melodie).
- **Keine Oktaven und Duodezimen im selben Griff** (`related`, Test): C3+C4, C3+G4, G3+G4 kann das Mikrofon nicht unterscheiden. Darum
  steht unter C4 und G4 meist E3 (Umkehrung). Dreiklänge links gibt es deshalb noch nicht. Ein Melodieton ÜBER einem
  liegenden Bass darf jeder sein: dort zählt der Anstieg.
- **Noch nicht im Takt-Modus** (`noTempo`).
- **Zuhören (`duo.js`, `DUO`):** in diesen Stücken ersetzt `createDuo` den Verfolger (`mic.setDuo`). Alle 50 ms prüft es nur die nächsten
  Töne: im Klang enthalten (`checkChord`, `ringing` = was noch nachklingt) UND gerade lauter geworden (`toneLevel`), viermal in Folge; beide
  Hände bis 0,7 s versetzt. Sonst 0,9 s nach dem Anschlag `part` (nur eine Hand), `wrong` (deutliche falsche Taste, zweimal bestätigt) oder `none`.
- **Nachsicht:** der erste halbe Griff an einer Stelle kostet nichts, ab dem zweiten zählt die Note als Fehlgriff. Nach drei erfolglosen
  Versuchen erscheint „Diese Note überspringen“: niemand bleibt hängen, weil das Mikrofon einen Ton nicht hört.
- **Gemessen:** Aufnahme am echten Klavier (Handy, privat): 9 von 9 Griffen, 0 von 56 Griffen mit einer falschen Taste angenommen. Künstliche
  Stücke mit liegendem Bass: 0 falsche Tasten; überhört bei 0,7 s je Note 0 von 120, bei 0,55 s 2 von 120,
  bei 0,45 s 7 von 120. Künstliche Sprache, je 2 min: 0 Griffe, 1 Einzelton, 0 falsche Tasten.
  **Nicht am Tablet geprüft**; dessen Mikrofon entscheidet.

## Weihnachtsheft (2026-12-24)

Karte im Liederbuch, die 13 schon vorhandene Winterlieder aus Inseln, Buchten und Rhythmusmeer bündelt (`world.js WEIHNACHTSHEFT`), leichte
zuerst. **Ohne Freischaltung spielbar**; je Lied steht da, wie viele Noten noch nicht gelernt sind. Sterne zählen für dasselbe Lied auf seiner
Insel, aber es öffnet keine Insel und gilt nicht als gelernte Note (Test). Von 15.11. bis 6.1. steht die Karte oben (`heftSaison`), sonst unten.

## Zweites Ohr: leise Töne unter lautem Nachklang (2026-12-24)

- **Problem:** Der Verfolger hört nur den lautesten Ton. Klingt der vorige weiter (Pedal, liegende Taste) und der nächste ist leise, wurde er
  überhört und teils ein falscher Ton gemeldet: ungerecht verlorene Sterne.
- **Lösung:** `duo.js createSecondEar` prüft neben dem Verfolger alle 50 ms nur den GESUCHTEN Ton (im Klang enthalten UND lauter geworden). Es meldet nur
  Treffer, nie Fehlgriffe, und nur solange ein erkannter Ton nachklingen kann (2,5 s). `tracker.heard` verhindert Doppelmeldungen.
  Aus im Takt-Modus (`timed`: antwortet zu spät), auf der Spielwiese (kein gesuchter Ton) und in Stücken für beide Hände (dort hört `createDuo`).
- **Gemessen (künstliche Klaviertöne, 24 Fälle à 40 Töne):** vorher im schlimmsten Fall 24 von 40 überhört und 12 falsche Meldungen, jetzt in den
  18 Fällen mit Nachklang 0 und 0. Falsche Taste statt der gesuchten: 5 von 384 angenommen, alle nur bei leisem Spiel (meist die Oktave darüber).
  Sprache im Nachklang, 4 Minuten: 1 zusätzlicher Treffer. **Nicht am Tablet geprüft.**
