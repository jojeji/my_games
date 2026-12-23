// Replikator - all balance numbers. Measure with `node tools/sim-replikator.mjs` (see docs/replikator.md) after every change.
const base = {
  startMatter: 15,
  offlineCap: 24 * 3600,

  // ---- Fabrik: machines produce Materie side by side (linear in time), prices grow exponentially. That is what keeps a night from being a leap.
  machCost: [10, 160, 2800, 6e4, 1.6e6, 5e7, 2e9, 1e11],
  machRate: [0.6, 6, 70, 900, 1.3e4, 2.2e5, 4.5e6, 1.1e8],
  machRatio: 1.15,
  machStep: 25, // every 25 owned: x2
  machZone: [0, 0, 0, 1, 2, 3, 5, 7], // breakthroughs needed to see the machine

  // ---- Werft: permanent fleet levels, bought with Materie
  werftCost: 40,
  werftRatio: 1.75,
  werftPow: 1.13,

  // ---- Replikation: resets Materie + machines, gives Kopien
  repAt: 2e5,
  repExp: 0.36,
  copyMult: 0.06, // production x (1 + copyMult * Kopien)

  breakMult: 6, // production per breakthrough
  breakAtk: 1.25, // fleet per breakthrough

  // ---- fight
  atk0: 10,
  hull0: 100,
  secE: 24, // resistance and damage per second at strength 1
  secD: 2.6,
  zoneD: 0.9, // damage = strength ^ zoneD
  fly: 1.2, // s of approach before every sector
  // Strength of barrier n, calibrated one by one with `node tools/sim-replikator.mjs --calibrate` (targets in calibrate())
  zone: [46.7, 6710, 135000, 5.46e6, 2.25e8, 1.33e10, 1.15e11, 8.85e11],
  zoneNext: 6, // factor per zone in the deep
  secFirst: 0.12, // sector 1 of zone 1 as a share of its barrier
  secStart: 0.3, // sector 1 of the next zone as a share of the barrier just beaten
  secTop: 0.82, // sector 9 sits here (log scale) between sector 1 and the barrier
  soft: 0.5, // sectors 1-9 carry this share of the zone's trait, the barrier all of it
  rage: 40, // seconds in one sector until the resistance doubles its damage every 5 s (no endless fights)
  lead: 2, // an attempt starts this many sectors before the best one

  // ---- Daten
  data0: 1,
  dataZone: 1.9,
  dataFirst: 8, // first time in a sector
  crackData: 3, // per quarter of the barrier broken for the first time, in units of a repeated barrier
  tankMult: 3,
  tankMax: 6,
  tankEvery: 25 * 60,
  lootSecs: 6, // Materie per cleared sector = this many seconds of production
  lvlCost: 4,
  lvlRatio: 1.42,
  lvlPow: 1.1,

  // ---- commands
  salve: { secs: 4, cd: 14 },
  repair: { frac: 0.22, cd: 22 },

  // ---- collection
  starProd: 0.15,
  starFleet: 0.05,
  gradeStep: 5, // resistance per grade of a beaten barrier
  maxStars: 5,
  masterXp: 15,
  masterFleet: 0.02,
};
let o = {};
try {
  if (typeof process !== 'undefined' && process.env?.TUNE_OVERRIDE) o = JSON.parse(process.env.TUNE_OVERRIDE);
} catch { /* ignore */ }
export const TUNE = { ...base, ...o };
