import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';
import assert from 'node:assert/strict';
import { readFile, readdir, realpath, lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { digest, openEdition } from '@elden-ring-path/program/release';

import { programVersion } from '../../辅助/程序包.mjs';
import { checkItems } from '../../数据检查/首发目录/物品编号.mjs';

const [first, other, inventory, inventoryHash, manifestHash, catalogHash] = process.argv.slice(2);
const digests = [inventoryHash, manifestHash];
if (catalogHash !== undefined) digests.push(catalogHash);
assert([7, 8].includes(process.argv.length) && digests.every(s => /^[a-f0-9]{64}$/.test(s)),
  'Expected PACK SECOND_PACK|--single INVENTORY INVENTORY_SHA256 MANIFEST_SHA256 [CATALOG_SHA256]');
const roots = other === '--single' ? [first] : [first, other];
for (const root of roots) assert((await lstat(root)).isDirectory(), 'Linked pack directory');
if (roots.length === 2) assert.notEqual(await realpath(first), await realpath(other));
const rawInventory = await readFile(inventory);
assert.equal(await digest(rawInventory), inventoryHash, 'Inventory differs from the frozen input');
const originals = new Map();
for (const line of rawInventory.toString('utf8').trimEnd().split(/\r?\n/)) {
  const row = JSON.parse(line);
  const key = /^data\/route-([^/]+)\.json$/.exec(row.path)?.[1];
  if (!key) continue;
  assert(!originals.has(key), key);
  originals.set(key, row);
}
assert(originals.size > 0, inventory);

async function compare(path) {
  const inputs = roots.map(root => join(root, path));
  const [left, right] = await Promise.all(inputs.map(p => lstat(p, {bigint: true})));
  assert(left.isFile(), path);
  if (!right) return readFile(inputs[0]);
  assert(right.isFile(), path);
  assert(left.dev !== right.dev || left.ino !== right.ino, 'Shared file: ' + path);
  const [a, b] = await Promise.all(inputs.map(p => readFile(p)));
  assert(a.equals(b), path);
  return a;
}
const manifest = await compare('manifest.json');
assert.equal(await digest(manifest), manifestHash, 'Untrusted manifest');
const pin = { sha256: manifestHash, size: manifest.length };
const { resources, statistics } = JSON.parse(manifest);
assert.equal(statistics.routes, originals.size);
const expected = new Set(Object.values(resources).map(ref => ref.sha256 + '.bin'));

// Only index bytes stay in this disk adapter. The program verifies and decodes every walk.
// 磁盘适配器只缓存索引字节。程序会校验并解码每一条路线。
const indexes = new Map();
const edition = await openEdition(async (path, limit) => {
  const bytes = indexes.get(path) ?? await readFile(join(first, path));
  assert.equal(bytes.length, limit, path);
  return bytes;
}, { manifest: pin, programVersion, audience: 'internal' });
let catalog;
if (catalogHash) {
  const bytes = await edition.resource('catalog');
  assert.equal(await digest(bytes), catalogHash, 'Catalog differs from its independent projection');
  catalog = {sha256: catalogHash, stored: resources.catalog.size, unpacked: bytes.length};
}
const packs = new Map();
const launchItems = await checkItems(await edition.registry('player-sources'));
let resourceBytes = 0;
for (const [name, ref] of Object.entries(resources)) {
  resourceBytes += ref.size;
  if (!name.includes('/')) {
    if (name !== 'player-sources') await edition.registry(name);
    continue;
  }
  const raw = await edition.resource(name);
  if (!name.startsWith('routes/')) continue;
  indexes.set('objects/' + ref.sha256 + '.bin', raw);
  for (const [id, entry] of Object.entries(JSON.parse(raw))) {
    const original = originals.get(id);
    assert(original, id);
    assert.equal(entry.sha256, original.sha256, id);
    assert.equal(entry.size, original.bytes, id);
    originals.delete(id);
    const key = entry.pack.sha256;
    if (!packs.has(key)) packs.set(key, []);
    packs.get(key).push({ id, ...entry });
    expected.add(key + '.bin');
  }
}
assert.equal(originals.size, 0);
assert.equal(statistics.packs, packs.size);
for (const root of roots) {
  assert.deepEqual((await readdir(root)).sort(), ['manifest.json', 'objects']);
  assert((await lstat(join(root, 'objects'))).isDirectory(), 'Linked object directory');
  checkUniqueKeys(await readdir(join(root, 'objects')), expected, 'asset');
}

let originalBytes = 0, packedBytes = 0, largest = 0, oversized = 0, routes = 0;
for (const [key, rows] of packs) {
  const bytes = await compare('objects/' + key + '.bin');
  const { origin, unpacked } = rows[0];
  if (unpacked > statistics.target) {
    assert.equal(rows.length, 1, key);
    oversized++;
  }
  packedBytes += bytes.length;
  largest = Math.max(largest, bytes.length);
  let position = 0;
  for (const row of rows.sort((a, b) => a.offset - b.offset)) {
    assert.equal(row.origin, origin, row.id);
    assert.equal(row.offset, position, row.id);
    assert.equal(row.unpacked, unpacked, row.id);
    await edition.route(row.id, origin);
    position += row.size;
    if (++routes % 5000 === 0) console.error('Verified', routes);
  }
  assert.equal(position, unpacked, key);
  originalBytes += position;
}
for (const name of expected) {
  if (!packs.has(name.slice(0, -4))) await compare('objects/' + name);
}
assert.deepEqual({ routes, packs: packs.size, originalBytes, compressedBytes: packedBytes,
  largestPack: largest, oversizedWalks: oversized, target: statistics.target }, statistics);
console.log(JSON.stringify({ version: edition.version, inventoryHash, launchItems, verified: routes, files: expected.size + 1,
  builds: roots.length, catalog, resourceBytes, totalBytes: manifest.length + resourceBytes + packedBytes, ...statistics }, null, 2));
