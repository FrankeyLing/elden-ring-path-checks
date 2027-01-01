import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';
import {pickupSpan, readTrack} from '@elden-ring-path/program/journey';
import {gelmirDescents} from './实测跳落.mjs';

const origin = 'grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite';
const reference = 'walk-8114b01dee9532';
const prohibited = ['terrain', 'gates', 'thresholds', 'returns', 'returnVia'];

function checkAccess(rules, id, descent) {
  assert.equal(rules.oneWay.includes(id), descent, id);
  assert(!rules.sharedPaths[origin]?.keys.includes(id), id);
  for (const name of prohibited) assert(!Object.hasOwn(rules[name], id), id);
}

// The bridge approach must match an existing two-way path through the last common turn.
// 从赐福到最后一处共用转角，必须逐点匹配已核实的双向步道。
export async function checkGelmirApproach(edition, catalog, rules) {
  const ids = new Set([reference, ...gelmirDescents.keys()]);
  const sites = new Map();
  for (const source of catalog.sources) for (const site of source.sites) {
    const {routeId: id} = site.access;
    if (!ids.has(id)) continue;
    assert(!sites.has(id), id);
    assert.equal(site.access.level, 'walk', id);
    assert.equal(site.access.origin, origin, id);
    checkAccess(rules, id, id !== reference);
    sites.set(id, site);
  }
  assert.equal(sites.size, 13, origin);
  const witness = sites.get(reference);
  assert.equal(witness.siteId, 'site-3572139f2d50eb821ad0');
  assert.equal(witness.access.meters, 218);
  const road = await readTrack(edition, reference, origin);
  const stamp = await digest(Buffer.from(JSON.stringify([road.trace, road.evidence])));
  assert.equal(stamp, 'ec8f89bf68af044a49ee828857e923595e26f2ba6b095734e8dcbbd7c8c63511');
  const points = road.trace.parts[0].points.slice(0, 28);
  const anchors = road.evidence.parts[0].anchors.slice(0, 28);
  assert.equal(points.length, 28);
  assert.equal(anchors.length, 28);
  for (const [a, b] of [[0, 27], [27, 0]]) {
    const leg = pickupSpan(road, a, b);
    assert.equal(leg.links.length, 0);
    assert.deepEqual(leg.parts[0].points, a ? [...points].reverse() : points);
  }
  for (const [id, registration] of gelmirDescents) {
    const track = await readTrack(edition, id, origin);
    const {trace, evidence, stops} = track;
    assert.equal(trace.guide.length, sites.get(id).access.meters, id);
    assert.deepEqual(trace.parts[0].points.slice(0, 28), points, id);
    assert.deepEqual(evidence.parts[0].anchors.slice(0, 28), anchors, id);
    assert.deepEqual(evidence.links, [
      {kind: 'stone_steps', rise: registration.rise, forward: true, reverse: false, meters: 0},
    ], id);
    const first = stops.findIndex(p => p.part === 1), last = stops.length - 1;
    assert(first > 0 && first < last, id);
    assert.equal(pickupSpan(track, 0, last).links.length, 1, id);
    assert.throws(() => pickupSpan(track, last, 0), id);
    for (const [a, b] of [[first, last], [last, first]]) {
      const leg = pickupSpan(track, a, b);
      assert.equal(leg.links.length, 0, id);
      assert.deepEqual(leg.parts[0].points[0], stops[a].position, id);
      assert.deepEqual(leg.parts.at(-1).points.at(-1), stops[b].position, id);
    }
  }
}
