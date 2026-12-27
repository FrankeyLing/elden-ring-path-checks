import {hasMixedRoutes} from '../../试装/版本.mjs';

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
  if (trip.from !== shore || !(hasMixedRoutes(version) || ['1.0.0-alpha.30', '1.0.0-alpha.31'].includes(version))) return [];
  return trip.to === gate ? [...castle, 'stormveil:portcullis-open', 'flag:10000850'] : [...castle];
}

export const missing = [
  {from: shore, to: 'grace_stormveil_castle_main_gateside_chamber', names: ['利耶尼亚湖（湖边）', '门旁小屋']},
  {from: shore, to: gate, names: ['利耶尼亚湖（湖边）', '关卡前方']},
  {from: tower, to: gate, names: ['雷恩魔法师塔', '关卡前方']},
  {from: tower, to: 'grace_church_of_plague', names: ['雷恩魔法师塔', '腐败病教堂']},
];

const capital = 'grace_altus_plateau_capital_outskirts_capital_rampart';
const repose = 'grace_mountaintops_of_the_giants_church_of_repose';
const liurnia = 'grace_liurnia_of_the_lakes_main_divine_tower_of_liurnia';

// Keep both the repeated destination and the repeated origin when the network grows.
// 保留共用终点和共用起点的查询，路网扩展后继续检查两个方向。
export const longTrips = [
  // Each direction counts measured legs and written directions separately.
  // 去程和回程各列出轨迹段数与文字段数。
  {from: 'grace_liurnia_of_the_lakes_main_ranni_s_rise', to: capital, names: ['菈妮魔法师塔', '王城城墙前方'],
    outward: [9, 2], back: [10, 1]},
  {from: repose, to: capital, names: ['安歇教堂', '王城城墙前方'], outward: [6, 3], back: [5, 4]},
  {from: repose, to: liurnia, names: ['安歇教堂', '利耶尼亚神授塔'], outward: [12, 6], back: null},
  {from: liurnia, to: 'grace_deep_siofra_well', names: ['利耶尼亚神授塔', '希芙拉河的出口井'],
    outward: null, back: null},
];

// Only the trip from the well to the tower acquired a guide. The descent in the study hall is one-way.
// 新增走法从出口井前往神授塔。书斋内的落差仍然只能单向通过。
export function tripsFor(version) {
  if (version !== '1.0.0-alpha.33') return longTrips;
  return longTrips.map(trip => trip.to === 'grace_deep_siofra_well' ? {...trip, back: [10, 9]} : trip);
}
