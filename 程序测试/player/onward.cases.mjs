import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {gateIds, graceNetwork} = await import(program('core/dist/journey/index.js'));
const {directGateHints, gateStatus, onward} = await import(program('player/platform/onward.js'));
const {terrainChoices} = await import(program('player/views/comparison.js'));

const [door, seal] = gateIds();

// Two short pickup walks meet separate graces. Their only connection is a written crossing.
// 两段取物路线各自通往一处赐福，两处赐福之间只有一段文字走法。
function trip({terrain = {}, gates = {}, thresholds, reverse = true, measured = false, fork = false} = {}) {
  const version = {snapshotId: 'b'.repeat(64), rulesVersion: 'test'};
  const position = {layer: 'M00', point: [1, 1]};
  const graces = [{id: 'tower', name: '高塔', position}, {id: 'bank', name: '河岸', position}];
  const pickup = (siteId, origin, routeId) => ({siteId, name: siteId, position,
    access: {level: 'walk', routeId, origin}});
  const start = pickup('fern', 'tower', 'head'), site = pickup('stone', 'bank', 'tail');
  const catalog = {itemsAt: () => ['fern'], getBySite: () => ({site: start}), grace: id => graces.find(g => g.id === id)};
  const middle = measured
    ? {pairs: {tower: {bank: 'bridge'}}, routes: {bridge: ['tower', 'bank', 20, 0]}, crater: {bridge: ['detour', 40, 0]}}
    : {pairs: {}, routes: {}, crater: {}, waypoints: {nodes: {}, edges: [], directions: [['tower', 'bank', '过桥', []]]}};
  if (fork) {
    graces.push({id: 'fork', name: '岔口', position});
    middle.waypoints.directions[0][1] = 'fork';
    middle.pairs.fork = {bank: 'road'};
    middle.routes.road = ['fork', 'bank', 20, 0];
    middle.crater.road = ['rim', 40, 0];
  }
  const network = graceNetwork({schema: 1, ...version, ...middle, restrictions: {terrain, gates, thresholds}},
    version, graces.map(g => g.id), null);
  const guide = {steps: [[0, 0, 0, '出发'], [0, 1, 0, '抵达']], levels: ['地表'], labels: []};
  const edition = {version, routeOrder: ids => [...ids],
    route: async id => ({id, parts: [{points: [[0, 0, 0], [5, 0, 0]]}], receipt: {gaps: []}, guide, retrace: guide}),
    connection: async routeId => ({routeId, canDepart: true, links: [],
      parts: [{floor: 'road', anchors: ['start', 'end'], reverse}]})};
  const graceWalk = (graph, a, b, {world, opened}) => {
    const facts = new Set(opened);
    const result = graph.inspect(a, b, 32, world, facts);
    if (result.gates) result.gates = gateStatus(result.gates, facts);
    return result;
  };
  return (opened = [], world, grace = false) => onward({network, catalog, graces, edition, graceWalk},
    grace ? {item: graces[1]} : {item: {id: 'stone'}, site}, {fromSite: start.siteId, opened, world});
}

test('a written crossing preserves each approach lock and checks the direction of the door', async () => {
  const plan = trip({thresholds: {head: [[door, 1, 0]]}, gates: {tail: [seal]}});
  const locked = await plan();
  assert.equal(locked.state, 'locked');
  assert.equal(locked.waypoints, undefined);
  assert.deepEqual(locked.gates.map(g => [g.id, g.open, g.leg]), [
    [door, false, '返回「高塔」'], [seal, false, '从「河岸」前往终点'],
  ]);
  const partial = await plan([door]);
  assert.equal(partial.state, 'locked');
  assert.deepEqual(partial.gates.map(g => g.open), [true, false]);
  const open = await plan([door, seal]);
  assert.equal(open.state, 'guided');
  assert.deepEqual(open.waypoints.map(p => p.id), ['fern', 'tower', 'bank', 'stone']);
  assert.equal(open.waypoints[1].directions, '过桥');
  assert.equal((await plan([door], undefined, true)).state, 'guided');
  const outward = trip({gates: {head: [door]}, thresholds: {head: [[door, 0, 1]]}});
  assert.equal((await outward()).state, 'guided');
  const shared = await trip({gates: {head: [door], tail: [door]}})();
  assert.deepEqual(shared.gates.map(g => [g.id, g.leg]), [[door, '返回「高塔」']]);
});

test('a missing return never becomes a door prompt or a usable approach', async () => {
  const plan = trip({gates: {head: [door]}, reverse: false});
  for (const opened of [[], [door]]) {
    const result = await plan(opened);
    assert.equal(result.state, 'interrupted');
    assert.equal(result.noReturn, true);
    assert.equal(result.gates, undefined);
  }
});

test('a terrain-specific pickup offers only its own world and no invented total for a written crossing', async () => {
  const plan = trip({terrain: {tail: 'crater'}, gates: {tail: [seal]}});
  for (const world of [undefined, 'intact']) {
    const result = await plan([], world);
    assert.equal(result.state, 'terrain');
    assert.deepEqual(terrainChoices(result.costs, 5), [['crater', '陨石坑已出现']]);
  }
  assert.equal((await plan([], 'crater')).state, 'locked');
  assert.equal((await plan([seal], 'crater')).state, 'guided');
  assert.equal((await trip({terrain: {head: 'intact', tail: 'crater'}})()).state, 'interrupted');
});

test('the pickup legs never become the total for a written crossing near the crater', async () => {
  const plan = trip({fork: true});
  const prompt = await plan();
  assert.equal(prompt.guided, true);
  assert.deepEqual(prompt.costs, {intact: null, crater: null});
  assert.deepEqual(terrainChoices(prompt.costs, 5), [['intact', '陨石坑未出现'], ['crater', '陨石坑已出现']]);
  for (const world of Object.keys(prompt.costs)) assert.equal((await plan([], world)).state, 'guided');
});

test('a measured terrain choice includes both pickup walks exactly once', async () => {
  const plan = trip({measured: true});
  assert.deepEqual(terrainChoices((await plan()).costs), [
    ['intact', '陨石坑未出现 · 30 米'], ['crater', '陨石坑已出现 · 50 米'],
  ]);
  assert.equal((await plan([], 'crater')).meters, 50);
});

test('a gate shared by terrain variants cannot disappear before the world is selected', async () => {
  const plan = trip({measured: true, gates: {bridge: [door], detour: [door], tail: [seal]}});
  const locked = await plan();
  assert.equal(locked.state, 'locked');
  assert.deepEqual(locked.gates.map(g => [g.id, g.open]), [[door, false], [seal, false]]);
  const terrain = await plan([door]);
  assert.deepEqual(terrain.costs, {intact: null, crater: null});
  const last = await plan([door], 'intact');
  assert.deepEqual(last.gates.map(g => [g.id, g.open, g.leg]), [
    [door, true, '从「高塔」前往「河岸」'], [seal, false, '从「河岸」前往终点'],
  ]);
  const result = await plan([door, seal], 'intact');
  assert.equal(result.meters, 30);
  assert(result.gates.every(gate => gate.open));
});

test('the directory lists each remaining condition for the chosen direction of a direct walk', () => {
  const version = {snapshotId: 'd'.repeat(64), rulesVersion: 'test'};
  const entrance = 'flag:1034450570';
  const graph = graceNetwork({schema: 1, ...version, crater: {},
    pairs: {woods: {cave: 'in'}, cave: {woods: 'out'}},
    routes: {in: ['woods', 'cave', 146, 0], out: ['cave', 'woods', 146, 0]},
    restrictions: {terrain: {}, gates: {in: [entrance], out: [door, seal]}}},
    version, ['woods', 'cave'], null);
  const options = {budget: 100, preference: 'balanced',
    facts: {version: 'test', lit: new Set(), keys: 0, fulfilled: new Set()}};
  function hints(anchor, reverse) {
    const reach = graph.range(anchor, reverse, options);
    return directGateHints(graph, anchor, reverse, reach, options);
  }
  assert.match(hints('cave', true).get('woods')[0], /两把石剑钥匙/);
  assert.match(hints('woods', false).get('cave')[0], /两把石剑钥匙/);
  const names = gateStatus([door, seal], new Set()).map(gate => gate.label);
  assert.deepEqual(hints('cave', false).get('woods'), names);
  assert.deepEqual(hints('woods', true).get('cave'), names);
  options.facts.fulfilled.add(entrance);
  assert.equal(hints('cave', true).size, 0);
  options.facts.fulfilled.add(door);
  assert.deepEqual(hints('cave', false).get('woods'), names.slice(1));
  options.facts.fulfilled.add(seal);
  assert.equal(hints('woods', true).size, 0);
});
