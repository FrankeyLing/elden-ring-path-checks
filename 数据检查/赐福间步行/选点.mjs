import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {graceNetwork} from '@elden-ring-path/program/journey';
import {journeyAudit} from './行程分类.mjs';
import {boundaryCounts, recordBoundary} from './跨区.mjs';
import {openTrial} from '../../辅助/试装.mjs';
import {hasMixedRoutes} from '../../试装/版本.mjs';
import {rhia, cross, shore} from './海岸岩台.mjs';
import {lift, roof} from './龙教堂.mjs';

const [pack, pin, output] = process.argv.slice(2);
assert(pack && pin && output, 'Expected PACK MANIFEST_SHA256 REPORT');
const edition = await openTrial(pack, pin, {audience: 'public'});
const [catalog, guide, book, raw] = await Promise.all([
  edition.registry('catalog'), edition.registry('player-guide'), edition.registry('grace-walks'),
  edition.resource('terrain/index'),
]);
const terrain = JSON.parse(new TextDecoder().decode(raw));
const kinds = new Map(terrain.tiles.map(tile => [tile.id, tile.kind]));
const tileOf = id => terrain.graces[id]?.[0];

// A marker can link two views even when the journey stops short of the door.
// 入口标记可以切换两侧的地图。只有路线两端的赐福才计入场景通行统计。
const scenes = new Map();
for (const {id, kind, layer} of terrain.tiles) {
  if (kind === 'outside') continue;
  const counts = () => ({solid: 0, overland: 0, outdoorSolid: 0, outdoorOverland: 0});
  scenes.set(id, {layer, name: terrain.passages?.names[id], graces: 0, previews: 0,
    incoming: counts(), outgoing: counts(), boundary: boundaryCounts()});
}
for (const [, a, b] of terrain.passages?.links ?? []) {
  for (const [tile] of [a, b]) {
    const scene = scenes.get(tile);
    if (scene) scene.previews++;
  }
}

function recordCrossing(a, b, solid) {
  if (a === b) return;
  function count(row, other) {
    if (!row) return;
    row.overland++;
    if (solid) row.solid++;
    if (kinds.get(other) === 'outside') {
      row.outdoorOverland++;
      if (solid) row.outdoorSolid++;
    }
  }
  count(scenes.get(a)?.outgoing, b);
  count(scenes.get(b)?.incoming, a);
}
const graph = graceNetwork(book, edition.version, Object.keys(guide.graces), guide.travelPolicy);
const facts = {version: edition.version.rulesVersion, keys: 0, lit: new Set(), fulfilled: new Set()};
const query = {budget: 300000, preference: 'balanced', facts};
const mapped = catalog.graces.filter(g => g.position);
const groups = Map.groupBy(mapped, g => g.position.layer);

// A one-way drop can leave a grace reachable in just one direction. Exclude the fixed point.
// 单向落差可能让赐福只能进或只能出。统计时排除已经选定的赐福。
function choices(id, reverse, group, options = query) {
  const result = graph.range(id, reverse, options);
  assert(result.complete, id);
  const solid = new Set(), guided = new Set();
  const preview = result.guidedPreview ?? new Set();
  let ready = 0;
  for (const other of group) {
    if (other.id === id) continue;
    if (result.costs.has(other.id)) ready++;
    if (result.costs.has(other.id) || result.conditional.has(other.id)) solid.add(other.id);
    else if (result.guided?.has(other.id) || preview.has(other.id)) guided.add(other.id);
  }
  return {solid, guided, preview, ready: result.costs, counts: {ready, solid: solid.size, overland: solid.size + guided.size}};
}

const entries = [], journeys = {};
for (const [layer, group] of groups) {
  const audit = journeyAudit();
  const forward = new Map(group.map(({id}) => [id, choices(id, false, group)]));
  for (const {id, name, area} of group) {
    const tile = tileOf(id);
    assert(kinds.has(tile), id);
    const scene = scenes.get(tile);
    const boundary = scene && boundaryCounts();
    if (scene) scene.graces++;
    const reverse = choices(id, true, group);
    const outbound = forward.get(id);
    for (const [other, result] of forward) {
      if (other !== id) {
        const plan = graph.inspect(id, other, query.budget);
        audit.inspect(plan, outbound, other);
        // Every offered terrain must lead to a complete guide when it is selected.
        // 每个地形选项都要单独回放，确认整趟行程逐段有走法。
        if (plan.guided) {
          assert(outbound.preview.has(other));
          for (const world of Object.keys(plan.costs)) {
            const selected = graph.inspect(id, other, query.budget, world);
            assert(selected.waypoints?.length > 1);
            assert(selected.waypoints.slice(0, -1).every(leg => leg.walk || leg.directions));
          }
        }
      }
      assert.equal(reverse.ready.has(other), result.ready.has(id), other + ' → ' + id);
      assert.equal(reverse.solid.has(other), result.solid.has(id), other + ' → ' + id);
      assert.equal(reverse.guided.has(other), result.guided.has(id), other + ' → ' + id);
      assert.equal(reverse.preview.has(other), result.preview.has(id), other + ' → ' + id);
      if (reverse.solid.has(other) || reverse.guided.has(other)) {
        recordCrossing(tileOf(other), tile, reverse.solid.has(other));
      }
      if (!scene) continue;
      const adjacent = tileOf(other);
      // Underground scenes share a plane without an outdoor sheet.
      // 地底各区位于同一位面，统计通往其他区的路线。
      if (kinds.get(tile) === 'below' ? adjacent === tile : kinds.get(adjacent) !== 'outside') continue;
      recordBoundary(boundary, scene.boundary, other, reverse, outbound);
    }
    entries.push({id, name, area, layer, tile, kind: kinds.get(tile),
      incoming: reverse.counts, outgoing: outbound.counts, boundary});
  }
  journeys[layer] = audit.report(group.length);
}

// A gate can unlock a listed walk without adding an origin. Keep terrain unspecified in both runs.
// 确认通行条件后，原先列出的步行路线可以开放。两次核对都不指定陨石坑状态。
if (hasMixedRoutes(edition.version.programVersion, 81)) {
  const fulfilled = new Set(Object.values(book.restrictions.gates).flat());
  const open = {...query, facts: {...facts, fulfilled}};
  const returnWalk = hasMixedRoutes(edition.version.programVersion, 83);
  const fromRhia = returnWalk ? 2 : 0, toCoast = returnWalk ? 5 : 4;
  const expanded = hasMixedRoutes(edition.version.programVersion, 85);
  // Gaol Cave and Abandoned Cave each add one departure via the Caelid roads.
  // 牢狱洞窟和废弃洞窟各增加一个能从盖利德出发的起点。
  const caveExits = [89, 90].filter(version => hasMixedRoutes(edition.version.programVersion, version)).length;
  const descent = hasMixedRoutes(edition.version.programVersion, 84) ? 1 : 0;
  for (const [id, reverse, ready, unlocked, solid, overland] of [
    ['grace_limgrave_main_church_of_dragon_communion', false, 0, 119, 120, expanded ? 246 : 243],
    ['grace_limgrave_main_coastal_cave', true, 52, 116, 117, 226 + caveExits],
    ['grace_mountaintops_main_cave_of_forlorn', false, 0, 6, 6, expanded ? 241 : 237],
    ['grace_inner_consecrated_snowfield', true, 5, 6, 6, expanded ? 221 + caveExits : 220],
    ['grace_mountaintops_main_giant_conquering_hero_s_grave', false, 0, 0, 0, expanded ? 241 : 237],
    ['grace_altus_plateau_main_shaded_castle_inner_gate', true, 1, 2, 2, expanded ? 226 + caveExits : 225],
    ['grace_altus_plateau_main_shaded_castle_ramparts', true, 1, 2, 2, expanded ? 226 + caveExits : 225],
    ['grace_altus_highway_junction', true, 21, 44, 44, expanded ? 226 + caveExits : 225],
    // The climb opens two destinations without changing the wider set of overland journeys.
    // 从岩台上行后可以步行到两处赐福。不用传送就能到达的地点总数不变。
    [rhia, false, fromRhia, fromRhia, fromRhia, 9], [rhia, true, 5, 5, 5, 67],
    [cross, true, toCoast, toCoast, toCoast, 67], [shore, true, toCoast, toCoast, toCoast, 67],
    // Only the descent to the rooftop can open. The last drops prevent the return.
    // 升降机前只增加前往屋顶的方向。最后两处落差阻断了原路返程。
    [lift, false, 0, descent, descent, descent], [lift, true, 0, 3, 3, 3],
    [roof, false, 0, 0, 0, 0], [roof, true, 0, 3 + descent, 3 + descent, 3 + descent],
  ]) {
    const entry = entries.find(g => g.id === id);
    assert.deepEqual(reverse ? entry.incoming : entry.outgoing, {ready, solid, overland}, id);
    assert.deepEqual(choices(id, reverse, groups.get(entry.layer), open).counts, {ready: unlocked, solid, overland}, id);
  }
}

const summary = {};
for (const [kind, rows] of Map.groupBy(entries, entry => entry.kind)) {
  summary[kind] = {count: rows.length,
    noOrigins: rows.filter(r => !r.incoming.solid).length,
    noDestinations: rows.filter(r => !r.outgoing.solid).length,
    neither: rows.filter(r => !r.incoming.solid && !r.outgoing.solid).length};
}
const access = {solid: 0, guided: 0, preview: 0, none: 0};
for (const {incoming, outgoing, previews} of scenes.values()) {
  if (incoming.solid || outgoing.solid) access.solid++;
  else if (incoming.overland || outgoing.overland) access.guided++;
  else if (previews) access.preview++;
  else access.none++;
}
const report = {pin, summary, journeys, entries, access, scenes: Object.fromEntries(scenes)};
await writeFile(output, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
console.log(summary, access);
