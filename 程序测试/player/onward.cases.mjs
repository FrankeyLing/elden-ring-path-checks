import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {gateIds, graceNetwork} = await import(program('core/dist/journey/index.js'));
const {directGateHints, gateStatus, onward} = await import(program('player/platform/onward.js'));
const {terrainChoices} = await import(program('player/views/comparison.js'));

const [door, seal] = gateIds();

test('Leave a shared landing toward another grace / 取物后从下层岩台转向另一处赐福', async () => {
  const version = {snapshotId: 'f'.repeat(64), rulesVersion: 'test'};
  const position = {layer: 'M10', point: [8, 3]};
  const high = {id: 'tower', name: '城前', position}, low = {id: 'bank', name: '河岸', position};
  const graces = [high, low], loads = [];
  const source = {siteId: 'coin', name: '卢恩', position,
    access: {level: 'walk', routeId: 'loot', origin: high.id}};
  const catalog = {itemsAt: () => ['coin'], getBySite: () => ({site: source}), grace: id => graces.find(g => g.id === id)};
  const directory = {approaches: () => [source]};
  const guide = {steps: [[0, 0, 0, '起点'], [0, 1, 0, '上层'], [1, 0, 0, '岔口'], [1, 1, 0, '终点']],
    levels: ['石台'], labels: ['起点', '上层', '岔口', '终点']};
  async function plan({exit = true, anchor = 'ledge', floor = 'field', x = 2, permitted = true} = {}) {
    loads.length = 0;
    const routes = {crossing: [high.id, low.id, 10, 5]};
    const restrictions = {terrain: {}, gates: {}, oneWay: ['loot'], ...(exit ? {returnVia: {loot: ['crossing']}} : {})};
    const network = graceNetwork({schema: 1, ...version, routes, restrictions, crater: {},
      pairs: {tower: {bank: 'crossing'}}}, version, ['tower', 'bank'], null);
    const edition = {version, routeOrder: ids => [...ids], route: async id => {
      loads.push(id);
      return {id, origin: high.id, guide, receipt: {gaps: [{reason: 'native_transfer'}]},
        parts: [{points: [[0, 5, 0], [1, 5, 0]]}, {points: id === 'loot'
          ? [[2, 0, 0], [5, 0, 0]] : [[x, 0, 0], [2, 0, 8]]}]};
    }, connection: async id => {
      const pickup = id === 'loot';
      return {routeId: id, canDepart: pickup && permitted,
        parts: [{floor: 'field', reverse: pickup, anchors: [null, null]},
          {floor: pickup ? 'field' : floor, reverse: pickup, anchors: [pickup ? 'ledge' : anchor, null]}],
        links: [{kind: 'native_transfer', forward: true, reverse: false, rise: -5, meters: 0}]};
    }};
    return onward({network, edition, graces, catalog, directory}, {item: low}, {fromSite: source.siteId, opened: []});
  }
  const route = await plan();
  assert.equal(route.state, 'march');
  assert.deepEqual(loads, ['loot', 'crossing']);
  assert.equal(route.meters, 11);
  assert.equal(route.legs.at(-1).part.arrival.id, low.id);
  assert.deepEqual(route.legs.map(leg => leg.part.trace.parts[0].points),
    [[[5, 0, 0], [2, 0, 0]], [[2, 0, 0], [2, 0, 8]]]);
  for (const changed of [{anchor: 'other'}, {floor: 'roof'}, {x: 2.001}, {permitted: false}, {exit: false}])
    assert.equal((await plan(changed)).state, 'interrupted');
  assert.deepEqual(loads, ['loot']);
});

// Two short pickup walks meet separate graces. Their only connection is a written crossing.
// 两段取物路线各自通往一处赐福，两处赐福之间只有一段文字走法。
function trip({terrain = {}, gates = {}, thresholds, reverse = true, measured = false, fork = false, distance = 5} = {}) {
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
  const guide = {length: Math.round(distance), steps: [[0, 0, 0, '出发'], [0, 1, 0, '抵达']], levels: ['地表'], labels: []};
  const edition = {version, routeOrder: ids => [...ids],
    route: async id => ({id, parts: [{points: [[0, 0, 0], [distance, 0, 0]]}], receipt: {gaps: []}, guide, retrace: guide}),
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

test('Retain fractional approaches / 两端步行段在合并后才取整', async () => {
  const plan = trip({measured: true, distance: 5.49});
  assert.deepEqual((await plan()).costs, {intact: 31, crater: 51});
  const result = await plan([], 'intact');
  const lengths = result.legs.map(edge => edge.part?.trace.guide.length ?? edge.cost);
  assert.deepEqual(lengths, [5.49, 20, 5.49]);
  assert.equal(result.meters, Math.round(lengths.reduce((total, n) => total + n, 0)));
  const written = await trip({distance: 5.49})();
  assert.equal(written.state, 'guided');
  assert.equal(written.meters, undefined);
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

// A one-way fall can be bypassed only if both walks share the same supported point below the fall.
// 单向下落后，只有两条路线在下方共用同一处支撑点时才允许改道。
function sidePath({via = ['ramp'], gate = false, terrain = {}, floor = 'field', height = 0,
  depart = true, anchor = 'fork', layer = 'M00', hidden = false, extraFork = false} = {}) {
  const version = {snapshotId: 'c'.repeat(64), rulesVersion: 'test'};
  const position = {layer: 'M00', point: [1, 1]};
  const grace = {id: 'hall', name: '大厅', position};
  const pickup = (routeId, siteId = routeId + '-site') => ({siteId, name: siteId, position,
    access: {level: 'walk', routeId, origin: grace.id}});
  const start = pickup('drop'), helper = {...pickup('ramp'), position: {layer, point: [1, 1]}};
  const directory = {approaches: () => [start, pickup('unused'), helper, {...helper, siteId: 'duplicate'}]};
  const catalog = {itemsAt: () => ['ring'], getBySite: () => ({site: start}), grace: () => grace};
  const restrictions = {gates: gate ? {ramp: [door]} : {}, terrain, oneWay: ['drop'],
    ...(via && {returnVia: {drop: via}})};
  const graph = graceNetwork({schema: 1, ...version, pairs: {}, routes: {}, crater: {}, restrictions},
    version, [grace.id], null);
  const network = hidden ? {...graph, unavailable: (_, id) => id === 'ramp'} : graph;
  const loads = [];
  const guide = {steps: [[0, 0, 0, '起点'], [0, 1, 0, '路口'], [1, 0, 0, '下方'], [1, 1, 0, '终点']],
    levels: ['石阶'], labels: ['起点', '岔路', '下方', '终点']};
  const part = (...anchors) => ({floor: 'field', anchors, reverse: true});
  const edition = {version, routeOrder: ids => [...ids], route: async id => {
    loads.push(id);
    if (id === 'drop') return {id, origin: grace.id, guide,
      parts: [{points: [[0, 5, 0], [2, 5, 0]]}, {points: extraFork ? [[2, 0, 0], [3, 0, 0], [5, 0, 0]] : [[2, 0, 0], [5, 0, 0]]}],
      receipt: {gaps: [{reason: 'native_transfer'}]}};
    assert.equal(id, 'ramp');
    return {id, origin: grace.id, guide: {...guide, steps: guide.steps.slice(0, 2)},
      parts: [{points: extraFork ? [[0, 5, 0], [2, height, 0], [4, 0, 2], [3, 0, 0], [8, 0, 0]] :
        [[0, 5, 0], [2, height, 0], [8, 0, 0]]}], receipt: {gaps: []}};
  }, connection: async routeId => routeId === 'drop'
    ? {routeId, canDepart: true, parts: [part('start', 'edge'), extraFork ? part('fork', 'branch', 'ring') : part('fork', 'ring')],
      links: [{kind: 'native_transfer', forward: true, reverse: false, rise: -5, meters: 0}]}
    : {routeId, canDepart: depart, parts: [{
      ...extraFork ? part('start', anchor, 'bend', 'branch', 'ore') : part('start', anchor, 'ore'), floor,
    }], links: []}};
  return {loads, plan: (opened = [], world) => onward({network, catalog, directory, edition, graces: [grace]},
    {item: grace}, {fromSite: start.siteId, opened, world})};
}

test('a single selected pickup can leave by a verified fork, loading only its indexed helper', async () => {
  const {plan, loads} = sidePath();
  const result = await plan();
  assert.equal(result.state, 'march');
  assert.deepEqual(loads, ['drop', 'ramp']);
  assert.deepEqual(result.legs.map(leg => leg.part.trace.id), loads);
  assert.deepEqual(result.legs.map(leg => leg.part.trace.parts[0].points),
    [[[5, 0, 0], [2, 0, 0]], [[2, 0, 0], [0, 5, 0]]]);
  assert.equal(result.meters, 8);
  assert.equal(result.legs[0].part.section.junction, true);
});

test('忽略未选的岔口，保留实际转向点、全部步点和门禁', async () => {
  const {plan, loads} = sidePath({extraFork: true, gate: true});
  assert.equal((await plan()).state, 'locked');
  const result = await plan([door]);
  assert.equal(result.state, 'march');
  assert.deepEqual(loads, ['drop', 'ramp', 'drop', 'ramp']);
  assert.deepEqual(result.legs.map(leg => leg.part.trace.id), ['drop', 'ramp']);
  assert.deepEqual(result.legs.map(leg => leg.part.trace.parts[0].points),
    [[[5, 0, 0], [3, 0, 0], [2, 0, 0]], [[2, 0, 0], [0, 5, 0]]]);
  assert.equal(result.meters, 8);
  assert.deepEqual(result.legs.map(leg => leg.part.section.junction), [true, false]);
});

test('a detour index grants no passage across a gate, terrain change or mismatched anchor', async () => {
  const gated = sidePath({gate: true});
  assert.equal((await gated.plan()).state, 'locked');
  assert.equal((await gated.plan([door])).state, 'march');
  const future = sidePath({terrain: {ramp: 'crater'}});
  assert.equal((await future.plan([], 'intact')).state, 'interrupted');
  assert.equal((await future.plan([], 'crater')).state, 'march');
  for (const options of [{via: null}, {floor: 'cave'}, {height: .001}, {depart: false}, {anchor: null},
    {anchor: 'edge'}, {layer: 'M10'}, {hidden: true}]) {
    const {plan, loads} = sidePath(options);
    assert.equal((await plan()).noReturn, true, JSON.stringify(options));
    if (options.layer || options.hidden || options.via === null) assert.deepEqual(loads, ['drop']);
  }
  for (const via of [[], ['drop'], ['ramp', 'ramp'], ['']]) assert.throws(() => sidePath({via}));
  const version = {snapshotId: 'c'.repeat(64), rulesVersion: 'test'};
  for (const returnVia of [null, true, [], {other: ['ramp']}]) {
    const restrictions = {gates: {}, terrain: {}, oneWay: ['drop'], returnVia};
    const book = {schema: 1, ...version, pairs: {}, routes: {}, crater: {}, restrictions};
    assert.throws(() => graceNetwork(book, version, ['hall'], null), /pickup detour/);
  }
});

test('同一赐福的两处取物点共用绕行索引，并且逐段复核门禁和方向', async () => {
  const version = {snapshotId: 'd'.repeat(64), rulesVersion: 'test'};
  const position = {layer: 'M00', point: [1, 1]};
  const grace = {id: 'hall', name: '大厅', position};
  const pickup = routeId => ({siteId: routeId + '-site', name: routeId, position,
    access: {level: 'walk', routeId, origin: grace.id}});
  const start = pickup('drop'), end = pickup('fruit');
  const directory = {approaches: () => [start, end, pickup('unused'), pickup('ramp')]};
  const catalog = {itemsAt: () => ['ring'], getBySite: () => ({site: start}), grace: () => grace};
  const group = {keys: ['drop', 'fruit', 'ramp', 'unused'], paths: [[], [2], [], []]};
  const graph = (sharedPaths = {hall: group}) => graceNetwork({schema: 1, ...version, pairs: {}, routes: {},
    crater: {}, restrictions: {terrain: {}, gates: {ramp: [door]}, oneWay: ['drop', 'unused'], sharedPaths}},
  version, [grace.id], null);
  const network = graph();
  assert.deepEqual([...network.sharedPaths('hall', 'fruit', 'drop')], ['ramp']);
  assert.equal(network.sharedPaths('hall', 'drop', 'other'), undefined);
  const loads = [];
  const guide = {steps: [[0, 0, 0, '起点'], [0, 1, 0, '终点']], levels: ['地面'], labels: ['起点', '终点']};
  const part = (...anchors) => ({floor: 'field', anchors, reverse: true});
  const edition = {version, routeOrder: ids => [...ids], route: async id => {
    loads.push(id);
    assert.notEqual(id, 'unused');
    if (id === 'drop') return {id, origin: grace.id, guide,
      parts: [{points: [[0, 5, 0], [2, 5, 0]]}, {points: [[2, 0, 0], [5, 0, 0]]}],
      receipt: {gaps: [{reason: 'native_transfer'}]}};
    const points = id === 'ramp' ? [[0, 5, 0], [2, 0, 0], [8, 0, 0]] : [[0, 5, 0], [0, 5, 5]];
    return {id, origin: grace.id, guide, parts: [{points}], receipt: {gaps: []}};
  }, connection: async routeId => routeId === 'drop'
    ? {routeId, canDepart: true, parts: [part('hall', 'edge'), part('fork', 'ring')],
      links: [{kind: 'native_transfer', forward: true, reverse: false, rise: -5, meters: 0}]}
    : {routeId, canDepart: true, parts: [routeId === 'ramp' ? part('hall', 'fork', 'ore') : part('hall', 'fruit')], links: []}};
  const plan = (opened, graph = network) => onward({edition, network: graph, catalog, graces: [grace], directory}, {site: end, item: {id: 'fruit'}},
    {fromSite: start.siteId, opened});
  assert.equal((await plan([])).state, 'locked');
  const result = await plan([door]);
  assert.equal(result.state, 'march');
  assert.equal(result.meters, 13);
  assert.deepEqual(result.legs.map(l => l.part.trace.id), ['drop', 'ramp', 'fruit']);
  assert.deepEqual(loads, ['drop', 'fruit', 'ramp', 'drop', 'fruit', 'ramp']);
  // A registered shortcut may join two otherwise reversible approaches.
  // 连接两条双向路线的近道也要按登记的索引查找。
  const shortcut = await plan([door], {...network, mayDivert: () => false});
  assert.equal(shortcut.meters, 13);
  assert.deepEqual(loads.slice(-3), ['drop', 'fruit', 'ramp']);
  for (const refs of [[4], [2, 2], [-1], [1], [.5], [2, 0]]) {
    assert.throws(() => graph({hall: {...group, paths: [[], refs, [], []]}}), /shared path/);
  }
  for (const bad of [null, [], {hall: null}, {missing: group}, {hall: {...group, keys: ['a', 'a', 'b', 'c']}}]) {
    assert.throws(() => graph(bad), /shared/);
  }
});

test('Use the selected encounter after a turn or on a shared landing / 岔路与同站位均按终点提示伏击', async () => {
  const version = {snapshotId: 'b'.repeat(64), rulesVersion: 'test'};
  const position = {layer: 'M00', point: [4, 3]};
  const grace = {id: 'hall', name: '洞口', position};
  const point = siteId => ({siteId, name: siteId, position,
    access: {level: 'walk', routeId: siteId, origin: grace.id}});
  const start = point('ore'), end = point('bat'), neighbour = point('other');
  const items = new Map([start, end, neighbour].map(s => [s.siteId, s]));
  const catalog = {itemsAt: id => [id], getBySite: (_, id) => ({site: items.get(id)}), grace: () => grace};
  const network = graceNetwork({schema: 1, ...version, pairs: {}, routes: {}, crater: {},
    restrictions: {terrain: {}, gates: {}, oneWay: []}}, version, [grace.id], null);
  const directory = {approaches: () => [...items.values()]};
  const encounter = ['抬头找蝙蝠', '请先朝南看。', '等它落下。', '请回到岩台。'];
  const guide = {steps: [[0, 0, 0, '起点'], [0, 2, 0, ...encounter]], levels: ['洞顶'], labels: ['起点', '蝙蝠伏击区']};
  const original = structuredClone(guide);
  const edition = {version, routeOrder: ids => [...ids], route: async id => ({
    id, origin: grace.id, parts: [{points: [[0, 0, 0], [2, 0, 0], [2, 0, id === 'ore' ? -3 : 5]]}],
    receipt: {gaps: []}, guide: id === 'bat' ? guide : {...guide, labels: ['起点', '取物'],
      steps: [[0, 0, 0, '起点'], [0, 2, 0, '取物', '低头。', '检查地面。', '返回。']]},
  }), connection: async routeId => ({routeId, canDepart: true,
    parts: [{floor: 'cave', anchors: ['hall', 'fork', routeId === 'ore' ? 'ore' : 'perch'], reverse: true}], links: []})};
  const plan = (from, site) => onward({edition, network, catalog, graces: [grace], directory},
    {site, item: {id: site.siteId}}, {fromSite: from.siteId, opened: []});
  const trip = await plan(start, end);
  assert.equal(trip.state, 'march');
  assert.equal(trip.meters, 8);
  assert.deepEqual(trip.legs.at(-1).part.trace.guide.steps.at(-1), [0, 1, 1, ...encounter]);
  assert.equal(trip.legs.at(-1).part.trace.guide.labels.at(-1), '蝙蝠伏击区');
  assert.equal(trip.legs.at(-1).part.arrival, end);
  assert.doesNotMatch(JSON.stringify(trip.legs[0]), /蝙蝠/);
  assert.doesNotMatch(JSON.stringify((await plan(end, start)).legs), /蝙蝠/);
  const same = await plan(neighbour, end);
  assert.equal(same.state, 'interrupted');
  assert.equal(same.reason, '两处地点共用同一个落脚点。请先朝南看。等它落下。');
  assert.equal((await plan(end, neighbour)).reason, '两处地点共用同一个落脚点。低头。检查地面。');
  assert.deepEqual(guide, original);
});

test('Keep both portal scenes and prefer the one at the start / 同址优先显示起点所在场景', async () => {
  const {listPlaces} = await import(program('player/platform/places.js'));
  const position = {layer: 'M10', point: [4, 7]};
  const make = (siteId, landing, origin = 'west') => ({
    site: {siteId, position, sameSpot: 'spot', access: {level: 'local', routeId: siteId, origin, landing}},
    source: {title: '鹿'}, target: {siteId}, recordId: siteId,
  });
  const a = make('one', 'lake'), b = make('two', 'shore');
  const start = make('start', 'shore');
  const catalog = {
    itemsAt: () => ['pelt'], getBySite: () => start, grace: id => ({id}),
    choicePage: () => ({total: 1, rows: [{...a, alternatives: [b]}]}),
  };
  const graph = {requirements: () => ({})}, item = {id: 'meat'};
  const choices = fromSite => listPlaces(catalog, item, 0, {fromSite}, {}, graph, {form: 'raw'}).choices;
  assert.deepEqual(choices()[0].target, a.target);
  const result = choices('start');
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].target, b.target);
  assert.deepEqual(result[0].alternatives.map(x => x.target), [a.target]);
  const denied = await onward({network: graph, catalog}, {...a, item}, {fromSite: 'start'});
  assert.equal(denied.state, 'interrupted');
  assert.match(denied.reason, /相同的场景/);
  start.site.access.origin = 'forest';
  assert.deepEqual(choices('start')[0].target, a.target);
});

test('Use packed branches within one origin / 同赐福查路复用两端分包内的支路', async () => {
  const version = {snapshotId: 'a'.repeat(64), rulesVersion: 'test'};
  const position = {layer: 'M00', point: [1, 1]};
  const grace = {id: 'hall', name: '大厅', position};
  const pick = siteId => ({siteId, name: siteId, position,
    access: {level: 'walk', routeId: siteId, origin: grace.id}});
  const sites = ['coin', 'fruit', 'quick'].map(pick);
  const directory = {approaches: () => sites};
  const catalog = {itemsAt: id => [id], getBySite: (_, id) => ({site: sites.find(s => s.siteId === id)}),
    grace: () => grace};
  const route = (id, points, anchors, reverse = true) => ({
    trace: {id, origin: grace.id, retrace: {steps: [[0, 0, 0, id], [0, points.length - 1, 0, '大厅']],
      labels: [id, '大厅']}, receipt: {gaps: []}, parts: [{points}], guide: {levels: ['底层'],
      labels: ['出发', id], steps: [[0, 0, 0, '出发'], [0, points.length - 1, 0, id, '查看地面。', '取走物品。', '返回。']]}},
    proof: {routeId: id, canDepart: true, parts: [{floor: 'hall', anchors, reverse}], links: []},
  });
  const home = [0, 0, 0], turn = [3, 0, 0];
  const coin = route('coin', [home, [0, 0, 1]], ['hall', 'coin']);
  const fruit = route('fruit', [home, [0, 0, 4], turn, [4, 0, 0]], ['hall', 'corner', 'turn', 'fruit']);
  const original = structuredClone(fruit);
  async function plan({opened = [door], reverse = false, branch = 'turn', world, oneWay = false,
    sharedPaths, legacy = false, twin} = {}) {
    const network = graceNetwork({schema: 1, ...version, pairs: {}, routes: {}, crater: {},
      restrictions: {gates: {quick: [door]}, terrain: {quick: 'intact'}, oneWay: oneWay ? ['quick'] : [],
        ...(sharedPaths && {sharedPaths})}}, version, [grace.id], null);
    const shortcut = route('quick', [home, turn, [3, 0, 2]], ['hall', branch, 'other'], !oneWay);
    const loads = [];
    const edition = {version, routeOrder: ids => [...ids], route: async (id, origin, signal, nearby) => {
      loads.push(id);
      if (nearby && id === 'fruit' && !legacy) {
        nearby.push(shortcut);
        if (twin) {
          // The two bends have the same length and the same endpoints.
          // 两条折线的起点、终点和里程都相同。
          const bend = twin === 'bend' ? [0, 0, -4] : [0, 0, 4];
          const alias = route('a-peer', [home, bend, turn, [4, 0, 2]],
            ['hall', twin === 'anchor' ? 'balcony' : 'corner', 'turn', 'side']);
          if (twin === 'extra') alias.trace.guide.steps.splice(1, 0, [0, 1, 0, '多余步点']);
          if (twin === 'wall') alias.trace.guide.steps.splice(1, 0, [0, 1, 0, '敲击墙面', '', '', '', '隐藏墙']);
          if (twin === 'frame') alias.trace.parts[0].frame = {layer: 'M00', point: [0, 0]};
          nearby.push(alias);
        }
      }
      return {coin, fruit}[id].trace;
    }, connection: async id => ({coin, fruit})[id].proof};
    const [from, site] = reverse ? [sites[1], sites[0]] : sites;
    const target = {siteId: site.siteId, claimId: 'one'};
    const assets = {M00: ['map.webp', 50, 50, 0, 0]};
    const result = await onward({edition, network, catalog, graces: [grace], directory, assets},
      {site, item: {id: site.siteId}, target}, {fromSite: from.siteId, opened, world});
    assert.deepEqual(loads.sort(), ['coin', 'fruit']);
    assert.equal(result.state, 'march');
    assert.equal(result.fromSite, from.siteId);
    assert.equal(result.destination, site.siteId);
    assert.deepEqual(result.continuation, target);
    assert.equal(result.legs.at(-1).part.trace.guide.labels.at(-1), site.siteId);
    return result;
  }
  for (const reverse of [true, false]) {
    const trip = await plan({world: 'intact', reverse});
    assert.equal(trip.meters, 5);
    assert.deepEqual(trip.gates.map(g => g.id), [door]);
    assert.equal(trip.legs[1].part.trace.id, 'quick');
  }
  const sharedPaths = {hall: {keys: ['coin', 'fruit'], paths: [[], []]}};
  for (const option of [{opened: []}, {branch: 'other-turn'}, {world: 'crater'}, {legacy: true},
    {sharedPaths}, {oneWay: true, reverse: true}]) {
    const trip = await plan({world: 'intact', ...option});
    assert.equal(trip.meters, 11);
    assert.deepEqual(trip.gates, []);
  }
  for (const reverse of [true, false]) {
    const options = {world: 'intact', reverse, opened: []};
    const direct = await plan({...options, twin: 'same'});
    assert.equal(direct.meters, 11);
    assert.deepEqual(direct.gates, []);
    assert.deepEqual(direct.legs.map(l => l.part.trace.id), reverse ? ['fruit', 'coin'] : ['coin', 'fruit']);
    for (const twin of ['bend', 'anchor', 'wall', 'frame', 'extra']) {
      const keep = await plan({...options, twin});
      assert.equal(keep.meters, direct.meters);
      assert.equal(keep.legs[1].part.trace.id, 'a-peer');
    }
    const shorter = await plan({world: 'intact', reverse, twin: 'same'});
    assert.equal(shorter.meters, 5);
    assert.equal(shorter.legs[1].part.trace.id, 'quick');
    assert.deepEqual(shorter.gates.map(g => g.id), [door]);
  }
  assert.deepEqual(fruit, original);
});
