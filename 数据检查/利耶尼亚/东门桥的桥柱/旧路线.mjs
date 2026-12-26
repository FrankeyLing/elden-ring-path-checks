import {checkUniqueKeys} from '../../../辅助/逐项核对.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {digest} from '@elden-ring-path/program/release';
import {openTrial} from '../../../辅助/试装.mjs';

const [root, manifest, cases, checksum] = process.argv.slice(2);
assert(process.argv.length === 6, 'Expected PACK MANIFEST_SHA256 CASES CASES_SHA256');
const raw = await readFile(cases);
assert.equal(await digest(raw), checksum);
const input = JSON.parse(raw);
assert.equal(input.schema, 'walk-selectors@1');
assert.equal(input.cases.length, 373);
const selection = new Set(input.cases.flatMap(row => row.routes));
const links = new Set(input.cases.flatMap(row => row.targets.map(v => JSON.stringify(v))));
assert.equal(selection.size, 1256);
assert.equal(links.size, 71);

const edition = await openTrial(root, manifest);
const [walk, book] = await Promise.all([edition.registry('walk-index'), edition.registry('player-sources')]);
const routes = {...walk.routes, ...walk.partialRoutes};
const sites = {...walk.sites, ...walk.partialSites};
assert.equal(Object.keys(routes).length, Object.keys(walk.routes).length + Object.keys(walk.partialRoutes).length);
assert.equal(Object.keys(sites).length, Object.keys(walk.sites).length + Object.keys(walk.partialSites).length);
checkUniqueKeys(Object.keys(routes), Object.values(sites), 'route');

// Two blocked placements and a replaced start occur explicitly in the original tests.
// 旧测试明确保留了两处受阻地点及一条已经换过起点的路线。
function archived(id, site, reason) {
  assert(selection.has(id));
  assert(!routes[id] && !sites[site]);
  assert.equal(walk.archivedPlacements[site].reason, reason);
  assert.equal(walk.archivedPlacements[site].walk, null);
  assert.equal(walk.blocked[site], 'off_mesh');
}
archived('walk-0abc7c844e69ac', 'site-d1fffb075d92d9e94c4f', 'barrier');
archived('walk-31ed36c637e952', 'site-307bfc832bee25ad2813', 'vessel');
assert.equal(sites['site-0a7ba0e63ab9b8c01aef'], 'walk-503097a25dd4cc');
assert.equal(routes['walk-bad6903a2bd555'][0], 'grace_shadow_keep_tree_worship_sanctum');
assert.equal(walk.transfer['walk-bad6903a2bd555'], 'recorded');
const absent = [...selection].filter(id => !routes[id]).sort();
assert.deepEqual(absent, ['walk-0abc7c844e69ac', 'walk-299af23e4a0e7e', 'walk-31ed36c637e952']);

for (const link of links) {
  const [id, site, source] = JSON.parse(link);
  assert(selection.has(id), id);
  assert(book.sources[source].sites.includes(site), link);
  if (absent.includes(id)) assert.equal(walk.archivedPlacements[site].source, source);
  else assert.equal(sites[site], id, link);
}

const ordered = [...selection].filter(id => routes[id]).sort((a, b) => routes[a][0].localeCompare(routes[b][0]));
let steps = 0;
for (const id of ordered) {
  const route = await edition.route(id, routes[id][0]);
  assert(route.guide.steps.length > 0, id);
  for (const [section, point, , label] of route.guide.steps) {
    assert(route.parts[section]?.points[point], id);
    assert(typeof label === 'string' && label.trim(), id);
    steps++;
  }
}
const covered = input.cases.filter(row => row.routes.length).map(row => row.path);
console.log(JSON.stringify({schema: 'walk-replay@1', version: edition.version, selectors: checksum,
  inventory: input.inventory, tests: input.cases.length, checked: covered.length, verified: ordered.length,
  steps, links: links.size, absent, covered}, null, 2));
