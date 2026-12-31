import assert from 'node:assert/strict';
import {isTurn, bindTurns, checkTurnProof, checkTurnTrace} from './分支接续.mjs';
import {bindPipes, pipes, east, roadside} from './管道取物.mjs';

const rampart = 'grace_altus_plateau_main_shaded_castle_ramparts';
const inner = 'grace_altus_plateau_main_shaded_castle_inner_gate';
const starts = new Map([
  ['walk-048ef33cc3c7e1', inner],
  ['walk-084237f6763bb0', inner],
  ['walk-0d578d2978bac8', inner],
  ['walk-1008df2ce43198', rampart],
  ['walk-280929297f6dd5', inner],
  ['walk-2d63ad16baa8a9', inner],
  ['walk-355323939aaa23', inner],
  ['walk-42677509364413', inner],
  ['walk-728001218c49b0', rampart],
  ['walk-841e4f58bb6811', inner],
  ['walk-87c592e586b905', rampart],
  ['walk-912b6a1d2bbf5d', inner],
  ['walk-9579368df89a96', inner],
  ['walk-d1fa910614c2cc', inner],
  ['walk-d33c6e2be2b2d9', inner],
  ['walk-d7c7c1e19fbb28', inner],
  ['walk-e60f30b5f6d404', inner],
  ['walk-f14447864a4be9', rampart],
  ['walk-f1fe149f3a6304', rampart],
  ['walk-fb21af7dbdb47e', inner],
]);

// Match the directed transitions on the two original walks, including the intermediate footholds.
// 核对原赐福路线上的每个有向动作，包括岩台跳落时的中途落脚点。
const court = [
  ['ladder', [10127.5336, 724.9987, 13900.2536], [10126.8264, 719.0353, 13899.5464]],
  ['native_transfer', [10126.16, 719.0345, 13897.52], [10128.1685, 717.5161, 13896.4538]],
  ['ladder', [10045.9463, 719.1053, 13922.5079], [10046.3689, 734.9873, 13923.4142]],
];
const ascent = ['ladder', [10132.8604, 723.9602, 13962.9024], [10133.7667, 735.9469, 13962.4798]];
const drops = [[10128.8677, 734.0789, 13943.6711], [10129.49, 727.353, 13940.44], [10133.5531, 714.2793, 13941.0073]];
const crossings = new Map([
  [inner, [
    ['ladder', [10078.4219, 734.8275, 13990.9759], [10079.4727, 727.3532, 13990.9773]],
    ascent, ['stone_steps', [10128.377, 735.7554, 13947.6749], drops.at(-1)], ...court,
  ]],
  [rampart, [
    ...court, ['native_transfer', [10078.7024, 733.4214, 13947.1], [10079.6522, 724.6066, 13951.1282]], ascent,
  ]],
]);

export function bindBranches(preserved, pickups, count, turns) {
  const additional = bindTurns(preserved, pickups, turns);
  assert.equal(starts.size + bindPipes(preserved, pickups) + additional, count, 'pickup branches');
  for (const [id, origin] of starts) {
    const item = pickups.get(id);
    assert(preserved.delete(id) && item?.origin === origin && !item.rerouted, id);
    item.branch = true;
  }
}

export function checkBranchProof(id, proof, prior) {
  if (isTurn(id)) return checkTurnProof(id, proof, prior);
  const pipe = pipes.has(id) || east.has(id);
  const origin = pipe ? roadside : starts.get(id);
  assert(origin && proof.routeId === id && prior.routeId === id, id);
  const actions = pipes.get(id) ?? east.get(id) ?? crossings.get(origin);
  const original = pipe ? actions.map(([kind]) => kind) : origin === inner
    ? ['ladder', 'ladder', 'native_transfer', 'native_transfer']
    : ['native_transfer', 'ladder', 'native_transfer', 'ladder'];
  assert.deepEqual(prior.links.map(link => link.kind), original, id);
  assert(prior.links.some(link => !link.reverse), id);
  assert.deepEqual(proof.links.map(link => link.kind), actions.map(([kind]) => kind), id);
  for (const entry of [prior, proof]) {
    assert(entry.canDepart && entry.parts.length === entry.links.length + 1, id);
    assert(entry.parts.every(part => part.reverse && part.floor === (pipe ? 'm35_00_00_00' : 'm60') && part.anchors.length >= 2), id);
    assert(entry.links.every(link => link.forward && link.meters === 0 && !Object.hasOwn(link, 'offsetY')), id);
  }
  for (const i of [0, -1]) {
    const key = prior.parts.at(i).anchors.at(i);
    assert(key && key === proof.parts.at(i).anchors.at(i), id);
  }
  for (const [i, [, from, to]] of actions.entries()) {
    const link = proof.links[i];
    assert(link.reverse === false && Math.abs(to[1] - from[1] - link.rise) < .0001, id);
  }
}

export function checkBranch(walk, source, pickup) {
  if (isTurn(walk.id)) return checkTurnTrace(walk, source, pickup);
  const {origin, proof, meters} = pickup;
  const {id, parts, guide, receipt} = walk;
  const pipe = pipes.has(id) || east.has(id);
  assert.equal(pipe ? roadside : starts.get(id), origin, id);
  const actions = pipes.get(id) ?? east.get(id) ?? crossings.get(origin);
  assert.equal(proof.routeId, id, id);
  assert.equal(parts.length, actions.length + 1, id);
  assert.equal(receipt.gaps.length, actions.length, id);
  for (const i of [0, -1]) assert.deepEqual(parts.at(i).points.at(i), source.parts.at(i).points.at(i), id);
  if (east.has(id)) {
    assert.deepEqual(parts.map(p => p.points), source.parts.map(p => p.points), id);
    assert.deepEqual(guide, source.guide, id);
  }
  if (source.receipt.interaction) assert.deepEqual(guide.steps.at(-1).slice(3), source.guide.steps.at(-1).slice(3), id);
  const cues = guide.steps.filter(step => step.at(-1) === '衔接');
  assert.equal(cues.length, actions.length, id);
  for (const [i, [reason, start, end]] of actions.entries()) {
    const gap = receipt.gaps[i];
    assert.deepEqual(parts[i].points.at(-1), start, id);
    assert.deepEqual(parts[i + 1].points[0], end, id);
    assert.deepEqual(cues[i].slice(0, 2), [i, parts[i].points.length - 1], id);
    const expected = {reason, detail: cues[i][4]};
    if (reason === 'stone_steps') expected.footholds = pipe ? [end] : drops;
    if (reason === 'switch_door') expected.mechanism = {kind: 'sewerDoor'};
    assert.deepEqual(gap, expected, id);
  }
  const spans = parts.map(({points}, i) => {
    assert.equal(points.length, proof.parts[i].anchors.length, id);
    return [pipe ? 'm35_00_00_00' : 'm60_39_54_00', points.length, guide.steps.filter(s => s[0] === i).length];
  });
  return {from: origin, meters, parts: spans, relief: guide.relief, crossMap: false};
}
