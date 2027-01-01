import {hasMixedRoutes, hasRestoredGraces} from '../../试装/版本.mjs';
import assert from 'node:assert/strict';
import {bearingAudit} from './连续虚线.mjs';
import {capitalRoads} from './王城时期.mjs';
import * as journey from '@elden-ring-path/program/journey';
import {ashenBridge, cave, caveReference, measuredDescent, missing, requiredGates} from './龙墓洞窟.mjs';

// These measured positions retain their original travel restrictions.
// 这九处赐福有了实测位置，传送资格沿用原来的限制。
const locatedOnly = [
  'grace_caelid_greyoll_s_dragonbarrow_isolated_merchant_shack',
  'grace_east_capital_rampart',
  'grace_fractured_marika',
  'grace_leyndell_royal_capital_leyndell_ashen_capital_east_capital_rampart',
  'grace_limgrave_main_artist_s_shack',
  'grace_limgrave_weeping_peninsula_isolated_merchants_shack',
  'grace_liurnia_of_the_lakes_main_artist_s_shack',
  'grace_mountaintops_of_the_giants_flame_peak_fire_giant',
  'grace_stormveil_castle_main_godrick_the_grafted',
];

export const bridgeGates = ['flag:11008550', 'flag:34140550', 'leyndell:pre-ash'];
export const shadowKeepGate = 'shadow-keep:main-gate-open';

// Keep the same partial progress across editions so new doors are exercised while locked.
// 跨版本沿用相同的部分进度，让新增的门在未开启时也能接受检查。
export function laterGates(version) {
  const added = [shadowKeepGate];
  if (hasMixedRoutes(version, 56)) added.push(
    'flag:2047448540', 'flag:16008552', 'flag:20000542', 'flag:2050480800',
    'manor:drawing-room-access', 'flag:13000850', 'flag:13000800');
  if (hasMixedRoutes(version, 57)) added.push(
    'redmane:plaza-entry-clear', 'flag:1051360800', 'flag:34120800');
  if (hasMixedRoutes(version, 59)) added.push('flag:34140850', 'flag:1039540800');
  if (hasMixedRoutes(version, 60)) added.push('flag:1034450570');
  if (hasMixedRoutes(version, 61)) added.push(
    'flag:10000514', 'flag:1037540570', 'flag:1044360800', 'flag:11000501', 'flag:11050800', 'flag:11050850',
    'flag:14000562', 'flag:14000800', 'flag:14000850', 'flag:15000800', 'flag:16000800',
    'flag:16000860', 'flag:16008542', 'flag:16008544', 'flag:2054390800', 'flag:28000800',
    'flag:28008541', 'flag:31050800', 'flag:34128540', 'flag:34148570', 'gelmir:entrance-lift-used');
  if (hasMixedRoutes(version, 62)) added.push('flag:16000850', 'flag:16008540');
  if (hasMixedRoutes(version, 63)) added.push(
    'flag:35000504', 'frenzied-flame:floor-intact', 'flag:16008546', 'session:solo-play');
  if (hasMixedRoutes(version, 64)) added.push('flag:1042368540', 'flag:13000570');
  if (hasMixedRoutes(version, 65)) added.push('flag:18000542', 'flag:18000850', 'flag:1050560570');
  if (hasMixedRoutes(version, 66)) added.push('flag:39200514');
  if (hasMixedRoutes(version, 76)) added.push('flag:11000600', 'flag:11000546');
  if (hasMixedRoutes(version, 92)) added.push('flag:2049480800');
  if (hasMixedRoutes(version, 98)) added.push('flag:20010800');
  if (hasMixedRoutes(version, 107)) added.push('flag:20008562');
  if (hasMixedRoutes(version, 120)) added.push('belurat:first-stairs-intact');
  if (hasMixedRoutes(version, 122)) added.push('session:crystal-north');
  return added;
}

export function checkTravel(graph, policy, mapped, budget, programVersion) {
  const {graces, noDeparture, noArrival, rule, rulesVersion} = policy;
  const modern = policy.scope === 'mapped-graces';
  const usable = new Set(mapped.map(g => g.id));
  assert.equal(usable.size, mapped.length, 'duplicate mapped grace');
  if (hasRestoredGraces(programVersion)) {
    assert(modern);
    assert.equal(graces.length, 610);
    assert.equal(usable.size, 419);
    for (const id of locatedOnly) assert(usable.delete(id), id);
  }
  if (modern) {
    assert(usable.delete(ashenBridge));
    assert.equal(usable.size, 409);
  } else {
    assert.equal(policy.scope, 'outdoor-trial');
    for (const id of noDeparture) usable.delete(id);
    assert.equal(usable.size, 177);
  }
  const excluded = graces.filter(id => !usable.has(id));
  assert.deepEqual(noDeparture, excluded);
  assert.deepEqual(noArrival, excluded);
  const all = {version: rulesVersion, keys: 0, lit: new Set(graces), fulfilled: new Set([rule])};
  assert.equal(all.lit.size, graces.length);
  assert.equal(usable.size + excluded.length, graces.length);
  let pairs = 0;
  for (const from of graces) for (const to of graces) {
    const allowed = from !== to && usable.has(from) && usable.has(to);
    assert.equal(journey.travelBlock(graph.rules, all, from, to) === null, allowed, from + ' → ' + to);
    if (allowed) pairs++;
  }
  for (const [from, to] of [[cave.from, ashenBridge], [ashenBridge, cave.from]]) {
    const facts = {version: rulesVersion, keys: 0, lit: new Set([from, to]), fulfilled: new Set([rule])};
    const {travel} = graph.solve({from, to, budget, facts, preference: 'balanced'});
    assert.equal(travel.state, 'blocked');
  }
  const controls = [];
  for (const {from, to} of missing) {
    for (const [lit, permitted] of [[[from], true], [[to], true], [[from, to], false], [[from, to], true]]) {
      const facts = {version: rulesVersion, keys: 0, lit: new Set(lit), fulfilled: new Set(permitted ? [rule] : [])};
      const {walk, travel} = graph.solve({from, to, budget, facts, preference: 'balanced'});
      const descent = measuredDescent({from, to}, programVersion);
      assert.equal(walk.state, descent ? 'available' : 'blocked', from + ' → ' + to);
      if (descent) {
        const steps = ['grace-859d8565d12ec8', 'grace-00e9c038271d58'];
        if (to === 'grace_gatefront') steps.push('grace-b4a33724111416', 'grace-92e64807d827dd');
        assert.deepEqual(walk.route.map(edge => edge.id), steps);
      }
      if (!permitted || lit.length < 2 || !usable.has(from) || !usable.has(to)) {
        assert.equal(travel.state, 'blocked');
        continue;
      }
      assert.equal(travel.state, 'available');
      assert.deepEqual(travel.route.map(e => [e.kind, e.from, e.to]), [['travel', from, to]]);
    }
    controls.push({from, to, permitted: usable.has(from) && usable.has(to)});
  }
  return {eligible: usable.size, excluded: excluded.length, pairs, controls};
}

// A detour through another grace must not bypass a closed door.
// 绕经其他赐福也必须检查沿途的门。逐一重放每种开门和战场状态。
function checkCastle(graph, budget, world, from, to, gates) {
  for (let mask = 0; mask < 2 ** gates.length; mask++) {
    const opened = new Set(gates.filter((_, i) => mask & (1 << i)));
    // The cathedral door can be pushed open from the arena on the way back.
    // 返程可从战场一侧推开圣堂门。
    const back = gates.filter(id => id !== 'flag:10008540');
    for (const [start, end, required] of [[from, to, gates], [to, from, back]]) {
      const remaining = required.filter(id => !opened.has(id));
      const walk = graph.inspect(start, end, budget, world, opened);
      assert.equal(walk.state, remaining.length ? 'locked' : 'available', start + ' → ' + end);
      assert.deepEqual(new Set(walk.gates), new Set(remaining.length ? remaining : required));
      if (!remaining.length) assert(walk.legs.length > 1 && walk.meters > 0);
    }
  }
}

// Entering the keep enables the lift. Leaving through the gate requires separate confirmation.
// 从城外进入时可启用升降机。出城前须单独确认正门已开且升降机已启用。
function checkShadowKeep(graph, book, world, budget, all, labels) {
  const gate = 'grace_shadow_keep_main_gate', plaza = gate + '_plaza';
  const cross = 'grace_scadu_altus_highroad_cross', west = 'grace_scadu_altus_main_scadu_altus_west';
  const main = shadowKeepGate, hippo = 'flag:21000850';
  const up = book.pairs[cross][gate], down = book.pairs[gate][cross];
  assert.match(labels.get(main), /幽影城正门.*正门已打开.*升降机已启用/);
  assert.deepEqual([up, down], ['grace-b36198d0513e4b', 'grace-c446e7e681dd93']);
  assert.deepEqual(Object.entries(book.restrictions.gates).filter(([, gates]) => gates.includes(main)), [[down, [main]]]);
  assert.equal(book.restrictions.gates[up], undefined);
  for (const id of [up, down]) assert.equal(graph.returning(id), undefined, id);
  const road = book.pairs[west][cross];
  const trips = [
    [cross, gate, [up], 642, []],
    [gate, cross, [down], 642, [main]],
    [plaza, cross, [book.pairs[plaza][gate], down], 671, [hippo, main]],
    [cross, plaza, [up, book.pairs[gate][plaza]], 671, [hippo]],
    [west, gate, [road, up], 995, []],
    [gate, west, [down, 'return:' + road], 995, [main]],
  ];
  const previous = new Set(all);
  assert(previous.delete(main));
  for (const opened of [new Set(), new Set([main]), new Set([hippo]), new Set([main, hippo]), previous, all]) {
    for (const [from, to, ids, meters, required] of trips) {
      const name = from + ' → ' + to;
      const result = graph.inspect(from, to, budget, world, opened);
      const missing = required.filter(key => !opened.has(key));
      assert.equal(result.waypoints, undefined, name);
      if (missing.length) {
        assert.deepEqual(result, {state: 'locked', gates: missing}, name);
        continue;
      }
      assert.equal(result.state, 'available', name);
      assert.deepEqual(result.gates, required, name);
      assert.equal(result.meters, meters, name);
      assert.deepEqual(result.legs.map(leg => leg.id), ids, name);
    }
  }
}

function checkGaelGate(graph, book, world, budget, all, labels) {
  const side = 'grace_limgrave_rear_gael_tunnel_entrance';
  const from = 'grace_fort_gael_north', to = 'grace_caelid_gael_tunnel', balcony = 'grace_rotview_balcony';
  const fog = 'session:solo-play', rear = 'flag:32070560', shaft = 'grace-8e04c02e3cdb83';
  const enter = ['grace-72387570bb87f5', 'grace-afd2de9ac4fcd5', 'grace-84a2f1692dbc36'];
  const exit = ['grace-4168b95e2a6861', 'grace-39d4f432d03805', 'grace-28999ec83a44dc'];
  assert(labels.get(rear)?.includes('盖尔坑道后门'));
  assert.equal(book.pairs[side][to], enter.at(-1));
  assert.equal(book.pairs[to][side], exit[0]);
  for (const id of [enter.at(-1), exit[0]]) assert.deepEqual(book.restrictions.gates[id], [rear]);
  for (const selected of [[], [fog], [rear], [rear, fog]]) {
    for (const flags of [new Set(selected), new Set([...all].filter(key => ![fog, rear].includes(key) || selected.includes(key)))]) {
      const inspect = (a, b) => graph.inspect(a, b, budget, world, flags);
      const check = (trip, gate, distance, legs) => {
        if (!flags.has(gate)) {
          assert.equal(trip.state, 'locked', shaft);
          assert.deepEqual(trip.gates, [gate], shaft);
          assert.equal(trip.meters, undefined, shaft);
          assert.equal(trip.legs, undefined, shaft);
          if (gate === fog) {
            const trails = trip.waypoints.find(point => point.id === balcony)?.trails;
            assert.equal(trails?.before.routeId, 'walk-92a0f87b9dd4b7', shaft);
            assert.equal(trails?.after.routeId, 'walk-e5bfbfcb9b4c15', shaft);
          }
          return;
        }
        assert.equal(trip.state, 'available', shaft);
        assert.deepEqual(trip.gates, [gate], shaft);
        assert.equal(trip.meters, distance, shaft);
        assert.deepEqual(trip.legs.map(leg => leg.id), legs, shaft);
      };
      if (flags.has(rear) && !flags.has(fog)) {
        check(inspect(from, to), rear, 2386, enter);
      } else {
        check(inspect(from, to), fog, 352, [shaft]);
        check(inspect(balcony, to), fog, 1091, ['grace-0864ba88e25df5', shaft]);
      }
      // With the rear door closed, only an outside approach can bypass it.
      // 后门关闭时，只有门外的玩家可以绕行至正门，再经竖井下到井底。
      if (!flags.has(rear) && flags.has(fog)) {
        check(inspect(side, to), fog, 2552, [...exit.slice(1), shaft]);
      } else check(inspect(side, to), rear, 186, [enter.at(-1)]);
      check(inspect(to, side), rear, 187, [exit[0]]);
      check(inspect(to, from), rear, 2387, exit);
    }
  }
}

// The return follows the lift and the arena. None of the drops works uphill.
// 返程要乘升降机并经过战场。三处跳落都不能反向使用。
function checkEnsisGate(graph, world, budget, all, version) {
  const west = 'grace_scadu_altus_main_scadu_altus_west', post = 'grace_castle_ensis_checkpoint';
  const required = ['flag:2047448500', 'flag:2047448540', 'flag:2048440800'];
  const descent = 'grace-f96d9b042136a3';
  const roof = 'grace-52dde6705aef97';
  const western = hasMixedRoutes(version, 129);
  if (western) {
    // Opening the iron gate must keep both saved paths usable with their own requirements.
    // 开门后两条已保存的路线都可用，每条路线都须保留原来的通行条件。
    for (const [id, cost, gates] of [[descent, 486, [required[0]]], [roof, 469, []]]) {
      const direct = graph.direct(west, post, undefined, id);
      assert.equal(direct.state, 'available', id);
      assert.equal(direct.edge.id, id);
      assert.equal(direct.edge.cost, cost, id);
      assert.deepEqual(graph.requirements(id).gates, gates, id);
    }
  }
  const climb = ['grace-3ca49406d9db1a', 'grace-6efcba60745019', 'grace-bb3979615bc02d', 'return:grace-5cc46162808bf3'];
  for (let mask = 0; mask < 8; mask++) {
    const opened = new Set(required.filter((_, i) => mask & (1 << i)));
    for (const flags of [opened, new Set([...all].filter(key => !required.includes(key) || opened.has(key)))]) {
      const down = graph.inspect(west, post, budget, world, flags);
      if (western) {
        assert.equal(down.state, 'available', roof);
        assert.equal(down.meters, 469, roof);
        assert.deepEqual(down.gates, [], roof);
        assert.deepEqual(down.legs.map(leg => leg.id), [roof]);
      } else if (opened.has(required[0])) {
        assert.equal(down.state, 'available', descent);
        assert.equal(down.meters, 486, descent);
        assert.deepEqual(down.gates, [required[0]], descent);
        assert.deepEqual(down.legs.map(leg => leg.id), [descent]);
      } else {
        assert.deepEqual(down, {state: 'locked', gates: [required[0]]}, descent);
      }
      const up = graph.inspect(post, west, budget, world, flags);
      const missing = required.filter(key => !opened.has(key));
      if (missing.length) {
        assert.deepEqual(up, {state: 'locked', gates: missing}, descent);
      } else {
        assert.equal(up.state, 'available', descent);
        assert.equal(up.meters, 1092, descent);
        assert.deepEqual(up.gates, required, descent);
        assert.deepEqual(up.legs.map(leg => leg.id), climb, descent);
      }
    }
  }
}

// Test each passage with its own flag and with every flag except its own.
// 分别只开本段的门和只关本段的门，检验其他门的状态会不会误放行。
function checkSeals(graph, book, world, budget, version) {
  const labels = new Map(journey.gateLabels());
  const all = new Set(Object.values(book.restrictions.gates).flat());
  const cases = [
    ['flag:1036510570', '丑恶地下墓地', 'grace_altus_plateau_main_unsightly_catacombs', 'grace_altus_plateau_main_abandoned_coffin'],
    ['flag:15000850', '圣树骑士', 'grace_elphael_prayer_room', 'grace_elphael_inner_wall'],
    ['flag:21000850', '黄金河马', 'grace_shadow_keep_main_gate', 'grace_shadow_keep_main_gate_plaza'],
  ];
  if (version !== '1.0.0-alpha.33') cases.push(
    ['flag:1042550800', '神皮使徒', 'grace_altus_plateau_main_windmill_village', 'grace_altus_plateau_main_windmill_heights'],
    ['flag:12030800', '菲雅的英雄', 'grace_deeproot_depths_main_across_the_roots', 'grace_prince_of_deaths_throne'],
    ['flag:12020800', '英雄石像鬼', 'grace_aqueduct_facing_cliffs', 'grace_siofra_great_waterfall_basin', true],
    ['flag:12010800', '龙人士兵', 'grace_ainsel_river_main_ainsel_river_downstream', 'grace_ainsel_river_main_dragonkin_soldier_of_nokstella', true],
  );
  if (hasMixedRoutes(version, 59)) cases.push(
    ['flag:1039540800', '艾隆梅尔', 'grace_altus_plateau_main_shaded_castle_inner_gate', 'grace_altus_plateau_main_castellan_s_hall'],
    ['flag:34140850', '恶兆孪生子', 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands',
      'grace_mountaintops_of_the_giants_forbidden_lands_divine_tower_of_east_altus_gate'],
  );
  if (hasMixedRoutes(version, 60)) cases.push(
    ['flag:1034450570', '两把石剑钥匙', 'grace_liurnia_of_the_lakes_main_crystalline_woods',
      'grace_liurnia_of_the_lakes_main_academy_crystal_cave'],
  );
  const keep = hasMixedRoutes(version, 37);
  const coast = keep || version === '1.0.0-alpha.36';
  if (coast) cases.push(
    ['flag:31150800', '两名亚人首领', 'grace_limgrave_main_coastal_cave',
      'grace_limgrave_main_church_of_dragon_communion', !hasMixedRoutes(version, 81)],
  );
  if (coast && !hasMixedRoutes(version, 123)) cases.push(
    ['flag:32070560', '盖尔坑道后门', 'grace_caelid_gael_tunnel', 'grace_limgrave_rear_gael_tunnel_entrance'],
  );
  if (keep) cases.push(
    ['flag:20000800', '神兽舞狮', 'grace_land_of_the_tower_belurat_tower_settlement_stagefront', 'grace_belurat_theatre_divine_beast'],
    ['flag:21010800', '梅瑟莫', 'grace_shadow_keep_specimen_storehouse_dark_chamber_entrance', 'grace_shadow_keep_messmer_dark_chamber'],
  );
  if (keep) {
    for (const end of ['west_capital_rampart', 'fortified_manor_first_floor']) {
      cases.push(['flag:11000540', '双扇门', 'grace_avenue_balcony',
        'grace_leyndell_royal_capital_main_' + end, false, ['flag:1045520500']]);
    }
  }
  const sellia = hasMixedRoutes(version, 39);
  if (sellia) {
    cases.push(
      ['flag:1045520500', '王城入口', 'grace_avenue_balcony', 'grace_east_capital_rampart'],
      ['flag:11000850', '葛孚雷', 'grace_leyndell_royal_capital_main_west_capital_rampart',
        'grace_erdtree_sanctuary', false, ['flag:1045520500']],
      ['flag:1049390800', '诺克斯剑士与诺克斯修士', 'grace_caelid_main_sellia_under_stair',
        'grace_caelid_main_chair_crypt_of_sellia', false, ['flag:1049390201']],
    );
    assert.deepEqual(book.restrictions.gates['walk-1d1355fd5d077f'], ['flag:1049390800']);
    assert.deepEqual(book.restrictions.gates['walk-f7b00024752f6d'], ['flag:1049390201']);
  }
  if (hasMixedRoutes(version, 122)) checkEnsisGate(graph, world, budget, all, version);
  if (hasMixedRoutes(version, 123)) checkGaelGate(graph, book, world, budget, all, labels);
  const ensis = hasMixedRoutes(version, 44);
  const bridge = ensis || version === '1.0.0-alpha.43';
  if (ensis) {
    const battle = 'flag:2048440800', moon = 'grace_ensis_moongazing_grounds';
    for (const [other, meters] of [['grace_castle_lord_chamber', 54], ['grace_scadu_altus_highroad_cross', 127]]) {
      cases.push([battle, '蕾菈娜', other, moon]);
      for (const [from, to] of [[other, moon], [moon, other]]) {
        assert.equal(book.routes[book.pairs[from][to]][2], meters);
      }
    }
    const lands = 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands';
    const lift = 'grace_grand_lift_of_rold';
    for (const [from, to, meters] of [[lands, lift, 857], [lift, lands, 858]]) {
      const id = book.pairs[from][to];
      const trip = graph.inspect(from, to, budget, world, new Set());
      assert.equal(trip.state, 'available', id);
      assert.equal(trip.meters, meters, id);
      assert.deepEqual(trip.legs.map(leg => leg.id), [id], id);
      assert.match(book.notices[id], /两处断口.*下马.*助跑起跳/);
    }
  }
  if (bridge) {
    assert.equal(all.size, hasMixedRoutes(version, 55) ? 48 + laterGates(version).length : hasMixedRoutes(version, 50) ? 48 :
      hasMixedRoutes(version, 49) ? 46 : hasMixedRoutes(version, 48) ? 44 :
      hasMixedRoutes(version, 47) ? 43 : hasMixedRoutes(version, 46) ? 41 : ensis ? 40 : 39);
    const east = 'grace_east_capital_rampart', balcony = 'grace_avenue_balcony';
    const lands = 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands';
    assert.match(labels.get(bridgeGates[0]), /王城大道东端.*双扇门/);
    assert.match(labels.get(bridgeGates[1]), /禁域.*长桥封印/);
    cases.push([bridgeGates[2], '王城尚未化灰', balcony, lands, false, bridgeGates.slice(0, 2)]);
    // The written shortcut bypassed both lifts. Follow the measured walk via the balcony instead.
    // 原文字段会略过两部升降机。新路线经过大道旁露台，途中必须检查王城入口。
    checkCastle(graph, budget, world, east, lands, ['flag:1045520500', ...bridgeGates]);
    for (const [from, to, directMeters, total] of [
      [east, lands, 857, 1364], [lands, east, 862, 1366],
    ]) {
      assert(!book.waypoints.directions.some(([a, b]) => a === from && b === to));
      const ids = [book.pairs[from][balcony], book.pairs[balcony][to]];
      const trip = graph.inspect(from, to, budget, world, all);
      assert.deepEqual(trip.legs.map(leg => leg.id), ids, from);
      assert.equal(trip.meters, total, from);
      assert.equal(book.routes[ids[from === lands ? 0 : 1]][2], directMeters, from);
    }
  } else {
    assert.equal(all.size, version === '1.0.0-alpha.42' ? 36 : sellia ? 35 : keep ? 33 : coast ? 30 : version === '1.0.0-alpha.33' ? 25 : 28);
  }
  if (bridge || version === '1.0.0-alpha.42') {
    const city = 'grace_nokron_eternal_city', mimic = 'grace_nokron_mimic_tear';
    cases.push(['flag:12020850', '仿身泪滴', city, mimic, true]);
    assert.equal(book.routes[book.pairs[city][mimic]][2], 375);
    const town = 'grace_haligtree_town', plaza = 'grace_haligtree_town_plaza';
    for (const [from, to, meters] of [[town, plaza, 261], [plaza, town, 262]]) {
      const id = book.pairs[from][to];
      assert.equal(book.routes[id][2], meters, id);
      assert.deepEqual(graph.inspect(from, to, budget, world, new Set()).legs.map(leg => leg.id), [id]);
    }
  }
  const directed = new Set([...graph.walkingEdges(world)].map(edge => edge.from + '>' + edge.to));
  if (hasMixedRoutes(version, 55)) {
    checkShadowKeep(graph, book, world, budget, all, labels);
    // The gravestones descend to the riverbank. No verified route climbs them in reverse.
    // 玩家可沿墓碑逐层落到河岸。反向攀登没有经过核实的路线。
    const river = 'grace_scadu_altus_main_recluses_river_downstream';
    const tomb = 'grace_scadu_altus_main_darklight_catacombs';
    assert.deepEqual(graph.inspect(tomb, river, budget, world, all), {state: 'blocked'});
    const descent = graph.inspect(river, tomb, budget, world, all);
    assert.equal(descent.state, 'blocked');
    assert.deepEqual(descent.waypoints.map(p => p.id), [river, tomb]);
    const [hint] = descent.waypoints;
    // The extended trail now covers the gravestone descent up to the eastern bank.
    // 延长后的轨迹已覆盖墓碑下落，文字指引从东侧河岸开始。
    const bank = hasMixedRoutes(version, 56);
    const northExit = hasMixedRoutes(version, 66);
    const bankText = northExit ? /最后一排墓碑.*河岸.*升降机.*下行约 110 米.*平台北侧.*向东绕过障碍.*向北/ :
      /最后一排墓碑.*河岸.*升降机.*下行约 110 米.*下层井口/;
    assert.match(hint.directions, bank ? bankText : /逐层.*墓碑.*升降机/);
    assert.deepEqual(hint.requires, []);
    assert.equal(hint.trails.before.routeId, bank ? 'walk-de9260b66e71bf' : 'walk-b9d2b04523193a');
    assert.equal(hint.trails.after.routeId, northExit ? 'walk-8b2b36fa98da9b' : 'walk-5e08b96cfe19fe');
  }
  if (hasMixedRoutes(version, 50)) {
    const first = 'grace_enir_ilim_first_rise', spiral = 'grace_enir_ilim_spiral_rise';
    const tomb = 'grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave';
    const gaol = 'grace_gravesite_plain_charo_s_hidden_grave_lamenter_s_gaol';
    const river = 'grace_altus_plateau_mt_gelmir_seethewater_river';
    const hill = 'grace_altus_plateau_main_erdtree_gazing_hill';
    const tree = 'flag:330', garden = 'flag:20018540';
    assert.match(labels.get(tree), /火种/);
    assert.match(labels.get(garden), /花园/);
    const paths = [
      [[first, spiral], 453, [tree]], [[spiral, first], 453, [garden]],
      [[tomb, gaol], 538, []], [[gaol, tomb], 538, []], [[river, hill], 501, []],
    ];
    for (const [stops, meters, required] of paths) {
      for (const opened of [new Set(), new Set([tree]), new Set([garden]), all]) {
        const trip = graph.inspect(stops[0], stops.at(-1), budget, world, opened);
        const missing = required.filter(gate => !opened.has(gate));
        assert.equal(trip.state, missing.length ? 'locked' : 'available', stops.join(' → '));
        assert.deepEqual(new Set(trip.gates), new Set(missing.length ? missing : required));
        if (missing.length) continue;
        assert.equal(trip.meters, meters);
        assert.deepEqual(trip.legs.map(leg => leg.id), [book.pairs[stops[0]][stops[1]]]);
      }
    }
  }
  if (hasMixedRoutes(version, 49)) {
    const crag = 'grace_liurnia_of_the_lakes_ruin_strewn_precipice_ruin_strewn_precipice';
    const chapel = 'grace_shadow_keep_sunken_chapel', store = 'grace_shadow_keep_storehouse_back_section';
    const passage = 'grace_shadow_keep_tree_worship_passage';
    const water = 'flag:124', door = 'flag:21008542';
    assert.match(labels.get(water), /排空/);
    assert.match(labels.get(door), /大门/);
    // Opening the door from the chapel is part of the trip. Returning requires a prior opening.
    // 玩家可以从礼拜堂一侧推开大门。从暗道返回前，玩家须确认大门已经打开。
    const paths = [
      [[crag, crag + '_overlook'], 355, []],
      [[crag + '_overlook', crag], 355, []],
      [[store, chapel], 269, [water]],
      [[chapel, store], 269, [water]],
      [[chapel, passage], 269, [water]],
      [[passage, chapel], 269, [water, door]],
      [[store, chapel, passage], 538, [water]],
      [[passage, chapel, store], 538, [water, door]],
    ];
    for (const [stops, meters, required] of paths) {
      for (const opened of [new Set(), new Set([water]), new Set([door]), new Set([water, door]), all]) {
        const trip = graph.inspect(stops[0], stops.at(-1), budget, world, opened);
        const missing = required.filter(gate => !opened.has(gate));
        assert.equal(trip.state, missing.length ? 'locked' : 'available', stops.join(' → '));
        assert.deepEqual(new Set(trip.gates), new Set(missing.length ? missing : required));
        if (missing.length) continue;
        assert.equal(trip.meters, meters);
        assert.deepEqual(trip.legs.map(leg => leg.id),
          stops.slice(1).map((to, i) => book.pairs[stops[i]][to]));
      }
    }
  }
  if (hasMixedRoutes(version, 48)) {
    const shaft = 'grace_gravesite_plain_cerulean_coast_the_fissure';
    const cave = 'grace_gravesite_plain_stone_coffin_fissure_';
    const stops = [shaft, ...['stone_coffin_fissure', 'fissure_cross', 'fissure_waypoint', 'fissure_depths',
      'garden_of_deep_purple'].map(id => cave + id)];
    const seal = 'flag:2047350500', knight = 'flag:22000800';
    const lengths = [113, 255, 427, 279, 210];
    assert.match(labels.get(knight), /融泥骑士/);
    // Apply the seal only at the entrance and the boss check only at the garden.
    // 入口封印和花园首领各自只限制经过该处的行程。
    for (const opened of [new Set(), new Set([seal]), new Set([knight]), new Set([seal, knight]), all]) {
      for (const [i, from] of stops.entries()) {
        for (const [j, to] of stops.entries()) {
          if (i === j) continue;
          const trip = graph.inspect(from, to, budget, world, opened);
          if (i > j) {
            assert.equal(trip.state, 'blocked');
            continue;
          }
          const required = [i === 0 && seal, j === lengths.length && knight].filter(Boolean);
          const missing = required.filter(gate => !opened.has(gate));
          assert.equal(trip.state, missing.length ? 'locked' : 'available');
          assert.deepEqual(new Set(trip.gates), new Set(missing.length ? missing : required));
          if (!missing.length) {
            assert.equal(trip.meters, lengths.slice(i, j).reduce((sum, n) => sum + n, 0));
            assert.deepEqual(trip.legs.map(leg => leg.id),
              stops.slice(i, j).map((id, k) => book.pairs[id][stops[i + k + 1]]));
          }
        }
      }
    }
    const lift = 'grace_stormveil_liftside_chamber', cell = 'grace_stormveil_secluded_cell';
    const room = 'grace_stormveil_castle_main_gateside_chamber';
    const passage = 'grace_shadow_keep_tree_worship_passage', hall = 'grace_shadow_keep_tree_worship_sanctum';
    for (const [a, b, meters] of [[cell, lift, 201], [lift, room, 354], [passage, hall, 185]]) {
      assert.notEqual(book.pairs[a][b], book.pairs[b][a]);
      for (const [from, to] of [[a, b], [b, a]]) {
        const trip = graph.inspect(from, to, budget, world, new Set());
        assert.equal(trip.state, 'available');
        assert.equal(trip.meters, meters);
        assert.deepEqual(trip.legs.map(leg => leg.id), [book.pairs[from][to]]);
      }
    }
  }
  if (hasMixedRoutes(version, 47)) {
    const shore = 'grace_gravesite_plain_cerulean_coast_cerulean_coast';
    const cross = shore + '_cross', pit = 'grace_gravesite_plain_main_dragon_s_pit';
    const cave = 'grace_gravesite_plain_cerulean_coast_the_fissure';
    const seal = 'grace_gravesite_plain_stone_coffin_fissure_stone_coffin_fissure';
    for (const [from, to] of [[shore, cross], [cross, shore]]) {
      const trip = graph.inspect(from, to, budget, world, new Set());
      assert.equal(trip.state, 'available');
      assert.equal(trip.meters, 722);
      assert.deepEqual(trip.legs.map(leg => leg.id), [book.pairs[from][to]]);
    }
    for (const [from, to, flag, label, meters, notice] of [
      [pit, pit + '_terminus', 'flag:43010800', /古龙人/, 435, /坠落保护.*无法原路返回/],
      [cave, seal, 'flag:2047350500', /大卢恩.*封印/, 113, /挡板消失.*无法沿原路跳回/],
    ]) {
      const id = book.pairs[from][to];
      assert.match(labels.get(flag), label);
      assert.match(book.notices[id], notice);
      assert.deepEqual(book.restrictions.gates[id], [flag]);
      const opened = new Set(all);
      opened.delete(flag);
      const locked = graph.inspect(from, to, budget, world, opened);
      assert.equal(locked.state, 'locked', id);
      assert.deepEqual(locked.gates, [flag]);
      const trip = graph.inspect(from, to, budget, world, new Set([flag]));
      assert.equal(trip.state, 'available', id);
      assert.equal(trip.meters, meters, id);
      assert.deepEqual(trip.legs.map(leg => leg.id), [id]);
      assert(!directed.has(to + '>' + from));
      assert.equal(book.pairs[to]?.[from], undefined);
    }
  }
  if (hasMixedRoutes(version, 46)) {
    const hall = 'grace_shadow_keep_storehouse_first_floor';
    const west = 'grace_shadow_keep_specimen_storehouse_west_rampart';
    const tower = 'grace_rauh_viaduct_minor_tower';
    const cave = 'grace_gravesite_plain_main_ellac_river_cave';
    const stream = 'grace_gravesite_plain_main_ellac_river_downstream';
    const shore = 'grace_gravesite_plain_cerulean_coast_cerulean_coast';
    const door = 'flag:21020560';
    assert.match(labels.get(door), /西边城墙.*长桥.*小门/);
    // The door is operated from the rampart. Only the return trip needs a prior opening.
    // 玩家能从城墙一侧开门，只有从小塔返回时才须确认门已打开。
    const key = book.pairs[tower][west];
    assert.deepEqual(book.restrictions.gates[key], [door]);
    const missing = new Set(all);
    missing.delete(door);
    const locked = graph.inspect(tower, west, budget, world, missing);
    assert.equal(locked.state, 'locked', key);
    assert.deepEqual(locked.gates, [door], key);
    for (const [from, to, meters] of [[hall, west, 271], [west, hall, 271], [west, tower, 478],
      [tower, west, 478], [cave, stream, 526], [stream, shore, 726]]) {
      const id = book.pairs[from][to];
      const trip = graph.inspect(from, to, budget, world, new Set(id === key ? [door] : []));
      assert.equal(trip.state, 'available', id);
      assert.equal(trip.meters, meters, id);
      assert.deepEqual(trip.legs.map(leg => leg.id), [id], id);
    }
    assert.match(book.notices[book.pairs[cave][stream]], /16 米.*致命.*补满生命.*伤害尚未实测/);
    assert.match(book.notices[book.pairs[stream][shore]], /八处跳落.*13 米.*补满生命.*致命/);
    for (const [from, to] of [[stream, cave], [shore, stream]]) {
      assert.equal(book.pairs[from]?.[to], undefined);
      assert(!directed.has(from + '>' + to));
    }
  }
  if (hasMixedRoutes(version, 45)) {
    const plaza = 'grace_shadow_keep_main_gate_plaza', hall = 'grace_shadow_keep_storehouse_first_floor';
    const back = 'grace_shadow_keep_storehouse_back_section', loft = 'grace_shadow_keep_storehouse_loft';
    const church = 'grace_shadow_keep_church_district_entrance';
    cases.push(['flag:21000850', '黄金河马', plaza, hall]);
    for (const [from, to, meters] of [[church, back, 413], [back, hall, 46], [back, loft, 176], [loft, back, 175]]) {
      const id = book.pairs[from][to];
      const trip = graph.inspect(from, to, budget, world, new Set());
      assert.equal(trip.state, 'available', id);
      assert.equal(trip.meters, meters, id);
      assert.deepEqual(trip.legs.map(leg => leg.id), [id], id);
    }
    // A two-way jump on the roof does not reverse any of the following drops.
    // 屋顶一处跳跃可往返，后续的跳落段只能下行。
    for (const [from, to] of [[back, church], [hall, back]]) {
      assert.equal(book.pairs[from]?.[to], undefined, from);
      assert(!directed.has(from + '>' + to), from);
    }
    assert.match(book.notices[book.pairs[back][hall]], /11 米.*跳落.*生命/);
    assert.match(book.notices[book.pairs[church][back]], /石梁.*分次.*升降机/);
  }
  if (hasMixedRoutes(version, 40)) {
    const west = 'grace_rauh_ancient_ruins_west', church = 'grace_church_of_bud_main_entrance';
    const ruins = 'grace_scadu_altus_moorth_ruins', village = 'grace_scadu_altus_bonny_village';
    for (const [from, to, meters] of [[west, church, 671], [church, west, 671], [ruins, village, 367]]) {
      const id = book.pairs[from][to];
      const walk = graph.inspect(from, to, budget, world, new Set());
      assert.equal(walk.state, 'available', id);
      assert.equal(walk.meters, meters, id);
      assert.deepEqual(walk.legs.map(leg => leg.id), [id], id);
    }
    assert(!directed.has(village + '>' + ruins), village);
    assert(!book.waypoints.directions.some(([a, b]) => a === village && b === ruins), ruins);
    assert.match(book.notices[book.pairs[ruins][village]], /六处单向跳落.*14\.5 米.*下马.*补满生命/);
  }
  if (hasMixedRoutes(version, 38)) {
    // A mounted return has its own landings and never reverses a surveyed drop.
    // 骑乘返程有独立的落脚点，不能反向使用下行轨迹。
    const well = 'grace_siofra_well_depths', bank = 'grace_siofra_river_bank';
    for (const [from, to, meters] of [[well, bank, 473], [bank, well, 474]]) {
      const id = book.pairs[from][to];
      assert.equal(book.routes[id][2], meters, id);
      assert(directed.has(from + '>' + to), id);
    }
    const ruins = 'grace_scadu_altus_moorth_ruins', base = 'grace_rauh_ancient_ruins_base';
    assert(directed.has(ruins + '>' + base) && !directed.has(base + '>' + ruins));
    const reverse = book.waypoints.directions.filter(([a, b]) => a === base && b === ruins);
    if (hasMixedRoutes(version, 77)) {
      assert.equal(reverse.length, 1, base);
      const [, , text, requirements, trails] = reverse[0];
      assert.match(requirements.join(' '), /骑灵马.*四次二段跳/);
      assert.match(text, /①.*②.*③.*④.*穆斯废墟/);
      assert(trails?.before && trails.after, base);
    } else assert.equal(reverse.length, 0, base);

    // A return needs its own measured track, including any new landings.
    // 返程必须使用独立测量的轨迹和落脚点。
    const gate = 'grace_ainsel_river_main_ainsel_river_sluice_gate';
    const downstream = 'grace_ainsel_river_main_ainsel_river_downstream';
    assert(directed.has(gate + '>' + downstream));
    assert(!book.waypoints.directions.some(([a, b]) => a === downstream && b === gate));
    if (hasMixedRoutes(version, 80)) {
      const cave = 'grace_limgrave_main_highroad_cave', lake = 'grace_limgrave_main_agheel_lake_north';
      for (const [from, to, meters] of [[downstream, gate, 292], [cave, lake, 754]]) {
        const id = book.pairs[from][to];
        const trip = graph.inspect(from, to, budget, world, new Set());
        assert.notEqual(id, book.pairs[to][from]);
        assert(directed.has(from + '>' + to), id);
        assert.equal(trip.state, 'available', id);
        assert.equal(trip.meters, meters, id);
        assert.deepEqual(trip.legs.map(leg => leg.id), [id], id);
      }
    } else assert(!directed.has(downstream + '>' + gate));
  }
  if (version !== '1.0.0-alpha.33') {
    assert(directed.has('grace_ancestral_woods>grace_aqueduct_facing_cliffs'));
    assert(!directed.has('grace_aqueduct_facing_cliffs>grace_ancestral_woods'));
  }
  if (!['1.0.0-alpha.33', '1.0.0-alpha.34'].includes(version)) {
    const tomb = 'grace_altus_plateau_main_auriza_side_tomb';
    for (const start of ['grace_outer_wall_battleground', 'grace_altus_plateau_capital_outskirts_hermit_merchants_shack'])
      cases.push(['flag:1045520500', '王城入口', start, tomb]);
    // Verify each cave exit from the version that introduced its independent ascent.
    // 按各自登记的版本核对海岸洞窟和留水洞窟的独立出洞路线。
    for (const [end, starts, exit = false] of [
      ['grace_limgrave_main_coastal_cave', ['grace_church_elleh', 'grace_gatefront'], hasMixedRoutes(version, 78)],
      ['grace_liurnia_of_the_lakes_main_stillwater_cave',
        ['grace_liurnia_of_the_lakes_main_laskyar_ruins', 'grace_liurnia_of_the_lakes_main_liurnia_highway_south'], hasMixedRoutes(version, 110)],
    ]) for (const start of starts) {
      assert(directed.has(start + '>' + end));
      assert.equal(directed.has(end + '>' + start), exit, end + ' → ' + start);
    }
  }
  if (hasMixedRoutes(version, 41))
    cases.push(['flag:1045520500', '王城入口', 'grace_avenue_balcony',
      'grace_leyndell_royal_capital_main_lower_capital_church']);
  if (hasMixedRoutes(version, 61)) {
    const tower = 'grace_mountaintops_of_the_giants_forbidden_lands_divine_tower_of_east_altus';
    const west = 'grace_divine_tower_west_altus';
    const manor = 'grace_volcano_manor_main_', midra = 'grace_scadu_altus_midra_s_manse_';
    const peak = 'grace_gravesite_plain_jagged_peak_';
    const royal = 'grace_leyndell_royal_capital_main_', ash = 'grace_leyndell_capital_of_ash';
    const preAsh = bridgeGates[2], blackBlade = 'flag:13000800';
    const library = ['flag:14000800', 'flag:14000850'];
    assert.match(labels.get('flag:11000501'), /蒙葛特/);
    assert.match(labels.get('flag:11050800'), /葛孚雷/);
    assert.match(labels.get('flag:11050850'), /基甸/);
    assert.match(labels.get('flag:14000562'), /近路门/);
    assert.match(labels.get('flag:14000800'), /蕾娜菈/);
    assert.match(labels.get('flag:16008542'), /囚犯教堂/);
    for (const start of ['grace_limgrave_main_agheel_lake_south', 'grace_limgrave_main_seaside_ruins', 'grace_mistwood_outskirts']) {
      cases.push(['flag:1044360800', '南瓜头', start, 'grace_limgrave_main_waypoint_ruins_cellar']);
    }
    cases.push(
      [preAsh, '王城尚未化灰', 'grace_elden_throne', 'grace_queens_bedchamber', false, ['flag:11000501']],
      [preAsh, '王城尚未化灰', royal + 'fortified_manor_first_floor', royal + 'divine_bridge',
        !hasMixedRoutes(version, 76), [], ['flag:11000546', 'flag:11000600', preAsh]],
      [blackBlade, '玛利喀斯', 'grace_ashen_elden_throne', 'grace_ashen_queens_bedchamber', false, ['flag:11050800']],
      [blackBlade, '玛利喀斯', ash, 'grace_ashen_erdtree_sanctuary', false, ['flag:11050850']],
      [blackBlade, '玛利喀斯', ash, 'grace_leyndell_royal_capital_leyndell_ashen_capital_east_capital_rampart'],
      ['flag:14000850', '红狼', 'grace_schoolhouse_classroom', 'grace_debate_parlor'],
      ['flag:15000800', '玛莲妮亚', 'grace_elphael_haligtree_roots', 'grace_malenia_post_boss'],
      ['flag:13000850', '神皮双人组', 'grace_crumbling_farum_azula_main_dragon_temple', 'grace_dragon_temple_altar'],
      ['flag:34128540', '西亚坛神授塔', west + '_gate', west],
      ['flag:34148570', '东亚坛神授塔', tower + '_gate', tower],
      ['flag:16000800', '拉卡德', manor + 'audience_pathway', manor + 'rykard_lord_of_blasphemy'],
      ['flag:16000860', '掳人少女人偶', manor + 'subterranean_inquisition_chamber', manor + 'abductor_virgin', true],
      ['flag:31050800', '猎犬骑士', 'grace_liurnia_of_the_lakes_main_lakeside_crystal_cave',
        'grace_liurnia_of_the_lakes_main_slumbering_wolfs_shack', true],
      ['flag:2054390800', '贝勒', peak + 'jagged_peak_summit', peak + 'rest_of_the_dread_dragon'],
      ['flag:28000800', '米德拉', midra + 'discussion_chamber', midra + 'second_floor_chamber'],
      ['flag:28008541', '捷径门', midra + 'manse_hall', midra + 'midra_s_library'],
      // A final list overrides the outward gates on the return. An empty list means a free return.
      // 末尾的条件列表单独约束回程，空列表表示回程可以直接步行。
      ['flag:16008544', '迎宾厅', 'grace_prison_town_church', manor + 'guest_hall', false, [], ['flag:16008542']],
      ['flag:14000850', '红狼', 'grace_debate_parlor', 'grace_raya_lucaria_grand_library', false,
        ['flag:14000562', 'flag:14000800'], library],
      ['flag:1037540570', '沸滚河洞窟', 'grace_altus_plateau_mt_gelmir_seethewater_river',
        'grace_altus_plateau_main_seethewater_cave', false, [], []],
      ['gelmir:entrance-lift-used', '升降机', 'grace_altus_plateau_main_gelmir_hero_s_grave',
        'grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite', false, [], []],
      ['flag:10000514', '升降机', 'grace_stormveil_rampart_tower', 'grace_stormveil_secluded_cell', false, [], []],
    );
  }
  if (hasMixedRoutes(version, 62)) {
    cases.push(['flag:16000850', '神皮贵族', 'grace_volcano_manor_main_guest_hall',
      'grace_temple_of_eiglay', !hasMixedRoutes(version, 63), [], ['flag:16000850', 'flag:16008546']]);
    cases.push(['flag:16008540', '火山官邸的正门', 'grace_volcano_manor_entrance',
      'grace_altus_plateau_mt_gelmir_road_of_iniquity']);
  }
  if (hasMixedRoutes(version, 63)) {
    cases.push(['session:solo-play', '联机雾墙', 'grace_temple_of_eiglay',
      'grace_volcano_manor_main_subterranean_inquisition_chamber', true, ['flag:16000850']]);
    const sewer = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_';
    cases.push(['frenzied-flame:floor-intact', '石板', sewer + 'cathedral_of_the_forsaken',
      sewer + 'frenzied_flame_proscription', true, ['flag:35000504', 'flag:35000800']]);
  }
  if (hasMixedRoutes(version, 64)) {
    cases.push(['flag:1042368540', '漂流墓地', 'grace_first_step',
      'grace_limgrave_stranded_graveyard_stranded_graveyard']);
    cases.push(['session:solo-play', '联机雾墙', 'grace_dragon_temple_altar',
      'grace_farum_dragon_temple_lift', true, ['flag:13000570', 'flag:13000850']]);
  }
  if (hasMixedRoutes(version, 65)) {
    cases.push(['flag:18000542', '双扇门', 'grace_limgrave_stranded_graveyard_stranded_graveyard',
      'grace_limgrave_stranded_graveyard_cave_of_knowledge', false, [], ['flag:18000542', 'flag:18000850']]);
    cases.push(['session:solo-play', '联机雾墙', 'grace_altus_plateau_main_windmill_village',
      'grace_altus_plateau_mt_gelmir_bridge_of_iniquity', true]);
    for (const from of ['grace_consecrated_snowfield', 'grace_inner_consecrated_snowfield']) {
      // Only the inner snowfield has a direct exit track. The other return takes two legs.
      // 出洞实线只通往化圣雪原（深处）。返回化圣雪原要从深处接上第二段路。
      const exit = hasMixedRoutes(version, 81) && from === 'grace_inner_consecrated_snowfield';
      cases.push(['session:solo-play', '联机雾墙', from,
        'grace_mountaintops_main_cave_of_forlorn', !exit, ['flag:1050560570']]);
    }
  }
  if (hasMixedRoutes(version, 66)) {
    // The upper lever stays locked until the player visits the lower landing.
    // 玩家从战场一侧启用下层机关后，才能在弃置棺材一侧召回升降机。
    cases.push(['flag:39200800', '马卡尔', 'grace_altus_plateau_main_abandoned_coffin',
      'grace_liurnia_of_the_lakes_ruin_strewn_precipice_magma_wyrm_makar', false, ['flag:39200514'], []]);
  }
  if (hasMixedRoutes(version, 67)) {
    // The same staircase belongs to two distinct encounters before and after the ashfall.
    // 王城化灰前后，楼梯两侧的战场各有封锁条件。
    cases.push(
      ['session:solo-play', '联机雾墙', 'grace_erdtree_sanctuary', 'grace_queens_bedchamber',
        false, ['flag:11000850', 'leyndell:pre-ash']],
      ['session:solo-play', '联机雾墙', 'grace_ashen_erdtree_sanctuary', 'grace_ashen_queens_bedchamber',
        false, ['flag:11050850', 'flag:13000800']],
    );
  }
  for (const [flag, label, a, b, oneWay, preceding = [], back] of cases) {
    assert(all.has(flag) && labels.get(flag)?.includes(label), flag);
    const required = [...preceding, flag];
    const directions = [[a, b, required]];
    if (oneWay) {
      assert.equal(book.pairs[b]?.[a], undefined, flag);
      assert(!directed.has(b + '>' + a), flag);
    } else directions.push([b, a, back ?? required]);
    for (const [from, to, gates] of directions) {
      const id = book.pairs[from]?.[to];
      assert(id && directed.has(from + '>' + to), from + ' → ' + to);
      assert.deepEqual(book.restrictions.gates[id] ?? [], gates, id);
      for (const missing of gates) {
        const others = new Set(all);
        others.delete(missing);
        const locked = graph.inspect(from, to, budget, world, others);
        assert.equal(locked.state, 'locked', id);
        assert.deepEqual(locked.gates, [missing], id);
      }
      const open = graph.inspect(from, to, budget, world, new Set(gates));
      assert.equal(open.state, 'available', id);
      assert.deepEqual(open.gates, gates, id);
      assert.equal(open.meters, book.routes[id][2], id);
      assert.deepEqual(open.legs.map(leg => leg.id), [id], id);
    }
  }
}

// Identify the conditions on each measured leg, even if the middle of the trip is text only.
// 即使行程中段只有文字指引，也要逐一追查实测段的通行条件。
function previewLinks(graph, book, world, fulfilled, ids) {
  const labels = new Map(journey.gateLabels());
  const links = new Map(ids.map(id => [id, new Set()]));
  const requirements = new Map();
  for (const node of Object.keys(book.waypoints.nodes)) links.set(node, new Set());
  for (const [from, to] of book.waypoints.directions) links.get(from).add(to);
  for (const {from, to, id, reverseOf} of graph.walkingEdges(world)) {
    links.get(from).add(to);
    const gates = book.restrictions.gates[reverseOf ?? id] ?? [];
    const missing = gates.filter(flag => !fulfilled.has(flag));
    // An open parallel path makes this direction usable without opening the other gate.
    // 同一方向有可走的步道时，预览不得要求玩家打开另一条路上的门。
    const key = JSON.stringify([from, to]);
    const needed = requirements.get(key);
    if (!needed || missing.length < needed.length) requirements.set(key, missing.map(flag => labels.get(flag)));
  }
  function verify(point, to) {
    const expected = requirements.get(JSON.stringify([point.id, to]));
    if (!expected) return false;
    assert.equal(point.walk, to);
    if (!expected.length) {
      assert(!point.requires?.length, point.id + ' → ' + to);
      return false;
    }
    assert.equal(point.requires?.length, expected.length, point.id + ' → ' + to);
    for (const name of expected) assert(name && point.requires.some(text => text.includes(name)), name);
    return true;
  }
  return {links, verify};
}

// A detour uses open walks and directions with no prerequisites. Bare place names cannot bridge a gap.
// 绕路只能使用当前可走的轨迹和不带条件的指引。只有地名的路段不能补足缺口。
function openDetours(links, directions) {
  const routes = new Map([...links].map(([from, next]) => [from, new Map([...next].map(to => [to, null]))]));
  for (const [from, to, text, requires] of directions) if (!requires.length) routes.get(from).set(to, text);
  return routes;
}

// Rebuild the ashen network separately so that an ordinary journey cannot borrow the lift.
// 检查器单独建立灰城路网，防止普通行程借道灰城升降机。
function ashenNetwork({links, open, preview}, roads, directions) {
  const filter = (from, next) => [...next].filter(to => roads.admits(from, to));
  const copy = source => new Map([...source].map(([from, next]) => [from, new Set(filter(from, next))]));
  const options = copy(links), possible = copy(preview.links);
  const free = new Map([...open].map(([from, next]) =>
    [from, new Map(filter(from, next.keys()).map(to => [to, next.get(to)]))]));
  for (const [from, to] of directions) {
    assert(!possible.get(from).has(to) && !options.get(from).has(to), from + ' → ' + to);
    options.get(from).add(to);
    possible.get(from).add(to);
  }
  return {links: options, open: free, preview: {...preview, links: possible}};
}

function reachable(from, network, partial) {
  const {links, open, preview} = network;
  const free = new Set([from]);
  if (open) for (const at of free) for (const next of open.get(at).keys()) free.add(next);
  const seen = new Set([from]);
  for (const at of seen) for (const next of links.get(at)) seen.add(next);
  const guided = new Set([from]);
  if (preview) for (const at of guided) for (const next of preview.links.get(at)) guided.add(next);
  // Follow all known references separately so a missing guide cannot hide a gated walk.
  // 单独遍历含地名的参考路线，检查缺少走法时带条件的轨迹是否仍可见。
  const candidates = seen.union(guided);
  if (partial) for (const at of candidates) {
    for (const next of links.get(at)) candidates.add(next);
    for (const next of preview.links.get(at)) candidates.add(next);
  }
  return {...network, free, guided, candidates};
}

// Check each fixed terrain independently. A preview must list every unconfirmed gate.
// 每种地形单独复验。预览须列出尚未确认的全部封印。
export function checkWaypoints({graph, book, mapped, direct, dist, budget, world, fulfilled, programVersion}) {
  const {nodes, edges, directions = []} = book.waypoints;
  // A downhill walk may keep a landmark for the climb back. Check each direction separately.
  // 下行路段可保留返程地标。每个地标都要核对方向，防止把跳落倒放成上坡。
  const mixed = hasMixedRoutes(programVersion);
  if (mixed && programVersion !== '1.0.0-alpha.32' && !fulfilled.size) {
    checkSeals(graph, book, world, budget, programVersion);
  }
  const oneWay = new Set();
  if (hasRestoredGraces(programVersion)) {
    // The return from Rhia now uses a separate climb instead of the uphill landmark.
    // 利亚指头遗迹的返程单独登记了上行轨迹，旧版保留上坡路标。
    if (!hasMixedRoutes(programVersion, 83)) oneWay.add('grace-a66cc8430dc676');
    // The northbound route to Forest-Spanning Greatbridge now has its own surveyed ascent.
    // 从三叉口北上穿林大桥已有独立的上行轨迹。
    oneWay.add(mixed ? 'grace-ce4a6d0b8fb7e4' : 'grace-cb178fb2005e3e');
  }
  if (mixed || programVersion === '1.0.0-alpha.31') {
    oneWay.add('grace-14d4c02d58752f');
    oneWay.add('grace-c1b8daaa3c1e5e');
  }
  // The ledge north of Moorth Ruins permits a descent only. The return retains its place names.
  // 穆斯废墟北侧的岩台只能向下跳，返程保留地名参考。
  if (hasMixedRoutes(programVersion, 38)) oneWay.add('grace-7d267deee6ca91');
  // The return crosses the northern roots and has its own landings.
  // 从北侧树根返回时，逐段核对独立的返程路线。
  if (hasMixedRoutes(programVersion, 123)) {
    const east = 'grace_deeproot_depths_main_great_waterfall_crest', west = 'grace_deeproot_depths';
    assert.equal(book.pairs[east]?.[west], 'grace-b67031dd032c0a');
    assert.equal(book.pairs[west]?.[east], 'grace-557c2cc2d3a6a3');
    assert.deepEqual(book.routes[book.pairs[west][east]], [west, east, 551, 33]);
  } else if (hasMixedRoutes(programVersion, 104)) oneWay.add('grace-b67031dd032c0a');
  if (hasMixedRoutes(programVersion, 105)) oneWay.add('grace-aefc08432eeb6a');
  if (hasMixedRoutes(programVersion, 107)) oneWay.add('grace-6849066c297629');
  // Require a separate descent once both rooftop crossings have been surveyed.
  // 屋顶返程核实后，检查下行路线是否单独登记。
  if (hasMixedRoutes(programVersion, 69)) {
    const outward = 'grace-22ec85ca95a142', descent = 'grace-0efce11e69aef0';
    const [altar, stage] = book.routes[outward];
    assert.equal(book.pairs[altar][stage], outward);
    assert.equal(book.pairs[stage][altar], descent);
    assert.deepEqual(book.routes[descent].slice(0, 2), [stage, altar]);
  } else if (hasMixedRoutes(programVersion, 53)) {
    oneWay.add('grace-22ec85ca95a142');
  }
  const ids = mapped.map(g => g.id);
  const position = new Map(ids.map((id, i) => [id, i]));
  const links = new Map(ids.map((id, i) => [id, new Set([...direct[i].keys()].map(j => ids[j]))]));
  for (const [id, name] of Object.entries(nodes)) {
    assert(!links.has(id) && /\p{Script=Han}/u.test(name), id);
    links.set(id, new Set());
  }
  const open = hasMixedRoutes(programVersion, 36) ? openDetours(links, directions) : undefined;
  const bearings = bearingAudit(mapped);
  const detours = {main: 0, shadow: 0};
  for (const [a, b] of edges) {
    assert(a !== b && links.has(a) && links.has(b) && !links.get(a).has(b), a + ' → ' + b);
    assert(!book.pairs[a]?.[b], 'Conflicting reference ' + a + ' → ' + b);
    const opposite = book.pairs[b]?.[a];
    if (opposite) {
      assert(oneWay.delete(opposite), 'Unexpected reverse reference ' + opposite);
      assert.deepEqual(book.routes[opposite].slice(0, 2), [b, a]);
      assert(!book.crater[opposite] && !book.restrictions.gates[opposite] &&
        !book.restrictions.returns[opposite] && !book.restrictions.terrain[opposite], opposite);
    }
    links.get(a).add(b);
  }
  assert.equal(oneWay.size, 0, 'Missing reverse reference');
  for (const [a, b, text, requires] of directions) {
    assert(a !== b && links.has(a) && links.has(b) && !book.pairs[a]?.[b], a + ' → ' + b);
    assert(text && Array.isArray(requires) && requires.every(Boolean));
    links.get(a).add(b);
  }
  const preview = mixed ? previewLinks(graph, book, world, fulfilled, ids) : undefined;
  const partial = hasMixedRoutes(programVersion, 37);
  const normal = {links, open, preview};
  const roads = hasMixedRoutes(programVersion, 79) ? capitalRoads(book) : undefined;
  const ashen = roads && ashenNetwork(normal, roads, book.waypoints.ash.directions);
  const surface = new Set(mapped.filter(g => g.position.layer === 'M00').map(g => g.id));
  // A terrain prompt must expand into a complete route within each offered world.
  // 每个可选地形都必须独立提供完整走法，途中不能混用陨石坑出现前后的路段。
  const alternatives = new Map();
  if (!world && hasMixedRoutes(programVersion, 85)) {
    for (const state of ['intact', 'crater']) {
      const preview = previewLinks(graph, book, state, fulfilled, ids);
      const regular = {...normal, preview};
      const later = ashenNetwork(regular, roads, book.waypoints.ash.directions);
      alternatives.set(state, {regular, later});
    }
  }
  const capital = {pairs: 0, crossings: 0, denied: 0};
  let viaLandmark = 0, conditionalGuides = 0, conditionalReferences = 0;
  const guides = {main: 0, shadow: 0};
  const withRequirements = {main: 0, shadow: 0};
  const mounted = {main: 0, shadow: 0};
  const totals = {main: 0, shadow: 0};
  const realm = i => mapped[i].position.layer === 'M10' ? 'shadow' : 'main';
  for (const [i, from] of ids.entries()) {
    const regular = reachable(from, normal, partial);
    const later = ashen && surface.has(from) && reachable(from, ashen, partial);
    // Include unreachable destinations as negative cases, including the other East Capital Rampart.
    // 即使两个时期的东边城墙互不相通，也要把两个方向都列入检查。
    const candidates = later ? regular.candidates.union(roads.later.has(from) ? surface : roads.later) : regular.candidates;
    const range = graph.walkingRange(from, false, budget, world, fulfilled);
    assert(range.complete);
    for (const to of candidates) {
      if (to === from || !position.has(to)) continue;
      const label = from + ' → ' + to;
      const j = position.get(to);
      assert.equal(realm(i), realm(j), label);
      const result = graph.inspect(from, to, budget, world, fulfilled);
      const inAsh = later && roads.anchored(from, to);
      const reference = inAsh ? later : regular;
      const {free, open, preview, links, guided} = reference;
      if (roads?.check(result, inAsh, false)) capital.crossings++;
      if (inAsh) capital.pairs++;
      if (result.guided) {
        assert.equal(result.state, 'terrain', label);
        assert.equal(dist[i][j], Infinity, label);
        assert(!range.conditional.has(to) && !guided.has(to), label);
        const choices = {};
        for (const [state, networks] of alternatives) {
          const network = inAsh ? networks.later : networks.regular;
          if (!reachable(from, network, partial).guided.has(to)) continue;
          choices[state] = null;
          const route = graph.inspect(from, to, budget, state, fulfilled);
          const points = route.waypoints;
          assert.equal(points?.[0].id, from, label);
          assert.equal(points.at(-1).id, to, label);
          for (const [index, point] of points.slice(0, -1).entries()) {
            assert(point.walk || point.directions, label);
            assert(network.preview.links.get(point.id).has(points[index + 1].id), label);
          }
          roads.check(route, inAsh, false);
        }
        assert(Object.keys(choices).length, label);
        assert.deepEqual(result.costs, choices, label);
        continue;
      }
      if (inAsh) {
        if (!reference.candidates.has(to)) {
          assert.equal(dist[i][j], Infinity, label);
          assert(!range.conditional.has(to), label);
          assert.deepEqual(result, {state: 'blocked'}, label);
          capital.denied++;
          continue;
        }
      }
      bearings.inspect(result.waypoints);
      const conditionalWalk = range.conditional.has(to);
      if (conditionalWalk) assert(['locked', 'terrain'].includes(result.state), label);
      const bypass = conditionalWalk && result.state === 'locked' && free.has(to);
      if (Number.isFinite(dist[i][j]) || (conditionalWalk && !bypass)) {
        assert.equal(result.waypoints, undefined, label);
        assert.equal(result.meters ?? Infinity, dist[i][j], label);
        continue;
      }
      assert.equal(result.state, bypass ? 'locked' : 'blocked', label);
      assert.equal(result.meters, undefined, label);
      assert.equal(result.legs, undefined, label);
      assert(result.waypoints?.length >= 2, label);
      const path = result.waypoints.map(p => p.id);
      assert.equal(path[0], from, label);
      assert.equal(path.at(-1), to, label);
      assert.equal(new Set(path).size, path.length, label);
      let conditional = false;
      for (const [k, {id, name}] of result.waypoints.entries()) {
        if (k && preview?.verify(result.waypoints[k - 1], id)) conditional = true;
        else if (k) assert(links.get(path[k - 1]).has(id), label);
        if (position.has(id)) assert.equal(realm(position.get(id)), realm(i), label);
        else assert.equal(name, nodes[id], label);
      }
      const legs = result.waypoints.slice(0, -1);
      if (bypass) {
        assert(!conditional && result.gates.length && legs.some(point => point.directions), label);
        for (const [k, point] of legs.entries()) {
          const to = path[k + 1], text = open.get(point.id).get(to);
          assert(text !== undefined && !point.requires?.length, label);
          assert.equal(point.walk, text === null ? to : undefined, label);
          assert.equal(point.directions, text ?? undefined, label);
        }
        detours[realm(i)]++;
        continue;
      }
      if (path.some(id => !position.has(id))) viaLandmark++;
      if (conditional) {
        if (legs.every(point => point.directions || point.walk)) {
          assert(guided.has(to), label);
          conditionalGuides++;
        } else {
          assert(partial && !guided.has(to) && legs.some(point => point.walk), label);
          conditionalReferences++;
        }
        continue;
      }
      if (legs.every(point => point.directions || point.walk)) {
        const area = realm(i);
        guides[area]++;
        const conditions = legs.flatMap(point => point.requires ?? []);
        if (conditions.length) withRequirements[area]++;
        if (conditions.some(text => text.includes('灵马'))) mounted[area]++;
      }
      totals[realm(i)]++;
    }
  }
  for (const trip of missing) {
    const {from, to} = trip;
    const gates = requiredGates(trip, programVersion);
    if (gates.length && from !== cave.from) {
      checkCastle(graph, budget, world, from, to, gates);
      continue;
    }
    const result = graph.inspect(from, to, budget, world, fulfilled);
    if (hasMixedRoutes(programVersion, 127) && from === cave.from) {
      // The cliff joins the church before the town seal. It cannot open a way back uphill.
      // 下崖后先到教堂，再经过镇上的封印。玩家无法原路跳回崖顶。
      const church = 'grace_church_of_plague';
      const seal = 'flag:1050390201';
      const bank = 'grace_southern_aeonia_swamp_bank';
      const bypass = hasMixedRoutes(programVersion, 128);
      if (!bypass && to !== church && !fulfilled.has(seal)) {
        assert.deepEqual(result, {state: 'locked', gates: [seal]});
      } else {
        assert.equal(result.state, 'available', to);
        assert.deepEqual(result.legs.slice(0, 2).map(edge => edge.id), ['grace-859d8565d12ec8', 'grace-00e9c038271d58']);
        if (to === church) assert.equal(result.meters, 1753);
        else if (bypass) {
          assert.equal(result.meters, 5687);
          assert.deepEqual(result.legs.slice(2).map(edge => edge.id), ['grace-b4a33724111416', 'grace-92e64807d827dd']);
          assert(!result.gates.includes(seal));
          if (!fulfilled.has(seal)) assert.deepEqual(graph.inspect(bank, church, budget, world, fulfilled),
            {state: 'locked', gates: [seal]});
        } else assert(result.gates.includes(seal));
      }
      const reverse = graph.inspect(church, 'grace_fort_faroth', budget, world, fulfilled);
      assert.equal(reverse.state, 'blocked');
      continue;
    }
    assert.equal(result.state, 'blocked');
    if (directions.length) {
      assert(result.waypoints.slice(0, -1).every(point => point.directions || point.walk));
      assert(result.waypoints.some(point => point.requires?.length));
    } else assert.equal(result.waypoints, undefined);
  }
  if (hasMixedRoutes(programVersion, 59)) {
    // Crossing the sanctum threshold now joins the existing bridge and cave trails.
    // 野兽神殿门槛已接入大桥与洞窟的往返轨迹，两个方向的步行距离不同。
    const shrine = 'grace_bestial_sanctum';
    const bridge = 'grace_caelid_greyoll_s_dragonbarrow_farum_greatbridge';
    const trips = [
      [[shrine, bridge, cave.from, cave.to], 1402],
      [[cave.to, cave.from, bridge, shrine], 1399],
    ];
    if (hasMixedRoutes(programVersion, 60)) {
      const cross = 'grace_shadow_realm_three_path_cross';
      const north = 'grace_gravesite_plain_main_greatbridge_north';
      const gaol = 'grace_shadow_realm_belurat_gaol';
      trips.push([[cross, north, gaol], 866], [[gaol, north, cross], 865]);
      for (const [field, room, meters] of [
        ['grace_altus_plateau_main_bower_of_bounty', 'grace_altus_plateau_main_altus_tunnel', 509],
        ['grace_inner_consecrated_snowfield', 'grace_mountaintops_main_yelough_anix_tunnel', 537],
      ]) trips.push([[field, room], meters], [[room, field], meters]);
    }
    for (const [chain, meters] of trips) {
      const walk = graph.inspect(chain[0], chain.at(-1), budget, world, fulfilled);
      assert.equal(walk.state, 'available');
      assert.equal(walk.meters, meters);
      assert.deepEqual(walk.legs.map(leg => leg.id), chain.slice(1).map((to, i) => book.pairs[chain[i]][to]));
    }
  }
  const ref = caveReference(programVersion);
  const test = graph.inspect(ref.from, ref.to, budget, world, fulfilled);
  assert.deepEqual(test.waypoints?.map(p => p.id), ref.ids);
  if (ref.direct) {
    for (const [a, b, meters] of [[cave.from, cave.to, ref.direct.outward], [cave.to, cave.from, ref.direct.back]]) {
      const path = graph.inspect(a, b, budget, world, fulfilled);
      assert.equal(path.state, 'available');
      assert.equal(path.meters, meters);
      assert.deepEqual(path.legs.map(leg => leg.id), [book.pairs[a][b]]);
    }
  }
  assert(viaLandmark > 0);
  if (roads) {
    const other = surface.size - roads.later.size;
    assert.equal(capital.pairs, surface.size * (surface.size - 1) - other * (other - 1));
    assert(capital.crossings && capital.denied);
  }
  const byLayer = bearings.report();
  if (hasMixedRoutes(programVersion, 52)) {
    for (const [layer, row] of Object.entries(byLayer)) {
      assert.equal(row.consecutive, 0, layer + ' ' + JSON.stringify(row.samples[0]));
    }
  }
  return {...totals, bearings: byLayer, viaLandmark, ...(roads ? {capital} : {}),
    ...(open ? {detours} : {}), ...(mixed ? {conditionalGuides} : {}),
    ...(partial ? {conditionalReferences} : {}),
    ...(directions.length ? {guides, withRequirements, mounted} : {})};
}
