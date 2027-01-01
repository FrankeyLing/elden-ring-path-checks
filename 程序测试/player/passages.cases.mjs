import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {gateFor} = await import(program('core/dist/journey/index.js'));
const {academyKey, academyPassage, entranceFor, gapApproach, passagePrompt, routeGrant} = await import(program('player/platform/passages.js'));
const {previewReasons} = await import(program('player/platform/sharing.js'));
const {gateStatus} = await import(program('player/platform/onward.js'));
const {cycle} = await import(program('player/platform/cycle.js'));

test('the lower bridge is a westbound landing and only a preview eastbound / 断桥下层只供东行预览', () => {
  const west = 'grace_rauh_ancient_ruins_west';
  const east = 'grace_rauh_ancient_ruins_east';
  const approach = gapApproach(west, east);
  assert.equal(approach.trail.landmark, '断桥下层');
  assert.match(approach.text, /12 米.*停步/);
  assert.equal(gapApproach(east, west), undefined);
  assert.equal(gapApproach(west, west), undefined);
  assert.equal(gapApproach('other', east), undefined);
});

test('a broken landing cannot be unlocked permanently / 井底的石板不能永久解锁', async () => {
  const id = 'frenzied-flame:floor-intact';
  const bottom = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_frenzied_flame_proscription';
  const boot = () => cycle({items: [], names: [], graces: [{id: bottom, name: '癫火封印'}],
    claims: [], sites: [], mausoleums: []},
    'test', undefined, undefined, true);
  const first = await boot();
  const before = first.store.state.view;
  assert.match(passagePrompt({id: 'flag:35000504'}).reminder, /蒙葛特/);
  assert.match(passagePrompt({id}).reminder, /停在井沿/);
  assert.deepEqual(first.opened(), []);
  assert.equal((await first.change('mechanism', id)).status, 'temporary');
  assert.deepEqual(first.opened(), [id]);
  assert.equal(first.value('mechanism', id), true);
  assert.equal(first.store.state.view, before);
  assert.deepEqual((await boot()).opened(), []);
  await first.change('mechanism', id);
  assert.deepEqual(first.opened(), []);
  first.store.save = async () => ({status: 'saved'});
  await first.change('mechanism', id);
  await first.change('grace', bottom, true);
  assert.equal(first.value('mechanism', id), false);
  await first.change('mechanism', id);
  await first.markGraces([bottom], 'select');
  assert.deepEqual(first.opened(), []);
});

test('the prison stair is checked for each descent / 贝瑞特监牢每次下行前都须确认楼梯完好', async () => {
  const id = 'belurat:first-stairs-intact', origin = 'grace_shadow_realm_belurat_gaol';
  const boot = () => cycle({items: [], names: [], graces: [{id: origin, name: '贝瑞特监牢'}],
    claims: ['reward'], sites: [], mausoleums: []}, 'test', undefined, undefined, true);
  const current = await boot();
  current.store.save = ({after}) => { current.store.state.view = after; };
  current.selectTrip({origin, siteId: 'lower'});
  const before = current.store.state.view;
  assert.match(passagePrompt({id}).reminder, /先补足生命值.*停在断口/);
  assert.equal((await current.change('mechanism', id)).status, 'temporary');
  assert.equal(current.store.state.view, before);
  current.selectTrip({origin, siteId: 'lower'});
  assert.deepEqual(current.opened(), [id]);
  assert.deepEqual((await boot()).opened(), []);
  await current.change('mechanism', id, false);
  assert.deepEqual(current.opened(), []);
  await current.change('mechanism', id);
  current.selectTrip({origin, siteId: 'next'});
  assert.deepEqual(current.opened(), []);
  await current.change('mechanism', id);
  await current.change('claim', 'reward', true);
  assert.deepEqual(current.opened(), []);
  await current.change('mechanism', id);
  await current.change('grace', origin, true);
  assert.deepEqual(current.opened(), []);
});

test('a receipt implies activation only for its cycle and never overwrites a manual switch mark', async () => {
  const flag = 'flag:21010500', claim = 'reward';
  const raised = passagePrompt({id: flag, open: true});
  assert.equal(passagePrompt({id: flag, open: false}).action, '确认已升起标本');
  assert.equal(raised.action, '撤销机关记录');
  assert.match(raised.blocked, /三楼.*四楼.*断开/);
  assert.match(raised.receipt, /珍珠龙徽护符＋３.*护符攻略中撤销/);
  const boot = async (switches = [{flag, claim}]) => {
    const state = await cycle({items: [], names: [], graces: [], claims: [claim], switches, sites: [], mausoleums: []},
      'test', undefined, undefined, true);
    state.store.save = ({after}) => { state.store.state.view = after; };
    return state;
  };
  const current = await boot();
  const check = active => {
    assert.deepEqual(current.opened(), active ? [flag] : []);
    assert.deepEqual(current.marked('mechanism'), current.opened());
  };
  check(false);
  await current.change('claim', claim, true);
  check(true);
  assert.equal(current.value('mechanism', flag), null);
  assert.deepEqual((await boot()).opened(), []);
  await current.undo('edit');
  check(false);
  await current.change('mechanism', flag, true);
  await current.change('claim', claim, true);
  check(true);
  await current.change('claim', claim, false);
  check(true);
  await current.change('mechanism', flag, false);
  check(false);
  await current.undo('edit');
  check(true);
  await assert.rejects(boot([{flag, claim: 'unknown'}]), /Invalid progress switch/);
  await assert.rejects(boot([{flag: 'session:solo-play', claim}]), /Invalid progress switch/);
});

test('arriving in Gael Tunnel clears the fog check / 抵达盖尔坑道后须重新确认联机雾墙', async () => {
  const origin = 'grace_fort_gael_north', destination = 'grace_caelid_gael_tunnel';
  const graces = [{id: origin, name: '盖尔要塞北方'}, {id: destination, name: '盖尔坑道'}];
  const boot = () => cycle({items: [], names: [], graces, claims: [], sites: [], mausoleums: []},
    'test', undefined, undefined, true);
  const view = await boot(), fog = 'session:solo-play';
  view.store.save = async () => ({status: 'saved'});
  view.selectTrip({origin, destination});
  assert.equal((await view.change('mechanism', fog)).status, 'temporary');
  view.selectTrip({origin, destination, section: 2});
  assert.deepEqual(view.opened(), [fog]);
  assert.deepEqual((await boot()).opened(), []);
  await view.markGraces([destination], 'select');
  assert.deepEqual(view.opened(), []);
});

test('the lake crossing expires on both banks / 结晶坑道两端都会清除湖岸临时确认', async () => {
  const lake = 'grace_liurnia_of_the_lakes_main_east_gate_bridge_trestle';
  const mine = 'grace_liurnia_of_the_lakes_main_raya_lucaria_crystal_tunnel';
  const north = 'session:crystal-north', fog = 'session:solo-play';
  const graces = [{id: lake, name: '东门桥的桥柱'}, {id: mine, name: '雷亚卢卡利亚结晶坑道'}];
  const boot = () => cycle({items: [], names: [], graces, claims: [], sites: [], mausoleums: []},
    'test', undefined, undefined, true);
  assert.match(passagePrompt({id: north}).reminder, /灵庙.*北边.*停步/);
  for (const [origin, destination] of [[lake, mine], [mine, lake]]) {
    const view = await boot();
    view.store.save = async () => ({status: 'saved'});
    view.selectTrip({origin, destination});
    const initial = view.store.state.view;
    for (const id of [north, fog]) assert.equal((await view.change('mechanism', id)).status, 'temporary');
    assert.equal(view.store.state.view, initial);
    view.selectTrip({origin, destination, section: 1});
    assert.deepEqual(new Set(view.opened()), new Set([north, fog]));
    assert.deepEqual((await boot()).opened(), []);
    await view.change('mechanism', north);
    assert.deepEqual(view.opened(), [fog]);
    await view.change('mechanism', north);
    await view.markGraces([destination], 'select');
    assert.deepEqual(view.opened(), []);
    await view.change('mechanism', north);
    view.selectTrip({origin: destination, destination: origin});
    assert.deepEqual(view.opened(), []);
  }
});

test('a shared solo check expires at each landing / 到达任一通道的终点后都要重新确认联机状态', async () => {
  const id = 'session:solo-play';
  const graces = [
    {id: 'grace_farum_dragon_temple_lift', name: '龙教堂（升降机前）'},
    {id: 'grace_mountaintops_main_cave_of_forlorn', name: '安身洞窟'},
    {id: 'grace_volcano_manor_main_subterranean_inquisition_chamber', name: '地底拷问所'},
  ];
  const view = await cycle({items: [], names: [], graces, claims: [], sites: [], mausoleums: []},
    'test', undefined, undefined, true);
  view.store.save = async () => ({status: 'saved'});
  assert.doesNotMatch(passagePrompt({id}).reminder, /跳下|拷问所/);
  for (const landing of graces) {
    await view.change('mechanism', id);
    assert.deepEqual(view.opened(), [id]);
    await view.markGraces([landing.id], 'select');
    assert.deepEqual(view.opened(), []);
  }
});

test('direct links isolate temporary checks / 直达链接切换行程后要重新确认临时条件', async () => {
  const id = 'session:solo-play';
  const view = await cycle({items: [], names: [], graces: [], claims: [], sites: [], mausoleums: []},
    'test', undefined, undefined, true);
  for (const [from, to] of [
    [{routeId: 'descent'}, {routeId: 'lift'}],
    [{routeId: 'lift'}, {}],
    [{depart: 'altar', destination: 'lift'}, {depart: 'roof', destination: 'lift'}],
  ]) {
    view.selectTrip(from);
    await view.change('mechanism', id);
    view.selectTrip({...from, section: 2});
    assert.deepEqual(view.opened(), [id]);
    view.selectTrip(to);
    assert.deepEqual(view.opened(), []);
  }
});

test('entrance confirmations describe the actual obstacle / 逐处提示开门或解封', () => {
  for (const [id, hint] of [
    ['flag:18000542', /教学坑一侧.*双扇门/],
    ['flag:11000546', /城寨一楼.*大厅.*庭院.*双扇门/],
    ['flag:18000850', /击败教学首领.*雾门/],
    ['flag:1042368540', /升降机上方的石门/],
    ['flag:13000570', /龙教堂升降机.*两把石剑钥匙/],
    ['flag:1050560570', /安身洞窟.*两把石剑钥匙/],
  ]) {
    const closed = passagePrompt({id, open: false});
    const open = passagePrompt({id, open: true});
    assert.match(closed.text, hint);
    assert.match(open.action, /撤销/);
    assert.equal(closed.text, open.reminder);
  }
});

test('confirmation keeps the original condition / 确认和撤销都保留通行条件原文', () => {
  for (const [id, hint] of [
    ['flag:2051458560', /大教堂.*正门.*赐福/],
    ['flag:124', /教区.*排空/],
    ['flag:330', /烧毁封印树/],
    ['flag:22000800', /击败融泥骑士/],
    ['flag:12020850', /战场封锁.*仿身泪滴/],
    ['flag:1044368540', /宝物室门.*战场/],
  ]) {
    const [gate] = gateStatus([id], new Set());
    assert.match(gate.label, hint);
    const pending = passagePrompt(gate), accepted = passagePrompt({...gate, open: true});
    assert.equal(pending.text, '请核对本周目进度 · ' + gate.label);
    assert.equal(accepted.text, '本周目已确认 · ' + gate.label);
    assert.equal(pending.reminder, pending.text);
    assert.equal(accepted.reminder, pending.text);
    assert.equal(pending.action, '确认已满足条件');
    assert.equal(accepted.action, '撤销确认');
  }
});

test('a descent warning follows its leg through confirmation / 跳落风险在确认前后都跟随对应路段', () => {
  const id = 'session:solo-play';
  const path = [{id: 'before'}, {id: 'down', conditions: [id]}];
  const notices = {before: '无关', down: '请确认落脚处'};
  for (const open of [false, true]) {
    const [gate] = gateStatus([id, id], new Set(open ? [id] : []), path, notices);
    assert.equal(gate.warning, notices.down);
    assert.equal(gate.open, open);
  }
  const ride = entranceFor('grace_scadu_altus_main_behind_the_fort_of_reprimand');
  assert.match(ride.title, /骑灵马/);
  assert.equal(ride.start, 'grace_castle_front');
});

test('temporary passage checks follow a trip without entering cycle history', async () => {
  const id = 'session:solo-play';
  const trip = {origin: 'church', destination: 'prison'};
  const view = await cycle({items: [], names: [], graces: [], claims: [], sites: [], mausoleums: []},
    'test', undefined, undefined, true);
  view.selectTrip(trip);
  await view.change('mechanism', id);
  view.selectTrip({...trip, page: 'march', section: 3});
  assert.deepEqual(view.opened(), [id]);
  assert.deepEqual(view.marked('mechanism'), []);
  assert.match(passagePrompt({id}).reminder, /先结束多人联机/);
  assert.match(passagePrompt({id: 'flag:16008546'}).action, /迎宾厅内侧/);
  view.selectTrip({origin: trip.destination, destination: trip.origin});
  assert.deepEqual(view.opened(), []);
  view.selectTrip(trip);
  assert.equal(view.value('mechanism', id), false);
  await view.change('mechanism', id);
  view.selectTrip({});
  assert.deepEqual(view.opened(), []);
});

test('lift confirmations distinguish a first descent from a lower landing switch', () => {
  for (const [id, action] of [['gelmir:entrance-lift-used', /从入口乘梯下行/], ['flag:10000514', /从下层启动/],
    ['flag:39200514', /从下层启动/], ['flag:11000600', /从下层启动/]]) {
    const closed = passagePrompt({id, label: '升降机', open: false});
    assert.match(closed.action, action);
    assert.equal(closed.reminder, closed.text);
    assert.match(passagePrompt({id, label: '升降机', open: true}).action, /撤销/);
  }
  assert.match(passagePrompt({id: 'leyndell:pre-ash'}).action, /尚未化灰/);
});

test('the Divine Bridge grace leaves the courtyard door and lift unconfirmed / 点亮神授桥不会确认开门或启动升降机', async () => {
  const bridge = 'grace_leyndell_royal_capital_main_divine_bridge';
  const ash = 'grace_leyndell_royal_capital_leyndell_ashen_capital_divine_bridge';
  const preAsh = 'leyndell:pre-ash', door = 'flag:11000546', lift = 'flag:11000600';
  const graces = [bridge, ash].map(id => ({id, name: '神授桥'}));
  const view = await cycle({items: [], names: [], graces, claims: [], sites: [], mausoleums: []},
    'test', undefined, undefined, true);
  view.store.save = ({after}) => { view.store.state.view = after; };
  assert.match(entranceFor(ash).text, /灰城.*升降机.*停用.*归还塔/);
  assert.equal(entranceFor(bridge), undefined);
  assert.match(passagePrompt({id: door}).action, /大厅一侧开门/);
  assert.match(passagePrompt({id: lift}).reminder, /归还塔.*传送.*无法呼梯.*城寨一楼.*停稳/);
  await view.change('grace', bridge, true);
  assert.deepEqual(view.opened(), []);
  for (const id of [preAsh, door, lift]) await view.change('mechanism', id, true);
  view.selectTrip({depart: bridge, destination: 'grace_leyndell_royal_capital_main_fortified_manor_first_floor'});
  const required = [preAsh, door, lift];
  assert.deepEqual(new Set(view.marked('mechanism')), new Set(required));
  for (const id of required) {
    await view.change('mechanism', id, false);
    const gates = gateStatus(required, new Set(view.opened()));
    assert.deepEqual(gates.filter(gate => !gate.open).map(gate => gate.id), [id]);
    await view.change('mechanism', id, true);
  }
});

test('the manor door and the church fog require distinct confirmations', () => {
  for (const [id, label] of [['flag:16008540', '正门'], ['flag:16000850', '神皮贵族']]) {
    const closed = passagePrompt({id});
    assert(closed.action.includes(label));
    assert.equal(closed.text, closed.reminder);
    const open = passagePrompt({id, open: true});
    assert.match(open.action, /撤销/);
    assert.equal(open.reminder, closed.reminder);
  }
});

test('special entrances retain their cost and access after the capital changes', () => {
  assert.match(entranceFor('grace_deep_siofra_well').text, /两把石剑钥匙/);
  const tower = entranceFor('grace_caelid_greyoll_s_dragonbarrow_isolated_divine_tower');
  assert.match(tower.text, /灰城.*归还塔.*神授桥/);
});

test('the selected bridge sets the approach to the isolated tower / 选中的神授桥与传送门轨迹必须配对', () => {
  const tower = 'grace_caelid_greyoll_s_dragonbarrow_isolated_divine_tower';
  const royal = 'grace_leyndell_royal_capital_main_divine_bridge';
  const ash = 'grace_leyndell_royal_capital_leyndell_ashen_capital_divine_bridge';
  const opened = ['leyndell:pre-ash', 'flag:13000800'];
  const before = entranceFor(tower, {from: royal, opened});
  const after = entranceFor(tower, {from: ash});
  assert.equal(before.start, royal);
  assert.equal(after.start, ash);
  assert.deepEqual(before.trail, {routeId: 'walk-7a3d5dc88295dd', part: 0, point: 35,
    anchor: 'a25b69a71ecbc776a80a262c', landmark: '神授桥传送门'});
  assert.deepEqual(after.trail, {routeId: 'walk-9a6b7a47bd5391', part: 0, point: 29,
    anchor: '595663d05fddf42ad0971cc2', landmark: '神授桥传送门'});
  assert.match(before.text, /城寨一楼.*乘升降机上桥/);
  assert.match(after.text, /升降机已经停用.*归还塔/);
  for (const note of [before, after]) assert.match(note.text, /传送到塔外.*玛莲妮亚的大卢恩/);
  assert.equal(entranceFor(tower, {from: 'grace_gatefront', opened}), after);
  assert.equal(entranceFor(tower, {from: royal, isolated: false}), undefined);
  assert.equal(entranceFor(royal, {from: tower, isolated: false}), undefined);
});

test('the Limgrave tower points to the bridge grace and explains the warp and door', () => {
  const tower = entranceFor('grace_limgrave_stormhill_divine_tower_of_limgrave');
  assert.equal(tower.start, 'grace_limgrave_stormhill_limgrave_tower_bridge');
  assert.match(tower.text, /葛瑞克的大卢恩.*断桥.*传送门.*塔外.*推开塔门.*升降机上行/);
  assert.equal(entranceFor(tower.start), undefined);
  assert.match(tower.text, /首次开门需要葛瑞克的大卢恩.*单向传送门/);
  const from = 'grace_limgrave_stormhill_divine_tower_of_limgrave';
  const back = entranceFor(tower.start, {from, isolated: false});
  assert.match(back.text, /只能通往塔外.*已点亮.*游戏地图/);
  assert.equal(entranceFor('grace_gatefront', {from, isolated: false}), undefined);
  assert.equal(entranceFor(tower.start, {from: 'grace_gatefront', isolated: false}), undefined);
  assert.equal(entranceFor(from, {from: tower.start, isolated: true}), tower);
});

test('opening Wyndham Ruins does not clear the Catacombs seal on a shared route', () => {
  const gaps = [
    {mechanism: {kind: 'wyndhamStatue', flag: 30070570, stoneswordKeys: 1}},
    {mechanism: {kind: 'wyndhamSeal', flag: 30070570}},
  ];
  const opened = new Set(['flag:1038520570']);
  const reasons = () => previewReasons({state: 'ready'}, [{trace: {receipt: {gaps}}}], opened);
  assert.deepEqual(reasons(), ['请核对威达姆地下墓地雕像封印是否已打开。']);
  opened.add('flag:30070570');
  assert.deepEqual(reasons(), []);
});

test('a gate cost must not hide a key pickup or a second kind of key', () => {
  const {key} = gateFor({mechanism: {kind: 'stonesword_seal', flag: 18000570, stoneswordKeys: 2}});
  const portal = {itemId: 'item_imbued_sword_key'};
  const cost = '若入口尚未开启，需要两把石剑钥匙。';
  const pickup = '拾取一把石剑钥匙。';
  const hint = '请用一把魔石剑钥匙。';
  const needs = [key, portal];
  const detail = {
    grant: {notice: cost + '避开战车。', equipment: needs, action: cost + pickup,
      requirements: [cost, hint], details: {needs}},
    reward: {action: pickup, needs},
  };
  const {grant, reward} = routeGrant(detail, [key]);
  assert.equal(grant.notice, '避开战车。');
  assert.deepEqual(grant.requirements, [hint]);
  assert.equal(grant.action, pickup);
  assert.equal(reward.action, pickup);
  assert.deepEqual(grant.equipment, [portal]);
  assert.deepEqual(grant.details.needs, [portal]);
  assert.deepEqual(reward.needs, [portal]);
  assert.equal(routeGrant(detail, []).grant.action, cost + pickup);
});

const academy = 'grace_main_academy_gate';
const east = 'grace_liurnia_of_the_lakes_bellum_highway_east_raya_lucaria_gate';
const south = 'grace_liurnia_of_the_lakes_main_south_raya_lucaria_gate';
const outside = {costs: new Map(), conditional: new Set()};
const inside = {costs: new Map([[academy, {meters: 0, transfers: 0}]]), conditional: new Set()};
const library = {costs: new Map(), conditional: new Set([academy])};
const unusedRange = () => assert.fail('a seal beside the selected grace needs no approach search');

test('the two seal landings have distinct directions and use the lake key / 分别核对四个传送落点和湖区钥匙', () => {
  assert.deepEqual(academyKey, {item:'item_academy_glintstone_key', source:'src-4062eb33cec581f99da3'});
  for (const [id, arrive, leave] of [[south, /北偏东.*西北/, /东南.*南偏西/], [east, /南偏东.*西南/, /东北.*西北/]]) {
    const entry = academyPassage(id, academy, outside, inside, unusedRange);
    const exit = academyPassage(academy, id, inside, outside, unusedRange);
    assert.match(entry[0].enter, arrive);
    assert.match(exit[1].leave, leave);
    for (const stage of [...entry, ...exit]) {
      assert.equal(stage.from, stage.to);
      assert.equal(stage.meters, undefined);
    }
  }
  assert.equal(academyPassage('a', 'b', outside, outside, unusedRange), undefined);
  assert.equal(academyPassage('a', 'b', inside, library, unusedRange), undefined);
});

test('a seal only links legs offered in that direction / 封印两侧按行进方向查路', () => {
  const reach = {complete:true, costs:new Map([[east, {meters: 151.8, transfers: 0}]]), conditional:new Set([south]),
    guided:new Set(), guidedPreview:new Set()};
  const call = (from, to, a, b) => academyPassage(from, to, a, b, (id, reverse) => {
    assert.equal(id, 'lake');
    assert.equal(reverse, from === 'library');
    return reach;
  });
  const legs = rows => rows.map(({from, to}) => [from, to]);
  const inbound = call('lake', 'library', outside, library);
  assert.deepEqual(legs(inbound), [['lake',east],['lake',south],[academy,'library']]);
  assert.equal(inbound[0].meters,152);
  assert(inbound[1].conditional);
  reach.costs.clear();
  reach.guided.add(east);
  const outbound = call('library', 'lake', library, outside);
  assert.deepEqual(legs(outbound), [['library',academy],[east,'lake'],[south,'lake']]);
  assert(outbound[1].guided && outbound[1].meters === undefined);
  reach.guided.clear();
  reach.conditional.clear();
  assert.equal(call('library', 'lake', library, outside), undefined);
  reach.guidedPreview.add(south);
  assert.deepEqual(legs(call('library', 'lake', library, outside)), [['library',academy],[south,'lake']]);
  reach.complete=false;
  assert.equal(call('library', 'lake', library, outside), undefined);
});
