import {checkUniqueKeys} from '../../../辅助/逐项核对.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {digest} from '@elden-ring-path/program/release';
import {openTrial} from '../../../辅助/试装.mjs';
import {checkTrace, traceEvidence} from '../../../试装/静态包/玩家内容.mjs';

const [root, manifest, cases, checksum, option, full, fullHash] = process.argv.slice(2);
assert(process.argv.length === 6 || (process.argv.length === 9 && option === '--against' && full && fullHash),
  'Expected PACK MANIFEST_SHA256 CASES CASES_SHA256 [--against FULL_PACK FULL_SHA256]');
const raw = await readFile(cases);
assert.equal(await digest(raw), checksum);
const input = JSON.parse(raw);
assert.equal(input.schema, 'walk-selectors@1');
assert.equal(input.cases.length, 373);
const selection = new Set(input.cases.flatMap(row => row.routes));
const links = new Set(input.cases.flatMap(row => row.targets.map(v => JSON.stringify(v))));
assert.equal(selection.size, input.review ? 10897 : 1256);
assert.equal(links.size, 71);

const edition = await openTrial(root, manifest);
const reference = full ? await openTrial(full, fullHash, {reference: true}) : edition;
for (const field of ['snapshotId', 'rulesVersion']) assert.equal(edition.version[field], reference.version[field]);
const evidence = full ? await traceEvidence(reference, edition) : undefined;
const [walk, book] = await Promise.all([reference.registry('walk-index'), reference.registry('player-sources')]);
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

// These three partial walks are excluded by the approved acquisition ledger.
// 逐件证据排除了调香师的隐藏洞窟、宁姆格福神授塔和瑟利亚结晶坑道的三个未完整核实地点。
const withheld = new Set(['walk-495c678af6e32f', 'walk-b9d96e2e0d72ea', 'walk-feea1228faab10']);
if (input.review) {
  assert.match(input.review.sha256, /^[0-9a-f]{64}$/);
  const reviewed = new Set(input.review.withheld);
  assert.equal(reviewed.size, 176);
  assert.equal(reviewed.size, input.review.withheld.length);
  for (const id of withheld) assert(reviewed.has(id), id);
  for (const id of reviewed) {
    assert(selection.has(id), id);
    withheld.add(id);
  }
}
// Different shop stages and conversations can lead to the same physical position.
// 不同商店阶段或对话可以共用一条路线，必须保留各自的地点与来源。
const visible = new Set();
const offers = new Map();
if (full) {
  const catalog = await edition.registry('catalog');
  for (const {sourceId, sites: locations} of catalog.sources) {
    for (const {siteId, access} of locations) {
      if (!selection.has(access.routeId)) continue;
      assert.equal(sites[siteId], access.routeId, siteId);
      assert(book.sources[sourceId].sites.includes(siteId), siteId);
      assert.equal(routes[access.routeId][0], access.origin, siteId);
      visible.add(access.routeId);
      assert(!offers.has(siteId), siteId);
      offers.set(siteId, sourceId);
    }
  }
  for (const id of withheld) assert(walk.partialRoutes[id], id);
  checkUniqueKeys(visible.keys(), [...selection].filter(id => routes[id] && !withheld.has(id)), 'visible walks');
}

for (const link of links) {
  const [id, site, source] = JSON.parse(link);
  assert(selection.has(id), id);
  assert(book.sources[source].sites.includes(site), link);
  if (absent.includes(id)) assert.equal(walk.archivedPlacements[site].source, source);
  else {
    assert.equal(sites[site], id, link);
    if (full) assert.equal(offers.get(site), source, link);
  }
}

const ordered = [...selection].filter(id => routes[id]).sort((a, b) => routes[a][0].localeCompare(routes[b][0]));
let steps = 0, playerSteps = 0;
for (const id of ordered) {
  const origin = routes[id][0];
  const route = await reference.route(id, origin);
  if (full && withheld.has(id)) {
    await assert.rejects(edition.route(id, origin), {code: 'missing', message: id});
  } else if (full) {
    const current = await edition.route(id, origin);
    checkTrace(current, route, evidence);
    playerSteps += current.guide.steps.length;
  }
  assert(route.guide.steps.length > 0, id);
  for (const [section, point, , label] of route.guide.steps) {
    assert(route.parts[section]?.points[point], id);
    assert(typeof label === 'string' && label.trim(), id);
    steps++;
  }
}
const covered = input.cases.filter(row => row.routes.length).map(row => row.path);
console.log(JSON.stringify({schema: 'walk-replay@1', version: edition.version, selectors: checksum,
  inventory: input.inventory, review: input.review?.sha256, tests: input.cases.length, checked: covered.length, verified: ordered.length,
  projection: full ? {reference: reference.version, walks: visible.size, locations: offers.size,
    steps: playerSteps, withheld: [...withheld]} : undefined,
  steps, links: links.size, absent, covered}, null, 2));
