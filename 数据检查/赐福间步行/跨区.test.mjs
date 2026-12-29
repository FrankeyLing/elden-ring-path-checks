import assert from 'node:assert/strict';
import test from 'node:test';
import {boundaryCounts, recordBoundary} from './跨区.mjs';

test('two one-way passages do not imply a return trip · 不同赐福的单向路线不能拼成往返', () => {
  const range = (ready, conditional, guided) => ({
    ready: new Set(ready), solid: new Set([...ready, ...conditional]), guided: new Set(guided),
  });
  const inbound = range(['a'], ['c'], ['b']);
  const outbound = range(['c'], ['b'], []);
  const scene = boundaryCounts();
  const first = boundaryCounts();
  for (const id of ['a', 'b', 'd']) recordBoundary(first, scene, id, inbound, outbound);
  assert.deepEqual(first.incoming, {ready: 1, conditional: 0, guided: 1, unknown: 1});
  assert.deepEqual(first.outgoing, {ready: 0, conditional: 1, guided: 0, unknown: 2});
  assert.equal(scene.roundTrips, 0);
  recordBoundary(boundaryCounts(), scene, 'c', inbound, outbound);
  assert.equal(scene.roundTrips, 1);
  assert.equal(scene.incoming.conditional, 1);
  assert.equal(scene.outgoing.ready, 1);
  assert.equal(first.roundTrips, 0);
});

