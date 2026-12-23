# Replikator (Neufassung)

Die alte Fassung spielte sich selbst: 64 % aller neuen Dinge kamen, während das Spiel zu war, und Joey hat sie nicht langfristig gepackt.
Die Neufassung (Entscheidung des Besitzers, 23.12.2026: „komplett umschreiben“) beruht auf vier Regeln. Die alte liegt spielbar in `games/replikator-klassik` (nicht im Hub, Spielstand `mg:replikator:save` unverändert), Link unter „Mehr“.

## Regeln
1. **Wand und Durchbruch.** Zone = 9 Sektoren + Barriere. Nach einem Durchbruch fallen die ersten Sektoren schnell (sie beginnen unter der alten Barriere), dann kommt die Wand. Durchbruch = Fabrik ×6, Flotte ×1,25, Modulwahl, neue Mechanik.
2. **Abwesend läuft nur die Fabrik** und die Tanks füllen sich. Kein Kauf, kein Reset, keine Freischaltung (`offlineNow` in `logic.js tick`). Maschinen produzieren nebeneinander (linear), Preise wachsen exponentiell: 10 h sind viel zum Ausgeben, aber kein Sprung.
3. **Der Plan zählt.** Barrieren haben Eigenschaften, Module heben sie auf, Nachbarplätze wirken (Verstärker), das Störfeld schaltet Platz 1 ab. Umbau und Daten-Rückgabe sind kostenlos, damit man ausprobiert.
4. **Etwas Bleibendes.** 16 Module, Sterne (Grad 1-5 je Barriere), Meisterschaft, danach die endlose Tiefe mit zwei Eigenschaften je Barriere.

Grind an der Wand: Werft (bleibt immer), Daten, Risse (jedes Viertel der Barriere zahlt einmal), Replikation, Sterne alter Barrieren.

## Dateien
`tune.js` Zahlen, `data.js` Inhalte und Texte, `logic.js` Regeln (DOM-frei, `forecast` = Kampf ohne Nebenwirkung), `ui.js`, `arena.js` (Canvas, nur Darstellung). Speicher-ID `replikator2`. Der Bauautomat ist absichtlich dumm (billigste Maschine, höchstens 10 % der Materie).

## Messungen
`node tools/sim-replikator.mjs [--seed N] [--fixed] [--no-night] [--visit 600] [--zones 14 --days 40] [--verbose]`, neu einstellen mit `--calibrate` (~2,5 min, Zieltage in `TARGETS`).
Spieler: 8 Besuche am Tag zu 3 min, 10 h Nacht, baut den Plan je Barriere um. Tage bis Durchbruch 1-8:

| Spieler | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Seed 1 | 0,13 | 1,00 | 1,56 | 2,52 | 4,00 | 5,56 | 7,19 | 9,00 |
| Seed 2 | 0,09 | 1,00 | 1,54 | 2,50 | 4,00 | 5,36 | 7,00 | 9,00 |
| Seed 3 | 0,14 | 0,55 | 1,44 | 2,41 | 4,00 | 5,37 | 8,00 | 9,08 |
| nie umbauen | 0,13 | 1,32 | 3,28 | 4,47 | 12,0 | 14,0 | 18,0 | 23,0 |
| Nacht zählt nicht | 0,13 | 1,00 | 1,56 | 2,52 | 4,35 | 6,20 | 8,51 | 10,38 |
| 10 min je Besuch | 0,09 | 0,44 | 1,28 | 2,00 | 3,00 | 4,09 | 5,14 | 6,09 |

Die Tiefe danach: Zone 14 an Tag 14, sie wird allmählich langsamer. Der simulierte Spieler findet den besten Plan durch Ausprobieren im Rechner; ein Mensch liegt zwischen ihm und „nie umbauen“. Ob es fesselt, zeigt nur echtes Spielen.
