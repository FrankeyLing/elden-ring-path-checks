import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';
import {pickupSpan, readTrack} from '@elden-ring-path/program/journey';

const hash = rows => digest(Buffer.from(JSON.stringify(rows)));
const woods = 'grace_worshippers_woods';
const landing = '57fc086ad06815fd87534ce8';

// A shared landing grants travel only inside the last room. Restore the recorded access
// for the independent catalog comparison after checking every source and original trace.
// 同一落点只允许在最后一层步行。先逐项核对出处和原轨迹，再恢复原登记状态供目录比对。
export async function reviewLandings(edition, catalog) {
  const bindings = [], routes = new Set();
  const sources = catalog.sources.map(source => ({...source, sites: source.sites.map(site => {
    const {siteId, claimId, access, position} = site;
    if (access.level !== 'local') {
      assert(!Object.hasOwn(access, 'landing'), siteId);
      return site;
    }
    assert.equal(access.landing, landing, siteId);
    assert.equal(access.origin, woods, siteId);
    assert.equal(position.layer, 'M01', siteId);
    const {routeId, meters} = access;
    routes.add(routeId);
    bindings.push([siteId, claimId, source.sourceId, position.layer, position.point, woods, routeId, meters, landing]);
    const {landing: _, ...before} = access;
    return {...site, access: {...before, level: 'recorded'}};
  })}));
  assert.equal(bindings.length, 150);
  assert.equal(routes.size, 149);
  assert.equal(await hash(bindings.sort(([a], [b]) => a.localeCompare(b))),
    '6cf1feace3822e392e7263b510710abd2719376103c99ecfd02d42d902e3d929', 'local pickup bindings');
  const keys = [...routes].sort();
  const {restrictions} = await edition.registry('grace-walks');
  assert.deepEqual(restrictions.sharedPaths[woods].keys, keys, 'local pickup index');
  const proofs = new Map();
  for await (const id of edition.routeOrder(keys)) {
    const track = await readTrack(edition, id, woods);
    const {evidence: proof, trace, stops} = track;
    assert.equal(trace.origin, woods, id);
    assert.equal(trace.receipt.gaps.at(-1).reason, 'portal', id);
    assert.match(trace.receipt.gaps.at(-1).detail, /传送门.*希芙拉河中层/, id);
    assert(proof.canDepart && !trace.receipt.approachOnly && !trace.outlet, id);
    const last = proof.parts.at(-1), gate = proof.links.at(-1);
    assert.equal(last.anchors[0], landing, id);
    assert(last.reverse && gate.forward && !gate.reverse && gate.kind === 'portal', id);
    const first = stops.findIndex(stop => stop.part === proof.parts.length - 1);
    assert(first > 0 && first < stops.length - 1, id);
    assert.deepEqual(stops[first].position, [1378.35, -747.6165, 1609.75], id);
    for (const [a, b] of [[first, stops.length - 1], [stops.length - 1, first]]) {
      const span = pickupSpan(track, a, b);
      assert.equal(span.parts.length, 1, id);
      assert.deepEqual(span.parts[0].points[0], stops[a].position, id);
      assert.deepEqual(span.parts[0].points.at(-1), stops[b].position, id);
      assert.equal(span.links.length, 0, id);
    }
    assert.throws(() => pickupSpan(track, stops.length - 1, first - 1), id);
    proofs.set(id, [id, proof.digest, proof.canDepart, proof.links, proof.parts]);
  }
  assert.equal(await hash(keys.map(key => proofs.get(key))),
    'ba2c30e18b00c7fc08e9eb413e4e0fc2f689bdbc53146855011d692b39af4963', 'local pickup traces');
  return {...catalog, sources};
}
