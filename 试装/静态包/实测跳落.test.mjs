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
    assert.throws(() => checkDetourProof(routeId, after, before, {returnStep: true}));
    const shifted = {...after, parts: [part('entry', 'run'), part('land', 'elsewhere')]};
    assert.throws(() => checkDetourProof(routeId, shifted, before));
  }
});

test('the eight two-way beam surveys preserve both endpoints and replace only their measured landing', () => {
  const beams = [...measuredDescents].filter(([, row]) =>
    row.origin === 'grace_ancestral_woods' && row.edge === 10428);
  assert.equal(beams.length, 8);
  const part = (...anchors) => ({floor: 'm12_02_00_00', reverse: true, anchors});
  const jump = {kind: 'stone_steps', forward: true, reverse: true, meters: 0, rise: -1.5906};
  for (const [routeId, {priorReverse}] of beams) {
    const link = {kind: 'native_transfer', forward: true, reverse: priorReverse, meters: 0};
    const before = {routeId, canDepart: true, parts: [part('entry', 'rim'), part('foot', 'exit')], links: [link]};
    const changed = {...before, parts: [part('entry', '9df6834ba81cd006e2263e5d'),
      part('dbf4424b80c75ba91e04f5f8', 'exit')], links: [jump]};
    const verify = proof => checkDetourProof(routeId, proof, before, {jumpReturn: true});
    verify(changed);
    assert.throws(() => checkDetourProof(routeId, changed, before));
    for (const patch of [{forward: false}, {reverse: false}, {rise: 1.5906}, {meters: 1}]) {
      assert.throws(() => verify({...changed, links: [{...jump, ...patch}]}));
    }
    assert.throws(() => verify({...changed, parts: [changed.parts[0], part('other', 'exit')]}));
    assert.throws(() => verify({...changed, parts: [part('other', '9df6834ba81cd006e2263e5d'), changed.parts[1]]}));
  }
});

test('the two-way cave visits preserve both endpoints and replace only their measured landing', () => {
  const cave = [...measuredDescents].filter(([, row]) =>
    row.origin === 'grace_liurnia_of_the_lakes_main_stillwater_cave' && row.edge === 4497);
  assert.equal(cave.length, 26);
  const part = (...anchors) => ({floor: 'm31_04_00_00', reverse: true, anchors});
  const jump = {kind: 'stone_steps', forward: true, reverse: true, meters: 0, rise: -1.6411};
  for (const [routeId, {priorReverse}] of cave) {
    const link = {kind: 'native_transfer', forward: true, reverse: priorReverse, meters: 0};
    const before = {routeId, canDepart: true, parts: [part('entry', 'rim'), part('foot', 'exit')], links: [link]};
    const changed = {...before, parts: [part('entry', 'f83b8142bba078c936d46836'),
      part('7cc65f8b6e0712863ed135c0', 'exit')], links: [jump]};
    const verify = proof => checkDetourProof(routeId, proof, before, {jumpReturn: true});
    verify(changed);
    assert.throws(() => checkDetourProof(routeId, changed, before));
    for (const patch of [{forward: false}, {reverse: false}, {rise: 1.6411}, {meters: 1}]) {
      assert.throws(() => verify({...changed, links: [{...jump, ...patch}]}));
    }
    assert.throws(() => verify({...changed, parts: [changed.parts[0], part('other', 'exit')]}));
    assert.throws(() => verify({...changed, parts: [part('other', 'f83b8142bba078c936d46836'), changed.parts[1]]}));
  }
});

test('Check both approaches without reversing a cliff / 核对助跑区和断崖旁的双向岩台', () => {
  for (const [routeId, floor, priorRise, priorReverse, rise, from, to] of [
    ['walk-0001381ce8c494', 'm31_04_00_00', .0902, true, -.098, '19d4d496a2578b389b2ddf14', 'a3f918d7fa93f11364851349'],
    ['walk-32865f5f294f75', 'm60', -1.5302, false, -1.2634, '3d1148b83f5d7728f4c6e5f2', 'c2265f306c572a6dffee4f3a'],
  ]) {
    const part = (...anchors) => ({floor, anchors, reverse: true});
    const old = {kind: 'native_transfer', forward: true, reverse: priorReverse, meters: 0, rise: priorRise};
    const jump = {kind: 'stone_steps', forward: true, reverse: true, meters: 0, rise};
    const source = {routeId, canDepart: true, parts: [part('entry', 'rim'), part('foot', 'exit')], links: [old]};
    const candidate = {...source, parts: [part('entry', from), part(to, 'exit')], links: [jump]};
    const verify = (proof, prior = source) => checkDetourProof(routeId, proof, prior, {jumpReturn: true});
    verify(candidate);
    assert.throws(() => checkDetourProof(routeId, candidate, source));
    assert.throws(() => verify(candidate, {...source, links: [{...old, reverse: !priorReverse}]}));
    assert.throws(() => verify(candidate, {...source, links: [{...old, rise}]}));
    assert.throws(() => verify({...candidate, links: [{...jump, reverse: false}]}));
    assert.throws(() => verify({...candidate, links: [{...jump, rise: priorRise}]}));
    assert.throws(() => verify({...candidate, parts: [part('entry', to), part(from, 'exit')]}));
    assert.throws(() => verify({...candidate, parts: [part('entry', from), part(to, 'other')]}));
  }
});
