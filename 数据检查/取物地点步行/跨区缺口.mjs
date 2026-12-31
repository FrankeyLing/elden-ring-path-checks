import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {writeFile} from 'node:fs/promises';
import {openFootpaths} from '@elden-ring-path/program/journey';
import {openTrial} from '../../辅助/试装.mjs';
import {corridors, groupBarriers, pickupReturns, regions} from './区域.mjs';
import {inspectFrontiers} from './相邻轨迹.mjs';

const {positionals, values: {terrain}} = parseArgs({
  allowPositionals: true, options: {terrain: {type: 'string'}},
});
assert([undefined, 'intact', 'crater'].includes(terrain), 'Expected intact or crater');
const [pack, pin, output, metres] = positionals;
const radius = metres === undefined ? undefined : Number(metres);
assert(pack && pin && output && positionals.length <= 4, 'Expected PACK MANIFEST_SHA256 REPORT [METRES] [--terrain intact|crater]');
assert(radius === undefined || Number.isSafeInteger(radius) && radius > 0, 'Expected a positive radius in metres');
const edition = await openTrial(pack, pin, {audience: 'public'});
const catalog = await edition.registry('catalog');
const book = await edition.registry('grace-walks');
const report = {version: edition.version, terrain: terrain ?? 'default', fulfilled: [], planes: {}};
const mapped = catalog.graces.filter(g => g.position);
const sites = catalog.sources.flatMap(source => source.sites);

for (const layer of ['M00', 'M01', 'M10']) {
  const world = layer === 'M00' ? terrain : undefined;
  const net = await openFootpaths(edition, layer, world);
  const graces = new Set(mapped.filter(g => g.position.layer === layer).map(g => g.id));
  const places = new Map(sites.filter(s => s.position.layer === layer).map(s => [s.siteId, s]));
  const baseline = regions(net, graces, places);
  const {observed, local, backbone, simulate} = baseline;
  // Open only declared conditions in a separate control, leaving terrain and directions unchanged.
  // 对照组单独满足路段登记的条件，保持同一份地形和行进方向。
  const flags = new Set();
  for (const road of net.roads()) for (const flag of road.conditions ?? []) flags.add(flag);
  const control = regions(net, graces, places, flags);
  const conditional = control.observed.reachable - observed.reachable;
  assert(conditional >= 0);
  const candidates = corridors(book.waypoints, graces);
  const directions = simulate(candidates);
  // Re-rank the same candidates after separating gates. A route through a boss arena can change the order.
  // 剔除门禁造成的缺口后重新排序。经过首领战场的通路可能改变排查顺序。
  const alternate = control.simulate(candidates);
  const covered = alternate.total - control.observed.reachable;
  const remaining = control.missing.betweenGraces - covered;
  assert(covered >= 0 && remaining >= 0);
  const {boundaries, components, pickupAccess} = control.observed;
  const returns = pickupReturns(net, places, book.restrictions.terrain, world, baseline, control);
  returns.barriers = await groupBarriers(edition, returns, book.restrictions.terrain);
  const diagnosis = {returns, conditions: [...flags].sort(), conditional, ...control.missing,
    boundaries, components, pickupAccess, corridors: {covered, remaining, plan: alternate.plan}};
  if (radius !== undefined) {
    diagnosis.frontiers = await inspectFrontiers(edition, net, control.frontiers(candidates), radius);
  }
  report.planes[layer] = {observed, diagnosis, hypothetical: {local, backbone, directions}};
  console.log(layer, observed.locations, observed.components.length, directions.plan.length);
}
await writeFile(output, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
