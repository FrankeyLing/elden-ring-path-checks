import assert from 'node:assert/strict';
import test from 'node:test';
import {blade, checkArenaLosses, correctedArena, promenade} from './大舞台.mjs';
import {checkMalikethEncounter, maliketh} from '../../试装/静态包/黑剑.mjs';

const left = 'walk-7779e1435c4728', right = 'walk-ca9608fb3e8111', challenge = 'walk-0341ca1bae9775';

function sample(returns) {
  const gates = {[left]: [maliketh], [right]: [maliketh]};
  const thresholds = {[challenge]: [[maliketh, 30, 29]]};
  for (const [id, a] of [[left, 8], [right, 9]]) {
    thresholds[id] = [[maliketh, a, a + 1]];
    if (returns) thresholds[id].push([maliketh, a + 1, a]);
  }
  return {restrictions: {gates, thresholds, oneWay: []}};
}

test('黑剑的两条路线只在跨门时核对返程，保留初次进场的方向', () => {
  const original = sample(false), updated = sample(true);
  const {revision, ids} = correctedArena(original, updated, blade);
  assert.deepEqual(revision, updated);
  assert.deepEqual(ids, [left, right]);
  assert.deepEqual(original, sample(false));
  assert.throws(() => correctedArena(original, updated, promenade));
  assert.throws(() => correctedArena(original, original, blade));
  for (const id of ids) {
    const wrong = sample(true);
    wrong.restrictions.thresholds[id][1][1]++;
    assert.throws(() => checkMalikethEncounter(wrong));
  }
  updated.restrictions.gates[challenge] = [maliketh];
  assert.throws(() => checkMalikethEncounter(updated));
});

test('黑剑战场只允许核销指定两处返回未激活赐福的路线', async () => {
  const segment = {routeId: right, first: 10, last: 7};
  const before = {roads: () => [{id: 'crossing', segment}]};
  const origins = ['site-3c7b42e78923b906eb57', 'site-4548741fe0aa5fefdf12'];
  const loss = {origins, ends: ['grace_maliketh_black_blade'], count: 2, cut: {road: 'crossing'}};
  const result = {removed: [], pairs: 2, losses: [loss]};
  const check = () => checkArenaLosses(before, result, sample(true).restrictions.thresholds, [left, right], blade);
  await check();
  segment.first = 9;
  await assert.rejects(check);
  segment.first = 10;
  origins[1] = 'elsewhere';
  await assert.rejects(check);
});
