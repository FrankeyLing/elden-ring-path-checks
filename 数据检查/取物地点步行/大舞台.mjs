import assert from 'node:assert/strict';
import {openFootpaths} from '@elden-ring-path/program/journey';
import {digest} from '@elden-ring-path/program/release';
import {checkPromenadeEncounter, loretta} from '../../试装/静态包/大舞台.mjs';
import {compareDoor} from './检查站铁门.mjs';
import {checkApproachChanges} from './接续岔路.mjs';
import {checkMalikethEncounter, maliketh} from '../../试装/静态包/黑剑.mjs';

export const promenade = {
  gate: loretta, stage: 'grace_haligtree_promenade', inspect: checkPromenadeEncounter,
  manifest: '6fdc4dbf1a87551cd5de6257e48db9029195b5bafd7996cbee9d8f184e35d25f', pairs: 25,
  origins: '5e4edb826e5efefd6a4fb8e22dac2ac3f2a38e1e3df3b43c07a39288bb3e5cbb',
};

export const blade = {
  gate: maliketh, stage: 'grace_maliketh_black_blade', inspect: checkMalikethEncounter,
  manifest: '2650df6b36e301caef4b95d67e1f4da2e58c18752a27800517a25cc8acb62417', pairs: 2,
  origins: '2032612dd50ef6f3a273f220c890fcad951d34c687b02b28145f875e7bc07260',
};

export function correctedArena(original, current, {inspect, gate}) {
  const ids = inspect(current);
  const old = original.restrictions;
  const thresholds = {...old.thresholds};
  for (const id of ids) {
    const marks = current.restrictions.thresholds[id];
    assert.deepEqual(old.gates[id], [gate], id);
    assert(!old.oneWay.includes(id), id);
    assert.deepEqual(thresholds[id], [marks[0]], id);
    thresholds[id] = marks;
  }
  const revision = {...original, restrictions: {...old, thresholds}};
  inspect(revision);
  return {ids, revision};
}

// The old graph could switch to an unguarded path at a shared stop. Verify the
// actual crossing in each lost block, including starts that arrived by ladder.
// 旧路网允许玩家在岔口借道未核对返程的路线。每组断路都要检查实际跨门的路段，包括乘梯抵达岔口的起点。
export async function checkArenaLosses(before, original, thresholds, ids, rule) {
  const {stage, gate} = rule;
  assert.deepEqual(original.removed, []);
  assert.equal(original.pairs, rule.pairs);
  const segments = new Map();
  for (const road of before.roads()) {
    if (ids.includes(road.segment?.routeId)) segments.set(road.id, road.segment);
  }
  const affected = [];
  for (const {origins, ends, count, cut} of original.losses) {
    assert.deepEqual(ends, [stage], cut.road);
    assert.equal(count, origins.length);
    const segment = segments.get(cut.road);
    assert(segment, cut.road);
    const {routeId, first, last} = segment;
    const [[flag, a, b]] = thresholds[routeId];
    assert(flag === gate && first >= b && last <= a, cut.road);
    affected.push(...origins);
  }
  assert.equal(await digest(Buffer.from(JSON.stringify(affected.sort()))), rule.origins);
}

export async function inspectArena({previous, edition, net, graph, fulfilled, book, places, world}, rule) {
  const {stage, gate} = rule;
  assert.equal(previous.version.manifest, rule.manifest);
  const original = await previous.registry('grace-walks');
  const {ids, revision} = correctedArena(original, book, rule);
  const catalog = await previous.registry('catalog');
  const walks = catalog.sources.flatMap(s => s.sites).filter(s => ids.includes(s.access.routeId));
  assert.equal(walks.length, ids.length);
  assert.deepEqual(new Set(walks.map(s => s.access.routeId)), new Set(ids));
  for (const {siteId, access} of walks) {
    const id = access.routeId;
    assert.equal(access.level, 'walk', id);
    assert.equal(access.origin, stage, id);
    assert.deepEqual(places.get(siteId)?.access, access, id);
    assert.deepEqual(await edition.route(id, stage), await previous.route(id, stage), id);
    assert.deepEqual(await edition.connection(id, stage), await previous.connection(id, stage), id);
  }
  const reference = {...previous, registry: (name, signal) =>
    name === 'grace-walks' ? revision : previous.registry(name, signal)};
  await checkApproachChanges(reference, edition, world, fulfilled);
  await checkApproachChanges(previous, edition, world, new Set([...fulfilled, gate]));
  const before = await openFootpaths(previous, 'M00', world);
  const corrected = await openFootpaths(reference, 'M00', world);
  const result = compareDoor(before, corrected, net, graph, fulfilled, gate);
  await checkArenaLosses(before, result.original, revision.restrictions.thresholds, ids, rule);
  return {...result, routes: ids.length, previouslyWalkable: walks.length};
}
