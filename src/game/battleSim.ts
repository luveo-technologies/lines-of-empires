import { clampToPlayfield, getCoverBonusAt, getTerrainHeight, THEATER_CONFIGS } from './terrain';
import {
  BattleMode,
  BattleState,
  BattleSummary,
  BattleUnit,
  FactionId,
  FormationType,
  SimEvent,
  TheaterId,
  UNIT_STATS,
  UnitStatus,
  UnitType,
} from './types';

export const DEFAULT_TURN_DURATION = 7.5;

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function angleDiff(from: number, to: number): number {
  return normalizeAngle(to - from);
}

export function getFormationDimensions(
  type: UnitType,
  formation: FormationType,
  strength: number,
  maxStrength: number,
): { width: number; depth: number; ranks: number; files: number } {
  const ratio = Math.max(0.25, Math.min(1, strength / Math.max(1, maxStrength)));
  if (type === 'artillery') {
    return { width: 9.2, depth: 3.4, ranks: 1, files: 3 };
  }
  if (type === 'general') {
    return { width: 5.0, depth: 2.8, ranks: 1, files: 4 };
  }
  if (type === 'cavalry') {
    if (formation === 'column') {
      return { width: 4.8 * Math.sqrt(ratio), depth: 9.0 * Math.sqrt(ratio), ranks: 4, files: 3 };
    }
    return { width: 10.5 * Math.sqrt(ratio), depth: 3.6, ranks: 2, files: 6 };
  }
  if (type === 'skirmisher' || formation === 'skirmish') {
    return { width: 14.5 * Math.sqrt(ratio), depth: 5.2, ranks: 2, files: 9 };
  }
  if (formation === 'square') {
    const side = 6.2 * Math.sqrt(ratio);
    return { width: side, depth: side, ranks: 4, files: 4 };
  }
  if (formation === 'column') {
    return { width: 5.2, depth: 10.5 * Math.sqrt(ratio), ranks: 6, files: 4 };
  }
  // Line formation
  return { width: 13.8 * Math.sqrt(ratio), depth: 3.1, ranks: 2, files: 12 };
}

export function getSoldierLocalSlots(
  unit: BattleUnit,
): Array<{ lx: number; lz: number; angleOffset: number }> {
  const stats = UNIT_STATS[unit.type];
  const maxVisual = stats.visualCount;
  const aliveRatio = unit.strength / Math.max(1, unit.maxStrength);
  const count = unit.strength <= 0 ? 0 : Math.max(1, Math.round(maxVisual * aliveRatio));
  const dims = getFormationDimensions(unit.type, unit.formation, unit.strength, unit.maxStrength);
  const slots: Array<{ lx: number; lz: number; angleOffset: number }> = [];

  if (unit.type === 'artillery') {
    const spacing = dims.width / Math.max(1, count);
    for (let i = 0; i < count; i++) {
      slots.push({
        lx: (i - (count - 1) / 2) * spacing,
        lz: 0,
        angleOffset: 0,
      });
    }
    return slots;
  }

  if (unit.formation === 'square' && (unit.type === 'line' || unit.type === 'guard')) {
    const half = Math.max(2.1, dims.width * 0.48);
    for (let i = 0; i < count; i++) {
      const sideIdx = i % 4;
      const alongIdx = Math.floor(i / 4);
      const perSide = Math.ceil(count / 4);
      const t = perSide > 1 ? (alongIdx / (perSide - 1) - 0.5) * 2 : 0;
      const spread = half * 0.88;
      if (sideIdx === 0) slots.push({ lx: t * spread, lz: half, angleOffset: 0 });
      else if (sideIdx === 1) slots.push({ lx: t * spread, lz: -half, angleOffset: Math.PI });
      else if (sideIdx === 2) slots.push({ lx: half, lz: t * spread, angleOffset: Math.PI / 2 });
      else slots.push({ lx: -half, lz: t * spread, angleOffset: -Math.PI / 2 });
    }
    return slots;
  }

  const ranks = unit.formation === 'column' ? Math.max(3, Math.ceil(Math.sqrt(count * 1.8))) : unit.type === 'general' ? 1 : 2;
  const files = Math.ceil(count / ranks);
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / files);
    const f = i % files;
    const rowCount = r === ranks - 1 ? count - r * files : files;
    const lx = rowCount > 1 ? ((f / (rowCount - 1)) - 0.5) * dims.width : 0;
    const lz = ranks > 1 ? ((0.5 - r / (ranks - 1)) * dims.depth) : 0;
    // Slight organic scatter for skirmishers
    const jitterX = unit.formation === 'skirmish' ? Math.sin(i * 12.9898) * 0.65 : 0;
    const jitterZ = unit.formation === 'skirmish' ? Math.cos(i * 78.233) * 0.75 : 0;
    slots.push({ lx: lx + jitterX, lz: lz + jitterZ, angleOffset: 0 });
  }
  return slots;
}

export function createBattleUnit(
  id: string,
  name: string,
  side: 'player' | 'enemy',
  faction: FactionId,
  type: UnitType,
  x: number,
  z: number,
  facing: number,
): BattleUnit {
  const stats = UNIT_STATS[type];
  const formation: FormationType = type === 'skirmisher' ? 'skirmish' : 'line';
  // Generate per-soldier stagger offsets for realistic staggered fire/reload
  const visualCount = stats.visualCount;
  const soldierOffsets: number[] = [];
  for (let i = 0; i < visualCount; i++) {
    // Distribute soldiers across the reload cycle with some clustering for realism
    soldierOffsets.push(Math.random());
  }
  return {
    id,
    name,
    side,
    faction,
    type,
    x,
    z,
    vx: 0,
    vz: 0,
    facing,
    formation,
    transitionTimer: 0,
    strength: stats.maxStrength,
    maxStrength: stats.maxStrength,
    morale: stats.moraleBase,
    fatigue: 0,
    ammo: stats.ammo,
    reloadTimer: Math.random() * 0.6,
    rallyCooldown: 0,
    chargeTimer: 0,
    inMelee: false,
    status: 'steady',
    lastHitTime: -10,
    flashTimer: 0,
    volleyAnim: 0,
    casualtiesDealt: 0,
    order: {
      moveX: x,
      moveZ: z,
      facing,
      targetId: null,
      charge: false,
      holdFire: false,
      targetFormation: formation,
    },
    soldierOffsets,
    reloadProgress: 0,
    isReloading: false,
    unitPush: 0,
  };
}

function getDefaultArmyRoster(side: 'player' | 'enemy', faction: FactionId): UnitType[] {
  if (side === 'player') {
    return ['general', 'guard', 'line', 'line', 'line', 'skirmisher', 'cavalry', 'artillery'];
  }
  if (faction === 'ottoman') {
    return ['general', 'line', 'line', 'line', 'skirmisher', 'cavalry', 'cavalry', 'artillery'];
  }
  return ['general', 'guard', 'line', 'line', 'line', 'skirmisher', 'cavalry', 'artillery'];
}

function unitRegimentName(faction: FactionId, type: UnitType, idx: number): string {
  const num = idx + 1;
  if (faction === 'france') {
    if (type === 'general') return 'Napoleon\'s Staff';
    if (type === 'guard') return 'Old Guard';
    if (type === 'skirmisher') return `${num}e Voltigeurs`;
    if (type === 'cavalry') return `${num}e Cuirassiers`;
    if (type === 'artillery') return 'Grand Battery';
    return `${num}e de Ligne`;
  }
  if (faction === 'britain') {
    if (type === 'general') return 'Wellington\'s Staff';
    if (type === 'guard') return 'Foot Guards';
    if (type === 'skirmisher') return '95th Rifles';
    if (type === 'cavalry') return 'Scots Greys';
    if (type === 'artillery') return 'Royal Artillery';
    return `${num === 1 ? '42nd' : num === 2 ? '33rd' : `${num}th`} Foot`;
  }
  if (faction === 'austria') {
    if (type === 'general') return 'Archduke Staff';
    if (type === 'guard') return 'Grenadiers';
    if (type === 'skirmisher') return 'Grenz Jagers';
    if (type === 'cavalry') return 'Hussars';
    if (type === 'artillery') return 'Imperial Battery';
    return `${num}st Infantry`;
  }
  if (faction === 'ottoman') {
    if (type === 'general') return 'Pasha Guard';
    if (type === 'guard') return 'Janissaries';
    if (type === 'skirmisher') return 'Bashi-Bazouk';
    if (type === 'cavalry') return 'Mamluk Horse';
    if (type === 'artillery') return 'Sultan Battery';
    return `${num}st Nizam`;
  }
  if (type === 'general') return 'Blucher Staff';
  if (type === 'guard') return 'Life Guard';
  if (type === 'skirmisher') return 'Jagers';
  if (type === 'cavalry') return 'Lancers';
  if (type === 'artillery') return 'Field Battery';
  return `${num}th Musketeers`;
}

export function createBattleState(
  theater: TheaterId,
  mode: BattleMode = 'live',
  customPlayerRoster?: UnitType[],
  customEnemyRoster?: UnitType[],
  overrideTitle?: string,
  overrideSubtitle?: string,
): BattleState {
  const cfg = THEATER_CONFIGS[theater];
  const playerRoster = customPlayerRoster && customPlayerRoster.length > 0
    ? customPlayerRoster
    : getDefaultArmyRoster('player', cfg.playerFaction);
  const enemyRoster = customEnemyRoster && customEnemyRoster.length > 0
    ? customEnemyRoster
    : getDefaultArmyRoster('enemy', cfg.enemyFaction);

  const units: BattleUnit[] = [];

  const deploySide = (roster: UnitType[], side: 'player' | 'enemy', faction: FactionId) => {
    const zSign = side === 'player' ? 1 : -1;
    // Facing north (-Z) is angle Math.PI, facing south (+Z) is angle 0
    const facing = side === 'player' ? Math.PI : 0;

    const frontTypes = roster.filter((t) => t === 'line' || t === 'guard' || t === 'skirmisher');
    const cavTypes = roster.filter((t) => t === 'cavalry');
    const artyTypes = roster.filter((t) => t === 'artillery');
    const genTypes = roster.filter((t) => t === 'general');

    const counters: Record<UnitType, number> = {
      line: 0,
      guard: 0,
      skirmisher: 0,
      cavalry: 0,
      artillery: 0,
      general: 0,
    };

    const nextName = (t: UnitType) => {
      const idx = counters[t];
      counters[t] += 1;
      return unitRegimentName(faction, t, idx);
    };

    // Place infantry in an authentic battle line across the ridge
    const lineSpacing = 28;
    frontTypes.forEach((t, i) => {
      const offsetX = (i - (frontTypes.length - 1) / 2) * lineSpacing;
      const baseZ = t === 'skirmisher' ? 110 * zSign : 130 * zSign;
      units.push(createBattleUnit(`${side}_f_${i}`, nextName(t), side, faction, t, offsetX, baseZ, facing));
    });

    // Place cavalry on the flanks
    cavTypes.forEach((t, i) => {
      const flank = i % 2 === 0 ? 1 : -1;
      const tier = Math.floor(i / 2);
      const cx = flank * (60 + tier * 18);
      const cz = (125 + tier * 12) * zSign;
      units.push(createBattleUnit(`${side}_c_${i}`, nextName(t), side, faction, t, cx, cz, facing));
    });

    // Place artillery on elevated rear center
    artyTypes.forEach((t, i) => {
      const ax = (i - (artyTypes.length - 1) / 2) * 24;
      const az = 150 * zSign;
      units.push(createBattleUnit(`${side}_a_${i}`, nextName(t), side, faction, t, ax, az, facing));
    });

    // Place general behind the center line
    genTypes.forEach((t, i) => {
      const gx = -22 + i * 44;
      const gz = 145 * zSign;
      units.push(createBattleUnit(`${side}_g_${i}`, nextName(t), side, faction, t, gx, gz, facing));
    });
  };

  deploySide(playerRoster, 'player', cfg.playerFaction);
  deploySide(enemyRoster, 'enemy', cfg.enemyFaction);

  const playerInitial = units.filter((u) => u.side === 'player').reduce((s, u) => s + u.maxStrength, 0);
  const enemyInitial = units.filter((u) => u.side === 'enemy').reduce((s, u) => s + u.maxStrength, 0);

  const firstSelectable = units.find((u) => u.side === 'player' && u.type === 'line') ?? units.find((u) => u.side === 'player') ?? null;

  const state: BattleState = {
    theater,
    playerFaction: cfg.playerFaction,
    enemyFaction: cfg.enemyFaction,
    mode,
    phase: mode === 'wego' ? 'planning' : 'executing',
    turn: 1,
    executionTimer: 0,
    turnDuration: DEFAULT_TURN_DURATION,
    elapsedTime: 0,
    paused: false,
    units,
    selectedUnitId: firstSelectable ? firstSelectable.id : null,
    playerInitial,
    enemyInitial,
    outcomeReason: '',
    title: overrideTitle ?? cfg.battleTitle,
    subtitle: overrideSubtitle ?? cfg.subtitle,
  };
  if (mode === 'live') {
    runAiOrders(state);
  }
  return state;
}

export function isActiveUnit(u: BattleUnit): boolean {
  return u.strength > 0 && u.status !== 'broken' && u.status !== 'routing';
}

export function isUnitAlive(u: BattleUnit): boolean {
  return u.strength > 0 && u.status !== 'broken';
}

export function getMoraleStatus(morale: number, strength: number, prev: UnitStatus): UnitStatus {
  if (strength <= 0) return 'broken';
  if (prev === 'broken') return 'broken';
  if (prev === 'routing') {
    if (morale >= 42) return 'wavering';
    return 'routing';
  }
  if (morale <= 14) return 'routing';
  if (morale <= 34) return 'wavering';
  if (morale <= 55) return 'shaken';
  return 'steady';
}

export function getFlankMultiplier(attackerX: number, attackerZ: number, defender: BattleUnit): number {
  const dx = attackerX - defender.x;
  const dz = attackerZ - defender.z;
  const dist = Math.hypot(dx, dz) || 1;
  // Defender forward vector: (sin(facing), cos(facing))
  const fx = Math.sin(defender.facing);
  const fz = Math.cos(defender.facing);
  const dot = (dx * fx + dz * fz) / dist;
  // Squares have no exposed flank or rear!
  if (defender.formation === 'square') return 1.0;
  if (dot < -0.45) return 1.75; // Rear
  if (dot < 0.35) return 1.38; // Flank
  return 1.0; // Front
}

export function computeVolleyDamage(
  attacker: BattleUnit,
  defender: BattleUnit,
  theater: TheaterId,
  dist: number,
): { casualties: number; moraleShock: number; canister: boolean } {
  const aStats = UNIT_STATS[attacker.type];
  const dStats = UNIT_STATS[defender.type];
  if (aStats.firepower <= 0 || attacker.ammo <= 0 || !isActiveUnit(attacker)) {
    return { casualties: 0, moraleShock: 0, canister: false };
  }

  const strengthFactor = Math.max(0.2, attacker.strength / attacker.maxStrength);
  const formationFireMult =
    attacker.type === 'artillery'
      ? 1.0
      : attacker.formation === 'line'
        ? 1.0
        : attacker.formation === 'column'
          ? 0.42
          : attacker.formation === 'square'
            ? 0.72
            : 0.92;

  const aElev = getTerrainHeight(theater, attacker.x, attacker.z);
  const dElev = getTerrainHeight(theater, defender.x, defender.z);
  const elevMult = 1 + Math.max(-0.15, Math.min(0.28, (aElev - dElev) * 0.08));

  const cover = getCoverBonusAt(theater, defender.x, defender.z);
  const coverMult = cover ? 1 - cover.defenseBonus : 1.0;
  const flankMult = getFlankMultiplier(attacker.x, attacker.z, defender);

  const rangeNorm = Math.max(0, Math.min(1, dist / Math.max(1, aStats.range)));
  let rangeMult = 1.0 - rangeNorm * 0.52;
  let canister = false;

  // Artillery vs deep formations & close canister shot
  let formationVuln = 1.0;
  if (attacker.type === 'artillery') {
    if (dist <= 24) {
      canister = true;
      rangeMult = 1.85;
    } else {
      rangeMult = 1.15 - rangeNorm * 0.4;
    }
    if (defender.formation === 'square') formationVuln = 2.05;
    else if (defender.formation === 'column') formationVuln = 1.65;
    else if (defender.formation === 'skirmish') formationVuln = 0.62;
    else formationVuln = 1.05;
  } else {
    if (defender.formation === 'skirmish') formationVuln = 0.74;
    if (defender.formation === 'column') formationVuln = 1.25;
  }

  const fatigueMult = 1 - (attacker.fatigue / 100) * 0.25;
  const baseDamage = attacker.type === 'artillery' ? 9.5 : 8.2;

  const rawCasualties =
    baseDamage *
    aStats.firepower *
    strengthFactor *
    formationFireMult *
    elevMult *
    coverMult *
    flankMult *
    rangeMult *
    formationVuln *
    fatigueMult /
    Math.max(0.4, dStats.defense);

  const casualties = Math.max(1, Math.min(defender.strength, Math.round(rawCasualties)));
  const moraleShock =
    (casualties / Math.max(20, defender.maxStrength)) * 68 *
    (flankMult > 1.2 ? 1.55 : 1.0) *
    (attacker.type === 'artillery' ? 1.35 : 1.0);

  return { casualties, moraleShock, canister };
}

export function computeChargeImpact(
  attacker: BattleUnit,
  defender: BattleUnit,
): { attackerLoss: number; defenderLoss: number; attackerMoraleDelta: number; defenderMoraleDelta: number; repulsed: boolean } {
  const aStats = UNIT_STATS[attacker.type];
  const dStats = UNIT_STATS[defender.type];

  // Classic Napoleonic rock-paper-scissors: cavalry charging formed Square is violently repulsed!
  if (attacker.type === 'cavalry' && defender.formation === 'square' && isActiveUnit(defender)) {
    const attackerLoss = Math.min(attacker.strength, Math.max(6, Math.round(attacker.strength * 0.32)));
    const defenderLoss = Math.min(defender.strength, Math.max(1, Math.round(defender.strength * 0.03)));
    return {
      attackerLoss,
      defenderLoss,
      attackerMoraleDelta: -28,
      defenderMoraleDelta: 6,
      repulsed: true,
    };
  }

  const flankMult = getFlankMultiplier(attacker.x, attacker.z, defender);
  const chargeBonus =
    attacker.type === 'cavalry'
      ? 1.95
      : attacker.formation === 'column'
        ? 1.35
        : 1.0;

  const aPower = (attacker.strength / attacker.maxStrength) * aStats.melee * chargeBonus * flankMult;
  const dPower = (defender.strength / defender.maxStrength) * dStats.defense * (defender.formation === 'square' ? 1.35 : 1.0);

  const defenderLoss = Math.min(defender.strength, Math.max(2, Math.round(13.5 * aPower / Math.max(0.45, dPower))));
  const attackerLoss = Math.min(attacker.strength, Math.max(1, Math.round(3.8 * dPower / Math.max(0.6, aPower))));

  return {
    attackerLoss,
    defenderLoss,
    attackerMoraleDelta: -2,
    defenderMoraleDelta: -(14 + (flankMult > 1.2 ? 12 : 0) + (attacker.type === 'cavalry' ? 11 : 0)),
    repulsed: false,
  };
}

export function issueMoveOrder(state: BattleState, unitId: string, x: number, z: number, facing?: number): void {
  const u = state.units.find((item) => item.id === unitId);
  if (!u || u.side !== 'player' || !isActiveUnit(u)) return;
  const clamped = clampToPlayfield(x, z);
  u.order.moveX = clamped.x;
  u.order.moveZ = clamped.z;
  u.order.targetId = null;
  u.order.charge = false;
  if (typeof facing === 'number' && Number.isFinite(facing)) {
    u.order.facing = normalizeAngle(facing);
  } else {
    const dx = clamped.x - u.x;
    const dz = clamped.z - u.z;
    if (Math.hypot(dx, dz) > 1.5) {
      u.order.facing = Math.atan2(dx, dz);
    }
  }
}

export function issueAttackOrder(state: BattleState, unitId: string, targetId: string, charge = false): void {
  const u = state.units.find((item) => item.id === unitId);
  const t = state.units.find((item) => item.id === targetId);
  if (!u || !t || u.side !== 'player' || t.side === 'player' || !isActiveUnit(u)) return;
  u.order.targetId = targetId;
  u.order.charge = charge || u.type === 'cavalry' || u.type === 'general';
  u.order.facing = Math.atan2(t.x - u.x, t.z - u.z);
  if (u.order.charge) {
    u.order.moveX = t.x;
    u.order.moveZ = t.z;
  } else {
    const dist = Math.hypot(t.x - u.x, t.z - u.z);
    const ideal = UNIT_STATS[u.type].range * 0.72;
    if (dist > ideal) {
      const ratio = (dist - ideal) / dist;
      const clamped = clampToPlayfield(u.x + (t.x - u.x) * ratio, u.z + (t.z - u.z) * ratio);
      u.order.moveX = clamped.x;
      u.order.moveZ = clamped.z;
    } else {
      u.order.moveX = u.x;
      u.order.moveZ = u.z;
    }
  }
}

export function issueFormationOrder(state: BattleState, unitId: string, formation: FormationType): void {
  const u = state.units.find((item) => item.id === unitId);
  if (!u || u.side !== 'player' || !isActiveUnit(u)) return;
  if (!UNIT_STATS[u.type].allowedFormations.includes(formation)) return;
  u.order.targetFormation = formation;
  if (state.mode === 'wego' && state.phase === 'planning') {
    // Preview immediate visual shape change during planning for crisp feedback
    u.formation = formation;
    u.transitionTimer = 0.65;
  } else {
    u.transitionTimer = 1.6;
    u.formation = formation;
  }
  if (formation === 'square') {
    u.order.moveX = u.x;
    u.order.moveZ = u.z;
    u.order.charge = false;
  }
}

export function issueHoldFireToggle(state: BattleState, unitId: string): void {
  const u = state.units.find((item) => item.id === unitId);
  if (!u || u.side !== 'player' || !isActiveUnit(u)) return;
  u.order.holdFire = !u.order.holdFire;
}

export function issueRallyOrder(state: BattleState, unitId: string, events?: SimEvent[]): boolean {
  const u = state.units.find((item) => item.id === unitId);
  if (!u || u.side !== 'player' || !isUnitAlive(u) || u.rallyCooldown > 0) return false;
  u.rallyCooldown = 16;
  const boost = u.type === 'general' ? 18 : 22;
  if (u.type === 'general') {
    // General rallies nearby allies
    for (const ally of state.units) {
      if (ally.side === 'player' && isUnitAlive(ally) && Math.hypot(ally.x - u.x, ally.z - u.z) <= 32) {
        ally.morale = Math.min(100, ally.morale + boost);
        ally.status = getMoraleStatus(ally.morale, ally.strength, ally.status);
        events?.push({ kind: 'rally', x: ally.x, y: getTerrainHeight(state.theater, ally.x, ally.z), z: ally.z, side: 'player' });
      }
    }
  } else {
    u.morale = Math.min(100, u.morale + boost);
    u.status = getMoraleStatus(u.morale, u.strength, u.status);
    events?.push({ kind: 'rally', x: u.x, y: getTerrainHeight(state.theater, u.x, u.z), z: u.z, side: 'player' });
  }
  return true;
}

export function startTurnExecution(state: BattleState): void {
  if (state.phase === 'victory' || state.phase === 'defeat') return;
  runAiOrders(state);
  state.phase = 'executing';
  state.executionTimer = 0;
  state.paused = false;
}

export function runAiOrders(state: BattleState): void {
  const players = state.units.filter((u) => u.side === 'player' && isActiveUnit(u));
  const enemies = state.units.filter((u) => u.side === 'enemy' && isActiveUnit(u));
  if (players.length === 0) return;

  for (const ai of enemies) {
    const stats = UNIT_STATS[ai.type];
    let nearest = players[0];
    let nearestDist = Math.hypot(nearest.x - ai.x, nearest.z - ai.z);
    let nearestCavDist = Infinity;

    for (const p of players) {
      const d = Math.hypot(p.x - ai.x, p.z - ai.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = p;
      }
      if (p.type === 'cavalry' && d < nearestCavDist) {
        nearestCavDist = d;
      }
    }

    if (ai.type === 'artillery') {
      // Hold ridge and bombard best target (preferring columns/squares/infantry)
      let bestTarget = nearest;
      let bestScore = -1;
      for (const p of players) {
        const d = Math.hypot(p.x - ai.x, p.z - ai.z);
        if (d > stats.range * 1.15) continue;
        const score =
          (p.formation === 'square' ? 35 : p.formation === 'column' ? 25 : 15) +
          (p.strength / p.maxStrength) * 15 -
          d * 0.25;
        if (score > bestScore) {
          bestScore = score;
          bestTarget = p;
        }
      }
      ai.order.moveX = ai.x;
      ai.order.moveZ = ai.z;
      ai.order.targetId = bestTarget.id;
      ai.order.facing = Math.atan2(bestTarget.x - ai.x, bestTarget.z - ai.z);
      ai.order.charge = false;
      continue;
    }

    if (ai.type === 'cavalry') {
      // Avoid formed squares; flank vulnerable artillery or line infantry
      const goodTarget =
        players.find((p) => p.type === 'artillery' && Math.hypot(p.x - ai.x, p.z - ai.z) < 55) ??
        players.find((p) => p.formation !== 'square' && p.type !== 'cavalry') ??
        nearest;

      if (goodTarget.formation !== 'square' && nearestDist < 42) {
        ai.order.targetId = goodTarget.id;
        ai.order.charge = true;
        ai.order.moveX = goodTarget.x;
        ai.order.moveZ = goodTarget.z;
        ai.order.facing = Math.atan2(goodTarget.x - ai.x, goodTarget.z - ai.z);
        ai.formation = 'line';
      } else {
        const flankX = goodTarget.x + (ai.x >= 0 ? 22 : -22);
        const clamped = clampToPlayfield(flankX, goodTarget.z + 6);
        ai.order.moveX = clamped.x;
        ai.order.moveZ = clamped.z;
        ai.order.targetId = null;
        ai.order.charge = false;
        ai.order.facing = Math.atan2(goodTarget.x - clamped.x, goodTarget.z - clamped.z);
      }
      continue;
    }

    if (ai.type === 'general') {
      const infantry = enemies.filter((e) => e.type === 'line' || e.type === 'guard');
      if (infantry.length > 0) {
        const avgX = infantry.reduce((s, e) => s + e.x, 0) / infantry.length;
        const avgZ = infantry.reduce((s, e) => s + e.z, 0) / infantry.length;
        const clamped = clampToPlayfield(avgX, avgZ - 11);
        ai.order.moveX = clamped.x;
        ai.order.moveZ = clamped.z;
        ai.order.facing = Math.atan2(nearest.x - clamped.x, nearest.z - clamped.z);
      }
      continue;
    }

    // Infantry: form square if enemy cavalry rushes close!
    if ((ai.type === 'line' || ai.type === 'guard') && nearestCavDist < 17) {
      ai.formation = 'square';
      ai.order.targetFormation = 'square';
      ai.order.moveX = ai.x;
      ai.order.moveZ = ai.z;
      ai.order.charge = false;
      ai.order.targetId = nearest.id;
      continue;
    }

    if (ai.formation === 'square' && nearestCavDist > 24) {
      ai.formation = 'line';
      ai.order.targetFormation = 'line';
    }

    // Advance into comfortable musket range and deliver volleys
    const idealDist = ai.type === 'skirmisher' ? 32 : 24;
    if (nearestDist > idealDist + 4) {
      const moveRatio = Math.min(1, (nearestDist - idealDist) / Math.max(1, nearestDist));
      const clamped = clampToPlayfield(ai.x + (nearest.x - ai.x) * moveRatio, ai.z + (nearest.z - ai.z) * moveRatio);
      ai.order.moveX = clamped.x;
      ai.order.moveZ = clamped.z;
    } else {
      ai.order.moveX = ai.x;
      ai.order.moveZ = ai.z;
    }
    ai.order.facing = Math.atan2(nearest.x - ai.x, nearest.z - ai.z);
    ai.order.targetId = nearest.id;
    ai.order.charge = false;
  }
}

export function stepBattle(state: BattleState, rawDt: number, events: SimEvent[] = []): void {
  if (state.paused || state.phase === 'planning' || state.phase === 'victory' || state.phase === 'defeat') {
    return;
  }

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.elapsedTime += dt;

  // Periodic AI adaptation in live mode
  if (state.mode === 'live' && Math.floor(state.elapsedTime * 0.5) !== Math.floor((state.elapsedTime - dt) * 0.5)) {
    runAiOrders(state);
  }

  // Update each unit
  for (const u of state.units) {
    u.flashTimer = Math.max(0, u.flashTimer - dt);
    u.volleyAnim = Math.max(0, u.volleyAnim - dt);
    u.transitionTimer = Math.max(0, u.transitionTimer - dt);
    u.rallyCooldown = Math.max(0, u.rallyCooldown - dt);
    u.chargeTimer = Math.max(0, u.chargeTimer - dt);
    u.inMelee = false;

    if (u.status === 'broken' || u.strength <= 0) {
      u.vx = 0;
      u.vz = 0;
      continue;
    }

    const stats = UNIT_STATS[u.type];

    // Routing units flee toward their own map edge
    if (u.status === 'routing') {
      const fleeZ = u.side === 'player' ? 76 : -76;
      const dx = (u.x > 0 ? 12 : -12) * 0.25;
      const dz = fleeZ - u.z;
      const d = Math.hypot(dx, dz) || 1;
      const spd = stats.speed * 1.15;
      u.vx = (dx / d) * spd;
      u.vz = (dz / d) * spd;
      u.x += u.vx * dt;
      u.z += u.vz * dt;
      u.facing = Math.atan2(u.vx, u.vz);
      if (Math.abs(u.z) >= 68) {
        u.status = 'broken';
      }
      continue;
    }

    // Check target validity
    let explicitTarget: BattleUnit | null = null;
    if (u.order.targetId) {
      const found = state.units.find((item) => item.id === u.order.targetId);
      if (found && isUnitAlive(found) && found.status !== 'routing') {
        explicitTarget = found;
        if (u.order.charge) {
          u.order.moveX = found.x;
          u.order.moveZ = found.z;
        }
      } else {
        u.order.targetId = null;
        u.order.charge = false;
      }
    }

    // Movement
    const mdx = u.order.moveX - u.x;
    const mdz = u.order.moveZ - u.z;
    const mDist = Math.hypot(mdx, mdz);
    const formSpeedMult =
      u.formation === 'column'
        ? 1.24
        : u.formation === 'square'
          ? 0.28
          : u.formation === 'skirmish'
            ? 1.08
            : 1.0;
    const speed = stats.speed * formSpeedMult * (u.order.charge ? 1.22 : 1.0) * (1 - (u.fatigue / 100) * 0.2);

    if (mDist > 0.85 && u.transitionTimer <= 0.15) {
      const moveAngle = Math.atan2(mdx, mdz);
      const turnDiff = angleDiff(u.facing, moveAngle);
      u.facing = normalizeAngle(u.facing + Math.max(-stats.turnSpeed * dt, Math.min(stats.turnSpeed * dt, turnDiff)));
      const stepDist = Math.min(mDist, speed * dt);
      u.vx = (mdx / mDist) * speed;
      u.vz = (mdz / mDist) * speed;
      u.x += (mdx / mDist) * stepDist;
      u.z += (mdz / mDist) * stepDist;
      u.fatigue = Math.min(100, u.fatigue + dt * (u.order.charge ? 4.8 : 1.6));
    } else {
      u.vx = 0;
      u.vz = 0;
      // Rotate smoothly toward desired facing
      const desiredFacing = explicitTarget ? Math.atan2(explicitTarget.x - u.x, explicitTarget.z - u.z) : u.order.facing;
      const diff = angleDiff(u.facing, desiredFacing);
      u.facing = normalizeAngle(u.facing + Math.max(-stats.turnSpeed * dt, Math.min(stats.turnSpeed * dt, diff)));
      u.fatigue = Math.max(0, u.fatigue - dt * 2.2);
    }

    const clamped = clampToPlayfield(u.x, u.z);
    u.x = clamped.x;
    u.z = clamped.z;

    // Gentle friendly morale recovery (accelerated by General's aura!)
    let auraBonus = 0;
    for (const ally of state.units) {
      if (ally.side === u.side && ally.type === 'general' && isActiveUnit(ally)) {
        if (Math.hypot(ally.x - u.x, ally.z - u.z) <= 28) {
          auraBonus = 2.6;
        }
      }
    }
    const baseRecovery = u.elapsedIdleRecover ? 1.1 : 0.75;
    if (state.elapsedTime - u.lastHitTime > 4.5) {
      u.morale = Math.min(stats.moraleBase + 10, u.morale + (baseRecovery + auraBonus) * dt);
    } else if (auraBonus > 0) {
      u.morale = Math.min(100, u.morale + auraBonus * 0.55 * dt);
    }
    u.status = getMoraleStatus(u.morale, u.strength, u.status);

    // Reload timer — unit-level reload with staggered soldier progress
    const prevReloadTimer = u.reloadTimer;
    u.reloadTimer = Math.max(0, u.reloadTimer - dt);

    // Track reload progress for staggered visual (0..1 within reload cycle)
    if (stats.reloadTime > 0) {
      if (prevReloadTimer > 0 && u.reloadTimer <= 0) {
        // Reload just completed — trigger reload sound event and ready state
        u.isReloading = false;
        u.reloadProgress = 1;
        events.push({
          kind: 'reload',
          x: u.x,
          y: getTerrainHeight(state.theater, u.x, u.z) + 1.2,
          z: u.z,
          side: u.side,
        });
      } else if (u.reloadTimer > 0) {
        // Currently reloading — progress = 1 - (remaining / total)
        u.isReloading = true;
        u.reloadProgress = 1 - (u.reloadTimer / stats.reloadTime);
      } else {
        u.isReloading = false;
        u.reloadProgress = 1;
      }
    }

    // Unit-level push: units aggressively advance when morale is high and enemy is close
    const nearestEnemyDist = state.units
      .filter((foe) => foe.side !== u.side && isActiveUnit(foe))
      .reduce((best, foe) => Math.min(best, Math.hypot(foe.x - u.x, foe.z - u.z)), Infinity);
    const pushTarget = u.morale > 65 && nearestEnemyDist < 40 ? 1.0 : u.morale > 45 ? 0.5 : 0;
    u.unitPush = u.unitPush + (pushTarget - u.unitPush) * Math.min(1, dt * 0.8);

    // Ranged firing logic
    if (!u.order.holdFire && stats.firepower > 0 && u.ammo > 0 && u.reloadTimer <= 0 && u.transitionTimer <= 0.1) {
      // Artillery prefers firing while stationary
      const canArtilleryFire = u.type !== 'artillery' || Math.hypot(u.vx, u.vz) < 0.8;
      if (canArtilleryFire) {
        let target: BattleUnit | null = explicitTarget;
        if (target && Math.hypot(target.x - u.x, target.z - u.z) > stats.range) {
          target = null;
        }
        if (!target) {
          let bestDist = stats.range;
          for (const foe of state.units) {
            if (foe.side === u.side || !isActiveUnit(foe)) continue;
            const d = Math.hypot(foe.x - u.x, foe.z - u.z);
            if (d <= bestDist && d >= stats.minRange) {
              // Check firing arc (squares fire 360°)
              if (u.formation === 'square') {
                bestDist = d;
                target = foe;
              } else {
                const ang = Math.atan2(foe.x - u.x, foe.z - u.z);
                if (Math.abs(angleDiff(u.facing, ang)) < (u.type === 'artillery' ? 0.85 : 1.05)) {
                  bestDist = d;
                  target = foe;
                }
              }
            }
          }
        }

        if (target) {
          const dist = Math.hypot(target.x - u.x, target.z - u.z);
          const { casualties, moraleShock, canister } = computeVolleyDamage(u, target, state.theater, dist);
          if (casualties > 0) {
            target.strength = Math.max(0, target.strength - casualties);
            target.morale = Math.max(0, target.morale - moraleShock);
            target.lastHitTime = state.elapsedTime;
            target.flashTimer = 0.08;
            u.casualtiesDealt += casualties;
            u.ammo = Math.max(0, u.ammo - 1);
            u.reloadTimer = stats.reloadTime * (0.94 + Math.random() * 0.14);
            u.isReloading = true;
            u.reloadProgress = 0;
            u.volleyAnim = 0.45;
            u.facing = u.formation === 'square' ? u.facing : Math.atan2(target.x - u.x, target.z - u.z);

            const prevStatus = target.status;
            target.status = getMoraleStatus(target.morale, target.strength, target.status);

            const uy = getTerrainHeight(state.theater, u.x, u.z) + 1.4;
            const ty = getTerrainHeight(state.theater, target.x, target.z) + 1.0;

            events.push({
              kind: u.type === 'artillery' ? 'cannon' : 'volley',
              x: u.x,
              y: uy,
              z: u.z,
              tx: target.x,
              ty,
              tz: target.z,
              side: u.side,
              count: u.type === 'artillery' ? (canister ? 18 : 10) : 12,
              heavy: u.type === 'artillery',
            });

            events.push({
              kind: 'impact',
              x: target.x,
              y: ty,
              z: target.z,
              heavy: u.type === 'artillery' || casualties >= 8,
            });

            if (target.status === 'routing' && prevStatus !== 'routing') {
              triggerDominoRoutShock(state, target, events);
            }
          }
        }
      }
    }
  }

  // Unit separation & melee / cavalry charge collisions
  for (let i = 0; i < state.units.length; i++) {
    const a = state.units[i];
    if (!isActiveUnit(a)) continue;
    for (let j = i + 1; j < state.units.length; j++) {
      const b = state.units[j];
      if (!isActiveUnit(b)) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const minSep = a.side === b.side ? 7.4 : 6.0;

      if (dist < minSep) {
        const push = (minSep - dist) * 0.5;
        const nx = dx / dist;
        const nz = dz / dist;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;

        if (a.side !== b.side) {
          a.inMelee = true;
          b.inMelee = true;

          // Charge impact trigger!
          if ((a.order.charge && a.chargeTimer <= 0) || (b.order.charge && b.chargeTimer <= 0)) {
            const charger = a.order.charge ? a : b;
            const defender = charger === a ? b : a;
            charger.chargeTimer = 3.2;
            charger.order.charge = false;
            const impact = computeChargeImpact(charger, defender);
            charger.strength = Math.max(0, charger.strength - impact.attackerLoss);
            defender.strength = Math.max(0, defender.strength - impact.defenderLoss);
            charger.morale = Math.max(0, Math.min(100, charger.morale + impact.attackerMoraleDelta));
            defender.morale = Math.max(0, Math.min(100, defender.morale + impact.defenderMoraleDelta));
            charger.casualtiesDealt += impact.defenderLoss;
            defender.casualtiesDealt += impact.attackerLoss;
            charger.lastHitTime = state.elapsedTime;
            defender.lastHitTime = state.elapsedTime;
            charger.flashTimer = 0.1;
            defender.flashTimer = 0.12;

            // Bounce repulsed cavalry slightly back
            if (impact.repulsed) {
              const bx = charger.x - defender.x;
              const bz = charger.z - defender.z;
              const bd = Math.hypot(bx, bz) || 1;
              charger.x += (bx / bd) * 5.2;
              charger.z += (bz / bd) * 5.2;
              charger.order.moveX = charger.x + (bx / bd) * 8;
              charger.order.moveZ = charger.z + (bz / bd) * 8;
            }

            events.push({
              kind: 'charge',
              x: (a.x + b.x) * 0.5,
              y: getTerrainHeight(state.theater, (a.x + b.x) * 0.5, (a.z + b.z) * 0.5) + 1.0,
              z: (a.z + b.z) * 0.5,
              heavy: true,
            });

            const pA = a.status;
            const pB = b.status;
            a.status = getMoraleStatus(a.morale, a.strength, a.status);
            b.status = getMoraleStatus(b.morale, b.strength, b.status);
            if (a.status === 'routing' && pA !== 'routing') triggerDominoRoutShock(state, a, events);
            if (b.status === 'routing' && pB !== 'routing') triggerDominoRoutShock(state, b, events);
          } else {
            // Sustained bayonet melee grind
            const aMelee = UNIT_STATS[a.type].melee * (a.strength / a.maxStrength);
            const bMelee = UNIT_STATS[b.type].melee * (b.strength / b.maxStrength);
            const aLoss = Math.min(a.strength, bMelee * 3.8 * dt);
            const bLoss = Math.min(b.strength, aMelee * 3.8 * dt);
            a.strength = Math.max(0, a.strength - aLoss);
            b.strength = Math.max(0, b.strength - bLoss);
            a.morale = Math.max(0, a.morale - 4.2 * dt * (bMelee / Math.max(0.5, aMelee)));
            b.morale = Math.max(0, b.morale - 4.2 * dt * (aMelee / Math.max(0.5, bMelee)));
            a.lastHitTime = state.elapsedTime;
            b.lastHitTime = state.elapsedTime;
            a.status = getMoraleStatus(a.morale, a.strength, a.status);
            b.status = getMoraleStatus(b.morale, b.strength, b.status);
          }
        }
      }
    }
  }

  // Victory / Defeat checks
  const activePlayer = state.units.filter((u) => u.side === 'player' && isActiveUnit(u));
  const activeEnemy = state.units.filter((u) => u.side === 'enemy' && isActiveUnit(u));

  if (activeEnemy.length === 0) {
    state.phase = 'victory';
    state.outcomeReason = 'Enemy line shattered and driven from the field.';
    return;
  }
  if (activePlayer.length === 0) {
    state.phase = 'defeat';
    state.outcomeReason = 'Your battalions broke under fire.';
    return;
  }

  // WEGO turn timer
  if (state.mode === 'wego') {
    state.executionTimer += dt;
    if (state.executionTimer >= state.turnDuration) {
      state.turn += 1;
      state.executionTimer = 0;
      state.phase = 'planning';
    }
  }
}

function triggerDominoRoutShock(state: BattleState, routingUnit: BattleUnit, events: SimEvent[]): void {
  events.push({
    kind: 'rout',
    x: routingUnit.x,
    y: getTerrainHeight(state.theater, routingUnit.x, routingUnit.z) + 1.5,
    z: routingUnit.z,
    side: routingUnit.side,
  });
  for (const ally of state.units) {
    if (ally.side === routingUnit.side && ally.id !== routingUnit.id && isActiveUnit(ally)) {
      const d = Math.hypot(ally.x - routingUnit.x, ally.z - routingUnit.z);
      if (d <= 28) {
        ally.morale = Math.max(0, ally.morale - (10 * (1 - d / 32)));
        ally.status = getMoraleStatus(ally.morale, ally.strength, ally.status);
      }
    }
  }
}

export function buildBattleSummary(
  state: BattleState,
  fromCampaignProvinceId: string | null = null,
): BattleSummary {
  const playerRemaining = Math.round(state.units.filter((u) => u.side === 'player').reduce((s, u) => s + Math.max(0, u.strength), 0));
  const enemyRemaining = Math.round(state.units.filter((u) => u.side === 'enemy').reduce((s, u) => s + Math.max(0, u.strength), 0));
  return {
    victory: state.phase === 'victory',
    theater: state.theater,
    turns: state.turn,
    elapsedTime: state.elapsedTime,
    playerRemaining,
    playerLost: Math.max(0, state.playerInitial - playerRemaining),
    enemyRemaining,
    enemyLost: Math.max(0, state.enemyInitial - enemyRemaining),
    reason: state.outcomeReason,
    fromCampaignProvinceId,
  };
}

// Type guard helper for safe state serialization
declare module './types' {
  interface BattleUnit {
    elapsedIdleRecover?: boolean;
  }
}
