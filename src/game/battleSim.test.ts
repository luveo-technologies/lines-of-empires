import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChargeImpact,
  computeVolleyDamage,
  createBattleState,
  createBattleUnit,
  issueFormationOrder,
  issueMoveOrder,
  issueRallyOrder,
  startTurnExecution,
  stepBattle,
} from './battleSim';
import { getTerrainHeight } from './terrain';

test('line formation outshoots column formation', () => {
  const lineAtk = createBattleUnit('a', 'Line', 'player', 'france', 'line', 0, 10, Math.PI);
  const colAtk = createBattleUnit('b', 'Col', 'player', 'france', 'line', 0, 10, Math.PI);
  colAtk.formation = 'column';
  const def = createBattleUnit('c', 'Target', 'enemy', 'britain', 'line', 0, -10, 0);

  const lineDmg = computeVolleyDamage(lineAtk, def, 'waterloo', 20);
  const colDmg = computeVolleyDamage(colAtk, def, 'waterloo', 20);
  assert.ok(lineDmg.casualties > colDmg.casualties, `Expected line (${lineDmg.casualties}) > column (${colDmg.casualties})`);
});

test('artillery devastates square and column formations and fires canister at close range', () => {
  const arty = createBattleUnit('a', 'Arty', 'player', 'france', 'artillery', 0, 20, Math.PI);
  const lineDef = createBattleUnit('b', 'Line', 'enemy', 'britain', 'line', 0, -20, 0);
  const sqDef = createBattleUnit('c', 'Sq', 'enemy', 'britain', 'line', 0, -20, 0);
  sqDef.formation = 'square';

  const vsLine = computeVolleyDamage(arty, lineDef, 'waterloo', 40);
  const vsSq = computeVolleyDamage(arty, sqDef, 'waterloo', 40);
  assert.ok(vsSq.casualties > vsLine.casualties, 'Square must take heavier artillery casualties than line');

  const canister = computeVolleyDamage(arty, lineDef, 'waterloo', 16);
  assert.equal(canister.canister, true);
});

test('cavalry charge crushes line infantry but is repulsed by formed square', () => {
  const cav = createBattleUnit('a', 'Cav', 'player', 'france', 'cavalry', 0, 0, Math.PI);
  const lineDef = createBattleUnit('b', 'Line', 'enemy', 'britain', 'line', 0, -5, 0);
  const sqDef = createBattleUnit('c', 'Sq', 'enemy', 'britain', 'line', 0, -5, 0);
  sqDef.formation = 'square';

  const vsLine = computeChargeImpact(cav, lineDef);
  assert.equal(vsLine.repulsed, false);
  assert.ok(vsLine.defenderLoss > vsLine.attackerLoss);

  const vsSq = computeChargeImpact(cav, sqDef);
  assert.equal(vsSq.repulsed, true);
  assert.ok(vsSq.attackerLoss > vsSq.defenderLoss);
  assert.ok(vsSq.attackerMoraleDelta < 0);
});

test('WEGO turn execution moves units and advances back to planning after turn duration', () => {
  const state = createBattleState('waterloo', 'wego');
  assert.equal(state.phase, 'planning');
  assert.equal(state.turn, 1);

  const inf = state.units.find((u) => u.side === 'player' && u.type === 'line')!;
  const startZ = inf.z;
  issueMoveOrder(state, inf.id, inf.x, inf.z - 12);
  startTurnExecution(state);
  assert.equal(state.phase, 'executing');

  for (let i = 0; i < 160; i++) {
    stepBattle(state, 0.05);
  }
  assert.ok(inf.z < startZ - 3, 'Infantry should have advanced toward enemy');
  assert.equal(state.turn, 2);
  assert.equal(state.phase, 'planning');
});

test('formation order and rally work cleanly', () => {
  const state = createBattleState('italy', 'wego');
  const inf = state.units.find((u) => u.side === 'player' && u.type === 'line')!;
  issueFormationOrder(state, inf.id, 'square');
  assert.equal(inf.formation, 'square');

  inf.morale = 30;
  const rallied = issueRallyOrder(state, inf.id);
  assert.equal(rallied, true);
  assert.ok(inf.morale > 45);
});

test('terrain heightfield returns finite values across theaters', () => {
  for (const theater of ['waterloo', 'italy', 'egypt'] as const) {
    const h = getTerrainHeight(theater, 12, -18);
    assert.ok(Number.isFinite(h));
  }
});

test('battles default to real-time mode and run immediately without turn execution', () => {
  const state = createBattleState('waterloo');
  assert.equal(state.mode, 'live');
  assert.equal(state.phase, 'executing');

  const inf = state.units.find((u) => u.side === 'player' && u.type === 'line')!;
  const startZ = inf.z;
  issueMoveOrder(state, inf.id, inf.x, inf.z - 15);
  for (let i = 0; i < 60; i++) {
    stepBattle(state, 0.05);
  }
  assert.ok(inf.z < startZ - 2, 'Infantry should march continuously in real-time battle');
  assert.equal(state.phase, 'executing');
});
