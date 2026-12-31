import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkArcadeProof} from './关卡拱廊.mjs';

test('Keep both surveyed ramps without adding a junction / 拱廊两端保留原路口，中段不能换路', () => {
  const id = 'walk-0c7d5a180ac0c5';
  const east = '3eb0c72012853b109223e5a0', west = 'a369a4c416f1303e5c0877a4';
  const floor = (...anchors) => ({floor: 'm60', reverse: true, anchors});
  const previous = {routeId: id, digest: 'old', canDepart: true, parts: [floor(east), floor(west)],
    links: [{kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -.0033}]};
  const anchors = [east, ...Array(20).fill(null), west];
  const proof = {...previous, digest: 'measured', links: [], parts: [floor(...anchors)]};
  checkArcadeProof(id, proof, previous);
  const check = (next, source = previous) => checkArcadeProof(id, next, source);
  assert.throws(() => check({...proof, parts: [floor(...anchors.with(4, east))]}));
  assert.throws(() => check({...proof, parts: [floor(...anchors.toReversed())]}));
  assert.throws(() => check(proof, {...previous, canDepart: false}));
  assert.throws(() => check(proof, {...previous, parts: [floor(east), {...floor(west), reverse: false}]}));
  assert.throws(() => checkArcadeProof('walk-f91b747cc6941d', proof, previous));
});
