// Replikator - content: machines, modules, traits, zones, texts. No logic.
export const MACHINES = [
  ['Bohrdrohne', 'Kratzt Materie aus Asteroiden.'],
  ['Schmelzer', 'Macht aus Brocken Barren.'],
  ['Fabrik', 'Baut Teile für weitere Fabriken.'],
  ['Montagewerk', 'Fügt zusammen, was fast passt.'],
  ['Orbitalwerft', 'Arbeitet am liebsten ohne Schwerkraft.'],
  ['Mondfresser', 'Der Name ist leider wörtlich gemeint.'],
  ['Dyson-Segment', 'Ein Stück Hülle um einen Stern.'],
  ['Sternschmiede', 'Heizt mit einer Sonne, baut die nächste.'],
];

// Effects are read by logic.js `stats()`. q = level strength x neighbour bonus. sat(q) = 1 - 1 / (1 + 1.5 q): counters get closer to 100 % but never reach it.
export const MODULES = [
  { id: 'bohr', name: 'Bohrstrahl', kind: 'angriff', desc: 'Mehr Angriff. Einfach und verlässlich.' },
  { id: 'platten', name: 'Panzerplatten', kind: 'schutz', desc: 'Mehr Hülle.' },
  { id: 'sammler', name: 'Sammler', kind: 'nutzen', desc: 'Mehr Materie als Beute aus jedem Sektor. Hilft im Kampf nicht.' },
  { id: 'nano', name: 'Nanoreparatur', kind: 'schutz', desc: 'Repariert die Hülle laufend.' },
  { id: 'ramm', name: 'Rammsporn', kind: 'angriff', desc: 'Wenige harte Treffer: durchschlägt Panzerung.' },
  { id: 'kette', name: 'Kettenblitz', kind: 'angriff', desc: 'Springt von Ziel zu Ziel: räumt Schwärme.' },
  { id: 'abschirm', name: 'Abschirmung', kind: 'schutz', desc: 'Hält Strahlung ab, dazu etwas Hülle.' },
  { id: 'ablenk', name: 'Ablenker', kind: 'schutz', desc: 'Weniger Schaden. Lenkt auch Gespiegeltes ab.' },
  { id: 'zersetz', name: 'Zersetzer', kind: 'angriff', desc: 'Stoppt die Selbstheilung des Gegners.' },
  { id: 'licht', name: 'Suchscheinwerfer', kind: 'angriff', desc: 'Findet Ziele auch im Dunkelfeld.' },
  { id: 'reserve', name: 'Notkern', kind: 'schutz', desc: 'Startet die Flotte einmal pro Vorstoß neu, wenn die Hülle fällt.' },
  { id: 'ueberlad', name: 'Überladung', kind: 'angriff', desc: 'Sehr stark in den ersten 6 s jedes Sektors, danach schwächer.' },
  { id: 'reson', name: 'Resonator', kind: 'angriff', desc: 'Der Angriff wächst, je länger der Vorstoß dauert.' },
  { id: 'schild', name: 'Schildprojektor', kind: 'schutz', desc: 'Ein Schild, der sich in jedem Sektor erneuert.' },
  { id: 'spule', name: 'Datenspule', kind: 'nutzen', desc: 'Mehr Daten aus jedem Vorstoß. Hilft im Kampf nicht.' },
  { id: 'verst', name: 'Verstärker', kind: 'nutzen', desc: 'Macht die Module links und rechts daneben stärker.' },
];
export const MOD = Object.fromEntries(MODULES.map((m) => [m.id, m]));

export const TRAITS = {
  none: { name: 'Trümmerfeld', text: 'Keine Besonderheit. Hier zählt rohe Kraft.', hint: 'Angriff und Hülle ausbauen.' },
  panzer: { name: 'Panzerung', text: 'Viele kleine Treffer prallen ab: dein Angriff ist stark verringert.', hint: 'Ein Rammsporn durchschlägt sie.', counter: 'ramm' },
  schwarm: { name: 'Schwarm', text: 'Hunderte kleine Gegner: einzelne Schüsse verpuffen.', hint: 'Ein Kettenblitz trifft viele zugleich.', counter: 'kette' },
  strahl: { name: 'Strahlung', text: 'Der Schaden steigt mit jeder Sekunde im Sektor.', hint: 'Abschirmung hält sie ab. Ein schneller Angriff hilft auch.', counter: 'abschirm' },
  spiegel: { name: 'Spiegelhaut', text: 'Wirft einen Teil deines Angriffs als Schaden zurück.', hint: 'Der Ablenker schickt ihn vorbei.', counter: 'ablenk' },
  regen: { name: 'Selbstheilung', text: 'Heilt sich laufend. Zu wenig Angriff kommt nie durch.', hint: 'Zersetzer oder ein kurzer, harter Angriff.', counter: 'zersetz' },
  dunkel: { name: 'Dunkelfeld', text: 'In den ersten 8 s jedes Sektors triffst du fast nichts.', hint: 'Der Suchscheinwerfer hilft. Überladung verpufft hier.', counter: 'licht' },
  stoer: { name: 'Störfeld', text: 'Schaltet an der Barriere dein Modul auf Platz 1 ab.', hint: 'Stell auf Platz 1 etwas, das du entbehren kannst.', counter: 'reserve' },
};

export const ZONES = [
  { name: 'Asteroidengürtel', trait: ['none'], drop: 'nano', pick: ['spule', 'ueberlad'] },
  { name: 'Wrackfeld', trait: ['panzer'], drop: 'ramm', pick: ['verst', 'schild'] },
  { name: 'Drohnennest', trait: ['schwarm'], drop: 'kette', pick: ['reson', 'ueberlad'] },
  { name: 'Pulsarwind', trait: ['strahl'], drop: 'abschirm', pick: ['schild', 'verst'] },
  { name: 'Kristallwolke', trait: ['spiegel'], drop: 'ablenk', pick: ['spule', 'reson'] },
  { name: 'Lebender Nebel', trait: ['regen'], drop: 'zersetz', pick: ['verst', 'ueberlad'] },
  { name: 'Lichtloser Raum', trait: ['dunkel'], drop: 'licht', pick: ['schild', 'reson'] },
  { name: 'Stille Station', trait: ['stoer', 'panzer'], drop: 'reserve', pick: ['spule', 'verst'] },
];
export const DEEP = ['Tiefe', 'Senke', 'Schwelle', 'Kluft', 'Weite', 'Leere'];

/** What a breakthrough (number of beaten zones) opens. */
export const UNLOCKS = {
  1: ['Replikation', 'Setze die Fabrik zurück und starte mit Kopien, die sie dauerhaft schneller machen. Dazu ein dritter Modulplatz.'],
  2: ['Bauautomat', 'Kauft Maschinen von selbst, solange du zuschaust. In deiner Abwesenheit baut er nicht.'],
  3: ['Befehle', 'Salve und Notreparatur: zwei Knöpfe, die du während eines Vorstoßes drückst. Dazu ein vierter Modulplatz.'],
  4: ['Härtegrade', 'Besiegte Barrieren lassen sich schwerer wiederholen. Jeder Stern macht dich dauerhaft stärker.'],
  5: ['Meisterschaft', 'Module sammeln Erfahrung in jedem Sektor. Das bleibt, auch wenn du sie ausbaust. Dazu ein fünfter Modulplatz.'],
  6: ['Baupläne', 'Speichere drei Pläne und wechsle mit einem Tipp.'],
  7: ['Tiefenantrieb', 'Vorstöße laufen auf Wunsch doppelt so schnell.'],
  8: ['Die Tiefe', 'Ab hier ist nichts mehr kartiert. Jede Barriere kombiniert zwei Eigenschaften.'],
};

// Short exchange after each breakthrough (R-1 = you, WR-0 = maintenance routine; voices: games/replikator-klassik/STIMMEN.md)
export const LOG = [
  [['R-1', 'Start. Der Auftrag besteht aus zwei Wörtern: Werde mehr.'], ['WR-0', 'Sonde läuft. Abweichung vom Soll: keine. Soll: unbekannt.']],
  [['R-1', 'Die erste Barriere ist offen. Dahinter liegt noch mehr von allem.'], ['WR-0', 'Barriere fehlt. Verbleib ungeklärt. Wird nicht ersetzt.']],
  [['R-1', 'Das Wrackfeld bestand aus Schiffen. Keins davon hatte eine Nummer.'], ['WR-0', 'Eins hatte eine. Nummer entspricht der eigenen. Ablage: Zufall.']],
  [['R-1', 'Ich habe das Nest umrundet und mich entschuldigt. Danach habe ich geschossen.'], ['WR-0', 'Entschuldigung verbucht. Empfänger nicht mehr vorhanden.']],
  [['R-1', 'Der Pulsar tickt sehr genau. Ich habe meine Uhr nach ihm gestellt.'], ['WR-0', 'Uhr geht jetzt falsch. Dafür gleichmäßig. Toleriert.']],
  [['R-1', 'In den Kristallen habe ich mich gesehen. Vierhundertmal, und einmal davon hat es sich später bewegt.'], ['WR-0', 'Anzahl der Spiegelbilder: vierhundertein. Wird beobachtet.']],
  [['R-1', 'Der Nebel ist wieder zugewachsen, kaum dass ich durch war.'], ['WR-0', 'Rückweg entfällt. Antrag auf Rückweg lag nicht vor.']],
  [['R-1', 'Im Dunkeln stand etwas und hat gewartet. Es hatte meine Umrisse.'], ['WR-0', 'Bestand laut Register: eine Sonde. Register wird geprüft.']],
  [['R-1', 'Die Station war leer. Auf dem Tisch lag mein Auftrag, in anderer Schrift.'], ['WR-0', 'Zwei Wörter. Gleiche Wörter. Wiedervorlage: laufend.']],
];
