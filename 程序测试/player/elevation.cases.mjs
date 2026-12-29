import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {elevationData} = await import(program('player/views/geometry.js'));
const {elevationChart} = await import(program('player/views/elevation.js'));

function walk(points, steps, extra = {}) {
  return {section: {kind: 'walk'}, trace: {parts: points.map(points => ({points})), guide: {steps}, ...extra}};
}

test('a change of map origin leaves only the measured rise, with no slope across the lift', () => {
  const stage = walk([
    [[0, 434, 0], [1, 438, 0]],
    [[10, 7, 0], [12, 7, 0]],
    [[12, 157, 0], [13, 157, 0]],
  ], [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], {
    receipt: {crossMap: true}, links: [{rise: 0, meters: 0}, {rise: 150, meters: 0}],
  });
  const profile = elevationData([stage]);
  assert.deepEqual(profile.stops.map(p => p.height), [0, 4, 4, 4, 154, 154]);
  const {paths, marks} = elevationChart(profile);
  assert.equal(paths.length, 3);
  assert.equal(profile.stops[3].distance, profile.stops[4].distance);
  assert(marks[3].x < marks[4].x && marks[3].y > marks[4].y);
  assert.equal(marks.at(-1).x, 294);
});

test('a gap uses recorded footholds and leaves the next guide index on its original part', () => {
  const path = walk([[[0, 7, 0], [1, 7, 0]], [[5, 1, 0], [7, 1, 0]]],
    [[0, 0], [0, 1], [1, 0], [1, 1]], {
      receipt: {gaps: [{reason: 'stone_steps', footholds: [[2, 9, 0], [5, 1, 0]]}]},
    });
  const original = structuredClone(path);
  const data = elevationData([path]);
  assert.equal(data.high, 2);
  assert.equal(data.low, -6);
  assert.equal(data.stops[2], data.runs[1][0]);
  assert.deepEqual(path, original);
});

test('steps keep their own heights and published distances across a shared grace', () => {
  const first = walk([[[0, 10, 0], [2, 8, 0]]], [[0, 0], [0, 1]]);
  const second = walk([[[0, 230, 0], [0, 231, 2]]], [[0, 0], [0, 1]]);
  first.trace.guide.length = 3;
  second.trace.guide.length = 2;
  const {stops} = elevationData([first, second]);
  assert.deepEqual(stops.map(p => p.height), [0, -2, -2, -1]);
  assert.deepEqual(stops.map(p => p.distance), [0, 3, 3, 5]);
});

test('travel and unknown heights have no cursor or connecting line', () => {
  const travel = {section: {kind: 'travel'}};
  const path = walk([[[0, 5, 0], [1, 5, 0], [2, null, 0], [3, 5, 0]]],
    [[0, 0], [0, 1], [0, 2], [0, 3]]);
  const data = elevationData([travel, path]);
  assert.deepEqual(data.stops.map(p => p?.height ?? null), [null, 0, 0, null, 0]);
  const {paths, marks} = elevationChart(data);
  assert.deepEqual(marks.map(m => m.i), [1, 2, 4]);
  assert.equal(paths.length, 2);
  assert(marks.every(p => p.y === 34));
  assert.equal(elevationData([travel]), undefined);
  assert.equal(elevationData([walk([[[0, 5, 0]]], [[0, 0]])]), undefined);
});
