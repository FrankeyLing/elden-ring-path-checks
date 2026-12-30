import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {graceDescriptions, originEntrance, selectionRows, walkingChoices} = await import(program('player/views/graces.js'));

const entries = [
  {id: 'old', name: '熏火教堂', area: '盖利德', position: null,
    note: {kind: 'catalog', layer: 'M00', seeAlso: 'mapped'}},
  {id: 'mapped', name: '熏火教堂', area: '盖利德', position: {layer: 'M00', point: [10, 10]}},
  {id: 'east', name: '腐败旁露台', area: '盖利德', position: {layer: 'M00', point: [21, 21]}},
  {id: 'lower', name: '井底', area: '盖利德', position: {layer: 'M01', point: [11, 11]}},
];

const matches = ['far', 'island', 'crater', 'gate', 'town'].map(id => ({id}));
const reach = {
  costs: new Map([['gate', {meters: 0}], ['town', {meters: 120}], ['far', {meters: 340}]]),
  complete: true, conditional: new Set(['crater']),
};

test('a destination filter keeps terrain choices separate from distances and excludes its start', () => {
  const visible = walkingChoices(matches, reach, {fixed: 'gate'});
  assert.equal(visible.length, matches.length);
  assert.equal(visible.find(row => row.id === 'gate').same, true);
  assert.equal(visible.find(row => row.id === 'island').meters, undefined);
  assert.deepEqual(walkingChoices(matches, reach, {fixed: 'gate', only: true}), [
    {id: 'town', meters: 120}, {id: 'far', meters: 340}, {id: 'crater', conditional: true},
  ]);
});

test('overland includes complete directions without treating them as measured walks or transfers', () => {
  const routes = {...reach, guided: new Set(['island']), transfers: new Map([['island', {meters: 12}]])};
  const options = {fixed: 'gate', tail: 9};
  const rows = walkingChoices(matches, routes, {...options, overland: true});
  const mixed = {...routes, guided: new Set(['gate', 'town', 'crater', 'island'])};
  assert.equal(selectionRows(matches, mixed, {...options, only: true}).omitted, 1);
  assert.equal(selectionRows(matches, mixed, {...options, overland: true}).omitted, 0);
  assert.deepEqual(rows.find(row => row.id === 'island'), {id: 'island', guided: true});
  assert.equal(rows.find(row => row.id === 'town').meters, 129);
  assert(!rows.some(row => row.id === 'gate'));
  assert(!walkingChoices(matches, routes, {...options, only: true}).some(row => row.id === 'island'));
  const preview = {...reach, guidedPreview: new Set(['town', 'island', 'crater'])};
  assert.deepEqual(walkingChoices(matches, preview, {...options, overland: true}),
    rows.map(row => row.id === 'island' ? {...row, guidedPreview: true} : row));
  assert.equal(selectionRows(matches, preview, {...options, only: true}).omitted, 1);
});

test('a pickup keeps its local grace and adds the last leg exactly once even when it is zero', () => {
  assert.deepEqual(walkingChoices(matches, reach, {tail: 99, only: true}), [
    {id: 'gate', meters: 99}, {id: 'town', meters: 219}, {id: 'far', meters: 439},
    {id: 'crater', conditional: true},
  ]);
  assert.deepEqual(walkingChoices(matches, reach, {tail: 0})[0], {id: 'gate', meters: 0});
});

test('search order and region limits survive a partial or filtered search', () => {
  const region = matches.slice(0, 3);
  const before = structuredClone(region);
  const filter = {term: '教堂', only: true, fixed: 'gate'};
  const partial = walkingChoices(region, {...reach, complete: false}, filter);
  assert.deepEqual(partial.map(row => row.id), ['far', 'island', 'crater']);
  assert.deepEqual(walkingChoices(region, reach, filter).map(row => row.id), ['far', 'crater']);
  assert.deepEqual(region, before);
});

test('a catalog reference identifies the mapped namesake without acquiring its routes', () => {
  const source = structuredClone(entries);
  const describe = graceDescriptions(entries, {mapped: 18});
  assert.equal(describe(entries[0]), '盖利德 · 地表 · 旧目录 · 位置待核对 · 可定位的同名赐福在「腐败旁露台」西北侧 · 仅供登记');
  assert.equal(describe(entries[1]), '盖利德 · 地表 · 「腐败旁露台」西北侧 · 可从这里出发 · 18 组来源');
  assert.equal(graceDescriptions(entries.toReversed(), {mapped: 18})(entries[0]), describe(entries[0]));
  assert.deepEqual(entries, source);
});

test('a checked entrance takes precedence over a distant landmark in both labels', () => {
  const graces = structuredClone(entries);
  graces[1].note = {kind: 'mapped', layer: 'M00', landmark: '升降机底部'};
  graces[0].note.seeAlsoArea = graces[1].area = '盖尔坑道';
  for (const list of [graces, graces.slice(0, 2)]) {
    const describe = graceDescriptions(list, {});
    assert.match(describe(list[0]), /可定位的同名赐福在盖尔坑道（升降机底部） · 仅供登记$/);
    assert.equal(describe(list[1]), '盖尔坑道 · 地表 · 升降机底部 · 可定位 · 暂无当地取法');
  }
});

test('a missing reference, absent layer or historical name alone cannot supply a landmark', () => {
  const old = {...entries[0], note: undefined};
  const battle = {id: 'return', area: '深根底层', name: '死龙', position: null,
    note: {kind: 'postBattle', layer: 'M01', landmark: '返回死王子宝座'}};
  const describe = graceDescriptions([old, ...entries.slice(1), battle], {});
  assert.equal(describe(old), '盖利德 · 位置待核对 · 仅供登记');
  assert.equal(describe(battle), '深根底层 · 地下 · 战后状态 · 返回死王子宝座 · 位置待核对 · 仅供登记');
  assert.doesNotMatch(graceDescriptions(entries.slice(0, 2), {})(entries[0]), /同名|undefined/);
});

test('an entrance explanation requires a complete search with no other start', () => {
  const id = 'grace_ainsel_river_main_astel_naturalborn_of_the_void';
  const empty = {complete: true, costs: new Map([[id, {meters: 0}]]), conditional: new Set()};
  assert.equal(originEntrance(id, empty).start, 'grace_grand_cloister');
  assert.equal(originEntrance(id, {...empty, complete: false}), undefined);
  assert.equal(originEntrance(id, {...empty, guided: new Set(['via'])}), undefined);
  assert.equal(originEntrance(id, {...empty, guidedPreview: new Set(['via'])}), undefined);
  assert.equal(originEntrance(id, {...empty, conditional: new Set(['gate'])}), undefined);
  assert.equal(originEntrance(id, {...empty, costs: new Map([['elsewhere', {meters: 0}]])}), undefined);
});

test('the origin picker follows the capital transition / 未选起点时按本周目进度选择桥面', () => {
  const empty = {complete: true, costs: new Map(), conditional: new Set()};
  const tower = 'grace_caelid_greyoll_s_dragonbarrow_isolated_divine_tower';
  const opened = new Set(['leyndell:pre-ash', 'flag:11000600']);
  assert.equal(originEntrance(tower, empty).start, 'grace_leyndell_royal_capital_main_divine_bridge');
  assert.equal(originEntrance(tower, empty, {opened}).trail.routeId, 'walk-7a3d5dc88295dd');
  opened.add('flag:13000800');
  assert.equal(originEntrance(tower, empty, {opened}).trail.routeId, 'walk-9a6b7a47bd5391');
  assert.equal(originEntrance(tower, {...empty, complete: false}, {opened}), undefined);
});

test('only the ashen bridge uses the return tower instruction', () => {
  const empty = {complete: true, costs: new Map(), conditional: new Set()};
  assert.equal(originEntrance('grace_leyndell_royal_capital_main_divine_bridge', empty), undefined);
  const bridge = 'grace_leyndell_royal_capital_leyndell_ashen_capital_divine_bridge';
  assert.match(originEntrance(bridge, empty).title, /归还塔/);
  assert.equal(originEntrance(bridge, {...empty, guidedPreview: new Set(['via'])}), undefined);
});
