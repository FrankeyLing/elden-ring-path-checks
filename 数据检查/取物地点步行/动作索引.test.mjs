import assert from 'node:assert/strict';
import test from 'node:test';
import {actionIndex} from './动作索引.mjs';

function sample(id, floor = 4, start = 0, source = 'original') {
  const mesh = 'n60_40_39_00_403900.hkx';
  return {id, origin: 'grace', sources: {'m60_40_39_00.json.gz': source},
    parts: [floor, floor + 1].map(face => ({faces: [[mesh, face]]})),
    receipt: {gaps: [{reason: 'ladder', start, end: 1 - start}]}};
}

test('one survey can feed multiple routes but respects plane, faces, direction and source revision', () => {
  const index = actionIndex();
  index.add(sample('a'), 'M00', ['one', 'two']);
  index.add(sample('b'), 'M00', ['three']);
  index.add(sample('c', 9), 'M00', ['four']);
  index.add(sample('d', 4, 1), 'M00', ['five']);
  index.add(sample('e'), 'M10', ['six']);
  index.add(sample('f', 4, 0, 'revision'), 'M00', ['seven']);
  const {summary, actions, routes, surveys} = index.report();
  assert.deepEqual(summary, {sites: 7, routes: 6, noActions: 0, occurrences: 6, actions: 5});
  assert.equal(surveys.length, 5);
  assert.deepEqual(surveys[0].routes, ['a', 'b']);
  assert.equal(surveys[0].sites, 3);
  const shared = actions[routes.a.steps[0]];
  assert.equal(shared.routes, 2);
  assert.equal(shared.sites, 3);
  assert.throws(() => index.add(sample('a'), 'M00', ['duplicate']));
});

test('unknown surfaces stay separate and a continuous track stays in the endpoint queue', () => {
  const index = actionIndex();
  for (const id of ['one', 'two']) {
    const trace = sample(id);
    trace.sources = {};
    index.add(trace, 'M00', [id]);
  }
  index.add({id: 'three', receipt: {}, parts: [{}]}, 'M00', ['three']);
  assert.deepEqual(index.report().endpoints, ['three']);
  assert.deepEqual(index.report().summary, {sites: 3, routes: 3, noActions: 1, occurrences: 2, actions: 2});
  assert.throws(() => index.add({id: 'broken', receipt: {}, parts: [{}, {}]}, 'M00', ['five']));
});
