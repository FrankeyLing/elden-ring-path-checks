import {source as program} from '../../源码.mjs';
import {hasMixedRoutes} from '../../试装/版本.mjs';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {createCatalog, nameKey} = await import(program('core/dist/catalog/index.js'));
const {version} = JSON.parse(readFileSync(program('core/package.json')));

const snapshot = '7'.repeat(64);
const named = (id, name, kind, aliases = []) => ({id, name, kind, aliases, en: ''});
const position = {layer: 'M00', point: [30, 200]};
const site = (siteId, meters) => ({siteId, claimId: 'award-' + siteId, name: '宝箱', area: '盖利德', position,
  access: {level: 'walk', routeId: 'route-' + siteId, origin: 'church', meters}});
const data = {
  format: 1, snapshotId: snapshot, rulesVersion: 'test', audience: 'internal',
  items: [named('normal', '锻造石【４】', 'item', ['Smithing Stone [4]']),
    named('somber', '失色锻造石【４】', 'item'), named('unavailable', '锻造石【４】', 'item')],
  graces: [{...named('church', '熏火教堂', 'grace'), area: '盖利德', position},
    {...named('other', '熏火教堂', 'grace'), area: '盖利德', position: null}],
  sources: [{sourceId: 'chests', items: ['normal', 'somber'], method: '拾取', title: '宝箱', action: '开箱',
    finish: '领取', requirements: [], sites: [site('north', 116), site('south', 114)], taskClaimId: null}],
  withdrawn: {old: 'chests'},
};
const open = (doc = data) => createCatalog(doc, snapshot, 'internal');

test('group after ranking and filtering without dropping a bookmark or inventing a claim', () => {
  const doc = structuredClone(data);
  const [a, b] = doc.sources[0].sites;
  a.sameSpot = b.sameSpot = a.siteId;
  b.access.origin = 'other';
  const catalog = open(doc);
  const page = options => catalog.choicePage('normal', {}, 0, 1, {groupScenes: true, ...options});
  assert.equal(catalog.choices('normal').length, 2);
  assert.equal(page().total, 1);
  assert.equal(page().rows[0].site.siteId, b.siteId);
  assert.equal(page().rows[0].alternatives[0].site.siteId, a.siteId);
  assert.equal(catalog.getBySite('normal', b.siteId).recordId, b.claimId);
  const ranked = page({approaches: new Map([['church', {meters: 10}]])});
  assert.equal(ranked.rows[0].site.siteId, a.siteId);
  const scoped = page({origins: new Set(['church'])});
  assert.equal(scoped.rows[0].site.siteId, a.siteId);
  assert.equal(scoped.recovered.origins, 0);
  assert.equal(scoped.rows[0].alternatives, undefined);
  assert.equal(page({origins: new Set()}).recovered.origins, 1);
  assert.equal(page({excludeClaims: new Set([b.claimId])}).rows[0].site.siteId, a.siteId);
  b.position = {...position, point: [31, 200]};
  assert.throws(() => open(doc), /sameSpot/);
  b.position = a.position;
  b.sameSpot = 'unrelated';
  assert.throws(() => open(doc), /sameSpot/);
});

if (hasMixedRoutes(version, 82)) test('use the selected terrain before grouping sites and paginating by distance', () => {
  const doc = structuredClone(data);
  const [intact, crater] = doc.sources[0].sites;
  intact.sameSpot = crater.sameSpot = intact.siteId;
  // A different chest lies between the two distances. The selected scene must determine the page.
  // 同一个宝箱的两条走法相差两米。另一个宝箱的路程居中，所以切换地形会改变分页顺序。
  const other = site('other-chest', 115);
  doc.sources[0].sites.push(other);
  const catalog = open(doc);
  const page = (offset, options) => catalog.choicePage('normal', {}, offset, 1, {groupScenes: true, ...options});
  const terrain = {matchesScene: entry => entry.siteId === intact.siteId};
  assert.equal(page(0).rows[0].site.siteId, crater.siteId);
  assert.equal(page(0, terrain).rows[0].site.siteId, other.siteId);
  const {rows: [chosen], total} = page(1, {...terrain, approaches: new Map([['church', {meters: 500}]])});
  assert.equal(total, 2);
  assert.equal(chosen.target.siteId, intact.siteId);
  assert.deepEqual(chosen.alternatives.map(row => row.target.siteId), [crater.siteId]);
  assert.equal(catalog.resolve({itemId: 'normal', siteId: crater.siteId}).value.site.siteId, crater.siteId);
  const filtered = page(0, {...terrain, guided: entry => entry.siteId === intact.siteId});
  assert.equal(filtered.total, 1);
  assert.equal(filtered.rows[0].target.siteId, intact.siteId);
  assert.equal(filtered.rows[0].alternatives, undefined);
  assert.equal(filtered.recovered.guided, 1);
});

test('a label may point to a namesake but never supplies a navigable position', () => {
  const doc = structuredClone(data);
  const note = {kind: 'catalog', layer: 'M00', seeAlso: 'church'};
  doc.graces[1].note = note;
  const catalog = open(doc);
  assert.equal(catalog.grace('other').position, null);
  assert.equal(catalog.grace('other').note.seeAlso, 'church');
  assert.equal(catalog.search('熏火教堂', {layer: 'M00'}).total, 1);
  for (const patch of [{layer: 'M01'}, {seeAlso: 'other'}, {seeAlso: 'gone'}, {landmark: '冲突'}]) {
    doc.graces[1].note = {...note, ...patch};
    assert.throws(() => open(doc), /seeAlso/);
  }
  doc.graces[1].note = note;
  doc.graces[0].area = '湖之利耶尼亚';
  assert.throws(() => open(doc), /seeAlso/);
});

test('an old region can name the precise subarea of a checked namesake', () => {
  const doc = structuredClone(data);
  doc.graces[0].area = '桂奥尔龙墓';
  const note = {kind: 'catalog', layer: 'M00', seeAlso: 'church', seeAlsoArea: '桂奥尔龙墓'};
  doc.graces[1].note = note;
  assert.equal(open(doc).grace('other').area, '盖利德');
  for (const patch of [{kind: 'declared'}, {layer: 'M01'}, {seeAlso: undefined},
    {seeAlsoArea: '盖利德'}, {seeAlsoArea: '宁姆格福'}, {seeAlsoArea: ''}]) {
    doc.graces[1].note = {...note, ...patch};
    assert.throws(() => open(doc), /seeAlso/);
  }
});

test('mapped landmarks belong to one verified plane and cannot redirect a pin', () => {
  const doc = structuredClone(data);
  const note = {kind: 'mapped', layer: 'M00', landmark: '教堂入口'};
  doc.graces[0].note = note;
  assert.deepEqual(open(doc).grace('church').position, position);
  for (const patch of [{kind: 'catalog'}, {layer: 'M01'}, {seeAlso: 'other'}, {landmark: ' '}, {landmark: null}]) {
    doc.graces[0].note = {...note, ...patch};
    assert.throws(() => open(doc), /church\.note/);
  }
  doc.graces[0].note = note;
  doc.graces[1].note = note;
  assert.throws(() => open(doc), /other\.note/);
});

test('acquisition steps outrank distance and keep separate claim keys', () => {
  const sequence = [{source: 'boss', action: '取得'}, {source: 'tower', action: '恢复'}];
  const doc = {...data, items: [{...data.items[0], sequence}],
    sources: ['tower', 'boss'].map((sourceId, i) => ({
      ...data.sources[0], sourceId, items: ['normal'], sites: [site(sourceId, 5 + i * 90)],
    }))};
  const catalog = createCatalog(doc, snapshot, 'internal');
  const ids = rows => rows.map(r => r.source.sourceId);
  const approaches = new Map([['church', {meters: 120}]]);
  assert.deepEqual(ids(catalog.choices('normal')), ['boss', 'tower']);
  assert.deepEqual(catalog.sources('normal').map(s => s.sourceId), ['boss', 'tower']);
  assert.deepEqual(ids(catalog.choicePage('normal', {}, 0, 1, {approaches}).rows), ['boss']);
  const excludeClaims = new Set([catalog.choices('normal')[0].recordId]);
  assert.deepEqual(ids(catalog.choicePage('normal', {}, 0, 2, {approaches, excludeClaims}).rows), ['tower']);
  for (const invalid of [[], [sequence[1], sequence[1]], [sequence[0], {...sequence[1], source: 'unknown'}]]) {
    assert.throws(() => createCatalog({...doc, items: [{...doc.items[0], sequence: invalid}]}, snapshot, 'internal'));
  }
});

test('accepts old claim keys without redirecting a site bookmark or chaining aliases', () => {
  const doc = structuredClone(data);
  const target = 'award-north/normal';
  doc.sources[0].details = {mode: 'item', needs: [], flags: [], repeat: '', alternatives: [],
    rewards: doc.items.slice(0, 2).map(({id, name}) => ({itemId: id, name, quantity: 1,
      sharedId: id === 'normal' ? target : undefined}))};
  doc.previousClaims = {'award-south': [target], 'award-north': [target, 'award-north/somber']};
  const catalog = open(doc);
  const result = catalog.bookmark('chests~south~normal');
  assert.equal(result.value.target.claimId, 'award-south');
  assert.equal(result.value.recordId, target);
  assert(catalog.hasClaim('award-south'));
  assert.deepEqual(catalog.choicePage('normal', {}, 0, 2, {excludeClaims: new Set([target])}).rows, []);
  for (const invalid of [[], [target, target], ['ghost'], ['award-north'], ['invalid//name']])
    assert.throws(() => open({...doc, previousClaims: {...doc.previousClaims, 'award-south': invalid}}));
  assert.throws(() => open({...doc, previousClaims: {[target]: ['award-north/somber']}}));
});

test('full categories follow literal matches without claiming them as aliases', () => {
  const doc = structuredClone(data);
  Object.assign(doc.items[0], {kind: 'spell', name: '火焰', category: 'incantation'});
  Object.assign(doc.items[1], {name: '祷告书'});
  const catalog = open(doc);
  assert.deepEqual(catalog.search('祷告').rows.map(({id, field}) => [id, field]),
    [['somber', 'name'], ['normal', 'category']]);
  assert.equal(catalog.search('祷').total, 1);
  assert.equal(catalog.search('祷告', {kind: 'spell'}).total, 1);
  for (const category of ['accessory', 'unknown', 'constructor', null]) {
    doc.items[0].category = category;
    assert.throws(() => open(doc), /names/);
  }
});

test('a historic map name retains its region and never rewrites unrelated items', () => {
  const doc = structuredClone(data);
  doc.items[0].name = '地图碎片：谷底';
  doc.items[1].name = '旧地图碎片：谷底';
  const directory = open(doc);
  const matches = directory.search('地图残片');
  assert.equal(matches.total, 1);
  assert.equal(matches.rows[0].field, 'alias');
  assert.equal(matches.rows[0].label, '地图残片：谷底');
  assert.equal(directory.search('地图残片:谷底').rows[0].id, 'normal');
  assert.equal(directory.search('地图碎片：谷底').rows[0].field, 'name');
});

test('a reward available at only one site cannot leak through a grouped source', () => {
  const doc = structuredClone(data);
  doc.sources[0].sites[1].eligibleItems = ['somber'];
  const c = open(doc);
  assert.deepEqual(c.itemsAt('south'), ['somber']);
  assert.equal(c.getBySite('normal', 'south'), undefined);
  assert.equal(c.bookmark('chests~south~normal').state, 'missing');
  assert.equal(c.resolve({itemId: 'normal'}).value.target.siteId, 'north');
  doc.sources[0].sites[0].eligibleItems = ['somber'];
  assert.throws(() => open(doc), /availability/);
});

test('approach distance sorts the whole set before pagination and preserves local order', () => {
  const doc = structuredClone(data);
  doc.sources[0].sites[1].access.origin = 'other';
  doc.graces[1].position = position;
  const c = open(doc);
  const approaches = new Map([['church', {meters: 0, transfers: 0}], ['other', {meters: 10, transfers: 0}]]);
  assert.equal(c.choicePage('normal', {}, 0, 1, {approaches}).rows[0].site.siteId, 'north');
  assert.equal(c.choicePage('normal', {}, 0, 1).rows[0].site.siteId, 'south');
});

test('recovery counts relax one filter on the same pickup, including off-screen rows', () => {
  const c = open();
  const availability = {excludeClaims: new Set(['award-north']), guided: s => s.siteId !== 'south'};
  const result = c.choicePage('normal', {}, 0, 1, availability);
  assert.equal(result.total, 0);
  assert.deepEqual(result.recovered, {unclaimed: 1, origins: 0, guided: 1});
  assert.deepEqual(c.choicePage('normal', {}, 0, 1, {...availability, origins: new Set()}).recovered,
    {unclaimed: 0, origins: 0, guided: 0});
  assert.equal(c.graceList('熏火教堂').length, 2);
  assert.equal(c.graceList('', '盖利德', new Set(['church'])).length, 1);
});

test('normalized grades retain exact and partial matches without merging names', () => {
  const directory = open();
  for (const text of ['锻造石(4)', '锻造石【4】', '锻造石【４】', '锻造石（４）']) {
    const hits = directory.search(text);
    assert.equal(hits.text, text);
    assert.deepEqual(hits.rows.map(h => [h.id, h.rank]), [['normal', 'exact'], ['somber', 'contains']]);
  }
  assert.notEqual(nameKey('锻造石(1)'), nameKey('锻造石(10)'));
  assert.equal(directory.search('Smithing Stone (4)').rows[0].field, 'alias');
  assert.equal(directory.search('锻造石(4)', {}, 1, 1).rows[0].id, 'somber');
  assert.equal(directory.search('锻造石(4)', {method: '商店购买'}).recovered.method, 2);
  assert.equal(directory.search('熏火教堂').total, 2);
  assert.equal(directory.search('熏火教堂', {layer: 'M00'}).total, 1);
});

test('choice, bookmark and map retain one target and its full grant', () => {
  const c = open();
  const options = c.resolve({itemId: 'normal'});
  assert.equal(options.state, 'choose');
  assert.equal(options.candidates[0].site.access.meters, 114);
  assert.deepEqual(c.itemsAt('south'), ['normal', 'somber']);
  const target = c.bookmark('chests~south~normal').value.target;
  assert.deepEqual(target, c.choices('normal')[0].target);
  assert.equal(c.resolve({...target, claimId: 'award-north'}).state, 'missing');
  assert.equal(c.bookmark('chests~old~normal').state, 'withdrawn');
  assert.notEqual(c.choices('normal')[1].target.claimId, target.claimId);
  assert.equal(c.choices('somber')[0].target.claimId, target.claimId);
});

test('reject cross-version, duplicate sites and unknown origins before querying', () => {
  assert.throws(() => open({...data, audience: 'public'}), /audience/);
  assert.throws(() => open({...data, snapshotId: 'a'.repeat(64)}), /snapshot/);
  const copy = structuredClone(data);
  copy.sources[0].sites[1].siteId = 'north';
  assert.throws(() => open(copy), /site/);
  assert.throws(() => open({...data, graces: []}), /access/);
});

test('a site must grant the requested item and match the exact bookmark', () => {
  const c = open();
  const normal = c.getBySite('normal', 'south');
  const somber = c.getBySite('somber', 'south');
  assert.deepEqual(normal, c.bookmark('chests~south~normal').value);
  assert.equal(normal.target.claimId, somber.target.claimId);
  assert.notEqual(normal.target.itemId, somber.target.itemId);
  assert.equal(c.getBySite('unavailable', 'south'), undefined);
  assert.equal(c.getBySite('normal', 'old'), undefined);
  for (const mismatch of [{sourceId: 'wrong'}, {siteId: 'gone'}, {claimId: 'award-north'}]) {
    const result = c.resolve({...normal.target, ...mismatch});
    assert.equal(result.state, 'missing');
    assert.deepEqual(result.candidates, c.choices('normal'));
  }
  assert.deepEqual(c.resolve({itemId: 'normal', claimId: 'award-south'}).value, normal);
});

test('location pages use one distance order across sources and preserve ties after filtering', () => {
  const extra = {...data.sources[0], sourceId: 'drops', items: ['normal'], method: '掉落',
    sites: [site('west', 114), {...site('east', 114), area: '宁姆格福'}]};
  const c = open({...data, sources: [...data.sources, extra]});
  const choices = c.choices('normal');
  assert.deepEqual(choices.map(row => row.site.siteId), ['east', 'south', 'west', 'north']);
  const page = c.choicePage('normal', {}, 1, 2);
  assert.deepEqual(page, {offset: 1, total: 4, rows: choices.slice(1, 3)});
  assert.deepEqual(c.choicePage('normal', {area: '盖利德'}, 1, 1), {offset: 1, total: 3, rows: [choices[2]]});
  assert.deepEqual(c.choicePage('normal', {method: '拾取', layer: 'M00'}).rows, [choices[1], choices[3]]);
  assert.deepEqual(c.choicePage('normal', {kind: 'weapon'}).rows, []);
  assert.deepEqual(c.choicePage('normal', {}, 4, 1), {offset: 4, total: 4, rows: []});
  assert.deepEqual(c.choicePage('missing'), {offset: 0, total: 0, rows: []});
  for (const [offset, limit] of [[-1, 1], [0, 0], [0, 201], [1.5, 1], [0, Infinity]]) {
    assert.throws(() => c.choicePage('normal', {}, offset, limit), RangeError);
  }
});

test('opening a deep bookmark or requesting one row does not rescan unrelated sites', () => {
  const entries = Array.from({length: 501}, (_, i) => site('site-' + i, i));
  let reads = 0;
  for (const row of entries) {
    const value = row.access;
    Object.defineProperty(row, 'access', {get() { reads++; return value; }});
  }
  const c = open({...data, sources: [{...data.sources[0], sites: entries.reverse()}]});
  reads = 0;
  assert.equal(c.choicePage('normal', {}, 499, 1).rows[0].target.siteId, 'site-499');
  assert.equal(c.bookmark('chests~site-500~normal').value.target.siteId, 'site-500');
  assert.equal(reads, 0);
});
