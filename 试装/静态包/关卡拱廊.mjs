import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const church = 'grace_church_of_plague';
const walks = new Set([
  'walk-0c7d5a180ac0c5', 'walk-23cd61584942d1', 'walk-24eb1a4f0a23ac', 'walk-4d463427af7ebb',
  'walk-5a14436cc95cb9', 'walk-6ca7c581b8df3c', 'walk-76b18d009fa6ec', 'walk-9a03d621a0b51a',
  'walk-b0d03534c1ce04', 'walk-d3df82cecfea2a', 'walk-db43d090929c2e', 'walk-dec1452d217d7e',
  'walk-f0ff4c34612e16', 'walk-f2372380dd48e6',
]);

export function bindArcades(preserved, pickups, count) {
  assert.equal(count, walks.size, 'Sellia Gateway');
  for (const id of walks) {
    assert(preserved.delete(id), id);
    const pickup = pickups.get(id);
    assert(pickup.origin === church && !pickup.rerouted && !pickup.priorOrigin, id);
    pickup.arcade = true;
  }
}

// Only the two original ramps have road junctions. The twenty intermediate samples are for drawing.
// 只有两端原有的坡道能换路，中间二十个采样点用于绘图。
export function checkArcadeProof(id, proof, previous) {
  assert(walks.has(id) && previous.canDepart && previous.parts.length === 2, id);
  const [east, west] = previous.parts;
  assert(previous.parts.every(p => p.floor === 'm60' && p.reverse === true), id);
  assert.equal(east.anchors.at(-1), '3eb0c72012853b109223e5a0', id);
  assert.equal(west.anchors[0], 'a369a4c416f1303e5c0877a4', id);
  assert.deepEqual(previous.links, [{forward: true, kind: 'stone_steps', meters: 0, reverse: false, rise: -.0033}], id);
  const anchors = [...east.anchors, ...Array(20).fill(null), ...west.anchors];
  assert.deepEqual(proof, {...previous, digest: proof.digest, links: [], parts: [{...east, anchors}]}, id);
}

export function checkArcade(walk, source, pickup) {
  const {id, parts, receipt, guide, retrace} = walk;
  const {proof, meters} = pickup;
  assert(walks.has(id) && source.id === id && source.origin === church && pickup.arcade, id);
  assert(source.schema === 2 && walk.schema === 1 && walk.origin === church, id);
  assert(source.parts.length === 2 && !source.receipt.variant && !source.receipt.locks &&
    !source.receipt.trigger && !source.receipt.interaction && !source.receipt.crossMap, id);
  const [gap] = source.receipt.gaps;
  assert(source.receipt.gaps.length === 1 && gap.stones.selliaGateway && gap.stones.kind === 'threshold', id);
  assert.deepEqual(receipt, {start: source.receipt.start, end: source.receipt.end, gaps: []}, id);
  assert(parts.length === 1 && proof.canDepart && !proof.links.length && proof.parts.length === 1, id);
  const [a, b] = source.parts;
  const points = parts[0].points, east = a.points.length - 1, west = east + 21;
  assert.equal(points.length, proof.parts[0].anchors.length, id);
  assert.deepEqual(points.slice(0, east + 1), a.points, id);
  assert.deepEqual(points.slice(west), b.points, id);
  const profile = points.slice(east, west + 1);
  assert.deepEqual(profile[0], gap.end, id);
  assert.deepEqual(profile.at(-1), gap.start, id);
  const hash = createHash('sha256').update(JSON.stringify(profile)).digest('hex');
  assert.equal(hash, 'd438f127ac4f45f74ee937b803fa7c7af5cfa59162bbee7609015de2dbf1c808', id);
  let length = 0;
  for (const [i, p] of profile.entries()) {
    if (i) length += Math.hypot(...p.map((x, j) => x - profile[i - 1][j]));
  }
  assert(Math.abs(length - 50.90724912636) < .000001, id);
  const steps = source.guide.steps.map(([part, at, level, ...words]) => {
    if (words.at(-1) === '衔接') {
      assert(part === 0 && at === east && words.length === 5, id);
      words[4] = '沿途地标';
      words[1] = '请从东侧拱门下坡，朝西偏北沿拱廊中间走约 51 米，再上坡穿过西侧拱门。';
    }
    return [0, at + (part ? west : 0), level, ...words];
  });
  assert.deepEqual(guide, {...source.guide, steps, length: meters, relief: guide.relief}, id);
  assert.equal(retrace.length, meters, id);
  assert.equal(retrace.labels.length, steps.length, id);
  assert.equal(retrace.steps.length, steps.length, id);
  for (const [i, step] of retrace.steps.entries()) {
    const [, at, level] = steps.at(-1 - i);
    assert.deepEqual(step.slice(0, 3), [0, points.length - 1 - at, level], id);
    assert(step.length === (at === west ? 8 : 7) && step.slice(3).every(Boolean), id);
    if (at === west) assert.equal(step[7], '沿途地标', id);
    if (at === west) assert.match(step[4], /东偏南.*51 米.*东侧拱门/, id);
  }
  assert.equal(retrace.labels.at(-1), '赐福', id);
  return {from: church, meters, relief: guide.relief, parts: [['m60', points.length, steps.length]]};
}

