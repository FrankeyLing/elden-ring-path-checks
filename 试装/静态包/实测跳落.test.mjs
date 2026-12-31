import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkDetourProof} from './低处绕行.mjs';
import {measuredDescents, originalDescents} from './实测跳落.mjs';

test('surveyed descents retain their entry and exit and close the uphill direction', () => {
  const part = (...anchors) => ({floor: 'ground', reverse: true, anchors});
  const jump = {kind: 'stone_steps', forward: true, reverse: false, meters: 0};
  assert.equal(originalDescents.size, 87);
  assert.equal(measuredDescents.size, 93);
  const priorTiles = new Set([...originalDescents].map(id => measuredDescents.get(id).tile));
  assert.equal(priorTiles.size, 6);
  const variants = [...measuredDescents].filter(([id]) => !originalDescents.has(id));
  const tiles = Map.groupBy(variants, ([, row]) => row.tile);
  assert.deepEqual([...tiles].map(([tile, rows]) => [tile, rows.length]).sort(),
    [['m60_44_38_10', 4], ['m61_47_45_10', 2]]);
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
