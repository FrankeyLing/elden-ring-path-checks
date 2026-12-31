import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bindPipes, east, roadside} from './管道取物.mjs';
import {checkBranchProof, checkBranch} from './城墙取物.mjs';

test('the eastern platform keeps the featured bookmark separate', () => {
  const pickups = new Map([...east.keys()].map(id => [id, {origin: roadside}]));
  const pending = new Set(pickups.keys());
  assert.equal(bindPipes(pending, pickups), 9);
  assert.equal(pending.size, 0);
  assert(!east.has('walk-0d21db65b0c6be'));
  pickups.delete('walk-897f6342c9182b');
  assert.throws(() => bindPipes(new Set(east.keys()), pickups));
});

test('the east ladder preserves the original three jumps without crossing a gate', () => {
  const id = 'walk-897f6342c9182b';
  const path = east.get(id);
  const links = path.map(([kind, a, b]) => ({kind, forward: true, reverse: false, rise: b[1] - a[1], meters: 0}));
  assert.deepEqual(links.map(link => link.kind), ['ladder', 'native_transfer', 'native_transfer', 'native_transfer']);
  const floors = Array.from({length: links.length + 1}, () => ({
    floor: 'm35_00_00_00', reverse: true, anchors: ['a', 'b'],
  }));
  const proof = {routeId: id, canDepart: true, links, parts: floors};
  checkBranchProof(id, proof, proof);
  const changed = structuredClone(proof);
  changed.links[2].reverse = true;
  assert.throws(() => checkBranchProof(id, changed, proof));
  const gaps = path.map(([reason]) => ({reason, detail: reason}));
  const parts = floors.map((_, i) => ({points: [
    path[i - 1]?.[2] ?? [-147.442, -98.5206, -165.975], path[i]?.[1] ?? [-100.5579, -113.467, -201.8251],
  ]}));
  const steps = path.map(([kind], i) => [i, 1, i, '', kind, '', '衔接']);
  const route = {id, parts, receipt: {gaps}, guide: {steps, relief: 16}};
  const pickup = {origin: roadside, meters: 226, proof};
  checkBranch(route, route, pickup);
  for (const change of [
    walk => {walk.receipt.gaps[2].reason = 'switch_door';},
    walk => {walk.parts[2].points.splice(1, 0, [-130, -108, -98]);},
    walk => {walk.guide.steps[2][4] = '沿大路直走';},
  ]) {
    const bad = structuredClone(route);
    change(bad);
    assert.throws(() => checkBranch(bad, route, pickup));
  }
});
