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
export function measuredDescent(trip, version) {
  if (trip.from !== tower || !hasMixedRoutes(version, 127)) return;
  if (trip.to === 'grace_church_of_plague') return 1753;
  if (trip.to === gate && hasMixedRoutes(version, 128)) return 5687;
}

export function requiredGates(trip, version) {
  if (trip.from === tower && trip.to === gate && hasMixedRoutes(version, 127) && !measuredDescent(trip, version)) return ['flag:1050390201'];
  if (trip.from !== shore || !(hasMixedRoutes(version) || ['1.0.0-alpha.30', '1.0.0-alpha.31'].includes(version))) return [];
  return trip.to === gate ? [...castle, 'stormveil:portcullis-open', 'flag:10000850'] : [...castle];
}

// Once the tower has a direct walk, start at the sanctum to keep testing an incomplete approach.
// 雷恩魔法师塔到洞窟有了完整路线后，从野兽神殿出发复核前段缺路时的提示。
export function caveReference(version) {
  if (!hasMixedRoutes(version) || ['1.0.0-alpha.32', '1.0.0-alpha.33'].includes(version)) {
    return {...cave, ids: [cave.from, cave.via, cave.to]};
  }
  // Caelem Ruins keeps a written approach after the sanctum path opens.
  // 野兽神殿接通后，改从奇列姆废墟复核文字路段与洞内取物路线的衔接。
  const direct = {outward: 494, back: 490, item: 613};
  if (hasMixedRoutes(version, 59)) {
    const from = 'grace_caelem_ruins';
    return {
      ...cave, from, via: tower, direct,
      ids: [from, 'grace_caelid_greyoll_s_dragonbarrow_dragonbarrow_west', tower, cave.to],
      names: ['奇列姆废墟', '龙墓西方', '雷恩魔法师塔', '龙墓洞窟'],
    };
  }
  const from = 'grace_bestial_sanctum';
  return {
    ...cave, from, via: cave.from,
    ids: [from, 'grace_caelid_greyoll_s_dragonbarrow_farum_greatbridge', cave.from, cave.to],
    names: ['野兽神殿', '法姆大桥', '雷恩魔法师塔', '龙墓洞窟'],
    direct,
  };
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

// Only the approach to the tower is verified. Reversing it would turn the fall into a 15 m climb.
// 已核实的走法从出口井前往神授塔。倒放这条路线会要求玩家从横梁向上跳近 15 米。
export function tripsFor(version) {
  if (!hasMixedRoutes(version) || version === '1.0.0-alpha.32') return longTrips;
  // The surveyed lift replaces two written steps between the well and the river bank.
  // 井底到河岸的升降梯轨迹取代了两段文字走法。
  const back = hasMixedRoutes(version, 38) ? [11, 7] : [10, 9];
  return longTrips.map(trip => {
    if (trip.to === 'grace_deep_siofra_well') return {...trip, back};
    // Only Dectus still needs written directions on the descent through the Bower.
    // 经丰饶森林下山后，只有迪可达斯大升降机需要文字指引。
    if (trip === longTrips[0] && hasMixedRoutes(version, 98)) return {...trip, outward: [10, 1]};
    if (trip.from !== repose) return trip;
    // The Forbidden Lands now have measured walks to the lift in both directions.
    // 禁域到洛德大升降机的往返路线都已实测。
    if (hasMixedRoutes(version, 44)) {
      return trip.to === capital ? {...trip, outward: [9, 1], back: [8, 2]} : {...trip, outward: [15, 4]};
    }
    if (version !== '1.0.0-alpha.43') return trip;
    // The east bridge now runs via the balcony, replacing one written leg with two walks.
    // 王城东桥经过大道旁露台，原来的一段文字由两段实测路线接替。
    return trip.to === capital ? {...trip, outward: [8, 2], back: [7, 3]} : {...trip, outward: [14, 5]};
  });
}
