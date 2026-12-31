import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkWestJunction, checkWestReturns} from './低处绕行.mjs';

test('幽影亚坛西方的返程必须在单向台阶下方与同一地形的踏石路线相交', () => {
  const span = (...anchors) => ({anchors, reverse: true, floor: 'm61'});
  const tail = {
    routeId: 'walk-descent', canDepart: true,
    parts: [span('grace', 'approach', 'cd5277d18bf11fa4e1ab72bb'), span('20be5efa6c889a22326d3167', 'fork')],
    links: [{kind: 'native_transfer', rise: -.9885, forward: true, reverse: false, meters: 0}],
  };
  const branch = {
    routeId: 'walk-57ea45b3a2afe6', canDepart: true,
    parts: [span('grace', 'approach', 'b3205af595be112dbe3b72c6'), span('83aed83557958bfa7859ee50', 'fork')],
    links: [{kind: 'stone_steps', rise: -1.3318, forward: true, reverse: true, meters: 0}],
  };
  checkWestJunction(tail, branch);
  tail.parts.push(span('landing', 'site'));
  tail.links.push({kind: 'native_transfer', rise: -.7845, forward: true, reverse: true, meters: 0});
  checkWestJunction(tail, branch);
  for (const change of [
    (a, b) => { b.parts[1].anchors.pop(); },
    (a, b) => { b.parts[1].floor = 'm60'; },
    (a, b) => { b.links[0].reverse = false; },
    (a, b) => { b.canDepart = false; },
    a => { a.links[0].reverse = true; },
    a => { a.links[1].reverse = false; },
    a => { a.parts[2].reverse = false; },
    a => { a.parts[0].anchors[2] = 'bf99bd8d03437937be01f7ab'; a.parts[1].anchors[0] = '44e8ef3e63b32563533d7567'; },
  ]) {
    const pair = structuredClone([tail, branch]);
    change(...pair);
    assert.throws(() => checkWestJunction(...pair), assert.AssertionError);
  }
});

test('幽影亚坛西方的共享索引应拒绝等量替换', () => {
  const keys = Array.from({length: 155}, (_, i) => 'walk-' + i);
  const sharedPaths = {grace_scadu_altus_main_scadu_altus_west: {keys, paths: keys.map(() => [])}};
  assert.throws(() => checkWestReturns({sharedPaths}), /west shared walks/);
});
