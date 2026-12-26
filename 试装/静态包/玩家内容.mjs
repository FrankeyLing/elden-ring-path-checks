import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';
import {withBellReview} from './孪生老妪.mjs';
import {checkKeys} from '../../数据检查/首发目录/物品编号.mjs';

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
  values.forEach((row, i) => check(row, expected[i], label + '[' + i + ']'));
}

export function checkTrace(value, source) {
  const key = source.id;
  assert(source.guide.steps.length && !source.receipt.approachOnly, key);
  const parts = source.returnParts?.length ? ['parts', 'returnParts'] : ['parts'];
  const nested = [...parts, 'guide', 'receipt'];
  if (source.retrace) nested.push('retrace');
  fields(value, source, ['schema', 'version', 'id', 'origin'], key, nested);
  for (const name of parts) {
    parallel(value[name], source[name], key + '.' + name, (a, b, label) => fields(a, b, ['points'], label));
  }
  fields(value.guide, source.guide, ['steps', 'labels', 'levels', 'length', 'relief'], key + '.guide');
  if (source.retrace) fields(value.retrace, source.retrace, ['steps', 'labels', 'length'], key + '.retrace');

  const receipt = source.receipt;
  const stop = receipt.bridgeStop;
  fields(value.receipt, receipt, ['start', 'end', 'crossMap'], key + '.receipt', stop ? ['gaps', 'bridgeStop'] : ['gaps']);
  if (stop) fields(value.receipt.bridgeStop, stop, ['grace'], key + '.bridgeStop');
  parallel(value.receipt.gaps, receipt.gaps ?? [], key + '.gaps', (a, b, label) => {
    fields(a, b, ['reason', 'detail'], label, b.mechanism ? ['mechanism'] : []);
    if (b.mechanism) fields(a.mechanism, b.mechanism, ['kind', 'flag', 'stoneswordKeys'], label + '.mechanism');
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

async function checkBookmarks(pack, baseline) {
  const {guides} = await baseline.registry('featured');
  const retained = [];
  for (const [resource, group] of [['player-guide', 'guides'], ['player-trails', 'items']]) {
    const current = await pack.registry(resource);
    const old = await baseline.registry(resource);
    const keep = ['snapshotId', 'rulesVersion'];
    if (group === 'guides') keep.push('assets', 'graces', 'denied', 'travelPolicy');
    fields(current, old, keep, resource, [group]);
    for (const [id, row] of Object.entries(current[group])) {
      fields(row, old[group][id], ['endpoint', 'entity', 'node', 'origin', 'relation'], id);
      retained.push(id);
    }
  }
  checkUniqueKeys(retained, Object.keys(guides), 'featured');
  return retained.length;
}

// The category table is an independent, pinned input. Classifying by item name here could hide a bad assignment.
// 类别表独立锁定。若检查器自行按物品名分类，就可能漏掉类别错配。
export function checkCategories(current, old, table) {
  const {binding, byItem} = table;
  assert.equal(table.schema, 'catalog-categories@1');
  assert.equal(binding.schema, 'catalog-category-inputs@1');
  assert.equal(binding.snapshotId, old.snapshotId, 'Category snapshot');
  assert.equal(binding.rulesVersion, old.rulesVersion, 'Category rules');
  assert.equal(binding.inputs['player-sources'], old.inputs['player-sources'], 'Category sources');
  checkUniqueKeys(Object.keys(byItem), old.items.map(row => row.id), 'category row');
  fields(current, old, Object.keys(old).filter(key => key !== 'items'), 'catalog', ['items']);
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

export async function checkProjection(candidate, baseline, table, review) {
  const {edition, manifest} = candidate;
  const old = baseline.edition;
  assert.equal(manifest.projection, 'player');
  assert.equal(baseline.manifest.projection, undefined);
  const changed = ['resources', 'statistics', 'programVersion', 'toolVersion', 'projection'];
  const same = Object.keys(baseline.manifest).filter(key => !changed.includes(key));
  fields(manifest, baseline.manifest, same, 'manifest', changed);
  const keys = Object.keys(baseline.manifest.resources).filter(key => !['player-search', 'walk-index'].includes(key));
  checkUniqueKeys(Object.keys(manifest.resources), keys, 'resource');
  for (const key of keys) {
    if (key === 'catalog' && table) continue;
    if (['catalog', 'featured', 'grace-walks'].includes(key) || key.startsWith('maps/')) {
      assert.equal(Buffer.compare(await edition.resource(key), await old.resource(key)), 0, key);
    }
  }
  const catalog = await old.registry('catalog');
  const sources = await old.registry('player-sources');
  const expected = review ? await withBellReview(catalog, sources, review) : catalog;
  const categories = table ? checkCategories(await edition.registry('catalog'), expected, table) : undefined;
  const launchItems = await checkKeys(catalog.items.map(row => row.id));
  const routes = new Map();
  const counts = checkSources(await edition.registry('player-sources'), sources, catalog, routes);
  const bookmarks = await checkBookmarks(edition, old);
  const graces = await old.registry('grace-walks');
  const variants = checkGraces(routes, graces);
  checkUniqueKeys(candidate.entries.keys(), routes.keys(), 'selected route');
  for (const [key, origin] of routes) {
    assert.equal(candidate.entries.get(key).origin, origin, key);
    assert.equal(baseline.entries.get(key)?.origin, origin, key);
  }
  const connections = await checkConnections(candidate, baseline, variants);
  return {launchItems, categories, selected: routes.size, omitted: baseline.entries.size - routes.size,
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
      assert.equal(old[id].digest, baseline.entries.get(id)?.sha256, id);
      assert.equal(key.slice(-2), candidate.entries.get(id).prefix, id);
      assert(isDeepStrictEqual(proof, {...old[id], digest: proof.digest}), id);
      covered.add(id);
    }
  }
  checkUniqueKeys([...covered, ...variants], candidate.entries.keys(), 'connection');
  return covered.size;
}
