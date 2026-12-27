const tower = 'grace_caelid_greyoll_s_dragonbarrow_lennes_rise';
const shore = 'grace_liurnia_of_the_lakes_main_liurnia_lake_shore';
const gate = 'grace_gatefront';

// The ashen and royal versions of Divine Bridge have separate travel records.
// 灰城和王城的神授桥同名。只有王城的记录通过了传送资格核验。
export const ashenBridge = 'grace_leyndell_royal_capital_leyndell_ashen_capital_divine_bridge';

export const cave = {
  from: tower, via: 'grace_dragonbarrow_fork', to: 'grace_caelid_dragonbarrow_cave',
  names: ['雷恩魔法师塔', '龙墓的岔路', '龙墓洞窟'],
  item: 'accessory_bull_goat_s_talisman', site: 'site-7649fb3279e83e239052',
};

// Only the mapped entries are valid controls. The catalog also contains namesakes.
// 同名目录项不能代替地图上的赐福，四组行程都用已定位的编号。
const castle = ['flag:10000800', 'flag:10008540'];
export function requiredGates(trip, version) {
  if (!['1.0.0-alpha.30', '1.0.0-alpha.31'].includes(version) || trip.from !== shore) return [];
  return trip.to === gate ? [...castle, 'stormveil:portcullis-open', 'flag:10000850'] : [...castle];
}

export const missing = [
  {from: shore, to: 'grace_stormveil_castle_main_gateside_chamber', names: ['利耶尼亚湖（湖边）', '门旁小屋']},
  {from: shore, to: gate, names: ['利耶尼亚湖（湖边）', '关卡前方']},
  {from: tower, to: gate, names: ['雷恩魔法师塔', '关卡前方']},
  {from: tower, to: 'grace_church_of_plague', names: ['雷恩魔法师塔', '腐败病教堂']},
];
