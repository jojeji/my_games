# Inselmelodie: Bilder (Prompt für eine Bild-KI)

Bis die Bilder da sind, zeichnet die App alles als SVG. Fertige Bilder kommen als WebP nach `games/inselmelodie/img/`
(Zuschneiden, Verkleinern, Umwandeln übernimmt der Agent); fehlt ein Bild, nimmt die App das SVG (wie die Porträts bei Merlin).

**Vorgehen:** alles im **selben Chat** erzeugen, zuerst den Papagei als Stilvorlage, dann jedes weitere Bild mit „im exakt gleichen Stil“.
Frontale 2D-Einzelbilder genügen; 3D-Renderings aus mehreren Blickwinkeln braucht die App nicht. Kein Text im Bild (Bild-KIs
schreiben schlecht, und alle Texte sind Teil der App). Dateien beim Hochladen mit der Nummer aus der Liste benennen.

```
Du erstellst Illustrationen für eine kindgerechte Klavier-Lern-App (Zielgruppe: 10-jähriges Mädchen).
Thema: eine fröhliche tropische Inselkette. Ein kleiner Papagei mit Segelboot begleitet durch die App.

STIL (für ALLE Bilder exakt gleich halten):
- Moderne, freundliche 2D-Kinderbuch-Illustration, weiche runde Formen, leichte Schattierung (kein Fotorealismus, kein 3D-Plastiklook)
- Kräftige, aber warme Farben: Türkis, Sonnengelb, Korallenrot, Palmengrün, Sandbeige
- Klare, gut lesbare Silhouette, auch klein (64 px) noch erkennbar
- Große, freundliche Augen, lächelnd, niemals gruselig

TECHNIK (sehr wichtig):
- Jedes Motiv als EIGENES Bild, quadratisch 1024×1024
- Transparenter Hintergrund (PNG); falls nicht möglich: einfarbig reinweiß, ohne Boden-Schatten
- Motiv zentriert, ringsum ca. 8 % Rand frei, nichts abgeschnitten
- KEIN Text, keine Buchstaben, keine Zahlen, keine Noten im Bild, kein Rahmen

Beginne nur mit Bild 1. Ich sage dann "weiter", und du erstellst das nächste im exakt gleichen Stil.

1. Der Papagei (Begleiter), Vorderansicht, neutral-freundlich, sitzt aufrecht
2. Derselbe Papagei: jubelt mit ausgebreiteten Flügeln
3. Derselbe Papagei: zeigt mit einem Flügel nach rechts (erklärt etwas)
4. Derselbe Papagei: staunt / "Oh!"-Gesicht
5. Derselbe Papagei: tröstet, legt den Flügel aufs Herz, sanftes Lächeln
6. Ein kleines Segelboot mit türkisem Segel, seitlich
7. Ein Chamäleon
8. Ein Delfin, springend
9. Eine Eule
10. Ein Flamingo
11. Ein Gecko
12. Ein Affe
13. Ein Hummer (freundlich, nicht bedrohlich)
14. Ein Clownfisch
15. Insel 1: winzige Sandinsel mit einer Palme (von schräg oben, ganze Insel sichtbar)
16. Insel 2: grüne Insel mit Bäumen und Wasserfall
17. Insel 3: Insel mit kleinem Vulkan (friedlich, rauchend)
18. Insel 4: Insel mit Leuchtturm
19. Insel 5: Insel mit Felsen und Höhle
20. Eine Schatztruhe, offen, mit glitzernden Muscheln
21. Drei verschiedene Muscheln einzeln (je ein Bild: Jakobsmuschel, Schneckenhaus, Seestern)
22. Ein goldener Stern mit Gesicht, strahlend

Zum Schluss, als einziges NICHT quadratisches Bild:
23. Meereshintergrund im Querformat 1920×1080, Draufsicht, ruhiges türkises Wasser mit sanften Wellen, ohne Inseln (die setze ich selbst darauf), NICHT transparent
```

Zuordnung Inseltiere: C Chamäleon (7), D Delfin (8), E Eule (9), F Flamingo (10), G Gecko (11), A Affe (12), H Hummer (13), hohes C Clownfisch (14).

## Stand (2026-11-26): alle 23 Motive geliefert

Erzeugt vom Besitzer mit ChatGPT nach dem Prompt oben, echte Transparenz, saubere Ränder, einheitlicher Stil. Abgelegt als WebP in
`games/inselmelodie/img/` (quadratische Motive 512 px, Qualität 86; Meer 1920×1080, Qualität 80; zusammen ~740 KB statt 18 MB PNG).
Die 1024-px-Originale liegen beim Besitzer, nicht im Repo; für größere Darstellungen (z. B. Begleiter im Vollbild) dort neu umwandeln.

| Datei | Motiv |
|---|---|
| `papagei-neutral/-jubel/-zeigt/-staunt/-troestet.webp` | Begleiter in fünf Stimmungen |
| `boot.webp` | Segelboot (Figur auf der Inselkarte) |
| `tier-c-chamaeleon`, `tier-d-delfin`, `tier-e-eule`, `tier-f-flamingo`, `tier-g-gecko`, `tier-a-affe`, `tier-h-hummer`, `tier-c2-clownfisch` | Inseltiere (Buchstabe = Tonname, `c2` = hohes C) |
| `insel-palme`, `insel-wasserfall`, `insel-vulkan`, `insel-leuchtturm`, `insel-hoehle` | Inseln (Zuordnung zu Insel 0–4 beim Bau der Karte) |
| `truhe`, `muschel`, `schneckenhaus`, `seestern`, `stern` | Sammelstücke und Sterne |
| `meer.webp` | Hintergrund der Inselkarte (nicht transparent) |

Chamäleon (C) und Gecko (G) sind beide grüne Echsen. Der Besitzer hat entschieden, dass beide so bleiben (2026-11-26). Beim Bau
darauf achten, dass die beiden immer mit Namen und Notenfarbe zusammen erscheinen, nie als Bild allein.

## Nachlieferung (2026-11-27): Höhle und Brücke

Für die Höhleninsel (linke Hand) und die neue Brückeninsel (beide Hände) fehlen drei Motive. Bis sie da sind, stehen
gezeichnete Platzhalter im Ordner (`insel-bruecke.webp`, `kristall.webp`, `kompass.webp`); echte Bilder ersetzen sie 1:1.
Im **selben Chat** wie die ersten Bilder weitermachen (gleicher Stil), sonst den Stil-Block oben noch einmal mitschicken:

```
Bitte noch drei Bilder im exakt gleichen Stil wie die bisherigen (2D-Kinderbuch-Illustration, weiche Formen,
warme kräftige Farben, transparenter Hintergrund, 1024×1024, Motiv zentriert mit 8 % Rand, KEIN Text):

24. Insel 6: zwei kleine Sandinseln mit je einer Palme, verbunden durch eine kleine Hängebrücke aus Holz und Seil (von schräg oben, beide Inseln ganz sichtbar)
25. Ein leuchtender Höhlenkristall: drei Kristallsäulen in Lila, Türkis und Rosa auf einem kleinen Stein, mit Glitzern
26. Ein alter Messing-Kompass mit roter Nadel, freundlich und glänzend
```

Dateinamen beim Hochladen: `24-insel-bruecke`, `25-kristall`, `26-kompass`.

## Nachlieferung 2 (2026-11-28): Wolkeninsel, Blumeninsel, Korallenriff

Für die Inseln 6–8 stehen Platzhalter aus Noto-Emoji (Apache-2.0) im Ordner; echte Bilder ersetzen sie 1:1. Die hohen
Noten D5–G5 nutzen die vorhandenen Tiere (gleicher Buchstabe = gleiches Tier). Prompt (gleicher Chat wie zuvor):

```
Bitte noch acht Bilder im exakt gleichen Stil wie die bisherigen (2D-Kinderbuch-Illustration, weiche Formen,
warme kräftige Farben, transparenter Hintergrund, 1024×1024, Motiv zentriert mit 8 % Rand, KEIN Text):

27. Insel: kleine Sandinsel mit einem freundlichen grauen Berg mit Schneespitze, Wolken umkränzen den Gipfel (von schräg oben, ganze Insel sichtbar)
28. Insel: kleine Sandinsel voller bunter Blumen (Sonnenblume, Tulpe, Lavendel) mit einem Bienenkorb aus Stroh
29. Insel: kleines Korallenriff im flachen türkisen Wasser, rosa und orange Korallen, eine Muschel, ein kleiner Felsen mit Sand
30. Eine fröhliche Biene, Körper gelb-schwarz gestreift, mit einem kleinen LILA Halstuch, große freundliche Augen
31. Ein fröhlicher Fisch in TÜRKIS mit hellen Streifen, große freundliche Augen, Flossen wie beim Winken
32. Eine weiße, leicht schimmernde Feder mit einem zarten blauen Schimmer, wie aus einer Wolke
33. Ein kleines Honigglas mit Holzlöffel, Honig tropft am Rand, Stoffdeckel mit Schleife
34. Eine glänzende Perle in einer geöffneten rosa Muschel
```

Dateinamen: `27-insel-wolken`, `28-insel-blumen`, `29-insel-riff`, `30-tier-b-biene`, `31-tier-fis-fisch`, `32-feder`, `33-honig`, `34-perle`.
(Biene lila, Fisch türkis: das sind die Notenfarben von B und Fis.)

## Nachlieferung 3 (2026-12-05): Sternenbucht, Echoinsel, Sprungfelsen

Platzhalter aus Noto-Emoji im Ordner, echte Bilder ersetzen sie 1:1. Prompt (gleicher Chat):

```
Bitte noch sechs Bilder im exakt gleichen Stil wie die bisherigen (2D-Kinderbuch-Illustration, weiche Formen,
warme kräftige Farben, transparenter Hintergrund, 1024×1024, Motiv zentriert mit 8 % Rand, KEIN Text):

35. Insel: kleine Sandinsel in der Abenddämmerung mit einer Palme und einem kleinen Sternwarten-Zelt, über ihr funkeln Sterne
36. Insel: felsige Insel mit einem großen Felsbogen und einer riesigen Muschel, aus der Schallwellen kommen (Echo)
37. Insel: mehrere flache Felsen im Wasser wie Trittsteine, ein fröhlicher Frosch springt von einem zum anderen
38. Ein kleines Messing-Fernrohr auf einem Holzstativ, freundlich und glänzend
39. Eine goldene Glocke mit Schleife
40. Eine kleine Krone aus Stein und Gold mit bunten Edelsteinen
```

Dateinamen: `35-insel-sterne`, `36-insel-echo`, `37-insel-sprung`, `38-fernrohr`, `39-glocke`, `40-krone`.

## Nachlieferung 4 (2026-12-06): Rhythmusmeer

Platzhalter aus Noto-Emoji im Ordner, echte Bilder ersetzen sie 1:1. Prompt (gleicher Chat):

```
Bitte noch acht Bilder im exakt gleichen Stil wie die bisherigen (2D-Kinderbuch-Illustration, weiche Formen,
warme kräftige Farben, transparenter Hintergrund, 1024×1024, Motiv zentriert mit 8 % Rand, KEIN Text, KEINE Noten):

41. Insel: kleine ringförmige Insel mit einer Palme um eine spiegelglatte Lagune, eine Schildkröte schläft am Ufer, Mondsichel darüber (ganz ruhig)
42. Insel: kleine Insel mit großen roten und rosa Hibiskusblüten, ein bunter Kolibri schwirrt davor
43. Insel: kleine Insel mit einem bunten Karussell mit Holzpferdchen in der Mitte
44. Insel: kleine Insel mit zwei Palmen und großen Holztrommeln (Bongos) dazwischen
45. Eine Sanduhr aus Holz und Glas mit goldenem Sand
46. Eine kleine bunte Trommel mit zwei Trommelstöcken
47. Eine kleine hölzerne Spieluhr mit Kurbel, auf dem Deckel ein Holzpferdchen
48. Eine glänzende goldene Trompete mit roter Schleife
```

Dateinamen: `41-insel-lagune`, `42-insel-kolibri`, `43-insel-walzer`, `44-insel-trommel`, `45-sanduhr`, `46-trommel`, `47-spieluhr`, `48-trompete`.

## Stand 2026-12-06: 25 Platzhalter offen (überholt, siehe unten)

Noch nicht geliefert: 24–48 (Übersicht echt vs. Platzhalter: `docs/inselmelodie-platzhalter.png`). Achtung bei den Platzhaltern:
die Emoji-Feder ist braun (soll weiß-blau sein), die Biene nicht lila, der Fisch gelb statt türkis; die echten Bilder sollen die
Notenfarben tragen (B = lila, Fis = türkis). Am einfachsten alle vier Blöcke (24–26, 27–34, 35–40, 41–48) nacheinander im
ursprünglichen Chat; ist der weg: neuer Chat, Stil-Block vom Anfang + 2–3 vorhandene Bilder (Papagei, Palmeninsel, Truhe) als
Vorlage hochladen und „im exakt gleichen Stil wie diese Bilder“ dazuschreiben.

## Stand 2026-12-23: alle 25 Bilder geliefert (mit Gemini)

Erzeugt mit Gemini (Bilder erstellen) in einem Chat, mit 8 vorhandenen Motiven als Stilvorlage: 24-48 ersetzen alle
Platzhalter (512 px WebP, Qualität 86). Die Biene trägt Lila (B), der Fisch ist türkis (Fis), die Feder weiß-blau.
Frosch (`insel-sprung`) und Kolibri (`insel-kolibri`) tragen auf Wunsch des Besitzers eigene Merkmale (Frisur, T-Shirt bzw.
Halbzopf, Muschelkette); keine erkennbaren Fotogesichter verwenden, das Repo ist öffentlich.
`docs/inselmelodie-platzhalter.png` zeigt den alten Stand.

2026-12-24: `insel-zwilling` (Insel 16) und `harfe` kamen im selben Gemini-Chat dazu (beide Motive in einem Prompt).

**Rezept:** Gemini auf einfarbig reines Magenta (#FF00FF) malen lassen, „KEINE dunklen Umrisslinien“ bei jedem
Bild wiederholen (sonst schleichen sie sich ein), im Motiv kein Magenta. `python3 tools/cutout-inselmelodie.py bild.png ...`
(braucht numpy, Pillow, scipy) stellt frei, zentriert mit 6 % Rand und schreibt 512er WebP (Qualität 86) nach `/tmp/out`.
