import assert from 'node:assert/strict';
import {test} from 'node:test';
import {coverage} from './闭包.mjs';

function network(points, roads) {
  return {endpoints: () => points.values(), roads: () => roads.values()};
}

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

test('a shared stance leaves both location identities in the result', () => {
  const sites = new Set(['a', 'b']);
  const roads = [...sites].flatMap(id => [{from: id, to: 'turn'}, {from: 'turn', to: id}]);
  const {totals} = coverage(network(sites, roads), new Set(), sites);
  assert.deepEqual(totals.map(r => [r.reachable, r.total]), [[0, 0], [0, 0], [0, 0], [2, 2]]);
});
