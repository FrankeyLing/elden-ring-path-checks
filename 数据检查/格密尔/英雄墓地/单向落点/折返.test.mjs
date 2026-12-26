import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readSection} from '@elden-ring-path/program/journey';
import {target, point, section, scene, available} from '../../../../辅助/样例.mjs';

const goal = target('knight-kit', 'ledge-cache');
const edge = point('edge', 'gallery');
const lower = point('landing', 'pit');
const cache = point('cache', 'pit');
const drop = section('fall', edge, lower, 1,
  {kind: 'transition', action: 'drop', warnings: ['one-way']});
const last = section('walk', lower, cache, 7);

test('单向落点保留跳落警告，拒绝倒放去程', async () => {
  const {accept} = await scene(goal, [drop, last], cache);
  const local = available(goal, [drop, last]);
  const forward = accept({local});
  assert.equal(forward.answers.local.path.walkingMeters, 8);
  assert.deepEqual(readSection(forward, 'local', 0).section.warnings, ['one-way']);
  const reversed = structuredClone(local);
  reversed.refs[0].direction = 'reverse';
  assert.throws(() => accept({local: reversed}), /direction/);
});

test('相同节点名跨层时不能直接接入下一段', async () => {
  const wrong = {...last, from: point('landing', 'gallery')};
  const {accept} = await scene(goal, [drop, wrong], cache);
  assert.throws(() => accept({local: available(goal, [drop, wrong])}), /junction/);
});

test('无法原路折返时返回受阻位置与绕行入口', async () => {
  const back = target('return', 'upper-gallery');
  const {accept} = await scene(back, [drop, last], edge, lower.nodeId);
  const walk = {target: back, state: 'blocked', reason: 'one-way', at: lower.nodeId, alternativeOrigin: 'ramp'};
  const travel = {target: back, state: 'blocked', reason: 'travel-forbidden'};
  const {answers} = accept({walk, travel});
  assert.equal(answers.walk.reachable, false);
  assert.equal(answers.walk.at, 'landing');
  assert.equal(answers.walk.alternativeOrigin, 'ramp');
  assert.equal(answers.travel.reason, 'travel-forbidden');
});
