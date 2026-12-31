import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openFootpaths} from '@elden-ring-path/program/journey';
import {openTrial} from '../../辅助/试装.mjs';
import {corridors, regions} from './区域.mjs';

const [pack, pin, output] = process.argv.slice(2);
assert(pack && pin && output && process.argv.length === 5, 'Expected PACK MANIFEST_SHA256 REPORT');
const edition = await openTrial(pack, pin, {audience: 'public'});
const catalog = await edition.registry('catalog');
const book = await edition.registry('grace-walks');
const report = {version: edition.version, terrain: 'default', fulfilled: [], planes: {}};
const mapped = catalog.graces.filter(g => g.position);
const sites = catalog.sources.flatMap(source => source.sites);

for (const layer of ['M00', 'M01', 'M10']) {
  const net = await openFootpaths(edition, layer);
  const graces = new Set(mapped.filter(g => g.position.layer === layer).map(g => g.id));
  const places = new Map(sites.filter(s => s.position.layer === layer).map(s => [s.siteId, s]));
  const {observed, local, backbone, simulate} = regions(net, graces, places);
  // Open only declared conditions in a separate control, leaving terrain and directions unchanged.
  // 对照组单独满足路段登记的条件，保持同一份地形和行进方向。
  const flags = new Set();
  for (const road of net.roads()) for (const flag of road.conditions ?? []) flags.add(flag);
  const control = regions(net, graces, places, flags);
  const conditional = control.observed.reachable - observed.reachable;
  assert(conditional >= 0);
  const diagnosis = {conditions: [...flags].sort(), conditional, ...control.missing};
  const candidates = corridors(book.waypoints, graces);
  const directions = simulate(candidates);
  report.planes[layer] = {observed, diagnosis, hypothetical: {local, backbone, directions}};
  console.log(layer, observed.locations, observed.components.length, directions.plan.length);
}
await writeFile(output, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
