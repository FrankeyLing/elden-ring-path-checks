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
