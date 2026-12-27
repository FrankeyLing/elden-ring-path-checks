import assert from 'node:assert/strict';
import {openFootpaths} from '@elden-ring-path/program/journey';
import {digest} from '@elden-ring-path/program/release';
import {closure, lostConnections} from './闭包.mjs';

export const checkpoint = 'flag:2047448500';
const origin = 'grace_castle_ensis_checkpoint';
const prior = '31f8a1364f6feb3ced810eb5b2342c080eee03e782db8e18e35b0adc4fcace70';
const hash = ids => digest(Buffer.from(JSON.stringify([...ids].sort())));

export async function checkpointRoutes(book, sites) {
  const ids = Object.keys(book.restrictions.gates).filter(id => book.restrictions.gates[id].includes(checkpoint));
  assert.equal(await hash(ids), '490f5ae4c7492fc78a840e4e3ef34249470a84c2e37d1427707aaa975e081722');
  const routes = new Map(sites.filter(site => ids.includes(site.routeId)).map(site => [site.routeId, site]));
  assert.equal(routes.size, 74);
  for (const [id, site] of routes) {
    assert.equal(site.layer, 'M10', id);
    assert.equal(site.origin, origin, id);
    assert.deepEqual(book.restrictions.gates[id], [checkpoint], id);
  }
  const walking = ids.filter(id => routes.get(id).level === 'walk');
  assert.equal(await hash(walking), 'd41fa5ff2654338fad3fc98c25482a7ea6c414e019c72017989393e707a8258b');
  return ids;
}

// Compare every old pair twice. Either control catches a lost route unrelated to the door.
// 对所有旧点对分别做两次对照，任意一轮发现额外断路都会让验收失败。
export function compareDoor(previous, corrected, current, graph, fulfilled) {
  const opened = new Set([...fulfilled, checkpoint]);
  const reopened = closure(current.endpoints(), current.roads(), opened);
  return {
    flag: checkpoint,
    original: lostConnections(previous, current, graph, fulfilled),
    sameRule: lostConnections(corrected, current, graph, fulfilled),
    reopened: lostConnections(previous, current, reopened, opened),
  };
}

export async function inspectDoor(previous, net, graph, fulfilled, book, places, world) {
  assert.equal(previous.version.manifest, prior);
  const ids = await checkpointRoutes(book, [...places.values()].map(site => ({...site.access, layer: site.position.layer})));
  const original = await previous.registry('grace-walks');
  const catalog = await previous.registry('catalog');
  const walks = catalog.sources.flatMap(source => source.sites)
    .filter(({access}) => ids.includes(access.routeId) && access.level === 'walk');
  assert.equal(await hash(walks.map(site => site.access.routeId)), '74f669560eb10eeb799a990d17378947ea5dd64198921b6cc28ba5645f67fffd');
  // Apply conditions before the production planner merges common prefixes.
  // 正式规划器会合并共用路段，所以先给旧版的取物路线加上已核实的铁门条件。
  const gates = {...original.restrictions.gates};
  for (const id of ids) {
    assert(!Object.hasOwn(gates, id), id);
    gates[id] = [checkpoint];
  }
  const revision = {...original, restrictions: {...original.restrictions, gates}};
  const reference = {...previous, registry: (name, signal) =>
    name === 'grace-walks' ? revision : previous.registry(name, signal)};
  const before = await openFootpaths(previous, 'M10', world);
  const corrected = await openFootpaths(reference, 'M10', world);
  const result = compareDoor(before, corrected, net, graph, fulfilled);
  // Every old cut must be on an audited gate route and affect one of the original pickup sites.
  // 原断点必须属于已核实的过门路线，且每个失联点对都要涉及旧版的取物站位。
  const affected = new Set(walks.map(site => site.siteId));
  const cuts = new Map();
  for (const edge of before.roads()) {
    const id = edge.segment?.routeId ?? places.get(edge.from)?.access.routeId ?? places.get(edge.to)?.access.routeId;
    if (ids.includes(id)) cuts.set(edge.id, id);
  }
  for (const {origins, ends, cut} of result.original.losses) {
    assert(origins.every(key => affected.has(key)) || ends.every(key => affected.has(key)), cut.road);
    assert(cuts.has(cut.road), cut.road);
    cut.route = cuts.get(cut.road);
  }
  assert.equal(result.original.removed.length, 0);
  return {...result, routes: ids.length, previouslyWalkable: walks.length};
}

