import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {digest} from '@elden-ring-path/program/release';
import {openTrial} from '../../辅助/试装.mjs';
import {routeInventory} from '../../辅助/路线清单.mjs';
import {actionIndex} from './动作索引.mjs';

const [pack, pin, inventory, inventoryHash, source, output] = process.argv.slice(2);
assert(output && process.argv.length === 8, 'Expected PACK PIN INVENTORY INVENTORY_HASH SOURCE OUTPUT');
const edition = await openTrial(pack, pin, {audience: 'public'});
const catalog = await edition.registry('catalog');
const originals = await routeInventory(inventory, inventoryHash);
const index = actionIndex();
const pending = catalog.sources.flatMap(row => row.sites).filter(s => s.access.level === 'recorded');
for (const [id, sites] of Map.groupBy(pending, s => s.access.routeId)) {
  assert.match(id, /^walk-[a-f0-9]+$/);
  const row = originals.get(id);
  assert(row && row.path === 'data/route-' + id + '.json', id);
  const bytes = await readFile(join(source, row.path));
  assert.equal(bytes.length, row.bytes, id);
  assert.equal(await digest(bytes), row.sha256, id);
  const trace = JSON.parse(bytes);
  assert.equal(trace.id, id);
  assert.equal(trace.version, catalog.snapshotId, id);
  const layer = sites[0].position.layer;
  assert(sites.every(s => s.position.layer === layer && s.access.origin === trace.origin), id);
  index.add(trace, layer, sites.map(s => s.siteId));
}
const report = index.report();
assert.equal(report.summary.sites, pending.length);
await writeFile(output, JSON.stringify({version: edition.version, inventoryHash, ...report}) + '\n', {flag: 'wx'});
console.log(report.summary);
