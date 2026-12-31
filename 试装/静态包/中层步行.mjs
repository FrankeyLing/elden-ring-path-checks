import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';
import {pickupSpan, readTrack} from '@elden-ring-path/program/journey';

const hash = rows => digest(Buffer.from(JSON.stringify(rows)));
const woods = {
  origin: 'grace_worshippers_woods', layer: 'M01', landing: '57fc086ad06815fd87534ce8',
  point: [1378.35, -747.6165, 1609.75], cue: /传送门.*希芙拉河中层/, offset: 0, sites: 150, routes: 149,
  bindings: '6cf1feace3822e392e7263b510710abd2719376103c99ecfd02d42d902e3d929',
  proofs: 'ba2c30e18b00c7fc08e9eb413e4e0fc2f689bdbc53146855011d692b39af4963',
};
const bank = {
  origin: 'grace_scadu_altus_main_scadu_altus_west', layer: 'M10', point: [11812.649, 519.9503, 11999.526],
  cue: /站在传送门前，选择传送并确认/, sites: 27, routes: 27,
};
const scenes = [
  {...bank, landing: 'b84e39e59576184cd6f0c710', offset: 155,
    bindings: 'dae73dc23e3e55e737abdfd2b35e2dd4733a11291293b1d9d4b3bf913ddebb8a',
    proofs: '06446dd400b58f17e1e36d0df3aa76013ec48d9d97e9e5be6a5b366b69e7dead'},
  {...bank, landing: 'c3e2d712e064405af6d27cdc', offset: 182,
    bindings: 'caea36007282b44816b214984349f0f45dc51e246edab511cec17391944937ad',
    proofs: 'dcdc0331c82c2607159b05856fcdf7988b780fad8c6c723d04aa95025d5c1375'},
];

// Verify every scene independently. The same reward at the same position can have distinct ground anchors.
// 同一位置的同一份奖励在不同场景中可能对应不同的地面锚点，须逐个场景验收。
export async function reviewLandings(edition, catalog, rauh = false) {
  const groups = new Map((rauh ? [woods, ...scenes] : [woods]).map(group => [group.landing,
    {group, bindings: [], routes: new Set()}]));
  const spots = new Map();
  const sources = catalog.sources.map(source => ({...source, sites: source.sites.map(site => {
    const {siteId, claimId, access, position} = site;
    if (access.level !== 'local') {
      assert(!Object.hasOwn(access, 'landing'), siteId);
      return site;
    }
    const entry = groups.get(access.landing);
    assert(entry, siteId);
    const {group, bindings, routes} = entry;
    assert.equal(access.origin, group.origin, siteId);
    assert.equal(position.layer, group.layer, siteId);
    const {routeId, meters} = access;
    routes.add(routeId);
    const row = [siteId, claimId, source.sourceId, position.layer, position.point, access.origin, routeId, meters, access.landing];
    if (group.layer === 'M10') {
      assert(site.sameSpot, siteId);
      row.push(site.sameSpot);
      const identity = [source.sourceId, position];
      const spot = spots.get(site.sameSpot) ?? {identity, scenes: new Set()};
      assert.deepEqual(spot.identity, identity, siteId);
      assert(!spot.scenes.has(access.landing), siteId);
      spot.scenes.add(access.landing);
      spots.set(site.sameSpot, spot);
    }
    bindings.push(row);
    const {landing: _, ...before} = access;
    return {...site, access: {...before, level: 'recorded'}};
  })}));
  assert.equal(spots.size, rauh ? bank.sites : 0);
  for (const spot of spots.values()) assert.equal(spot.scenes.size, scenes.length);
  const {restrictions} = await edition.registry('grace-walks');
  for (const entry of groups.values()) await reviewGroup(edition, restrictions, entry);
  return {...catalog, sources};
}

async function reviewGroup(edition, restrictions, {group, bindings, routes}) {
  const {origin, landing, offset} = group;
  assert.equal(bindings.length, group.sites);
  assert.equal(routes.size, group.routes);
  assert.equal(await hash(bindings.sort(([a], [b]) => a.localeCompare(b))), group.bindings, 'local pickup bindings');
  const keys = [...routes].sort();
  const index = restrictions.sharedPaths[origin];
  assert.equal(index.keys.length, group === woods ? woods.routes : 209, origin);
  assert.deepEqual(index.keys.slice(offset, offset + keys.length), keys, 'local pickup index');
  for (const refs of index.paths.slice(offset, offset + keys.length))
    assert(refs.every(n => n >= offset && n < offset + keys.length), 'helper from a different scene');
  const proofs = new Map();
  for await (const id of edition.routeOrder(keys)) {
    const track = await readTrack(edition, id, origin);
    const {evidence: proof, trace, stops} = track;
    assert.equal(trace.origin, origin, id);
    assert.equal(trace.receipt.gaps.at(-1).reason, 'portal', id);
    assert.match(trace.receipt.gaps.at(-1).detail, group.cue, id);
    assert(proof.canDepart && !trace.receipt.approachOnly && !trace.outlet, id);
    const last = proof.parts.at(-1), gate = proof.links.at(-1);
    assert.equal(last.anchors[0], landing, id);
    assert(last.reverse && gate.forward && !gate.reverse && gate.kind === 'portal', id);
    const first = stops.findIndex(stop => stop.part === proof.parts.length - 1);
    assert(first > 0 && first < stops.length - 1, id);
    assert.deepEqual(stops[first].position, group.point, id);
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
  assert.equal(await hash(keys.map(key => proofs.get(key))), group.proofs, 'local pickup traces');
}
