import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gzipSync} from 'node:zlib';
import {digest, openEdition} from '@elden-ring-path/program/release';
import {checkBand, checkTerrain} from './地形轮廓.mjs';

const atlas = {M00: [9728, 9216], M01: [6400, 6912], M10: [5120, 6144]};
const indexKey = 'terrain/index';

// Exercise the production reader with two placements of one small synthetic mesh.
// 两处场景共用一份合成地形，测试通过正式读取器打开整份样例。
async function fixture({geometry, index, inventory} = {}) {
  const objects = new Map(), reads = [];
  const store = async value => {
    const raw = Buffer.from(JSON.stringify(value));
    const bytes = gzipSync(raw), sha256 = await digest(bytes);
    objects.set('objects/' + sha256 + '.bin', bytes);
    return {sha256, size: bytes.length, codec: 'gzip', unpacked: raw.length, contentSha256: await digest(raw)};
  };
  const layer = [12, [[[0, 0], [4, 0], [4, 3], [0, 0]]], [[[0, 0], [1, 1]]]];
  geometry?.(layer);
  const ref = await store({origin: [10, 12, -10], layers: [layer]});
  const name = 'terrain/' + ref.sha256;
  const tile = {id: 'm61_40_40_00', layer: 'M10', kind: 'outside', variant: 'base',
    frame: [20, 50], point: [30, 60], bounds: [30, 57, 34, 60], height: [12, 14], sha256: ref.sha256, size: ref.size};
  const tiles = [tile, {...tile, id: 'm61_40_40_10', variant: 'alternate'}];
  const data = {version: 1, interval: 12, contours: 2, atlas, tiles, graces: {grace: [tile.id, 14.015]}};
  index?.(data);
  const header = {snapshotId: 'f'.repeat(64), rulesVersion: 'test'};
  const guide = {...header, graces: {grace: ['', '', '', ['M10', 2848, 1851]]},
    assets: {M00: ['a', ...atlas.M00, 0, 0], M01: ['b', ...atlas.M01, -512, -1536], M10: ['c', ...atlas.M10, -2816, -1792]}};
  const resources = {[indexKey]: await store(data), [name]: ref, 'player-guide': await store(guide)};
  const approved = resources[indexKey].contentSha256;
  inventory?.(resources, name);
  const target = {programVersion: '1.0.0-alpha.55', audience: 'public'};
  const manifest = {...target, ...header, formatVersion: 1, minReaderVersion: 1, toolVersion: '1.0.0-alpha.54', resources};
  const bytes = Buffer.from(JSON.stringify(manifest));
  objects.set('manifest.json', bytes);
  const edition = await openEdition(async path => {
    reads.push(path);
    return objects.get(path);
  }, {...target, manifest: {sha256: await digest(bytes), size: bytes.length}});
  const check = () => checkTerrain({manifest, edition}, approved);
  return {name, reads, objects, check, path: 'objects/' + ref.sha256 + '.bin'};
}

test('两个地形变体共用一份文件，检查器按裁切后的坐标核对赐福并逐个复核场景', async () => {
  const {name, reads, path, check} = await fixture();
  const {keys, counts} = await check();
  assert.deepEqual(keys, [indexKey, name]);
  assert.equal(counts.tiles, 2);
  assert.equal(counts.objects, 1);
  assert.equal(counts.graces, 1);
  assert.equal(reads.filter(key => key === path).length, 1);
  const moved = await fixture({index: data => {data.tiles[1].point = [31, 60];}});
  await assert.rejects(moved.check, /m61_40_40_10/);
});

test('地形索引、压缩对象和解压后的内容须分别匹配摘要', async () => {
  const corrupted = await fixture();
  corrupted.objects.get(corrupted.path)[0] ^= 1;
  await assert.rejects(corrupted.check, /objects/);
  for (const inventory of [
    table => {delete table[indexKey];},
    table => {table[indexKey].contentSha256 = '0'.repeat(64);},
    (table, name) => {delete table[name];},
    (table, name) => {table[name].contentSha256 = '0'.repeat(64);},
    (table, name) => {table[name].size++;},
    (table, name) => {table['terrain/extra'] = table[name];},
  ]) {
    await assert.rejects((await fixture({inventory})).check, /terrain|m61_40_40_00/);
  }
});

test('拒绝地形重名、错误的坐标系和位置失配的赐福', async () => {
  for (const index of [
    data => {data.tiles[1].id = data.tiles[0].id;},
    data => {data.tiles[0].layer = 'M01';},
    data => {data.tiles[1].bounds = [1, 1, 2, 2];},
    data => {data.graces = {other: data.graces.grace};},
    data => {data.graces.grace[0] = 'unknown';},
    data => {data.graces.grace[1] = 15;},
    data => {data.tiles[0].bounds = [30, 57, 31, 60];},
  ]) {
    await assert.rejects((await fixture({index})).check, /grace|m61_40_40_/);
  }
});

test('拒绝错误的高度层、未闭合的多边形和断裂的等高线', async () => {
  for (const geometry of [
    row => {row[0]++;},
    row => {row[1][0][3][1] = 1;},
    row => {row[2][0].pop();},
    row => {row[2][0][1][0] = null;},
  ]) {
    await assert.rejects((await fixture({geometry})).check, /m61_40_40_00/);
  }
});

test('核对场景入口的两端，拒绝错层、重复和越界的预览点', async () => {
  function review(data) {
    const tile = data.tiles[0];
    const id = 'm30_00_00_00';
    data.tiles.push({...tile, id, kind: 'scene'});
    data.passages = {names: {[id]: '墓室'}, links: [['map_edge', [id, 32, 58, 13], [tile.id, 31, 59, 12]]]};
  }
  await (await fixture({index: review})).check();
  for (const change of [
    p => {p.links[0][1][3] = 15;},
    p => {p.links[0][2][1] = 52;},
    p => {p.links[0][2][0] = 'unknown';},
    p => {p.links.push(p.links[0]);},
  ]) {
    const test = await fixture({index(data) { review(data); change(data.passages); }});
    await assert.rejects(test.check, /passage/);
  }
});

test('高程数据逐条对应等高线，并且必须位于原地形边界之内', () => {
  const grid = [0, 0, 2, 1, Buffer.from([96, 104]).toString('base64')];
  const check = row => checkBand(row, 12, [[]], [12, 14], ([x, y]) => x >= 0 && x <= 2 && y === 0, 'hill');
  check([grid, [12]]);
  check([null, [14]]);
  for (const bad of [[grid, []], [grid, [13]], [grid, [16]], [[2, ...grid.slice(1)], [14]],
    [[0, 0, 2, 1, 'AAAA'], [14]], [[0, 0, 2, 1, 'AAA='], [14]], [[0, 0, 2, 1, 'YP8='], [14]]]) {
    assert.throws(() => check(bad), /hill/);
  }
});
