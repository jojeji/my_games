// Hinter der Kimm: alle Zahlen an einer Stelle. Entfernungen in Lichtjahren, Zeit in Jahren, Plätze in Tausend.
export const TUNE = {
  years: 120, // in diesem Jahr erreicht die Arche den Hafen
  sleepers: 40,
  // Karte
  stars: 15, width: 11.5, depth: 18, minGap: 2.7,
  range: 5.5, rangePlus: 1.5, // Reichweite eines Leuchtfeuers, Zuwachs durch die Einsicht "Linse"
  speed: 0.6, speedPlus: 0.15,
  // Wirtschaft
  startOre: 60, base: 2, homeBase: 3,
  mine: { cost: [22, 48, 95], time: [2, 3, 4], out: [1, 2, 3.2] }, // out x Ergiebigkeit des Himmelskörpers
  werft: { cost: [40, 100], time: [3, 5] },
  feuer: { cost: [60], time: [4] },
  teleskop: { cost: [0, 55, 110], time: [1, 3, 4], reach: [7, 12, 20] },
  siedlung: { cost: [90, 160, 250], time: [5, 7, 9] },
  probe: { cost: 45, grow: 1.35, time: 2 }, // je Werft wird jede weitere Sonde teurer,
  fracht: { cost: 60, time: 1 }, // eine Ladung Bauteile, kommt vollständig an
  werft2Cost: 0.7, werft2Speed: 1.2,
  landOre: 15,
  cap: { mild: 11, rau: 6 }, // Plätze je Ausbaustufe
  // Einsichten
  bohrer: 1.3, bauplan: 0.75, allInsightsOre: 60,
  // Wesen
  gruendlichCost: 0.75, gruendlichTime: 1.4, vorsichtigTime: 1.2, vorsichtigRisk: 0.35,
  fernwehSpeed: 1.3, fuersorglich: 0.65, eigensinnig: 1.4, neugierigDelay: 4,
  likeParent: 0.5,
  patience: { gruendlich: 22, fernweh: 8, fuersorglich: 18, eigensinnig: 0, vorsichtig: 32, neugierig: 14 },
  // Ereignisse
  mattenCost: 1.35, mattenYears: 20,
  wrackOre: 70, wrackCost: 20, signalWin: 0.6, flareRest: 4, flareRisk: 0.5, cometCost: 35, cometRisk: 0.6,
  twinCost: 40, twinOut: 1.4, lonely: 0.75, aderRisk: 0.35, aderYears: 5,
  force: null, // nur Messung: { fragenId: Wahl }
};
