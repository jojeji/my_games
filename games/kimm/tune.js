// Hinter der Kimm: alle Zahlen an einer Stelle. Entfernungen in Lichtjahren, Zeit in Jahren, Menschen in Tausend, Mengen je Jahr.
export const TUNE = {
  stars: 9, width: 11.5, depth: 14.5, minGap: 2.7,
  range: 5.5, rangePlus: 1.5, near: 4.3, // Sprungweite, Zuwachs durch "Linse", zwei Startnachbarn in dieser Nähe
  ore0: 90, homeOre: 5, freight0: 4,
  speed: 0.7, fast: 0.95,
  copy: { cost: 40, grow: 28 }, queue: 3, back: 0.5,
  // Kosten und Bauzeit je Stufe; die dritte Stufe baut nur eine gründliche Kopie
  build: {
    mine: { cost: [25, 75, 150], time: [2, 4, 5], out: { fels: [2, 4, 7], guertel: [3, 6, 10], eis: [1, 3, 5] } },
    werft: { cost: [35, 85, 160], time: [2, 4, 5], out: [4, 8, 13] },
    pumpe: { cost: [20, 60], time: [2, 3], out: [1, 1.5] },
    gewaechs: { cost: [25, 75, 150], time: [2, 4, 5], out: [2, 4, 7] },
    feld: { cost: [25, 75, 150], time: [2, 4, 5], out: [2, 4, 7] },
    gas: { cost: [30, 70, 130], time: [2, 4, 5], out: [3, 6, 10] },
    haus: { cost: [35, 100, 190], time: [2, 4, 5], out: { mild: [2, 4, 6], rau: [1, 3, 5] } },
  },
  // Wesen
  slow: 2, stubbornCost: 0.5, wanderCost: 0.5, look: 3, lookIdeas: 10, care: 1,
  // Ideen
  ideaCost: [8, 20, 40, 65, 95, 135, 180, 235, 300], ideaLand: 3, ideaShip: 5, ideaWish: 10,
  tech: { bohrer: 1.5, container: 3, terrassen: 1.5, kopf: 0.65, bau: 0.5, waende: 0.5 },
  // Schiffe. wish: nah = höchstens ein Sprung vom Hafen, neu = eine Welt, auf der noch niemand wohnt, eins = alle zusammen (Pflicht)
  ships: [
    { at: 18, n: 1, wait: Infinity }, { at: 30, n: 2 }, { at: 40, n: 2 }, { at: 50, n: 2 }, { at: 60, n: 3, wish: 'nah' },
    { at: 68, n: 3, wish: 'neu' }, { at: 76, n: 3 }, { at: 86, n: 4 }, { at: 98, n: 4, wish: 'eins' },
  ],
  oreMax: 40, oreUntil: 78, oreBase: 6, oreGrow: 0.45, // Richtwert für das Einkommen in der Liste
  wait: 10, ahead: 20, drop: 40, shipSpeed: 0.9,
  ranks: [10, 18, 24],
  farCost: 120, horchCost: 50, horchTime: 3, horchFreight: 5,
  guest: { n: 4, after: 6, wait: 14 }, // das zehnte Schiff, das die fremden Lichter schicken
  pair: 1, city: 6, cityFreight: 4, cityIdeas: 2, // gleiche Gebäude im selben System, Stadt ab 6.000 Leuten
  hungerYears: 5, askYears: 8,
  levelAt: 0.05, levelWait: 2, levels: 3,
  // Besonderheit der Karte
  sky: { karg: { mine: 0.75, ore: 90 }, zug: { early: 6, wait: 6 }, kalt: { gas: 1.5, place: 1 }, erbe: { freight: 10, werft: 1.6 }, koepfe: { cost: 1.4 } },
  // Fragen
  askAfter: [8, 12], mattenIdeas: 1.5, mattenPlace: 1, wrackOre: 80, wrackCost: 40, wrackFreight: 5, twinCost: 40,
  aderYears: 25, aderPlus: 3, restYears: 8, netCost: 50, caveOut: 2, caveFreight: 4, garden: 2, gardenOre: 4, towerIdeas: 12, towerFreight: 3,
  kidsAfter: 15, kidsFreight: 6, kidsIdeas: 2,
};
