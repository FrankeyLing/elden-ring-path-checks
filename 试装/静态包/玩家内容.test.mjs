import assert from 'node:assert/strict';
import {checkDivinityEncounter} from './神之门.mjs';
import {digest} from '@elden-ring-path/program/release';
import {test} from 'node:test';
import {
  checkDrainageReturn, checkEnsisDescent, checkForestWarnings, checkRootDirection, checkGrandStairway, checkFarothDescent,
  checkAinselReturn, checkAshPickups, checkCapitalBearings, checkHighroadExit, checkShadowReturns,
  checkCaveReturns, checkForlornExit, checkIslandReturn, checkRhiaReturn, checkRhiaSteps,
  checkGaelApproach, checkTempleDescent, checkTempleSteps, checkWalkRelief, reliefReview,
  checkAcademyAndSewerReturns, checkAcademyReturnSteps, checkSewerReturnSteps,
  checkHaligtreeLift, checkHaligtreeLiftSteps, checkPrayerRoomPassages, checkPrayerRoomSteps, checkPromenadeLadders,
  checkAcademyAscent, checkAcademySteps, checkSewerDescent, checkSewerSteps, checkJaggedAscent,
  checkAltusEncounters, checkArenaDescents, checkCastlePassages, checkDescentBearings, checkDivineBridgePassages, checkRedmanePassages, checkStorehouseSwitch, checkGalleryDirection, checkTunnelStops,
  checkMerchantReturn, checkMountedBearings, checkMountainBearings, checkRiverBearings, checkPickupDirections, revisedStorehouseGuide,
  approvedApproaches, approvedPassages, checkTurns, checkBank, checkCategories, checkCoastalStops, checkConnections, checkPassageStep, checkGraces, checkNotices, checkPassageTrace, checkShadowPassages, checkTrace, withPassages,
  checkCeruleanDirection, checkZamorReturns,
  checkWyndhamDirection,
  checkBowerDirection,
  checkCliffroadDirection,
  checkRivermouthDirection,
  checkMoorthDirections, checkMoorthSteps,
  checkShadedDirection,
  checkCharoDirection,
} from './玩家内容.mjs';

test('the Gael shaft cannot be climbed or used as the rear door / 盖尔坑道的竖井不可攀回或代替后门', () => {
  const id = 'grace-8e04c02e3cdb83', from = 'grace_fort_gael_north', to = 'grace_caelid_gael_tunnel';
  const rear = 'grace_limgrave_rear_gael_tunnel_entrance', gate = 'flag:32070560';
  const book = {
    routes: {[id]: [from, to, 352, 45]},
    pairs: {[from]: {[to]: id}, [to]: {[rear]: 'exit'}, [rear]: {[to]: 'enter'}},
    restrictions: {gates: {[id]: ['session:solo-play'], exit: [gate], enter: [gate]}, returns: {}},
    waypoints: {directions: [['grace_rotview_balcony', to]]},
    notices: {[id]: '联机雾墙消失后才能走。井底无法原路返回。这条路线尚未实走。'},
  };
  checkGaelApproach(book);
  for (const damage of [
    value => {value.pairs[to][from] = id;},
    value => {value.restrictions.returns[id] = true;},
    value => {value.restrictions.gates[id] = [gate];},
    value => {value.restrictions.gates.exit = [];},
    value => {value.waypoints.directions = [];},
  ]) {
    const copy = structuredClone(book);
    damage(copy);
    assert.throws(() => checkGaelApproach(copy));
  }
  for (const [i, kind, a, b, rise, text] of [
    [0, 'map_edge', [11965.95, 150.7094, 10155.55], [61.95, 150.7635, 48.95], .0541, '下马后向北走约 5 米'],
    [6, 'stone_steps', [58.7585, 130.1843, 93.1453], [56.619, 117.2727, 86.247], -12.9116, '南偏西跳约 7.2 米，下降约 12.9 米'],
    [7, 'stone_steps', [58.659, 117.49, 85.407], [59.4422, 106.8756, 86.712], -10.6144, '往东北跳约 1.5 米，下降约 10.6 米'],
  ]) {
    const link = {kind, forward: true, reverse: false, meters: 0, rise};
    checkPassageStep(id, i, link, text, a, b);
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, text, a, b));
    assert.throws(() => checkPassageStep(id, i, {...link, meters: 1}, text, a, b));
    assert.throws(() => checkPassageStep(id, i, link, text, b, a));
    assert.throws(() => checkPassageStep(id, i, link, text, a, [b[0] + .01, b[1], b[2]]));
  }
});

test('crystal tunnel jumps keep their own mouth and lift direction / 结晶坑道按方向核对起跳与乘梯', () => {
  const gate = '先确认联机雾墙已经消失。向东走约 2 米，在洞口岩面站稳，再向东跳约 3.5 米。';
  const call = '升降机离这里约 3 米。平台不在本层时，请先拉动旁边的拉杆。';
  for (const [id, index, kind, rise, detail, a, b] of [
    ['grace-a619a21a02629e', 1, 'stone_steps', .038, gate, [9485.6, 243.0993, 12185.8], [-109.4, 243.1373, 26.2]],
    ['grace-6d095cb9a2a75a', 0, 'event_lift', 36.0469, call, [-88.4382, 207.1648, 26.022], [-97.2382, 243.2117, 26.022]],
  ]) {
    const link = {kind, rise, forward: true, reverse: false, meters: 0};
    checkPassageStep(id, index, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, index, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, index, {...link, meters: 36}, detail, a, b));
    assert.throws(() => checkPassageStep(id, index, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, index, link, '直接穿过', a, b));
    assert.throws(() => checkPassageStep(id, index, link, detail, a, [b[0], b[1] + .1, b[2]]));
  }
});

test('Preserve the directed drop at Rauh / 断桥只登记向下跳落', () => {
  const id = 'grace-aefc08432eeb6a';
  const a = [11706.615, 556.5998, 11999.531], b = [11704.512, 544.313, 12001.346];
  const detail = '从断桥右侧向西北跳约 2.8 米，落到低约 12 米的石桥上。';
  const link = {kind: 'native_transfer', forward: true, reverse: false, meters: 0, rise: -12.2868};
  checkPassageStep(id, 0, link, detail, a, b);
  for (const change of [{reverse: true}, {kind: 'stone_steps'}, {rise: -12.3}]) {
    assert.throws(() => checkPassageStep(id, 0, {...link, ...change}, detail, a, b));
  }
  assert.throws(() => checkPassageStep(id, 0, link, detail, b, a));
  assert.throws(() => checkPassageStep(id, 0, link, detail, a, [b[0], b[1], b[2] + .1]));
  assert.throws(() => checkPassageStep(id, 0, link, detail.replace('西北', '西南'), a, b));
});

test('Keep the root ascent and descent directed / 树根两端的跳跃须按原方向登记', () => {
  const id = 'grace-b67031dd032c0a';
  const jumps = [
    [[-271.174, 86.8383, -653.545], [-271.861, 87.9007, -654.71], 1.0624, '向西南跳约 1.4 米，落在高约 1.1 米的树根上。'],
    [[-354.206, 71.2403, -630.002], [-355.94, 65.1026, -631.753], -6.1377, '从树根西端向西南跳约 2.5 米，落到低约 6.1 米的树根上。'],
  ];
  for (const [i, [a, b, rise, detail]] of jumps.entries()) {
    const link = {kind: 'stone_steps', forward: true, reverse: false, rise, meters: 0};
    checkPassageStep(id, i, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, i, link, detail, a, [b[0], b[1] + .1, b[2]]));
    assert.throws(() => checkPassageStep(id, i, link, jumps[1 - i][3], a, b));
  }
});

test('Keep the two drops and the shallow ford directed / 龙翼到河岸的两次跳落和浅滩过溪须逐段核对', () => {
  const id = 'grace-8995290d8aae1c';
  const steps = [
    ['stone_steps', [12639.9612, 79.8261, 9995.3231], [12639.4273, 76.6418, 9991.754], -3.1843, '向南稍偏西跳约 3.6 米，落在低约 3.2 米的浅滩。'],
    ['map_edge', [12631.05, 76.9879, 9984.0073], [12630.9541, 76.9048, 9983.9813], -0.0831, '沿路往南走到两段路面的交界处。请先看清脚下的高差。'],
    ['stone_steps', [12650.2332, 88.4212, 9909.734], [12649.024, 82.7075, 9906.6539], -5.7137, '向南偏西跳约 3.3 米，落到低约 5.7 米的河岸。'],
  ];
  for (const [i, [kind, a, b, rise, detail]] of steps.entries()) {
    const link = {kind, forward: true, reverse: false, rise, meters: 0};
    checkPassageStep(id, i, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, i, link, detail, a, [b[0] + .2, b[1], b[2]]));
    assert.throws(() => checkPassageStep(id, i, link, steps[(i + 1) % steps.length][4], a, b));
  }
});

test('Retain both wall checks and keep the ride out of the walking graph / 龙翼两端须检查联机雾墙，骑乘返程不计入步行', () => {
  const altar = 'grace_gravesite_plain_foot_of_the_jagged_peak_grand_altar_of_dragon_communion';
  const grave = 'grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave';
  const id = 'grace-8995290d8aae1c';
  const before = {routeId: 'walk-2d7a4da22f02f0', part: 0, point: 76};
  const after = {routeId: 'walk-4c424a3f7b0976', part: 0, point: 26, join: true};
  const text = '沿河岸向北跳 1.5 米，沿翼面下方走 50 米，到窄台朝东骑灵马向东二段跳约 2 米，在翼面上转向南。';
  const requirements = ['请先结束多人联机，等河岸的雾墙消失再走。', '返程须骑灵马托雷特二段跳，不计入步行路线。翼面的落脚处按地形推算，尚未实走。'];
  const book = {
    routes: {[id]: [altar, grave, 778, 26]}, pairs: {[altar]: {[grave]: id}, [grave]: {}},
    notices: {[id]: '先结束多人联机，经龙翼北侧和浅滩。两次跳落前先下马，无法原路跳回。尚未实走。'},
    restrictions: {gates: {[id]: ['session:solo-play']}, returns: {}},
    waypoints: {edges: [], directions: [[grave, altar, text, requirements, {before, after}]]},
  };
  checkCharoDirection(book);
  for (const change of [
    b => b.pairs[grave][altar] = id, b => b.restrictions.gates[id].pop(), b => b.restrictions.returns[id] = 778,
    b => b.waypoints.directions.push([altar, grave]), b => b.waypoints.directions[0][4].before.point--,
    b => b.waypoints.edges.push([grave, altar]), b => b.waypoints.directions[0][3].shift(),
    b => b.waypoints.directions[0][3].pop(), b => b.notices[id] = b.notices[id].replace('下马', ''),
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkCharoDirection(copy));
  }
});

test('Keep both Shaded Castle jumps directed / 日荫城出城的两处跳跃必须保留方向与落点', () => {
  const id = 'grace-e1230084145947';
  const jumps = [
    [[10135.0702, 722.2507, 13885.4972], [10138.6661, 717.6043, 13883.796], -4.6464, '朝东南跳约 4 米，落到低约 4.6 米的岩面上。'],
    [[10049.9315, 725.6778, 13815.2648], [10049.071, 726.8976, 13813.985], 1.2198, '向西南跳约 1.5 米，落在高约 1.2 米的石坎上。'],
  ];
  for (const [i, [a, b, rise, detail]] of jumps.entries()) {
    const link = {kind: 'stone_steps', forward: true, reverse: false, rise, meters: 0};
    checkPassageStep(id, i, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, i, link, detail, a, [b[0] + .2, b[1], b[2]]));
    assert.throws(() => checkPassageStep(id, i, link, jumps[(i + 1) % jumps.length][3], a, b));
  }
});

test('Preserve poison and encounter warnings on the Shaded Castle return / 日荫城返程须提示中毒和召唤战', () => {
  const wall = 'grace_altus_plateau_main_shaded_castle_ramparts';
  const hill = 'grace_altus_plateau_main_erdtree_gazing_hill';
  const id = 'grace-e1230084145947';
  const trails = {before: {routeId: 'walk-1f5d0300827a22'}, after: {routeId: 'walk-309d00ecf60f7b'}};
  const book = {
    routes: {[id]: [wall, hill, 989, 43]}, pairs: {[wall]: {[hill]: id}, [hill]: {}},
    notices: {[id]: '下马通过毒沼会累积中毒量。召唤战结束回到原世界。无法原路跳回。尚未实走。'},
    waypoints: {directions: [[hill, wall, '入城', [], trails]]},
  };
  checkShadedDirection(book);
  for (const change of [
    b => b.pairs[hill][wall] = id, b => b.routes[id][2]++, b => b.waypoints.directions.pop(),
    b => b.waypoints.directions.push([wall, hill]), b => b.waypoints.directions[0][4].after.routeId = 'unbound',
    b => b.notices[id] = b.notices[id].replace('召唤战', ''), b => b.notices[id] = b.notices[id].replace('中毒', ''),
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkShadedDirection(copy));
  }
});

test('Keep Moorth tunnel directions separate / 穆斯大道隧道往返分别核对', () => {
  const south = 'grace_scadu_altus_main_moorth_highway_south', ruins = 'grace_scadu_altus_moorth_ruins';
  const north = 'grace-789d72492d0cc8', back = 'grace-633fbca9870f2e';
  const cue = '穆斯大道隧道内有一处约 3.2 米的跳跃。请绕过灵火龙和士兵。尚未实走。';
  const book = {
    routes: {[north]: [south, ruins, 423, 43], [back]: [ruins, south, 423, 43]},
    pairs: {[south]: {[ruins]: north}, [ruins]: {[south]: back}}, notices: {[north]: cue, [back]: cue},
    restrictions: {gates: {}}, waypoints: {directions: []},
  };
  checkMoorthDirections(book);
  for (const change of [
    b => b.pairs[ruins][south] = north, b => b.routes[back][2]++, b => delete b.notices[north],
    b => b.restrictions.gates[back] = ['flag:118'], b => b.waypoints.directions.push([south, ruins]),
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkMoorthDirections(copy));
  }
});

test('Inspect the five measured tunnel legs / 逐段检查两侧洞口和洞内跳跃', () => {
  const path = [
    [12687.2438, 384.6295, 11148.9143], [12689.3, 385.2705, 11153], [12689.3, 386.47719, 11160.25],
    [12689.3, 386.94046, 11163.45], [12689.3, 388.91744, 11176], [12685.1246, 390.7974, 11182.3806],
  ];
  for (const [id, points, at, detail, cue, last] of [
    ['grace-789d72492d0cc8', path, 2, '南口向东北走约 5 米，再沿隧道东侧向北走约 7 米，向北跳约 3.2 米。',
      '向北走约 13 米，再向西北走约 8 米到北口。', '抵达「穆斯废墟」'],
    ['grace-633fbca9870f2e', path.toReversed(), 13, '北口向东南走约 8 米，再沿隧道东侧向南走约 13 米，向南跳约 3.2 米。',
      '向南走约 7 米，再向西南走约 5 米到南口。', '抵达「穆斯大道（南方）」'],
  ]) {
    const steps = Array.from({length: 17}, () => []);
    steps[at] = [0, 0, 0, '穆斯大道隧道', detail, cue, '洞口', '衔接'];
    steps[16] = [1, 0, 0, last];
    const walk = {
      id, parts: [{points: [points[0]]}, {points: [points.at(-1)]}], guide: {steps, length: 423, relief: 43},
      receipt: {gaps: [{detail, reason: 'stone_steps', footholds: points.slice(1)}]},
    };
    const link = {kind: 'stone_steps', forward: true, reverse: false, rise: at === 2 ? 6.1679 : -6.1679, meters: 0};
    checkPassageStep(id, 0, link, detail, points[0], points.at(-1));
    assert.throws(() => checkPassageStep(id, 0, {...link, reverse: true}, detail, points[0], points.at(-1)));
    checkMoorthSteps(walk);
    for (const i of points.slice(1).keys()) {
      const copy = structuredClone(walk);
      copy.receipt.gaps[0].footholds[i][1] += .01;
      assert.throws(() => checkMoorthSteps(copy));
    }
    steps[at][5] = '走到洞口。';
    assert.throws(() => checkMoorthSteps(walk));
  }
});

test('Reject reversed or displaced Rivermouth jumps and portal / 每处跳跃和河尾洞窟入口均不得倒转或偏移', () => {
  const id = 'grace-c863b6ef81493f';
  const segments = [
    ['stone_steps', [11854.3263, 293.8014, 11535.715], [11860.187, 284.8844, 11532.3066], -8.917, '面向东南方，跳到约 6.8 米外、低约 8.9 米的岩台。'],
    ['stone_steps', [11859.247, 284.9195, 11534.9433], [11864.7088, 274.6225, 11540.9782], -10.297, '面向东北方，跳到约 8.1 米外、低约 10.3 米的岩台。'],
    ['stone_steps', [11864.8388, 274.6401, 11540.7182], [11861.694, 262.041, 11539.198], -12.5991, '面向西南方，跳到约 3.5 米外、低约 12.6 米的岩台。'],
    ['stone_steps', [11862.084, 262.019, 11539.198], [11866.418, 257.2367, 11542.878], -4.7823, '面向东北方，跳到约 5.7 米外、低约 4.8 米的岩台。'],
    ['stone_steps', [11866.288, 257.2145, 11543.008], [11871.318, 246.171, 11550.003], -11.0435, '面向东北方，跳到约 8.6 米外、低约 11.0 米的岩台。'],
    ['stone_steps', [11871.318, 246.17, 11550.133], [11866.5125, 242.5223, 11547.583], -3.6477, '面向西南方，跳到约 5.4 米外、低约 3.6 米的岩台。'],
    ['stone_steps', [11866.6425, 242.5182, 11547.843], [11864.1362, 235.9621, 11541.2045], -6.5561, '面向南方，跳到约 7.1 米外、低约 6.6 米的岩台。'],
    ['stone_steps', [11864.2662, 235.9657, 11541.2045], [11859.0931, 226.3326, 11535.9901], -9.6331, '面向西南方，跳到约 7.3 米外、低约 9.6 米的岩台。'],
    ['stone_steps', [11859.6131, 226.5334, 11533.3901], [11855.5937, 218.4762, 11528.3255], -8.0572, '面向西南方，跳到约 6.5 米外、低约 8.1 米的岩台。'],
    ['stone_steps', [11855.822, 218.5074, 11530.5355], [11854.9155, 205.6171, 11535.3163], -12.8903, '面向北方，跳到约 4.9 米外、低约 12.9 米的岩台。'],
    ['stone_steps', [11854.9155, 205.63, 11535.8363], [11857.186, 194.8124, 11538.829], -10.8176, '面向东北方，跳到约 3.8 米外、低约 10.8 米的岩台。'],
    ['stone_steps', [11859.526, 194.8031, 11541.169], [11860.63, 190.2477, 11542.7557], -4.5554, '面向东北方，跳到约 1.9 米外、低约 4.6 米的岩台。'],
    ['stone_steps', [11860.63, 190.2475, 11542.8157], [11866.752, 180.8385, 11542.978], -9.409, '面向东方，跳到约 6.1 米外、低约 9.4 米的岩台。'],
    ['stone_steps', [11866.232, 181.0801, 11541.678], [11869.7508, 168.2473, 11537.14], -12.8328, '面向东南方，跳到约 5.7 米外、低约 12.8 米的河岸。'],
    ['map_edge', [11819.172, 168.2119, 11518.3888], [-84.832, 168.2119, 126.4048], 0.0, '沿河岸从洞口走进河尾洞窟。'],
  ];
  for (const [i, [kind, a, b, rise, detail]] of segments.entries()) {
    const link = {kind, forward: true, reverse: false, rise, meters: 0};
    checkPassageStep(id, i, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, i, link, detail, a, [b[0] + .2, b[1], b[2]]));
    assert.throws(() => checkPassageStep(id, i, link, segments[(i + 1) % segments.length][4], a, b));
  }
});

test('Keep the river descent independent of drainage / 下到河岸无需排干教区积水', () => {
  const town = 'grace_land_of_the_tower_rauh_base_temple_town_ruins', down = 'grace-c863b6ef81493f';
  const cave = 'grace_shadow_realm_rivermouth_cave', river = 'grace_gravesite_plain_main_ellac_river_cave';
  const book = {
    routes: {[down]: [town, cave, 468, 131]}, restrictions: {gates: {}},
    pairs: {[town]: {[cave]: down}, [cave]: {[river]: 'grace-081882e33e83c9'}, [river]: {[cave]: 'grace-5e9373fff815b8'}},
    notices: {[down]: '先下马，分 14 次跳到河岸。无法原路跳回。尚未实走。联机时注意雾墙。'},
  };
  checkRivermouthDirection(book);
  for (const change of [
    b => b.pairs[cave][town] = down, b => b.routes[down][2]++,
    b => b.restrictions.gates[down] = ['shadow_keep_church_district_drained'],
    b => delete b.pairs[cave][river], b => delete b.notices[down],
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkRivermouthDirection(copy));
  }
});

test('Reject reversed or displaced Cliffroad jumps / 崖上道路的五处跳跃均不得倒转或偏移', () => {
  const id = 'grace-cc62a8230aa907';
  const jumps = [
    [[11845.482, 374.3231, 10576.416], [11842.067, 363.2777, 10583.2739], -11.0454, '面向北偏西，跳到约 7.7 米外、低约 11 米的岩台。'],
    [[11833.7129, 363.7706, 10594.2489], [11832.072, 365.0129, 10594.169], 1.2423, '向西跳约 1.6 米，登上高约 1.2 米的岩台。'],
    [[11811.355, 366.3108, 10596.9537], [11803.984, 353.2763, 10602.052], -13.0345, '面向西北，找下方约 13 米的岩台。向前跳约 9 米，在岩台上落脚。'],
    [[11804.044, 353.2589, 10602.052], [11801.563, 343.6082, 10609.5401], -9.6507, '面向北偏西，向前跳约 7.9 米，落到低约 9.7 米的岩台。'],
    [[11801.563, 343.5937, 10609.6001], [11807.5911, 337.1043, 10609.645], -6.4894, '面向正东，往前跳约 6 米，落到低约 6.5 米的坡脚。'],
  ];
  for (const [i, [a, b, rise, detail]] of jumps.entries()) {
    const link = {kind: 'stone_steps', forward: true, reverse: false, rise, meters: 0};
    checkPassageStep(id, i, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, i, link, detail, a, [b[0] + .2, b[1], b[2]]));
    assert.throws(() => checkPassageStep(id, i, link, jumps[(i + 1) % jumps.length][3], a, b));
  }
});

test('Keep the Cliffroad descent directed / 保留下崖方向和原有山路', () => {
  const cliff = 'grace_shadow_realm_cliffroad_terminus', plain = 'grace_shadow_realm_gravesite_plain';
  const gate = 'grace_shadow_realm_main_gate_cross', down = 'grace-cc62a8230aa907';
  const book = {
    routes: {[down]: [cliff, plain, 768, 78]}, pairs: {[cliff]: {[plain]: down}, [plain]: {}},
    notices: {[down]: '先下马，分五次跳到墓地平原。第三跳低约 13 米，无法原路跳回。尚未实走。'},
    waypoints: {directions: [[gate, cliff, '上山', []], [cliff, gate, '下山', []]]},
  };
  checkCliffroadDirection(book);
  for (const change of [
    b => b.pairs[plain][cliff] = down, b => b.routes[down][2] = 769,
    b => b.waypoints.directions.pop(), b => delete b.notices[down],
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkCliffroadDirection(copy));
  }
});

test('Reject reversed or displaced Bower jumps / 通往丰饶森林的四处跳跃均不得倒转或偏移', () => {
  const id = 'grace-606ceafffe5b70';
  const jumps = [
    [[10213.989, 786.3454, 13460.063], [10208.6155, 774.7721, 13458.1578], -11.5733, '面向西偏南，跳到约 5.7 米外、低约 11.6 米的岩地。'],
    [[10091.7275, 771.6447, 13535.023], [10092.6648, 770.6076, 13537.7076], -1.0371, '面向北偏东，跳到约 2.8 米外、低约 1 米的石台。'],
    [[10149.4042, 764.8102, 13554.603], [10151.7439, 751.9809, 13558.1868], -12.8293, '面向东北，找下方约 12.8 米的岩台。站稳后向前跳约 4.3 米，在岩台上落脚。'],
    [[10151.828, 751.9692, 13558.1518], [10156.14, 748.7875, 13555.047], -3.1817, '面向东南，往前跳约 5.3 米，落到低约 3.2 米的坡脚。'],
  ];
  for (const [i, [a, b, rise, detail]] of jumps.entries()) {
    const link = {kind: 'stone_steps', forward: true, reverse: false, rise, meters: 0};
    checkPassageStep(id, i, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, i, link, detail, a, [b[0] + .2, b[1], b[2]]));
    assert.throws(() => checkPassageStep(id, i, link, jumps[(i + 1) % jumps.length][3], a, b));
  }
});

test('Keep the Bower ascent separate / 丰饶森林上山路线必须单独保留', () => {
  const junction = 'grace_altus_highway_junction', forest = 'grace_altus_plateau_main_bower_of_bounty';
  const down = 'grace-606ceafffe5b70', up = 'grace-033a2e38d80bc9';
  const book = {
    routes: {[down]: [junction, forest, 848, 42], [up]: [forest, junction, 663, 47]},
    pairs: {[junction]: {[forest]: down}, [forest]: {[junction]: up}},
    notices: {[down]: '下山需下马，分四次跳到丰饶森林一侧。第三次下跳要落在窄岩台上，尚未实走。'},
    waypoints: {directions: []},
  };
  checkBowerDirection(book);
  for (const change of [
    b => b.pairs[forest][junction] = down, b => b.routes[down][2] = 849,
    b => b.waypoints.directions.push([junction, forest]), b => delete b.notices[down],
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkBowerDirection(copy));
  }
});

test('Keep the fight accessible and block premature exits / 神之门可以入场挑战，战后才能离场', () => {
  const entry = 'walk-095c4b69aaea97', flag = 'flag:20010800';
  const gates = {}, thresholds = {[entry]: [[flag, 4, 3]]};
  for (const [route, end] of [
    ['walk-ab22e65b757f87', 3], ['walk-22975dce4cd0cb', 5],
    ['walk-5f898c9e1b5e31', 4], ['walk-dee24d2f0a8b3e', 5],
  ]) {
    gates[route] = [flag];
    thresholds[route] = Array.from({length: end}, (_, i) => [[flag, i, i + 1], [flag, i + 1, i]]).flat();
  }
  const check = () => checkDivinityEncounter({restrictions: {gates, thresholds}});
  check();
  gates.extra = [flag];
  assert.throws(check);
  delete gates.extra;
  gates[entry] = [flag];
  assert.throws(check);
  delete gates[entry];
  thresholds[entry] = [[flag, 3, 4]];
  assert.throws(check);
  thresholds[entry] = [[flag, 4, 3]];
  thresholds['walk-dee24d2f0a8b3e'].pop();
  assert.throws(check);
});

test('Reject reversed or displaced Wyndham jumps / 威达姆的七处短跳均不得倒转或偏移', () => {
  const id = 'grace-44d2d15772da0d';
  const jumps = [
    [[9886.8528, 789.2093, 13370.6721], [9887.9421, 788.0199, 13372.1874], -1.1894, '在威达姆废墟南侧向东北短跳约 1.9 米，落到低约 1.2 米的岩面。'],
    [[9894.06, 790.6626, 13379.664], [9892.969, 791.8895, 13381.6129], 1.2269, '面向北偏西，跳到约 2.2 米外、高约 1.2 米的窄岩脊上。'],
    [[9892.745, 791.8464, 13381.6129], [9890.6137, 792.0528, 13384.8176], 0.2064, '面向西北，跳到约 3.8 米外、高约 0.2 米的平石上。'],
    [[9890.0322, 792.0383, 13384.8868], [9889.6755, 793.2184, 13386.5493], 1.1801, '面向北偏西，跳到约 1.7 米外、高约 1.2 米的石阶。'],
    [[9889.9352, 793.2245, 13386.5195], [9889.8859, 793.8191, 13388.5491], 0.5946, '向北短跳约 2 米，落到高约 0.6 米的石面。'],
    [[9890.033, 793.7562, 13388.4172], [9887.2709, 794.4462, 13386.3271], 0.69, '面向西南，跳到约 3.5 米外、高约 0.7 米的岩台。'],
    [[9886.5027, 794.4081, 13386.0641], [9883.925, 794.2127, 13383.8156], -0.1954, '朝西南跳约 3.4 米，在低约 0.2 米的山道落地。'],
  ];
  for (const [i, [a, b, rise, detail]] of jumps.entries()) {
    const link = {kind: 'stone_steps', forward: true, reverse: false, rise, meters: 0};
    checkPassageStep(id, i, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, i, link, detail, a, [b[0] + .2, b[1], b[2]]));
    assert.throws(() => checkPassageStep(id, i, link, jumps[(i + 1) % jumps.length][3], a, b));
  }
});

test('Preserve the separate Wyndham descent / 威达姆返程必须沿用单独核验的下山路线', () => {
  const hill = 'grace_altus_plateau_main_erdtree_gazing_hill', river = 'grace_altus_plateau_mt_gelmir_seethewater_river';
  const up = 'grace-44d2d15772da0d', down = 'grace-ebad5421952932';
  const book = {
    routes: {[up]: [hill, river, 500, 37], [down]: [river, hill, 501, 37]},
    pairs: {[hill]: {[river]: up}, [river]: {[hill]: down}},
    notices: {[up]: '上坡需下马，分七次跳过威达姆废墟南侧的岩脊。请站稳。尚未实走。'},
    waypoints: {directions: []},
  };
  checkWyndhamDirection(book);
  for (const change of [
    b => b.pairs[river][hill] = up, b => b.routes[up][2] = 503,
    b => b.waypoints.directions.push([hill, river]), b => delete b.notices[up],
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkWyndhamDirection(copy));
  }
});

test('Verify all Zamor exits / 萨米尔废墟的二十处返程必须经过同一条已核准的小径', () => {
  const previous = {'walk-d2ba0562eed4c7': ['walk-dfc0b72abb3c9d']};
  const returnVia = {...previous};
  const exits = [
    '0087ed1d10bc6e', '21e69ae61c5e6a', '3116f2eca84ab2', '325e345459e8c6',
    '42a158949a35ef', '4766e206dd6980', '52411f5c270210', '5341f5d8acf0b1',
    '636f07c3b7a2e2', '85ad319535c466', '8654703be6f012', '8d701dcb9f3d1d',
    'aaa6a05b5186d1', 'adf7f663e0ce61', 'af2bae925a4c27', 'c8e94c258ac523',
    'c92011e4c22313', 'de8cf0628f1124', 'f1c4c591a20401', 'fbd9a5858f3afb',
  ].map(id => 'walk-' + id);
  for (const route of exits) returnVia[route] = ['walk-0611d57b119c1b'];
  assert.deepEqual(checkZamorReturns({returnVia}), previous);
  assert.equal(Object.keys(returnVia).length, 21);
  for (const route of exits) {
    const copy = {...returnVia};
    delete copy[route];
    assert.throws(() => checkZamorReturns({returnVia: copy}));
    copy[route] = ['walk-dfc0b72abb3c9d'];
    assert.throws(() => checkZamorReturns({returnVia: copy}));
  }
});

test('青蓝海岸三处短跳只能向西通行，错向或虚增距离均须拒绝', () => {
  const id = 'grace-521f408fd74104';
  const pairs = [
    [[12156.3141, 26.7209, 9988.0102], [12154.7648, 27.6211, 9986.042], .9002, '面向西南跳到约 2.5 米外、高约 0.9 米的岩脊'],
    [[12153.2239, 27.9697, 9987.3231], [12152.2215, 23.5957, 9987.2088], -4.374, '面向西，找下方约 4.4 米的草地，短跳约 1 米'],
    [[12116.9409, 14.2245, 9986.5475], [12114.4425, 12.4854, 9986.5646], -1.7391, '朝西短跳约 2.5 米，落到低约 1.7 米的岩面'],
  ];
  for (const [i, [a, b, rise, detail]] of pairs.entries()) {
    const link = {kind: 'stone_steps', forward: true, reverse: false, rise, meters: 0};
    checkPassageStep(id, i, link, detail, a, b);
    assert.throws(() => checkPassageStep(id, i, link, detail, b, a));
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, {...link, meters: 1}, detail, a, b));
    assert.throws(() => checkPassageStep(id, i, link, '沿原路返回', a, b));
  }
});

test('青蓝海岸西边的返程须保留两端路标', () => {
  const east = 'grace_gravesite_plain_cerulean_coast_cerulean_coast', west = east + '_west';
  const key = 'grace-521f408fd74104';
  const mark = routeId => ({routeId, part: 0, point: 15, join: true});
  const back = [west, east, '', [], {before: mark('walk-3a769a51fd2194'), after: mark('walk-0cc7f332172e09')}];
  const book = {pairs: {[east]: {[west]: key}}, routes: {[key]: [east, west, 583, 47]},
    notices: {[key]: '下马短跳三次，最大落差约 4.4 米。请留意联机雾墙，尚未实走。'}, waypoints: {directions: [back]}};
  checkCeruleanDirection(book);
  for (const change of [
    row => row.pairs[west] = {[east]: key},
    row => row.waypoints.directions.push([east, west]),
    row => row.waypoints.directions.pop(),
    row => row.waypoints.directions[0][4].after.point++,
    row => row.routes[key][3] = 25,
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkCeruleanDirection(copy));
  }
});

test('两处破屋的往返路线共用落脚点，取物后只允许在去程转向', () => {
  for (const [routeId, point] of [['walk-f3bab8774ad9db', 29], ['walk-a22eb0f78b1396', 44]]) {
    const after = {routeId, point, part: 0, anchor: 'shared', landmark: '破屋外'};
    const before = {...after, join: true};
    checkMerchantReturn(after, {after}, false);
    checkMerchantReturn(before, {after}, true);
    assert.throws(() => checkMerchantReturn(before, {after}, false));
    assert.throws(() => checkMerchantReturn(after, {after}, true));
    for (const change of [{join: true}, {point: point - 1}, {part: 1}, {anchor: 'other'}, {landmark: '破屋内'}]) {
      assert.throws(() => checkMerchantReturn(before, {after: {...after, ...change}}, true));
    }
  }
});

test('战场直达指引必须保留原落脚点和击杀条件，机关切换不能造成连续虚线', () => {
  const graces = Object.fromEntries(['a', 'b', 'c'].map(key => [key, [key, '', '', ['M00', 1, 2]]]));
  const before = {routeId: 'chain', point: 36}, after = {routeId: 'rim', point: 34};
  const gate = ['战场已解封'];
  const entry = ['a', 'b', '走到战场', gate, {before}];
  const exit = ['b', 'c', '从战场出发', gate, {after}];
  const direct = ['a', 'c', '经战场直达', gate, {before, after}];
  const rows = [entry, exit, direct];
  assert.equal(checkTurns(rows, graces), 0);
  for (const alternate of [
    [entry, exit],
    [entry, exit, [...direct.slice(0, 3), [], direct[4]]],
    [entry, exit, [...direct.slice(0, 4), {before, after: {...after, point: 35}}]],
    [entry, [...exit.slice(0, 3), [], exit[4]], direct],
    [entry, exit, [...direct.slice(0, 4), {before, after: {...after, throughText: '直行'}}]],
  ]) assert.throws(() => checkTurns(alternate, graces), /Adjacent bearings/);
  for (const [a, b] of rows)
    assert.throws(() => checkTurns(rows, graces, [{before: [[a, b]], after: []}]), /Adjacent bearings/);
  assert.equal(approvedApproaches({programVersion: '1.0.0-alpha.75'}).size, 91);
});

test('直达指引会按行走顺序保留每一段的条件，同一条件只列一次', () => {
  const graces = Object.fromEntries(['a', 'b', 'c'].map(id => [id, [id, '', '', ['M10', 1, 2]]]));
  const before = {routeId: 'arena', point: 10}, after = {routeId: 'woods', point: 58};
  const drop = '途中有单向落差', gate = '南门已开', foot = '林内须步行';
  const count = conditions => checkTurns([
    ['a', 'b', '下到战场', [drop, gate], {before}],
    ['b', 'c', '穿过南门', [gate, foot], {after}],
    ['a', 'c', '经过战场进入森林', conditions, {before, after}],
  ], graces);
  assert.equal(count([drop, gate, foot]), 0);
  for (const wrong of [[gate, foot], [drop, gate], [foot, gate, drop], [drop, gate, gate, foot], [drop, gate, foot, '已休息']])
    assert.throws(() => count(wrong), /Adjacent bearings/);
});

test('驱暗地下墓地只能下行，林中兽径和蝎河地下墓地的返程须沿用核准的落脚点', () => {
  const old = approvedApproaches({programVersion: '1.0.0-alpha.77'});
  const current = approvedApproaches({programVersion: '1.0.0-alpha.78'});
  const woods = 'grace_scadu_altus_abyssal_woods_', dark = 'grace_scadu_altus_main_darklight_catacombs';
  const grave = woods + 'forsaken_graveyard', trail = woods + 'woodland_trail';
  const cave = 'grace_shadow_realm_scorpion_river_catacombs', north = 'grace_land_of_the_tower_rauh_base_ravine_north';
  const approach = (routeId, part, point) => ({routeId, part, point});
  const arena = approach('walk-037c5ae302a6fb', 12, 10), slope = approach('walk-6188334625049b', 0, 58);
  const lower = approach('walk-b5893d87c56c43', 0, 5), door = {...approach('walk-3e5bc1d11477a2', 0, 189), join: true};
  assert.equal(current.size, 93);
  assert.equal(current.get(slope.routeId).from, trail);
  current.delete(slope.routeId);
  assert.deepEqual(current, old);
  const drop = '途中有单向落差。击败「拷问老者」约里后才能启用赐福。';
  const gate = '须先解除战场南门的雾墙。谷底森林内无法骑乘灵马。';
  const lift = '墓门已开启，入口升降机已启用。若入口出现联机雾墙，请先结束联机。';
  const directions = [
    [dark, grave, '击败「拷问老者」约里后往西南找赐福', [drop], {before: arena}],
    [grave, trail, '击败「拷问老者」约里，穿过南门，向南偏西沿长坡下行', [gate], {after: slope}],
    [trail, grave, '击败「拷问老者」约里后往北上坡，向东北穿过战场南门到荒废墓地', [gate], {before: slope}],
    [dark, trail, '击败「拷问老者」约里后经荒废墓地穿过战场南门，向南偏西沿长坡下行到林中兽径', [drop, gate],
      {before: arena, after: slope}],
    [north, cave, '乘梯下行', [], {before: door, after: lower}],
    [cave, north, '向西走约 1.4 米，向西短跳约 2.1 米到南侧的石台。拉杆后向北短跳上梯，上升约 35 米后向北短跳到上站。向西北上行约 26 米，落脚点尚未核实。',
      [lift], {before: lower, after: door}],
  ];
  const check = rows => checkRiverBearings({pairs: {}, waypoints: {edges: [], directions: rows}});
  check(directions);
  for (const change of [
    rows => rows.push([trail, dark]), rows => rows[3][3].pop(), rows => rows[1][3].pop(),
    rows => rows[2][4].before = {...slope, point: 57}, rows => rows[5][3].pop(),
    rows => rows[5][2] = rows[5][2].replace('上升', '下降'), rows => rows[5][4].after.join = false,
  ]) {
    const rows = structuredClone(directions);
    change(rows);
    assert.throws(() => check(rows), assert.AssertionError);
  }
});

test('灰城入口的往返指引要保留各自的召梯方向，共用的走廊拐角必须位于灰城', () => {
  const old = approvedApproaches({programVersion: '1.0.0-alpha.78'});
  const current = approvedApproaches({programVersion: '1.0.0-alpha.79'});
  const ramp = 'grace_altus_plateau_capital_outskirts_capital_rampart', royal = 'grace_east_capital_rampart';
  const east = 'grace_leyndell_royal_capital_leyndell_ashen_capital_east_capital_rampart';
  const turn = {routeId: 'walk-8ca100dd739470', part: 0, point: 69, anchor: 'a1fba66fd0de4d01d314e060'};
  assert.equal(current.size, 94);
  assert.equal(current.get(turn.routeId).from, east);
  current.delete(turn.routeId);
  assert.deepEqual(current, old);
  const gates = ['已击败“黑剑”玛利喀斯，王城已化灰。', '请在单人模式下确认城墙入口的封印和雾墙已解除。'];
  const up = '沿桥往西南走到门内台阶，下层用西侧拉杆召梯。停稳后上行约 57 米，向东南走到右转的拐角。';
  const down = '从拐角向西走，再转向西北。上层用东侧拉杆召梯，停稳后下行约 57 米。向西北下台阶，沿桥向东北走。';
  const entry = 'grace-4eeeb297980a41', exit = 'grace-dccede4ab636a7';
  const book = {
    pairs: {[ramp]: {[royal]: entry}, [royal]: {[ramp]: exit}},
    restrictions: {gates: {[entry]: ['flag:1045520500'], [exit]: ['flag:1045520500']}},
    waypoints: {edges: [], directions: [], ash: {before: [royal], after: [east], directions: [
      [ramp, east, up, gates, {after: turn}], [east, ramp, down, [...gates], {before: {...turn}}],
    ]}},
  };
  checkCapitalBearings(book);
  for (const change of [
    (w, rows) => w.edges.push([ramp, east]), (w, rows) => w.directions.push(rows[0]),
    w => w.ash.before.push(east), (w, rows) => rows[0][1] = royal,
    (w, rows) => rows[0][3].shift(), (w, rows) => rows[1][3].pop(),
    (w, rows) => rows[0][2] = up.replace('西侧', '东侧'), (w, rows) => rows[1][2] = down.replace('下行', '上行'),
    (w, rows) => rows[1][4].before.anchor = 'other', (w, rows) => rows[0][4].before = turn,
  ]) {
    const copy = structuredClone(book);
    change(copy.waypoints, copy.waypoints.ash.directions);
    assert.throws(() => checkCapitalBearings(copy), assert.AssertionError);
  }
});

test('从禁域进入灰城的五处取物点须保留各自的领取记录和两部升降机的方向', async () => {
  const origin = 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands';
  const arrivals = [
    ['walk-1d0114fcc05f54', 'site-5b3b85f7849aec318c16', 'item_exalted_flesh', 539],
    ['walk-5fdf241a1d6c70', 'site-84e049b7b80201896e48', 'item_soporific_grease', 618],
    ['walk-791479bcdf593d', 'site-e753cda35f514585565a', 'accessory_erdtree_s_favor_2', 748],
    ['walk-aaee4099729318', 'site-1a0a6cb4b24cbb497322', 'item_nascent_butterfly', 532],
    ['walk-e3fcfb98678d63', 'site-4d9262d77cb43c3f3289', 'item_somber_smithing_stone_6', 610],
  ];
  const ids = arrivals.map(row => row[0]);
  const catalog = {sources: arrivals.map(([routeId, siteId, item, meters]) => ({
    items: [item], sites: [{siteId, access: {routeId, meters, origin, level: 'recorded'}}],
  }))};
  const lift = {kind: 'event_lift', forward: true, reverse: false, meters: 0};
  const proof = {
    canDepart: true,
    parts: ['m60', 'm34_14_00_00', 'm11_05_00_00'].map(floor => ({floor, reverse: true, anchors: [null]})),
    links: [{...lift, rise: 111.9799, offsetY: -1085.5}, {...lift, rise: -39.8119}],
  };
  const edition = {
    route: id => ({id, guide: {length: arrivals[ids.indexOf(id)][3]},
      parts: [1085.5, 111.9799, 72.168].map(y => ({points: [[0, y, 0]]})),
      receipt: {gaps: [{reason: 'event_lift'}, {reason: 'event_lift'}]}}),
    connection: routeId => ({routeId, ...proof}),
  };
  await checkAshPickups(edition, ids, catalog);
  await assert.rejects(checkAshPickups(edition, ids.slice(1), catalog), assert.AssertionError);
  const wrong = structuredClone(catalog);
  wrong.sources[1].sites[0].access.origin = 'grace_east_capital_rampart';
  await assert.rejects(checkAshPickups(edition, ids, wrong), assert.AssertionError);
  for (const mutate of [
    p => p.parts[2].floor = 'm11_00_00_00', p => p.links[1].reverse = true,
    p => p.links[0].kind = 'map_edge', p => p.canDepart = false,
  ]) {
    const copy = structuredClone(proof);
    mutate(copy);
    const trial = {...edition, connection: routeId => ({routeId, ...copy})};
    await assert.rejects(checkAshPickups(trial, ids, catalog), assert.AssertionError);
  }
});

test('教堂返程须先解封战场，穆斯废墟的骑乘返程须从崖顶的起跳点出发', () => {
  const tree = 'grace_shadow_keep_scadutree_base', chapel = 'grace_shadow_keep_tree_worship_sanctum';
  const id = 'grace-ca49b071e8892d', forward = 'grace-25f5074b715623';
  const field = [12850.9642, 190.3355, 12436.0507], stairs = [383.5289, -240.43, 426.0245];
  const gate = {kind: 'encounter_gate', forward: true, reverse: false, meters: 0, rise: .2345, offsetY: -431};
  const detail = '雾墙消失后，从浅水区向南偏西穿过教堂北门。';
  checkPassageStep(id, 0, gate, detail, field, stairs);
  for (const change of [{reverse: true}, {kind: 'map_edge'}, {rise: -.2345}, {offsetY: 431}]) {
    assert.throws(() => checkPassageStep(id, 0, {...gate, ...change}, detail, field, stairs));
  }
  assert.throws(() => checkPassageStep(id, 0, gate, detail, stairs, field));
  const ruins = 'grace_scadu_altus_moorth_ruins', cross = 'grace_scadu_altus_main_scaduview_cross';
  const low = {part: 0, point: 92, routeId: 'walk-2974b34055cf1f', anchor: 'low', join: true};
  const high = {part: 0, point: 103, routeId: 'walk-c3030a73c5b925', anchor: 'landing'};
  const book = {
    pairs: {[tree]: {[chapel]: id}, [chapel]: {[tree]: forward}},
    restrictions: {gates: {[id]: ['flag:2050480800'], [forward]: ['flag:2050480800']}, returns: {}},
    waypoints: {directions: [
      [ruins, cross, '向东绕上岩台，往南打破石堆。骑灵马跳上南侧高地。', ['须能骑乘灵马，并已打破封印灵魂气流的石堆。'],
        {before: low, after: high}],
      [cross, ruins, '向西北约两米到崖边。面朝北找灵魂气流，骑灵马朝正北向前跳到气流东南侧。不要下马，向西北走约六米。',
        ['须已打破崖下的封印石堆，并能骑乘灵马托雷特。跳落位置按地形推算，尚未实走。看不清灵魂气流时请勿跳下。'],
        {before: {...high, point: 101, anchor: 'departure'}, after: {...low}}],
    ]},
  };
  checkShadowReturns(book);
  for (const change of [
    b => b.restrictions.gates[id] = [], b => b.restrictions.returns[forward] = 125,
    b => b.pairs[cross] = {[ruins]: 'walk'}, b => b.waypoints.directions[1][3] = [],
    b => b.waypoints.directions[1][4].before = high, b => b.waypoints.directions[1][4].after.join = false,
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkShadowReturns(copy), assert.AssertionError);
  }
});

test('劳弗断桥改用上下桥面两段轨迹，毒沼往穆斯废墟的指引两端都接回实线', () => {
  const previous = approvedApproaches({programVersion: '1.0.0-alpha.76'});
  const current = approvedApproaches({programVersion: '1.0.0-alpha.77'});
  for (const id of ['walk-195ac4d8189dc2', 'walk-b35668b77b96cd']) {
    assert(previous.delete(id));
    assert(!current.has(id));
  }
  assert.equal(current.size, 92);
  for (const [id, from] of [
    ['walk-d8abae4436dc6c', 'grace_rauh_ancient_ruins_east'],
    ['walk-4131e1119c6e94', 'grace_rauh_ancient_ruins_west'],
    ['walk-67d55dec05458e', 'grace_rauh_ancient_ruins_base'],
    ['walk-8acc64227fe054', 'grace_scadu_altus_moorth_ruins'],
  ]) {
    assert.equal(current.get(id)?.from, from);
    current.delete(id);
  }
  assert.deepEqual(current, previous);
});

test('树根、灵魂气流和巨龙翼面的两端须按行进方向接续，单向跳落保留方向限制', () => {
  const city = 'grace_deeproot_depths_main_the_nameless_eternal_city';
  const roots = 'grace_deeproot_depths_main_across_the_roots';
  const peak = 'grace_gravesite_plain_foot_of_the_jagged_peak_';
  const foot = peak + 'foot_of_the_jagged_peak', altar = peak + 'grand_altar_of_dragon_communion';
  const grave = 'grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave';
  const lower = 'grace_rauh_ancient_ruins_base', moorth = 'grace_scadu_altus_moorth_ruins';
  const east = 'grace_rauh_ancient_ruins_east', west = 'grace_rauh_ancient_ruins_west';
  const stop = (routeId, point, join) => ({routeId, part: 0, point, ...(join && {join})});
  const south = stop('walk-826451d374546e', 35, true), north = stop('walk-23e0eec44f4176', 11);
  const bridge = stop('walk-335e9865e8add2', 70, true), pool = stop('walk-e11992144dae17', 66, true);
  const bank = stop('walk-2d7a4da22f02f0', 76), wing = stop('walk-4c424a3f7b0976', 26, true);
  const ride = '要能召唤灵马托雷特，骑马跳过两条树根之间的缺口。';
  const directions = [
    [city, roots, '沿南侧粗根往东偏北走 3 米，再向东北骑灵马跳过 4 米，落在北侧树根上下马。', [ride],
      {before: south, after: north}],
    [roots, city, '骑灵马向西南跳约 4 米到南侧粗根，往西偏南走约 3 米，沿实线回到无名永恒之城。', [ride],
      {before: north, after: south}],
    [foot, altar, '过吊桥找灵魂气流，骑灵马往气流中心跳下。落地前不要下马。过石拱门到飞龙浅水区的南侧岔路。',
      ['须骑乘灵马托雷特。下落位置按地形推算，尚未实走。看不清灵魂气流时请勿跳下。'], {before: bridge, after: pool}],
    [altar, foot, '从飞龙浅水区走到吊桥下方的灵魂气流，骑灵马跃上东侧高地。',
      ['须能骑乘灵马托雷特，并能使用吊桥下方的灵魂气流。'], {before: pool, after: bridge}],
    [grave, altar, '在河岸向北跨过 1.5 米的缺口，沿翼面下方走 50 米。到窄台朝东跳上去，骑灵马向东二段跳到高约 2 米的翼面，转向南。',
      ['须能骑乘灵马托雷特并使用二段跳。翼面的落脚处按地形推算，尚未实走。'], {before: bank, after: wing}],
    [altar, grave, '从翼面西侧逐段下去，往西下到河岸，经过死亡仪式鸟。', [], {before: wing, after: bank}],
    [lower, moorth, '站上矮石，向东北跳 5.6 米到高石顶。转向南跳 5.8 米到坡沿，朝南稍偏东跳 5.4 米到石壁脚下。向西南跳 2.5 米到岩台。跌回毒沼就重新起跳。',
      ['请先结束多人联机，带上灵马哨笛和解毒物品。这里须骑灵马连续完成四次二段跳。起跳时机尚未在游戏中实测。'],
      {before: stop('walk-67d55dec05458e', 144), after: stop('walk-8acc64227fe054', 215)}],
    [east, west, '从上层桥面向西南走约 4 米，往右下方找低约 12 米的桥面。从右侧落到下层，再往西南接上实线。', [],
      {before: stop('walk-d8abae4436dc6c', 54), after: stop('walk-4131e1119c6e94', 113)}],
  ];
  const book = {pairs: {[moorth]: {[lower]: 'grace-7d267deee6ca91'}}, waypoints: {directions}};
  checkMountedBearings(book);
  const id = 'grace-a9a48910250f71';
  const walk = {
    rootCrossing: true, pairs: {...book.pairs, [city]: {[roots]: id}},
    routes: {[id]: [city, roots, 305, 58]}, restrictions: {gates: {}, returns: {}},
    notices: {[id]: '东北跳约 1.7 米，在交叠处转向正北，再跳约 4.2 米。留意喷火和坠落。返程骑马。尚未实走。'},
    waypoints: {directions: directions.filter(([a, b]) => a !== city || b !== roots), edges: []},
  };
  checkMountedBearings(walk);
  const back = 'grace-ed0a47a020c148';
  const both = structuredClone(walk);
  both.canopyReturn = true;
  both.pairs[roots] = {[city]: back};
  both.routes[back] = [roots, city, 304, 58];
  both.notices[id] = walk.notices[id].replace('返程骑马', '返程向西南跳至较低处');
  both.notices[back] = '西南跳约 4.4 米，到低约 0.8 米的树根。朝南跳约 1.5 米。留意喷火和坠落。尚未实走。';
  both.waypoints.directions = both.waypoints.directions.filter(([a]) => a !== roots);
  checkMountedBearings(both);
  for (const corrupt of [
    b => b.pairs[roots][city] = id,
    b => b.routes[back][2]++,
    b => b.waypoints.directions.push(directions.find(([a]) => a === roots)),
    b => b.waypoints.edges.push([roots, city]),
    b => b.restrictions.gates[back] = ['flag:12030800'],
    b => b.restrictions.returns[back] = true,
    b => b.notices[id] = walk.notices[id],
    b => b.notices[back] += '骑马跳回。',
    b => b.rootCrossing = false,
    b => b.canopyReturn = false,
  ]) {
    const bad = structuredClone(both);
    corrupt(bad);
    assert.throws(() => checkMountedBearings(bad), assert.AssertionError);
  }
  const reverse = b => b.waypoints.directions.find(([a]) => a === roots);
  for (const corrupt of [
    b => b.pairs[roots] = {[city]: id},
    b => b.waypoints.edges.push([city, roots]),
    b => b.waypoints.directions.push(directions.find(([a]) => a === city)),
    b => reverse(b)[3].pop(),
    b => reverse(b)[4].after.point++,
    b => delete reverse(b)[4].after.join,
    b => b.restrictions.gates[id] = ['flag:21010500'],
    b => b.notices[id] = '骑马跳过。',
    b => b.rootCrossing = false,
  ]) {
    const bad = structuredClone(walk);
    corrupt(bad);
    assert.throws(() => checkMountedBearings(bad), assert.AssertionError);
  }

  for (const change of [
    rows => delete rows[0][4].before.join,
    rows => rows[1][4].before = {...north, anchor: 'other'},
    rows => rows[2][3].pop(),
    rows => rows[3][4].after.point--,
    rows => rows[4][2] = rows[4][2].replace('向东二段跳', '向西下坡'),
    rows => rows[5][3].push(ride),
    rows => rows[6][2] = rows[6][2].replace('5.4 米', '4 米'),
    rows => rows[6][4].after.point--,
    rows => rows[7][4].before.routeId = 'walk-b35668b77b96cd',
    rows => rows.push([west, east]),
  ]) {
    const copy = structuredClone(book);
    change(copy.waypoints.directions);
    assert.throws(() => checkMountedBearings(copy), assert.AssertionError);
  }
  book.pairs[lower] = {[moorth]: 'grace-7d267deee6ca91'};
  assert.throws(() => checkMountedBearings(book), assert.AssertionError);
});

test('方井改用取物轨迹后只移除原来两段局部轨迹，并新增神授塔下站轨迹', () => {
  const previous = approvedApproaches({programVersion: '1.0.0-alpha.75'});
  const current = approvedApproaches({programVersion: '1.0.0-alpha.76'});
  for (const id of ['walk-16ff235ef3ddc0', 'walk-e5bfe59f8bbca9']) {
    assert(previous.delete(id));
    assert(!current.has(id));
  }
  const basement = current.get('walk-2db61f4ea578a4');
  assert.equal(basement?.from, 'grace_caelid_greyoll_s_dragonbarrow_divine_tower_of_caelid_basement');
  assert.equal(current.size, 90);
  current.delete('walk-2db61f4ea578a4');
  assert.deepEqual(current, previous);
});

test('方井往返共用落脚点，盖利德神授塔的单向塌板不能生成返程', () => {
  const tower = 'grace_rauh_viaduct_minor_tower', ruins = 'grace_rauh_ancient_ruins_east';
  const caelid = 'grace_caelid_greyoll_s_dragonbarrow_divine_tower_of_caelid_';
  const mount = '要能在遗迹内召唤灵马托雷特并使用灵魂气流。';
  const stop = (routeId, part, point) => ({routeId, part, point});
  const ledge = stop('walk-a9b93e7a563031', 1, 31), statue = stop('walk-0cbae0108cb9fd', 0, 61);
  const directions = [
    [tower, ruins, '推开第一道石门，再推开第二道石门，从方形井口骑灵马借灵魂气流落到下层，在雕像旁左转。',
      [mount], {before: ledge, after: statue}],
    [ruins, tower, '从雕像旁向东南骑灵马，在第一股灵魂气流里起跳，升到方形井口往东南落上石台，穿过两道已打开的石门。',
      [mount, '请先从高架桥的小塔一侧打开遗迹里的两道双扇石门。'], {before: statue, after: ledge}],
    [caelid + 'center', caelid + 'basement',
      '从第一根裂梁落下，乘第一座升降笼上行。沿卢恩弯弧旁的窄沿落到第二根裂梁。等第二座升降笼停稳后斜跳进笼，踩踏板下行，向东北斜跳到地底赐福旁。',
      ['跳向裂梁前请先确认梁还在原位。两处裂梁都会坍塌，落下后无法原路返回。'],
      {before: stop('walk-f48b86fe046aa8', 10, 16), after: stop('walk-2db61f4ea578a4', 0, 6)}],
  ];
  const book = {pairs: {}, waypoints: {edges: [[tower, ruins], [ruins, tower]], directions}};
  checkDescentBearings(book);
  for (const change of [
    rows => rows[0][4].before.routeId = 'walk-16ff235ef3ddc0',
    rows => rows[1][4].before.point--,
    rows => rows[1][3].pop(),
    rows => rows[2][2] = rows[2][2].replace('第二根裂梁', '楼梯'),
    rows => rows[2][4].before.part--,
    rows => rows.push([caelid + 'basement', caelid + 'center']),
  ]) {
    const copy = structuredClone(book);
    change(copy.waypoints.directions);
    assert.throws(() => checkDescentBearings(copy), assert.AssertionError);
  }
});

function mountainBook() {
  const grave = 'grace_mountaintops_main_giant_conquering_hero_s_grave';
  const stop = (routeId, part, point) => ({routeId, part, point});
  const directions = [
    ['grace_giants_gravepost', grave,
      '下坡有单向落差。到裂谷东岸后朝西岸骑灵马二段跳，推开大门。等联机雾墙消失后乘升降机下行，再向西走。',
      ['能召唤灵马托雷特并使用二段跳。'],
      {before: stop('walk-027e86bc40e26d', 3, 13), after: stop('walk-7df4a13fa6c612', 0, 7)}],
    ['grace_foot_of_forge', 'grace_forge_of_giants',
      '在北侧锁链朝南偏东跳上石台，经东南侧入口到火焰巨人赐福，朝东北走过锁链，左转往北走。',
      ['已击败火焰巨人，战场入口的雾墙已解除。'],
      {before: stop('walk-df8b7339c5e80d', 0, 36), after: stop('walk-b58fd2f77c53bb', 0, 34)}],
  ];
  return {pairs: {}, waypoints: {directions, edges: []}};
}

test('巨人山顶早期的两条单向指引须保留二段跳和战场解封条件', () => {
  const previous = approvedApproaches({programVersion: '1.0.0-alpha.73'});
  const current = approvedApproaches({programVersion: '1.0.0-alpha.74'});
  for (const [id, record] of previous) assert.deepEqual(current.get(id), record, id);
  assert.equal(current.size, 85);
  const book = mountainBook();
  assert.equal(current.get('walk-7df4a13fa6c612').from, book.waypoints.directions[0][1]);
  const {directions} = book.waypoints;
  checkMountainBearings(book);
  for (const [i, [from, to]] of directions.entries()) {
    for (const change of [
      row => { row[2] = row[2].replace(/二段跳|左转/, ''); },
      row => { row[3] = []; },
      row => { row[4].before.part++; },
      row => { row[4].after.point++; },
      (row, copy) => { copy.waypoints.directions.push([to, from, ...row.slice(2)]); },
      (_, copy) => { copy.waypoints.edges.push([from, to]); },
      (_, copy) => { copy.pairs[from] = {[to]: 'shortcut'}; },
    ]) {
      const copy = structuredClone(book);
      change(copy.waypoints.directions[i], copy);
      assert.throws(() => checkMountainBearings(copy), assert.AssertionError);
    }
  }
});

test('The mounted return rejoins the trail above the drop / 骑乘返程从单向落差上方接回巨人墓碑', () => {
  const book = {...mountainBook(), graveReturn: true};
  const {directions} = book.waypoints;
  const [post, grave, , , {after}] = directions[0];
  assert.throws(() => checkMountainBearings(book));
  directions.push([grave, post,
    '乘升降机上行，穿过墓门，等联机雾墙消失。从裂谷西岸骑灵马二段跳到东岸。向东偏北跳上两米高的石台，再向东偏南二段跳上三米高的岩台。跳到稍低的雪坡，往西北绕行，跳上一米高的岩台。',
    ['墓门已打开，升降机已启用。须能召唤灵马托雷特并使用二段跳。落点按地形推算，尚未实走。'],
    {before: after, after: {routeId: 'walk-027e86bc40e26d', part: 0, point: 55, landmark: '雪坡西北侧的岩台'}}]);
  checkMountainBearings(book);
  assert.throws(() => checkMountainBearings({...book, graveReturn: false}));
  for (const change of [
    row => { row[2] = row[2].replace('东偏南', '西偏南'); },
    row => { row[3] = ['升降机已启用。']; },
    row => { row[4].after = directions[0][4].before; },
    (_, copy) => { copy.pairs[grave] = {[post]: 'direct'}; },
    (_, copy) => { copy.waypoints.edges.push([post, grave]); },
  ]) {
    const copy = structuredClone(book);
    change(copy.waypoints.directions.at(-1), copy);
    assert.throws(() => checkMountainBearings(copy), assert.AssertionError);
  }
});

test('巨人火焰大锅的两条返程须逐级下到锁链，并保留战场解封条件', () => {
  const book = {...mountainBook(), forgeReturns: true};
  const {directions} = book.waypoints;
  const [foot, pot, , gate, {before: chain, after: rim}] = directions[1];
  const giant = 'grace_mountaintops_of_the_giants_flame_peak_fire_giant';
  const drop = '从大锅西侧往西南找两处落脚点，逐级落到锁链上，向西南下行，经雪坡到火焰巨人赐福。落点按地形推算，尚未实走。';
  directions.push(
    [giant, pot, '向东北走过锁链，左转沿西侧锅沿往北走。', gate, {after: rim}],
    [pot, giant, drop, gate, {before: rim}],
    [pot, foot, drop + '向西北经过北侧通向锁链的门，向北偏西跳回一米外的链环中央。', gate, {before: rim, after: chain}]);
  checkMountainBearings(book);
  for (const change of [
    rows => rows.splice(3, 1),
    rows => { rows[3][3] = []; },
    rows => { rows[4][3] = []; },
    rows => { rows[3][2] = drop.replace('逐级落到锁链上', '直接跳下'); },
    rows => { rows[4][2] = rows[4][2].replace('两处', '三处'); },
    rows => { rows[4][4].after = rim; },
    (_, copy) => { copy.pairs[pot] = {[giant]: 'direct'}; },
    (_, copy) => { copy.waypoints.edges.push([pot, foot]); },
  ]) {
    const copy = structuredClone(book);
    change(copy.waypoints.directions, copy);
    assert.throws(() => checkMountainBearings(copy), assert.AssertionError);
  }
});

test('保藏库内区到七楼的捷径必须保留朝向、助跑提示和单向落点', () => {
  const id = 'grace-8969daaf2c0572';
  const check = (link, text, landing) => checkPassageStep(id, 1, link, text, [238.1354, 328.1, 291.799], landing);
  const link = {kind: 'stone_steps', rise: -10.0368, forward: true, reverse: false, meters: 0};
  const cue = '朝北偏西约 17 度看，确认下方约 10 米处有六楼平台。后退约 2 米，助跑到标记处起跳，向前跳约 5.1 米。';
  const landing = [236.6606, 318.0632, 296.7148];
  check(link, cue, landing);
  assert.throws(() => check({...link, reverse: true}, cue, landing));
  assert.throws(() => check(link, cue, [236.6606, 318.0632, 295.7148]));
  for (const word of ['北偏西', '下方约 10 米', '六楼平台', '助跑', '5.1 米']) {
    assert.throws(() => check(link, cue.replace(word, ''), landing));
  }
});

test('五段取物交点各自保留出发侧轨迹，并在指引结束后接上单段实线', () => {
  const old = approvedApproaches({programVersion: '1.0.0-alpha.72'});
  const current = approvedApproaches({programVersion: '1.0.0-alpha.73'});
  assert.equal(old.size, 79);
  assert.equal(current.size, 84);
  for (const [id, record] of old) assert.deepEqual(current.get(id), record, id);
  const row = (from, routeId, part, point, id, end, text) => {
    assert(!old.has(id));
    return [from, current.get(id).from, text, [], {
      before: {routeId, part, point}, after: {routeId: id, part: 0, point: end, join: true},
    }];
  };
  const directions = [
    row('grace_stormhill_shack', 'walk-c662dbe437e6e6', 0, 51, 'walk-565efaa8f10079', 120,
      '从断桥尽头逐级落到崖边小路，向西南上坡，向东上坡再转向南，经过罗亚果实后绕开狼群。'),
    row('grace_liurnia_of_the_lakes_main_ravine_veiled_village', 'walk-9256d487a5d63b', 2, 2, 'walk-b3035fa5744a65', 62,
      '爬第三架梯子，穿过有毒雾陷阱的石室，乘升降机上楼，从上层出口沿木阶往西穿过坑道。'),
    row('grace_altus_plateau_mt_gelmir_ninth_mt_gelmir_campsite', 'walk-05e809cf314125', 1, 8, 'walk-c674b8b77907f6', 43,
      '下爬约 45 米到商人营地，沿第三架梯子下到天然石桥，从桥北端绕过较低的岩阶，到南端接回实线。'),
    row('grace_avenue_balcony', 'walk-76fdb3a40aa94c', 0, 8, 'walk-8cbf40fb74e9ce', 8,
      '从龙翼下方的水井下去，打开井底的铁门，推开木门，沿长梯下去，避开恶兆之子往东北走。'),
    row('grace_impassable_greatbridge', 'walk-6cad73b151920a', 4, 16, 'walk-cda5ad692da5bd', 54,
      '在蝙蝠旁跳上窄台，助跑约 4 米跳上岩坡，穿过墓地，爬长梯，再沿第二架梯子下到院内。'),
  ];
  checkPickupDirections(directions);
  const extended = structuredClone(directions);
  const mine = extended[1];
  mine[2] = '爬第三架梯子，等联机雾墙消失后进入矿道，在矿工右侧的梯子下方接上实线。爬上梯子，穿过有毒雾陷阱的石室，乘升降机上楼，从上层出口沿木阶往西穿过坑道。';
  mine[4].before.anchor = 'ae1fc4703e2f351b7d80949e';
  mine[4].after = {
    routeId: 'walk-27d630353f18dc', part: 2, point: 1, anchor: 'd746bcbcc26a668b76f5e727',
    landmark: '矿工右侧的梯子下方', join: true, prefix: {
      routeId: 'walk-b3035fa5744a65', part: 0, point: 62, anchor: '7ff9d9105f32f6215dee2b80', landmark: '矿道升降机上层出口',
    },
  };
  checkPickupDirections(extended);
  const well = structuredClone(extended);
  const descent = well[3];
  descent[2] = '到龙翼下方的水井，顺第一架梯子下井约 9.4 米，推开井底的铁门。顺第二架梯子下约 10.1 米，推开木门，接上实线。顺第三架长梯下约 10 米，避开恶兆之子往东北走。';
  descent[3] = ['王城尚未化灰。首次进入时，须从井底一侧依次推开两道门。'];
  descent[4].before.anchor = 'e2b2c1a50a793371699ea52c';
  descent[4].after = {
    routeId: 'walk-2fc7cfac4f607b', part: 1, point: 1, anchor: '01e884384525a001476a5393',
    landmark: '地底大道入口木门内侧', join: true, prefix: {
      routeId: 'walk-8cbf40fb74e9ce', part: 0, point: 8, anchor: '901d63147b949b44c44ae905', landmark: '地底大道入口的梯脚',
    },
  };
  checkPickupDirections(well);
  const street = structuredClone(well);
  street[3][2] = '在实线尽头避开罗德尔骑士，往西北跳到矮墙前的平地，再跳上墙边的凸起。转向西，跳过矮墙，落到低约 2.6 米的屋顶。从屋顶往西稍偏北跳约 5 米，落到龙翼下方的水井东南侧。在空地上先向西短跳，再往西北跳到井的西南侧。面朝东北跳上井沿。' + descent[2].slice(descent[2].indexOf('顺第一架梯子'));
  Object.assign(street[3][4].before, {
    point: 14, anchor: 'ecd0307344a2cc31756bece0', landmark: '罗德尔骑士附近的矮墙前', join: true,
  });
  checkPickupDirections(street, true);
  const rim = structuredClone(street);
  rim[3][2] = '避开罗德尔骑士，往西北跳到矮墙前的平地，再往西北偏西跳上墙边的凸起。转向西，跳过矮墙，落到低约 2.6 米的屋顶。往西稍偏北跳约 5 米，落到龙翼下方的水井东南侧。在空地上先向西短跳，再往西北跳到井的西南侧。往井边挪半步，朝东北跳上井沿。' + descent[2].slice(descent[2].indexOf('顺第一架梯子'));
  rim[3][4].before = {
    routeId: 'walk-e3a0e83036018c', part: 1, point: 1, anchor: '63cdf4b54653e094808af1c8',
    landmark: '龙翼下方的井沿', join: true, prefix: {
      routeId: 'walk-76fdb3a40aa94c', part: 0, point: 14, anchor: 'ecd0307344a2cc31756bece0',
      landmark: '罗德尔骑士附近的矮墙前',
    },
  };
  checkPickupDirections(rim, true, true);
  assert.throws(() => checkPickupDirections(street, true, true), assert.AssertionError);
  assert.throws(() => checkPickupDirections(rim, true), assert.AssertionError);
  for (const change of [
    x => { x[4].before.prefix.point--; },
    x => { x[4].before.anchor = x[4].before.prefix.anchor; },
    x => { x[2] = x[2].replace('东北跳上井沿', '东北跳下井沿'); },
    x => { x[2] = x[2].replace('井底的铁门', '已经开的门'); },
  ]) {
    const broken = structuredClone(rim);
    change(broken[3]);
    assert.throws(() => checkPickupDirections(broken, true, true), assert.AssertionError);
  }
  assert.throws(() => checkPickupDirections(well, true), assert.AssertionError);
  assert.throws(() => checkPickupDirections(street), assert.AssertionError);
  for (const change of [
    item => { item[4].before.point++; },
    item => { item[4].before.anchor = descent[4].before.anchor; },
    item => { item[4].before.join = false; },
    item => { item[4].after = directions[3][4].after; },
    item => { item[2] = item[2].replace('往西稍偏北', '往东稍偏南'); },
    item => { item[2] = item[2].replace('井的西南侧', '井的东北侧'); },
    item => { item[2] = item[2].replace('墙边的凸起', '墙柱'); },
  ]) {
    const copy = structuredClone(street);
    change(copy[3]);
    assert.throws(() => checkPickupDirections(copy, true), assert.AssertionError);
  }
  for (const change of [
    item => { item[4].after.prefix.point--; },
    item => { item[4].after.point++; },
    item => { item[4].after.anchor = item[4].after.prefix.anchor; },
    item => { item[3] = []; },
    item => { item[2] = item[2].replace('第二架梯子', '通道'); },
    item => { item[2] = item[2].replace('10.1 米', '10.9 米'); },
  ]) {
    const copy = structuredClone(well);
    change(copy[3]);
    assert.throws(() => checkPickupDirections(copy), assert.AssertionError);
  }
  for (const change of [
    item => { item[4].after.prefix.point--; },
    item => { delete item[4].after.prefix; },
    item => { item[4].after.point++; },
    item => { item[4].before.anchor = item[4].after.anchor; },
    item => { item[2] = directions[1][2]; },
  ]) {
    const copy = structuredClone(extended);
    change(copy[1]);
    assert.throws(() => checkPickupDirections(copy), assert.AssertionError);
  }
  for (const index of directions.keys()) {
    for (const change of [
      item => { item[2] = '按原路返回。'; },
      item => { item[4].before.part++; },
      item => { item[4].before.point++; },
      item => { item[4].after.point++; },
      item => { item[4].after.routeId = item[4].before.routeId; },
      item => { delete item[4].after.join; },
    ]) {
      const copy = structuredClone(directions);
      change(copy[index]);
      assert.throws(() => checkPickupDirections(copy), assert.AssertionError);
    }
  }
});

test('保藏库护符指引只校准机关条件与三楼拾取提示', () => {
  const guide = {
    gate: '先确认已经使用拉杆移动保藏库雕像。',
    name: '珍珠龙徽护符＋３',
    summary: '终点在保藏库栏杆旁的雕像。先确认已经使用拉杆移动保藏库雕像。',
  };
  const pickup = {entity: 'accessory_pearldrake_talisman_3', guide, routeId: 'walk-ed236f9b81d3c3'};
  const encode = row => Buffer.from(JSON.stringify({guides: {other: {guide}, 'walk-2b323a86b6': row}}) + '\n');
  const expected = encode({...pickup, guide: {...guide,
    gate: '须先拉动保藏库六楼的升降机关，让巨人标本的头部转到三楼走廊旁。',
    summary: '从三楼走廊西侧的拐角向南走约 4 米，在巨人标本的胡须上拾取护符。',
  }});
  assert.deepEqual(revisedStorehouseGuide(encode(pickup)), expected);
  assert.throws(() => revisedStorehouseGuide(encode({...pickup, routeId: 'other'})), assert.AssertionError);
  assert.throws(() => revisedStorehouseGuide(expected), assert.AssertionError);
});

test('保藏库升降机关的领取凭证、通行方向和落脚点必须一致', () => {
  const first = 'grace_shadow_keep_storehouse_first_floor', fourth = 'grace_shadow_keep_storehouse_fourth_floor';
  const seventh = 'grace_shadow_keep_storehouse_seventh_floor';
  const chamber = 'grace_shadow_keep_specimen_storehouse_dark_chamber_entrance';
  const corridor = {routeId: 'walk-ed236f9b81d3c3', part: 0, point: 34, join: true};
  const platform = {routeId: 'walk-6c92573f9eaa8f', part: 0, point: 2, join: true};
  const book = {
    switches: [{
      flag: 'flag:21010500', claim: 'src-131a63b54a85895557ed:site-243f48fb2619951508b1',
      before: [[first, fourth]], after: [[fourth, first], [seventh, chamber]],
    }],
    directions: [
      [first, fourth, '从双脚走到头部，跳向十字记号。', ['升降机关尚未拉动。'], {before: corridor, after: platform}],
      [fourth, first, '从四楼朝双脚跳下，沿头部跳到三楼珍珠龙徽护符＋３附近。', ['先拉动六楼的升降机关。'],
        {before: {...platform}, after: {...corridor}}],
      [seventh, chamber, '从七楼下到六楼，拉动拉杆后爬上横梁，经西侧出口到暗室门前。', ['在六楼拉动机关升起标本。'],
        {before: {routeId: 'walk-7d2c15ee1ed06a', part: 0, point: 14},
          after: {routeId: 'walk-cb498371d07cc6', part: 0, point: 13}}],
    ],
  };
  const catalog = {sources: [{
    items: ['accessory_pearldrake_talisman_3'],
    sites: [{claimId: book.switches[0].claim, name: '保藏库三楼 · 巨人标本的胡须旁', access: {origin: first, routeId: corridor.routeId}}],
  }]};
  checkStorehouseSwitch(book, catalog);
  const fixed = structuredClone(book);
  fixed.directions.splice(1, 1);
  fixed.switches[0].after.shift();
  checkStorehouseSwitch(fixed, catalog, true);
  assert.throws(() => checkStorehouseSwitch(fixed, catalog), assert.AssertionError);
  assert.throws(() => checkStorehouseSwitch(book, catalog, true), assert.AssertionError);
  for (const change of [
    copy => copy.switches[0].after.pop(),
    copy => copy.switches[0].before.pop(),
    copy => copy.switches[0].claim = 'other',
    copy => copy.directions.push(book.directions[1]),
    copy => copy.directions[0][4].before.point++,
    copy => copy.directions[1][3].pop(),
  ]) {
    const copy = structuredClone(fixed);
    change(copy);
    assert.throws(() => checkStorehouseSwitch(copy, catalog, true), assert.AssertionError);
  }
  for (const alter of [
    rule => { rule.claim = 'other'; },
    rule => { rule.flag = 'flag:21010501'; },
    rule => { rule.before = rule.after; },
    rule => { rule.after.pop(); },
    (_, rows) => { rows[1][3] = rows[0][3]; },
    (_, rows) => { rows[0][4].after.point++; },
    (_, rows) => { rows[1][4].after.join = false; },
    (_, rows) => { rows[2][4].before.point++; },
    (_, rows) => { rows[2][2] = rows[0][2]; },
    (_, rows, pickup) => { pickup.items = []; },
    (_, rows, pickup) => { pickup.sites[0].claimId = 'other'; },
    (_, rows, pickup) => { pickup.sites[0].name = '「保藏库（七楼）」东侧'; },
    (_, rows, pickup) => { pickup.sites[0].access.routeId = platform.routeId; },
  ]) {
    const [copy, goods] = structuredClone([book, catalog]);
    alter(copy.switches[0], copy.directions, goods.sources[0]);
    assert.throws(() => checkStorehouseSwitch(copy, goods), assert.AssertionError);
  }
});

test('红狮子城广场南门双向分别核对落脚位置、战场和祭典雾墙', () => {
  const room = 'grace_chamber_outside_plaza', plaza = 'grace_redmane_castle_plaza';
  const north = 'grace-0ad26dac9f9b27', south = 'grace-a9b96315f9efb1';
  const gates = ['flag:1051360800', 'redmane:plaza-entry-clear'];
  const notice = '击败混种战士与熔炉骑士，留意祭典期间广场南门的雾墙。';
  const book = {pairs: {[room]: {[plaza]: north}, [plaza]: {[room]: south}},
    restrictions: {returns: {}, gates: {[north]: gates, [south]: gates}},
    notices: {[north]: notice, [south]: notice}, waypoints: {directions: [], edges: []}};
  checkRedmanePassages(book);
  const step = [0.6245, 0.0533, 1.4415], base = [0, 0, 0];
  const enter = '确认没有雾墙后，往北穿过广场南门。', leave = enter.replace('北', '南');
  for (const [id, from, to, detail, wrong] of [[north, base, step, enter, leave], [south, step, base, leave, enter]]) {
    const link = {kind: 'encounter_gate', forward: true, reverse: false, rise: to[1] - from[1], meters: 0};
    checkPassageStep(id, 0, link, detail, from, to);
    assert.throws(() => checkPassageStep(id, 0, link, wrong, from, to));
    assert.throws(() => checkPassageStep(id, 0, link, detail, from, [to[0], to[1], to[2] + .0001]));
    assert.throws(() => checkPassageStep(id, 0, {...link, reverse: true}, detail, from, to));
    for (const gate of gates) {
      const changed = structuredClone(book);
      changed.restrictions.gates[id] = [gate];
      assert.throws(() => checkRedmanePassages(changed));
    }
    const shortcut = structuredClone(book);
    shortcut.waypoints.edges.push(id === north ? [room, plaza] : [plaza, room]);
    assert.throws(() => checkRedmanePassages(shortcut));
  }
});

test('日荫城与东亚坛桥双向核对首领条件，取物路线按战场边界逐段核对', () => {
  const inner = 'grace_altus_plateau_main_shaded_castle_inner_gate';
  const hall = 'grace_altus_plateau_main_castellan_s_hall';
  const lands = 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands';
  const tower = 'grace_mountaintops_of_the_giants_forbidden_lands_divine_tower_of_east_altus_gate';
  const enter = 'grace-634e155893c5ab', leave = 'grace-0669eae8a5f0ca';
  const east = 'grace-3e837c8d16645c', west = 'grace-d6f4bb90d74b57';
  const castle = '击败艾隆梅尔后，确认城主大厅门前的雾墙已消失。';
  const bridge = '联机时若遇雾墙，请检查穿过雾墙的提示。';
  const briar = 'flag:1039540800', twins = 'flag:34140850';
  const gates = {[enter]: [briar], [leave]: [briar], [east]: [twins], [west]: [twins]};
  const thresholds = {};
  for (const [start, count, ids] of [
    [26, 9, ['walk-2281114cbdcdfa', 'walk-4758f4ae80bb2c', 'walk-affe53b04fbe3f']],
    [29, 7, ['walk-406e6f4b5d4f6c', 'walk-502f14438d7c99', 'walk-a4d42a0d0b8d96']],
    [26, 6, ['walk-2421ca8cfb3224']], [25, 7, ['walk-32805d983bcebb']],
    [27, 8, ['walk-41cbca53b10651']], [26, 7, ['walk-d56367eacee076']],
  ]) {
    for (const id of ids) {
      gates[id] = [twins];
      thresholds[id] = Array.from({length: count}, (_, i) => start + i)
        .flatMap(point => [[twins, point, point + 1], [twins, point + 1, point]]);
    }
  }
  const book = {
    pairs: {[inner]: {[hall]: enter}, [hall]: {[inner]: leave}, [lands]: {[tower]: east}, [tower]: {[lands]: west}},
    restrictions: {gates, thresholds, returns: {}},
    notices: {[enter]: castle, [leave]: castle, [east]: bridge, [west]: bridge},
    waypoints: {directions: [], edges: []},
  };
  checkAltusEncounters(book);
  const pickup = 'walk-41cbca53b10651';
  for (const change of [
    b => delete b.restrictions.gates[enter],
    b => b.restrictions.gates[west] = [briar],
    b => b.restrictions.returns[east] = west,
    b => b.waypoints.directions.push([hall, inner]),
    b => b.waypoints.edges.push([tower, lands]),
    b => b.pairs[inner][hall] = leave,
    b => b.notices[leave] = bridge,
    b => b.restrictions.thresholds[east] = [[twins, 0, 1]],
    b => delete b.restrictions.gates[pickup],
    b => b.restrictions.thresholds[pickup].shift(),
    b => b.restrictions.thresholds[pickup].pop(),
    b => b.restrictions.thresholds[pickup][5][0] = briar,
    b => b.restrictions.thresholds[pickup].push([twins, 35, 36], [twins, 36, 35]),
  ]) {
    const changed = structuredClone(book);
    change(changed);
    assert.throws(() => checkAltusEncounters(changed), assert.AssertionError);
  }
});

test('封印坑道与圣树镇都要击败首领，不能从终点倒走下落段', () => {
  const pit = 'grace_capital_outskirts_sealed_tunnel', tower = 'grace_divine_tower_west_altus_gate';
  const town = 'grace_haligtree_town_plaza', stage = 'grace_haligtree_promenade';
  const mine = 'grace-727db5c6726f79', roof = 'grace-8d486782b5cedb';
  const book = {pairs: {[pit]: {[tower]: mine}, [town]: {[stage]: roof}},
    restrictions: {gates: {[mine]: ['flag:34120800'], [roof]: ['flag:15000850']}, returns: {}},
    notices: {[mine]: '先击败石肤黑王。穿过五道幻影墙，落差约 10.2 米。请等雾墙消失。',
      [roof]: '先击败罗蕾塔。落差约 12.9 米，助跑向东南跳约 4.85 米。跳落时机未经实机验证。'},
    waypoints: {directions: [], edges: []}};
  checkArenaDescents(book);
  for (const change of [
    b => delete b.restrictions.gates[mine],
    b => b.restrictions.gates[roof] = b.restrictions.gates[mine],
    b => b.notices[roof] = b.notices[roof].split('。').slice(0, 2).join('。'),
    b => b.waypoints.edges.push([tower, pit]),
    b => b.waypoints.directions.push([stage, town]),
    b => b.pairs[stage] = {[town]: roof},
  ]) {
    const changed = structuredClone(book);
    change(changed);
    assert.throws(() => checkArenaDescents(changed));
  }
});

test('封印坑道只有三处短落差能退回，圣树镇先跳落再上梯、下梯', () => {
  const mine = 'grace-727db5c6726f79', roof = 'grace-8d486782b5cedb';
  for (const [id, i, kind, reverse, end, detail] of [
    [mine, 0, 'paired_lift', false, [-.7721, -36.1598, .1561], '确认平台已到，再乘到下层'],
    [mine, 1, 'native_transfer', true, [-.4854, -.4893, -1.6268], '检查两块地面能否通行'],
    [mine, 3, 'native_transfer', true, [-.4402, -1.9907, -3.6606], '检查两块地面能否通行'],
    [mine, 6, 'native_transfer', true, [-.1757, -.6715, -1.2717], '穿过第五道幻影墙，在北沿找粗树根，朝南短跳'],
    [mine, 8, 'native_transfer', false, [-.869, -10.2272, -.1642], '向西找树根，落差约 10.2 米'],
    [roof, 1, 'stone_steps', false, [2.814, -12.9207, -3.9469], '东南短梯下方的平台距此约 4.85 米，低约 12.9 米。时机未经实机验证。助跑向东南跳'],
    [roof, 2, 'ladder', false, [.6262, 5.983, -.7797], '梯底出现攀爬提示后向上约 5.98 米'],
    [roof, 3, 'ladder', false, [.9963, -8.2776, -.1617], '梯顶出现攀爬提示后向下约 8.28 米'],
  ]) {
    const link = {kind, forward: true, reverse, meters: 0, rise: end[1]};
    const check = (step, cue, point) => checkPassageStep(id, i, step, cue, [0, 0, 0], point);
    check(link, detail, end);
    assert.throws(() => check({...link, reverse: !reverse}, detail, end));
    assert.throws(() => check(link, detail, [...end.slice(0, 2), -end[2]]));
    assert.throws(() => check(link, '继续直走', end));
  }
});

test('封印坑道五道隐藏墙顺序固定，两处取整不足一米的挪步不能合并', () => {
  const steps = [[0, 6, '西'], [0, 37, '西南'], [2, 1, '南'], [4, 0, '南'], [6, 21, '东南']]
    .map(([i, p, dir]) => [i, p, 0, '检查岩壁', '面朝' + dir + '。敲一下墙面。', '隐藏墙']);
  steps.push([7, 0, 0, '树根', '稍向北挪动'], [8, 0, 0, '石台', '向西北挪动约半米']);
  const parts = {7: {points: [[0, 0, 0], [-.0193, .0536, .1624]]}, 8: {points: [[0, 0, 0], [-.2293, .0729, .4347]]}};
  const check = rows => checkTunnelStops({guide: {steps: rows}, parts});
  check(steps);
  assert.throws(() => check(steps.slice(1)));
  assert.throws(() => check([steps[1], steps[0], ...steps.slice(2)]));
  parts[7].points[1] = [0, 0, 0];
  assert.throws(() => check(steps));
});

test('幽影城入城过门再乘梯，出城时动作顺序和位移方向都要反转', () => {
  const outside = [12466.235, 431.0206, 12006.974], inside = [0, 0, 0];
  const landing = [-2.7385, 150.0043, 10.3568];
  for (const entering of [true, false]) {
    const id = entering ? 'grace-b36198d0513e4b' : 'grace-c446e7e681dd93';
    const sign = entering ? 1 : -1;
    for (const [i, kind, rise, detail, a, b] of [
      [entering ? 0 : 1, 'map_edge', -.0206, '两侧地面显示后穿过幽影城正门', outside, inside],
      [entering ? 1 : 0, 'event_lift', 150.0043, '升降机平台不在本层时拉动拉杆', inside, landing],
    ]) {
      const link = {kind, rise: sign * rise, reverse: false, forward: true, meters: 0};
      if (kind === 'map_edge') link.offsetY = -431 * sign;
      const [from, to] = entering ? [a, b] : [b, a];
      checkPassageStep(id, i, link, detail, from, to);
      assert.throws(() => checkPassageStep(id, 1 - i, link, detail, from, to));
      assert.throws(() => checkPassageStep(id, i, link, detail, from, [to[0] + .0001, ...to.slice(1)]));
      assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, detail, from, to));
    }
  }
});

test('塔之镇往返各有三次跳阶，正门两侧等高，跨图时不能沿原动作返回', () => {
  const steps = [
    ['map_edge', [11500.6197, 432.72, 11044.8603]],
    ['native_transfer', [-1.3818, .912, -1.5022]],
    ['native_transfer', [1.5244, -1.029, 1.4169]],
    ['native_transfer', [1.5188, .9314, 1.3934]],
  ];
  for (const sign of [1, -1]) {
    const id = sign > 0 ? 'grace-2ce404efa5602e' : 'grace-74dd7321e06b30';
    for (const [i, [kind, delta]] of steps.entries()) {
      const index = sign > 0 ? i : 3 - i;
      const end = delta.map(n => n * sign);
      const link = {kind, rise: i ? end[1] : -0, reverse: i !== 0, forward: true, meters: 0};
      if (!i) link.offsetY = end[1];
      const door = sign > 0 ? '确认大门已经打开，走出门到长阶上方' : '面朝西北，在大门正中推开双扇门后走进通道';
      const cue = i ? (link.rise > 0 ? '站稳后跳上约 1 米高的台阶' : '下方约 1 米处有平台，跳下') : door;
      const check = (edge, text, target) => checkPassageStep(id, index, edge, text, [0, 0, 0], target);
      check(link, cue, end);
      assert.throws(() => check({...link, reverse: !link.reverse}, cue, end));
      assert.throws(() => check(link, cue, [end[0], end[1], end[2] + .0001]));
      assert.throws(() => check(link, '朝前走', end));
      if (!i) assert.throws(() => check({...link, offsetY: 0}, cue, end));
    }
  }
});

test('恩希斯城两层候梯点相距约八米，升降机行程三十三米', () => {
  for (const [id, sign] of [['grace-3ca49406d9db1a', 1], ['grace-3862f1d7e83d6e', -1]]) {
    const link = {kind: 'event_lift', rise: 33 * sign, forward: true, reverse: false, meters: 0};
    const cue = '升降机离这里约 4 米。平台不在本层时，请先拉动旁边的拉杆。';
    const check = (edge, z) => checkPassageStep(id, 0, edge, cue, [0, 0, 0], [.7007 * sign, 33 * sign, z]);
    check(link, 8.0094 * sign);
    assert.throws(() => check({...link, reverse: true}, 8.0094 * sign));
    assert.throws(() => check(link, -8.0094 * sign));
    assert.throws(() => check({...link, rise: -33 * sign}, 8.0094 * sign));
  }
});

test('恩希斯城往返都经过两道门，塔之镇从长阶一侧能直接推门进镇', () => {
  const cross = 'grace_shadow_realm_main_gate_cross', town = 'grace_belurat_tower_settlement';
  const post = 'grace_castle_ensis_checkpoint', chamber = 'grace_castle_lord_chamber';
  const up = 'grace-3ca49406d9db1a', down = 'grace-3862f1d7e83d6e';
  const inside = 'grace-74dd7321e06b30', outside = 'grace-2ce404efa5602e';
  const book = {pairs: {[cross]: {[town]: inside}, [town]: {[cross]: outside}, [post]: {[chamber]: up}, [chamber]: {[post]: down}},
    restrictions: {gates: {[up]: ['flag:2047448500', 'flag:2047448540'], [down]: ['flag:2047448500', 'flag:2047448540'],
      [outside]: ['flag:20000542']}}, waypoints: {directions: []}};
  checkCastlePassages(book);
  for (const change of [
    b => b.restrictions.gates[up].shift(),
    b => b.restrictions.gates[down].pop(),
    b => delete b.restrictions.gates[outside],
    b => b.restrictions.gates[inside] = ['flag:20000542'],
    b => b.waypoints.directions.push([town, cross]),
    b => b.pairs[post][chamber] = down,
  ]) {
    const changed = structuredClone(book);
    change(changed);
    assert.throws(() => checkCastlePassages(changed));
  }
});

test('幽影城的返程条件独立于墓地、气流和岩台的单向限制', () => {
  const gate = 'grace_shadow_keep_main_gate', road = 'grace_scadu_altus_highroad_cross';
  const up = 'grace-b36198d0513e4b', down = 'grace-c446e7e681dd93';
  const directions = [
    ['grace_castle_front', 'grace_gravesite_plain_main_ellac_river_cave', '无法原路跳回', []],
    ['grace_scadu_altus_main_recluses_river_downstream', 'grace_scadu_altus_main_darklight_catacombs', '沿墓碑到河岸，再乘升降机', []],
    ['grace_gravesite_plain_main_dragon_s_pit_terminus', 'grace_gravesite_plain_foot_of_the_jagged_peak_foot_of_the_jagged_peak',
      '借灵魂气流上吊桥', ['灵马与气流']],
    ['grace_gravesite_plain_cerulean_coast_cerulean_coast_cross', 'grace_gravesite_plain_cerulean_coast_the_fissure',
      '向东南跳到坑底', ['只能逐层向下跳']],
  ].map(row => [...row, {before: {}, after: {}}]);
  const book = {pairs: {[road]: {[gate]: up}, [gate]: {[road]: down}},
    restrictions: {gates: {[down]: ['shadow-keep:main-gate-open']}}, waypoints: {directions, edges: []}};
  checkShadowPassages(book);
  const [river, crypt] = directions[1];
  for (const change of [
    b => delete b.restrictions.gates[down],
    b => b.restrictions.gates[up] = ['shadow-keep:main-gate-open'],
    b => b.waypoints.edges.push([crypt, river]),
    b => b.waypoints.directions.push([crypt, river, '原路返回', []]),
    b => b.waypoints.directions[2][3] = [],
    b => delete b.waypoints.directions[3][4].after,
  ]) {
    const changed = structuredClone(book);
    change(changed);
    assert.throws(() => checkShadowPassages(changed));
  }
});

test('幽影城实线取代门前短路，另加入大洞与艾拉克河洞窟落脚段', () => {
  const older = approvedApproaches({programVersion: '1.0.0-alpha.54'});
  const newer = approvedApproaches({programVersion: '1.0.0-alpha.55'});
  assert(older.delete('walk-ade83b54fd8980'));
  for (const [id, record] of older) assert.deepEqual(newer.get(id), record);
  assert.deepEqual([...newer.keys()].filter(id => !older.has(id)).sort(), ['walk-106fd14292b1a9', 'walk-bcac39c2d5ad4a']);
});

test('龙洞与隐匿之地共用往返轨迹，摩恩城沿用原有取物路线', () => {
  const prior = approvedApproaches({programVersion: '1.0.0-alpha.53'});
  const current = approvedApproaches({programVersion: '1.0.0-alpha.54'});
  for (const [key, record] of prior) assert.deepEqual(current.get(key), record);
  const additions = [...current].filter(([key]) => !prior.has(key)).map(([, step]) => step.from);
  assert.deepEqual(additions.sort(), ['grace_gravesite_plain_main_dragon_s_pit', 'grace_shadow_keep_scaduview_hinterland']);
  assert(!current.has('walk-86df2253acc689'));
});

test('民宅小祭坛前往舞台时两次跳跃的高度方向不能颠倒', () => {
  const route = 'grace-22ec85ca95a142';
  const from = [-43.712, 78.0519, 198.3121];
  const to = [-41.5438, 79.25, 197.2185];
  const step = {kind: 'native_transfer', forward: true, reverse: false, rise: 1.1981, meters: 0};
  const detail = '朝东南助跑后向前跳约 2.4 米，落到高约 1.2 米的屋顶上。';
  checkPassageStep(route, 2, step, detail, from, to);
  assert.throws(() => checkPassageStep(route, 2, {...step, reverse: true}, detail, from, to));
  assert.throws(() => checkPassageStep(route, 2, step, detail.replace('高约', '低约'), from, to));
  assert.throws(() => checkPassageStep(route, 2, step, detail, to, from));
});

const id = 'walk-ruins';
const walk = {
  id, schema: 1, origin: 'gate', version: 'one',
  parts: [{points: [[1, 2, 3], [2, 2, 4]]}, {points: [[3, 4, 1]]}],
  returnParts: [{points: [[3, 4, 1], [1, 2, 3]]}],
  guide: {steps: [['开门', 2]], length: 3, labels: ['石门'], levels: [1], relief: 0},
  retrace: {steps: [['向南', 2]], labels: ['赐福'], length: 2},
  receipt: {start: 'gate', end: 'chest', bridgeStop: {grace: 'tower'}, crossMap: false,
    gaps: [{detail: '用钥匙解除封印', reason: 'seal', mechanism: {kind: 'seal', flag: 'open', stoneswordKeys: 1}}]},
};
const source = structuredClone(walk);
source.receipt.auditNotes = 'local';
source.guide.evidence = ['local'];
source.parts[0].mesh = 'private';

test('Align only the approved pickup starts at Audience Pathway', () => {
  const edition = {programVersion: '1.0.0-alpha.80'};
  for (const id of ['walk-93996d9478d55f', 'walk-c16baf6cc96732']) {
    const before = structuredClone({...walk, id, origin: 'grace_volcano_manor_main_audience_pathway'});
    before.parts[0].points[0] = [97.72, -432.90863, -11.753];
    const after = structuredClone(before);
    after.parts[0].points[0] = [97.94, -432.90968, -11.753];
    checkTrace(after, before, edition);
    assert.throws(() => checkTrace(before, before, edition));
    assert.throws(() => checkTrace(after, before, {programVersion: '1.0.0-alpha.79'}));
    after.parts[0].points[1][0] += .001;
    assert.throws(() => checkTrace(after, before, edition));
  }
});

test('Keep both directions, the fog seal and its exact cost', () => {
  checkTrace(walk, source);
  for (const change of [
    row => row.parts.reverse(),
    row => row.returnParts[0].points.pop(),
    row => row.guide.steps[0][0] = '跳下',
    row => delete row.guide.levels,
    row => delete row.retrace,
    row => row.receipt.gaps[0].mechanism.stoneswordKeys++,
    row => row.receipt.gaps[0].mechanism.flag = 'unrelated',
    row => row.receipt.bridgeStop.grace = 'wrong',
    row => row.parts[0].mesh = 'private',
  ]) {
    const changed = structuredClone(walk);
    change(changed);
    assert.throws(() => checkTrace(changed, source), /walk-ruins/);
  }
});

test('Keep measured landings in order and stop on the first point of the next ground segment', () => {
  const prior = {toolVersion: '1.0.0-alpha.44'}, current = {toolVersion: '1.0.0-alpha.45'};
  const raw = structuredClone(source), projected = structuredClone(walk);
  const points = [[2, 3, 3], [3, 4, 1], [4, 3, 2]];
  const gap = {reason: 'stone_steps', detail: '沿断梁向东跳到下层平台。'};
  for (const row of [raw, projected]) row.parts[1].points = structuredClone(points.slice(1));
  raw.receipt.gaps = [{...gap, stones: {departure: [2, 2, 4], legs: points.map(point => ({point}))}}];
  projected.receipt.gaps = [{...gap, footholds: structuredClone(points.slice(0, 2))}];
  const old = structuredClone(projected);
  delete old.receipt.gaps[0].footholds;
  checkTrace(old, raw, prior);
  checkTrace(projected, raw, current);
  assert.throws(() => checkTrace(projected, raw, prior), /walk-ruins/);
  assert.throws(() => checkTrace(old, raw, current), /walk-ruins/);
  for (const change of [
    a => a.reverse(),
    a => a[0][1] += .01,
    a => a[0].push(0),
    a => a.unshift([2, 2, 4]),
    a => a.push(points.at(-1)),
    a => a.pop(),
  ]) {
    const bad = structuredClone(projected);
    change(bad.receipt.gaps[0].footholds);
    assert.throws(() => checkTrace(bad, raw, current), /walk-ruins/);
  }
  const diverging = structuredClone(raw);
  diverging.receipt.gaps[0].stones.legs[2].point[1]++;
  assert.throws(() => checkTrace(projected, diverging, current), /walk-ruins/);
  raw.receipt.gaps[0].frameOffset = [20, 212, 525];
  checkTrace(old, raw, current);
  assert.throws(() => checkTrace(projected, raw, current), /walk-ruins/);
});

test('Opposite lifts and gate crossings keep their own signed movement and instruction', () => {
  for (const [id, kind, step, cue] of [
    ['grace-27a10f60c08d94', 'encounter_gate', [-.2208, 0, -2.0538], '蕾菈娜的战场边界。'],
    ['grace-bb3979615bc02d', 'encounter_gate', [.2208, 0, 2.0538], '蕾菈娜的战场边界。'],
    ['grace-6efcba60745019', 'encounter_gate', [-.1266, 0, .5009], '蕾菈娜的战场入口。'],
    ['grace-8b398cb64d2c89', 'encounter_gate', [.1266, 0, -.5009], '蕾菈娜的战场入口。'],
    ['grace-716a7444e997be', 'paired_lift', [6.6077, 18.1169, -.0491], '乘兵舍升降机上行约 18 米，平台停稳后再离开。'],
    ['grace-b2be8083b8c871', 'paired_lift', [-6.6077, -18.1169, .0491], '乘兵舍升降机下行约 18 米，平台停稳后再离开。'],
    ['grace-c007c06c10f185', 'encounter_gate', [1.8598, -.0455, -1.5402], '诺克斯剑士与诺克斯修士的战场入口，穿过雾门。'],
    ['grace-d14e64d0ad3f6f', 'encounter_gate', [-1.8598, .0455, 1.5402], '诺克斯剑士与诺克斯修士的战场入口，穿过雾门。'],
  ]) {
    const link = {kind, rise: step[1], forward: true, reverse: false, meters: 0};
    const check = (edge, point, text) => checkPassageStep(id, 0, edge, text, [0, 0, 0], point);
    check(link, step, cue);
    assert.throws(() => check({...link, reverse: true}, step, cue));
    assert.throws(() => check(link, [-step[0], step[1], -step[2]], cue));
    assert.throws(() => check(link, step, cue.replace(/上行|下行|诺克斯修士|蕾菈娜/, '前进')));
  }
});

test('The two run-ups in the Forbidden Lands have direction-specific approaches', () => {
  for (const [id, step, point, cue] of [
    ['grace-bc3ba36c7db44c', 0, [5.0091, -.2666, 4.0978], '下马，从东南转向东北，助跑起跳，跃过约 4.4 米。'],
    ['grace-bc3ba36c7db44c', 1, [2.9998, -.6881, 2.0637], '面向东北低约 0.7 米的岩面，助跑起跳，跃过约 3.6 米。'],
    ['grace-4b1638bcd29607', 0, [-2.8138, .7113, -2.0517], '下马，面向西南高约 0.7 米的岩台，助跑后跳过约 3.5 米。'],
    ['grace-4b1638bcd29607', 1, [-4.1218, -.1444, -1.7698], '南偏西走约 0.75 米，向西偏南助跑起跳，跃过约 4 米。'],
  ]) {
    const link = {kind: 'stone_steps', rise: point[1], forward: true, reverse: false, meters: 0};
    const check = (text, index = step) => checkPassageStep(id, index, link, text, [0, 0, 0], point);
    check(cue);
    assert.throws(() => check(cue, 1 - step));
    assert.throws(() => check(cue.replace('助跑', '原地')));
    assert.throws(() => check('召唤灵马。' + cue));
  }
});

test('Moorth keeps the injury warning at the second drop and the ladder at the exit', () => {
  const id = 'grace-cef8baec19c68b';
  const link = {kind: 'stone_steps', rise: -14.4607, forward: true, reverse: false, meters: 0};
  const point = [3.764, -14.4607, 2.6555];
  const detail = '补满生命，转向东北，向前 4.6 米，低约 14.5 米，可能受伤。';
  const check = (text, i = 1) => checkPassageStep(id, i, link, text, [0, 0, 0], point);
  check(detail);
  assert.throws(() => check(detail.replace('14.5', '14.4')));
  assert.throws(() => check(detail.replace('受伤', '落地')));
  assert.throws(() => check(detail, 2));
  const ladder = {...link, kind: 'ladder', rise: 34.4561};
  const climb = edge => checkPassageStep(id, 6, edge, '出现攀爬提示后，沿梯子向上约 34.46 米。',
    [0, 0, 0], [.3654, 34.4561, -.9775]);
  climb(ladder);
  assert.throws(() => climb({...ladder, reverse: true}));
});

test('Check the Ainsel lift and each one-way drop in travel order', () => {
  const sluice = 'grace-c223b8cb042c05', returnTrip = 'grace-e45411b6c3b527';
  for (const [route, index, kind, point, text] of [
    [sluice, 0, 'paired_lift', [.0594, -30.0549, -.0199], '乘升降机下行约 30 米，等平台停稳。'],
    [sluice, 1, 'stone_steps', [-2.1655, -8.754, -4.1702], '朝南偏西看 4.7 米外、低约 8.8 米的岩石，助跑起跳。'],
    [returnTrip, 0, 'native_transfer', [4.3088, -4.3477, -3.9447], '看清约 5.8 米外、低约 4.3 米的河床，向东南退后约 2 米，助跑起跳。'],
    [returnTrip, 1, 'paired_lift', [-.0594, 30.0549, .0199], '乘升降机上行约 30 米，平台停稳后再离开。'],
    ['grace-7d267deee6ca91', 0, 'native_transfer', [-.3141, -9.1929, 6.5881], '向北稍偏西看 6.6 米外的下层岩台，助跑起跳。'],
  ]) {
    const link = {kind, rise: point[1], forward: true, reverse: false, meters: 0};
    const check = (edge, cue = text, at = index) => checkPassageStep(route, at, edge, cue, [0, 0, 0], point);
    check(link);
    assert.throws(() => check({...link, reverse: true}));
    assert.throws(() => check({...link, rise: -link.rise}));
    assert.throws(() => check(link, text + '骑马返回。'));
    if ([sluice, returnTrip].includes(route)) assert.throws(() => check(link, text, 1 - index));
  }
});

test('大道下的洞窟出洞时须核对起跳点、门槛和落地后的转向', () => {
  const id = 'grace-3f9a8a7ab1dac4';
  const jumps = [
    ['stone_steps', [1.1375, 1.2104, -.675], '向东南原地起跳，等身体升起后向前移约 1.3 米到上层石面。'],
    ['map_edge', [11140.375, .8386, 10111.875], '向东略偏南跳约 2.2 米到门槛外的石坡，向东再走约 2.2 米。'],
    ['stone_steps', [3.4, .2552, -.8], '从石台边缘向东略偏南跳约 3.5 米，落到对岸。'],
  ];
  const gaps = jumps.map(([, , detail]) => ({detail}));
  const steps = Array.from({length: 31}, () => []);
  const guide = {length: 754, steps};
  for (const [i, [kind, point, detail]] of jumps.entries()) {
    const link = {kind, rise: point[1], forward: true, reverse: false, meters: 0};
    const check = (edge, landing) => checkPassageStep(id, i, edge, detail, [0, 0, 0], landing);
    check(link, point);
    assert.throws(() => check({...link, reverse: true}, point));
    assert.throws(() => check(link, [point[0] + .1, ...point.slice(1)]));
    steps[2 + i * 2][4] = detail;
  }
  steps[2][5] = '站稳后向东走半米，到门槛前停下。';
  steps[2][6] = '洞顶很低。碰头或滑落时请回到实线尽头重新对准石阶。';
  steps[3] = [1, 0, 1, '走到洞口门槛', '从洞内石阶上方向东走约半米，在门槛前停下。', '对准门槛外的石坡。'];
  steps[4][6] = '如果联机雾墙没有通行提示，请先结束多人联机。';
  steps[6][5] = '落稳后沿实线向南走约 2 米，再转向东南。';
  const check = (guide, span = [43750, 8386, -1250]) => checkHighroadExit({id, guide, receipt: {gaps}}, {spans: [null, span]});
  check(guide);
  assert.throws(() => check(guide, [41250, 8171, 0]));
  for (const [i, field] of [[2, 6], [3, 3], [4, 4], [4, 6], [6, 5]]) {
    const copy = structuredClone(guide);
    copy.steps[i][field] = '继续向前走。';
    assert.throws(() => check(copy), assert.AssertionError);
  }
});

test('安瑟尔河返程要从岩沿下跳，并且只能从下层向上乘梯', () => {
  const steps = Array.from({length: 16}, () => []);
  steps[1] = [0, 2, 0, '跳下岩沿', '向东南跳下岩沿。', '这里只能向下跳，沿河床向东前往水门升降机。'];
  steps[12] = [1, 68, 2, '乘升降机上行约 30 米', '平台不在下层时请用井口西侧的拉杆召梯，等平台停稳后踏上中央踏板。',
    '到达上层后沿下一段亮线离开平台。', '从上层召梯请用井口东侧的拉杆。'];
  const receipt = {gaps: [{detail: steps[1][4]}]};
  const check = steps => checkAinselReturn({id: 'grace-e45411b6c3b527', guide: {length: 292, steps}, receipt});
  check(steps);
  for (const [i, field, text] of [[1, 5, '可以原路返回。'], [12, 3, '乘升降机下行约 30 米'], [12, 4, steps[12][6]], [12, 6, steps[12][4]]]) {
    const copy = structuredClone(steps);
    copy[i][field] = text;
    assert.throws(() => check(copy), assert.AssertionError);
  }
});

test('A recorded stop keeps both anchors, the next action and every nonzero span', () => {
  const archived = {
    id, origin: 'gate', parts: [{points: [[1, 0, 0], [1, 0, 0]]}, {points: [[2, 0, 0], [5, 0, 0]]}],
    guide: {length: 4, relief: 0, labels: ['平台', '门', '路', '终点'], steps: [
      [0, 0, 0, '前进', '走约一米', '转向', '返回'], [0, 1, 0, '开门', '按下开关', '衔接'],
      [1, 0, 0, '前进'], [1, 1, 0, '到达'],
    ]},
    receipt: {gaps: [{reason: 'gate', detail: '开门'}]},
  };
  const record = {origin: 'gate', meters: 3, stops: 1};
  const current = structuredClone(archived);
  current.guide.length = 3;
  current.guide.steps[0] = [0, 0, 0, '在门前站稳', '原地转身', '看向开关', '返回'];
  assert.equal(checkTrace(current, archived, {}, record), undefined);
  assert.throws(() => checkTrace(current, archived));
  assert.throws(() => checkTrace(current, archived, {}, {...record, stops: 2}));
  for (const change of [
    row => row.guide.length++,
    row => row.guide.steps[0][1]++,
    row => row.guide.steps[0][3] = '继续前进',
    row => row.guide.steps[0][4] = ' ',
    row => row.guide.steps[1][4] = '跳过开关',
    row => row.guide.steps[2][3] = '跳下',
    row => row.parts[0].points[1][0] += .01,
    row => row.receipt.gaps[0].reason = 'walk',
  ]) {
    const changed = structuredClone(current);
    change(changed);
    assert.throws(() => checkTrace(changed, archived, {}, record));
  }
});

test('Check both Wyndham Catacombs actors without granting the nearby ruins', () => {
  const original = structuredClone(walk);
  original.id = 'walk-60c5cd005a7a20';
  const events = '2bb4ce1602386096611920c2b407cac09e08d39b75ab5681e2cf5666ea2f9fa6';
  original.receipt.gaps = [{}, {},
    {mechanism: {kind: 'wyndhamStatue', entity: 30071570, stage: 'statue', events, stoneswordKeys: 1}},
    {mechanism: {kind: 'wyndhamSeal', entity: 30071573, stage: 'seal', events}}];
  const historical = structuredClone(original);
  historical.receipt.gaps[2].mechanism = {kind: 'wyndhamStatue', stoneswordKeys: 1};
  historical.receipt.gaps[3].mechanism = {kind: 'wyndhamSeal'};
  checkTrace(historical, original, {toolVersion: '1.0.0-alpha.22'});
  const current = structuredClone(historical);
  for (const gap of current.receipt.gaps.slice(2)) gap.mechanism.flag = 30070570;
  const verify = (candidate, reference = original) => checkTrace(candidate, reference, {toolVersion: '1.0.0-alpha.23'});
  verify(current);
  assert.throws(() => verify(historical));
  for (const change of [
    gaps => gaps[2].mechanism.flag = 1038520570,
    gaps => delete gaps[3].mechanism.flag,
    gaps => gaps[3].mechanism.stoneswordKeys = 1,
  ]) {
    const copy = structuredClone(current);
    change(copy.receipt.gaps);
    assert.throws(() => verify(copy));
  }
  original.receipt.gaps[3].mechanism.events = 'wrong';
  assert.throws(() => verify(current));
});

function fixture(hash, changes = {}) {
  const proof = {routeId: id, digest: hash, canDepart: false, links: [], ...changes};
  return {
    manifest: {resources: {'connections/ab': {}}},
    edition: {resource: async () => new TextEncoder().encode(JSON.stringify({[id]: proof}))},
    entries: new Map([[id, {sha256: hash, prefix: 'ab'}]]),
  };
}

test('the tower recall lever follows the departure floor and preserves earlier upward trips', () => {
  const lower = [450.3851, -81.5, -198.4473], upper = [435.8819, 30.5, -198.0409];
  const original = structuredClone(source);
  original.receipt.crossMap = true;
  original.receipt.partMaps = ['m60_47_51_00', 'm34_14_00_00'];
  original.receipt.gaps[0].mechanism = {kind: 'towerLift',
    levers: [{entity: 34141511, point: upper}, {entity: 34141512, point: lower}]};
  const current = structuredClone(walk);
  current.receipt.crossMap = true;
  current.receipt.gaps[0].mechanism = {kind: 'towerLift', recall: lower};
  current.parts[0].frame = {layer: 'M00', point: [-7168, 16640]};
  current.parts[1].frame = {layer: 'M00', point: [60, 30]};
  const evidence = new Map([['m34_14_00_00', [{panel: 'M00', pixel: [67, 24], position: [7, 3, 6]}]]]);
  const verify = (value, toolVersion = '1.0.0-alpha.42') => checkTrace(value, original, {frames: evidence, toolVersion});
  verify(current, '1.0.0-alpha.41');
  assert.throws(() => verify(current), /walk-ruins/);
  const lift = original.receipt.gaps[0].mechanism;
  lift.ascend = true;
  verify(current);
  for (const change of [
    row => row.parts[1].frame.point[0]++,
    row => row.parts[0].frame.layer = 'M01',
    row => row.receipt.gaps[0].mechanism.recall = upper,
    row => row.receipt.gaps[0].mechanism.ascend = true,
  ]) {
    const altered = structuredClone(current);
    change(altered);
    assert.throws(() => verify(altered), /walk-ruins/);
  }
  lift.ascend = false;
  lift.levers.reverse();
  const down = structuredClone(current);
  const control = down.receipt.gaps[0].mechanism;
  control.recall = upper;
  control.ascend = false;
  assert.throws(() => verify(down), /walk-ruins/);
  original.receipt.partMaps.reverse();
  [down.parts[0].frame, down.parts[1].frame] = [down.parts[1].frame, down.parts[0].frame];
  delete control.ascend;
  assert.throws(() => verify(down), /walk-ruins/);
  control.ascend = false;
  verify(down);
  assert.throws(() => verify(down, '1.0.0-alpha.41'), /walk-ruins/);
  for (const bad of [0, 1, null, 'false']) {
    lift.ascend = bad;
    assert.throws(() => verify(down), /walk-ruins/);
  }
  lift.ascend = false;
  control.recall = lower;
  assert.throws(() => verify(down), /walk-ruins/);
  control.recall = upper;
  lift.levers[0].entity = 34141511;
  assert.throws(() => verify(down), /walk-ruins/);
});

test('the east bridge uses the tower transform in both directions and the correct call side', () => {
  const foot = [12108.3531, 1004.3801, 13113.7337], hall = [438.2816, 30.86, -196.7999];
  const east = [133.4408, 17.9013, -200.048], west = [111.4408, -21.9106, -200.048];
  const inbound = 'grace-1a0ed1abcaaef2', outbound = 'grace-e2c4e7dd1cc733';
  for (const [key, i, start, end, rise, offsetY, cue] of [
    [inbound, 0, foot, hall, 111.9799, -1085.5, '下层东侧拉杆召回。停稳后踩踏板。'],
    [inbound, 1, east, west, -39.8119, 0, '上层井口北侧拉杆召回。向西短跳，再拉动拉杆。'],
    [outbound, 0, west, east, 39.8119, 0, '下层井口南侧拉杆召回。出现操作提示后拉动拉杆。'],
    [outbound, 1, hall, foot, -111.9799, 1085.5, '上层西侧拉杆召回。停稳后踩踏板。'],
  ]) {
    const link = {kind: 'event_lift', forward: true, reverse: false, meters: 0, rise, offsetY};
    const check = (value, detail = cue) => checkPassageStep(key, i, value, detail, start, end);
    check(link);
    assert.throws(() => check({...link, offsetY: offsetY + 1}));
    assert.throws(() => check({...link, rise: -rise}));
    assert.throws(() => check(link, cue.replace(/东侧|西侧|北侧|南侧/, '旁边')));
  }
});

test('Connections may only replace the digest with that of the current trace', async () => {
  const old = fixture('old');
  assert.equal(await checkConnections(fixture('new'), old, new Set()), 1);
  await assert.rejects(checkConnections(fixture('new', {digest: 'old'}), old, new Set()), /walk-ruins/);
  await assert.rejects(checkConnections(fixture('new', {canDepart: true}), old, new Set()), /walk-ruins/);
  const missing = fixture('new');
  missing.entries.set('walk-other', {sha256: 'other', prefix: 'ab'});
  await assert.rejects(checkConnections(missing, old, new Set()), /walk-other/);
});

test('An underground descent preserves the directed span and the on-foot cue', () => {
  const link = {kind: 'stone_steps', forward: true, reverse: false, rise: -13.293, meters: 0};
  const cue = '跳到石梁，沿梁脊走，再跳到外沿。';
  const landing = [15.7302, -13.293, -3.3685];
  const check = (edge, text, point) => checkPassageStep('grace-dc3f4aaacd0705', 1, edge, text, [0, 0, 0], point);
  check(link, cue, landing);
  assert.throws(() => check({...link, reverse: true}, cue, landing));
  assert.throws(() => check(link, cue + '召唤灵马。', landing));
  assert.throws(() => check(link, cue, [15.7303, ...landing.slice(1)]));
  assert.throws(() => check(link, '直接走过去。', landing));
});

test('The two lake jumps must land on opposite sides of the same bank', () => {
  const down = {kind: 'native_transfer', forward: true, reverse: true, rise: -1.0067, meters: 0};
  const up = {...down, rise: 1.0067};
  const shore = [0, 0, 0], lake = [2.2956, -1.0067, .0102];
  const east = '向东助跑，跳入湖里。', west = '向西助跑，跳上石岸。';
  checkBank(1, down, east, shore, lake);
  checkBank(-1, up, west, lake, shore);
  assert.throws(() => checkBank(1, down, west, shore, lake));
  assert.throws(() => checkBank(-1, {...up, reverse: false}, west, lake, shore));
  assert.throws(() => checkBank(1, down, east, shore, [2.2957, ...lake.slice(1)]));
});

test('Cave ledges permit only the measured descent', () => {
  const edge = {kind: 'stone_steps', forward: true, reverse: false, rise: -1.9549, meters: 0};
  const cue = '向北偏东，沿半米高的石沿迈下。';
  const check = link => checkPassageStep('m31_15_00_00', 0, link, cue, [0, 0, 0], [1.2492, -1.9549, 3.7363]);
  check(edge);
  assert.throws(() => check({...edge, reverse: true}));
});

test('Standing still cannot add a northbound step or a metre before a cave transfer', () => {
  const ledge = {points: [[1, 2, 3], [1, 2, 3]]};
  const route = {parts: [null, ledge, ledge], guide: {length: 469, steps: [
    [1, 0, 2, '在小平台上站稳', '站稳后朝南看向平地。'],
    [1, 1, 2, '落地', '朝南跳到平地。', '衔接'],
    [2, 0, 3, '在门洞前站稳', '原地转向南侧的大厅。'],
    [2, 1, 3, '进门', '沿南侧入口进入大厅。', '衔接'],
  ]}};
  checkCoastalStops(route);
  for (const change of [
    row => row.guide.length += 2,
    row => row.parts[1].points[1][0]++,
    row => row.guide.steps[0][4] += '向北走约 1 米。',
    row => row.guide.steps[2][4] = '向南前进。',
    row => row.guide.steps[1].pop(),
    row => row.guide.steps[3][4] = '返回平台。',
  ]) {
    const changed = structuredClone(route);
    change(changed);
    assert.throws(() => checkCoastalStops(changed));
  }
});

test('The Coastal Cave exit climbs two ledges in sequence after the battle', () => {
  const link = {kind: 'stone_steps', forward: true, reverse: false, rise: 2.1982, meters: 0};
  const cue = '朝右前方跳。站稳后转向左前方，再跳上第二级。';
  const end = [-.9252, 2.1982, -4.4435];
  const check = (edge, text = cue, target = end) =>
    checkPassageStep('grace-21f89d5e72007a', 4, edge, text, [0, 0, 0], target);
  check(link);
  assert.throws(() => check({...link, reverse: true}));
  assert.throws(() => check({...link, rise: -link.rise}));
  assert.throws(() => check(link, cue, [-.9252, 2.1982, -4.4434]));
  assert.throws(() => check(link, '直接跳上第二级。'));
  assert.throws(() => check(link, cue + '骑马。'));
});

test('海岸洞窟的两条返程都要先跳到中间石阶，再向西南跳上坡顶', () => {
  for (const id of ['grace-3463d8183ecc55', 'grace-dc87b370c1f5d4']) {
    const link = {kind: 'stone_steps', forward: true, reverse: false, rise: 2.0366, meters: 0};
    const text = '南偏东走 1.3 米。朝南偏西原地起跳，向前移 1.5 米到中间石阶。站稳后向西南跳约 1 米到坡顶。';
    const check = (edge, cue = text) =>
      checkPassageStep(id, 0, edge, cue, [52.126, -5.6947, -28.7391], [51.2157, -3.6581, -31.9476]);
    check(link);
    assert.throws(() => check({...link, reverse: true}));
    assert.throws(() => check({...link, rise: -link.rise}));
    assert.throws(() => check(link, text.replace('中间石阶', '坡顶')));
    assert.throws(() => check(link, text.replace('南偏西原地起跳', '南偏西助跑起跳')));
  }
});

test('New notices must match the surveyed route and warning', async () => {
  for (const [programVersion, toolVersion, mismatch] of [
    ['1.0.0-alpha.33', '1.0.0-alpha.32', '1.0.0-alpha.31'],
    ['1.0.0-alpha.34', '1.0.0-alpha.33', '1.0.0-alpha.32'],
    ['1.0.0-alpha.35', '1.0.0-alpha.34', '1.0.0-alpha.33'],
    ['1.0.0-alpha.36', '1.0.0-alpha.35', '1.0.0-alpha.34'],
    ['1.0.0-alpha.37', '1.0.0-alpha.36', '1.0.0-alpha.35'],
    ['1.0.0-alpha.38', '1.0.0-alpha.37', '1.0.0-alpha.36'],
    ['1.0.0-alpha.39', '1.0.0-alpha.38', '1.0.0-alpha.37'],
    ['1.0.0-alpha.40', '1.0.0-alpha.39', '1.0.0-alpha.38'],
    ['1.0.0-alpha.41', '1.0.0-alpha.40', '1.0.0-alpha.39'],
    ['1.0.0-alpha.42', '1.0.0-alpha.41', '1.0.0-alpha.40'],
    ['1.0.0-alpha.43', '1.0.0-alpha.42', '1.0.0-alpha.41'],
    ['1.0.0-alpha.44', '1.0.0-alpha.43', '1.0.0-alpha.42'],
    ['1.0.0-alpha.45', '1.0.0-alpha.44', '1.0.0-alpha.43'],
    ['1.0.0-alpha.46', '1.0.0-alpha.45', '1.0.0-alpha.44'],
    ['1.0.0-alpha.78', '1.0.0-alpha.77', '1.0.0-alpha.76'],
    ['1.0.0-alpha.79', '1.0.0-alpha.78', '1.0.0-alpha.77'],
    ['1.0.0-alpha.80', '1.0.0-alpha.79', '1.0.0-alpha.78'],
    ['1.0.0-alpha.81', '1.0.0-alpha.80', '1.0.0-alpha.79'],
    ['1.0.0-alpha.82', '1.0.0-alpha.80', '1.0.0-alpha.79'],
    ['1.0.0-alpha.83', '1.0.0-alpha.81', '1.0.0-alpha.80'],
    ['1.0.0-alpha.84', '1.0.0-alpha.82', '1.0.0-alpha.81'],
    ['1.0.0-alpha.85', '1.0.0-alpha.83', '1.0.0-alpha.82'],
    ['1.0.0-alpha.86', '1.0.0-alpha.84', '1.0.0-alpha.83'],
    ['1.0.0-alpha.87', '1.0.0-alpha.85', '1.0.0-alpha.84'],
    ['1.0.0-alpha.77', '1.0.0-alpha.76', '1.0.0-alpha.75'],
    ['1.0.0-alpha.76', '1.0.0-alpha.75', '1.0.0-alpha.74'],
    ['1.0.0-alpha.75', '1.0.0-alpha.74', '1.0.0-alpha.73'],
    ['1.0.0-alpha.74', '1.0.0-alpha.73', '1.0.0-alpha.72'],
    ['1.0.0-alpha.73', '1.0.0-alpha.72', '1.0.0-alpha.71'],
    ['1.0.0-alpha.72', '1.0.0-alpha.71', '1.0.0-alpha.70'],
    ['1.0.0-alpha.71', '1.0.0-alpha.70', '1.0.0-alpha.69'],
    ['1.0.0-alpha.70', '1.0.0-alpha.69', '1.0.0-alpha.68'],
    ['1.0.0-alpha.69', '1.0.0-alpha.68', '1.0.0-alpha.67'],
    ['1.0.0-alpha.68', '1.0.0-alpha.67', '1.0.0-alpha.68'],
    ['1.0.0-alpha.58', '1.0.0-alpha.57', '1.0.0-alpha.56'],
    ['1.0.0-alpha.57', '1.0.0-alpha.56', '1.0.0-alpha.55'],
    ['1.0.0-alpha.56', '1.0.0-alpha.55', '1.0.0-alpha.54'],
    ['1.0.0-alpha.55', '1.0.0-alpha.54', '1.0.0-alpha.53'],
    ['1.0.0-alpha.54', '1.0.0-alpha.53', '1.0.0-alpha.52'],
    ['1.0.0-alpha.53', '1.0.0-alpha.52', '1.0.0-alpha.51'],
    ['1.0.0-alpha.52', '1.0.0-alpha.51', '1.0.0-alpha.50'],
    ['1.0.0-alpha.51', '1.0.0-alpha.50', '1.0.0-alpha.49'],
    ['1.0.0-alpha.50', '1.0.0-alpha.49', '1.0.0-alpha.48'],
    ['1.0.0-alpha.49', '1.0.0-alpha.48', '1.0.0-alpha.47'],
    ['1.0.0-alpha.48', '1.0.0-alpha.47', '1.0.0-alpha.46'],
    ['1.0.0-alpha.47', '1.0.0-alpha.46', '1.0.0-alpha.45'],
  ]) {
    assert.equal(approvedPassages({programVersion, toolVersion}).size, 23);
    assert.throws(() => approvedPassages({programVersion, toolVersion: mismatch}));
  }
  const original = {castle: '门已打开'};
  const current = {...original, tomb: '联机时可能出现雾墙'};
  const passages = new Set(['tomb']);
  const hash = await digest(Buffer.from(JSON.stringify({tomb: current.tomb})));
  const check = data => checkNotices(data, original, passages, [1, hash]);
  assert.deepEqual(await check(current), current);
  await assert.rejects(check(original));
  await assert.rejects(check({...original, road: current.tomb}));
  await assert.rejects(check({...current, tomb: '始终可以通过'}));
  assert.deepEqual(await check({...current, castle: '变更'}), current);
});

const release = {programVersion: '1.0.0-alpha.26', toolVersion: '1.0.0-alpha.25'};

test('Only the surveyed direction may extend the original grace book', () => {
  assert.equal(approvedPassages({programVersion: '1.0.0-alpha.25'}).size, 0);
  assert.throws(() => approvedPassages({...release, toolVersion: '1.0.0-alpha.24'}));
  const passages = approvedPassages(release);
  assert.deepEqual([...passages.keys()], ['grace-f2ac69fc634085']);
  const [[key, {from, to}]] = passages;
  const old = {routes: {road: [from, 'gate', 10, 2]}, pairs: {[from]: {gate: 'road'}}, crater: {}};
  const book = withPassages(old, passages);
  assert.deepEqual(book.routes[key], [from, to, 122, 10]);
  assert.deepEqual(book.pairs, {[from]: {gate: 'road', [to]: key}});
  assert.deepEqual(old.pairs[from], {gate: 'road'});
  assert.throws(() => withPassages(book, passages), /grace-/);
  assert.throws(() => withPassages({...old, pairs: book.pairs}, passages), /grace-/);
  const starts = new Map();
  checkGraces(starts, book);
  assert.equal(starts.get(key), from);
});

test('The lift joins two calibrated walks and contributes no walking distance', () => {
  const [[key, survey]] = approvedPassages(release);
  const points = (n, length, y) => Array.from({length: n}, (_, i) => [i * length / (n - 1), y, 0]);
  const frames = new Map([['m39_20_00_00', [{panel: 'M00', pixel: [7, 8], position: [2, 0, 2]}]]]);
  const graces = {
    [survey.from]: [null, null, null, ['M00', 5, 10]],
    [survey.to]: [null, null, null, ['M00', -7097, 16640]],
  };
  const trace = {
    id: key, origin: survey.from, receipt: {crossMap: true, gaps: [{reason: 'paired_lift'}]},
    guide: {
      steps: [[0, 0], [0, 6], [0, 14, '衔接'], [1, 0], [1, 11], [1, 17]],
      labels: Array(6), length: 122, relief: 10,
    },
    parts: [
      {frame: {layer: 'M00', point: [5, 10]}, points: points(15, 50, 0)},
      {frame: {layer: 'M00', point: [-7168, 16640]},
        points: points(18, 71, 290.6011).map(([x, y, z], i) => [x, y + i * 10 / 17, z])},
    ],
  };
  checkPassageTrace(trace, survey, {frames, graces});
  for (const change of [
    row => row.origin = survey.to,
    row => row.guide.steps.splice(2, 1),
    row => row.guide.steps[2][1]--,
    row => row.guide.length += 125,
    row => row.parts[0].frame.point[0]++,
    row => row.parts[1].frame.layer = 'M01',
    row => row.parts[1].points.at(-1)[0]++,
    row => row.parts[1].points.forEach(point => point[1]++),
    row => row.receipt.gaps[0].reason = 'map_edge',
  ]) {
    const changed = structuredClone(trace);
    change(changed);
    assert.throws(() => checkPassageTrace(changed, survey, {frames, graces}), /grace-/);
  }
});

const expanded = {programVersion: '1.0.0-alpha.27', toolVersion: '1.0.0-alpha.26'};

test('The road survey retains earlier traces without inventing the missing return', () => {
  const roads = approvedPassages({programVersion: '1.0.0-alpha.28', toolVersion: '1.0.0-alpha.27'});
  assert.equal(roads.size, 23);
  for (const [key, row] of approvedPassages(expanded)) assert.deepEqual(roads.get(key), row);
  const book = withPassages({routes: {}, pairs: {}}, roads);
  assert.equal([...roads.values()].filter(r => !book.pairs[r.to]?.[r.from]).length, 3);
  assert.equal([...roads.values()].filter(r => !r.links.length).length, 7);
});

test('The expanded survey preserves the first lift and pins each new return independently', () => {
  const passages = approvedPassages(expanded);
  assert.equal(passages.size, 9);
  assert.throws(() => approvedPassages({...expanded, toolVersion: release.toolVersion}));
  assert.throws(() => approvedPassages({...release, toolVersion: expanded.toolVersion}));
  const [[id, first]] = approvedPassages(release);
  assert.deepEqual(passages.get(id), first);
  const book = withPassages({routes: {}, pairs: {}}, passages);
  assert.equal(book.pairs[first.to]?.[first.from], undefined);
  assert.equal(new Set([...passages.values()].map(row => row.sha256)).size, passages.size);
  for (const [key, row] of passages) {
    if (key === id) continue;
    const back = passages.get(book.pairs[row.to][row.from]);
    assert.deepEqual(back.links.map(link => link.rise), row.links.map(link => -link.rise).reverse());
    for (const link of row.links) {
      assert.equal(link.reverse, false);
      assert.equal(link.meters, 0);
    }
  }
});

test('A same-scene lift and a map edge split the walk into three independently measured spans', () => {
  const survey = {
    from: 'valley', to: 'tower', meters: 30, relief: 0,
    parts: [['m60_01_01_00', 2, 2], ['m60_01_01_00', 2, 2], ['m60_01_02_00', 3, 3]],
    links: [{kind: 'paired_lift', rise: -23}, {kind: 'map_edge', rise: .03}],
  };
  const evidence = {frames: new Map(), graces: {
    valley: [null, null, null, ['M00', 0, 0]], tower: [null, null, null, ['M00', 31.2, 0]],
  }};
  const part = points => ({frame: {layer: 'M00', point: [-7168, 16640]},
    points: points.map(([x, y]) => [7168 + x, y, 16640])});
  const trace = {
    id: 'grace-arrival', origin: 'valley',
    parts: [part([[0, 23], [10.4, 23]]), part([[10.4, 0], [20.8, 0]]),
      part([[20.8, .03], [26, .03], [31.2, .03]])],
    receipt: {crossMap: true, gaps: [{reason: 'paired_lift'}, {reason: 'map_edge'}]},
    guide: {length: 30, relief: 0, labels: Array(7),
      steps: [[0, 0], [0, 1, '衔接'], [1, 0], [1, 1, '衔接'], [2, 0], [2, 1], [2, 2]]},
  };
  checkPassageTrace(trace, survey, evidence);
  for (const change of [
    row => row.parts[1].points.forEach(p => p[0] += .2),
    row => row.parts[2].points.forEach(p => p[1] -= .06),
    row => row.parts[2].points.at(-1)[0] -= .4,
    row => row.parts[1].faces = [],
    row => row.guide.steps[3].pop(),
    row => row.guide.steps[5][1] = 0,
    row => row.guide.length = 31,
    row => row.guide.relief = 23,
    row => row.receipt.gaps.pop(),
    row => row.receipt.gaps.reverse(),
  ]) {
    const changed = structuredClone(trace);
    change(changed);
    assert.throws(() => checkPassageTrace(changed, survey, evidence), /grace-arrival/);
  }
});

test('A local fog gate and ladder retain their own frame, direction and height', () => {
  const survey = {
    from: 'keep', to: 'chapel', meters: 30, relief: 9, crossMap: false,
    parts: Array.from({length: 3}, () => ['m60', 2, 2]),
    links: [{kind: 'encounter_gate', rise: 0}, {kind: 'ladder', rise: 9.1554}],
  };
  const evidence = {frames: new Map(), graces: {
    keep: [null, null, null, ['M00', 0, 0]], chapel: [null, null, null, ['M00', 32.5, 0]],
  }};
  const trace = {
    id: 'grace-battlement', origin: 'keep',
    parts: [0, 11.5, 22.5].map((x, i) => ({
      points: [0, 10].map(dx => [7168 + x + dx, i === 2 ? 9.1554 : 0, 16640]),
    })),
    receipt: {gaps: [{reason: 'encounter_gate', detail: '穿过战场'}, {reason: 'ladder', detail: '沿梯子向上'}]},
    guide: {length: 30, relief: 9, labels: Array(6),
      steps: [[0, 0], [0, 1, '衔接'], [1, 0], [1, 1, '衔接'], [2, 0], [2, 1]]},
  };
  checkPassageTrace(trace, survey, evidence);
  for (const change of [
    row => row.receipt.crossMap = true,
    row => row.receipt.gaps[1].detail = '沿梯子向下',
    row => row.parts[2].points[0][1] += .01,
    row => row.parts[1].points[0][0] += .75,
  ]) {
    const changed = structuredClone(trace);
    change(changed);
    assert.throws(() => checkPassageTrace(changed, survey, evidence), /grace-battlement/);
  }
});

// Keep the measured endpoints of each walk. The test distances use only the line between those points.
// 测试只保留各段的实测首尾点，距离按每段首尾点之间的直线重算。
test('Both caves require independent return approvals / 两座洞窟各按来回两个方向核对门禁', () => {
  const island = 'grace_limgrave_main_church_of_dragon_communion', coast = 'grace_limgrave_main_coastal_cave';
  const cave = 'grace_mountaintops_main_cave_of_forlorn', snow = 'grace_inner_consecrated_snowfield';
  const fromIsland = 'grace-94cabe8eefedbe', toIsland = 'grace-21f89d5e72007a';
  const exit = 'grace-b169304db833e3', enter = 'grace-ed75c00aeebb94';
  const book = {
    pairs: {[island]: {[coast]: fromIsland}, [coast]: {[island]: toIsland}, [cave]: {[snow]: exit}, [snow]: {[cave]: enter}},
    waypoints: {directions: [], edges: []},
    restrictions: {returns: {}, gates: {
      [fromIsland]: ['flag:31150800'], [toIsland]: ['flag:31150800'],
      [exit]: ['flag:1050560570', 'session:solo-play'], [enter]: ['flag:1050560570', 'session:solo-play'],
    }},
    notices: {
      [fromIsland]: '击败两名亚人首领。不要使用返回点。尚未实走。联机时可能遇到雾墙。',
      [exit]: '用两把石剑钥匙解除封印并结束多人联机。尚未实走。',
    },
  };
  checkCaveReturns(book);
  for (const change of [
    b => { b.pairs[island][coast] = toIsland; },
    b => { b.restrictions.returns[enter] = 478; },
    b => { b.restrictions.gates[exit].pop(); },
    b => { b.restrictions.gates[exit].shift(); },
    b => { b.restrictions.gates[fromIsland] = []; },
    b => { b.notices[fromIsland] = b.notices[fromIsland].replace('不要使用', '使用'); },
    b => { b.waypoints.directions.push([cave, snow]); },
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkCaveReturns(copy), assert.AssertionError);
  }
});

test('Elevation offsets accumulate across both lifts / 连乘两部升降机时要累计扣除高度原点差', () => {
  const walk = {
    id: 'two-lifts', guide: {relief: 117}, receipt: {gaps: [{reason: 'paired_lift'}, {reason: 'paired_lift'}]},
    parts: [[10, 7, 11], [161, 164], [54, 58, 55]].map(ys => ({
      points: ys.map(y => [0, y, 0]), trace: [[0, -10, 0]],
    })),
  };
  const links = [40, -90].map((offsetY, i) => ({kind: 'paired_lift', forward: true, offsetY, rise: [110, -20][i]}));
  // Heights after conversion are 7 to 124 metres. The middle of each line counts.
  // 换算后的最低点为 7 米，最高点为 124 米。最低点在路段中间。
  checkWalkRelief(walk, links, 117);
  for (const wrong of [4, 157, 141, 134]) {
    assert.throws(() => checkWalkRelief({...walk, guide: {relief: wrong}}, links, wrong), assert.AssertionError);
  }
  assert.throws(() => checkWalkRelief(walk, links, 4), assert.AssertionError);
  for (const damage of [{rise: 20}, {offsetY: 90}, {forward: false}]) {
    assert.throws(() => checkWalkRelief(walk, [links[0], {...links[1], ...damage}], 117), assert.AssertionError);
  }
  assert.throws(() => checkWalkRelief(walk, links.slice(1), 117), assert.AssertionError);
});

test('Crater replacements use their own elevations / 陨石坑替代路线按自己的高差核验', () => {
  const book = {routes: {road: ['a', 'b', 25, 8]}, crater: {road: ['detour', 40, 12]}};
  const walk = {id: 'detour', guide: {relief: 12}, receipt: {gaps: []}, parts: [{points: [[0, 10, 0], [0, 22, 0]]}]};
  reliefReview(book).add(walk);
  assert.throws(() => reliefReview(book).add({...walk, guide: {relief: 8}}), assert.AssertionError);
  assert.throws(() => reliefReview({...book, crater: {road: ['detour', 40, 8]}}).add(walk), assert.AssertionError);
  assert.throws(() => reliefReview({...book, crater: {road: ['road', 40, 8]}}), assert.AssertionError);
});

test('The revised Makar route keeps the earlier survey intact / 马卡尔路线修订高差后保留旧版凭据', () => {
  const get = (program, tool) => approvedPassages({
    programVersion: '1.0.0-alpha.' + program, toolVersion: '1.0.0-alpha.' + tool,
  });
  const old = get(83, 81), current = get(84, 82);
  assert.equal([...old].filter(([key, row]) => row.relief !== current.get(key).relief).length, 11);
  const key = 'grace-f2ac69fc634085';
  assert.deepEqual([old.get(key).relief, current.get(key).relief], [10, 139]);
  assert.notEqual(old.get(key).sha256, current.get(key).sha256);
  assert.deepEqual(old.get(key).links, current.get(key).links);
  assert.deepEqual(old, get(83, 81));
});

test('The Dragon Temple descent requires both conditions / 从龙教堂乘梯下行须先解封并结束联机', () => {
  const from = 'grace_farum_dragon_temple_lift', to = 'grace_farum_dragon_temple_rooftop';
  const id = 'grace-6d13a028d1d620';
  const book = {
    pairs: {[from]: {[to]: id}}, waypoints: {directions: [], edges: []},
    restrictions: {gates: {[id]: ['flag:13000570', 'session:solo-play']}, returns: {}},
    notices: {[id]: '结束多人联机，用两把石剑钥匙解除封印。乘升降机下行，沿弧形石道前进。单向落差，无法原路跳回。尚未实走。'},
  };
  checkTempleDescent(book);
  for (const change of [
    b => { b.restrictions.gates[id].shift(); },
    b => { b.restrictions.gates[id].pop(); },
    b => { b.restrictions.returns[id] = 334; },
    b => { b.pairs[to] = {[from]: id}; },
    b => { b.waypoints.directions.push([to, from]); },
    b => { b.waypoints.edges.push([from, to]); },
    b => { b.notices[id] = b.notices[id].replace('无法原路跳回', '可以返回'); },
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkTempleDescent(copy), assert.AssertionError);
  }
});

test('The lift leads to the eight rooftop landings / 升降机下站接入通往屋顶的八处落脚点', () => {
  const id = 'grace-6d13a028d1d620';
  const lift = {kind: 'event_lift', forward: true, reverse: false, rise: -49, meters: 0};
  const cue = '平台不在上层时请拉井口旁的拉杆。等平台停稳后走到中央，随升降机下行约 49 米。';
  const check = edge => checkPassageStep(id, 0, edge, cue, [-69.0552, -1, 506.6407], [-71.7631, -50, 504.8401]);
  check(lift);
  for (const change of [{rise: 49}, {reverse: true}, {meters: 49}]) {
    assert.throws(() => check({...lift, ...change}), assert.AssertionError);
  }
  const steps = Array.from({length: 26}, () => []);
  steps[0] = [0, 0, 0, '', '从龙教堂（升降机前）向东北走约 10 米，在井前停下。',
    '结束多人联机，确认下层封印已经解除。', '从祭坛一侧用两把石剑钥匙解除。'];
  steps[2] = [1, 0, 0, '', '从下站向北穿过门洞，再往东北走。'];
  const gaps = [1, 7, 9, 11, 13, 15, 19, 21, 23].map((index, i) => {
    const detail = i ? '落脚点' + i : cue;
    steps[index] = [i, 1, 0, '', detail, '', '', '衔接'];
    return {detail};
  });
  const walk = {id, guide: {steps, length: 334, relief: 91}, receipt: {gaps}};
  checkTempleSteps(walk);
  for (const change of [
    w => { w.guide.length += 49; },
    w => { w.guide.relief -= 49; },
    w => { w.guide.steps[0][6] = '直接乘梯。'; },
    w => { w.guide.steps[2][4] = '向南走。'; },
    w => { w.guide.steps[21][4] = w.guide.steps[23][4]; },
  ]) {
    const copy = structuredClone(walk);
    change(copy);
    assert.throws(() => checkTempleSteps(copy), assert.AssertionError);
  }
});

test('The climb from Rhia replaces the written link and preserves both pickups / 利亚返程替换文字指引并保留两条取物路线', () => {
  const from = 'grace_gravesite_plain_cerulean_coast_finger_ruins_of_rhia';
  const to = 'grace_gravesite_plain_cerulean_coast_cerulean_coast_cross';
  const back = 'grace-0295ad94e541f4', out = 'grace-a66cc8430dc676';
  const book = {
    pairs: {[from]: {[to]: back}, [to]: {[from]: out}},
    waypoints: {directions: [], edges: []},
    restrictions: {returns: {}, gates: {}},
    notices: {[back]: '从海滩上坡后要连续两次跳上岩台。每次落地都请先站稳。起落点按地形推算，尚未实走。'},
    catalog: {sources: [
      {sites: [{siteId: 'site-463d42bbcdb3ba5f78b6',
        access: {origin: from, level: 'recorded', routeId: 'walk-291e5ac3901375', meters: 1105}}]},
      {sites: [{siteId: 'site-8a395217f2d9bfe2cbde',
        access: {origin: to, level: 'walk', routeId: 'walk-86039c8637b7a4', meters: 247}}]},
    ]},
  };
  checkRhiaReturn(book);
  for (const change of [
    b => { b.pairs[to][from] = back; },
    b => { b.restrictions.returns[back] = 901; },
    b => { b.restrictions.gates[back] = ['session:solo-play']; },
    b => { b.notices[back] = b.notices[back].replace('尚未实走', '已经实走'); },
    b => { b.waypoints.edges.push([from, to]); },
    b => { b.waypoints.directions.push([from, to]); },
    b => { b.waypoints.directions.push([to, from, '', [], {after: {routeId: 'walk-86039c8637b7a4'}}]); },
    b => { b.catalog.sources.shift(); },
    b => { b.catalog.sources[1].sites[0].access.origin = from; },
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkRhiaReturn(copy), assert.AssertionError);
  }
});

// Use the measured step endpoints, omitting the intervening terrain and unrelated guide text.
// 保留每次跨越的起落点，省去中间的地面轨迹和无关指引。
function returnWalk(id, length, count, actions, reversible = []) {
  const steps = Array.from({length: count}, () => []), parts = [{}], gaps = [];
  for (const [i, [index, kind, rise, start, end, detail, warning, middle]] of actions.entries()) {
    const link = {kind, rise, forward: true, reverse: reversible.includes(i), meters: 0};
    const check = (row, text = detail, point = end) => checkPassageStep(id, i, row, text, start, point);
    check(link);
    assert.throws(() => check({...link, reverse: !link.reverse}));
    assert.throws(() => check({...link, meters: 1}));
    assert.throws(() => check(link, '骑马' + detail));
    assert.throws(() => check(link, '原路返回'));
    assert.throws(() => check(link, detail, [end[0] + .01, ...end.slice(1)]));
    steps[index] = [i, 1, 0, '', detail, '', warning, '衔接'];
    parts.push({points: [end]});
    gaps.push({detail, ...(middle && {footholds: [middle, end]})});
  }
  return {id, parts, receipt: {gaps}, guide: {length, steps}};
}

test('The island return avoids the warp and stops before the climb / 从海岛返回时绕过传送点，在岩阶下方站稳', () => {
  const walk = returnWalk('grace-94cabe8eefedbe', 483, 28, [
    [6, 'map_edge', -.0122, [10637.9385, 1.8351, 9122.8827], [13.9545, 1.8229, -221.1865],
      '从海岛北侧进洞，向下走。', '联机雾墙挡路时结束多人联机。'],
    [11, 'stone_steps', -2.1982, [-5.1252, -21.6497, -181.6435], [-4.2, -23.8479, -177.2],
      '向北偏西轻跳到低约 1.5 米的岩台。站稳后朝东北轻跳到低约 0.7 米的通道。', '洞顶较低，分两次跳以免撞到洞顶。', [-5.975, -23.1238, -179.4]],
    [14, 'encounter_gate', -.0261, [-5.7989, -28.1359, -148.4221], [-4.9741, -28.162, -147.0503],
      '两名亚人首领均已击败，从后门朝东北进入大厅。', '经过返回点时不要确认传送。'],
    [18, 'encounter_gate', .141, [19.2368, -28.462, -77.6807], [19.6072, -28.321, -75.7153],
      '从大厅北侧穿出，走到两级石阶下。', '若有雾墙，请确认两名亚人首领均已击败。'],
    [20, 'stone_steps', 2.2157, [19.6072, -28.321, -75.7153], [20.9497, -26.1053, -72.6887],
      '原地起跳后向北移约 1 米落到小平台。站稳后朝东北跳约 2 米到上层岩道。', '第二跳从小平台靠战场的一侧起跳。', [19.816, -27.3284, -74.5451]],
  ]);
  walk.parts[4].points.push(walk.parts[4].points[0]);
  walk.guide.steps[19] = [4, 0, 6, '对准小平台', '在石阶下方站稳，面朝北方。'];
  checkIslandReturn(walk);
  for (const mutate of [
    copy => { copy.guide.steps[14][6] = '确认传送。'; },
    copy => { copy.parts[4].points[1] = [0, 0, 0]; },
    copy => { copy.receipt.gaps[4].footholds.shift(); },
    copy => { copy.receipt.gaps[1].footholds.reverse(); },
  ]) {
    const copy = structuredClone(walk);
    mutate(copy);
    assert.throws(() => checkIslandReturn(copy), assert.AssertionError);
  }
});

test('Rhia requires two jumps, a pause and a bend to the right / 从利亚返回时须跳两次，站稳后从凸石右侧绕行', () => {
  const walk = returnWalk('grace-0295ad94e541f4', 901, 40, [
    [24, 'stone_steps', .8006, [12456.6999, 34.6684, 9658.2962], [12453.7525, 35.469, 9659.0843],
      '面朝西偏北，向前跳约 3 米，落到高约 0.8 米的低岩台上。'],
    [26, 'stone_steps', 1.0824, [12452.1407, 35.9896, 9658.029], [12451.8825, 37.072, 9656.9468],
      '转向南偏西，向前跳约 1 米，落到高约 1 米的岩沿上。', '正西面的石壁更高。请退到岩沿南端再跳。'],
    [28, 'stone_steps', 3.4171, [12451.8825, 37.072, 9656.9468], [12441.0537, 40.4891, 9657.3856],
      '往西上坡约 6 米，遇到凸石就向右转，往西北走约 5 米。'],
  ]);
  const {parts, guide: {steps}, receipt: {gaps}} = walk;
  parts[0].points = [[12700.0104, -.3004, 9729.4896]];
  parts[2].points.push([...parts[2].points[0]]);
  parts[3].points.push([12452.165, 61.075, 9506.769]);
  steps[24][5] = '落地站稳后，沿岩台向西南走约 2 米。';
  steps[27] = [2, 0, 5, '在岩沿上站稳', '落地后原地向右转，面朝西。'];
  steps[28][5] = '向西再走约 2 米，左转往南绕过凸石，接上通往十字记号的实线。';
  for (const i of [0, 1]) gaps[i].footholds = [[...parts[i + 1].points[0]]];
  gaps[2].footholds = [
    [12451.77, 37.1116, 9656.78], [12446, 38.4615, 9656.99], [12442, 40.6187, 9659.5],
    [12440.2, 41.2191, 9659.6], [12440.2, 40.7195, 9657.45], [12441.0537, 40.4891, 9657.3856],
  ];
  checkRhiaSteps(walk);
  for (const change of [
    w => { w.guide.length = 907; },
    w => { w.guide.steps[24][5] = '落地后直接起跳。'; },
    w => { w.guide.steps[26][6] = '向正西跳。'; },
    w => { w.guide.steps[27][4] = '原地向左转。'; },
    w => { w.guide.steps[28][5] = '直接向西走。'; },
    w => { w.parts[2].points[1][1] += .01; },
    w => { w.parts[0].points[0][1] = 0; },
    w => { w.receipt.gaps[0].footholds[0][2] += .01; },
    w => { w.receipt.gaps[1].footholds = []; },
    w => { w.receipt.gaps[2].footholds.splice(0, 5); },
  ]) {
    const copy = structuredClone(walk);
    change(copy);
    assert.throws(() => checkRhiaSteps(copy), assert.AssertionError);
  }
});

test('The ice ledge precedes the sealed doorway / 安身洞窟的两跳须先落在冰洞岩台再到洞口', () => {
  const walk = returnWalk('grace-b169304db833e3', 478, 20, [
    [2, 'stone_steps', 2.0755, [-47.848, 1249.1584, 56.846], [-49.0757, 1251.2339, 52.9075],
      '朝西南跳约 2.6 米，落在西侧凸出的岩台。站稳后向南偏东跳约 2 米到上层通道。',
      '第一跳落地后先站稳，再转向洞口。', [-49.61, 1249.9502768862626, 54.915]],
    [4, 'stone_steps', .7325, [-55.1038, 1255.3088, 42.5906], [12872.1366, 1256.0413, 14504.1162],
      '确认封印已经解除，向南偏西上行约 3 米，走上雪地。', '联机雾墙挡路时结束多人联机。'],
  ]);
  checkForlornExit(walk);
  const wrong = structuredClone(walk);
  wrong.receipt.gaps[0].footholds.pop();
  assert.throws(() => checkForlornExit(wrong));
  walk.guide.steps[4][6] = '';
  assert.throws(() => checkForlornExit(walk));
});

function shortenedPassage(id, floors, points, meters, relief, joins) {
  const frames = new Map(), graces = {};
  const parts = points.map((span, i) => {
    const tile = floors[i];
    const point = tile === 'm60' ? [-7168, 16640] : [0, 0];
    frames.set(tile, [{panel: 'M00', pixel: point, position: [0, 0, 0]}]);
    return {frame: {layer: 'M00', point}, points: span};
  });
  for (const [key, i] of [['from', 0], ['to', -1]]) {
    const {frame: {point: [u, v]}, points} = parts.at(i);
    const [x, , z] = points.at(i);
    graces[key] = [null, null, null, ['M00', u + x, v - z]];
  }
  const gaps = [], links = [], steps = [];
  for (const [i, [kind, rise, detail, title, exit, boarding, offsetY = 0]] of joins.entries()) {
    const gap = {reason: kind, detail};
    if (kind === 'event_lift') gap.mechanism = {kind: 'lift'};
    gaps.push(gap);
    links.push({kind, rise, offsetY, meters: 0, forward: true, reverse: false});
    steps.push([i, 0], [i, 1, 0, title, detail, exit, boarding, '衔接']);
  }
  steps.push([joins.length, 0], [joins.length, 1]);
  const survey = {from: 'from', to: 'to', floors, links, meters, relief, crossMap: true, parts: floors.map(tile => [tile, 2, 2])};
  const walk = {id, origin: 'from', parts, receipt: {crossMap: true, gaps}, guide: {steps, labels: Array(steps.length), length: meters, relief}};
  checkPassageTrace(walk, survey, {frames, graces});
  return change => {
    const copy = structuredClone({walk, survey});
    change(copy.walk, copy.survey);
    assert.throws(() => checkPassageTrace(copy.walk, copy.survey, {frames, graces}), /grace-/);
  };
}

test('尊贵者的英雄墓地按两层的召梯距离、登梯和落脚方向复核进出路线', () => {
  const spans = [
    [[10715.876, 904.3806, 13459.526], [10415.8247, 884.1513, 13448.0326]],
    [[47.7981, 884.1373, 8.0369], [33.3403, 879.6514, 12.0924]],
    [[31.3531, 802.3182, 4.4546], [26.044, 801.8833, -12.508]],
  ];
  const room = 'm30_08_00_00';
  const call = n => '升降机离这里约 ' + n + ' 米。平台不在本层时，请先拉动旁边的拉杆。';
  const arrival = floor => '平台停稳后，乘到' + floor + '。请在井口外核对下一段方向。若拉杆无法操作，请先从另一端开启这部升降机。';
  const down = '等平台停稳，沿井口走到东侧，向西短跳上板，踩中央踏板。下行停稳后向南短跳到固定地面，往东南找拉杆。';
  const up = '等平台停稳，沿井口走到南侧，向北短跳上板，踩中央踏板。上行停稳后向东短跳到固定地面，往北找拉杆。';
  const enter = shortenedPassage('grace-438b75a17710e8', ['m60', room, room], spans, 335, 20, [
    ['map_edge', -.014, '若墓门关着，先从门外推开双扇墓门，再迈过石门槛，走进尊贵者的英雄墓地。'],
    ['event_lift', -77.3332, call(5), '乘升降机下到墓室', arrival('下层'), down],
  ]);
  const leave = shortenedPassage('grace-0b9cfa6ad0f113', [room, room, 'm60'], spans.toReversed().map(p => p.toReversed()), 335, 20, [
    ['event_lift', 77.3332, call(6), '乘升降机上到墓门', arrival('上层'), up],
    ['map_edge', .014, '穿过已开启的墓门，迈过石门槛，走出尊贵者的英雄墓地。'],
  ]);
  for (const [reject, i, wrong, floor, boarding] of [[enter, 1, 6, '上层', up], [leave, 0, 5, '下层', down]]) {
    const step = 2 * i + 1;
    reject(w => w.guide.steps[step][4] = call(wrong));
    reject(w => w.guide.steps[step][4] = w.receipt.gaps[i].detail = call(wrong));
    reject(w => w.guide.steps[step][5] = arrival(floor));
    reject(w => w.guide.steps[step][6] = boarding);
    reject(w => w.parts[i + 1].points[0][2] += .01);
    reject(w => w.parts[1 - i].points[1][0] += .01);
    reject((w, s) => s.links[i].reverse = true);
  }
});

test('日荫城的三架梯子和两处落差都计入城墙到内门的高差', () => {
  const reject = shortenedPassage('grace-3dd26440e1a362', Array(6).fill('m60'), [
    [[10134.106, 725.0198, 13904.475], [10127.5336, 724.9987, 13900.2536]],
    [[10126.8264, 719.0353, 13899.5464], [10126.16, 719.0345, 13897.52]],
    [[10128.1685, 717.5161, 13896.4538], [10045.9463, 719.1053, 13922.5079]],
    [[10046.3689, 734.9873, 13923.4142], [10078.7024, 733.4214, 13947.1]],
    [[10079.6522, 724.6066, 13951.1282], [10079.4727, 727.3532, 13990.9773]],
    [[10078.4219, 734.8275, 13990.9759], [10061.121, 734.733, 14000.096]],
  ], 196, 17, [
    ['ladder', -5.9634, '在梯顶正对梯子站好。出现攀爬提示后，沿梯子向下约 5.96 米。'],
    ['native_transfer', -1.5184, '朝东南助跑约两米，从平台边缘往前跳约两米。'],
    ['ladder', 15.882, '在梯底正对梯子站好。出现攀爬提示后，沿梯子向上约 15.88 米。'],
    ['native_transfer', -8.8148, '在断墙前稍往后退，面朝北偏东助跑约两米，从缺口向前跳约四米。'],
    ['ladder', 7.4743, '在梯底正对梯子站好。出现攀爬提示后，沿梯子向上约 7.47 米。'],
  ]);
  reject((w, s) => w.guide.relief = s.relief = 3);
  reject((w, s) => s.links[3].reverse = true);
  reject(w => w.guide.steps[5][4] = w.guide.steps[9][4]);
});

test('火山官邸门内外按同一高度基准比较整条山道，不能只取单段高差', () => {
  const spans = [
    [[9325.564, 931.1622, 13862.123], [9216.0046, 960.552, 13875.3795]],
    [[9215.9967, 960.5412, 13875.3794], [9356.8, 978.9599, 13805.8438]],
    [[.898, .0188, -.0152], [40.879, 5.0434, -60.273]],
  ];
  const field = 'm60', room = 'm16_00_00_00';
  const enter = shortenedPassage('grace-9c49d6f7ac5441', [field, field, room], spans, 344, 53, [
    ['map_edge', -.0108, '沿山道向西走，再转向北上坡。'],
    ['map_edge', .0109, '沿台阶向东南走，穿过已经开启的官邸正门。', '官邸门外', '', '', -978.952],
  ]);
  const leave = shortenedPassage('grace-c5ff430b03dda8', [room, field, field], spans.toReversed().map(p => p.toReversed()), 344, 53, [
    ['map_edge', -.0109, '出门后向北走，再沿山道往西北上坡。', '官邸门外', '', '', 978.952],
    ['map_edge', .0108, '沿山道转向南，再向东下坡前往「移送罪人之路」赐福。'],
  ]);
  for (const [reject, sill] of [[enter, 1], [leave, 0]]) {
    reject((w, s) => w.guide.relief = s.relief = 29);
    reject((w, s) => s.links[sill].offsetY *= -1);
    reject(w => w.parts[1].points[sill][0] += .01);
    reject(w => w.guide.steps[2 * sill + 1][4] = '向东走');
  }
});

test('神授桥上行可以首次开启升降台，下行必须已开大厅门和桥上拉杆', () => {
  const manor = 'grace_leyndell_royal_capital_main_fortified_manor_first_floor';
  const bridge = 'grace_leyndell_royal_capital_main_divine_bridge';
  const up = 'grace-07fb9b42146e01', down = 'grace-7ebd6971690435';
  const book = {
    pairs: {[manor]: {[bridge]: up}, [bridge]: {[manor]: down}},
    restrictions: {gates: {[up]: ['leyndell:pre-ash'], [down]: ['flag:11000546', 'flag:11000600', 'leyndell:pre-ash']}, returns: {}},
    waypoints: {directions: [], edges: []},
    notices: {
      [up]: '王城化灰前从大厅推开双扇门，从下层乘梯。第一次上行前无法呼梯。',
      [down]: '王城化灰前打开大厅双扇门并乘升降台上行。只从归还塔传送会无法呼梯。',
    },
  };
  checkDivineBridgePassages(book);
  for (const change of [
    ...[0, 1, 2].map(i => b => b.restrictions.gates[down].splice(i, 1)),
    b => b.restrictions.gates[up].push('flag:11000600'),
    b => b.restrictions.returns[down] = up,
    b => b.notices[down] = b.notices[up],
    b => b.pairs[bridge][manor] = up,
    b => b.waypoints.directions.push([bridge, manor]),
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkDivineBridgePassages(copy));
  }
});

test('神授桥升降台的登梯侧、落脚点和呼梯提示必须与乘梯方向一致', () => {
  const low = [-353.0462, -34.0077, -252.3971], high = [-372.0988, 21.7585, -263.3971];
  const tile = 'm11_00_00_00', frame = {layer: 'M00', point: [0, 0]};
  const frames = new Map([[tile, [{position: [0, 0, 0], pixel: [0, 0], panel: 'M00'}]]]);
  for (const [id, end, start, rise, title, detail, exit, recall] of [
    ['grace-07fb9b42146e01', low, high, 55.7662, '搭升降机去神授桥',
      '朝西南等平台停稳后跳上去，扳动拉杆。升到顶后向西南跳到上层石廊。',
      '沿上层石廊走上坡到神授桥。', '拉动拉杆把平台叫到下层。'],
    ['grace-7ebd6971690435', high, low, -55.7662, '搭升降机回城寨一楼',
      '朝东北等平台停稳后跳上去，从左侧绕到拉杆背后，朝西南扳动拉杆。降到底后向东北跳到下层石廊。',
      '前往城寨大厅，穿过两道门。', '在上层呼梯，若无法使用，请先从城寨一楼乘梯上来。'],
  ]) {
    const shift = ([x, y, z], n) => [x + n, y, z];
    const grace = ([x, , z]) => [null, null, null, ['M00', x, -z]];
    const graces = {a: grace(shift(end, -1)), b: grace(shift(start, 1))};
    const approval = {from: 'a', to: 'b', meters: 2, relief: 0, floors: [tile, tile],
      parts: [[tile, 2, 2], [tile, 2, 2]], links: [{kind: 'event_lift', forward: true, reverse: false, meters: 0, rise}]};
    const walk = {id, origin: 'a', parts: [
      {frame, points: [shift(end, -1), end]}, {frame, points: [start, shift(start, 1)]}],
      receipt: {crossMap: true, gaps: [{reason: 'event_lift', mechanism: {kind: 'divineBridge'}, detail}]},
      guide: {length: 2, relief: 0, labels: Array(4),
        steps: [[0, 0], [0, 1, 0, title, detail, exit, recall, '衔接'], [1, 0], [1, 1]]}};
    checkPassageTrace(walk, approval, {frames, graces});
    for (const change of [
      w => w.id = rise > 0 ? 'grace-7ebd6971690435' : 'grace-07fb9b42146e01',
      w => w.parts.forEach(p => p.points.forEach(q => q[2] += .1)),
      w => w.guide.steps[1][4] = w.receipt.gaps[0].detail = detail.replace(/上层石廊|下层石廊/, '平台'),
      w => w.guide.steps[1][6] = '直接呼梯。',
      (_, a) => a.links[0].reverse = true,
      (_, a) => a.floors[1] = 'm11_05_00_00',
    ]) {
      const [w, a] = structuredClone([walk, approval]);
      change(w, a);
      assert.throws(() => checkPassageTrace(w, a, {frames, graces}));
    }
  }
});

test('the Grand Lift requires the Rold Medallion and its own landings in each direction', () => {
  const evidence = {frames: new Map(), graces: {
    west: [null, null, null, ['M00', 0, 0]], east: [null, null, null, ['M00', 20, 0]],
  }};
  for (const rise of [-498.2416, 498.1297]) {
    const survey = {
      from: 'west', to: 'east', meters: 20, relief: 498, crossMap: false,
      parts: [['m60', 2, 2], ['m60', 2, 2]], links: [{kind: 'event_lift', rise}],
    };
    const walk = {
      id: 'grace-grand-lift', origin: 'west',
      parts: [{points: [[7168, 0, 16640], [7178, 0, 16640]]},
        {points: [[7178, rise, 16640], [7188, rise, 16640]]}],
      receipt: {gaps: [{reason: 'event_lift', mechanism: {kind: 'medallionLift'},
        detail: '选择「高举符节」，举起洛德符节。'}]},
      guide: {length: 20, relief: 498, labels: Array(4), steps: [[0, 0], [0, 1, '衔接'], [1, 0], [1, 1]]},
    };
    checkPassageTrace(walk, survey, evidence);
    for (const mutate of [
      row => row.receipt.gaps[0].detail = '高举秘密符节',
      row => row.receipt.gaps[0].mechanism.kind = 'dynasty',
      row => row.parts[1].points.forEach(p => p[1] = rise > 0 ? 498.2416 : -498.1297),
      row => row.guide.length += Math.round(Math.abs(rise)),
    ]) {
      const changed = structuredClone(walk);
      mutate(changed);
      assert.throws(() => checkPassageTrace(changed, survey, evidence));
    }
  }
});

test('Only the pinned passage proof is accepted outside the original inventory', async () => {
  const passages = approvedPassages(release);
  const [[key, {sha256}]] = passages;
  const proof = {
    routeId: key, digest: sha256, canDepart: false,
    links: [{kind: 'paired_lift', forward: true, reverse: false, meters: 0, rise: 125.0011, offsetY: 165.6}],
    parts: [{floor: 'm39_20_00_00', reverse: false, anchors: Array(15).fill(null)},
      {floor: 'm60', reverse: false, anchors: Array(18).fill(null)}],
  };
  const pack = record => ({
    manifest: {resources: {'connections/6c': {}}}, passages,
    edition: {resource: async () => Buffer.from(JSON.stringify(record ? {[key]: record} : {}))},
    entries: new Map(record ? [[key, {prefix: '6c', sha256: record.digest}]] : []),
  });
  const check = (row, old) => checkConnections(pack(row), pack(old), new Set());
  assert.equal(await check(proof), 1);
  await assert.rejects(check(proof, proof), /grace-/);
  for (const change of [
    row => row.digest = '0'.repeat(64),
    row => row.canDepart = true,
    row => row.links[0].reverse = true,
    row => row.links[0].meters = 125,
    row => row.parts[1].anchors[0] = 'junction',
  ]) {
    const changed = structuredClone(proof);
    change(changed);
    await assert.rejects(check(changed), /grace-/);
  }
});

test('A crater walk is required at the original grace but cannot be used as a junction', async () => {
  const book = {
    pairs: {gate: {tower: 'ordinary'}},
    routes: {ordinary: ['gate', 'tower', 12, 3]},
    crater: {ordinary: ['after-impact', 23, 4]},
  };
  const starts = new Map();
  const variants = checkGraces(starts, book);
  assert.deepEqual([...variants], ['after-impact']);
  assert.equal(starts.get('after-impact'), 'gate');
  assert.throws(() => checkGraces(new Map(), {...book, crater: {other: ['wrong']}}), /wrong/);
  assert.throws(() => checkGraces(new Map(), {...book, crater: {ordinary: ['ordinary']}}), /ordinary/);

  const candidate = fixture('new');
  const baseline = fixture('old');
  await assert.rejects(checkConnections(candidate, baseline, variants), /after-impact/);
  candidate.entries.set('after-impact', {sha256: 'variant'});
  assert.equal(await checkConnections(candidate, baseline, variants), 1);
  await assert.rejects(checkConnections(candidate, baseline, new Set([id])), /Unexpected proof/);
});

test('Only a category supported by the same source snapshot may be added', () => {
  const old = {
    snapshotId: 'archive', rulesVersion: 'one', inputs: {'player-sources': 'fixed'},
    items: [{id: 'spell', name: '星光'}, {id: 'sword', name: '托莉娜剑'}],
  };
  const {snapshotId, rulesVersion, inputs} = old;
  const table = {
    schema: 'catalog-categories@1', binding: {schema: 'catalog-category-inputs@1', snapshotId, rulesVersion, inputs},
    byItem: {spell: 'sorcery', sword: null},
  };
  const current = structuredClone(old);
  current.items[0].category = 'sorcery';
  assert.deepEqual(checkCategories(current, old, table), {accessory: 0, spirit_ash: 0, sorcery: 1, incantation: 0});
  for (const mutate of [
    row => row.items.reverse(),
    row => row.items[1].category = 'accessory',
    row => row.items[1].category = null,
    row => delete row.items[0].category,
    row => row.items[0].name = '星光碎片',
    row => row.items[0].category = 'incantation',
    row => row.snapshotId = 'new',
    (_, t) => delete t.byItem.sword,
    (_, t) => t.byItem.extra = null,
    (_, t) => t.binding.snapshotId = 'new',
    (_, t) => t.binding.rulesVersion = 'two',
    (_, t) => t.binding.inputs['player-sources'] = 'new',
    (row, t) => row.items[0].category = t.byItem.spell = 'unknown',
  ]) {
    const [copy, altered] = structuredClone([current, table]);
    mutate(copy, altered);
    assert.throws(() => checkCategories(copy, old, altered), assert.AssertionError);
  }
});

function consequenceFixture() {
  const binding = {snapshotId: 'old', rulesVersion: 'one', inputs: {'player-sources': 'd'.repeat(64)}};
  const sources = Array.from({length: 47}, (_, i) => ({
    sourceId: 'src-' + i, action: '交出信物 ' + i, requirements: ['先到门口', '先交谈'],
    details: {flags: ['交出后无法取回'], needs: []},
  }));
  sources[0].details.warning = '旧提示';
  const entries = Object.fromEntries(sources.map(s => [s.sourceId, {fields: ['action'], related: []}]));
  entries['src-0'] = {fields: ['requirements[1]', 'action', 'flags[0]'], related: ['ring', 'bell']};
  const review = {schema: 'quest-consequences@1', sourceSha256: binding.inputs['player-sources'], entries};
  const table = {schema: 'catalog-categories@1', binding: {schema: 'catalog-category-inputs@1', ...binding},
    byItem: {ring: 'accessory', bell: null}};
  sources.push({sourceId: 'src-exchange', action: '转换', details: {conversion: true, warning: '只能转换一次'}});
  const old = {...binding, items: [{id: 'ring'}, {id: 'bell'}], sources};
  const current = structuredClone(old);
  current.items[0].category = 'accessory';
  current.sources[0].details.warning = '先交谈\n交出信物 0\n交出后无法取回';
  current.sources[0].details.related = ['ring', 'bell'];
  for (let i = 1; i < 47; i++) current.sources[i].details.warning = '交出信物 ' + i;
  return {current, old, table, review};
}

test('only reviewed warnings and ordered related items may change, including when a warning already exists', () => {
  const {current, old, table, review} = consequenceFixture();
  assert.equal(checkCategories(current, old, table, review).accessory, 1);
  assert.throws(() => checkCategories(current, old, table), /catalog.sources/);
  for (const mutate of [
    rows => rows[0].details.warning = '交出信物 0\n先交谈\n交出后无法取回',
    rows => rows[0].details.warning = rows[0].details.warning.replaceAll('\n', '\r\n'),
    rows => rows[0].details.related.reverse(),
    rows => delete rows[0].details.related,
    rows => rows[1].details.related = [],
    rows => rows[1].action = rows[1].details.warning = '另一个动作',
    rows => rows[1].details.needs.push('bell'),
    rows => rows.at(-1).details.warning = '可反复交换',
    rows => rows.reverse(),
  ]) {
    const changed = structuredClone(current);
    mutate(changed.sources);
    assert.throws(() => checkCategories(changed, old, table, review), assert.AssertionError);
  }
});

test('reject wrong sources, missing approvals, invalid references and forged item links', () => {
  const {current, old, table, review} = consequenceFixture();
  for (const mutate of [
    r => r.schema = 'other',
    r => r.sourceSha256 = 'e'.repeat(64),
    r => delete r.entries['src-1'],
    r => { r.entries.absent = r.entries['src-1']; delete r.entries['src-1']; },
    (r, row, proposed, sources) => {
      r.entries['src-exchange'] = r.entries['src-46'];
      delete r.entries['src-46'];
      delete sources[46].details.warning;
      sources.at(-1).details.warning = '转换';
    },
    (r, row) => row.fields = [],
    (r, row) => row.fields.push('action'),
    (r, row) => row.fields[0] = 'flags[1]',
    (r, row) => row.fields[0] = 'requirements[01]',
    (r, row) => row.fields[0] = 'details.warning',
    (r, row) => row.extra = true,
    (r, row, proposed) => row.related = proposed.related = ['ring', 'ring'],
    (r, row, proposed) => row.related = proposed.related = ['missing'],
  ]) {
    const [changed, altered] = structuredClone([current, review]);
    mutate(altered, altered.entries['src-0'], changed.sources[0].details, changed.sources);
    assert.throws(() => checkCategories(changed, old, table, altered), assert.AssertionError);
  }
});

test('The church roof jump is reversible and the loft ladder prompts depend on direction', () => {
  const church = 'grace-31c2820694c092';
  const roof = {kind: 'native_transfer', rise: -.2882, forward: true, reverse: true, meters: 0};
  const jump = rev => checkPassageStep(church, 2, {...roof, reverse: rev}, '两块地面的衔接处',
    [0, 0, 0], [1.7484, -.2882, 3.1687]);
  jump(true);
  assert.throws(() => jump(false));
  const descend = (reverse, detail) => checkPassageStep('grace-48da6ffcb3cf90', 1,
    {...roof, kind: 'ladder', rise: -39.0318, reverse}, detail, [0, 0, 0], [-.5, -39.0318, -.866]);
  descend(false, '从梯顶向下约 39.03 米');
  assert.throws(() => descend(true, '从梯顶向下约 39.03 米'));
  assert.throws(() => descend(false, '从梯底向上约 39.03 米'));
});


test('A return through the rampart door cannot reuse the outward lift, sill or opening cue', () => {
  const outward = 'grace-d05328e614c2fe', returning = 'grace-06631c533e5fc7';
  const go = (route, i, kind, rise, detail, end, offsetY = 0) =>
    checkPassageStep(route, i, {kind, rise, offsetY, forward: true, reverse: false, meters: 0}, detail, [0, 0, 0], end);
  const opened = '从左侧已打开的小门穿过，沿门洞中央前进。';
  const open = '面向右侧的小门，按提示打开小门，沿门洞中央前进。';
  go(outward, 0, 'stone_steps', .14, open, [-5.0121, .14, -.9447]);
  go(returning, 2, 'stone_steps', -.14, opened, [5.0121, -.14, .9447]);
  assert.throws(() => go(returning, 2, 'stone_steps', -.14, open, [5.0121, -.14, .9447]));
  const lift = '如果平台不在本层，请先拉动拉杆。';
  go(outward, 1, 'event_lift', 60.0546, lift, [-8.0944, 60.0546, -8.3091]);
  assert.throws(() => go(returning, 1, 'event_lift', 60.0546, lift, [-8.0944, 60.0546, -8.3091]));
  go(returning, 0, 'map_edge', .0151, '东北侧门洞', [-12465.8314, -430.9849, -12006.5702], -431);
  assert.throws(() => go(returning, 0, 'map_edge', .0151, '东北侧门洞', [.4186, .0151, .4298]));
});

test('a visible turn needs a measured arrival or departure, even with different gates', () => {
  const graces = Object.fromEntries(['a', 'b', 'c'].map(id => [id, [id, null, null, ['M00', 1, 2]]]));
  const first = ['a', 'b', 'north', ['gate']];
  const last = ['b', 'c', 'west', []];
  assert.throws(() => checkTurns([first, last], graces), /Adjacent bearings/);
  assert.equal(checkTurns([[...first, {after: {}}], last], graces), 1);
  assert.equal(checkTurns([first, [...last, {before: {}}]], graces), 1);
  const terminal = {throughText: '途经时直接乘升降机'};
  assert.throws(() => checkTurns([[...first, {after: terminal}], last], graces), /Adjacent bearings/);
  assert.throws(() => checkTurns([first, [...last, {before: terminal}]], graces), /Adjacent bearings/);
  assert.equal(checkTurns([[...first, {after: terminal}], [...last, {before: {}}]], graces), 1);
  assert.equal(checkTurns([first, ['b', 'a'], ['b', 'unknown']], graces), 0);
  graces.c[3][0] = 'M01';
  assert.equal(checkTurns([first, last], graces), 0);
});

test('塔之镇返程的两次跳跃和下梯必须按通行方向核对', () => {
  const id = 'grace-0efce11e69aef0';
  const steps = [
    ['native_transfer', [-2.1682, -1.1981, 1.0936], '朝西北跳约 2.4 米，落到低约 1.2 米的瓦顶。'],
    ['native_transfer', [-1.5594, 1.3471, .536], '朝西偏北助跑，跳过约 1.6 米，落到高约 1.35 米的屋檐上。'],
    ['ladder', [.9062, -5.9991, -.4226], '在梯顶等攀爬提示，沿梯子向下约 6 米。'],
  ];
  const base = [0, 0, 0];
  for (const [i, [kind, target, cue]] of steps.entries()) {
    const link = {kind, forward: true, reverse: false, meters: 0, rise: target[1]};
    checkPassageStep(id, i, link, cue, base, target);
    assert.throws(() => checkPassageStep(id, i, link, cue, target, base));
    assert.throws(() => checkPassageStep(id, i, {...link, reverse: true}, cue, base, target));
    assert.throws(() => checkPassageStep(id, i, link, steps[(i + 1) % steps.length][2], base, target));
  }
});

test('罪人桥往丰饶森林必须经窄岩台分两次跳下', () => {
  const id = 'grace-0a23e785105a6f';
  const link = {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -13.4643};
  const start = [10353.4556, 805.6771, 13855.5881], end = [10358.6522, 792.2128, 13855.8015];
  const cue = '朝东南短跳约 1.7 米到低约 2.1 米的窄岩台。站稳后转向东偏北，再跳约 4.4 米到低约 11.4 米的岩坡。';
  checkPassageStep(id, 0, link, cue, start, end);
  assert.throws(() => checkPassageStep(id, 0, link, '从崖顶直接跳到岩坡。', start, end));
  assert.throws(() => checkPassageStep(id, 0, {...link, reverse: true}, cue, start, end));
});

test('Jagged Peak requires all three spiritsprings / 登上尖刺山须骑灵马借三股气流', () => {
  const from = 'grace_gravesite_plain_jagged_peak_jagged_peak_mountainside';
  const to = 'grace_gravesite_plain_jagged_peak_jagged_peak_summit';
  const cue = '借第一股灵魂气流跳向南偏西，走上层岩道。借第二股气流跳到龙尸旁，向东走。借第三股气流向东南跳，落在岩沿内侧。';
  const conditions = ['从中段到山顶须骑乘灵马托雷特，依次借三股灵魂气流登山。'];
  const before = {routeId: 'walk-372225838642a2', part: 0, point: 115};
  const after = {routeId: 'walk-dade05eed9cf9c', part: 0, point: 27};
  const book = {pairs: {}, waypoints: {edges: [], directions: [[from, to, cue, conditions, {before, after}]]}};
  checkJaggedAscent(book);
  for (const change of [
    row => { row[2] = cue.replace('第二股气流', '碎石坡'); },
    row => { row[3] = []; },
    row => { row[4].before.point--; },
    row => { row[4].after.point++; },
  ]) {
    const copy = structuredClone(book);
    change(copy.waypoints.directions[0]);
    assert.throws(() => checkJaggedAscent(copy), assert.AssertionError);
  }
  book.waypoints.directions.push([to, from]);
  assert.throws(() => checkJaggedAscent(book), assert.AssertionError);
});

test('The wheel and the sewer lift have one-way approaches / 水车上行和下水道下行均按单向登记', () => {
  const district = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_';
  for (const [check, from, to, id, notice] of [
    [checkAcademyAscent, 'grace_church_of_cuckoo', 'grace_schoolhouse_classroom', 'grace-47ea92e25e735d',
      '穿过墓地，过桥后沿右侧小径上坡，乘大水车东侧的踏板。仅收录上行走法。尚未实走。'],
    [checkSewerDescent, district + 'underground_roadside', district + 'forsaken_depths', 'grace-969c9339276453',
      '从地栅缺口下去，绕过铁栅门。沿途有单向落差，顺长梯到活壶房间，乘升降机下行。尚未实走。'],
  ]) {
    const book = {
      pairs: {[from]: {[to]: id}}, waypoints: {directions: [], edges: []},
      restrictions: {gates: {}, returns: {}}, notices: {[id]: notice},
    };
    check(book);
    assert.throws(() => check({...book, notices: {[id]: '可以往返'}}), assert.AssertionError);
    book.pairs[to] = {[from]: id};
    assert.throws(() => check(book), assert.AssertionError);
  }
});

test('Only the cemetery ledge is reversible / 仅墓地小径的石沿允许折返', () => {
  for (const [id, index, kind, reverse, point, cue] of [
    ['grace-47ea92e25e735d', 0, 'native_transfer', true, [1.3287, -.3579, .0737], '朝东跨到约 1.3 米外的小径。'],
    ['grace-47ea92e25e735d', 1, 'event_lift', false, [-8.4435, 31.3038, -8.4053],
      '等上行踏板靠近时向西跳，随踏板上升约 31 米，移向西南角。'],
    ['grace-969c9339276453', 8, 'native_transfer', false, [.7521, -1.1841, -3.7267],
      '向南偏东瞄准前方约 3.8 米、低约 1.2 米的管顶，助跑起跳。'],
    ['grace-969c9339276453', 15, 'event_lift', false, [4.3676, -140.2929, 9.3065],
      '拉动拉杆呼梯，停稳后走到中央，下行约 140 米。'],
  ]) {
    const link = {kind, forward: true, reverse, rise: point[1], meters: 0};
    const check = (edge, text) => checkPassageStep(id, index, edge, text, [0, 0, 0], point);
    check(link, cue);
    assert.throws(() => check({...link, reverse: !reverse}, cue), assert.AssertionError);
    assert.throws(() => check({...link, meters: Math.abs(link.rise)}, cue), assert.AssertionError);
    assert.throws(() => check(link, '沿原路返回'), assert.AssertionError);
  }
});

test('The guide distinguishes the jump from the turn after landing / 下水道管顶的起跳方向和落地后转向须分开标明', () => {
  const steps = Array.from({length: 61}, () => []);
  const gaps = [2, 6, 10, 15, 20, 22, 24, 35, 38, 42, 44, 47, 49, 53, 56, 58].map((index, i) => {
    const detail = '落脚点' + i;
    steps[index] = [i, 1, 0, '', detail, '', '', '衔接'];
    return {detail};
  });
  for (const i of [2, 5]) gaps[i].mechanism = {kind: 'sewerDoor'};
  steps[10][6] = '另一侧推不开时从地栅缺口进来。';
  steps[22][6] = '走到铁栅门时，请退到短梯旁，向南找双扇门。';
  steps[38][3] = '从木台跳向南偏东的管顶';
  steps[38][5] = '沿管顶向西南上坡，再转向东南。';
  const walk = {id: 'grace-969c9339276453', guide: {steps, length: 951, relief: 190}, receipt: {gaps}};
  checkSewerSteps(walk);
  for (const change of [
    w => { w.guide.steps[38][3] = '从木台跳向西南的管顶'; },
    w => { w.guide.steps[38][5] = '继续向南偏东走。'; },
    w => { w.receipt.gaps[2].mechanism.kind = 'gate'; },
    w => { w.guide.steps[22][6] = '直接通过铁栅门。'; },
  ]) {
    const copy = structuredClone(walk);
    change(copy);
    assert.throws(() => checkSewerSteps(copy), assert.AssertionError);
  }
});

test('The wheel adds elevation without adding walking distance / 水车上升计入高差，步行距离保持不变', () => {
  const steps = Array.from({length: 17}, () => []);
  steps[2] = [0, 1, 0, '', '跨到小径', '向东北下坡，穿过墓地。', '', '衔接'];
  steps[13] = [1, 1, 0, '', '乘大水车上行', '', '', '衔接'];
  const walk = {
    id: 'grace-47ea92e25e735d', guide: {steps, length: 309, relief: 54},
    receipt: {gaps: [{detail: steps[2][4]}, {detail: steps[13][4]}]},
  };
  checkAcademySteps(walk);
  for (const override of [{length: 340}, {relief: 23}]) {
    assert.throws(() => checkAcademySteps({...walk, guide: {...walk.guide, ...override}}), assert.AssertionError);
  }
});

test('Both returns need independent traces / 学院和下水道的返程都使用独立轨迹', () => {
  const church = 'grace_church_of_cuckoo', school = 'grace_schoolhouse_classroom';
  const prefix = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_';
  const road = prefix + 'underground_roadside', depths = prefix + 'forsaken_depths';
  const up = 'grace-47ea92e25e735d', back = 'grace-9c80130937db58';
  const down = 'grace-969c9339276453', climb = 'grace-fc2ff4404555e1';
  const book = {
    pairs: {[church]: {[school]: up}, [school]: {[church]: back}, [road]: {[depths]: down}, [depths]: {[road]: climb}},
    restrictions: {gates: {}, returns: {}}, waypoints: {edges: [], directions: []},
    notices: {
      [up]: '从墓地过桥，沿右侧小径找大水车东侧踏板。返程在水车西侧乘下行踏板，到下层墓地换乘。尚未实走。',
      [back]: '从水车西侧乘下行踏板到下层墓地，换乘东侧上行踏板，在中层岩沿离开，返回教堂。尚未实走。',
      [down]: '从地栅缺口下去，绕过铁栅门。注意单向落差，沿长梯到活壶房间乘升降机下行。尚未实走。',
      [climb]: '乘升降机到活壶房间，从破口下方穿过管道铁门，爬长梯，从木台内侧推开双扇门，回到地底大道旁。尚未实走。',
    },
  };
  checkAcademyAndSewerReturns(book);
  for (const change of [
    b => { b.pairs[school][church] = up; },
    b => { delete b.pairs[depths][road]; },
    b => { b.restrictions.returns[down] = 951; },
    b => { b.waypoints.directions.push([school, church]); },
    b => { b.notices[up] += '仅收录上行走法。'; },
    b => { b.notices[back] = b.notices[up]; },
    b => { b.notices[climb] = b.notices[down]; },
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkAcademyAndSewerReturns(copy), assert.AssertionError);
  }
});

test('Leave the Promenade after defeating Loretta / 击败罗蕾塔后才能从圣树城大舞台返回圣树镇', () => {
  const stage = 'grace_haligtree_promenade', town = 'grace_haligtree_town';
  const id = 'grace-4b67dd93f95474';
  const book = {
    pairs: {[stage]: {[town]: id}},
    restrictions: {gates: {[id]: ['flag:15000850']}, returns: {}},
    waypoints: {edges: [], directions: []},
    notices: {[id]: '击败罗蕾塔后，若有雾墙，请等入侵结束。到捷径升降机下层乘梯返回圣树镇。尚未实走。'},
  };
  checkHaligtreeLift(book);
  for (const change of [
    b => { delete b.restrictions.gates[id]; },
    b => { b.restrictions.gates[id] = ['flag:15000623']; },
    b => { b.pairs[town] = {[stage]: id}; },
    b => { b.notices[id] = b.notices[id].replace('请等入侵结束', '直接穿过'); },
  ]) {
    const copy = structuredClone(book);
    change(copy);
    assert.throws(() => checkHaligtreeLift(copy), assert.AssertionError);
  }
});

test('Ride up from the lower landing / 从下层乘捷径升降机上行，步行距离不含乘梯高度', () => {
  const walk = returnWalk('grace-4b67dd93f95474', 197, 9, [
    [5, 'event_lift', 66.0409, [94.3269, 437.6107, 215.9125], [87.366, 503.6516, 216.6512],
      '若平台不在下层，拉动井口北侧的拉杆。走到平台中央，乘升降机上行约 66 米。'],
  ]);
  walk.guide.relief = 72;
  walk.guide.steps[2][5] = '请等入侵结束、雾墙消失后再走。';
  walk.guide.steps[6][4] = '先往北走约 2 米，再向西走，沿路转向西北。';
  checkHaligtreeLiftSteps(walk);
  for (const change of [
    g => { g.length += 66; },
    g => { g.relief = 6; },
    g => { g.steps[2][5] = '直接穿过战场。'; },
    g => { g.steps[6][4] = '先往南走。'; },
  ]) {
    const copy = structuredClone(walk);
    change(copy.guide);
    assert.throws(() => checkHaligtreeLiftSteps(copy), assert.AssertionError);
  }
});

test('Guard both doors on the climb back / 取物后从两座梯子返回都须核对战场进度', () => {
  const stage = 'grace_haligtree_promenade', room = 'grace_elphael_prayer_room';
  const down = 'grace-1f9814d6a947cf', up = 'grace-5c990878357744', flag = 'flag:15000850';
  const gates = {[down]: [flag], [up]: [flag]}, thresholds = {}, pickups = new Map();
  const book = {
    pairs: {[stage]: {[room]: down}, [room]: {[stage]: up}},
    routes: {[down]: [stage, room, 221, 185], [up]: [room, stage, 220, 185]},
    restrictions: {gates, thresholds, returns: {}, oneWay: []},
    waypoints: {edges: [], directions: []},
    notices: {
      [down]: '击败罗蕾塔后，从北侧沿长梯爬下高塔，乘升降机下楼后过桥。若有雾墙，请等入侵结束。尚未实走。',
      [up]: '击败罗蕾塔后，过桥进塔，乘升降机上楼，沿长梯爬到塔顶。若有雾墙，请等入侵结束。尚未实走。',
    },
  };
  const north = ['walk-1d15334f6330ef', 'walk-bb6b4c456f1e8b'];
  const south = [
    'walk-000d0faa9bff2b', 'walk-1bc79031bc9f16', 'walk-50a3cdbc637d9c', 'walk-53608ac3514962',
    'walk-6741c7d5917bfc', 'walk-6b9ea67f15e54d', 'walk-7eb768360b46bd', 'walk-d076c684b68e5a',
    'walk-e3badb173da58d', 'walk-e9a5133d468013', 'walk-fe3305fdd8a134', 'walk-ff598494416d1e',
  ];
  for (const id of [...north, ...south]) {
    gates[id] = [flag];
    thresholds[id] = north.includes(id) ? [[flag, 2, 3], [flag, 3, 2]] : [[flag, 15, 16], [flag, 16, 15]];
    const links = [{kind: 'ladder', rise: north.includes(id) ? -49.4481 : 8.2776, meters: 0, forward: true, reverse: true}];
    const parts = [{floor: 'm15_00_00_00'}, {floor: 'm15_00_00_00'}];
    pickups.set(id, {origin: stage, returnClimb: true, proof: {canDepart: true, links, parts}});
  }
  checkPrayerRoomPassages(book);
  checkPromenadeLadders(pickups);
  for (const id of [down, up]) {
    const copy = structuredClone(book);
    delete copy.restrictions.gates[id];
    assert.throws(() => checkPrayerRoomPassages(copy), assert.AssertionError);
  }
  for (const id of pickups.keys()) {
    const copy = structuredClone(book);
    copy.restrictions.thresholds[id].pop();
    assert.throws(() => checkPrayerRoomPassages(copy), assert.AssertionError);
    const modified = structuredClone(pickups);
    modified.get(id).proof.links[0].reverse = false;
    assert.throws(() => checkPromenadeLadders(modified), assert.AssertionError);
  }
});

test('Use the correct landing and lever / 祈祷室往返按方向核对长梯、站台和召梯拉杆', () => {
  const top = [162.3699, 410.0115, 357.3423], foot = [161.6489, 360.5634, 358.0353];
  const upper = [152.0389, 360.4763, 362.1247], lower = [147.314, 249.991, 373.1046];
  const down = returnWalk('grace-1f9814d6a947cf', 221, 13, [
    [5, 'ladder', -49.4481, top, foot, '在梯顶等攀爬提示，向下约 49.45 米。'],
    [8, 'event_lift', -110.4853, upper, lower, '升降机离这里约 6 米。平台不在本层时拉动旁边的拉杆。'],
  ]);
  const up = returnWalk('grace-5c990878357744', 220, 13, [
    [3, 'event_lift', 110.4853, lower, upper, '升降机离这里约 7 米。平台不在本层时拉动旁边的拉杆。'],
    [6, 'ladder', 49.4481, foot, top, '在梯底等攀爬提示，向上约 49.45 米。'],
  ]);
  for (const walk of [down, up]) {
    walk.guide.relief = 185;
    const isDown = walk === down, steps = walk.guide.steps;
    const anchors = isDown ? [[0, 2, 8, 10, 11, 16], [0, 1, 4], [0, 6, 11, 15]]
      : [[0, 3, 8, 14], [0, 2, 4], [0, 5, 7, 9, 14, 16]];
    let at = 0;
    for (const [part, points] of anchors.entries()) {
      for (const point of points) steps[at++].splice(0, 2, part, point);
    }
    const ladder = isDown ? 5 : 6, lift = isDown ? 8 : 3;
    steps[ladder][4] = isDown ? '按攀爬提示下行约 49 米。' : '沿长梯往上爬约 49 米。';
    steps[ladder][5] = isDown ? '到梯脚后往西南走。' : '到塔顶后往东上坡。';
    steps[ladder][6] = isDown ? '未出现攀爬提示时请退回塔顶。' : '未出现攀爬提示时请退回梯脚。';
    steps[lift][4] = isDown ? '平台停稳后从南侧登梯，踩中央踏板下降约 110 米。' : '用拉杆召回，停稳后往南登梯，踩中央踏板上行约 110 米。';
    steps[lift][6] = isDown ? '在井口东南侧找拉杆。' : '在井口西北侧找拉杆，停稳再登梯。';
    for (const i of isDown ? [1, 9] : [2, 10]) steps[i][5] = '若有联机雾墙，请等入侵结束。';
    steps.at(-1)[3] = isDown ? '抵达「祈祷室」' : '抵达「圣树城大舞台」';
    checkPrayerRoomSteps(walk);
    for (const change of [
      g => { g.length += 110; },
      g => { g.steps[ladder][1]--; },
      g => { g.steps[ladder][4] = '原路返回'; },
      g => { g.steps[lift][6] = '在井口正北侧找拉杆。'; },
      g => { g.steps[isDown ? 1 : 10][5] = '直接穿过联机雾墙。'; },
    ]) {
      const copy = structuredClone(walk);
      change(copy.guide);
      assert.throws(() => checkPrayerRoomSteps(copy), assert.AssertionError);
    }
  }
});

test('Change paddles in the lower cemetery / 在下层墓地从西侧下行踏板换到东侧上行踏板', () => {
  const walk = returnWalk('grace-9c80130937db58', 402, 20, [
    [3, 'event_lift', -79.8688, [79.752, 90.3604, -159.3741], [76.3435, 10.4916, -149.8325],
      '下行踏板转平后向北跳，走到西北角找墓碑。'],
    [7, 'event_lift', 41.5158, [116.9201, 14.7977, -145.7783], [119.9488, 56.3135, -148.3114],
      '等上行踏板靠近时向南跳，上升约 42 米，站到靠东的一侧。'],
    [16, 'native_transfer', .3579, [1.4801, 59.6896, -120.2742], [.1514, 60.0475, -120.3479],
      '朝西跳约 1.3 米，落到高约半米的小径。'],
  ], [2]);
  walk.guide.relief = 84;
  const steps = walk.guide.steps;
  steps[2][5] = '在水车西侧面朝北，等下行踏板。';
  steps[6][5] = '在下层墓地东端面朝南，等上行踏板。';
  steps[16][5] = '向西上坡，向北进入教堂。';
  checkAcademyReturnSteps(walk);
  [steps[2][5], steps[6][5]] = [steps[6][5], steps[2][5]];
  assert.throws(() => checkAcademyReturnSteps(walk), assert.AssertionError);
});

test('The return passes below the pipe opening / 从弃置恶兆的底层返程须从管道破口下方经过', () => {
  const walk = returnWalk('grace-fc2ff4404555e1', 238, 14, [
    [1, 'event_lift', 140.2929, [-62.0827, -278.8344, -157.2582], [-66.4503, -138.5415, -166.5647],
      '如果平台在上层，先拉动拉杆呼梯。站到平台中央，上行约 140 米。'],
    [3, 'ladder', 10.0095, [-65.2881, -138.5366, -174.5906], [-64.581, -128.5271, -175.2977],
      '沿梯子爬升约 10 米，在梯顶站稳。'],
    [10, 'ladder', 14.906, [-100.5579, -113.467, -201.8251], [-101.265, -98.561, -201.118],
      '沿贴墙的长梯向上爬约 15 米，留意小恶魔。'],
  ]);
  walk.guide.relief = 181;
  const steps = walk.guide.steps;
  steps[3][5] = '进入东南侧的排水管。';
  steps[5][3] = '从破口下方经过';
  steps[6][4] = '面朝东南，从管道这一侧推开铁门。';
  steps[10][5] = '在木台站稳，沿木板道走向双扇门。';
  steps[11][4] = '往西北走，从内侧推开双扇门。';
  checkSewerReturnSteps(walk);
  for (const [step, column] of [[5, 3], [6, 4], [11, 4]]) {
    const copy = structuredClone(walk);
    copy.guide.steps[step][column] = '原路返回。';
    assert.throws(() => checkSewerReturnSteps(copy), assert.AssertionError);
  }
});

test('Check each exit seam independently / 留水洞窟两条出口各自核对地块边界', () => {
  const link = {kind: 'map_edge', forward: true, reverse: false, meters: 0, rise: 0};
  const seam = [[9984.0073, 237.56, 10517.3038], [9983.9948, 237.56, 10517.403]];
  const id = 'grace-0c1774f7bf6f37', text = '沿路往西走到两段路面的交界处。';
  checkPassageStep(id, 2, link, text, ...seam);
  assert.throws(() => checkPassageStep(id, 2, {...link, reverse: true}, text, ...seam));
  assert.throws(() => checkPassageStep(id, 2, link, text, ...seam.toReversed()));
  assert.throws(() => checkPassageStep('grace-b2f1dd5b92d474', 2, link, text, ...seam));
  const up = {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: 2.9324};
  const jump = [[26.249, 230.9493, -50.679], [20.792, 233.8817, -44.594]];
  const cue = '先往北偏西跳约 2.6 米，再向西北跳约 1.3 米。站稳后往北偏西跳约 2.3 米。';
  checkPassageStep(id, 0, up, cue, ...jump);
  assert.throws(() => checkPassageStep(id, 0, up, '骑马二段跳。' + cue, ...jump));
  assert.throws(() => checkPassageStep(id, 0, up, cue, ...jump.toReversed()));
  assert.throws(() => checkPassageStep('m31_04_00_00', 0, up, cue, ...jump));
});

test('Check gallery descent in both lever positions / 保藏库外廊下楼不经升降机关，跳落只能向下', () => {
  const id = 'grace-f824452adc4a62';
  const from = 'grace_shadow_keep_storehouse_fourth_floor', to = 'grace_shadow_keep_storehouse_first_floor';
  const book = {
    pairs: {[from]: {[to]: id}}, routes: {[id]: [from, to, 448, 40]}, restrictions: {gates: {}, returns: {}},
    notices: {[id]: '北偏东起跳，向右收，下落约 8 米。无法原路跳回，错过回廊可能致命。绕开了巨人标本，尚未实走。'},
    waypoints: {edges: []},
  };
  checkGalleryDirection(book);
  for (const corrupt of [
    q => q.pairs[to] = {[from]: id},
    q => q.restrictions.gates[id] = ['flag:21010500'],
    q => q.restrictions.returns[id] = true,
    q => q.notices[id] = '经标本下楼。',
    q => q.waypoints.edges.push([from, to]),
  ]) {
    const bad = structuredClone(book);
    corrupt(bad);
    assert.throws(() => checkGalleryDirection(bad), assert.AssertionError);
  }
  const link = {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -8.0146};
  const launch = [216.416, 298.0312, 258.1235], landing = [217.9755, 290.0166, 259.8684];
  const text = '绕过矮障碍，离边缘约半米处朝北偏东起跳。跳到半空时向右收，落到东北方约 2.3 米外、低约 8 米的三楼回廊。';
  checkPassageStep(id, 0, link, text, launch, landing);
  assert.throws(() => checkPassageStep(id, 0, link, text, landing, launch));
  assert.throws(() => checkPassageStep(id, 0, {...link, reverse: true}, text, launch, landing));
  assert.throws(() => checkPassageStep(id, 0, link, text.replace('向右收', '向左收'), launch, landing));
});

test('Keep both northbound jumps on the roots / 两次跳跃都须向北侧粗根前进', () => {
  const id = 'grace-a9a48910250f71';
  const start = [-531.6832, 129.0128, -374.3763], end = [-530.468, 128.497, -368.899];
  const link = {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -0.5158};
  const move = '往东北跳约 1.7 米，在南侧两条粗根交叠处站稳。转向正北，跳过约 4.2 米的缺口，落在略低的北侧粗根上。';
  checkPassageStep(id, 0, link, move, start, end);
  assert.throws(() => checkPassageStep(id, 0, link, move, end, start));
  assert.throws(() => checkPassageStep(id, 0, {...link, reverse: true}, move, start, end));
  assert.throws(() => checkPassageStep(id, 0, link, move.replace('正北', '正南'), start, end));
});

test('Land west of the outward takeoff / 返程落在去程起跳点的西侧', () => {
  const id = 'grace-ed0a47a020c148';
  const start = [-530.468, 128.497, -368.899], end = [-534.24, 127.8505, -373.018];
  const wrong = [-531.6832, 129.0128, -374.3763];
  const link = {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -0.6465};
  const move = '转向西南，往低约 0.8 米的树根跳约 4.4 米。站稳后朝南跳约 1.5 米，落到南侧粗根的宽处。';
  checkPassageStep(id, 0, link, move, start, end);
  assert.throws(() => checkPassageStep(id, 0, link, move, start, wrong));
  assert.throws(() => checkPassageStep(id, 0, link, move, end, start));
  assert.throws(() => checkPassageStep(id, 0, {...link, reverse: true}, move, start, end));
  assert.throws(() => checkPassageStep(id, 0, link, move.replace('西南', '正南'), start, end));
});

test('排水通道到城墙内部的下跳保持单向，进出罗蕾塔战场要核对进度', () => {
  const id = 'grace-17343cfb80591c', a = 'grace_elphael_drainage_channel', b = 'grace_elphael_inner_wall';
  const gates = Object.fromEntries(['grace-1f9814d6a947cf', 'grace-5c990878357744',
    'grace-73553e2c99868f', 'grace-aae702f138af12'].map(key => [key, ['flag:15000850']]));
  const book = {
    pairs: {[a]: {[b]: id}}, routes: {[id]: [a, b, 326, 44]},
    notices: {[id]: '短梯。向西跳约 4.2 米，落到低约 6.2 米处。小心坠落，及时解除猩红腐败。尚未实走。'},
    restrictions: {gates, terrain: {}, returns: {}, thresholds: {}},
    waypoints: {edges: [], directions: [[b, a, '西南跳，朝东跳，沿梯子下爬约 5 米。', ['须过猩红腐败池，往下跳两次。']]]},
  };
  checkDrainageReturn(book);
  for (const edit of [
    v => delete v.restrictions.gates['grace-1f9814d6a947cf'],
    v => v.restrictions.gates[id] = ['flag:15000850'],
    v => v.restrictions.returns[id] = true,
    v => v.pairs[b] = {[a]: id},
    v => v.waypoints.edges.push([b, a]),
    v => v.waypoints.directions.pop(),
    v => v.notices[id] = '向东跳。',
  ]) {
    const bad = structuredClone(book);
    edit(bad);
    assert.throws(() => checkDrainageReturn(bad), assert.AssertionError);
  }
  const link = {forward: true, reverse: false, meters: 0, kind: 'stone_steps', rise: -6.2446};
  const inspect = part => checkPassageStep(id, 1, part, '正西，从树根跳约 4.2 米，低约 6.2 米。',
    [55.335, 195.4429, 512.845], [51.168, 189.1983, 512.933]);
  inspect(link);
  assert.throws(() => inspect({...link, reverse: true}), assert.AssertionError);
});

test('往穆斯废墟只准沿东崖逐级跳下，上山仍须骑马并解封', () => {
  const id = 'grace-4f1686ef0381bf', a = 'grace_scadu_altus_main_scaduview_cross', b = 'grace_scadu_altus_moorth_ruins';
  const x = 'grace_shadow_keep_scadutree_base', y = 'grace_shadow_keep_tree_worship_sanctum';
  const f = 'grace-ca49b071e8892d', r = 'grace-25f5074b715623';
  const book = {
    ridgeWalk: true, pairs: {[a]: {[b]: id}, [x]: {[y]: f}, [y]: {[x]: r}}, routes: {[id]: [a, b, 667, 111]},
    notices: {[id]: '在东侧山脊下马，沿两根石柱分三次跳下。跳偏可能摔死。尚未实走。回程用灵魂气流。'},
    restrictions: {gates: {[f]: ['flag:2050480800'], [r]: ['flag:2050480800']}, returns: {}, terrain: {}, thresholds: {}},
    waypoints: {edges: [], directions: [[b, a, '向东绕上岩台，往南打破石堆。骑灵马跳上南侧高地。',
      ['须能骑乘灵马，并已打破封印灵魂气流的石堆。'], {
        before: {part: 0, point: 92, routeId: 'walk-2974b34055cf1f', anchor: 'a2042f57431ac5d512d00902', join: true},
        after: {part: 0, point: 103, routeId: 'walk-c3030a73c5b925', anchor: '32de4104c6d60fbf8d0f5e18'},
      }]]},
  };
  checkShadowReturns(book);
  for (const edit of [
    v => delete v.ridgeWalk, v => v.pairs[b] = {[a]: id}, v => v.waypoints.edges.push([a, b]),
    v => v.waypoints.directions.push([a, b]), v => v.waypoints.directions[0][3] = [],
    v => v.waypoints.directions[0][4].before.join = false, v => v.waypoints.directions[0][4].after.point = 101,
    v => v.notices[id] = '直接跳下。', v => v.restrictions.returns[id] = true,
  ]) {
    const bad = structuredClone(book);
    edit(bad);
    assert.throws(() => checkShadowReturns(bad), assert.AssertionError);
  }
  const link = {forward: true, reverse: false, meters: 0, kind: 'stone_steps', rise: -29.7851};
  const inspect = gap => checkPassageStep(id, 0, gap, '第一跳朝东偏北，落稳后跳至第二根石柱，再跳至斜坡。',
    [12780.265, 420.1872, 11277.822], [12796.767, 390.4021, 11277.66]);
  inspect(link);
  assert.throws(() => inspect({...link, reverse: true}), assert.AssertionError);
});

test('从幽影亚坛跳入恩希斯城后必须穿过已打开的门，长方平台只能向下跳', () => {
  const id = 'grace-f96d9b042136a3';
  const a = 'grace_scadu_altus_main_scadu_altus_west', b = 'grace_castle_ensis_checkpoint';
  const book = {
    pairs: {[a]: {[b]: id}}, routes: {[id]: [a, b, 486, 45]},
    notices: {[id]: '先打开恩希斯城检查站旁的门。三次单向下跳，跳偏可能摔死。尚未实走。'},
    restrictions: {gates: {[id]: ['flag:2047448500']}, returns: {}, returnVia: {}, terrain: {}, thresholds: {}},
    waypoints: {edges: [], directions: []},
  };
  checkEnsisDescent(book);
  for (const edit of [
    v => delete v.restrictions.gates[id], v => v.restrictions.gates[id] = ['flag:2047448501'],
    v => v.pairs[b] = {[a]: id}, v => v.waypoints.edges.push([a, b]), v => v.waypoints.directions.push([b, a]),
    v => v.notices[id] = '直接进城。', v => v.restrictions.returns[id] = true,
  ]) {
    const bad = structuredClone(book);
    edit(bad);
    assert.throws(() => checkEnsisDescent(bad), assert.AssertionError);
  }
  const link = {forward: true, reverse: false, meters: 0, kind: 'stone_steps', rise: -10.0326};
  const inspect = gap => checkPassageStep(id, 2, gap, '向东南跳约 7.1 米，落在低约 10 米的下层地面。',
    [12309.773, 378.7814, 11429.954], [12315.2019, 368.7488, 11425.4456]);
  inspect(link);
  assert.throws(() => inspect({...link, reverse: true}), assert.AssertionError);
});

test('法洛斯要塞下崖须下马，斜石中转不能逆行', () => {
  const fort = 'grace_fort_faroth', church = 'grace_church_of_plague', id = 'grace-00e9c038271d58';
  const book = {
    routes: {[id]: [fort, church, 460, 96]}, pairs: {[fort]: {[church]: id}, [church]: {}},
    notices: {[id]: '先下马，沿气流东侧分两次跳下。每次落稳后再走。徒步没有气流减伤，跳偏可能摔死。两跳都无法原路返回，路线按地形推算，尚未实走。'},
    restrictions: {gates: {}, returns: {}, returnVia: {}, thresholds: {}, terrain: {}},
    waypoints: {edges: [], directions: []}, crater: {},
  };
  checkFarothDescent(book);
  for (const change of [
    v => v.pairs[church][fort] = id, v => v.routes[id][3]--, v => v.waypoints.directions.push([fort, church]),
    v => v.waypoints.edges.push([church, fort]), v => v.notices[id] = '气流内无伤落地',
    v => v.restrictions.returns[id] = 460, v => v.restrictions.returnVia[id] = [id],
  ]) {
    const bad = structuredClone(book);
    change(bad);
    assert.throws(() => checkFarothDescent(bad), assert.AssertionError);
  }
  const link = {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -19.3513};
  const from = [12963.4917, 229.7996, 10200.3349], to = [12961.1846, 210.4483, 10195.2065];
  const detail = '先下马，在白色气流东侧的崖沿朝西南跳约 4.1 米，落到低约 11.8 米的窄斜石上。在窄斜石上停稳后原地转向南偏东，跳约 3 米，落到低约 7.5 米的岩坡上。';
  checkPassageStep(id, 0, link, detail, from, to);
  assert.throws(() => checkPassageStep(id, 0, {...link, reverse: true}, detail, from, to));
  assert.throws(() => checkPassageStep(id, 0, link, detail.replace('下马', '骑马'), from, to));
  assert.throws(() => checkPassageStep(id, 0, link, detail, to, from));
});

test('大楼梯下行接入教堂，西侧升降机条件保持不变', () => {
  const stair = 'grace_land_of_the_tower_ancient_ruins_of_rauh_ancient_ruins_grand_stairway';
  const church = 'grace_church_of_bud_main_entrance', west = 'grace_rauh_ancient_ruins_west';
  const id = 'grace-e3d2790bfeb800';
  const lift = [west, stair, '格栅前请勿直接跳下。', ['等升降机到站并停稳后再登梯。若拉杆无效，须先从另一端启用升降机。']];
  const book = {
    routes: {[id]: [stair, church, 504, 35]},
    pairs: {[stair]: {[church]: id}, [church]: {[west]: 'grace-02b321b85029a4'}, [west]: {[church]: 'grace-413b50a10ded78'}},
    notices: {[id]: '前两跳无法原路跳回。第三跳须先原地起跳再向前推。跳偏可能坠落，尚未实走。'},
    restrictions: {gates: {}, returns: {}, returnVia: {}, terrain: {}, thresholds: {}},
    waypoints: {edges: [], directions: [lift]}, crater: {},
  };
  checkGrandStairway(book);
  for (const edit of [
    v => v.routes[id][2]++, v => v.pairs[church][stair] = id, v => v.pairs[west][church] = id,
    v => v.notices[id] = '可跳回大楼梯', v => v.waypoints.directions[0][3] = [],
    v => v.waypoints.edges.push([stair, church]), v => v.waypoints.directions.push([church, stair]),
    v => v.restrictions.returns[id] = 504, v => v.restrictions.returnVia[id] = [id],
  ]) {
    const bad = structuredClone(book);
    edit(bad);
    assert.throws(() => checkGrandStairway(bad), assert.AssertionError);
  }
  const link = {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: 1.1458};
  const from = [11456.387, 603.0459, 11749.803], to = [11455.003, 604.1917, 11750.478];
  const detail = '向西偏北先原地起跳，身体升起后再向前推，跳到约 1.5 米外、高约 1.1 米的石沿。';
  checkPassageStep(id, 2, link, detail, from, to);
  assert.throws(() => checkPassageStep(id, 2, {...link, reverse: true}, detail, from, to));
  assert.throws(() => checkPassageStep(id, 2, link, detail.replace('原地', ''), from, to));
  assert.throws(() => checkPassageStep(id, 2, link, detail, to, from));
});

test('Flag the two narrow jumps at takeoff / 在两处狭窄的起跳点提示坠落风险', () => {
  const first = '在斜根末端朝北偏东找粗树根。跳偏可能坠落，落下后无法原路跳回。助跑距离和起跳时机尚未实测。';
  const third = '在坡道南沿向南偏西找短树根。跳偏可能坠落。助跑距离和起跳时机尚未实测。';
  checkForestWarnings(first, third);
  for (const text of ['北偏东', '跳偏可能坠落', '无法原路跳回', '尚未实测']) {
    assert.throws(() => checkForestWarnings(first.replace(text, ''), third), assert.AssertionError);
  }
  for (const text of ['南偏西', '跳偏可能坠落', '尚未实测']) {
    assert.throws(() => checkForestWarnings(first, third.replace(text, '')), assert.AssertionError);
  }
  assert.throws(() => checkForestWarnings(first, third + '无法原路跳回。'), assert.AssertionError);
});

test('深根底层返程沿北侧树根连跳五次，西岸的下落不允许逆行', () => {
  const west = 'grace_deeproot_depths', east = 'grace_deeproot_depths_main_great_waterfall_crest';
  const down = 'grace-b67031dd032c0a', back = 'grace-557c2cc2d3a6a3';
  const book = {
    programVersion: '1.0.0-alpha.123', crater: {},
    routes: {[down]: [east, west, 493, 34], [back]: [west, east, 551, 33]},
    pairs: {[east]: {[west]: down}, [west]: {[east]: back}},
    notices: {
      [down]: '从东岸跳上树根，在西端落到低约 6 米的树根上，无法原路跳回。尚未实走。',
      [back]: '向北偏东跳到低约 10 米的北侧树根。余下四跳可能坠落，第一跳无法原路跳回。尚未实走。',
    },
    restrictions: {gates: {}, returns: {}, returnVia: {}, terrain: {}, thresholds: {}},
    waypoints: {edges: [], directions: []},
  };
  checkRootDirection(book);
  for (const edit of [
    v => v.pairs[west][east] = down, v => v.routes[back][2] = 493,
    v => v.restrictions.returns[down] = 493, v => v.restrictions.gates[back] = ['flag:1'],
    v => v.crater[back] = [down, 493], v => v.waypoints.edges.push([west, east]),
    v => v.waypoints.directions.push([west, east]), v => v.notices[back] = '原路跳回。',
    v => v.programVersion = '1.0.0-alpha.122',
  ]) {
    const bad = structuredClone(book);
    edit(bad);
    assert.throws(() => checkRootDirection(bad), assert.AssertionError);
  }
  const link = {kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -9.7625};
  const takeoff = [-364.882, 77.3882, -594.959], landing = [-362.819, 67.6257, -588.963];
  const detail = '朝北偏东跳约 6.3 米，落到低约 9.8 米的粗树根。';
  checkPassageStep(back, 0, link, detail, takeoff, landing);
  assert.throws(() => checkPassageStep(back, 0, {...link, reverse: true}, detail, takeoff, landing));
  assert.throws(() => checkPassageStep(back, 0, link, detail, landing, takeoff));
});
