import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readSection, acceptSection} from '@elden-ring-path/program/journey';
import {target, point, section, scene, available} from '../../../../辅助/样例.mjs';

test('未选起点时可预览封印、石门和地窖宝箱，不会自动确认领剑', async () => {
  const sword = target('st-trina', 'cellar-chest');
  const stairs = point('steps', 'below');
  const vault = point('room', 'below');
  const chest = point('chest', 'below');
  const path = [
    section('gate', point('statue'), stairs, 8,
      {kind: 'transition', action: 'unseal', warnings: ['mist'], conditions: ['stone-key']}),
    section('door', stairs, vault, 3, {action: 'push', conditions: ['open']}),
    section('reward', vault, chest, 2, {action: 'open'}),
  ];
  const {accept} = await scene(sword, path, chest);
  const result = accept({local: available(sword, path,
    {reachable: null, claimable: null, reasons: ['check-seal']})});
  assert.deepEqual(Object.keys(result.answers), ['local']);
  assert.equal(result.answers.local.claimable, null);
  const first = readSection(result, 'local', 0);
  assert.deepEqual(first.section.conditions, ['stone-key']);
  assert.equal(first.section.to.layer, 'below');
  const door = readSection(result, 'local', 1);
  assert.equal(door.section.action, 'push');
  assert.equal(readSection(result, 'local', 2).section.action, 'open');
  assert.throws(() => acceptSection(door.ticket, first.ticket), {code: 'stale'});
});
