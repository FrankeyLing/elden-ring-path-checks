import assert from 'node:assert/strict';

// Only these archived interactions passed the stance, wall and movement checks.
// 只有下列存档的站位、阻挡墙和动作全部通过核验。
const measured = new Set([
  'walk-0006470266f93e', 'walk-00f396f0e4f36f', 'walk-01686e8f8abfae', 'walk-05fd619e3320ac',
  'walk-0bc68e99116692', 'walk-133986f75a74ef', 'walk-138db8ab3b5e0c', 'walk-16887ca9556efd',
  'walk-198d33f465f5da', 'walk-1a1402b0e38027', 'walk-1bcaf396da2f78', 'walk-1cec31a0e84de9',
  'walk-23adb101438188', 'walk-24b33082c6979d', 'walk-255ef9a68cc752', 'walk-2a657783d919de',
  'walk-32e51c3ef8f023', 'walk-360bd918334ca8', 'walk-393cb2cbd20254', 'walk-3b4d14bc6921be',
  'walk-3da7d9804c3934', 'walk-466fcf96be991c', 'walk-47f6becfc9f3b4', 'walk-57ae1941028795',
  'walk-5f90ee05aedeb4', 'walk-61063563eafe82', 'walk-640713b7e7bf09', 'walk-6df03104355664',
  'walk-70407fbdb24346', 'walk-78ddeffb54d711', 'walk-7c101cbd53d437', 'walk-7c31377e9c2613',
  'walk-7c541927426461', 'walk-7cde3f1414c72d', 'walk-7d496eeddfb743', 'walk-83ce97fb5886ec',
  'walk-8920f2c4f71164', 'walk-91e8c97c43ef09', 'walk-94b855a27bf3f6', 'walk-9663e83146c733',
  'walk-97652f0e79df3c', 'walk-99013540c3c52a', 'walk-9bb2fb40aedfda', 'walk-9e1e3c7e891e18',
  'walk-9e43da680104bd', 'walk-9e76b5825d8d9a', 'walk-9ecc3987902653', 'walk-9f32e8e333877a',
  'walk-9f4b758a648a6e', 'walk-a2b119abefba2b', 'walk-a3c1f7f451b30b', 'walk-a582fa972afff1',
  'walk-a6c04a26955ab5', 'walk-a6dda3fd059639', 'walk-abfc8d047c32b2', 'walk-bbe5f1d181e7b1',
  'walk-bbf96f515a7936', 'walk-c091cf9fc1f953', 'walk-c10582751fb5e9', 'walk-c1ad0beb3be14f',
  'walk-c4bb92946a0cde', 'walk-c826c3516de007', 'walk-cb8e1d98d6c5f6', 'walk-e566aa1dbb79e4',
  'walk-e67ea8258ed380', 'walk-e8932870b08daa', 'walk-e9490447990758', 'walk-eb68a27f17229f',
  'walk-eb92e61b2db507', 'walk-ed1a7d0c7ab793', 'walk-f5da4722efe82a', 'walk-f5f2348b7cd897',
  'walk-fd0a76a12af810', 'walk-ffab1df0030888', 'walk-ffe6db85f90bfb',
]);

export function bindMeasuredFloors(preserved, pickups, count) {
  assert.equal(count, measured.size, 'measured floors');
  for (const id of measured) {
    assert(preserved.delete(id), id);
    const pickup = pickups.get(id);
    assert(!pickup.rerouted && !pickup.priorOrigin, id);
    pickup.measuredFloor = true;
  }
}

export function checkFloorProof(id, proof, previous) {
  assert(measured.has(id), id);
  assert.equal(previous.canDepart, false, id);
  assert.equal(previous.parts.length, 1, id);
  assert.equal(previous.parts[0].reverse, true, id);
  assert.deepEqual(previous.links, [], id);
  const [first, ...rest] = proof.parts, [before] = previous.parts;
  const n = first.anchors.length - before.anchors.length;
  assert(n >= 0 && (n || rest.length), id);
  assert.deepEqual(first, n ? {...before, reverse: false, anchors: [...before.anchors, ...Array(n).fill(null)]} : before, id);
  assert.equal(rest.length, proof.links.length, id);
  for (const part of rest) {
    assert.equal(part.reverse, false, id);
    assert(part.anchors.length > 0 && part.anchors.every(anchor => anchor === null), id);
  }
  for (const edge of proof.links) {
    assert.deepEqual(edge, {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: edge.rise}, id);
    assert(Number.isFinite(edge.rise), id);
  }
  assert.deepEqual(proof, {...previous, digest: proof.digest, parts: proof.parts, links: proof.links}, id);
}

export function checkMeasuredFloor(walk, source, pickup) {
  const {id, guide, receipt} = source;
  const target = receipt.interaction;
  const {support} = target;
  const {proof} = pickup;
  assert(measured.has(id) && pickup.measuredFloor && pickup.origin === source.origin, id);
  assert.equal(target.kind, 'measuredFloors', id);
  assert.equal(support.kind, target.kind, id);
  assert.equal(support.radius, 0.30, id);
  assert(!support.access && !receipt.gaps?.length && !proof.canDepart, id);
  assert.deepEqual(target.end, receipt.end, id);
  assert.equal(source.parts.length, 1, id);
  const points = [...source.parts[0].points];
  assert.deepEqual(target.start, points.at(-1), id);
  const parts = [{points}], gaps = [], links = [];
  const places = guide.floorPlan.places;
  assert.equal(places.length, support.floors.length + 1, id);
  const steps = guide.steps.slice(0, -1), labels = guide.labels.slice(0, -1), levels = [...guide.levels];
  function mark(label, words, jump) {
    if (!levels.includes(label)) levels.push(label);
    steps.push([gaps.length, parts.at(-1).points.length - 1, levels.indexOf(label), ...words, ...(jump ? ['衔接'] : [])]);
    labels.push(label);
  }
  let distance = 0;
  for (const [i, leg] of support.floors.entries()) {
    const {from, via, to, label, action, cue, recovery} = leg;
    const words = [label, action, cue, recovery];
    if (i === 0) assert.deepEqual(words, guide.steps.at(-1).slice(3), id);
    assert.deepEqual(from, parts.at(-1).points.at(-1), id);
    mark(places[i], words, leg.kind === 'jump');
    let prior = from;
    for (const p of [...via, to]) {
      distance += Math.hypot(...p.map((v, axis) => v - prior[axis]));
      prior = p;
    }
    if (leg.kind === 'walk') {
      parts.at(-1).points.push(...via, to);
    } else {
      assert.equal(leg.kind, 'jump', id);
      assert.deepEqual(via, [], id);
      parts.push({points: [to]});
      gaps.push({reason: 'stone_steps', detail: action, footholds: [to]});
      links.push({kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: Number((to[1] - from[1]).toFixed(4))});
    }
  }
  assert(Math.abs(target.distance - distance) < 0.0001, id);
  const last = support.floors.at(-1);
  mark(places.at(-1), [places.at(-1), last.cue, '请在这里核对目标和获取提示。', last.recovery], false);
  // Keep the measured stance distinct from the location of a moving target or a dropped item.
  // 步行终点须与实测站位相同，移动目标或掉落物的位置另外核对。
  assert.deepEqual(parts.at(-1).points.at(-1), target.stand, id);
  assert.deepEqual(walk.parts, parts, id);
  assert.deepEqual(walk.receipt.gaps, gaps, id);
  assert.deepEqual(walk.guide, {steps, labels, levels, length: pickup.meters, relief: walk.guide.relief}, id);
  assert.deepEqual(proof.links, links, id);
  assert.equal(proof.parts[0].anchors.length, points.length, id);
  for (const [index, part] of parts.entries()) {
    if (!index) continue;
    assert.deepEqual(proof.parts[index], {floor: target.mapId, reverse: false, anchors: part.points.map(() => null)}, id);
  }
  const spans = parts.map((p, i) => [null, p.points.length, steps.filter(step => step[0] === i).length]);
  return {from: source.origin, meters: pickup.meters, relief: walk.guide.relief, parts: spans, crossMap: false};
}
