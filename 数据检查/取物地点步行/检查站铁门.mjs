import assert from 'node:assert/strict';
import {openFootpaths} from '@elden-ring-path/program/journey';
import {digest} from '@elden-ring-path/program/release';
import {hasMixedRoutes} from '../../试装/版本.mjs';
import {closure, lostConnections} from './闭包.mjs';

export const checkpoint = 'flag:2047448500';
export const garden = 'flag:20018540';
const spiral = 'grace_enir_ilim_spiral_rise';
const origin = 'grace_castle_ensis_checkpoint';
const prior = '31f8a1364f6feb3ced810eb5b2342c080eee03e782db8e18e35b0adc4fcace70';
const hash = ids => digest(Buffer.from(JSON.stringify([...ids].sort())));

export async function checkpointRoutes(book, sites, version) {
  const {gates} = book.restrictions;
  // Both directions through the castle share the checkpoint with the 74 pickup routes.
  // 城内往返路线与 74 条取物路线共用检查站铁门，往返还要经过第二道门。
  const guarded = Object.keys(gates).filter(id => gates[id].includes(checkpoint));
  const crossings = guarded.filter(id => book.routes[id]).sort();
  const expected = hasMixedRoutes(version, 56) ? ['grace-3862f1d7e83d6e', 'grace-3ca49406d9db1a'] : [];
  assert.deepEqual(crossings, expected);
  for (const id of crossings) assert.deepEqual(gates[id], [checkpoint, 'flag:2047448540'], id);
  const ids = guarded.filter(id => !book.routes[id]);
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
export function compareDoor(previous, corrected, current, graph, fulfilled, flag = checkpoint) {
  const opened = new Set([...fulfilled, ...[flag].flat()]);
  const reopened = closure(current.endpoints(), current.roads(), opened);
  return {
    flag,
    original: lostConnections(previous, current, graph, fulfilled),
    sameRule: lostConnections(corrected, current, graph, fulfilled),
    reopened: lostConnections(previous, current, reopened, opened),
  };
}

async function gardenRoutes(book, sites) {
  const thresholds = book.restrictions.thresholds;
  assert.equal(await hash(Object.entries(thresholds)), '61c87a3390d1c49b9f8e0f3eb422acbbb862ac4e5e9de0d71f72a227fd9772d8');
  const ids = Object.keys(thresholds);
  assert.equal(ids.length, 33);
  const walking = new Set();
  for (const {routeId, origin, layer, level} of sites) {
    if (!Object.hasOwn(thresholds, routeId)) continue;
    assert.equal(origin, spiral);
    assert.equal(layer, 'M10');
    assert.deepEqual(book.restrictions.gates[routeId], [garden]);
    if (level === 'walk') walking.add(routeId);
  }
  assert.equal(await hash(walking), 'fc9e5e7058c29740961e3a1147d78cb8d754b1086383a5cd8dfa3c7ee8595566');
  return ids;
}

export async function inspectDoor(previous, net, graph, fulfilled, book, places, world, flag = checkpoint) {
  const directed = flag === garden;
  assert.equal(previous.version.manifest, directed ? '03eeb4acd9f5fbea68b2b63733ad207e8889a7349cfe66652d959548246988d9' : prior);
  const inspect = directed ? gardenRoutes : checkpointRoutes;
  const ids = await inspect(book, [...places.values()].map(site => ({...site.access, layer: site.position.layer})));
  const original = await previous.registry('grace-walks');
  const catalog = await previous.registry('catalog');
  const walks = catalog.sources.flatMap(source => source.sites)
    .filter(({access}) => ids.includes(access.routeId) && access.level === 'walk');
  if (directed) assert.equal(new Set(walks.map(site => site.access.routeId)).size, 10);
  else assert.equal(await hash(walks.map(site => site.access.routeId)), '74f669560eb10eeb799a990d17378947ea5dd64198921b6cc28ba5645f67fffd');
  // Apply conditions before the production planner merges common prefixes.
  // 正式规划器会合并共用路段，所以先给旧版的取物路线加上已核实的铁门条件。
  const gates = {...original.restrictions.gates};
  for (const id of ids) {
    assert(!Object.hasOwn(gates, id), id);
    gates[id] = [flag];
  }
  const restrictions = {...original.restrictions, gates};
  if (directed) restrictions.thresholds = book.restrictions.thresholds;
  const revision = {...original, restrictions};
  const reference = {...previous, registry: (name, signal) =>
    name === 'grace-walks' ? revision : previous.registry(name, signal)};
  const before = await openFootpaths(previous, 'M10', world);
  const corrected = await openFootpaths(reference, 'M10', world);
  const result = compareDoor(before, corrected, net, graph, fulfilled, flag);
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

