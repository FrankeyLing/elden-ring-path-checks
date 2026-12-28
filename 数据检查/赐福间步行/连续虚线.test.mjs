import assert from 'node:assert/strict';
import test from 'node:test';
import {bearingAudit} from './连续虚线.mjs';

const mapped = Array.from('abcdefu', id => ({id, position: {layer: id === 'u' ? 'M01' : 'M00'}}));
function sample(kinds, ids = 'abcdef') {
  const audit = bearingAudit(mapped);
  audit.inspect([...ids.slice(0, kinds.length + 1)].map((id, i) =>
    ({id, directions: kinds[i] === 'D' ? 'directions' : undefined, walk: kinds[i] === 'W' ? ids[i+1] : undefined})));
  return audit.report().M00;
}

test('count every join in a run but report the trip once', () => {
  const row = sample('DDDWD');
  assert.deepEqual([row.dashes, row.trips, row.consecutive, row.joins, row.longest], [4, 1, 1, 2, 3]);
  assert.deepEqual(row.samples.map(r => r.triple.join('')), ['abc', 'bcd']);
  assert.deepEqual([row.starts, row.ends, row.unguarded], [1, 1, 1]);
});

test('check both neighbours including the start, end and unmeasured landmarks', () => {
  assert.equal(sample('WDWDW').unguarded, 0);
  for (const kinds of ['D', 'WD', 'DW', 'WD?W', '?DW']) {
    assert.equal(sample(kinds).unguarded, 1);
    assert.equal(sample(kinds).consecutive, 0);
  }
});

test('unlocated and cross-layer instructions are counted as text only', () => {
  for (const ids of ['axb', 'aub']) {
    const row = sample('DD', ids);
    assert.deepEqual([row.dashes, row.consecutiveText], [0, 1]);
  }
  assert.equal(sample('DD', 'abu').trips, 0);
});

test('a partial approach separates bearings without removing a written leg or closing a missing end', () => {
  const trail = {routeId: 'walk-road', part: 0, point: 3, anchor: 'bend', landmark: '桥头'};
  function run(first, second) {
    const audit = bearingAudit(mapped);
    audit.inspect([{id: 'a', directions: 'west', trails: first},
      {id: 'b', directions: 'north', trails: second}, {id: 'c'}]);
    const result = audit.report().M00;
    assert.deepEqual([result.dashes, result.consecutiveText], [2, 1]);
    return [result.consecutive, result.unguarded, result.longest, result.starts, result.ends];
  }
  assert.deepEqual(run({after: trail}, {}), [0, 1, 1, 1, 1]);
  assert.deepEqual(run({before: trail}, {before: trail, after: trail}), [0, 0, 1, 0, 0]);
  assert.deepEqual(run({before: trail}, {after: trail}), [1, 1, 2, 0, 0]);
});

test('report the actual directional endpoints and count a missing neighbour only once per trip', () => {
  const rows = [];
  const audit = bearingAudit(mapped, (...row) => rows.push(row));
  audit.inspect([{id: 'a', directions: 'east', trails: {after: {routeId: 'bridge'}}},
    {id: 'b', directions: 'south'}, {id: 'c'}]);
  assert.deepEqual(rows, [['a', 'b', false, true], ['b', 'c', true, false]]);
  assert.equal(audit.report().M00.unguarded, 1);
});
