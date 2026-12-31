import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const outerWall = 'grace_outer_wall_phantom_tree';
export const tunnel = 'grace_capital_outskirts_sealed_tunnel';
const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

// The old pickup kept the high bank as a reference. Only the tunnel supplies a verified walk.
// 旧攻略保留高岸的参考起点。新路线经由封印坑道进出护城河。
export function moatChange(before, site) {
  const {routeId, origin, meters} = before;
  assert.equal(before.level, 'recorded', routeId);
  assert.equal(origin, outerWall, routeId);
  assert.equal(site.access.origin, tunnel, routeId);
  assert.equal(site.position.layer, 'M00', routeId);
  return {priorOrigin: origin, priorMeters: meters, moat: true};
}

export function checkMoatRoster(pickups, originals, review, rules) {
  const rows = {};
  for (const id of [...pickups.keys()].sort()) {
    const {moat, priorOrigin, priorMeters, origin, meters, proof} = pickups.get(id);
    if (!moat) continue;
    assert(!rules.oneWay.includes(id) && !rules.gates[id] && !rules.returnVia[id] &&
      !rules.thresholds[id] && !rules.returns[id] && !rules.terrain[id], id);
    rows[id] = [priorOrigin, priorMeters, origin, meters, originals.get(id).sha256,
      proof.digest, fingerprint(proof)];
  }
  assert.equal(Object.keys(rows).length, review.moatBranches ?? 0, 'moat branches');
  if (review.moatBranches) {
    assert(!rules.sharedPaths[outerWall] && !rules.sharedPaths[tunnel]);
    assert.equal(fingerprint(rows), '28fb9e96e5cc0fb1d903e67acf9d825d6a06fa15749cf3ac3888a3af097b44ec',
      'verified moat walks');
  }
}

export function checkMoatProof(id, proof, previous) {
  assert.equal(previous.routeId, id);
  assert.equal(previous.links.length, 3, id);
  assert(previous.links.every(link => link.kind === 'native_transfer' && link.forward), id);
  assert(previous.canDepart && previous.parts.at(-1).reverse, id);
  assert.equal(previous.parts.at(-1).anchors[0], '4aa262183ee812402ddf7502', id);
  assert.equal(proof.canDepart, true, id);
  assert.deepEqual(proof.links, [{kind: 'map_edge', meters: 0, rise: 0, forward: true, reverse: true}], id);
  assert.deepEqual(proof.parts.map(p => p.floor), ['m34_12_00_00', 'm60'], id);
  assert(proof.parts.every(p => p.reverse), id);
  assert.equal(fingerprint(proof.parts[0]), '5ec953d644f86c72b9439538b356f9ce9766598fcf8cf85aef1c546e99aac5b1', id);
  assert.equal(proof.parts[1].anchors[0], '2fa2864f84e0241ce4207c06', id);
  assert.equal(proof.parts[1].anchors.at(-1), previous.parts.at(-1).anchors.at(-1), id);
}

export function checkMoatTrace(walk, source, pickup) {
  const {id, parts, guide, receipt} = walk;
  assert.equal(source.origin, outerWall, id);
  assert.equal(walk.origin, tunnel, id);
  assert.equal(source.guide.length, pickup.priorMeters, id);
  assert.deepEqual(receipt, {crossMap: true, start: [-86.566, 808.573, 4.373], end: source.receipt.end,
    gaps: [{reason: 'map_edge', detail: '穿过洞口，沿护城河浅水处向北走。'}]}, id);
  assert.equal(parts.length, 2, id);
  assert.equal(fingerprint(parts[0]), '477c79df08230200c09fcd26f42a7fb5949b6fd924db7e96fc7c7963996829b9', id);
  assert.deepEqual(parts[1].points[0], [11069.053, 808.8125, 12974.6395], id);
  assert.deepEqual(parts[1].points.at(-1), source.parts.at(-1).points.at(-1), id);
  assert.deepEqual(guide.steps.at(-1).slice(3), source.guide.steps.at(-1).slice(3), id);
  assert.deepEqual(guide.labels.at(-1), source.guide.labels.at(-1), id);
  assert.deepEqual(guide.levels, ['坑道入口', '护城河'], id);
  assert.deepEqual(guide.steps[1].slice(0, 3), [0, 137, 0], id);
  assert.equal(guide.steps[1].at(-1), '衔接', id);
  if (source.receipt.interaction) {
    assert.equal(source.receipt.interaction.kind, 'harvest', id);
    assert.deepEqual(parts[1].points.at(-1), source.receipt.interaction.stand, id);
  }
  const [entry, shore] = pickup.proof.parts;
  return {from: tunnel, meters: pickup.meters, relief: guide.relief, links: pickup.proof.links,
    parts: [[entry.floor, entry.anchors.length, 2], [shore.floor, shore.anchors.length, guide.steps.length - 2]]};
}
