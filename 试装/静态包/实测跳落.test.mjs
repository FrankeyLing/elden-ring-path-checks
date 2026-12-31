import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkDetourProof} from './低处绕行.mjs';
import {measuredDescents} from './实测跳落.mjs';

test('surveyed descents retain their entry and exit and close the uphill direction', () => {
  const part = (...anchors) => ({floor: 'ground', reverse: true, anchors});
  const jump = {kind: 'stone_steps', forward: true, reverse: false, meters: 0};
  assert.equal(measuredDescents.size, 87);
  assert.equal(new Set([...measuredDescents.values()].map(({tile}) => tile)).size, 6);
  for (const [routeId, {priorReverse}] of measuredDescents) {
    const link = {kind: 'native_transfer', forward: true, reverse: priorReverse, meters: 0};
    const before = {routeId, canDepart: true, parts: [part('entry', 'edge'), part('feet', 'exit')], links: [link]};
    const after = {...before, parts: [part('entry', 'run'), part('land', 'exit')], links: [jump]};
    checkDetourProof(routeId, after, before);
    const changed = patch => ({...after, links: [{...jump, ...patch}]});
    for (const patch of [{reverse: true}, {forward: false}, {kind: 'native_transfer'}, {meters: 1}]) {
      assert.throws(() => checkDetourProof(routeId, changed(patch), before));
    }
    const swapped = {...before, links: [{...link, reverse: !priorReverse}]};
    assert.throws(() => checkDetourProof(routeId, after, swapped));
    assert.throws(() => checkDetourProof(routeId, after, before, true));
    const shifted = {...after, parts: [part('entry', 'run'), part('land', 'elsewhere')]};
    assert.throws(() => checkDetourProof(routeId, shifted, before));
  }
});
