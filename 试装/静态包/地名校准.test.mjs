import assert from 'node:assert/strict';
import {test} from 'node:test';
import {originalPositions} from './地图校准.mjs';

function sample() {
  const rows = [
    ['grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite',
      '格密尔火山（第１休息站）', '格密尔火山', 'First Mt. Gelmir Campsite', ['格密尔火山第一休息站', '格密尔火山第1休息站']],
    ['grace_mountaintops_main_spiritcallers_cave', '唤灵洞窟', '唤灵洞窟', 'Spiritcaller Cave', ["Spiritcaller's Cave"]],
    ['grace_shadow_keep_back_gate', '幽影城（后门）', '幽影城', 'Shadow Keep, Back Gate',
      ['幽影城后门', 'Black Gate', 'Shadow Keep, Black Gate']],
    ['grace_volcano_manor_main_rykard_lord_of_blasphemy', '“亵渎君王”拉卡德', '火山官邸', 'Rykard, Lord of Blasphemy',
      ['亵渎君王拉卡德', 'Rykard, Lord of Blasphemy Grace']],
    ['grace_shadow_keep_scaduview_shadow_keep_black_gate', '幽影城（后门）', '幽影城', 'Shadow Keep, Back Gate', []],
    ['grace_mountaintops_of_the_giants_mountaintops_of_the_giants_spiritcaller_cave',
      '唤灵洞窟', '巨人山顶', 'Spiritcaller Cave', []],
  ];
  const guide = {assets: {M00: ['map', 10, 10, 0, 0], M10: ['map', 10, 10, -1, -2]}, graces: {}};
  const graces = rows.map(([id, name, area, en, aliases], i) => {
    const layer = i === 2 || i === 4 ? 'M10' : 'M00';
    const position = i > 3 ? null : {layer, point: i === 2 ? [2, 2] : [3, 4]};
    guide.graces[id] = [name, area, en, position && [layer, 3, 4]];
    return {id, name, area, en, aliases, position};
  });
  graces[4].note = {kind: 'catalog', layer: 'M10', seeAlso: graces[2].id};
  graces[5].note = {kind: 'catalog', layer: 'M00', seeAlso: graces[1].id, seeAlsoArea: graces[1].area};
  const prior = structuredClone(graces);
  for (const row of prior.slice(0, 5)) Object.assign(row, {name: '旧名', en: 'Former', area: '旧区', aliases: []});
  prior[5].note = {kind: 'catalog', layer: 'M00'};
  const notes = {rows: prior.slice(4).map(({id, name, area, note}) => ({id, name, area, ...note}))};
  const original = {graces: prior, sources: []};
  const current = {graces, sources: []};
  return {graces, guide, current, original, notes, check: () => originalPositions(current, original, notes, guide)};
}

test('Five corrected labels and one catalog link restore the reviewed edition without changing the input', () => {
  const {original, notes, current, check} = sample();
  const before = structuredClone(current);
  assert.deepEqual(check(), original);
  assert.deepEqual(current, before);
  assert.deepEqual(originalPositions(original, original, notes), original);
  current.graces.push({id: 'other', name: '新名称', position: null});
  assert.equal(check().graces.at(-1).name, '新名称');
});

test('Reject incomplete changes, mixed labels, changed positions and redirects to unrelated graces', () => {
  for (const change of [
    rows => rows.pop(),
    rows => rows.push(rows[0]),
    rows => rows[0].name = '格密尔火山（第1休息站）',
    rows => rows[1].area = '巨人山顶',
    rows => rows[2].aliases.reverse(),
    rows => rows[3].en += ' Grace',
    rows => rows[4].name = '幽影城 / Black Gate',
    rows => rows[4].note.seeAlso = rows[0].id,
    rows => rows[5].note.seeAlso = rows[2].id,
    rows => delete rows[5].note.seeAlsoArea,
    rows => rows[5].position = rows[1].position,
    rows => rows[2].position.point[1]++,
    (rows, guide) => guide.graces[rows[1].id][2] = "Spiritcaller's Cave",
    (rows, guide) => guide.graces[rows[5].id][3] = ['M00', 1, 2],
  ]) {
    const {check, graces, guide} = sample();
    change(graces, guide);
    assert.throws(check, assert.AssertionError);
  }
});
