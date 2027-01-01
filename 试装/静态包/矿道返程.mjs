import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export const mineRoute = 'walk-1c5386b659dd99';
export const mine = 'grace_altus_plateau_main_old_altus_tunnel';
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function checkMineReturns(rules, indexed = false) {
  const returnVia = {...rules.returnVia}, additions = {};
  assert(!Object.hasOwn(returnVia, mineRoute));
  for (const [key, refs] of Object.entries(returnVia)) {
    if (!refs.includes(mineRoute)) continue;
    assert.deepEqual(refs, [mineRoute], key);
    additions[key] = refs;
    delete returnVia[key];
  }
  const members = Object.keys(additions), oneWay = new Set(rules.oneWay);
  assert.equal(members.length, 28);
  for (const key of [mineRoute, ...members]) {
    assert(oneWay.has(key), key);
    for (const name of ['gates', 'thresholds', 'terrain', 'returns']) assert(!Object.hasOwn(rules[name], key), key);
  }
  assert.equal(digest(additions), '4dba1c414bd3e0c63491cc9d1570c664fd99f288531634bc846d79a95c5a06f9');
  if (!indexed) {
    assert.equal(rules.sharedPaths?.[mine], undefined);
    return {...rules, returnVia};
  }
  // All 58 tracks participate in the search, including the two blocked lift approaches.
  // 检索范围涵盖全部 58 条轨迹，包含两条无法通过升降机返回的路线。
  const {[mine]: group, ...sharedPaths} = rules.sharedPaths;
  assert.equal(group.keys.length, 58);
  assert.equal(group.paths.length, 58);
  for (const key of [mineRoute, ...members]) assert(group.keys.includes(key), key);
  assert.equal(digest(group), '4b3d5cf4f595e4b7d5f426070df90f49794def2aa135fb3662474dd5400a68b3');
  return {...rules, returnVia, sharedPaths};
}

export function checkMineOutlet(walk, proof) {
  assert.equal(walk.id, mineRoute);
  assert.equal(walk.origin, mine);
  assert.equal(proof.routeId, mineRoute);
  assert.deepEqual(proof.links.map(link => link.kind), ['stone_steps', 'ladder']);
  assert(proof.links.every(link => link.forward === true && link.reverse === false));
  const {trace, evidence} = walk.outlet;
  assert.equal(trace.id, mineRoute + '-exit');
  assert.equal(trace.origin, mine);
  assert.equal(trace.version, walk.version);
  assert.equal(trace.id, evidence.routeId);
  assert.equal(evidence.canDepart, false);
  assert.deepEqual(evidence.links, [{kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -1.7509}]);

  // Only the ladder head and the grace may join this path. No link leads back up the drop.
  // 返程只在梯顶和赐福接入原路线。原跳落点保持单向。
  const pins = [];
  for (const [i, part] of evidence.parts.entries()) {
    for (const [j, anchor] of part.anchors.entries()) if (anchor) pins.push([i, j, anchor]);
  }
  const joints = [[0, 2, 0], [1, 0, trace.parts[1].points.length - 1]];
  assert.deepEqual(pins, joints.map(([i, parent, j]) => [i, j, proof.parts[parent].anchors[0]]));
  for (const [i, parent, j] of joints) {
    assert.equal(evidence.parts[i].floor, proof.parts[parent].floor);
    assert.deepEqual(trace.parts[i].points[j], walk.parts[parent].points[0]);
  }

  const cues = trace.guide.steps.filter(step => step[7] === '衔接');
  assert.equal(cues.length, 1);
  assert.match(cues[0][3], /东北/);
  assert.match(cues[0][4], /1[.]8 米.*2[.]7 米.*助跑.*5[.]9 米/);
  assert.deepEqual(trace.receipt.gaps, [{reason: 'stone_steps', detail: cues[0][4], footholds: [trace.parts[1].points[0]]}]);
  assert.equal(digest(walk.outlet), 'd8cd6bbc9db94a1d44b43fc16f68b016df0c104cdbc93f8edb9c675af7b98495');
  return {from: mine, meters: 91, relief: 6, crossMap: false,
    parts: [['m32_04_00_00', 6, 3], ['m32_04_00_00', 34, 4]]};
}
