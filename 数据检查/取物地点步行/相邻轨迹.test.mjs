import assert from 'node:assert/strict';
import test from 'node:test';
import {regions} from './区域.mjs';
import {inspectFrontiers, neighbours} from './相邻轨迹.mjs';

const point = (region, x, y, z, floor = 'field') => ({region, position: [x, y, z], floor, leave: {}, enter: {}});
const orders = (a, b) => a === 'a' && b === 'b';

test('a short vertical gap keeps the longer level approach, including a radius boundary', () => {
  const points = [
    point('a', -1, 9, -1), point('b', -1, 7, -1), point('b', 2, 9, 3),
    point('b', -1, 6, 0), point('b', -1, 9, -1, 'cellar'), point('b', 5, 9, -1),
    {...point('b', 0, 9, 0), enter: undefined},
  ];
  const [gap] = neighbours(points, orders, 5);
  assert.deepEqual(gap.choices.map(p => [p.distance, p.rise]), [[2, -2], [5, 0]]);
  assert.deepEqual(neighbours(points, orders, 1), []);
  assert.throws(() => neighbours(points, orders, 0));
});

// Check every cell against a quadratic scan that handles negative coordinates and coincident floors.
// 用逐对枚举核对每个网格，覆盖负坐标和不同楼层在平面上的重叠。
test('grid search matches all undominated distance and height pairs', () => {
  const rows = Array.from({length: 192}, (_, i) =>
    point('abc'[i % 3], i * 17 % 53 - 24, i * 11 % 19 - 8, i * 13 % 29 - 17, String(i % 2)));
  for (const radius of [1, 4, 17]) {
    const eligible = [];
    for (const a of rows) for (const b of rows) {
      if (a.floor !== b.floor || !orders(a.region, b.region)) continue;
      const [x, y, z] = a.position.map((n, i) => n - b.position[i]);
      const length = Math.hypot(x, y, z);
      if (length <= radius) eligible.push([length, Math.abs(y)]);
    }
    const wanted = new Map();
    for (const [d, h] of eligible) {
      if (!eligible.some(([x, y]) => x <= d && y <= h && (x < d || y < h))) wanted.set(d, h);
    }
    const actual = neighbours(rows, orders, radius).flatMap(row => row.choices.map(p => [p.distance, Math.abs(p.rise)]));
    assert.deepEqual(actual, [...wanted].sort(([x], [y]) => x - y));
  }
});

test('an arrival must lead back to a grace and a text crossing only affects the search queue', async () => {
  const graces = new Set(['a', 'b', 'c']);
  const edge = (from, to, origin, first, last) => ({from, to, segment: {origin, routeId: origin, first, last}});
  const roads = [edge('a', 'x', 'a', 0, 1), edge('y', 'b', 'b', 1, 0), {from: 'b', to: 'c'}];
  const net = {endpoints: () => graces, roads: () => roads.values()};
  const model = regions(net, graces, new Map());
  const view = model.frontiers([]);
  assert.deepEqual(view.ends(roads[0]), {region: 'a', leave: true, enter: false});
  assert.deepEqual(view.ends(roads[1]), {region: 'b', leave: false, enter: true});
  const edition = {
    routeOrder: ids => ids,
    route: id => ({id, parts: [{points: [[0, 0, 0], [id === 'a' ? 30 : 32, 0, 0]]}]}),
    connection: routeId => ({routeId, canDepart: true, links: [],
      parts: [{anchors: [null, 'survey'], floor: 'field', reverse: true}]}),
  };
  const result = await inspectFrontiers(edition, net, view, 5);
  const [direction] = result.directions;
  assert.equal(result.directions.length, 1);
  assert.deepEqual([direction.from, direction.to, direction.choices[0].distance], ['a', 'b', 2]);
  const extra = model.frontiers([{from: 'a', to: 'b'}]);
  assert.equal(extra.missing('a', 'c'), false);
  assert.equal(extra.missing('c', 'a'), true);
  assert.deepEqual((await inspectFrontiers(edition, net, extra, 5)).directions, []);
  assert.equal(model.observed.reachable, 1);
});
