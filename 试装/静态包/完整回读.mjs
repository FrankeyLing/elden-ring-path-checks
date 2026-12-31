import {hasMixedRoutes, hasRestoredGraces} from '../版本.mjs';
import assert from 'node:assert/strict';
import {readFile, readdir, realpath, lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {digest} from '@elden-ring-path/program/release';
import {openTrial} from '../../辅助/试装.mjs';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';
import {checkItems} from '../../数据检查/首发目录/物品编号.mjs';
import {walkJunctions} from './实线接缝.mjs';
import {measuredPassages} from './地图校准.mjs';
import {approvedApproaches, approvedPassages, checkPassageTrace, checkProjection, checkTrace, reliefReview, traceEvidence} from './玩家内容.mjs';

const args = process.argv.slice(2);
const published = args[0] === '--public';
if (published) args.shift();
assert(args.length >= 5 && args.every(Boolean),
  'Expected PACK SECOND_PACK|--single INVENTORY INVENTORY_SHA256 MANIFEST_SHA256 [CATALOG_SHA256 ...]');
const [first, other, inventory, inventoryHash, manifestHash, catalogHash, ...pending] = args;
const checksum = /^[a-f0-9]{64}$/;
for (const hash of args.slice(3, 6)) assert.match(hash, checksum);

// Each version adds a complete review to the preceding command. Reject gaps or incomplete pairs.
// 新版在上一版命令末尾追加整项复核。跳过中间步骤或漏掉摘要都会报错。
function take(option, files = 1) {
  if (!pending.length) return [];
  assert.equal(pending.shift(), option, 'Expected ' + option);
  const values = pending.splice(0, files + 1);
  assert.equal(values.length, files + 1, option + ' requires files and a digest');
  assert.match(values.at(-1), checksum, option);
  return values;
}
const [reference, referenceHash] = take('--against');
const [categoryFile, categoryHash] = take('--categories');
const [before, after, reviewHash] = take('--bell-review', 2);
const [consequenceFile, consequenceHash] = take('--consequences');
const [grantsFile, grantsHash] = take('--shared-grants');
const [graceFile, graceNotesHash] = take('--grace-notes');
const [rewardFile, rewardNamesHash] = take('--reward-names');
assert.equal(pending.length, 0, 'Unexpected review arguments');
assert.equal(Boolean(graceFile), Boolean(rewardFile), 'Supply both --grace-notes and --reward-names');

async function readTable(file, hash, label) {
  if (file === undefined) return;
  const bytes = await readFile(file);
  assert.equal(await digest(bytes), hash, label + ' table digest');
  const table = JSON.parse(bytes);
  assert(table && typeof table === 'object' && !Array.isArray(table), label);
  return table;
}
const consequences = await readTable(consequenceFile, consequenceHash, 'Consequence');
const grants = await readTable(grantsFile, grantsHash, 'Shared grants');
const graceNotes = await readTable(graceFile, graceNotesHash, 'Grace notes');
const rewardNames = await readTable(rewardFile, rewardNamesHash, 'Reward names');
if (published) assert(reference && catalogHash && rewardNames, 'Public review requires the full reference and all review tables');
const roots = other === '--single' ? [first] : [first, other];
const inputs = reference ? [...roots, reference] : roots;
const directories = new Set();
for (const root of inputs) {
  assert((await lstat(root)).isDirectory(), 'Linked pack directory');
  assert((await lstat(join(root, 'objects'))).isDirectory(), 'Linked object directory');
  directories.add(await realpath(root));
}
assert.equal(directories.size, inputs.length, 'Use independent builds');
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
  const paths = roots.map(root => join(root, path));
  const [left, right] = await Promise.all(paths.map(p => lstat(p, {bigint: true})));
  assert(left.isFile(), path);
  if (!right) return readFile(paths[0]);
  assert(right.isFile(), path);
  assert(left.dev !== right.dev || left.ino !== right.ino, 'Shared file: ' + path);
  const [a, b] = await Promise.all(paths.map(p => readFile(p)));
  assert(a.equals(b), path);
  return a;
}

// Both editions go through the installed reader. Cache only uncompressed index bytes.
// 两种版本都调用已安装的读取器。磁盘适配器只缓存未压缩的索引字节。
async function openPack(root, hash, bytes, projected) {
  const indexes = new Map();
  const audience = published && projected ? 'public' : 'internal';
  const edition = await openTrial(root, hash, {reference: root === reference, bytes, indexes, audience});
  const manifest = JSON.parse(bytes);
  assert.equal(manifest.projection, projected ? 'player' : undefined, 'A player pack requires --against');
  const fragments = projected ? approvedApproaches(manifest) : new Map();
  const passages = projected ? approvedPassages(manifest) : new Map();
  if (projected && hasRestoredGraces(manifest.programVersion)) {
    await measuredPassages(edition, originals, passages);
  }
  const entries = new Map();
  for (const [name, ref] of Object.entries(manifest.resources)) {
    if (!name.startsWith('routes/')) continue;
    const raw = await edition.resource(name);
    if (!ref.codec) indexes.set('objects/' + ref.sha256 + '.bin', raw);
    for (const [id, row] of Object.entries(JSON.parse(Buffer.from(raw)))) {
      assert(!entries.has(id), 'Duplicate route: ' + id);
      const original = originals.get(id);
      const approval = passages.get(id) ?? fragments.get(id);
      if (approval) {
        assert(!original, 'Passage replaces original route: ' + id);
        assert.equal(row.sha256, approval.sha256, id);
        assert.equal(row.origin, approval.from, id);
      } else assert(original, id);
      if (!projected) {
        assert.equal(row.sha256, original.sha256, id);
        assert.equal(row.size, original.bytes, id);
      }
      entries.set(id, {...row, id, prefix: name.slice(-2)});
    }
  }
  for (const key of passages.keys()) assert(entries.has(key), 'Missing approved passage: ' + key);
  if (!projected) assert.equal(entries.size, originals.size);
  assert.equal(entries.size, manifest.statistics.routes);
  return {manifest, edition, entries, passages, fragments, pickups: new Map()};
}

const rawManifest = await compare('manifest.json');
const candidate = await openPack(first, manifestHash, rawManifest, Boolean(reference));
const {edition, manifest: {resources, statistics}} = candidate;
const expected = new Set(Object.values(resources).map(ref => ref.sha256 + '.bin'));
let baseline, projection, launchItems;
if (reference) {
  baseline = await openPack(reference, referenceHash, await readFile(join(reference, 'manifest.json')), false);
  const table = await readTable(categoryFile, categoryHash, 'Category');
  const review = reviewHash && {before, after, hash: reviewHash};
  const counts = await checkProjection(candidate, baseline, table, review, consequences, grants, graceNotes, rewardNames);
  projection = {reference: baseline.edition.version, categoryHash, reviewHash, consequenceHash,
    sharedHash: grantsHash, graceNotesHash, rewardNamesHash, ...counts};
  launchItems = counts.launchItems;
} else {
  launchItems = await checkItems(await edition.registry('player-sources'));
}

let catalog;
if (catalogHash) {
  const bytes = await edition.resource('catalog');
  assert.equal(await digest(bytes), catalogHash, 'Catalog differs from its independent projection');
  catalog = {sha256: catalogHash, stored: resources.catalog.size, unpacked: bytes.length};
}
let resourceBytes = 0;
for (const [name, ref] of Object.entries(resources)) {
  resourceBytes += ref.size;
  if (name.startsWith('routes/')) continue;
  if (!name.includes('/')) {
    if (name !== 'player-sources') await edition.registry(name);
  } else if (!baseline) {
    await edition.resource(name);
  }
}
const evidence = baseline ? await traceEvidence(baseline.edition, edition) : undefined;
if (candidate.passages.size) evidence.graces = (await edition.registry('player-guide')).graces;
const walks = baseline && hasMixedRoutes(edition.version.programVersion, 80)
  ? await edition.registry('grace-walks') : undefined;
const junctions = walks && walkJunctions(walks);
const elevations = walks && hasMixedRoutes(edition.version.programVersion, 84) ? reliefReview(walks, edition.version.programVersion) : undefined;
const packs = new Map();
for (const entry of candidate.entries.values()) {
  const key = entry.pack.sha256;
  if (!packs.has(key)) packs.set(key, []);
  packs.get(key).push(entry);
  expected.add(key + '.bin');
}
assert.equal(statistics.packs, packs.size);
for (const root of roots) {
  assert.deepEqual((await readdir(root)).sort(), ['manifest.json', 'objects']);
  checkUniqueKeys(await readdir(join(root, 'objects')), expected, 'asset');
}

let originalBytes = 0, packedBytes = 0, largest = 0, oversized = 0, routes = 0;
const reviewed = {routes: 0, rebuilt: 0, jumps: 0, seams: 0};
for (const field of ['ladders', 'descents', 'preserved', 'detours']) {
  if (projection?.pickups?.[field] !== undefined) reviewed[field] = 0;
}
for (const [key, rows] of packs) {
  const bytes = await compare('objects/' + key + '.bin');
  const {origin, unpacked} = rows[0];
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
    assert.equal(row.pack.size, bytes.length, row.id);
    const walk = await edition.route(row.id, origin);
    junctions?.add(walk);
    const approval = candidate.passages.get(row.id);
    const previous = approval ? checkPassageTrace(walk, approval, evidence) : undefined;
    elevations?.add(walk, previous);
    if (!approval && baseline && !candidate.fragments.has(row.id)) {
      const source = await baseline.edition.route(row.id, origin);
      const counts = checkTrace(walk, source, evidence, candidate.pickups.get(row.id));
      if (counts) {
        reviewed.routes++;
        for (const [key, value] of Object.entries(counts)) {
          assert(Object.hasOwn(reviewed, key), 'Unapproved pickup count: ' + key);
          reviewed[key] += value;
        }
      }
    }
    position += row.size;
    if (++routes % 5000 === 0) console.error('Verified', routes);
  }
  assert.equal(position, unpacked, key);
  originalBytes += position;
}
const joins = junctions?.verify();
const relief = await elevations?.verify();
if (projection?.pickups) {
  for (const [key, count] of Object.entries(reviewed)) assert.equal(count, projection.pickups[key], key);
}
for (const name of expected) {
  if (!packs.has(name.slice(0, -4))) await compare('objects/' + name);
}
assert.deepEqual({routes, packs: packs.size, originalBytes, compressedBytes: packedBytes,
  largestPack: largest, oversizedWalks: oversized, target: statistics.target}, statistics);
// Recheck the whole object set between the full read and the last packaging step.
// 从全量回读到封装成品之间，用这份摘要复核所有对象，包含未直接列在清单中的路线分包。
const objectsHash = await digest(new TextEncoder().encode([...expected].sort().join('\n')));
console.log(JSON.stringify({version: edition.version, inventoryHash, objectsHash, launchItems, verified: routes,
  files: expected.size + 1, junctions: joins, relief,
  builds: roots.length, catalog, projection, resourceBytes, totalBytes: rawManifest.length + resourceBytes + packedBytes,
  ...statistics}, null, 2));
