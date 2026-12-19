// Aurora Courier: shared constants and the three mail sorties.
export const WORLD = {
  seaLevel: 0,
  runway: { x: 0, z: 0, halfWidth: 15, halfLength: 280, heading: 0 },
  ceiling: 620,
  stallSpeed: 23,
  maxSpeed: 78,
};

export const PALETTES = [
  { name: 'Dawn Post', skyTop: '#2b4a7a', skyMid: '#e8906f', skyLow: '#ffd9a0', sun: '#fff3c4',
    sea: '#1d5f74', seaFar: '#7fb3b8', fog: 'rgba(255,205,160,', grass: [86, 150, 84], rock: [122, 106, 96], sand: [232, 205, 150] },
  { name: 'Storm Mail', skyTop: '#33404f', skyMid: '#7d8b96', skyLow: '#c8cdd0', sun: '#e8ecec',
    sea: '#274b57', seaFar: '#6d8a91', fog: 'rgba(190,200,205,', grass: [70, 122, 78], rock: [96, 96, 100], sand: [205, 190, 155] },
  { name: 'Aurora Run', skyTop: '#101d3d', skyMid: '#274b6e', skyLow: '#7fd8b0', sun: '#dfffe9',
    sea: '#123a4d', seaFar: '#3d7d8c', fog: 'rgba(120,220,180,', grass: [52, 110, 84], rock: [84, 88, 110], sand: [190, 185, 160] },
];

// Rings are [x, altitude, z]; every sortie starts on the runway and ends by landing back on it.
export const MISSIONS = [
  {
    name: 'Sortie 1 — Dawn Post', palette: 0, fuel: 100, wind: 0, par: 150,
    brief: 'Five lantern rings over the home islands. Thread each ring, then land on the strip.',
    rings: [[0, 150, 900], [420, 190, 1700], [900, 230, 2400], [500, 290, 3200], [-250, 230, 2500]],
  },
  {
    name: 'Sortie 2 — Storm Mail', palette: 1, fuel: 88, wind: 7, par: 210,
    brief: 'A crosswind pushes you off line and the tanks are not full. Seven rings, no wasted climbs.',
    rings: [[-300, 170, 1000], [-850, 230, 1900], [-500, 260, 2900], [250, 320, 3500], [950, 230, 2900], [800, 240, 1800], [200, 160, 1100]],
  },
  {
    name: 'Sortie 3 — Aurora Run', palette: 2, fuel: 80, wind: 4, par: 260,
    brief: 'Nine rings under the aurora, the last ones low over the water. Bring the Puffin home.',
    rings: [[350, 200, 900], [1050, 280, 1600], [1400, 230, 2600], [700, 320, 3600], [-200, 280, 4100],
            [-1050, 300, 3300], [-1350, 230, 2200], [-800, 170, 1300], [-150, 120, 700]],
  },
];

export const KEYS_HELP = [
  ['W / S', 'throttle up / down'], ['A D or ← →', 'bank left / right'],
  ['↑ / ↓', 'nose down / up (stick)'], ['Mouse', 'steer while held'],
  ['F', 'flaps'], ['G', 'landing gear'], ['Space', 'brakes'],
  ['C', 'camera'], ['P', 'pause'], ['R', 'restart sortie'], ['M', 'mute'],
];
