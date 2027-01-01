export type FactionId = 'france' | 'britain' | 'austria' | 'prussia' | 'ottoman';

export type UnitType = 'line' | 'guard' | 'skirmisher' | 'cavalry' | 'artillery' | 'general';

export type QualityLevel = 'potato' | 'low' | 'medium' | 'epic';

export const QUALITY_PRESETS: Record<QualityLevel, {
  name: string;
  infantrySegments: number;
  sphereSegments: number;
  cylinderSegments: number;
  enableTextures: boolean;
  enableNormalMaps: boolean;
  shadowMapSize: number;
  description: string;
}> = {
  potato: {
    name: 'Potato',
    infantrySegments: 4,
    sphereSegments: 6,
    cylinderSegments: 6,
    enableTextures: false,
    enableNormalMaps: false,
    shadowMapSize: 512,
    description: 'For potatoes',
  },
  low: {
    name: 'Low',
    infantrySegments: 6,
    sphereSegments: 8,
    cylinderSegments: 8,
    enableTextures: false,
    enableNormalMaps: false,
    shadowMapSize: 1024,
    description: 'Basic but playable',
  },
  medium: {
    name: 'Medium',
    infantrySegments: 8,
    sphereSegments: 12,
    cylinderSegments: 12,
    enableTextures: true,
    enableNormalMaps: true,
    shadowMapSize: 1024,
    description: 'Balanced detail',
  },
  epic: {
    name: 'Epic',
    infantrySegments: 12,
    sphereSegments: 16,
    cylinderSegments: 16,
    enableTextures: true,
    enableNormalMaps: true,
    shadowMapSize: 2048,
    description: 'Maximum glory!',
  },
};

export type FormationType = 'line' | 'column' | 'square' | 'skirmish';

export type UnitStatus = 'steady' | 'shaken' | 'wavering' | 'routing' | 'broken';

export type TheaterId = 'waterloo' | 'italy' | 'egypt';

export type BattleMode = 'wego' | 'live';

export type BattlePhase = 'planning' | 'executing' | 'victory' | 'defeat';

export type AppScreen = 'title' | 'campaign' | 'battle' | 'infantry';

export interface FactionPalette {
  id: FactionId;
  name: string;
  shortName: string;
  coat: number;
  facing: number;
  trouser: number;
  banner: string;
  bannerAccent: string;
  plume: number;
}

export const FACTION_PALETTES: Record<FactionId, FactionPalette> = {
  france: {
    id: 'france',
    name: 'French Empire',
    shortName: 'France',
    coat: 0x1d3b72,
    facing: 0xc92c2c,
    trouser: 0xf0ece1,
    banner: '#1d3b72',
    bannerAccent: '#d9b45a',
    plume: 0xd12e2e,
  },
  britain: {
    id: 'britain',
    name: 'United Kingdom',
    shortName: 'Britain',
    coat: 0xa82024,
    facing: 0x1d3b72,
    trouser: 0xd9d4c7,
    banner: '#a82024',
    bannerAccent: '#f2e8c9',
    plume: 0xf5f0e6,
  },
  austria: {
    id: 'austria',
    name: 'Austrian Empire',
    shortName: 'Austria',
    coat: 0xe6e1d3,
    facing: 0x1e252e,
    trouser: 0x456084,
    banner: '#e6e1d3',
    bannerAccent: '#1f2328',
    plume: 0x2b2d2f,
  },
  prussia: {
    id: 'prussia',
    name: 'Kingdom of Prussia',
    shortName: 'Prussia',
    coat: 0x17253d,
    facing: 0xd43038,
    trouser: 0x8e9299,
    banner: '#17253d',
    bannerAccent: '#e8e2d5',
    plume: 0x1f242c,
  },
  ottoman: {
    id: 'ottoman',
    name: 'Ottoman Empire',
    shortName: 'Ottoman',
    coat: 0x9c2828,
    facing: 0x1f6b56,
    trouser: 0xdfd3b4,
    banner: '#8f2222',
    bannerAccent: '#e0bc66',
    plume: 0xf2ebd9,
  },
};

export interface UnitStats {
  type: UnitType;
  label: string;
  shortLabel: string;
  role: string;
  maxStrength: number;
  speed: number;
  turnSpeed: number;
  range: number;
  minRange: number;
  firepower: number;
  melee: number;
  defense: number;
  moraleBase: number;
  reloadTime: number;
  ammo: number;
  cost: number;
  visualCount: number;
  allowedFormations: FormationType[];
}

export const UNIT_STATS: Record<UnitType, UnitStats> = {
  line: {
    type: 'line',
    label: 'Line Infantry',
    shortLabel: 'Line',
    role: 'Volley fire & square defense',
    maxStrength: 120,
    speed: 8.5,
    turnSpeed: 1.45,
    range: 68,
    minRange: 0,
    firepower: 1.0,
    melee: 1.0,
    defense: 1.0,
    moraleBase: 76,
    reloadTime: 12,
    ammo: 28,
    cost: 120,
    visualCount: 24,
    allowedFormations: ['line', 'column', 'square'],
  },
  guard: {
    type: 'guard',
    label: 'Imperial Guard',
    shortLabel: 'Guard',
    role: 'Elite shock & steadfast morale',
    maxStrength: 100,
    speed: 9.0,
    turnSpeed: 1.6,
    range: 72,
    minRange: 0,
    firepower: 1.28,
    melee: 1.38,
    defense: 1.22,
    moraleBase: 94,
    reloadTime: 11,
    ammo: 30,
    cost: 220,
    visualCount: 24,
    allowedFormations: ['line', 'column', 'square'],
  },
  skirmisher: {
    type: 'skirmisher',
    label: 'Light Voltigeurs',
    shortLabel: 'Skirm',
    role: 'Long-range loose harassment',
    maxStrength: 80,
    speed: 11.0,
    turnSpeed: 2.2,
    range: 86,
    minRange: 0,
    firepower: 0.85,
    melee: 0.65,
    defense: 0.85,
    moraleBase: 70,
    reloadTime: 10,
    ammo: 34,
    cost: 110,
    visualCount: 18,
    allowedFormations: ['skirmish', 'line', 'column'],
  },
  cavalry: {
    type: 'cavalry',
    label: 'Cuirassiers',
    shortLabel: 'Cav',
    role: 'Fast flank & shock charge',
    maxStrength: 60,
    speed: 19.0,
    turnSpeed: 2.1,
    range: 0,
    minRange: 0,
    firepower: 0,
    melee: 2.1,
    defense: 1.15,
    moraleBase: 82,
    reloadTime: 0,
    ammo: 0,
    cost: 180,
    visualCount: 12,
    allowedFormations: ['line', 'column'],
  },
  artillery: {
    type: 'artillery',
    label: '12-pdr Battery',
    shortLabel: 'Arty',
    role: 'Long-range shot & canister',
    maxStrength: 36,
    speed: 4.1,
    turnSpeed: 0.85,
    range: 148,
    minRange: 16,
    firepower: 2.4,
    melee: 0.3,
    defense: 0.45,
    moraleBase: 68,
    reloadTime: 15,
    ammo: 24,
    cost: 210,
    visualCount: 3,
    allowedFormations: ['line'],
  },
  general: {
    type: 'general',
    label: 'General Staff',
    shortLabel: 'Gen',
    role: 'Command morale aura & rally',
    maxStrength: 24,
    speed: 11.4,
    turnSpeed: 2.5,
    range: 0,
    minRange: 0,
    firepower: 0,
    melee: 1.35,
    defense: 1.2,
    moraleBase: 100,
    reloadTime: 0,
    ammo: 0,
    cost: 0,
    visualCount: 4,
    allowedFormations: ['line', 'column'],
  },
};

export interface UnitOrder {
  moveX: number;
  moveZ: number;
  facing: number;
  targetId: string | null;
  charge: boolean;
  holdFire: boolean;
  targetFormation: FormationType;
}

export interface BattleUnit {
  id: string;
  name: string;
  side: 'player' | 'enemy';
  faction: FactionId;
  type: UnitType;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  formation: FormationType;
  transitionTimer: number;
  strength: number;
  maxStrength: number;
  morale: number;
  fatigue: number;
  ammo: number;
  reloadTimer: number;
  rallyCooldown: number;
  chargeTimer: number;
  inMelee: boolean;
  status: UnitStatus;
  lastHitTime: number;
  flashTimer: number;
  volleyAnim: number;
  casualtiesDealt: number;
  order: UnitOrder;
  /** Per-soldier stagger offsets (0-1) so soldiers fire/reload at different times */
  soldierOffsets: number[];
  /** Reload progress 0..1 within current reload cycle for staggered visual */
  reloadProgress: number;
  /** Whether the unit is currently reloading */
  isReloading: boolean;
  /** Unit-level push factor: how aggressively the unit advances as a whole */
  unitPush: number;
}

export interface SimEvent {
  kind: 'volley' | 'cannon' | 'impact' | 'charge' | 'clash' | 'rout' | 'rally' | 'hit' | 'reload';
  x: number;
  y: number;
  z: number;
  tx?: number;
  ty?: number;
  tz?: number;
  side?: 'player' | 'enemy';
  count?: number;
  heavy?: boolean;
}

export interface BattleState {
  theater: TheaterId;
  playerFaction: FactionId;
  enemyFaction: FactionId;
  mode: BattleMode;
  phase: BattlePhase;
  turn: number;
  executionTimer: number;
  turnDuration: number;
  elapsedTime: number;
  paused: boolean;
  units: BattleUnit[];
  selectedUnitId: string | null;
  playerInitial: number;
  enemyInitial: number;
  outcomeReason: string;
  title: string;
  subtitle: string;
}

export interface BattleSummary {
  victory: boolean;
  theater: TheaterId;
  turns: number;
  elapsedTime: number;
  playerRemaining: number;
  playerLost: number;
  enemyRemaining: number;
  enemyLost: number;
  reason: string;
  fromCampaignProvinceId: string | null;
}

export interface CampaignArmy {
  id: string;
  name: string;
  faction: FactionId;
  side: 'player' | 'enemy';
  provinceId: string;
  units: UnitType[];
  movedThisTurn: boolean;
}

export interface CampaignProvince {
  id: string;
  name: string;
  x: number;
  z: number;
  owner: 'player' | 'enemy';
  faction: FactionId;
  income: number;
  theater: TheaterId;
  isObjective: boolean;
  neighbors: string[];
  terrainHint: 'plains' | 'hills' | 'desert' | 'fortress';
}

export interface CampaignState {
  id: TheaterId;
  name: string;
  year: string;
  playerFaction: FactionId;
  enemyFaction: FactionId;
  turn: number;
  gold: number;
  selectedProvinceId: string | null;
  provinces: CampaignProvince[];
  armies: CampaignArmy[];
  pendingBattle: {
    provinceId: string;
    provinceName: string;
    theater: TheaterId;
    attackerArmyId: string;
    defenderArmyId: string | null;
  } | null;
  status: 'active' | 'victory' | 'defeat';
  logMessage: string;
}

export interface CoverZone {
  x: number;
  z: number;
  radius: number;
  kind: 'forest' | 'farmhouse' | 'ruins';
  defenseBonus: number;
}

export interface TheaterConfig {
  id: TheaterId;
  name: string;
  battleTitle: string;
  subtitle: string;
  playerFaction: FactionId;
  enemyFaction: FactionId;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  groundBase: string;
  groundAlt: string;
  groundHigh: string;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  waterLevel: number | null;
  hasRoad: boolean;
  coverZones: CoverZone[];
}
