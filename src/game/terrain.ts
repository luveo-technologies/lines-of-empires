import type { CoverZone, TheaterConfig, TheaterId } from './types';

export const PLAYFIELD_HALF = 150;
export const TERRAIN_SIZE = 600;

export const THEATER_CONFIGS: Record<TheaterId, TheaterConfig> = {
  waterloo: {
    id: 'waterloo',
    name: 'Waterloo 1815',
    battleTitle: 'Ridge of Mont-Saint-Jean',
    subtitle: 'France vs United Kingdom · Rolling Hills',
    playerFaction: 'france',
    enemyFaction: 'britain',
    skyColor: 0xcfdbe6,
    fogColor: 0xd9dfd8,
    fogDensity: 0.0044,
    groundBase: '#5d6e3f',
    groundAlt: '#78844c',
    groundHigh: '#8e8a5c',
    sunColor: 0xffe6bc,
    sunIntensity: 2.35,
    sunPos: [65, 58, 42],
    hemiSky: 0xa8c4e0,
    hemiGround: 0x5c5338,
    waterLevel: null,
    hasRoad: true,
    coverZones: [
      { x: 0, z: -2, radius: 7.5, kind: 'farmhouse', defenseBonus: 0.35 },
      { x: -38, z: -6, radius: 11, kind: 'forest', defenseBonus: 0.28 },
      { x: 38, z: 4, radius: 11, kind: 'forest', defenseBonus: 0.28 },
      { x: -48, z: 24, radius: 9, kind: 'forest', defenseBonus: 0.25 },
      { x: 46, z: -26, radius: 10, kind: 'forest', defenseBonus: 0.25 },
    ],
  },
  italy: {
    id: 'italy',
    name: 'Italian Campaign 1796',
    battleTitle: 'Fields of Marengo',
    subtitle: 'France vs Austria · Alpine Foothills',
    playerFaction: 'france',
    enemyFaction: 'austria',
    skyColor: 0xc4d8eb,
    fogColor: 0xd8dfd5,
    fogDensity: 0.0041,
    groundBase: '#697a41',
    groundAlt: '#8d9150',
    groundHigh: '#9c8f68',
    sunColor: 0xffdfad,
    sunIntensity: 2.5,
    sunPos: [72, 52, -25],
    hemiSky: 0x9ec0e6,
    hemiGround: 0x6b5c3b,
    waterLevel: -0.9,
    hasRoad: true,
    coverZones: [
      { x: 2, z: 4, radius: 7, kind: 'farmhouse', defenseBonus: 0.32 },
      { x: -34, z: -14, radius: 10.5, kind: 'forest', defenseBonus: 0.28 },
      { x: 35, z: -10, radius: 10, kind: 'forest', defenseBonus: 0.26 },
      { x: -44, z: 20, radius: 8.5, kind: 'forest', defenseBonus: 0.24 },
      { x: 44, z: 18, radius: 9.5, kind: 'forest', defenseBonus: 0.24 },
    ],
  },
  egypt: {
    id: 'egypt',
    name: 'Egyptian Campaign 1798',
    battleTitle: 'Sands of Embabeh',
    subtitle: 'France vs Ottoman Empire · Nile Oasis',
    playerFaction: 'france',
    enemyFaction: 'ottoman',
    skyColor: 0xe6d6b5,
    fogColor: 0xe4d2ad,
    fogDensity: 0.0048,
    groundBase: '#c5a46d',
    groundAlt: '#d4b67d',
    groundHigh: '#b59057',
    sunColor: 0xffefc9,
    sunIntensity: 2.65,
    sunPos: [55, 68, 30],
    hemiSky: 0xe8d5b0,
    hemiGround: 0x9b7444,
    waterLevel: -1.1,
    hasRoad: false,
    coverZones: [
      { x: 0, z: -4, radius: 7.5, kind: 'ruins', defenseBonus: 0.32 },
      { x: -34, z: -2, radius: 9.5, kind: 'forest', defenseBonus: 0.24 },
      { x: 36, z: 4, radius: 9.5, kind: 'forest', defenseBonus: 0.24 },
      { x: -46, z: 26, radius: 8.5, kind: 'forest', defenseBonus: 0.2 },
    ],
  },
};

export function getTerrainHeight(theater: TheaterId, x: number, z: number): number {
  const distEdge = Math.max(Math.abs(x), Math.abs(z));
  let h = 0;

  if (theater === 'waterloo') {
    // Twin ridges (Mont-Saint-Jean in north, La Belle Alliance in south) with a shallow valley
    const northRidge = Math.exp(-Math.pow((z + 30) / 17, 2)) * (2.9 + Math.cos(x * 0.045) * 0.8);
    const southRidge = Math.exp(-Math.pow((z - 32) / 19, 2)) * (2.4 + Math.cos(x * 0.04) * 0.6);
    const gentleRoll = Math.sin(x * 0.055) * Math.cos(z * 0.055) * 0.55;
    h = northRidge + southRidge + gentleRoll;
    // Slight flatten around central farmhouse
    const dFarm = Math.hypot(x, z + 2);
    if (dFarm < 14) {
      const f = Math.max(0, 1 - dFarm / 14);
      h = h * (1 - f * 0.65) + 0.35 * (f * 0.65);
    }
  } else if (theater === 'italy') {
    // Rolling foothills with gentle valley stream running East-West
    const northHill = Math.exp(-Math.pow((z + 36) / 20, 2)) * (3.6 + Math.sin(x * 0.06) * 0.9);
    const southHill = Math.exp(-Math.pow((z - 34) / 22, 2)) * 2.5;
    const riverDip = Math.exp(-Math.pow((z - Math.sin(x * 0.055) * 5) / 5.5, 2)) * -1.85;
    const bridgeFlatten = Math.exp(-Math.pow(x / 6.5, 2)) * Math.exp(-Math.pow(z / 8, 2));
    h = northHill + southHill + riverDip * (1 - bridgeFlatten * 0.92) + Math.sin(x * 0.04) * Math.cos(z * 0.05) * 0.45;
  } else {
    // Sweeping desert dunes with distant perimeter cliffs
    const duneA = Math.sin(x * 0.045 + z * 0.03) * 1.35;
    const duneB = Math.cos(x * 0.025 - z * 0.05) * 1.1;
    const westRise = Math.exp(-Math.pow((x + 42) / 20, 2)) * 2.1;
    const oasisDip = Math.exp(-Math.pow(x - 36, 2) / 110 - Math.pow(z - 4, 2) / 110) * -0.9;
    h = duneA + duneB + westRise + oasisDip;
  }

  // Natural perimeter hills/mountains beyond the playable arena so there's never an abrupt edge
  if (distEdge > PLAYFIELD_HALF - 4) {
    const t = Math.min(1, (distEdge - (PLAYFIELD_HALF - 4)) / 48);
    const smooth = t * t * (3 - 2 * t);
    const ridgeNoise = 0.65 + 0.35 * Math.sin(x * 0.075 + z * 0.065) * Math.cos(x * 0.04 - z * 0.08);
    h += smooth * 14 * ridgeNoise;
  }

  return h;
}

export function getTerrainSlope(theater: TheaterId, x: number, z: number): { nx: number; nz: number } {
  const e = 0.8;
  const hL = getTerrainHeight(theater, x - e, z);
  const hR = getTerrainHeight(theater, x + e, z);
  const hD = getTerrainHeight(theater, x, z - e);
  const hU = getTerrainHeight(theater, x, z + e);
  return { nx: (hL - hR) / (2 * e), nz: (hD - hU) / (2 * e) };
}

export function getCoverBonusAt(theater: TheaterId, x: number, z: number): CoverZone | null {
  const zones = THEATER_CONFIGS[theater].coverZones;
  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    const d = Math.hypot(x - zone.x, z - zone.z);
    if (d <= zone.radius) return zone;
  }
  return null;
}

export function clampToPlayfield(x: number, z: number): { x: number; z: number } {
  const limit = PLAYFIELD_HALF - 6;
  return {
    x: Math.max(-limit, Math.min(limit, x)),
    z: Math.max(-limit, Math.min(limit, z)),
  };
}
