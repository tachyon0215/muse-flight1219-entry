// The island chain: a deterministic heightfield, the home runway, clouds and landmarks.
import { WORLD } from './config.js';

// Island peaks: [x, z, height, radius]. The home island carries the runway.
const PEAKS = [
  [0, 0, 46, 950], [520, 1750, 150, 780], [980, 2550, 210, 820], [420, 3350, 175, 760],
  [-420, 2650, 140, 700], [-950, 1950, 230, 860], [-620, 3050, 160, 720], [300, 3650, 260, 900],
  [1250, 1500, 120, 640], [1500, 2750, 190, 780], [-1250, 3350, 240, 880], [-1450, 2150, 150, 700],
  [-900, 1200, 110, 600], [900, 800, 95, 560], [-300, 4500, 300, 1000], [1100, 4300, 220, 840],
  [-1700, 800, 130, 680], [1750, 600, 105, 600], [0, -1400, 90, 760], [-1100, -900, 120, 700],
  [1200, -1100, 100, 660],
];

function ridgeNoise(x, z) {
  return Math.sin(x * 0.0041 + z * 0.0023) * 14 + Math.sin(x * 0.011 - z * 0.0067) * 7
    + Math.sin((x + z) * 0.021) * 3;
}

/** Terrain height in metres at (x, z); at or below zero is sea. */
export function terrainHeight(x, z) {
  let h = -26 + ridgeNoise(x, z) * 0.35;
  for (const [px, pz, ph, pr] of PEAKS) {
    const dx = x - px, dz = z - pz;
    const d2 = (dx * dx + dz * dz) / (pr * pr);
    if (d2 < 4) h += ph * Math.exp(-d2 * 1.6);
  }
  if (h > 4) h += ridgeNoise(x, z) * Math.min(1, h / 90);
  if (h > 0) h *= 0.58; // peaks stack; scale so summits stay below the mail route
  // Flatten the home airfield so the strip sits on a level shelf.
  const r = WORLD.runway;
  const ax = Math.abs(x - r.x), az = Math.abs(z - r.z);
  if (ax < 190 && az < 430) {
    const t = Math.max(0, 1 - Math.max(ax / 190, az / 430));
    const shelf = 34;
    h = h * (1 - t * t) + shelf * (t * t);
    if (ax < r.halfWidth + 26 && az < r.halfLength + 40) h = shelf;
  }
  return h;
}

export const RUNWAY_ALT = 34;

export function onRunway(x, z) {
  const r = WORLD.runway;
  return Math.abs(x - r.x) <= r.halfWidth && Math.abs(z - r.z) <= r.halfLength;
}

// Deterministic scatter: clouds, pines and the lighthouse, seeded once.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const CLOUDS = (() => {
  const rnd = seeded(20261219);
  const out = [];
  for (let i = 0; i < 90; i++) {
    out.push({ x: (rnd() - 0.5) * 5200, y: 300 + rnd() * 260, z: -900 + rnd() * 5600, r: 90 + rnd() * 190, puffs: 3 + (rnd() * 3 | 0), seed: rnd() * 9 });
  }
  return out;
})();

export const PINES = (() => {
  const rnd = seeded(777);
  const out = [];
  for (let i = 0; i < 2600 && out.length < 700; i++) {
    const x = (rnd() - 0.5) * 4200, z = -700 + rnd() * 5200;
    const h = terrainHeight(x, z);
    if (h > 16 && h < 190 && !onRunway(x, z)) out.push({ x, z, h, s: 7 + rnd() * 8 });
  }
  return out;
})();

export const LIGHTHOUSE = { x: 150, z: 520 };
LIGHTHOUSE.h = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
