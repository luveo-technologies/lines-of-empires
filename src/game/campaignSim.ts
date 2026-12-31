import {
  CampaignArmy,
  CampaignProvince,
  CampaignState,
  TheaterId,
  UNIT_STATS,
  UnitType,
} from './types';

export const CAMPAIGN_SAVE_KEY = 'lines_of_empire_campaign_v1';

export function createCampaign(theater: TheaterId): CampaignState {
  if (theater === 'italy') {
    const provinces: CampaignProvince[] = [
      { id: 'nice', name: 'Nice', x: -34, z: 20, owner: 'player', faction: 'france', income: 110, theater: 'italy', isObjective: false, neighbors: ['mondovi', 'genoa'], terrainHint: 'plains' },
      { id: 'mondovi', name: 'Mondovi', x: -16, z: 10, owner: 'enemy', faction: 'austria', income: 120, theater: 'italy', isObjective: false, neighbors: ['nice', 'turin', 'marengo'], terrainHint: 'hills' },
      { id: 'genoa', name: 'Genoa', x: -8, z: 26, owner: 'enemy', faction: 'austria', income: 140, theater: 'italy', isObjective: false, neighbors: ['nice', 'marengo'], terrainHint: 'fortress' },
      { id: 'turin', name: 'Turin', x: -20, z: -8, owner: 'enemy', faction: 'austria', income: 150, theater: 'italy', isObjective: true, neighbors: ['mondovi', 'milan'], terrainHint: 'plains' },
      { id: 'marengo', name: 'Marengo', x: 2, z: 6, owner: 'enemy', faction: 'austria', income: 135, theater: 'italy', isObjective: false, neighbors: ['mondovi', 'genoa', 'milan', 'lodi'], terrainHint: 'plains' },
      { id: 'milan', name: 'Milan', x: 4, z: -12, owner: 'enemy', faction: 'austria', income: 180, theater: 'italy', isObjective: true, neighbors: ['turin', 'marengo', 'lodi', 'mantua'], terrainHint: 'fortress' },
      { id: 'lodi', name: 'Lodi', x: 18, z: 2, owner: 'enemy', faction: 'austria', income: 130, theater: 'italy', isObjective: false, neighbors: ['marengo', 'milan', 'mantua'], terrainHint: 'hills' },
      { id: 'mantua', name: 'Mantua', x: 30, z: -8, owner: 'enemy', faction: 'austria', income: 200, theater: 'italy', isObjective: true, neighbors: ['milan', 'lodi'], terrainHint: 'fortress' },
    ];
    const armies: CampaignArmy[] = [
      { id: 'fr_italy', name: 'Army of Italy', faction: 'france', side: 'player', provinceId: 'nice', units: ['general', 'guard', 'line', 'line', 'line', 'skirmisher', 'cavalry', 'artillery'], movedThisTurn: false },
      { id: 'au_1', name: 'Beaulieu Corps', faction: 'austria', side: 'enemy', provinceId: 'marengo', units: ['general', 'line', 'line', 'skirmisher', 'cavalry', 'artillery'], movedThisTurn: false },
      { id: 'au_2', name: 'Milan Garrison', faction: 'austria', side: 'enemy', provinceId: 'milan', units: ['general', 'guard', 'line', 'line', 'cavalry'], movedThisTurn: false },
      { id: 'au_3', name: 'Mantua Fortress', faction: 'austria', side: 'enemy', provinceId: 'mantua', units: ['general', 'guard', 'line', 'line', 'line', 'cavalry', 'artillery'], movedThisTurn: false },
    ];
    return {
      id: 'italy',
      name: 'Italian Campaign',
      year: '1796',
      playerFaction: 'france',
      enemyFaction: 'austria',
      turn: 1,
      gold: 360,
      selectedProvinceId: 'nice',
      provinces,
      armies,
      pendingBattle: null,
      status: 'active',
      logMessage: 'March from Nice toward Milan and Mantua.',
    };
  }

  if (theater === 'egypt') {
    const provinces: CampaignProvince[] = [
      { id: 'alexandria', name: 'Alexandria', x: -30, z: -12, owner: 'player', faction: 'france', income: 120, theater: 'egypt', isObjective: false, neighbors: ['damanhur', 'rosetta'], terrainHint: 'fortress' },
      { id: 'rosetta', name: 'Rosetta', x: -12, z: -18, owner: 'enemy', faction: 'ottoman', income: 110, theater: 'egypt', isObjective: false, neighbors: ['alexandria', 'mansoura'], terrainHint: 'desert' },
      { id: 'damanhur', name: 'Damanhur', x: -16, z: 4, owner: 'enemy', faction: 'ottoman', income: 115, theater: 'egypt', isObjective: false, neighbors: ['alexandria', 'embabeh'], terrainHint: 'desert' },
      { id: 'mansoura', name: 'Mansoura', x: 8, z: -14, owner: 'enemy', faction: 'ottoman', income: 135, theater: 'egypt', isObjective: false, neighbors: ['rosetta', 'cairo', 'acre'], terrainHint: 'desert' },
      { id: 'embabeh', name: 'Pyramids', x: -2, z: 16, owner: 'enemy', faction: 'ottoman', income: 160, theater: 'egypt', isObjective: true, neighbors: ['damanhur', 'cairo'], terrainHint: 'desert' },
      { id: 'cairo', name: 'Cairo', x: 14, z: 10, owner: 'enemy', faction: 'ottoman', income: 200, theater: 'egypt', isObjective: true, neighbors: ['embabeh', 'mansoura', 'acre'], terrainHint: 'fortress' },
      { id: 'acre', name: 'Acre', x: 34, z: -10, owner: 'enemy', faction: 'ottoman', income: 190, theater: 'egypt', isObjective: true, neighbors: ['mansoura', 'cairo'], terrainHint: 'fortress' },
    ];
    const armies: CampaignArmy[] = [
      { id: 'fr_egypt', name: 'Army of the Orient', faction: 'france', side: 'player', provinceId: 'alexandria', units: ['general', 'guard', 'line', 'line', 'line', 'skirmisher', 'cavalry', 'artillery'], movedThisTurn: false },
      { id: 'ot_1', name: 'Mamluk Host', faction: 'ottoman', side: 'enemy', provinceId: 'embabeh', units: ['general', 'line', 'line', 'cavalry', 'cavalry', 'artillery'], movedThisTurn: false },
      { id: 'ot_2', name: 'Cairo Garrison', faction: 'ottoman', side: 'enemy', provinceId: 'cairo', units: ['general', 'guard', 'line', 'line', 'skirmisher', 'cavalry'], movedThisTurn: false },
      { id: 'ot_3', name: 'Acre Defenders', faction: 'ottoman', side: 'enemy', provinceId: 'acre', units: ['general', 'guard', 'line', 'line', 'line', 'artillery'], movedThisTurn: false },
    ];
    return {
      id: 'egypt',
      name: 'Egyptian Campaign',
      year: '1798',
      playerFaction: 'france',
      enemyFaction: 'ottoman',
      turn: 1,
      gold: 380,
      selectedProvinceId: 'alexandria',
      provinces,
      armies,
      pendingBattle: null,
      status: 'active',
      logMessage: 'Secure the Pyramids, Cairo, and Acre.',
    };
  }

  // Waterloo / Europe 1815 campaign
  const provinces: CampaignProvince[] = [
    { id: 'paris', name: 'Paris', x: -32, z: 22, owner: 'player', faction: 'france', income: 160, theater: 'waterloo', isObjective: false, neighbors: ['charleroi', 'lille'], terrainHint: 'fortress' },
    { id: 'lille', name: 'Lille', x: -26, z: -2, owner: 'player', faction: 'france', income: 110, theater: 'waterloo', isObjective: false, neighbors: ['paris', 'quatre_bras', 'charleroi'], terrainHint: 'plains' },
    { id: 'charleroi', name: 'Charleroi', x: -4, z: 12, owner: 'enemy', faction: 'britain', income: 120, theater: 'waterloo', isObjective: false, neighbors: ['paris', 'lille', 'ligny', 'quatre_bras'], terrainHint: 'hills' },
    { id: 'quatre_bras', name: 'Quatre Bras', x: -2, z: -8, owner: 'enemy', faction: 'britain', income: 140, theater: 'waterloo', isObjective: false, neighbors: ['lille', 'charleroi', 'waterloo'], terrainHint: 'hills' },
    { id: 'ligny', name: 'Ligny', x: 16, z: 10, owner: 'enemy', faction: 'britain', income: 145, theater: 'waterloo', isObjective: false, neighbors: ['charleroi', 'waterloo', 'namur'], terrainHint: 'plains' },
    { id: 'waterloo', name: 'Waterloo', x: 14, z: -14, owner: 'enemy', faction: 'britain', income: 185, theater: 'waterloo', isObjective: true, neighbors: ['quatre_bras', 'ligny', 'brussels'], terrainHint: 'hills' },
    { id: 'namur', name: 'Namur', x: 34, z: 8, owner: 'enemy', faction: 'britain', income: 150, theater: 'waterloo', isObjective: true, neighbors: ['ligny', 'brussels'], terrainHint: 'fortress' },
    { id: 'brussels', name: 'Brussels', x: 32, z: -16, owner: 'enemy', faction: 'britain', income: 220, theater: 'waterloo', isObjective: true, neighbors: ['waterloo', 'namur'], terrainHint: 'fortress' },
  ];
  const armies: CampaignArmy[] = [
    { id: 'fr_nord', name: 'Armee du Nord', faction: 'france', side: 'player', provinceId: 'paris', units: ['general', 'guard', 'line', 'line', 'line', 'skirmisher', 'cavalry', 'artillery'], movedThisTurn: false },
    { id: 'uk_1', name: 'Advance Guard', faction: 'britain', side: 'enemy', provinceId: 'charleroi', units: ['general', 'line', 'line', 'skirmisher', 'cavalry'], movedThisTurn: false },
    { id: 'uk_2', name: 'Allied Line', faction: 'britain', side: 'enemy', provinceId: 'waterloo', units: ['general', 'guard', 'line', 'line', 'line', 'cavalry', 'artillery'], movedThisTurn: false },
    { id: 'uk_3', name: 'Brussels Reserve', faction: 'britain', side: 'enemy', provinceId: 'brussels', units: ['general', 'guard', 'line', 'line', 'cavalry', 'artillery'], movedThisTurn: false },
  ];
  return {
    id: 'waterloo',
    name: 'Hundred Days',
    year: '1815',
    playerFaction: 'france',
    enemyFaction: 'britain',
    turn: 1,
    gold: 400,
    selectedProvinceId: 'paris',
    provinces,
    armies,
    pendingBattle: null,
    status: 'active',
    logMessage: 'Cross the Sambre to seize Waterloo and Brussels.',
  };
}

export function getPlayerArmy(state: CampaignState): CampaignArmy | null {
  return state.armies.find((a) => a.side === 'player') ?? null;
}

export function canMarchTo(state: CampaignState, targetProvinceId: string): boolean {
  if (state.status !== 'active' || state.pendingBattle) return false;
  const playerArmy = getPlayerArmy(state);
  if (!playerArmy || playerArmy.movedThisTurn) return false;
  const cur = state.provinces.find((p) => p.id === playerArmy.provinceId);
  if (!cur) return false;
  return cur.neighbors.includes(targetProvinceId);
}

export function marchPlayerArmy(state: CampaignState, targetProvinceId: string): CampaignState {
  if (!canMarchTo(state, targetProvinceId)) return state;
  const playerArmy = getPlayerArmy(state);
  const target = state.provinces.find((p) => p.id === targetProvinceId);
  if (!playerArmy || !target) return state;

  const next: CampaignState = structuredClone(state);
  const army = next.armies.find((a) => a.id === playerArmy.id)!;
  const prov = next.provinces.find((p) => p.id === targetProvinceId)!;
  const enemyArmy = next.armies.find((a) => a.side === 'enemy' && a.provinceId === targetProvinceId) ?? null;

  army.movedThisTurn = true;
  next.selectedProvinceId = targetProvinceId;

  if (prov.owner === 'enemy') {
    next.pendingBattle = {
      provinceId: prov.id,
      provinceName: prov.name,
      theater: prov.theater,
      attackerArmyId: army.id,
      defenderArmyId: enemyArmy ? enemyArmy.id : null,
    };
    next.logMessage = `Armies clash at ${prov.name}. Ready for battle.`;
  } else {
    army.provinceId = prov.id;
    next.logMessage = `${army.name} marched to ${prov.name}.`;
  }
  return next;
}

export function recruitUnit(state: CampaignState, unitType: UnitType): CampaignState {
  if (state.status !== 'active') return state;
  const playerArmy = getPlayerArmy(state);
  if (!playerArmy) return state;
  const cost = UNIT_STATS[unitType].cost;
  if (cost <= 0 || state.gold < cost || playerArmy.units.length >= 10) return state;

  const next: CampaignState = structuredClone(state);
  const army = next.armies.find((a) => a.id === playerArmy.id)!;
  next.gold -= cost;
  army.units.push(unitType);
  next.logMessage = `Recruited ${UNIT_STATS[unitType].label} (-${cost}g).`;
  return next;
}

export function resolveCampaignBattle(state: CampaignState, victory: boolean): CampaignState {
  if (!state.pendingBattle) return state;
  const next: CampaignState = structuredClone(state);
  const battle = next.pendingBattle!;
  const prov = next.provinces.find((p) => p.id === battle.provinceId)!;
  const playerArmy = next.armies.find((a) => a.id === battle.attackerArmyId)!;

  if (victory) {
    prov.owner = 'player';
    prov.faction = next.playerFaction;
    playerArmy.provinceId = prov.id;
    if (battle.defenderArmyId) {
      next.armies = next.armies.filter((a) => a.id !== battle.defenderArmyId);
    }
    const reward = prov.income + 100;
    next.gold += reward;
    next.logMessage = `Victory at ${prov.name}! Captured province (+${reward}g).`;
  } else {
    // Retreat & lose 1 regiment if army is large
    if (playerArmy.units.length > 5) {
      playerArmy.units.pop();
    }
    next.logMessage = `Repulsed at ${prov.name}. Regroup and reinforce.`;
  }

  next.pendingBattle = null;

  const objectivesLeft = next.provinces.filter((p) => p.isObjective && p.owner !== 'player').length;
  if (objectivesLeft === 0) {
    next.status = 'victory';
    next.logMessage = `${next.name} won in ${next.turn} turns!`;
  }
  return next;
}

export function endCampaignTurn(state: CampaignState): CampaignState {
  if (state.status !== 'active' || state.pendingBattle) return state;
  const next: CampaignState = structuredClone(state);
  next.turn += 1;

  const income = next.provinces
    .filter((p) => p.owner === 'player')
    .reduce((s, p) => s + p.income, 0);
  next.gold += income;

  for (const a of next.armies) {
    a.movedThisTurn = false;
  }

  next.logMessage = `Turn ${next.turn}: +${income}g treasury collected.`;
  return next;
}

const VALID_THEATERS: TheaterId[] = ['waterloo', 'italy', 'egypt'];
const VALID_UNITS: UnitType[] = ['line', 'guard', 'skirmisher', 'cavalry', 'artillery', 'general'];

export function saveCampaignSafe(state: CampaignState): void {
  try {
    localStorage.setItem(CAMPAIGN_SAVE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota or unavailable; fail silently without crashing
  }
}

export function loadCampaignSafe(): CampaignState | null {
  try {
    const raw = localStorage.getItem(CAMPAIGN_SAVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Partial<CampaignState>;
    if (
      typeof obj.id !== 'string' ||
      !VALID_THEATERS.includes(obj.id as TheaterId) ||
      typeof obj.turn !== 'number' ||
      !Number.isFinite(obj.turn) ||
      typeof obj.gold !== 'number' ||
      !Number.isFinite(obj.gold) ||
      !Array.isArray(obj.provinces) ||
      !Array.isArray(obj.armies) ||
      obj.provinces.length < 3 ||
      obj.armies.length < 1
    ) {
      return null;
    }
    // Validate army unit types strictly
    for (const a of obj.armies) {
      if (!a || !Array.isArray(a.units) || !a.units.every((u) => VALID_UNITS.includes(u))) {
        return null;
      }
    }
    return obj as CampaignState;
  } catch {
    return null;
  }
}
