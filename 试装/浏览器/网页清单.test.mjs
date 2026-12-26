import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {webDigest} from './网页清单.mjs';

test('Bind the original launch file and nested scripts / 核对原始入口和子目录脚本', async t => {
  const web = await mkdtemp(join(tmpdir(), 'atlas-'));
  t.after(() => rm(web, {recursive: true}));
  const launch = join(web, 'launch.json'), script = join(web, 'player', 'main.js');
  await mkdir(join(web, 'player'));
  const config = '{"root":"../data/"}';
  await writeFile(launch, config);
  await writeFile(script, 'start()');
  const hash = text => createHash('sha256').update(text).digest('hex');
  const files = new Map([['/atlas/launch.json', hash(config)], ['/atlas/player/main.js', hash('start()')],
    ['/data/manifest.json', hash('data')]]);
  const original = await webDigest(web, files);
  assert.equal(await webDigest(web), original);
  await writeFile(script, 'stop()');
  assert.notEqual(await webDigest(web), original);
  await assert.rejects(webDigest(web, files), /main.js/);
  await writeFile(launch, '{"root":"./data/"}');
  await assert.rejects(webDigest(web), /resource root/);
});
