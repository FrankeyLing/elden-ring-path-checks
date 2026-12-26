import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkGraceNotes, checkRewardNames} from './赐福与装备.mjs';

const old = {inputs: {'player-guide': '1'.repeat(64), 'player-sources': '2'.repeat(64)}};

test('Only unplaced graces may acquire notes and each reference must retain its identity', () => {
  const gate = {id: 'gate', name: '东门', area: '高原', position: null};
  const tower = {...gate, id: 'tower', position: {layer: 'M00', point: [1, 2]}};
  const note = {layer: 'M00', kind: 'catalog', seeAlso: 'tower'};
  const review = {schema: 'grace-notes@1', guideSha256: old.inputs['player-guide'],
    rows: [{id: gate.id, name: gate.name, area: gate.area, ...note}]};
  const current = {graces: [{...gate, note}, tower]};
  const baseline = {...old, graces: [gate, tower]};
  const result = checkGraceNotes(current, baseline, review);
  assert.deepEqual(result.graces, baseline.graces);
  assert.deepEqual(result.counts, {unplaced: 1, layers: 1, seeAlso: 1, landmarks: 0});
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
    assert.throws(() => checkGraceNotes(changed, baseline, table));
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
