import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPlanner} from '@elden-ring-path/program/journey';
import {closure, coverage, lostConnections, walkingRates} from './闭包.mjs';
import {checkpoint, compareDoor} from './检查站铁门.mjs';

function network(points, roads) {
  return {endpoints: () => points.values(), roads: () => roads.values()};
}

test('more routes can hide a lost direction beyond an internal turn', () => {
  const points = ['a', 'b', 'c'];
  const roads = [{id: 'first', from: 'a', to: 'turn'}, {id: 'drop', from: 'turn', to: 'b'},
    {id: 'back', from: 'b', to: 'a'}];
  const old = network(points, roads);
  old.walk = (from, to) => {
    assert.deepEqual([from, to], ['a', 'b']);
    return {state: 'available', roads: roads.slice(0, 2)};
  };
  const updated = [roads[0], {...roads[1], conditions: ['seal']}, roads[2],
    {from: 'b', to: 'c'}, {from: 'c', to: 'b'}];
  const changed = lostConnections(old, network(points, updated), closure(points, updated));
  assert.deepEqual(changed, {removed: [], pairs: 1, losses: [{origins: ['a'], ends: ['b'], count: 1,
    cut: {road: 'drop', from: 'turn', to: 'b'}}]});
  updated.push({from: 'a', to: 'c'});
  assert.equal(lostConnections(old, network(points, updated), closure(points, updated)).pairs, 0);
});

test('removing both endpoints reports each direction once, without self pairs', () => {
  const old = network(['a', 'b'], [{from: 'a', to: 'b'}, {from: 'b', to: 'a'}]);
  const result = lostConnections(old, network([], []), closure([], []));
  assert.deepEqual(result.removed, ['a', 'b']);
  assert.equal(result.pairs, 2);
  assert.equal(result.losses.length, 1);
});

test('one key cannot open two seals on the same trip, a repeated seal costs only once', () => {
  const edges = ['gate', 'hall', 'lift'].map((from, i) => ({
    id: from, from, to: ['hall', 'lift', 'reward'][i], cost: 1, risk: 0,
    unlock: {id: i < 2 ? 'outer' : 'inner', keys: 1},
  }));
  assert.throws(() => closure(['gate', 'reward'], edges), /stateful/);
  const planner = createPlanner(edges, null);
  const walk = (keys, flags = []) => planner.walkTo({from: 'gate', to: 'reward', preference: 'balanced',
    facts: {version: 'guide', keys, lit: new Set(), fulfilled: new Set(flags)}, budget: 100});
  assert.equal(walk(1).state, 'blocked');
  assert.deepEqual(walk(2).opened, ['inner', 'outer']);
  assert.equal(walk(2).remainingKeys, 0);
  assert.deepEqual(walk(1, ['outer']).opened, ['inner']);
  assert.equal(walk(0, ['inner', 'outer']).state, 'available');
});

test('all three-node digraphs match explicit paths through a hidden junction', () => {
  const ids = ['grace', 'turn', 'site'];
  const edges = ids.flatMap(from => ids.filter(to => to !== from).map(to => ({from, to})));
  for (let mask = 0; mask < 2 ** edges.length; mask++) {
    const roads = edges.filter((_, i) => mask & (1 << i));
    const {totals} = coverage(network(['grace', 'site'], roads), new Set(['grace']), new Set(['site']));
    const linked = (a, b) => roads.some(r => r.from === a && r.to === b);
    for (const {from, to, total, reachable} of totals) {
      const path = linked(from, to) || (linked(from, 'turn') && linked('turn', to));
      assert.equal(total, Number(from !== to));
      assert.equal(reachable, Number(from !== to && path), String(mask));
    }
  }
});

test('closed gates, one-way drops and places outside the graph remain in the denominator', () => {
  const roads = [
    {from: 'grace', to: 'ledge'}, {from: 'ledge', to: 'grace'},
    {from: 'ledge', to: 'floor'}, {from: 'floor', to: 'ledge', conditions: ['gate']},
  ];
  const net = network(['grace', 'ledge', 'floor', 'island'], roads);
  const sites = new Set(['ledge', 'floor', 'island', 'recorded']);
  const {totals} = coverage(net, new Set(['grace']), sites);
  assert.deepEqual(totals.map(r => [r.reachable, r.total]), [[0, 0], [2, 4], [1, 4], [1, 12]]);
  assert.equal(totals[0].percent, null);
});

test('count a through route only once and keep pickup islands apart from graces', () => {
  const sites = new Set(['b', 'c', 'd', 'e', 'f', 'g', 'h', 'unmapped']);
  const roads = ['ab', 'ba', 'cd', 'dc', 'ef', 'fg', 'gh', 'hg'].map(([from, to]) => ({from, to}));
  const {summary} = coverage(network([...'abcdefgh'], roads), new Set(['a']), sites);
  assert.deepEqual(summary, {
    locations: 9, isolated: 1, arrivalOnly: 0, departureOnly: 1, throughOnly: 1,
    withGrace: 2, localOnly: 4, largest: 2, possible: 72, reachable: 11, reciprocal: 6,
  });
  const other = coverage(network(['x', 'y'], [{from: 'x', to: 'y'}]), new Set(['x', 'y']), new Set());
  assert.equal(other.summary.arrivalOnly, 1);
  assert.deepEqual(walkingRates([summary, other.summary]), {
    locations: 11, isolated: 1, withGrace: 2, reachablePercent: 16.216216, reciprocalPercent: 8.108108,
  });
  const single = coverage(network([], []), new Set(), new Set(['island']));
  assert.equal(walkingRates([single.summary]).reciprocalPercent, null);
});

test('fixed gate confirmations apply to both graphs and to the cut replay', () => {
  const points = ['outer', 'inner', 'reward'];
  const roads = [{id: 'gate', from: 'outer', to: 'inner', conditions: ['boss', 'door']},
    {id: 'drop', from: 'inner', to: 'reward'}];
  const before = network(points, roads);
  const after = network(points, [roads[0]]);
  const opened = new Set(['door', 'boss']);
  before.walk = (from, to, flags) => {
    const viaGate = from === 'outer';
    if (viaGate) assert.deepEqual(flags, opened);
    return {state: 'available', roads: viaGate ? roads : [roads[1]]};
  };
  for (const [flags, count] of [[new Set(['boss']), 1], [opened, 2]]) {
    const {graph, totals} = coverage(after, new Set(['outer']), new Set(points.slice(1)), flags);
    assert.equal(totals[1].reachable, count - 1);
    const loss = lostConnections(before, after, graph, flags);
    assert.equal(loss.pairs, count);
    assert(loss.losses.every(group => group.cut.road === 'drop'));
  }
});

test('a corrected checkpoint cannot mask an unrelated gate or a route absent after reopening', () => {
  const points = ['a', 'b', 'c', 'd'];
  const gate = {id: 'gate', from: 'a', to: 'b'};
  const path = {id: 'path', from: 'c', to: 'd'};
  const sealed = {...gate, conditions: [checkpoint]};
  const reference = roads => ({
    ...network(points, roads),
    walk: (from, to) => ({state: 'available', roads: roads.filter(r => r.from === from && r.to === to)}),
  });
  const check = roads => {
    const result = compareDoor(reference([gate, path]), reference([sealed, path]),
      network(points, roads), closure(points, roads), new Set());
    return [result.original.pairs, result.sameRule.pairs, result.reopened.pairs];
  };
  assert.deepEqual(check([sealed, path]), [1, 0, 0]);
  assert.deepEqual(check([sealed, {...path, conditions: [checkpoint]}]), [2, 1, 0]);
  assert.deepEqual(check([path]), [1, 0, 1]);
});

test('a shared stance leaves both location identities in the result', () => {
  const sites = new Set(['a', 'b']);
  const roads = [...sites].flatMap(id => [{from: id, to: 'turn'}, {from: 'turn', to: id}]);
  const {totals} = coverage(network(sites, roads), new Set(), sites);
  assert.deepEqual(totals.map(r => [r.reachable, r.total]), [[0, 0], [0, 0], [0, 0], [2, 2]]);
});

test('the two traversals identify each side of a one-way link and ignore unlisted sites', () => {
  const roads = [
    {from: 'a', to: 'fork'}, {from: 'fork', to: 'b'}, {from: 'b', to: 'a'},
    {from: 'drop', to: 'b'}, {from: 'a', to: 'floor'},
    {from: 'floor', to: 'a', conditions: ['lift']},
  ];
  const points = ['floor', 'b', 'a', 'drop', 'island'];
  const sites = new Set(['b', 'floor', 'drop', 'island', 'note']);
  const inspect = open => coverage(network(points, roads), new Set(['a']), sites, new Set(open)).surveys;
  const closed = inspect([]);
  assert.deepEqual(closed, [
    {references: ['a', 'b'], both: 2, outwardOnly: 1, inwardOnly: 1, disconnected: 1},
    {references: ['drop'], both: 1, outwardOnly: 3, inwardOnly: 0, disconnected: 1},
    {references: ['floor'], both: 1, outwardOnly: 0, inwardOnly: 3, disconnected: 1},
    {references: ['island'], both: 1, outwardOnly: 0, inwardOnly: 0, disconnected: 4},
  ]);
  points.reverse();
  roads.reverse();
  assert.deepEqual(inspect([]), closed);
  assert.deepEqual(inspect(['lift'])[0],
    {references: ['a', 'b', 'floor'], both: 3, outwardOnly: 0, inwardOnly: 1, disconnected: 1});
  assert.deepEqual(coverage(network([], []), new Set(), sites).surveys, []);
});

test('choose separate outbound and inbound witnesses even on a fully connected ring', () => {
  const stops = ['a', 'b', 'c', 'd', 'e'];
  const roads = stops.map((from, i) => ({from, to: stops[(i + 1) % stops.length]}));
  const {surveys} = coverage(network(stops, roads), new Set(['a', 'e']), new Set(['b', 'c', 'd']));
  assert.deepEqual(surveys, [
    {references: ['a', 'd', 'e'], both: 5, outwardOnly: 0, inwardOnly: 0, disconnected: 0},
  ]);
});
