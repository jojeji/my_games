# Quellen und Lizenzen der Psst!-Kartendaten

Die Karten in `packs/*.json` sind abgeleitete Daten. Sie entstehen mit den Werkzeugen in `tools/psst-data/` aus offenen Sprachdaten
und eigenen Texten (siehe `docs/adr/0001-psst-kartendaten-aus-offenen-quellen.md`). Pro Karte steht im Feld `src`, woher die Tabuwörter kommen:

| `src` | Bedeutung |
| --- | --- |
| `ai` | Suchbegriff und Tabuwörter von Hand/KI geschrieben, Suchbegriff und Prüfhilfen (Häufigkeit, Wortstämme) aus den Quellen unten |
| `ot` | Tabuwörter automatisch aus Wortschatz Leipzig und OpenThesaurus vorgeschlagen |
| `kovah` | Tabuwörter aus Kovah/Taboo-Data |
| `mixed` | Mischung mehrerer Quellen, nachträglich verbessert (auch mit MySWOW) oder vom Besitzer in der Prüfseite bearbeitet |
| `myswow` | Suchbegriff und alle 5 Tabuwörter aus MySWOW: jedes Tabuwort nannten mindestens 2 der 8 Personen, Auswahl von KI |
| `opentaboo` | Suchbegriff überwiegend aus OpenTaboo (rund 50 naheliegende von KI ergänzt), Tabuwörter von KI korrigiert oder neu geschrieben |

## Wortschatz Leipzig (CC BY 4.0)

Korpora `deu_mixed-typical_2011_1M` und `deu_news_2023_1M` der Leipzig Corpora Collection (Universität Leipzig, https://wortschatz.uni-leipzig.de/,
Download: https://downloads.wortschatz-leipzig.de/corpora/). Genutzt: Worthäufigkeiten (Schwierigkeit, Substantiv-Erkennung) und Satz-Kookkurrenzen
(Vorschläge für Tabuwörter). Lizenz: Creative Commons Attribution 4.0 (CC BY 4.0).

Quellenangabe: D. Goldhahn, T. Eckart & U. Quasthoff: Building Large Monolingual Dictionaries at the Leipzig Corpora Collection: From 100 to 200 Languages.
In: Proceedings of the 8th International Language Resources and Evaluation Conference (LREC 2012).

## OpenThesaurus (CC BY-SA 4.0 oder LGPL 2.1, hier: CC BY-SA 4.0)

OpenThesaurus, deutscher Thesaurus (Daniel Naber u. a., https://www.openthesaurus.de/, Export `openthesaurus_dump.tar.bz2`, Stand Oktober 2026).
Genutzt: Lemmaliste, Synonyme, Ober- und Unterbegriffe, Assoziationen als Kandidaten für Tabuwörter.
Lizenz: Creative Commons Attribution-ShareAlike 4.0 International (alternativ LGPL 2.1). Namensnennung: "OpenThesaurus, https://www.openthesaurus.de".

## Kovah/Taboo-Data (GPL-3.0-or-later)

Paket `taboo-data` 2.0.0 (https://github.com/Kovah/Taboo-Data, Autor: Kovah), deutsche Dateien `src/data/de/*.json`.
Genutzt: Tabuwörter ausgewählter Karten (hauptsächlich Personen, Tiere, Essen, Internet, Autos) in `tools/psst-data/curated/kovah.txt`, nach Prüfung, Auswahl und teils mit Korrekturen von Tippfehlern.
Lizenz: GNU General Public License v3.0 oder später.

## MySWOW (CC BY-SA 4.0)

Data from the MySWOW proof of concept study: freie Assoziationen von 8 Personen zu 3.000 deutschen Wörtern. DOI der Daten: https://doi.org/10.17605/OSF.IO/VKWPS,
Artikel: https://openpsychologydata.metajnl.com/articles/10.5334/jopd.55. Lizenz: Creative Commons Attribution-ShareAlike 4.0 International.
Genutzt und verändert: 312 Karten (`tools/psst-data/curated/myswow.txt`, Auswahl und Großschreibung bearbeitet) und einzelne neue Tabuwörter auf 53 älteren Karten (`tools/psst-data/myswow-swaps.txt`). Die Rohdaten liegen nicht im Repository.

## OpenTaboo (MIT)

https://github.com/PaoloConteDev/OpenTaboo, deutsche Kartendatei (maschinell aus dem Italienischen übersetzt). Genutzt: Suchbegriffe für `tools/psst-data/curated/opentaboo.txt`.
Die dortigen Tabuwörter sind oft Übersetzungsfehler und wurden nicht ungeprüft übernommen, sondern von KI korrigiert oder neu geschrieben.
Lizenz:

```
MIT License

Copyright (c) 2026 PaoloConteDev

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Assoziationsnormen (nur lokale Prüfung, nicht weitergegeben)

`assoc-report.json` und `tools/psst-data/assoc.mjs` prüfen, wie gut die Tabuwörter zu freien menschlichen Assoziationen passen. Die Rohdaten werden **nur lokal** zur Berechnung benutzt und nicht in das Repository oder in die Seite übernommen.
Der Bericht enthält nur einzelne Wörter (je Karte eine Wertung 0 bis 5, höchstens drei fehlende und die schwachen Tabuwörter), keine Assoziationslisten und keine Stärken.

- **USF Free Association Norms**: Nelson, D. L., McEvoy, C. L. & Schreiber, T. A. (1998). The University of South Florida word association, rhyme, and word fragment norms. http://www.usf.edu/FreeAssociation/ (öffentlich zum Download für Forschung, Appendix A). Englisch, nach Hand-Übersetzung der Suchbegriffe und Assoziationen verwendet.
- **ConceptNet 5.7**: Speer, R., Chin, J. & Havasi, C. (2017). ConceptNet 5.5: An Open Multilingual Graph of General Knowledge. AAAI. https://conceptnet.io/. Lizenz CC BY-SA 4.0. Genutzt: deutsch-deutsche Kanten (RelatedTo, Synonym, SimilarTo, PartOf, IsA).
- **SWOW-DE** (Small World of Words, Deutsch; Aeschbach, Mata, Lõo, De Deyne & Wulff 2026, arXiv 2604.19620) wurde **nicht** verwendet: Der Download verlangt eine Registrierung, die Lizenz (CC BY-NC-ND 3.0) erlaubt weder Weitergabe noch Bearbeitungen.
  Wer die Daten selbst beantragt, kann `assoc.mjs` darauf umstellen.

Karten, bei denen die Prüfung ein Tabuwort ersetzt hat, tragen `src` = `mixed`. Die neuen Wörter sind einzelne, allgemein übliche Wörter ohne übernommenen Quelltext.

## Lizenz der abgeleiteten Kartendateien

Weil CC BY-SA 4.0 (OpenThesaurus) und GPL-3.0 (Kovah) Weitergabe unter gleichen Bedingungen verlangen, stehen die abgeleiteten Kartendateien
(`games/psst/data/packs.json`, `games/psst/data/packs/*.json`) unter den jeweiligen Lizenzen der Quellen: Karten mit `src` = `kovah` oder `mixed` mit Kovah-Anteil unter
GPL-3.0-or-later, Karten mit OpenThesaurus-Anteil (`ot`, `mixed`) zusätzlich unter CC BY-SA 4.0. Karten mit `src` = `myswow` und die in `myswow-swaps.txt` genannten Karten stehen unter CC BY-SA 4.0. Reine eigene Texte (`ai`) enthalten keine
übernommenen Quelltexte und werden unter der Lizenz des Repositories bereitgestellt. Die Rohdaten selbst gehören nicht ins Repository und liegen nur lokal vor.

Die Originalkarten des Spiels "Tabu" (Hasbro) wurden nicht verwendet. Der Name "Tabu" ist eine Marke von Hasbro, deshalb heißt das Spiel "Psst!".
