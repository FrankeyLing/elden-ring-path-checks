import assert from 'node:assert/strict';
import test from 'node:test';
import {classify, journeyAudit} from './行程分类.mjs';

const plan = (...waypoints) => ({state: 'blocked', waypoints});
const a = {id: 'a'}, b = {id: 'b'}, c = {id: 'c'};
const route = {...a, walk: 'b'}, note = {...b, directions: '沿梯子下行。'};

test('Only complete instructions qualify for guided travel', () => {
  assert.equal(classify(plan(route, note, c)).status, 'guided');
  assert.equal(classify({state: 'locked', waypoints: [a, b]}).status, 'locked');
  assert.equal(classify({state: 'blocked'}).status, 'unlisted');
  assert.throws(() => classify({state: 'budget'}));
});

test('A missing leg is directional and counts only once per trip', () => {
  const audit = journeyAudit();
  const empty = {ready: new Set(), solid: new Set(), guided: new Set()};
  audit.inspect(plan(a, {...b, walk: 'a'}, a, b), empty, 'b');
  audit.inspect(plan(b, a, c), empty, 'c');
  const {counts, gaps} = audit.report(2);
  assert.equal(counts.mixed, 1);
  assert.equal(counts.namesOnly, 1);
  assert.deepEqual(gaps, [
    {from: 'a', to: 'b', trips: 1, soleGap: 1},
    {from: 'b', to: 'a', trips: 1, soleGap: 0},
    {from: 'a', to: 'c', trips: 1, soleGap: 0},
  ]);
  assert.throws(() => audit.report(3));
  assert.throws(() => audit.inspect(plan(route, note, c), empty, 'c'));
});
