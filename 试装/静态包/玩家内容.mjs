import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {digest} from '@elden-ring-path/program/release';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';
import {withBellReview} from './孪生老妪.mjs';
import {withGrantReview} from './共享领取.mjs';
import {checkGraceNotes, checkRewardNames} from './赐福与装备.mjs';
import {graceSchema, groupsScenes, hasPassages, hasWaypoints, hasWyndhamSeal} from '../版本.mjs';
import {checkKeys} from '../../数据检查/首发目录/物品编号.mjs';
import {ashenBridge} from '../../数据检查/赐福间步行/龙墓洞窟.mjs';

// New surveys must be pinned independently of the candidate and must never replace an old route.
// 新增实测路线采用独立复核的摘要，不能替换旧包里的任何路线。
export function approvedPassages({programVersion, toolVersion}) {
  if (!hasPassages(programVersion)) return new Map();
  assert.equal(toolVersion, '1.0.0-alpha.25', 'passage survey edition');
  return new Map([['grace-f2ac69fc634085', {
    from: 'grace_liurnia_of_the_lakes_ruin_strewn_precipice_magma_wyrm_makar',
    to: 'grace_altus_plateau_main_abandoned_coffin', meters: 122, relief: 10,
    sha256: 'ee3240a69bc1122cd83b1154e85f9728d765fe639b97434836aaf2e6e0694d65',
    parts: [['m39_20_00_00', 'm39_20_00_00', 15], ['m60_37_51_00', 'm60', 18]],
    links: [{kind: 'paired_lift', forward: true, reverse: false, meters: 0, rise: 125.0011, offsetY: 165.6}],
    steps: [[0, 0], [0, 6], [0, 14], [1, 0], [1, 11], [1, 17]],
  }]]);
}

// Compare only declared omissions, rejecting both missing instructions and accidental private fields.
// 每层都只允许删去约定的字段，漏掉指引或夹带内部资料都会报错。
function fields(value, source, unchanged, label, nested = []) {
  const keys = unchanged.filter(key => Object.hasOwn(source, key));
  checkUniqueKeys(Object.keys(value), [...keys, ...nested], label);
  for (const key of keys) assert(isDeepStrictEqual(value[key], source[key]), label + '.' + key);
}

function parallel(values, expected, label, check) {
  assert(Array.isArray(values) && Array.isArray(expected), label);
  assert.equal(values.length, expected.length, label);
  values.forEach((row, i) => check(row, expected[i], label + '[' + i + ']', i));
}

// The full edition supplies independent pairs of map pixels and measured positions.
// 完整包提供站位坐标和底图像素，用这些原始配对反查各段的投影。
export async function traceEvidence(baseline, edition) {
  const {toolVersion} = edition.version;
  if (toolVersion !== '1.0.0-alpha.22' && !hasWyndhamSeal(toolVersion)) return {toolVersion};
  const {sites} = await baseline.registry('player-sources');
  const groups = new Map();
  for (const site of Object.values(sites)) {
    if (!site.map || !site.pixel || !site.position) continue;
    if (!groups.has(site.map)) groups.set(site.map, []);
    groups.get(site.map).push(site);
  }
  return {toolVersion, frames: groups};
}

function checkFrame(frame, tile, evidence, label) {
  checkUniqueKeys(Object.keys(frame), ['layer', 'point'], label);
  const [x, y] = frame.point;
  assert.equal(frame.point.length, 2, label);
  const grid = /^m(60|61)_\d\d_\d\d_\d\d$/.exec(tile);
  if (grid) {
    assert.equal(frame.layer, grid[1] === '60' ? 'M00' : 'M10', label);
    assert.deepEqual(frame.point, [-7168, 16640], label);
    return;
  }
  const known = evidence.get(tile);
  assert(known?.length, label);
  for (const {pixel, position, panel} of known) {
    assert.equal(frame.layer, panel, label);
    assert(Math.hypot(x + position[0] - pixel[0], y - position[2] - pixel[1]) < .003, label);
  }
}

// The reader checks the pinned bytes. Check map registration and walk distance on each side of the lift.
// 读取器已按摘要核对原始字节。这里分别检查升降机两端的底图定位和步行距离。
export function checkPassageTrace(walk, approval, {frames}) {
  const {id, origin, parts, guide, receipt} = walk;
  assert.equal(origin, approval.from, id);
  assert.equal(receipt.crossMap, true, id);
  assert.deepEqual(guide.steps.map(step => step.slice(0, 2)), approval.steps, id);
  assert.equal(guide.labels.length, approval.steps.length, id);
  assert.equal(guide.relief, approval.relief, id);
  let meters = 0;
  parallel(parts, approval.parts, id, ({frame, points}, [tile, , count], label) => {
    checkFrame(frame, tile, frames, label);
    assert.equal(points.length, count, label);
    for (let i = 1; i < points.length; i++) {
      meters += Math.hypot(...points[i].map((n, axis) => n - points[i - 1][axis]));
    }
  });
  assert.equal(Math.round(meters), approval.meters, id);
  assert.equal(guide.length, approval.meters, id);
  parallel(receipt.gaps, approval.links, id, (gap, link, label, i) => {
    assert.equal(gap.reason, link.kind, label);
    const end = parts[i].points.at(-1), start = parts[i + 1].points[0];
    assert(Math.abs(start[1] - end[1] - link.offsetY - link.rise) < .0001, label);
  });
}

// In the full reference, map instructions 26 and 27 bind the two actors to the same flag.
// 完整资料中，地图初始化指令 26 和 27 将雕像与雾门绑定到同一标记。
function catacombGaps(gaps) {
  const statue = gaps[2].mechanism, fog = gaps[3].mechanism;
  assert.deepEqual([statue.entity, statue.stage, statue.kind, statue.stoneswordKeys],
    [30071570, 'statue', 'wyndhamStatue', 1]);
  assert.deepEqual([fog.entity, fog.stage, fog.kind, fog.stoneswordKeys],
    [30071573, 'seal', 'wyndhamSeal', undefined]);
  for (const actor of [statue, fog]) {
    assert.equal(actor.events, '2bb4ce1602386096611920c2b407cac09e08d39b75ab5681e2cf5666ea2f9fa6');
    if (Object.hasOwn(actor, 'flag')) assert.equal(actor.flag, 30070570);
  }
  return gaps.map((gap, i) => i === 2 || i === 3 ?
    {...gap, mechanism: {...gap.mechanism, flag: 30070570}} : gap);
}

export function checkTrace(value, source, {frames, toolVersion} = {}) {
  const key = source.id;
  assert(source.guide.steps.length && !source.receipt.approachOnly, key);
  const parts = source.returnParts?.length ? ['parts', 'returnParts'] : ['parts'];
  const nested = [...parts, 'guide', 'receipt'];
  if (source.retrace) nested.push('retrace');
  fields(value, source, ['schema', 'version', 'id', 'origin'], key, nested);
  for (const name of parts) {
    const cross = frames && source.receipt.crossMap && name === 'parts';
    parallel(value[name], source[name], key + '.' + name, (a, b, label, i) => {
      fields(a, b, ['points'], label, cross ? ['frame'] : []);
      if (cross) checkFrame(a.frame, source.receipt.partMaps[i], frames, label);
    });
  }
  fields(value.guide, source.guide, ['steps', 'labels', 'levels', 'length', 'relief'], key + '.guide');
  if (source.retrace) fields(value.retrace, source.retrace, ['steps', 'labels', 'length'], key + '.retrace');

  const receipt = source.receipt;
  const stop = receipt.bridgeStop;
  fields(value.receipt, receipt, ['start', 'end', 'crossMap'], key + '.receipt', stop ? ['gaps', 'bridgeStop'] : ['gaps']);
  if (stop) fields(value.receipt.bridgeStop, stop, ['grace'], key + '.bridgeStop');
  const gaps = hasWyndhamSeal(toolVersion) && key === 'walk-60c5cd005a7a20' ?
    catacombGaps(receipt.gaps) : receipt.gaps ?? [];
  parallel(value.receipt.gaps, gaps, key + '.gaps', (a, b, label) => {
    fields(a, b, ['reason', 'detail'], label, b.mechanism ? ['mechanism'] : []);
    if (!b.mechanism) return;
    const lift = frames && b.mechanism.kind === 'towerLift';
    fields(a.mechanism, b.mechanism, ['kind', 'flag', 'stoneswordKeys'], label + '.mechanism', lift ? ['recall'] : []);
    if (lift) {
      const lever = b.mechanism.levers.find(row => row.entity === 34141512);
      assert.deepEqual(a.mechanism.recall, lever.point, label + '.lowerLever');
    }
  });
}

function requireRoute(routes, id, origin) {
  assert(id && origin, 'Missing route or origin');
  if (routes.has(id)) assert.equal(routes.get(id), origin, id);
  routes.set(id, origin);
}

export function checkGraces(routes, book) {
  const directed = new Set();
  for (const [origin, stops] of Object.entries(book.pairs)) {
    for (const [end, id] of Object.entries(stops)) {
      assert(!directed.has(id), id);
      assert.deepEqual(book.routes[id].slice(0, 2), [origin, end], id);
      requireRoute(routes, id, origin);
      directed.add(id);
    }
  }
  checkUniqueKeys(directed, Object.keys(book.routes), 'grace walk');
  // The crater switches the whole walk. It never supplies an independent reverse or junction proof.
  // 陨石坑出现时需要整段换路。变体没有独立的返程或中途接续证据。
  const variants = new Set();
  for (const [normal, [id]] of Object.entries(book.crater)) {
    assert(directed.has(normal) && !routes.has(id), id);
    requireRoute(routes, id, routes.get(normal));
    variants.add(id);
  }
  return variants;
}

function checkSources(current, old, catalog, routes) {
  fields(current, old, ['snapshotId', 'rulesVersion'], 'player-sources', ['sources', 'sites', 'sameAction']);
  const sources = new Map(catalog.sources.map(s => [s.sourceId, s]));
  const sites = new Set();
  assert.equal(sources.size, catalog.sources.length, 'Duplicate catalog source');
  checkUniqueKeys(Object.keys(current.sources), sources.keys(), 'source');
  for (const [id, source] of sources) {
    const before = old.sources[id];
    const now = current.sources[id];
    // Old saves use the original list length to disambiguate a pickup. Do not re-number sites.
    // 旧存档用原地点数量判断领取点是否唯一，必须保留初始顺序和数量。
    fields(now, before, ['sites'], id, ['rewards']);
    const rewards = before.rewards.filter(row => source.items.includes(row.item));
    parallel(now.rewards, rewards, id + '.rewards', (a, b, label) => fields(a, b, ['item'], label));
    assert.deepEqual(new Set(now.rewards.map(row => row.item)), new Set(source.items), id);
    for (const site of source.sites) {
      const name = site.siteId;
      if (!sites.has(name)) fields(current.sites[name], old.sites[name], ['panel'], name);
      sites.add(name);
      const {routeId, origin, level} = site.access;
      if (routeId) requireRoute(routes, routeId, origin);
      else assert.equal(level, 'here', name);
    }
  }
  checkUniqueKeys(Object.keys(current.sites), sites, 'site');
  const aliases = new Set();
  for (const [item, oldMap] of Object.entries(old.sameAction)) {
    const keys = Object.keys(oldMap).filter(k => sources.get(oldMap[k])?.items.includes(item));
    if (!keys.length) continue;
    fields(current.sameAction[item], oldMap, keys, item);
    aliases.add(item);
  }
  checkUniqueKeys(Object.keys(current.sameAction), aliases, 'alias');
  return {sources: sources.size, sites: sites.size, aliases: aliases.size};
}

// Compare against the full edition before adding inter-grace links to the route set.
// 在加入赐福之间的路线之前，先按完整包核对每个领取点的出发条件。
async function checkDeparture(current, baseline, routes, sources) {
  const index = await baseline.registry('walk-index');
  const expected = Object.keys(index.notices).filter(id => routes.has(id));
  fields(current.notices, index.notices, expected, 'departure');
  const keys = ['notices'];
  if (current.equipment === undefined && current.siteRequirements === undefined) return keys;
  const ground = Object.entries(sources.sites).filter(([, s]) => s.role === 'destination' &&
    s.map === 'm61_54_39_00' && /^c5590_90(?:2[1-9]|3[0-4])$/.test(s.part));
  checkUniqueKeys(Object.keys(current.siteRequirements), ground.map(([id]) => id), 'ground actors');
  for (const [id] of ground) assert.match(current.siteRequirements[id], /瑟涅桑克斯.*击败.*休息/u);
  const rows = Object.keys(current.equipment).sort().map(id => {
    assert(routes.has(id), id);
    const held = index.doorKeys[id] ?? [];
    const entries = current.equipment[id];
    assert.deepEqual(entries.filter(e => !e.hint).map(e => e.itemId), held, id);
    return [id, entries.map(e => {
      const hold = held.includes(e.itemId);
      checkUniqueKeys(Object.keys(e), hold ? ['itemId', 'quantity'] : ['itemId', 'quantity', 'hint'], id);
      if (!hold) assert(typeof e.hint === 'string' && e.hint.trim(), id);
      return [e.itemId, e.quantity];
    })];
  });
  // The original navigation module produced this list of route, equipment and quantity triples.
  // 摘要取自旧版导航模块逐条给出的路线、装备和数量，检查器不重写门禁规则。
  assert.equal(await digest(Buffer.from(JSON.stringify(rows))),
    'f44b81a71706c7f6906aa3d0e73965211942544c9d88ee2021e3995efdf7f7c2', 'equipment');
  return [...keys, 'siteRequirements', 'equipment'];
}

async function checkBookmarks(pack, baseline, routes, sources) {
  const {guides} = await baseline.registry('featured');
  const retained = [];
  for (const [resource, group] of [['player-guide', 'guides'], ['player-trails', 'items']]) {
    const current = await pack.registry(resource);
    const old = await baseline.registry(resource);
    const keep = ['snapshotId', 'rulesVersion'];
    const extra = [group];
    if (group === 'guides') {
      keep.push('assets', 'graces', 'denied');
      if (hasWaypoints(pack.version.programVersion)) {
        extra.push('travelPolicy');
        const forbidden = old.travelPolicy.graces.filter(id => !old.graces[id][3] || id === ashenBridge);
        assert.deepEqual(current.travelPolicy, {...old.travelPolicy, scope: 'mapped-graces',
          noDeparture: forbidden, noArrival: forbidden});
      } else keep.push('travelPolicy');
    }
    const {toolVersion} = pack.version;
    if (group === 'guides' && (['1.0.0-alpha.18', '1.0.0-alpha.19', '1.0.0-alpha.22'].includes(toolVersion) || hasWyndhamSeal(toolVersion))) {
      extra.push(...await checkDeparture(current, baseline, routes, sources));
      if (pack.version.toolVersion !== '1.0.0-alpha.18') assert(extra.includes('equipment'), 'missing equipment');
    }
    fields(current, old, keep, resource, extra);
    for (const [id, row] of Object.entries(current[group])) {
      fields(row, old[group][id], ['endpoint', 'entity', 'node', 'origin', 'relation'], id);
      retained.push(id);
    }
  }
  checkUniqueKeys(retained, Object.keys(guides), 'featured');
  return retained.length;
}

// Read only explicit references to the original text, never the candidate warning.
// 按复核表逐项读取完整包里的原文，避免用待验包的警告文字反推预期。
function originalText(source, field) {
  const label = source.sourceId + ' ' + field;
  assert.equal(typeof field, 'string', label);
  if (field === 'action') return source.action;
  const match = /^(flags|requirements)\[(0|[1-9]\d*)\]$/.exec(field);
  assert(match, label);
  const list = match[1] === 'flags' ? source.details.flags : source.requirements;
  assert(Array.isArray(list) && Number(match[2]) < list.length, label);
  return list[match[2]];
}

function checkConsequences(current, old, review) {
  assert(review && review.schema === 'quest-consequences@1', 'Consequence schema');
  checkUniqueKeys(Object.keys(review), ['schema', 'sourceSha256', 'entries'], 'consequence table');
  assert.match(review.sourceSha256, /^[a-f0-9]{64}$/);
  assert.equal(review.sourceSha256, old.inputs['player-sources'], 'Consequence sources');
  assert(review.entries && typeof review.entries === 'object' && !Array.isArray(review.entries), 'Consequence entries');
  const pending = new Map(Object.entries(review.entries));
  assert.equal(pending.size, 47, 'Reviewed source count');
  const items = new Set(old.items.map(row => row.id));
  parallel(current.sources, old.sources, 'catalog.sources', (now, before) => {
    const id = before.sourceId;
    if (!pending.has(id)) return assert(isDeepStrictEqual(now, before), id);
    assert(!Object.hasOwn(before.details, 'conversion'), id + ' conversion must stay unchanged');
    const row = pending.get(id);
    pending.delete(id);
    assert(row && typeof row === 'object', id);
    checkUniqueKeys(Object.keys(row), ['fields', 'related'], id);
    assert(Array.isArray(row.fields) && row.fields.length && Array.isArray(row.related), id);
    assert.equal(new Set(row.fields).size, row.fields.length, id + ' repeated field');
    assert.equal(new Set(row.related).size, row.related.length, id + ' repeated item');
    assert(row.related.every(item => items.has(item)), id + ' unknown item');
    const text = row.fields.map(field => originalText(before, field));
    assert(text.every(line => typeof line === 'string' && line.trim()), id + ' empty warning');
    fields(now, before, Object.keys(before).filter(key => key !== 'details'), id, ['details']);
    const changes = row.related.length ? ['warning', 'related'] : ['warning'];
    fields(now.details, before.details, Object.keys(before.details).filter(key => key !== 'warning'),
      id + '.details', changes);
    assert.equal(now.details.warning, text.join('\n'), id + '.warning');
    if (row.related.length) assert.deepEqual(now.details.related, row.related, id + '.related');
  });
  assert.equal(pending.size, 0, 'Unknown reviewed source: ' + pending.keys().next().value);
}

// The category table is an independent, pinned input. Classifying by item name here could hide a bad assignment.
// 类别表独立锁定。若检查器自行按物品名分类，就可能漏掉类别错配。
export function checkCategories(current, old, table, consequences) {
  const {binding, byItem} = table;
  assert.equal(table.schema, 'catalog-categories@1');
  assert.equal(binding.schema, 'catalog-category-inputs@1');
  assert.equal(binding.snapshotId, old.snapshotId, 'Category snapshot');
  assert.equal(binding.rulesVersion, old.rulesVersion, 'Category rules');
  assert.equal(binding.inputs['player-sources'], old.inputs['player-sources'], 'Category sources');
  checkUniqueKeys(Object.keys(byItem), old.items.map(row => row.id), 'category row');
  const nested = ['items'];
  if (consequences !== undefined) {
    checkConsequences(current, old, consequences);
    nested.push('sources');
  }
  fields(current, old, Object.keys(old).filter(key => !nested.includes(key)), 'catalog', nested);
  const counts = {accessory: 0, spirit_ash: 0, sorcery: 0, incantation: 0};
  parallel(current.items, old.items, 'catalog.items', (item, before) => {
    const category = byItem[before.id];
    fields(item, before, Object.keys(before), before.id, category === null ? [] : ['category']);
    if (category === null) return;
    assert(typeof category === 'string' && Object.hasOwn(counts, category), before.id);
    assert.equal(item.category, category, before.id);
    counts[category]++;
  });
  return counts;
}

export function withPassages(book, passages) {
  if (!passages.size) return book;
  const pairs = {...book.pairs}, routes = {...book.routes};
  for (const [id, {from, to, meters, relief}] of passages) {
    assert(!Object.hasOwn(routes, id) && !Object.hasOwn(pairs[from] ?? {}, to), id);
    routes[id] = [from, to, meters, relief];
    pairs[from] = {...pairs[from], [to]: id};
  }
  return {...book, pairs, routes};
}

async function checkWalkBook({edition, passages}, baseline) {
  const {restrictions, waypoints, ...walks} = await edition.registry('grace-walks');
  const expected = withPassages(await baseline.registry('grace-walks'), passages);
  assert(isDeepStrictEqual(walks, expected), 'grace-walks');
  const required = hasWaypoints(edition.version.programVersion);
  assert.equal(waypoints !== undefined, required, 'waypoint edition');
  if (required || restrictions !== undefined) {
    assert(restrictions, 'missing walk restrictions');
    assert.equal(await digest(Buffer.from(JSON.stringify(restrictions))),
      'a389bc96fc6b61c871f24b768bf4c37976ffd477af6a6717d119e4620844f03a', 'walk restrictions');
  }
  if (!required) return expected;
  // Check the reviewed subset against the original direction and conditions, independent of the packer.
  // 根据原始路网逐项核实方向和通行条件，独立检查选入玩家包的参考路段。
  let original = waypoints;
  if (hasPassages(edition.version.programVersion)) {
    assert.equal(await digest(Buffer.from(JSON.stringify(waypoints))),
      '340fc7a4d8dcc2e69d0fa4aa2256484a64b6fefb7636b0fd2d5e9be6304b88d8', 'passage directions');
    const {edges, nodes, directions} = waypoints;
    const used = new Set(edges.flat());
    original = {edges, nodes: Object.fromEntries(Object.entries(nodes).filter(([id]) => used.has(id)))};
    assert.equal(Object.keys(nodes).length - Object.keys(original.nodes).length, 14, 'new landmarks');
    assert.equal(directions.length, 139, 'new directions');
  }
  assert.equal(await digest(Buffer.from(JSON.stringify(original))),
    '1a8d69eda9986249a198b68b03c9805dad3fc2548ab2c5de652d79b518e5c4c1', 'reviewed waypoints');
  const {edges} = await baseline.registry('player-search');
  const open = new Set(edges.filter(([, , gates]) => !gates.length).map(([from, to]) => JSON.stringify([from, to])));
  for (const pair of waypoints.edges) assert(open.has(JSON.stringify(pair)), pair.join(' → '));
  return expected;
}

export async function checkProjection(candidate, baseline, table, review, consequences, grants, graceNotes, rewardNames) {
  if (consequences !== undefined) assert(table && review, 'Consequences require category and bell reviews');
  const {edition, manifest} = candidate;
  const annotated = Boolean(graceSchema(manifest.programVersion));
  assert.equal(Boolean(grants), annotated || manifest.programVersion === '1.0.0-alpha.18', 'Unexpected or missing --shared-grants');
  assert.equal(Boolean(graceNotes), annotated, 'Unexpected or missing --grace-notes');
  assert.equal(Boolean(rewardNames), annotated, 'Unexpected or missing --reward-names');
  if (grants) assert(consequences, 'Shared grants require the quest review');
  const old = baseline.edition;
  assert.equal(manifest.projection, 'player');
  assert.equal(baseline.manifest.projection, undefined);
  const changed = ['resources', 'statistics', 'programVersion', 'toolVersion', 'projection'];
  const same = Object.keys(baseline.manifest).filter(key => !changed.includes(key));
  fields(manifest, baseline.manifest, same, 'manifest', changed);
  const keys = Object.keys(baseline.manifest.resources).filter(key => !['player-search', 'walk-index'].includes(key));
  checkUniqueKeys(Object.keys(manifest.resources), keys, 'resource');
  const graces = await checkWalkBook(candidate, old);
  for (const key of keys) {
    if (key === 'catalog' && table) continue;
    if (['catalog', 'featured'].includes(key) || key.startsWith('maps/')) {
      assert.equal(Buffer.compare(await edition.resource(key), await old.resource(key)), 0, key);
    }
  }
  const catalog = await old.registry('catalog');
  const sources = await old.registry('player-sources');
  const approved = review ? await withBellReview(catalog, sources, review, grants?.evidenceSha256) : catalog;
  const {catalog: expected, counts: sharedGrants} = grants
    ? withGrantReview(approved, sources, grants) : {catalog: approved};
  const scenes = groupsScenes(manifest.programVersion);
  if (grants) assert.deepEqual(sharedGrants, scenes
    ? {sources: 317, claims: 303, aliases: 332, split: 3, previousClaims: 335, sequences: 6}
    : {sources: 33, claims: 28, aliases: 35, split: 3, previousClaims: 38, sequences: 6}, 'Shared grant coverage');
  let current = table && await edition.registry('catalog');
  const annotations = {};
  if (annotated) {
    const notes = checkGraceNotes(current, expected, graceNotes, manifest.programVersion);
    const names = checkRewardNames(current, expected, sources, rewardNames);
    const mapped = graceNotes.schema === 'grace-notes@2';
    const coverage = mapped ? {layers: 200, seeAlso: 165, landmarks: 23, mapped: 22} :
      {layers: 197, seeAlso: 48, landmarks: 9};
    assert.deepEqual(notes.counts, {unplaced: 200, ...coverage}, 'Grace notes');
    assert.equal(graceNotes.rows.filter(row => row.seeAlsoArea).length, mapped ? 63 : 0, 'Grace districts');
    assert.deepEqual(names.counts, {menus: 90, alternateNames: 62, corrections: 1}, 'Reward names');
    current = {...current, graces: notes.graces, sources: names.sources};
    annotations.graceNotes = notes.counts;
    annotations.rewardNames = names.counts;
  }
  if (scenes) {
    const groups = new Map();
    const checked = current.sources.map(source => {
      const sites = source.sites.map(({sameSpot, ...site}) => {
        const raw = sources.sites[site.siteId];
        assert.equal(sameSpot, raw.sameSpot, site.siteId);
        if (sameSpot) {
          const maps = groups.get(sameSpot) ?? new Set();
          maps.add(raw.map);
          groups.set(sameSpot, maps);
        }
        return site;
      });
      return {...source, sites};
    });
    current = {...current, sources: checked};
    assert.equal(groups.size, 3804);
    assert([...groups.values()].every(maps => maps.size === 2));
    annotations.sceneGroups = groups.size;
  }
  const categories = table ? checkCategories(current, expected, table, consequences) : undefined;
  const reviewed = consequences && Object.values(consequences.entries);
  const launchItems = await checkKeys(catalog.items.map(row => row.id));
  const routes = new Map();
  const counts = checkSources(await edition.registry('player-sources'), sources, catalog, routes);
  const bookmarks = await checkBookmarks(edition, old, routes, sources);
  const variants = checkGraces(routes, graces);
  checkUniqueKeys(candidate.entries.keys(), routes.keys(), 'selected route');
  for (const [key, origin] of routes) {
    assert.equal(candidate.entries.get(key).origin, origin, key);
    if (candidate.passages.has(key)) assert(!baseline.entries.has(key), key);
    else assert.equal(baseline.entries.get(key)?.origin, origin, key);
  }
  const connections = await checkConnections(candidate, baseline, variants);
  return {launchItems, categories, sharedGrants, ...annotations, ...(reviewed && {consequences: reviewed.length,
    relatedItems: reviewed.reduce((sum, row) => sum + row.related.length, 0)}),
    selected: routes.size, omitted: baseline.entries.size + candidate.passages.size - routes.size,
    ...(candidate.passages.size && {added: [...candidate.passages.keys()]}),
    bookmarks, graces: Object.keys(graces.routes).length, variants: variants.size, connections, ...counts};
}

export async function checkConnections(candidate, baseline, variants) {
  const covered = new Set();
  for (const key of Object.keys(candidate.manifest.resources)) {
    if (!key.startsWith('connections/')) continue;
    const current = JSON.parse(Buffer.from(await candidate.edition.resource(key)));
    const old = JSON.parse(Buffer.from(await baseline.edition.resource(key)));
    for (const id of Object.keys(old)) assert(!variants.has(id), 'Unexpected proof on variant: ' + id);
    for (const [id, proof] of Object.entries(current)) {
      assert(!variants.has(id), 'Unexpected proof on variant: ' + id);
      assert(!covered.has(id) && proof.routeId === id, id);
      assert.equal(proof.digest, candidate.entries.get(id)?.sha256, id);
      assert.equal(key.slice(-2), candidate.entries.get(id).prefix, id);
      const approval = candidate.passages?.get(id);
      if (approval) {
        assert(!Object.hasOwn(old, id), id);
        const parts = approval.parts.map(([, floor, count]) => ({floor, reverse: false, anchors: Array(count).fill(null)}));
        assert.deepEqual(proof, {routeId: id, digest: approval.sha256, canDepart: false, parts, links: approval.links}, id);
      } else {
        assert(Object.hasOwn(old, id), id);
        assert.equal(old[id].digest, baseline.entries.get(id)?.sha256, id);
        assert(isDeepStrictEqual(proof, {...old[id], digest: proof.digest}), id);
      }
      covered.add(id);
    }
  }
  checkUniqueKeys([...covered, ...variants], candidate.entries.keys(), 'connection');
  return covered.size;
}
