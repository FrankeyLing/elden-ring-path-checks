import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const river = 'grace_gravesite_plain_main_ellac_river_downstream';
const coast = 'grace_gravesite_plain_cerulean_coast_cerulean_coast';
const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

// Bind both grace IDs and the exact prior and current route bytes to the measured roster.
// 共同锁定两个赐福、原路线文件、新路线文件和实测分支清单。
export function groundChange(before, site) {
  const {routeId, origin, meters} = before;
  assert.equal(before.level, 'recorded', routeId);
  assert.equal(origin, river, routeId);
  assert.equal(site.access.origin, coast, routeId);
  assert.equal(site.position.layer, 'M10', routeId);
  return {priorOrigin: origin, priorMeters: meters};
}

export function checkGroundRoster(pickups, originals, review, restrictions) {
  const rows = {};
  for (const id of [...pickups.keys()].sort()) {
    const {priorOrigin, priorMeters, origin, meters, proof} = pickups.get(id);
    if (!priorOrigin || pickups.get(id).moat) continue;
    assert(!restrictions.oneWay.includes(id) && !restrictions.gates[id] && !restrictions.returnVia?.[id], id);
    rows[id] = [priorOrigin, priorMeters, origin, meters, originals.get(id).sha256,
      proof.digest, fingerprint(proof)];
  }
  assert.equal(Object.keys(rows).length, review.groundApproaches ?? 0, 'ground approaches');
  if (review.groundApproaches) {
    assert.equal(fingerprint(rows), 'd0c4751a40d025235301a9b0b4d0e861bc09d483841e42d520e75decd8bbd009',
      'surveyed ground branches');
  }
}

export function checkGroundProof(id, proof, previous) {
  assert.equal(previous.routeId, id, id);
  assert.equal(previous.links.length, 8, id);
  assert(previous.links.every(link => link.kind === 'native_transfer' && link.forward), id);
  assert(previous.links.some(link => !link.reverse), id);
  assert.equal(proof.canDepart, true, id);
  assert.deepEqual(proof.links, [], id);
  assert.equal(proof.parts.length, 1, id);
  const [{floor, reverse, anchors}] = proof.parts;
  assert.equal(floor, 'm61', id);
  assert.equal(reverse, true, id);
  assert.deepEqual(anchors.slice(0, 2), ['a59b7d45ae95da345904ff85', 'e261853a0077065d5f0b2240'], id);
  assert.deepEqual(anchors.slice(2, 34), Array(32).fill(null), id);
  assert.equal(anchors.at(-1), previous.parts.at(-1).anchors.at(-1), id);
}

export function checkGroundTrace(walk, source, pickup) {
  const {id, parts, guide, receipt, retrace} = walk;
  assert.equal(source.origin, river, id);
  assert.equal(source.guide.length, pickup.priorMeters, id);
  assert.equal(walk.origin, coast, id);
  assert.deepEqual(receipt, {start: [12317.292, 49.959, 10071.108], end: source.receipt.end, gaps: []}, id);
  assert.equal(parts.length, 1, id);
  const [{points}] = parts;
  assert.equal(points.length, pickup.proof.parts[0].anchors.length, id);
  assert.deepEqual(points[0], [12317.292, 49.9613, 10071.108], id);
  assert.deepEqual(points.at(-1), source.parts.at(-1).points.at(-1), id);
  assert.equal(fingerprint(points.slice(1, 35)), '913028203a24d689777bf0398c44a86d9b5f2193f207203c4ce6b951b53c4afa', id);
  assert.equal(retrace.length, pickup.meters, id);
  assert.equal(retrace.steps.length, retrace.labels.length, id);
  assert.deepEqual(retrace.steps[0].slice(0, 2), [0, 0], id);
  assert.deepEqual(retrace.steps.at(-1).slice(0, 2), [0, points.length - 1], id);
  for (const [i, step] of retrace.steps.entries()) {
    assert(step[0] === 0 && Number.isSafeInteger(step[1]) && (!i || step[1] > retrace.steps[i - 1][1]), id);
  }
  return {from: coast, meters: pickup.meters, relief: guide.relief, parts: [['m61', points.length, guide.steps.length]]};
}
