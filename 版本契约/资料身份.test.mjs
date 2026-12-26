import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fixture} from '../辅助/样例.mjs';
import {programVersion} from '../辅助/程序包.mjs';

test('公开样例须从当前程序版本打开并按清单摘要读取', async () => {
  const sample = fixture({id: 'caelem'});
  const edition = await sample.open();
  assert.equal(edition.version.manifest, sample.expected.manifest.sha256);
  assert.equal(edition.version.programVersion, programVersion);
  assert.deepEqual(sample.calls, ['manifest.json']);
  assert.deepEqual((await edition.registry('examples')).payload, {id: 'caelem'});
  await assert.rejects(edition.resource('../private'), {code: 'missing'});
  assert.equal(sample.calls.length, 2);
});

test('公开入口拒绝内部包、混用程序、未知格式和越界路径', async () => {
  for (const [change, code] of [
    [{audience: 'internal'}, 'restricted'],
    [{programVersion: 'different'}, 'incompatible'],
    [{minReaderVersion: 2}, 'incompatible'],
    [{formatVersion: 999}, 'incompatible'],
    [{resources: {'x/../y': {size: 1, sha256: '0'.repeat(64)}}}, 'damaged'],
  ]) {
    const sample = fixture({}, change);
    await assert.rejects(sample.open(), {code});
    assert.deepEqual(sample.calls, ['manifest.json']);
  }
});

test('索引内容被替换时拒绝读取，恢复同一版本后可重试', async () => {
  const sample = fixture({id: 'sword'});
  const edition = await sample.open();
  const resource = [...sample.objects.keys()].find(name => name !== 'manifest.json');
  const bytes = sample.objects.get(resource);
  for (const corrupted of [bytes.subarray(1), Buffer.alloc(bytes.length)]) {
    sample.objects.set(resource, corrupted);
    await assert.rejects(edition.registry('examples'), {code: 'damaged'});
  }
  sample.objects.set(resource, bytes);
  assert.equal((await edition.registry('examples')).payload.id, 'sword');
});
