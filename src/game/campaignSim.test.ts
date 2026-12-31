import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canMarchTo,
  createCampaign,
  endCampaignTurn,
  getPlayerArmy,
  marchPlayerArmy,
  recruitUnit,
  resolveCampaignBattle,
} from './campaignSim';

test('campaigns create valid connected province graphs and armies', () => {
  for (const theater of ['italy', 'egypt', 'waterloo'] as const) {
    const c = createCampaign(theater);
    assert.ok(c.provinces.length >= 6);
    assert.ok(c.armies.length >= 3);
    const ids = new Set(c.provinces.map((p) => p.id));
    for (const p of c.provinces) {
      for (const n of p.neighbors) {
        assert.ok(ids.has(n), `Missing neighbor ${n} in ${theater}`);
      }
    }
  }
});

test('recruitment spends treasury and adds regiment', () => {
  const c = createCampaign('italy');
  const startGold = c.gold;
  const startUnits = getPlayerArmy(c)!.units.length;
  const next = recruitUnit(c, 'line');
  assert.equal(next.gold, startGold - 120);
  assert.equal(getPlayerArmy(next)!.units.length, startUnits + 1);
});

test('marching into enemy province triggers battle and winning captures it', () => {
  const c = createCampaign('italy');
  assert.equal(canMarchTo(c, 'mondovi'), true);
  assert.equal(canMarchTo(c, 'mantua'), false);

  const marched = marchPlayerArmy(c, 'mondovi');
  assert.ok(marched.pendingBattle);
  assert.equal(marched.pendingBattle!.provinceId, 'mondovi');

  const afterWin = resolveCampaignBattle(marched, true);
  assert.equal(afterWin.pendingBattle, null);
  const mondovi = afterWin.provinces.find((p) => p.id === 'mondovi')!;
  assert.equal(mondovi.owner, 'player');
  assert.equal(getPlayerArmy(afterWin)!.provinceId, 'mondovi');
});

test('ending turn increments turn, resets army movement, and collects income', () => {
  const c = createCampaign('waterloo');
  const startGold = c.gold;
  const next = endCampaignTurn(c);
  assert.equal(next.turn, 2);
  assert.ok(next.gold > startGold);
  assert.equal(getPlayerArmy(next)!.movedThisTurn, false);
});
