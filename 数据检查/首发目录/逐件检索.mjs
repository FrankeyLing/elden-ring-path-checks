import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openTrial} from '../../辅助/试装.mjs';
import {performance} from 'node:perf_hooks';
import {verifyGrants} from './领取关系.mjs';
import {createCatalog, openCatalog} from '@elden-ring-path/program/catalog';
import {digest} from '@elden-ring-path/program/release';
import {programVersion} from '../../辅助/程序包.mjs';
import {checkKeys} from './物品编号.mjs';

const [mode, source, expectedHash, budget, pageTest] = process.argv.slice(2);
const limitMs = Number(budget);
assert((process.argv.length === 6 || (process.argv.length === 7 && pageTest === "--indexed")) && ['file', 'pack', 'public'].includes(mode) && /^[a-f0-9]{64}$/.test(expectedHash)
  && Number.isFinite(limitMs) && limitMs > 0, 'Expected file|pack|public PATH DIGEST QUERY_LIMIT_MS [--indexed]');

async function open() {
  if (mode === 'file') {
    const bytes = await readFile(source);
    assert.equal(await digest(bytes), expectedHash);
    const data = JSON.parse(bytes);
    return {data, directory: createCatalog(data, data.snapshotId, 'internal')};
  }
  const edition = await openTrial(source, expectedHash, {audience: mode === 'public' ? 'public' : 'internal'});
  // Use the public entry for all queries. Read the verified inputs separately for completeness checks.
  // 查询统一走公共入口，独立读取经摘要核对的输入以检查遗漏。
  const directory = await openCatalog(edition);
  const data = await edition.registry('catalog');
  return {data, directory};
}

function examples(directory) {
  const hits = (text, filters) => {
    const result = directory.search(text, filters);
    assert.equal(result.text, text);
    assert.equal(result.rows.length, result.total);
    return result.rows.map(row => [row.id, row.rank]);
  };
  const stones = [['item_smithing_stone_4', 'exact'], ['item_somber_smithing_stone_4', 'contains']];
  const grades = ['锻造石(4)', '锻造石（4）', '锻造石（４）', '锻造石[4]', '锻造石【4】', '锻造石【４】'];
  for (const text of grades) assert.deepEqual(hits(text), stones);
  for (const level of [1, 5, 8]) {
    const ids = hits('锻造石(' + level + ')').map(([id]) => id);
    assert.deepEqual(ids, ['item_smithing_stone_' + level, 'item_somber_smithing_stone_' + level]);
  }
  const vow = hits('黄金树立誓');
  assert.deepEqual(vow, [['item_golden_vow', 'exact'], ['spell_golden_vow', 'exact'],
    ['ash_of_war_ash_of_war_golden_vow', 'contains']]);
  const filtered = directory.search('黄金树立誓', {kind: 'spell'});
  assert.deepEqual(filtered.rows.map(hit => hit.id), ['spell_golden_vow']);
  assert.equal(filtered.recovered.kind, 2);
  const church = hits('熏火教堂');
  assert.deepEqual(church, [['grace_caelid_main_smoldering_church', 'exact'], ['grace_smoldering_church', 'exact']]);
  assert.equal(directory.grace(church[0][0]).position, null);
  assert.deepEqual(hits('熏火教堂', {layer: 'M00'}), [church[1]]);
  const sword = directory.search('托莉娜剑').rows[0].id;
  const expected = {itemId: 'weapon_sword_of_st_trina', siteId: 'site-24b1ad210cc0d6442499',
    sourceId: 'src-a24e2e2a45e32a0d0230', claimId: 'src-a24e2e2a45e32a0d0230:site-24b1ad210cc0d6442499'};
  assert.deepEqual(directory.choices(sword)[0].target, expected);
  assert.deepEqual(directory.resolve(expected).value.target, expected);
  assert.equal(directory.resolve({...expected, claimId: 'different'}).state, 'missing');
  return {grades, vow, church, seal: expected};
}

// Mark the nearest eligible mausoleum used. A one-row page exposes sorting after pagination.
// 把最近的一座适用灵庙标为已使用。每页只列一处，就能发现先分页再排序的错误。
function checkMausoleums(directory, item, choices) {
  const ids = choices.filter(row => row.site.mausoleumId).map(row => row.site.mausoleumId);
  if (!ids.length) return 0;
  const usedMausoleums = new Set([ids[0]]);
  const available = ids.filter(id => !usedMausoleums.has(id));
  const used = ids.filter(id => usedMausoleums.has(id));
  const expected = [...available, ...used];
  for (const [offset, id] of expected.entries()) {
    const page = directory.choicePage(item, {method: '复制追忆'}, offset, 1, {usedMausoleums});
    assert.equal(page.total, ids.length, item);
    assert.deepEqual(page.rows.map(row => row.site.mausoleumId), [id], item);
  }
  assert.equal(directory.choicePage(item, {}, 0, 1).rows[0].site.mausoleumId, ids[0], item);
  return ids.length;
}

// All scene-specific bookmarks must remain reachable after ranking and pagination.
// 列表按地点分页后，各个场景的原书签仍须可达。
function checkScenes(directory, item, choices, size) {
  const spots = new Map();
  for (const row of choices) {
    const key = row.site.sameSpot ?? row.site.siteId;
    if (!spots.has(key)) spots.set(key, []);
    spots.get(key).push(row.target);
  }
  const expected = [...spots.values()];
  for (let offset = 0; offset < expected.length; offset += size) {
    const page = directory.choicePage(item, {}, offset, size, {groupScenes: true});
    assert.equal(page.total, expected.length, item);
    const actual = page.rows.map(row => [row.target, ...(row.alternatives ?? []).map(peer => peer.target)]);
    assert.deepEqual(actual, expected.slice(offset, offset + size), item);
  }
  return expected.length;
}

function verify(data, directory) {
  const missing = [], overdue = [], durations = [], missingSources = [];
  const indexes = {pages: 0, sites: 0, mausoleumPages: 0};
  if (pageTest) {
    assert.equal(typeof directory.choicePage, 'function');
    assert.equal(typeof directory.getBySite, 'function');
  }
  let bookmarks = 0, noMap = 0, tasks = 0, withdrawn = 0;
  const started = performance.now();
  const grants = verifyGrants(data, directory);
  // Test the three published order groups independently of the route distances.
  // 不同取法分组后再比较距离，单独核对三组的先后次序。
  const availableFirst = grants && programVersion !== '1.0.0-alpha.10';
  const rank = method => grants ? ({'复制追忆': availableFirst ? -1 : 1, '初始装备': 2}[method] ?? 0) : 0;
  const byItem = new Map(data.items.map(item => [item.id, []]));
  for (const source of data.sources) {
    for (const item of source.items) byItem.get(item).push(source);
    if (source.taskClaimId) tasks++;
    for (const site of source.sites) {
      assert.deepEqual(directory.itemsAt(site.siteId), site.eligibleItems ?? source.items, site.siteId);
    }
  }
  for (const item of data.items) {
    const start = performance.now();
    const hits = directory.search(item.name, {}, 0, 200);
    const duration = performance.now() - start;
    durations.push(duration);
    if (duration > limitMs) overdue.push({id: item.id, ms: duration});
    const found = hits.rows.find(row => row.id === item.id && row.rank === 'exact');
    if (!found) missing.push(item.id);
    else assert.deepEqual(directory.named(item.id), found.entry, item.id);

    const stages = new Map(item.sequence?.map(({source}, index) => [source, index]));
    const order = row => stages.get(row.sourceId) ?? rank(row.method);
    const sources = byItem.get(item.id).sort((a, b) => order(a) - order(b));
    if (!sources.length) missingSources.push(item.id);
    assert.deepEqual(directory.sources(item.id).map(row => row.sourceId), sources.map(row => row.sourceId), item.id);
    const expected = new Map();
    for (const row of sources) {
      for (const site of row.sites) {
        if (!site.eligibleItems || site.eligibleItems.includes(item.id)) expected.set(site.siteId, {site, sourceId: row.sourceId});
      }
    }
    const choices = directory.choices(item.id);
    if (item.sequence) assert.deepEqual(choices.map(row => row.target.sourceId),
      item.sequence.map(step => step.source), item.id);
    if (!choices.length) noMap++;
    if (pageTest) {
      if (availableFirst) indexes.mausoleumPages += checkMausoleums(directory, item.id, choices);
      const pageSize = 50;
      if (choices.some(({site}) => site.sameSpot)) {
        const locations = checkScenes(directory, item.id, choices, pageSize);
        indexes.groupedItems = (indexes.groupedItems ?? 0) + 1;
        indexes.alternateRoutes = (indexes.alternateRoutes ?? 0) + choices.length - locations;
      }
      for (let offset = 0; offset < Math.max(1, choices.length); offset += pageSize) {
        const page = directory.choicePage(item.id, {}, offset, pageSize);
        assert.equal(page.offset, offset);
        assert.equal(page.total, choices.length);
        assert.deepEqual(page.rows, choices.slice(offset, offset + pageSize), item.id);
        indexes.pages++;
      }
    }
    let last = 0, group = -1;
    for (const {target, site, source, recordId} of choices) {
      const row = expected.get(site.siteId);
      assert(row, site.siteId);
      expected.delete(site.siteId);
      assert.deepEqual(target, {itemId: item.id, sourceId: row.sourceId,
        siteId: row.site.siteId, claimId: row.site.claimId});
      assert.deepEqual(site.position, row.site.position);
      if (pageTest) {
        assert.deepEqual(directory.getBySite(item.id, site.siteId)?.target, target);
        indexes.sites++;
      }
      const next = order(source);
      if (grants) assert.equal(recordId, directory.getBySite(item.id, site.siteId).recordId);
      assert(next >= group && (next > group || site.access.meters >= last), site.siteId);
      group = next;
      last = site.access.meters;
      const saved = directory.bookmark([target.sourceId, target.siteId, target.itemId].join('~'));
      assert.equal(saved.state, 'resolved', target.siteId);
      assert.deepEqual(saved.value.target, target);
      assert.equal(saved.value.recordId, recordId);
      assert.deepEqual(saved.value.site.position, row.site.position);
      if (++bookmarks % 10000 === 0) console.error('Verified bookmarks', bookmarks);
    }
    assert.equal(expected.size, 0, item.id);
  }
  if (pageTest && availableFirst) assert(indexes.mausoleumPages > 0, 'Missing mausoleum coverage');
  for (const [siteId, sourceId] of Object.entries(data.withdrawn)) {
    const source = data.sources.find(row => row.sourceId === sourceId);
    if (source) {
      const answer = directory.bookmark([sourceId, siteId, source.items[0]].join('~'));
      assert.equal(answer.state, 'withdrawn', siteId);
      withdrawn++;
    }
    assert.deepEqual(directory.itemsAt(siteId), [], siteId);
  }

  durations.sort((a, b) => a - b);
  return {searched: durations.length, missing, missingSources, limitMs, overdue, indexes,
    p95Ms: durations[Math.ceil(durations.length * .95) - 1], maxMs: durations.at(-1),
    grants, bookmarks, taskSources: tasks, itemsWithoutMapChoices: noMap, withdrawn,
    elapsedMs: Math.round(performance.now() - started)};
}

const {data, directory} = await open();
const launchKeys = await checkKeys(data.items.map(row => row.id));
const cases = examples(directory);
const results = verify(data, directory);
console.log(JSON.stringify({programVersion, mode, expectedHash, snapshotId: data.snapshotId,
  audience: data.audience, launchKeys, items: data.items.length, graces: data.graces.length,
  sources: data.sources.length, sites: data.sources.reduce((n, row) => n + row.sites.length, 0),
  cases, ...results}, null, 2));
if (results.missing.length || results.missingSources.length || results.overdue.length) process.exitCode = 1;
