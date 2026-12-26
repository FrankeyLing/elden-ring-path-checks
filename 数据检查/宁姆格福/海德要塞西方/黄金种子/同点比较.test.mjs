import assert from 'node:assert/strict';
import {test} from 'node:test';
import {encodeShare, restoreShare} from '@elden-ring-path/program/journey';
import {createProgress, encodeProgress, readProgress} from '@elden-ring-path/program/progress';
import {target, point, section, scene, available} from '../../../../辅助/样例.mjs';

const item = target('golden-seed', 'fort-tree');
const start = point('lake');
const fort = point('fort-west');
const tree = point('tree');
const road = section('road', start, fort, 36);
const jump = section('transfer', start, fort, 0, {kind: 'travel', action: 'travel'});
const pickup = section('tree', fort, tree, 4, {action: 'collect'});
const walk = available(item, [road, pickup]);
const travel = available(item, [jump, pickup]);
const startQuery = () => scene(item, [road, jump, pickup], tree, start.nodeId);

test('步行和传送到同一颗种子，拒绝更换领取地点与过期进度', async () => {
  const {query, accept} = await startQuery();
  const {answers} = accept({walk, travel});
  for (const mode of ['walk', 'travel']) {
    assert.deepEqual(answers[mode].path.sections.at(-1).to, tree);
  }
  assert.equal(answers.walk.path.walkingMeters, 40);
  assert.equal(answers.travel.path.walkingMeters, 4);
  assert.equal(answers.travel.path.transfers, 1);
  const alternative = {...item, siteId: 'shack'};
  assert.throws(() => accept({walk, travel: {...travel, target: alternative}}), {code: 'target'});
  assert.throws(() => accept({walk, travel}, {...query, revision: 'older'}), {code: 'stale'});
  assert.throws(() => accept({walk, travel}, {...query, sequence: 3}), {code: 'stale'});
});

test('朋友尚未点亮目标赐福时先预览原路，分享不写入周目', async () => {
  const {query, accept, catalog} = await startQuery();
  const original = accept({walk, travel});
  const text = encodeShare(original, 'travel', catalog);
  assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ['format', 'manifest', 'mode', 'origin', 'refs', 'target']);
  const profile = createProgress({characterId: 'friend', cycleId: 'first', dataVersion: query.version.snapshotId});
  const before = encodeProgress(profile);
  const restored = restoreShare(text, catalog, path => ({
    reachable: readProgress(profile, 'grace', path.sections[0].to.nodeId),
    claimable: null, reasons: ['unconfirmed-grace'],
  }));
  assert.equal(restored.state, 'preview');
  assert.deepEqual(restored.original, original.answers.travel.path);
  assert.equal(encodeProgress(profile), before);
  const newer = {...catalog, version: {...catalog.version, manifest: 'c'.repeat(64)}};
  assert.equal(restoreShare(text, newer, assert.fail).state, 'unavailable');
  assert.throws(() => restoreShare(text, {...catalog, audience: 'internal'}, assert.fail), {code: 'restricted'});
});
