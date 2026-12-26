import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkGraceNotes, checkRewardNames} from './赐福与装备.mjs';

const old = {inputs: {'player-guide': '1'.repeat(64), 'player-sources': '2'.repeat(64)}};

test('The original review covers only unplaced graces and preserves every reference', () => {
  const gate = {id: 'gate', name: '东门', area: '高原', position: null};
  const tower = {...gate, id: 'tower', position: {layer: 'M00', point: [1, 2]}};
  const note = {layer: 'M00', kind: 'catalog', seeAlso: 'tower'};
  const review = {schema: 'grace-notes@1', guideSha256: old.inputs['player-guide'],
    rows: [{id: gate.id, name: gate.name, area: gate.area, ...note}]};
  const current = {graces: [{...gate, note}, tower]};
  const baseline = {...old, graces: [gate, tower]};
  for (const version of ['1.0.0-alpha.19', '1.0.0-alpha.20']) {
    const result = checkGraceNotes(current, baseline, review, version);
    assert.deepEqual(result.graces, baseline.graces);
    assert.deepEqual(result.counts, {unplaced: 1, layers: 1, seeAlso: 1, landmarks: 0});
  }
  assert.throws(() => checkGraceNotes(current, baseline, review, '1.0.0-alpha.21'));
  for (const mutate of [
    (g, r) => r.guideSha256 = '0'.repeat(64),
    (g, r) => r.rows.splice(0),
    (g, r) => r.rows.push(r.rows[0]),
    g => g[0].position = tower.position,
    g => g[1].note = note,
    g => delete g[0].note,
    g => g[0].note.landmark = '山顶',
    (g, r) => g[0].note.seeAlso = r.rows[0].seeAlso = 'gate',
    (g, r) => g[0].note.layer = r.rows[0].layer = 'M10',
    (g, r) => g[0].note.point = r.rows[0].point = [3, 4],
  ]) {
    const changed = structuredClone(current), table = structuredClone(review);
    mutate(changed.graces, table);
    assert.throws(() => checkGraceNotes(changed, baseline, table, '1.0.0-alpha.20'));
  }
});

test('Mapped landmarks require a reviewed identity, layer and original coordinates', () => {
  const version = '1.0.0-alpha.21';
  const gate = {id: 'gate', name: '东门', area: '高原', position: null};
  const tower = {...gate, id: 'tower', position: {layer: 'M00', point: [1, 2]}};
  const field = {...tower, id: 'field', name: '原野', position: {layer: 'M00', point: [8, 9]}};
  const baseline = {...old, graces: [gate, tower, field]};
  const current = {graces: [
    {...gate, note: {kind: 'catalog', layer: 'M00', seeAlso: 'tower'}},
    {...tower, note: {kind: 'mapped', layer: 'M00', landmark: '城门东侧石桥'}}, field,
  ]};
  const table = {schema: 'grace-notes@2', guideSha256: old.inputs['player-guide'],
    rows: current.graces.slice(0, 2).map(({id, name, area, note}) => ({id, name, area, ...note}))};
  const result = checkGraceNotes(current, baseline, table, version);
  assert.deepEqual(result.graces, baseline.graces);
  assert.deepEqual(result.counts, {unplaced: 1, layers: 1, seeAlso: 1, landmarks: 0, mapped: 1});
  for (const previous of ['1.0.0-alpha.19', '1.0.0-alpha.20']) {
    assert.throws(() => checkGraceNotes(current, baseline, table, previous));
    assert.throws(() => checkGraceNotes(current, baseline, {...table, schema: 'grace-notes@1'}, previous));
  }
  for (const mutate of [
    (g, rows) => rows.shift(),
    (g, rows) => rows.pop(),
    (g, rows) => rows.push(rows[1]),
    (g, rows) => rows[1].id = 'missing',
    (g, rows) => rows[1].name = g[1].name = '西门',
    (g, rows) => rows[1].area = g[1].area = '沼泽',
    (g, rows) => rows[1].layer = g[1].note.layer = 'M10',
    (g, rows) => rows[1].landmark = g[1].note.landmark = ' ',
    (g, rows) => { delete rows[1].landmark; delete g[1].note.landmark; },
    (g, rows) => rows[1].seeAlso = g[1].note.seeAlso = 'tower',
    (g, rows) => rows[1].kind = g[1].note.kind = 'declared',
    (g, rows) => rows[0].kind = g[0].note.kind = 'mapped',
    (g, rows) => rows[0].landmark = g[0].note.landmark = '城楼',
    g => g[1].position.point[0]++,
    g => g[1].note.landmark = '石桥南侧',
    g => g[2].note = g[1].note,
    g => g.splice(1, 1),
  ]) {
    const copy = structuredClone(current), review = structuredClone(table);
    mutate(copy.graces, review.rows);
    assert.throws(() => checkGraceNotes(copy, baseline, review, version), assert.AssertionError);
  }
});

test('Only an explicitly reviewed catalog link can name another area', () => {
  const version = '1.0.0-alpha.21';
  const entry = {id: 'north', name: '城门', area: '高原', position: null};
  const target = {id: 'castle', name: '城门', area: '古堡', position: {layer: 'M00', point: [2, 3]}};
  const mapped = {...target, id: 'wall', name: '城墙'};
  const note = {kind: 'catalog', layer: 'M00', seeAlso: 'castle', seeAlsoArea: '古堡'};
  const landmark = {kind: 'mapped', layer: 'M00', landmark: '北塔下'};
  function read(link, other, program = version) {
    const current = {graces: [{...entry, note: link}, other]};
    const baseline = {...old, graces: [entry, other]};
    const next = program === version;
    if (next) {
      current.graces.push({...mapped, note: landmark});
      baseline.graces.push(mapped);
    }
    const review = {schema: next ? 'grace-notes@2' : 'grace-notes@1', guideSha256: old.inputs['player-guide'],
      rows: current.graces.filter(g => g.note).map(({id, name, area, note}) => ({id, name, area, ...note}))};
    return checkGraceNotes(current, baseline, review, program);
  }
  assert.equal(read(note, target).counts.seeAlso, 1);
  assert.throws(() => read(note, target, '1.0.0-alpha.20'));
  for (const mutate of [
    n => delete n.seeAlso,
    n => delete n.seeAlsoArea,
    n => n.seeAlsoArea = '另一座古堡',
    n => n.kind = 'postBattle',
    n => n.kind = 'declared',
    (n, g) => n.seeAlsoArea = g.area = ' ',
    (n, g) => n.seeAlsoArea = g.area = entry.area,
    (n, g) => g.name = '城门外',
    (n, g) => g.position.layer = 'M10',
    (n, g) => g.position = null,
  ]) {
    const changed = {...note}, other = structuredClone(target);
    mutate(changed, other);
    assert.throws(() => read(changed, other), assert.AssertionError);
  }
});

const sourceId = 'src-c54e51df88dfe12977bd', itemId = 'armor_beast_champion_armor';
const before = {name: '聚兽铠甲', en: 'Beast Champion Armor'};
const after = {name: '聚兽铠甲（轻装）', en: 'Beast Champion Armor (Altered)'};
const names = {schema: 'reward-names@1', sourceSha256: old.inputs['player-sources'],
  evidence: {
    names: 'f37a3a1ebc3d425fc74af9b85f73577557f2097f45ca82f137ef8decd46cd787',
    lot: '959681a1c55617137dce91a1a8a342e1f435d5fb6da07b9ef13e785ee561d365',
    lotId: 112903,
  }, corrections: [{sourceId, itemId, param: 721100, before, after}]};
const raw = {
  items: {[itemId]: {...before, aliases: [after.name, after.en]}, sword: {name: '长剑'}},
  sources: {
    [sourceId]: {action: '寻找聚兽铠甲', finish: '领取聚兽铠甲',
      rewards: [{item: itemId, param: 721100, ...before, finish: '核对聚兽铠甲'}]},
    start: {initialSlots: [[2001, 0, 'equip_Wep_Right', 123, 1]],
      rewards: [{item: 'sword', param: 123, name: '长剑', en: 'Sword'},
        {item: 'sword', param: 124, name: '长剑（短柄）', en: 'Sword (Short Grip)'}]},
  },
};
const current = {sources: [
  {sourceId, items: [itemId], action: '寻找聚兽铠甲（轻装）', finish: '领取聚兽铠甲（轻装）',
    details: {rewards: [{itemId, ...after, finish: '核对聚兽铠甲（轻装）'}]}},
  {sourceId: 'start', items: ['sword'], details: {
    initialSlots: [{menu: 2001, itemId: 'sword', quantity: 1}],
    rewards: [{itemId: 'sword', name: '长剑'}, {itemId: 'sword', name: '长剑（短柄）', en: 'Sword (Short Grip)'}],
  }},
]};

test('The original drop, starting menu and distinct translations must all be recoverable', () => {
  const {counts, sources} = checkRewardNames(current, old, raw, names);
  assert.deepEqual(counts, {menus: 1, alternateNames: 1, corrections: 1});
  assert.equal(sources[0].action, raw.sources[sourceId].action);
  assert.deepEqual(sources[0].details.rewards, [{itemId, name: before.name, finish: '核对聚兽铠甲'}]);
  assert.deepEqual(sources[1].details.initialSlots, [{itemId: 'sword', quantity: 1}]);
  assert.deepEqual(sources[1].details.rewards[1], {itemId: 'sword', name: '长剑（短柄）'});
  for (const mutate of [
    (a, b, t) => t.evidence.lotId++,
    (a, b, t) => t.corrections[0].param++,
    (a, b, t) => t.corrections[0].after.name = '聚兽铠甲',
    a => a.action += '。',
    a => a.finish = raw.sources[sourceId].finish,
    a => a.details.rewards[0].finish = '核对聚兽铠甲',
    a => a.details.rewards[0].en = before.en,
    (a, b) => b.initialSlots[0].menu++,
    (a, b) => delete b.initialSlots[0].menu,
    (a, b) => b.rewards[0].en = 'Sword',
    (a, b) => delete b.rewards[1].en,
    (a, b) => b.rewards.reverse(),
  ]) {
    const changed = structuredClone(current), table = structuredClone(names);
    mutate(changed.sources[0], changed.sources[1].details, table);
    assert.throws(() => checkRewardNames(changed, old, raw, table));
  }
});
