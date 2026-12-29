import assert from 'node:assert/strict';

const cave = 'grace_mountaintops_main_spiritcallers_cave';
const gate = 'grace_shadow_keep_back_gate';
const caveEntry = 'grace_mountaintops_of_the_giants_mountaintops_of_the_giants_spiritcaller_cave';
const gateEntry = 'grace_shadow_keep_scaduview_shadow_keep_black_gate';

// Pin both language columns, district and ordered search aliases independently of the packer.
// 按游戏地名表独立核对中英文名、地区和有序搜索别名。
const keep = ['幽影城（后门）', '幽影城', 'Shadow Keep, Back Gate'];
const names = new Map([
  ['grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite', [
    '格密尔火山（第１休息站）', '格密尔火山', 'First Mt. Gelmir Campsite', ['格密尔火山第一休息站', '格密尔火山第1休息站']]],
  [cave, ['唤灵洞窟', '唤灵洞窟', 'Spiritcaller Cave', ["Spiritcaller's Cave"]]],
  [gate, [...keep, ['幽影城后门', 'Black Gate', 'Shadow Keep, Black Gate']]],
  [gateEntry, [...keep, []]],
  ['grace_volcano_manor_main_rykard_lord_of_blasphemy', [
    '“亵渎君王”拉卡德', '火山官邸', 'Rykard, Lord of Blasphemy', ['亵渎君王拉卡德', 'Rykard, Lord of Blasphemy Grace']]],
  [caveEntry, ['唤灵洞窟', '巨人山顶', 'Spiritcaller Cave', []]],
]);

const links = new Map([
  [gateEntry, {kind: 'catalog', layer: 'M10', seeAlso: gate}],
  [caveEntry, {kind: 'catalog', layer: 'M00', seeAlso: cave, seeAlsoArea: '唤灵洞窟'}],
]);

// Preserve all other fields for the original review. Unplaced entries must remain unplaced.
// 其余字段交给原有审查逐项核对。旧目录中的两条记录必须保留空坐标。
export function originalNames(rows, original, guide) {
  const prior = new Map(original.map(row => [row.id, row]));
  const pending = new Set(names.keys());
  const restored = rows.map(row => {
    const {id, name, area, en, aliases, position, note} = row;
    if (!names.has(id)) return row;
    assert(pending.delete(id), id);
    assert.deepEqual([name, area, en, aliases], names.get(id), id);
    const values = guide.graces[id];
    assert.equal(values?.length, 4, id);
    assert.deepEqual(values.slice(0, 3), [name, area, en], id);
    assert.deepEqual(note, links.get(id), id);
    if (links.has(id)) {
      assert.equal(position, null, id);
      assert.equal(values[3], null, id);
    } else {
      const [layer, x, y] = values[3];
      const [, , , dx, dy] = guide.assets[layer];
      assert.deepEqual(position, {layer, point: [x + dx, y + dy]}, id);
    }
    const old = prior.get(id);
    assert(old && old.aliases.length === 0, id);
    if (id === caveEntry) {
      assert.deepEqual([name, area, en], [old.name, old.area, old.en], id);
      return row;
    }
    return {...row, name: old.name, area: old.area, en: old.en, aliases: old.aliases};
  });
  assert.equal(pending.size, 0, 'Missing grace name: ' + pending.values().next().value);
  return restored;
}
