import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openTrial} from '../../辅助/试装.mjs';
import {openCatalog} from '@elden-ring-path/program/catalog';
import {graceNetwork, loadPath, planPickup, readLeg} from '@elden-ring-path/program/journey';
import {classify} from './行程分类.mjs';
import {checkpoint, checkpointRoutes} from '../取物地点步行/检查站铁门.mjs';
import {programVersion} from '../../辅助/程序包.mjs';
import {hasMixedRoutes, hasWaypoints} from '../../试装/版本.mjs';
import {bridgeGates, checkTravel, checkWaypoints, laterGates, shadowKeepGate} from './途经地点.mjs';
import {cave, caveReference, tripsFor} from './龙墓洞窟.mjs';
import {checkExits} from './洞口与升降机.mjs';
import {checkCapitalCycles} from './王城时期.mjs';

const [pack, sha256, output] = process.argv.slice(2);
assert(pack && output && /^[0-9a-f]{64}$/.test(sha256), 'Expected PACK MANIFEST_SHA256 REPORT');
const edition = await openTrial(pack, sha256, {audience: 'public'});
const {version} = edition;
assert.equal(version.manifest, sha256);
const [places, catalog, guide, book] = await Promise.all([openCatalog(edition),
  ...['catalog', 'player-guide', 'grace-walks'].map(key => edition.registry(key))]);
const graph = graceNetwork(book, version, Object.keys(guide.graces), guide.travelPolicy);
assert.equal(book.waypoints !== undefined, hasWaypoints(programVersion), 'waypoint edition');
const {gates = {}, terrain = {}, returns = {}} = book.restrictions ?? {};
const seals = new Set(Object.values(gates).flat());
const mapped = catalog.graces.filter(g => g.position);
const ids = mapped.map(g => g.id);
const index = new Map(ids.map((id, i) => [id, i]));
const sites = catalog.sources.flatMap(source => source.sites.map(({siteId, position, access, eligibleItems}) =>
  ({id: siteId, layer: position.layer, items: eligibleItems ?? source.items, ...access})));
assert.equal(new Set(sites.map(s => s.id)).size, sites.length);
assert(sites.every(s => index.has(s.origin) && s.items.length && ['walk', 'recorded', 'here', 'local'].includes(s.level)));
const planes = {surface: ['M00'], underground: ['M01'], shadow: ['M10']};
const layers = {...planes, main: [...planes.surface, ...planes.underground]};
assert.deepEqual(new Set(mapped.map(g => g.position.layer)), new Set(Object.values(planes).flat()));
const ratio = (n, total) => ({n, total, percent: total ? Number((n * 100 / total).toFixed(5)) : null});
const budget = 300000;
const byGrace = Map.groupBy(sites, site => site.origin);

// A group shares the same missing destinations. Keep direction and every isolated origin.
// 缺少相同终点的起点可以合并列出。保留方向和全部孤立的起点。
function missingWalks(dist, layer, coverage) {
  const nodes = mapped.flatMap((g, i) => g.position.layer === layer ? [i] : []);
  const groups = new Map();
  for (const i of nodes) {
    const targets = nodes.filter(j => !Number.isFinite(dist[i][j]));
    if (!targets.length) continue;
    const key = targets.join(',');
    if (!groups.has(key)) groups.set(key, {origins: [], destinations: targets.map(j => ids[j])});
    groups.get(key).origins.push(ids[i]);
  }
  const missing = [...groups.values()];
  const count = missing.reduce((n, group) => n + group.origins.length * group.destinations.length, 0);
  assert.equal(count + coverage.pairs.n, coverage.pairs.total);
  return {count, missing};
}

// Map proximity selects cases only. A cliff or a different floor may separate adjacent pins.
// 平面距离只用于抽样，地图上相邻的标记之间可能隔着悬崖或楼层。
function neighbours() {
  const counts = [{}, {}, {}];
  const records = [];
  for (const {id: from, position: {layer, point: [x, y]}} of mapped) {
    const nearby = mapped.filter(g => g.id !== from && g.position.layer === layer)
      .map(({id, position: {point: [u, v]}}) => ({id, gap: Math.hypot(u - x, v - y)}))
      .sort((a, b) => a.gap - b.gap || a.id.localeCompare(b.id)).slice(0, counts.length);
    for (const [i, {id: to}] of nearby.entries()) {
      const result = graph.inspect(from, to, budget);
      assert.notEqual(result.state, 'budget', from + ' → ' + to);
      const {status} = classify(result);
      counts[i][status] = (counts[i][status] ?? 0) + 1;
      records.push({from, to, rank: i + 1, status, meters: result.meters});
    }
  }
  return {counts, records};
}

function pickup(site, item, origin, world, fulfilled) {
  const {target} = places.getBySite(item, site.id);
  const facts = {version: version.rulesVersion, keys: 0, lit: new Set(), fulfilled};
  const query = {version, origin, target, sequence: 0, revision: null, preference: 'balanced'};
  const {walk} = planPickup(query, edition, places, graph, {facts, budget, world}).answers;
  return {target, walk};
}

// An independent all-pairs matrix checks both public search directions on the same directed records.
// 根据发布清单独立构造有向距离矩阵，逐对比对正向寻路和反查起点的结果。
function distances(world, allowed) {
  const rows = ids.map((_, i) => {
    const row = new Float64Array(ids.length).fill(Infinity);
    row[i] = 0;
    return row;
  });
  const direct = ids.map(() => new Map());
  const link = (id, from, to, meters) => {
    const a = index.get(from), b = index.get(to);
    assert.equal(mapped[a].position.layer, mapped[b].position.layer);
    if (!allowed(id)) return;
    rows[a][b] = Math.min(rows[a][b], meters);
    direct[a].set(b, rows[a][b]);
  };
  for (const [key, [from, to, meters]] of Object.entries(book.routes)) {
    const variant = book.crater[key];
    if (variant && !world) continue;
    if (variant && world === 'crater') link(variant[0], from, to, variant[1]);
    else {
      link(key, from, to, meters);
      if (Object.hasOwn(returns, key)) link(key, to, from, returns[key]);
    }
  }
  for (const [k, via] of rows.entries()) {
    for (const row of rows) if (Number.isFinite(row[k])) {
      for (let j = 0; j < row.length; j++) row[j] = Math.min(row[j], row[k] + via[j]);
    }
  }
  return {direct, dist: rows};
}

function components(nodes, connected) {
  const remaining = new Set(nodes), sizes = [];
  for (const first of remaining) {
    remaining.delete(first);
    const queue = [first];
    for (const i of queue) for (const j of remaining) if (connected(i, j)) {
      remaining.delete(j);
      queue.push(j);
    }
    sizes.push(queue.length);
  }
  return sizes.sort((a, b) => b - a);
}

function summarize(scope, dist, direct, allowed) {
  const nodes = mapped.flatMap((g, i) => scope.includes(g.position.layer) ? [i] : []);
  const reachable = (a, b) => Number.isFinite(dist[a][b]);
  const weak = (a, b) => reachable(a, b) || reachable(b, a);
  const isolated = nodes.filter(i => !nodes.some(j => i !== j && weak(i, j))).map(i => ids[i]);
  const selected = sites.filter(s => scope.includes(s.layer));
  const items = new Set(selected.flatMap(s => s.items));
  // A walk inside a portal-only area cannot complete the trip from a grace.
  // 从赐福出发时，传送后才能走的步道不能算作全程步行。
  const byOrigin = Map.groupBy(selected.filter(s => s.level !== 'local' && allowed(s.routeId)), s => index.get(s.origin));
  let pairs = 0, walks = 0, recorded = 0, certainItems = 0, mapItems = 0;
  // A recorded approach can identify a reward without proving the last walk.
  // 记录类地点能指出奖励来源，统计连续步行时要将它们单独列出。
  for (const i of nodes) {
    const found = new Set(), confirmed = new Set();
    pairs += nodes.filter(j => i !== j && reachable(i, j)).length;
    for (const [j, group] of byOrigin) if (reachable(i, j)) for (const site of group) {
      const uncertain = site.level === 'recorded';
      if (uncertain) recorded++;
      else walks++;
      for (const item of site.items) {
        found.add(item);
        if (!uncertain) confirmed.add(item);
      }
    }
    certainItems += confirmed.size;
    mapItems += found.size;
  }
  const n = nodes.length;
  const counts = {pairs: ratio(pairs, n * (n - 1)), sites: selected.length, items: items.size,
    walkOrHere: ratio(walks, n * selected.length), recorded: ratio(recorded, n * selected.length),
    recordedOnlyItems: mapItems - certainItems, allSites: ratio(walks + recorded, n * selected.length),
    walkOrHereItems: ratio(certainItems, n * items.size), allItems: ratio(mapItems, n * items.size)};
  if (!direct) return counts;
  let directPairs = 0, improved = 0;
  for (const i of nodes) for (const [j, meters] of direct[i]) {
    directPairs++;
    if (dist[i][j] < meters) improved++;
  }
  return {graces: n, isolated, directPairs, multiOnly: pairs - directPairs, improved, ...counts,
    weak: components(nodes, weak), strong: components(nodes, (a, b) => reachable(a, b) && reachable(b, a)),
  };
}

// With every eligible grace lit, the cheapest transfer joins the shortest prefix and suffix.
// 全部可用赐福都点亮时，可将最短的出发段和抵达段用一次传送接起来。
function withTravel(dist, world, fulfilled, allowed) {
  const {rule, noDeparture, noArrival, graces} = guide.travelPolicy;
  const remove = banned => ids.flatMap((id, i) => banned.includes(id) ? [] : [i]);
  const departure = remove(noDeparture), arrival = remove(noArrival);
  const after = ids.map((_, j) => Math.min(...arrival.map(k => dist[k][j])));
  const facts = {version: version.rulesVersion, keys: 0, lit: new Set(graces), fulfilled: new Set([...fulfilled, rule])};
  const actual = ids.map((from, i) => {
    const before = Math.min(...departure.map(k => dist[i][k]));
    const {complete, costs} = graph.approaches({from, facts, preference: 'balanced', budget}, world);
    assert(complete, from);
    return ids.map((to, j) => {
      const option = costs.get(to);
      const score = option ? option.meters + option.transfers : Infinity;
      assert.equal(score, Math.min(dist[i][j], before + 1 + after[j]), from + ' → ' + to);
      return score;
    });
  });
  return {main: summarize(layers.main, actual, null, allowed), shadow: summarize(layers.shadow, actual, null, allowed)};
}

// Seed both direct and disconnected controls from the manifest so failed cases can be replayed.
// 用清单摘要确定抽样顺序，便于重复核查可达与不通两种情况。
let seed = parseInt(sha256.slice(0, 8), 16);
function drawIndex(length) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed % length;
}

// Also check paired seals and complements to catch accidental sharing between doors.
// 额外核对两两组合和互补组合，防止不同门误用同一次确认。
function checkConditions(world) {
  const groups = [[], [...seals], ...Object.values(gates)];
  for (const key of seals) {
    groups.push([key], [...seals].filter(k => k !== key));
    for (const other of seals) if (key < other) groups.push([key, other]);
  }
  const unique = new Set(groups.map(keys => JSON.stringify([...keys].sort())));
  const controlled = sites.filter(s => gates[s.routeId] || terrain[s.routeId]);
  for (const encoded of unique) {
    const fulfilled = new Set(JSON.parse(encoded));
    for (const site of controlled) {
      const {routeId, origin} = site;
      const closed = gates[routeId]?.some(key => !fulfilled.has(key));
      const changed = terrain[routeId] && terrain[routeId] !== world;
      const reason = closed ? 'seal' : changed ? 'terrain' : undefined;
      assert.equal(graph.pending(routeId, world, fulfilled), reason, routeId);
      const {walk} = pickup(site, site.items[0], origin, world, fulfilled);
      assert.equal(walk.state, reason ? 'incomplete' : 'available', routeId);
      if (reason) assert.equal(walk.reason, reason, routeId);
    }
  }
  return {groups: unique.size, sites: controlled.length, checks: unique.size * controlled.length};
}

async function verify(world, fulfilled) {
  const allowed = id => !id || ((!terrain[id] || terrain[id] === world) && (gates[id] ?? []).every(key => fulfilled.has(key)));
  const {direct, dist} = distances(world, allowed);
  const facts = {version: version.rulesVersion, keys: 0, lit: new Set(), fulfilled};
  const opts = {budget, facts, preference: 'balanced'};
  let comparisons = 0;
  for (const [i, id] of ids.entries()) {
    const forward = graph.approaches({...opts, from: id}, world);
    const reverse = graph.walkingOrigins(id, budget, world, fulfilled);
    assert(forward.complete && reverse.complete, id);
    for (const [j, other] of ids.entries()) {
      assert.equal(forward.costs.get(other)?.meters ?? Infinity, dist[i][j], id + ' → ' + other);
      assert.equal(reverse.costs.get(other)?.meters ?? Infinity, dist[j][i], other + ' → ' + id);
      comparisons++;
    }
  }
  for (const site of sites) assert.equal(!graph.pending(site.routeId, world, fulfilled), allowed(site.routeId), site.id);
  const samples = [];
  async function checkPair(a, b, expected) {
    const from = ids[a], to = ids[b];
    const result = graph.inspect(from, to, budget, world, fulfilled);
    assert.notEqual(result.state, 'budget');
    assert.equal(result.meters ?? Infinity, dist[a][b], from + ' → ' + to);
    const range = graph.walkingRange(to, true, budget, world, fulfilled);
    assert(range.complete && range.costs.has(from) === (result.state === 'available'));
    assert.equal(range.conditional.has(from), result.state === 'locked' || (result.state === 'terrain' && !result.guided));
    const sample = {from, to, state: result.state, meters: result.meters, legs: result.legs?.map(e => e.id)};
    if (expected !== undefined && hasMixedRoutes(programVersion)) {
      const legs = result.waypoints?.slice(0, -1);
      const measured = legs?.filter(leg => leg.walk).length;
      const written = legs?.filter(leg => leg.directions).length;
      assert.equal(result.state, 'blocked');
      assert.deepEqual(legs ? [measured, written] : null, expected, from + ' → ' + to);
      if (legs) {
        assert(legs.every(leg => Boolean(leg.walk) !== Boolean(leg.directions)));
        sample.guide = {measured, written, requirements: legs.flatMap(leg => leg.requires ?? [])};
      }
    }
    samples.push(sample);
    const choices = byGrace.get(to);
    if (!choices) return;
    const site = choices[drawIndex(choices.length)];
    const {target, walk} = pickup(site, site.items[drawIndex(site.items.length)], from, world, fulfilled);
    const complete = site.level !== 'local' && Number.isFinite(dist[a][b]) && allowed(site.routeId);
    if (site.level === 'local') {
      assert.equal(walk.reason, site.approach === 'unverified' ? 'missing-approach' : 'waygate', site.id);
      assert.equal(walk.alternativeOrigin, site.origin, site.id);
    }
    assert.equal(walk.state, complete ? 'available' : 'incomplete', site.id);
    sample.pickup = {target, state: walk.state};
    if (complete) {
      assert.equal(walk.reachable, site.level === 'recorded' ? null : true);
      assert.equal(walk.path.walkingMeters, dist[a][b] + site.meters);
      await loadPath(walk.path, edition);
    }
  }
  for (const layer of ['M00', 'M01', 'M10']) {
    const group = mapped.flatMap((g, i) => g.position.layer === layer ? [i] : []);
    for (const connected of [false, true]) {
      const pairs = [];
      for (const i of group) for (const j of group)
        if (i < j && Number.isFinite(Math.min(dist[i][j], dist[j][i])) === connected) pairs.push([i, j]);
      for (let n = 0; n < 8 && pairs.length; n++) {
        const [i, j] = pairs.splice(drawIndex(pairs.length), 1)[0];
        await checkPair(i, j);
        await checkPair(j, i);
      }
    }
  }
  for (const {from, to, outward, back} of tripsFor(programVersion)) {
    assert(index.has(from) && index.has(to));
    await checkPair(index.get(from), index.get(to), outward);
    await checkPair(index.get(to), index.get(from), back);
  }
  if (hasMixedRoutes(programVersion, 55)) {
    // The pickup itself is ungated. A start inside the keep still requires the outbound lift.
    // 物品所在的路段没有门禁。从幽影城内出发时，必须先确认出城的升降机已启用。
    const gate = 'grace_shadow_keep_main_gate', cross = 'grace_scadu_altus_highroad_cross';
    const site = sites.find(s => s.id === 'site-1937ed2ae8e94f2ff940');
    assert.equal(site?.origin, cross);
    assert.equal(site.routeId, 'walk-87a574f23da404');
    const {walk} = pickup(site, 'armor_perfumer_gloves', gate, world, fulfilled);
    const open = fulfilled.has(shadowKeepGate);
    assert.equal(walk.state, open ? 'available' : 'incomplete');
    const range = graph.walkingRange(cross, true, budget, world, fulfilled, site.routeId);
    assert(range.complete);
    assert.equal(range.conditional.has(gate), !open);
    assert.equal(range.costs.get(gate)?.meters, open ? 642 : undefined);
    if (open) {
      assert.equal(walk.path.walkingMeters, 1305);
      assert.deepEqual(walk.path.sections.map(s => s.conditions), [[shadowKeepGate], []]);
      await loadPath(walk.path, edition);
    }
  }
  const verifiedReturns = [];
  for (const [id, meters] of Object.entries(returns)) {
    const [to, from] = book.routes[id];
    const plan = graph.inspect(from, to, budget, world, fulfilled);
    const active = allowed(id) && (!book.crater[id] || world === 'intact');
    const used = plan.legs?.some(leg => leg.reverseOf === id) ?? false;
    if (used) assert(active, id);
    if (!active) continue;
    assert(plan.meters <= meters, id);
    const trace = await readLeg(edition, id, from, to, true);
    assert.equal(trace.guide.length, meters);
    assert(trace.guide.steps[0][4].includes(places.grace(from).name));
    assert(trace.guide.steps.at(-1)[4].includes(places.grace(to).name));
    verifiedReturns.push({id, meters, used, shortest: plan.meters});
  }
  let waypoints;
  if (book.waypoints) {
    if (hasMixedRoutes(programVersion, 78)) await checkExits({edition, graph, book, budget, world, fulfilled});
    waypoints = checkWaypoints({graph, book, mapped, direct, dist, budget, world, fulfilled, programVersion});
    const site = byGrace.get(cave.to).find(s => s.id === cave.site);
    const ref = caveReference(programVersion);
    const {walk} = pickup(site, cave.item, ref.from, world, fulfilled);
    assert.equal(walk.state, 'incomplete');
    const hint = graph.inspect(ref.from, cave.to, budget, world, fulfilled, site.routeId);
    assert.deepEqual(hint.waypoints?.map(p => p.id), ref.ids);
    if (ref.direct) {
      const direct = pickup(site, cave.item, cave.from, world, fulfilled).walk;
      assert.equal(direct.state, 'available');
      assert.equal(direct.path.walkingMeters, ref.direct.item);
      const surveyed = hasMixedRoutes(programVersion, 93);
      assert.equal(site.level, surveyed ? 'walk' : 'recorded', site.id);
      assert.equal(site.landing, undefined, site.id);
      assert.equal(direct.reachable, surveyed ? true : null, site.id);
      await loadPath(direct.path, edition);
    }
  }
  const travel = withTravel(dist, world, fulfilled, allowed);
  const coverage = Object.fromEntries(Object.entries(layers).map(([name, scope]) =>
    [name, summarize(scope, dist, direct, allowed)]));
  const gaps = Object.fromEntries(Object.entries(planes).map(([name, [layer]]) =>
    [name, missingWalks(dist, layer, coverage[name])]));
  return {comparisons, verifiedReturns, samples, waypoints, travel, coverage, gaps};
}

const report = {version, conditions: {}, mapped: ids.length, registered: catalog.graces.length, sites: sites.length,
  items: catalog.items.length, mapItems: new Set(sites.flatMap(s => s.items)).size, seals: [...seals], cases: {}};
report.unlocated = catalog.graces.filter(g => !g.position).map(g => g.id);
report.travel = checkTravel(graph, guide.travelPolicy, mapped, budget, programVersion);
report.neighbours = neighbours();
if (hasMixedRoutes(programVersion, 79)) {
  report.capital = checkCapitalCycles({book, graph, version, mapped, budget, distances, programVersion});
}
const scenarios = new Map([['', new Set()]]);
if (hasMixedRoutes(programVersion, 42)) {
  await checkpointRoutes(book, sites, programVersion);
  const former = new Set(seals);
  if (hasMixedRoutes(programVersion, 55)) {
    for (const key of laterGates(programVersion)) assert(former.delete(key), key);
    assert.equal(former.size, 48);
  } else if (hasMixedRoutes(programVersion, 51)) {
    assert.equal(former.size, 48);
  } else if (hasMixedRoutes(programVersion, 50)) {
    for (const key of ['flag:330', 'flag:20018540']) assert(former.delete(key), key);
    assert.equal(former.size, 46);
  } else if (hasMixedRoutes(programVersion, 49)) {
    for (const key of ['flag:124', 'flag:21008542']) assert(former.delete(key), key);
    assert.equal(former.size, 44);
  } else if (hasMixedRoutes(programVersion, 48)) {
    assert(former.delete('flag:22000800'));
    assert.equal(former.size, 43);
  } else if (hasMixedRoutes(programVersion, 47)) {
    for (const key of ['flag:43010800', 'flag:2047350500']) assert(former.delete(key), key);
    assert.equal(former.size, 41);
  } else if (hasMixedRoutes(programVersion, 46)) {
    assert(former.delete('flag:21020560') && former.size === 40);
  } else if (hasMixedRoutes(programVersion, 44)) {
    assert(former.delete('flag:2048440800') && former.size === 39);
  } else if (programVersion === '1.0.0-alpha.43') {
    for (const key of bridgeGates) assert(former.delete(key), key);
    assert.equal(former.size, 36);
  } else assert(former.delete(checkpoint) && former.size === 35);
  scenarios.set('-previous', former);
}
if (seals.size) scenarios.set('-open', seals);
for (const world of [undefined, 'intact', 'crater']) {
  report.conditions[world ?? 'default'] = checkConditions(world);
  for (const [suffix, fulfilled] of scenarios) {
    report.cases[(world ?? 'default') + suffix] = await verify(world, fulfilled);
  }
}
await writeFile(output, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
