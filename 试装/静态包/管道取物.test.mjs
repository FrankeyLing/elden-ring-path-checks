import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bindPipes, checkPipeOutlet, checkPipeReturns, outletRoute, pipes, roadside} from './管道取物.mjs';
import {checkBranchProof, checkBranch} from './城墙取物.mjs';

test('sewer pickups must keep their complete first-visit roster', () => {
  const roster = () => new Map([...pipes.keys()].map(id => [id, {origin: roadside}]));
  const pickups = roster();
  const pending = new Set(pipes.keys());
  assert.equal(bindPipes(pending, pickups), 62);
  assert.equal(pending.size, 0);
  assert([...pickups.values()].every(item => item.branch));
  const broken = roster();
  broken.delete('walk-00422794eb354f');
  assert.throws(() => bindPipes(new Set(pipes.keys()), broken));
  const changed = roster();
  changed.get('walk-00422794eb354f').origin = 'other';
  assert.throws(() => bindPipes(new Set(pipes.keys()), changed));
  for (const id of ['walk-0d21db65b0c6be', 'walk-49febdf16579c8', 'walk-cec08ce33e8189', 'walk-e4b98c162e2fd3']) {
    assert(!pipes.has(id));
  }
});

test('the grate and both one-way doors must keep their position and order', () => {
  const id = 'walk-0ac9d4ee4b24f1';
  const path = pipes.get(id);
  const links = path.map(([kind, a, b]) => ({kind, forward: true, reverse: false, rise: b[1] - a[1], meters: 0}));
  assert.deepEqual(links.map(link => link.kind), [
    'stone_steps', 'native_transfer', 'switch_door', 'stone_steps', 'ladder', 'switch_door', 'native_transfer',
  ]);
  const floors = Array.from({length: links.length + 1}, () => ({
    floor: 'm35_00_00_00', reverse: true, anchors: ['a', 'b'],
  }));
  const proof = {routeId: id, canDepart: true, links, parts: floors};
  checkBranchProof(id, proof, proof);
  for (const change of [
    row => {row.links[1].reverse = true;},
    row => {row.links[2].kind = 'native_transfer';},
    row => {row.parts[5].floor = 'm60';},
    row => {row.links.splice(5, 1);},
  ]) {
    const bad = structuredClone(proof);
    change(bad);
    assert.throws(() => checkBranchProof(id, bad, proof));
  }
  const gaps = path.map(([reason, , end]) => {
    const gap = {reason, detail: reason};
    if (reason === 'stone_steps') gap.footholds = [end];
    if (reason === 'switch_door') gap.mechanism = {kind: 'sewerDoor'};
    return gap;
  });
  const parts = floors.map((_, i) => ({points: [
    path[i - 1]?.[2] ?? [-147.442, -98.5206, -165.975], path[i]?.[1] ?? [-100.5579, -113.467, -201.8251],
  ]}));
  const steps = path.map(([kind], i) => [i, 1, i, '', kind, '', '衔接']);
  const route = {id, parts, receipt: {gaps}, guide: {steps, relief: 16}};
  const pickup = {origin: roadside, meters: 450, proof};
  checkBranch(route, route, pickup);
  for (const change of [
    walk => {walk.receipt.gaps[3].footholds.length = 0;},
    walk => {walk.receipt.gaps[2].mechanism.kind = 'lift';},
    walk => {walk.parts[5].points[1][2] += .1;},
    walk => {walk.guide.steps[5][4] = '原路返回';},
  ]) {
    const bad = structuredClone(route);
    change(bad);
    assert.throws(() => checkBranch(bad, route, pickup));
  }
});

test('地底大道旁的出口不能反向开门，也不能借道有门槛的分支', () => {
  const id = 'pipe-pickup';
  const rules = {
    returnVia: {[id]: [outletRoute]}, oneWay: [id, outletRoute],
    terrain: {}, gates: {[id]: ['door']}, thresholds: {},
  };
  assert.throws(() => checkPipeReturns(rules), /pipe-pickup/);
  const trace = {origin: roadside, id: outletRoute + '-exit'};
  const links = ['switch_door', 'ladder', 'switch_door'].map(kind => ({kind, forward: true, reverse: false}));
  const outlet = {trace, evidence: {routeId: trace.id, canDepart: false, links}};
  for (const link of links) {
    link.reverse = true;
    assert.throws(() => checkPipeOutlet({id: outletRoute, outlet}, {}), assert.AssertionError);
    link.reverse = false;
  }
});
