import assert from 'node:assert/strict';
import test from 'node:test';
import {corridors, regions} from './区域.mjs';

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
