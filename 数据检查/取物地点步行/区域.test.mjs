import assert from 'node:assert/strict';
import test from 'node:test';
import {corridors, groupBarriers, pickupReturns, regions} from './区域.mjs';

const site = origin => ({access: {origin}});
const network = (points, roads) => ({endpoints: () => points, roads: () => roads});

test('directions must stay on the plane and must not borrow a gate, a name or a reverse trip', () => {
  const book = {nodes: {mouth: 'Entrance', lift: 'Lift'}, directions: [
    ['a', 'mouth', 'Enter', []], ['mouth', 'lift', 'Descend', []], ['lift', 'mouth', 'Ascend', []],
    ['lift', 'b', 'Exit', []], ['b', 'c', 'Pass the gate', ['seal']], ['a', 'other', 'Outside', []],
    ['other', 'c', 'Return', []],
  ], edges: [['b', 'a']]};
  assert.deepEqual(corridors(book, new Set(['a', 'b', 'c'])), [{from: 'a', to: 'b', via: ['mouth', 'lift']}]);
});

test('only isolated sites with an origin on the same plane move in the local scenario', () => {
  const sites = new Map([['m', site('a')], ['n', site('other')], ['p', site('b')]]);
  const graph = network(['a', 'b', 'p'], [{from: 'a', to: 'p'}, {from: 'p', to: 'a'},
    {from: 'b', to: 'a', conditions: ['gate']}]);
  const model = regions(graph, new Set(['a', 'b']), sites);
  assert.equal(model.observed.reachable, 2);
  assert.equal(model.observed.outside, 1);
  assert.equal(model.observed.possible, 20);
  assert.equal(model.local, 6);
  assert.equal(model.backbone, 6);
  assert.equal(model.simulate([{from: 'b', to: 'a'}]).total, 4);
  assert.equal(regions(graph, new Set(['a', 'b']), sites, new Set(['gate'])).local, 9);
});

test('grace regions share an entrance through a fork but an isolated pickup is no exit', () => {
  const hubs = new Set(['a', 'b', 'c', 'd']);
  const sites = new Map([['x', site('d')], ['y', site('d')]]);
  const graph = network([...hubs, 'x', 'y'], [
    {from: 'a', to: 'b'}, {from: 'b', to: 'a'}, {from: 'b', to: 'fork'}, {from: 'fork', to: 'c'},
    {from: 'y', to: 'd'}, {from: 'd', to: 'x'}, {from: 'c', to: 'd', conditions: ['lift']},
    {from: 'd', to: 'a', conditions: ['door']},
  ]);
  const base = regions(graph, hubs, sites).observed;
  assert.deepEqual(base.boundaries, {entries: 2, exits: 2, isolated: 1});
  const chain = regions(graph, hubs, sites, new Set(['lift'])).observed;
  const byGrace = new Map(chain.components.map(row => [row.graces.toSorted()[0], [row.incoming, row.outgoing]]));
  assert.deepEqual(byGrace, new Map([['a', [0, 2]], ['c', [1, 1]], ['d', [2, 0]]]));
  assert.deepEqual(chain.boundaries, {entries: 1, exits: 1, isolated: 0});
  const circle = regions(graph, hubs, sites, new Set(['door', 'lift'])).observed;
  assert.equal(circle.components.length, 1);
  assert.deepEqual(circle.boundaries, {entries: 0, exits: 0, isolated: 0});
});

// Rebuild every small graph independently, including ties, directed cycles and unused forks.
// 在小图中逐点搜索，独立核对同分候选、有向环和不计入地点的岔口。
test('each selected direction has the largest remaining gain and all totals match direct searches', () => {
  const points = ['a', 'b', 'c', 'm', 'n'], nodes = [...points, 'fork'];
  const hubs = new Set(points.slice(0, 3));
  const sites = new Map([['m', site('a')], ['n', site('b')]]);
  const all = [...hubs].flatMap(from => [...hubs].filter(to => from !== to).map(to => ({from, to})));
  function count(edges) {
    let total = 0;
    for (const start of points) {
      const reached = new Set([start]);
      for (const id of reached) for (const {from, to} of edges) if (from === id) reached.add(to);
      total += points.filter(id => id !== start && reached.has(id)).length;
    }
    return total;
  }
  const links = ['a-m', 'm-a', 'm-fork', 'fork-b', 'b-n', 'n-c', 'c-a', 'fork-n', 'b-a'];
  for (let mask = 0; mask < 2 ** links.length; mask++) {
    const edges = links.filter((_, i) => mask & (1 << i)).map(link => {
      const [from, to] = link.split('-');
      return {from, to};
    });
    const model = regions(network(points, edges), hubs, sites);
    assert.equal(model.observed.reachable, count(edges));
    assert.equal(model.backbone, count([...edges, ...all]));
    const options = all.slice(0, 4);
    const result = model.simulate(options);
    assert.deepEqual(result, model.simulate(options));
    assert.equal(result.total, count([...edges, ...options]));
    for (const choice of result.plan) {
      const best = Math.max(...options.map(link => count([...edges, link])));
      assert.equal(choice.total, best);
      assert.equal(choice.delta, best - count(edges));
      edges.push(choice);
      assert.equal(count(edges), best);
    }
  }
});

test('totals stay exact beyond the unsigned 32-bit range', () => {
  const sites = new Map(), edges = [];
  for (let i = 0; i < 65536; i++) {
    const key = String(i);
    sites.set(key, site('a'));
    edges.push({from: key, to: 'a'}, {from: 'a', to: key});
  }
  const model = regions(network(['a', ...sites.keys()], edges), new Set(['a']), sites);
  assert.equal(model.observed.reachable, 65537 * 65536);
});

// Compare against a separate search from every point, including routes through unnamed forks.
// 从各地点逐一搜索，独立核对每类缺口，并检查经过无名岔口的行程。
test('missing trips partition by access to any grace in the right direction', () => {
  const points = ['a', 'b', 'x', 'y', 'z'];
  const hubs = new Set(['a', 'b']);
  const sites = new Map([['x', site('a')], ['y', site('b')], ['z', site('a')]]);
  const links = ['a-x', 'x-a', 'y-b', 'b-y', 'x-fork', 'fork-z', 'z-y', 'z-x', 'b-a'];
  for (let mask = 0; mask < 2 ** links.length; mask++) {
    const roads = links.filter((_, i) => mask & (1 << i)).map(edge => {
      const [from, to] = edge.split('-');
      return {from, to};
    });
    const reachable = new Map();
    for (const point of points) {
      const seen = new Set([point]);
      for (const id of seen) for (const {from, to} of roads) if (from === id) seen.add(to);
      reachable.set(point, seen);
    }
    const expected = {betweenGraces: 0, departure: 0, arrival: 0, both: 0};
    for (const from of points) for (const to of points) {
      if (reachable.get(from).has(to)) continue;
      const leave = [...hubs].some(id => reachable.get(from).has(id));
      const enter = [...hubs].some(id => reachable.get(id).has(to));
      if (!leave && !enter) expected.both++;
      else if (!leave) expected.departure++;
      else if (!enter) expected.arrival++;
      else expected.betweenGraces++;
    }
    const result = regions(network(points, roads), hubs, sites);
    assert.deepEqual(result.missing, expected);
    const access = result.observed.pickupAccess;
    const stranded = [...sites.keys()].filter(p =>
      [...hubs].some(g => reachable.get(g).has(p)) && ![...hubs].some(g => reachable.get(p).has(g)));
    assert.equal(access.arrivalOnly, stranded.length);
    const pending = new Set(stranded);
    for (const {reference, upstream, additional} of access.exits) {
      assert(stranded.includes(reference));
      const group = stranded.filter(p => reachable.get(p).has(reference));
      for (const p of points) if (reachable.get(reference).has(p)) assert(reachable.get(p).has(reference));
      assert.equal(group.length, upstream);
      assert.equal(group.filter(p => pending.delete(p)).length, additional);
    }
    assert.equal(pending.size, 0);
  }
});

test('a terrain choice separates absent pickups from one-way landings and locked doors', () => {
  const roads = [
    {from: 'free', to: 'a'}, {from: 'gate', to: 'a', conditions: ['open']},
    {from: 'elsewhere', to: 'b'}, {from: 'b', to: 'elsewhere'},
    {from: 'a', to: 'lower'}, {from: 'lower', to: 'pit'}, {from: 'pit', to: 'lower'},
  ];
  const graces = new Set(['a', 'b']);
  const places = new Map(['free', 'gate', 'elsewhere', 'lower', 'pit', 'old', 'new'].map(id =>
    [id, {access: {level: 'walk', origin: 'a', routeId: id === 'pit' ? 'lower' : id}}]));
  for (const level of ['recorded', 'here']) places.set(level, {access: {origin: 'a', level}});
  const stages = {old: 'intact', new: 'crater'};
  for (const world of [undefined, 'intact', 'crater']) {
    const visible = Object.keys(stages).filter(id => stages[id] === world);
    const graph = network(['a', 'b', 'free', 'gate', 'elsewhere', 'lower', 'pit', ...visible], roads);
    const actual = regions(graph, graces, places);
    const opened = regions(graph, graces, places, new Set(['open']));
    const {counts, routes} = pickupReturns(graph, places, stages, world, actual, opened);
    assert.deepEqual(counts, {
      recorded: 1, here: 1, unavailable: 2 - visible.length, returned: 1, conditional: 1,
      anotherGrace: 1, noExit: 2 + visible.length,
    });
    assert.deepEqual(routes[0], {origin: 'a', routeId: 'lower', reason: 'noExit', sites: ['lower', 'pit']});
    assert.throws(() => pickupReturns(graph, places, {}, world, actual, opened), /old|new/);
  }
});

test('return groups keep both landings, terrain, direction and the original grace', async () => {
  const routes = ['a', 'b', 'c', 'd', 'e'].map(routeId => ({
    routeId, origin: routeId === 'e' ? 'other' : 'start', reason: 'noExit', sites: [routeId],
  }));
  const edition = {
    routeOrder: ids => ids,
    connection: id => ({
      canDepart: true,
      parts: [
        {floor: 'low', anchors: ['foot'], reverse: true},
        {floor: 'high', anchors: [id === 'd' ? 'edge' : 'top', 'end'], reverse: false},
      ],
      links: [{kind: 'ladder', rise: 5, reverse: false}],
    }),
  };
  const groups = await groupBarriers(edition, {counts: {noExit: 5}, routes}, {c: 'crater'});
  assert.equal(groups.length, 4);
  assert.deepEqual(groups[0].routes, ['a', 'b']);
  assert.deepEqual(groups[0].steps, [
    {kind: 'floor', floor: 'high', from: 'end', to: 'top'},
    {kind: 'ladder', floor: 'high', from: 'top', to: 'foot', targetFloor: 'low', rise: -5},
  ]);
});
