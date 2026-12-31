import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {openTrial} from '../../辅助/试装.mjs';
import {source} from '../../源码.mjs';
import {closure} from './闭包.mjs';

const {values: {all}, positionals} = parseArgs({allowPositionals: true, options: {all: {type: 'boolean'}}});
const [pack, pin, output, previous, previousPin] = positionals;
assert([3, 5].includes(positionals.length), 'Expected PACK MANIFEST_SHA256 REPORT [PREVIOUS_PACK PREVIOUS_SHA256]');
const edition = await openTrial(pack, pin, {audience: 'public'});
const prior = previous && await openTrial(previous, previousPin, {previousPlayer: true, audience: 'public'});
const old = prior && await prior.registry('grace-walks');
const affected = new Set(old?.restrictions.oneWay);
const meta = JSON.parse(await readFile(source('core/package.json'), 'utf8'));
assert.equal(meta.version, edition.version.programVersion, 'Wrong source version');

const {createCatalog} = await import(source('core/dist/catalog/index.js'));
const {graceNetwork, openFootpaths} = await import(source('core/dist/journey/index.js'));
const {directoryFor} = await import(source('player/platform/directory.js'));
const {onward} = await import(source('player/platform/onward.js'));
const data = await edition.registry('catalog'), guide = await edition.registry('player-guide');
const book = await edition.registry('grace-walks');
const catalog = createCatalog(data, edition.version.snapshotId, edition.audience);
const directory = directoryFor(catalog, data.sources);
const network = graceNetwork(book, edition.version, Object.keys(guide.graces), guide.travelPolicy ?? null).forCycle([]);
const context = {edition, network, graces: data.graces, directory, catalog, assets: guide.assets};
const report = {version: edition.version, previous: prior?.version, all: !!all, planes: []};

// A single pickup can load fewer trails than the full graph. Compare the two
// answers at the original grace, including sites that have just gained a return.
// 单点规划只读取相关轨迹。逐处核对能否走回原赐福，也要复查刚补上返程的旧单向路线。
for (const layer of ['M00', 'M01', 'M10']) {
  const plane = await openFootpaths(edition, layer);
  const graph = closure(new Set(plane.endpoints()), plane.roads());
  const sites = data.sources.flatMap(s => s.sites).filter(({position, access}) =>
    position.layer === layer && (access.level === 'walk' || access.level === 'local') &&
    (all || network.mayDivert(access.routeId) || affected.has(access.routeId)));
  const byRoute = Map.groupBy(sites, s => s.access.routeId);
  const stats = {layer, total: sites.length, reached: 0, blocked: 0, unavailable: 0, mismatch: []};
  for await (const route of edition.routeOrder(byRoute.keys())) {
    for (const {siteId, access: {origin}} of byRoute.get(route)) {
      if (network.unavailable(origin, route)) {
        stats.unavailable++;
        continue;
      }
      const expected = graph.group.has(siteId) && graph.descendants(graph.group.get(siteId)).has(graph.group.get(origin));
      const plan = await onward(context, {item: catalog.grace(origin)}, {fromSite: siteId, opened: []});
      const reached = plan.state === 'march';
      if (reached) stats.reached++;
      else stats.blocked++;
      if (expected !== reached) stats.mismatch.push({siteId, route, origin, expected, state: plan.state});
    }
  }
  assert.equal(stats.total, stats.reached + stats.blocked + stats.unavailable);
  report.planes.push(stats);
  console.log(layer, stats.total, stats.reached, stats.blocked, stats.unavailable, stats.mismatch.length);
}
await writeFile(output, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
assert(report.planes.every(p => !p.mismatch.length), 'Pickup returns disagree with the player planner');
