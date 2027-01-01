import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export const mineRoute = 'walk-1c5386b659dd99';
export const mine = 'grace_altus_plateau_main_old_altus_tunnel';
export const cryptRoute = 'walk-2699b031999088';
export const crypt = 'grace_caelid_main_minor_erdtree_catacombs';
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');


const mineExit = {
  origin: mine, route: mineRoute, borrowers: 28, size: 58, approach: ['stone_steps', 'ladder'],
  via: '4dba1c414bd3e0c63491cc9d1570c664fd99f288531634bc846d79a95c5a06f9',
  index: '4b3d5cf4f595e4b7d5f426070df90f49794def2aa135fb3662474dd5400a68b3',
  trace: 'd8cd6bbc9db94a1d44b43fc16f68b016df0c104cdbc93f8edb9c675af7b98495',
  changes: [['stone_steps', -1.7509]],
};
const cryptExit = {
  origin: crypt, route: cryptRoute, borrowers: 22, size: 45, approach: ['event_lift', 'stone_steps', 'ladder'],
  via: '7c81742a7b8558fd57731fce6869ee6badc74284ce67c290bb8c5b8fa1a692d9',
  index: '949f2f79b82c14033c93a3f4611e0219a1630355b88a5603b1fed33706eb2d8d',
  trace: '67d068d37a7f97d558d6ca5c3f5100d5879d88a1f6bedc626f076df3eceebb3b',
  changes: [['stone_steps', -5.0254], ['event_lift', 25.1855]],
};

function checkGroup(rules, exit, indexed) {
  const {route, origin, borrowers, size} = exit;
  const returnVia = {...rules.returnVia}, additions = {};
  assert(!Object.hasOwn(returnVia, route));
  for (const [key, refs] of Object.entries(returnVia)) {
    if (!refs.includes(route)) continue;
    if (route === mineRoute) assert.deepEqual(refs, [route], key);
    additions[key] = refs;
    delete returnVia[key];
  }
  assert.equal(digest(additions), exit.via);
  const members = new Set([route, ...Object.keys(additions)]), oneWay = new Set(rules.oneWay);
  assert.equal(members.size, borrowers + 1);
  for (const key of members) {
    assert(oneWay.has(key), key);
    for (const ref of additions[key] ?? []) assert(ref !== key && members.has(ref), key);
    for (const name of ['gates', 'thresholds', 'terrain', 'returns']) assert(!Object.hasOwn(rules[name], key), key);
  }
  if (!indexed) {
    assert.equal(rules.sharedPaths?.[origin], undefined);
    return {...rules, returnVia};
  }
  // Include all routes at this grace, even those without a borrowed exit.
  // 核对同一赐福下的所有路线，也包括未借用共用出口的路线。
  const {[origin]: group, ...sharedPaths} = rules.sharedPaths;
  assert.equal(group.keys.length, size);
  assert.equal(group.paths.length, size);
  for (const key of members) assert(group.keys.includes(key), key);
  assert.equal(digest(group), exit.index);
  return {...rules, returnVia, sharedPaths};
}

export function checkMineReturns(rules, indexed = false, cryptOutlet = false) {
  if (cryptOutlet) {
    assert(indexed);
    rules = checkGroup(rules, cryptExit, true);
  } else {
    assert(!Object.values(rules.returnVia).some(refs => refs.includes(cryptRoute)));
    assert.equal(rules.sharedPaths?.[crypt], undefined);
  }
  return checkGroup(rules, mineExit, indexed);
}

export function checkMineOutlet(walk, proof, cryptOutlet = false) {
  const exit = cryptOutlet && walk.id === cryptRoute ? cryptExit : mineExit;
  const {origin, route, approach, changes} = exit;
  assert.equal(walk.id, route);
  assert.equal(walk.origin, origin);
  assert.equal(proof.routeId, route);
  assert.deepEqual(proof.links.map(link => link.kind), approach);
  assert(proof.links.every(link => link.forward === true && link.reverse === false));
  const {trace, evidence} = walk.outlet;
  assert.equal(trace.id, route + '-exit');
  assert.equal(trace.origin, origin);
  assert.equal(trace.version, walk.version);
  assert.equal(trace.id, evidence.routeId);
  assert.equal(evidence.canDepart, false);
  assert.deepEqual(evidence.links, changes.map(([kind, rise]) => ({kind, forward: true, reverse: false, meters: 0, rise})));

  // Only the ladder head and the grace may join this path. No link leads back up the drop.
  // 返程只在梯顶和赐福接入原路线。原跳落点保持单向。
  const pins = [];
  for (const [i, part] of evidence.parts.entries()) {
    for (const [j, anchor] of part.anchors.entries()) if (anchor) pins.push([i, j, anchor]);
  }
  const joints = [[0, approach.length, 0], [changes.length, 0, trace.parts.at(-1).points.length - 1]];
  assert.deepEqual(pins, joints.map(([i, parent, j]) => [i, j, proof.parts[parent].anchors[0]]));
  for (const [i, parent, j] of joints) {
    assert.equal(evidence.parts[i].floor, proof.parts[parent].floor);
    assert.deepEqual(trace.parts[i].points[j], walk.parts[parent].points[0]);
  }

  const cues = trace.guide.steps.filter(step => step[7] === '衔接');
  assert.equal(cues.length, changes.length);
  assert.equal(digest(walk.outlet), exit.trace);
  if (exit === cryptExit) {
    assert.match(cues[0][3], /南偏东/);
    assert.match(cues[0][4], /2[.]2 米.*助跑.*7 米.*低约 5 米/);
    assert.match(cues[1][4], /拉杆.*中央踏板.*上升约 25 米/);
    assert.deepEqual(trace.receipt.gaps, [
      {reason: 'stone_steps', detail: cues[0][4], footholds: [trace.parts[1].points[0]]},
      {reason: 'event_lift', detail: cues[1][4], mechanism: {kind: 'lift'}},
    ]);
    return {from: crypt, meters: 155, relief: 30, crossMap: false,
      parts: [['m30_14_00_00', 52, 4], ['m30_14_00_00', 35, 3], ['m30_14_00_00', 8, 3]]};
  }
  assert.match(cues[0][3], /东北/);
  assert.match(cues[0][4], /1[.]8 米.*2[.]7 米.*助跑.*5[.]9 米/);
  assert.deepEqual(trace.receipt.gaps, [{reason: 'stone_steps', detail: cues[0][4], footholds: [trace.parts[1].points[0]]}]);
  return {from: mine, meters: 91, relief: 6, crossMap: false,
    parts: [['m32_04_00_00', 6, 3], ['m32_04_00_00', 34, 4]]};
}
