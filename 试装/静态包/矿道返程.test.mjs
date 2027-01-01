import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkMineReturns, cryptRoute, mine, mineRoute} from './矿道返程.mjs';

const linked = [
  'walk-075f26e65d3a51', 'walk-096382eaeb058e', 'walk-0e9f0d470e6e53', 'walk-19047ae72b2da6',
  'walk-197929b8e3d48b', 'walk-205623ffb0a782', 'walk-2fa7d2275f1aef', 'walk-46f6fb844ae0db',
  'walk-59ff6ab37af82e', 'walk-90375b16380852', 'walk-923162e5686c61', 'walk-9286fc2ae173be',
  'walk-9825b2095838fd', 'walk-a2f216d71e0eb5', 'walk-ad0087f5e4814d', 'walk-b04d0aadd7c2fc',
  'walk-bbfc9b0a5812a0', 'walk-bd360014030aa8', 'walk-c031d6450f7688', 'walk-c89d4230c3bf8f',
  'walk-d5f5c4a28604f1', 'walk-dc4c2415d59ae2', 'walk-dcb28ab83fcf05', 'walk-de71737504f9d2',
  'walk-e35e48ff6e04e1', 'walk-e51f88781859b9', 'walk-ed7a3e53039992', 'walk-f2e00f18f4cac1',
];

test('the mine exit must serve all reviewed paths without reversing the original drop', () => {
  const via = Object.fromEntries(linked.map(key => [key, [mineRoute]]));
  const old = {other: ['outside']};
  const rules = {returnVia: {...old, ...via}, oneWay: [mineRoute, ...linked], terrain: {}, gates: {}, thresholds: {}, returns: {}};
  assert.deepEqual(checkMineReturns(rules), {...rules, returnVia: old});
  assert.deepEqual(rules.returnVia, {...old, ...via});
  const fake = {keys: [mineRoute, ...linked], paths: []};
  const forged = {...rules, sharedPaths: {[mine]: fake}};
  assert.throws(() => checkMineReturns(forged));
  assert.throws(() => checkMineReturns(forged, true));
  assert.throws(() => checkMineReturns(rules, true));
  const [key] = linked;
  for (const mutate of [
    row => delete row.returnVia[key],
    row => { row.returnVia.outside = row.returnVia[key]; delete row.returnVia[key]; },
    row => row.returnVia[key].push(key),
    row => row.returnVia[mineRoute] = [key],
    row => row.oneWay.shift(),
    row => row.oneWay.pop(),
    row => row.gates[key] = ['flag:42'],
    row => row.terrain[mineRoute] = 'intact',
    row => row.thresholds[key] = 10,
    row => row.returns[mineRoute] = ['flag:42'],
  ]) {
    const changed = structuredClone(rules);
    mutate(changed);
    assert.throws(() => checkMineReturns(changed), {code: 'ERR_ASSERTION'});
  }
});

test('the crypt exit cannot leak into the earlier mine index or attach to the wrong ladder', () => {
  const forged = {returnVia: {[linked[0]]: [cryptRoute]}, oneWay: [cryptRoute, linked[0]],
    gates: {}, terrain: {}, thresholds: {}, returns: {}};
  for (const [indexed, crypt] of [[true, false], [false, true], [true, true]]) {
    assert.throws(() => checkMineReturns(forged, indexed, crypt), {code: 'ERR_ASSERTION'});
  }
});
