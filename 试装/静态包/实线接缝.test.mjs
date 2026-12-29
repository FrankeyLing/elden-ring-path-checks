import assert from 'node:assert/strict';
import {test} from 'node:test';
import {walkJunctions} from './实线接缝.mjs';

const zero = [0, 0, 0];
const arrival = [1, 0, 0];
const routes = {inward: ['a', 'b']};
function trace(id, origin, start, end = zero) {
  return {id, origin, parts: [{points: [start, end]}], receipt: {start: zero, end: zero}};
}

function inspect(traces, {walks = routes, crater = {}, terrain = {}, returns = {}} = {}) {
  const check = walkJunctions({routes: walks, crater, restrictions: {returns, terrain}});
  for (const walk of traces) check.add(walk);
  return check.verify();
}

function rejectJoins(run, ...pairs) {
  assert.throws(run, error => {
    assert(error.message.startsWith('Unverified junctions: ' + pairs.length + '\n'), error.message);
    for (const pair of pairs) assert(error.message.includes(pair), error.message);
    return true;
  });
}

test('每对实线按三维端点检查，正好相差十厘米可以接合', () => {
  const walks = {...routes, outward: ['b', 'c']};
  const inward = trace('inward', 'a', arrival, arrival);
  inward.parts.push({points: [arrival, zero]});
  const outward = trace('outward', 'b', [0, 0.10, 0]);
  const pickup = trace('pickup', 'b', zero);
  const fragment = {receipt: {approachOnly: true}};
  assert.deepEqual(inspect([pickup, fragment, outward, inward], {walks}), {walks: 1, pickups: 1});
  outward.parts[0].points[0] = [0, 0.08, 0.08];
  assert.throws(() => inspect([outward, inward], {walks}), /b inward -> outward/);
  pickup.parts[0].points[0] = [0, NaN, 0];
  assert.throws(() => inspect([pickup]), /Missing junction point: pickup/);
});

test('谒见之路的凭据一致时，两条偏离实线的取物路线也会同时报错', () => {
  const inward = trace('inward', 'a', zero, [97.94, -432.90968, -11.753]);
  const first = trace('first', 'b', [97.72, -432.90863, -11.753]);
  const second = trace('second', 'b', [97.72, -432.90863, -11.753]);
  rejectJoins(() => inspect([first, inward, second]), 'inward -> first (0.22000 m)', 'inward -> second (0.22000 m)');
});

test('允许反走后要同时校验返程的出发点和到达点', () => {
  const walks = {...routes, extra: ['c', 'b']};
  const inward = trace('inward', 'a', arrival);
  const extra = trace('extra', 'c', zero, arrival);
  const pickup = trace('pickup', 'a', zero);
  const returns = {inward: 25};
  assert.throws(() => inspect([inward], {returns}), /Incomplete return/);
  inward.retrace = {steps: [[]]};
  const traces = [extra, pickup, inward];
  assert.deepEqual(inspect(traces, {walks}), {walks: 0, pickups: 0});
  rejectJoins(() => inspect(traces, {walks, returns}), 'inward -> pickup', 'extra -> inward');
});

test('陨石坑替代路线在两端参与核验，互斥地形之间不配对', () => {
  const walks = {...routes, extra: ['c', 'a']};
  const book = {walks, crater: {inward: ['replacement']}, terrain: {old: 'intact', current: 'crater'}};
  const replacement = trace('replacement', 'a', zero, arrival);
  const rows = [trace('extra', 'c', zero), trace('inward', 'a', zero), trace('old', 'b', zero),
    trace('current', 'b', arrival)];
  assert.throws(() => inspect(rows, book), /Missing walk: replacement/);
  rows.push(replacement);
  assert.deepEqual(inspect(rows, book), {walks: 2, pickups: 2});
  replacement.parts[0].points = [arrival, zero];
  rejectJoins(() => inspect(rows, book), 'extra -> replacement', 'replacement -> current');
});

test('跨图段必须在同一位面和地图原点接合', () => {
  const incoming = trace('inward', 'a', zero);
  const outgoing = trace('pickup', 'b', zero);
  incoming.parts[0].frame = {layer: 'M00', point: [10, 15]};
  outgoing.parts[0].frame = {layer: 'M00', point: [10, 15]};
  const rows = [incoming, outgoing];
  assert.deepEqual(inspect(rows), {walks: 0, pickups: 1});
  outgoing.parts[0].frame.layer = 'M01';
  assert.throws(() => inspect(rows), /map frame mismatch/);
  outgoing.parts[0].frame = {layer: 'M00', point: [10, 16]};
  assert.throws(() => inspect(rows), /map frame mismatch/);
});
