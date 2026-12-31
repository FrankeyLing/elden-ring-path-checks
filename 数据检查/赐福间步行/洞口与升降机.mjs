import assert from 'node:assert/strict';
import * as journey from '@elden-ring-path/program/journey';
import {classify} from './行程分类.mjs';
import {hasMixedRoutes} from '../../试装/版本.mjs';
import {checkReturns} from './洞窟返程.mjs';
import {checkRhia} from './海岸岩台.mjs';
import {checkDragonTemple} from './龙教堂.mjs';

const coast = 'grace_limgrave_main_coastal_cave';
const church = 'grace_church_elleh', gate = 'grace_gatefront';
const woods = 'grace_scadu_altus_abyssal_woods_';
const graveyard = woods + 'forsaken_graveyard', trail = woods + 'woodland_trail';
const darklight = 'grace_scadu_altus_main_darklight_catacombs';
const scorpion = 'grace_shadow_realm_scorpion_river_catacombs';
const ravine = 'grace_land_of_the_tower_rauh_base_ravine_north';

// Reload archived progress as well as current progress. An old seal must not reopen the royal city.
// 旧进度可能同时保留两个时期的记录。完成灰城转场后，原入口封印的记录不能再开放旧王城。
async function checkCapital({edition, graph, book, budget, trip}) {
  const ramp = 'grace_altus_plateau_capital_outskirts_capital_rampart';
  const east = 'grace_leyndell_royal_capital_leyndell_ashen_capital_east_capital_rampart';
  const early = 'grace_east_capital_rampart', lands = 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands';
  const ash = book.waypoints.ash;
  const warnings = ['已击败“黑剑”玛利喀斯，王城已化灰。', '请在单人模式下确认城墙入口的封印和雾墙已解除。'];
  const before = 'leyndell:pre-ash', seal = 'flag:1045520500', after = 'flag:13000800';
  for (const flags of [[], [before], [seal], [after], [before, seal, after]]) {
    const progress = new Set(flags);
    const current = graph.forCycle(progress);
    const later = progress.has(after), royal = !later && flags.length > 0;
    for (const id of ash.before) assert.equal(current.unavailable(id), later, id);
    for (const id of ash.after) assert.equal(current.unavailable(id), royal, id);
    assert(!current.unavailable(lands) && !current.unavailable(ramp));
    for (const [a, b, meters] of [[ramp, early, 228], [early, ramp, 229]]) {
      if (later) trip(a, b, 'unlisted', undefined, progress);
      else if (progress.has(seal)) trip(a, b, 'available', meters, progress);
      else assert.deepEqual(trip(a, b, 'locked', undefined, progress).gates, [seal]);
    }
    for (const [from, to] of [[ramp, east], [east, ramp]]) {
      const route = trip(from, to, royal ? 'unlisted' : 'guided', undefined, progress);
      if (!royal) assert.deepEqual(route.waypoints[0].requires, later ? warnings.slice(1) : warnings);
    }
    trip(early, east, 'unlisted', undefined, progress);
    trip(east, early, 'unlisted', undefined, progress);
    // The Forbidden Lands remain open even when a pickup beyond the lifts is hidden.
    // 从禁域出发的跨区取物点要按最后一段的时期筛选，禁域赐福本身始终可选。
    assert.equal(ash.arrivals.length, 5);
    for (const id of ash.arrivals) {
      const target = current.inspect(lands, lands, budget, undefined, progress, id);
      assert.equal(target.state, royal ? 'blocked' : 'available', id);
      const origins = current.walkingRange(lands, true, budget, undefined, progress, id);
      assert(origins.complete && origins.costs.has(lands) === !royal, id);
      if (royal) assert.equal(origins.costs.size + origins.conditional.size, 0, id);
    }
  }
  const mark = ash.directions.find(([from]) => from === ramp)[4].after;
  const track = await journey.readTrack(edition, 'walk-8ca100dd739470', east);
  assert.equal(track.evidence.parts[0].floor, 'm11_05_00_00');
  const turn = journey.trailStop(track, mark, true);
  assert.deepEqual(turn, journey.trailStop(track, mark, false));
  assert.deepEqual(turn.position, [-4.0547, 0.994, 0.7912]);
  assert.equal(Math.round(turn.distance * 100), 12069);
}

// The climb has a landing between two jumps. The inbound descent cannot be played backwards.
// 出洞时两次跳跃之间有一处落脚点。入洞的下坡轨迹不允许倒放。
async function checkClimb(edition, id, from, meters) {
  const {trace, evidence} = await journey.readTrack(edition, id, from);
  assert.equal(trace.guide.length, meters, id);
  const climb = from === coast;
  const sequence = climb ? ['stone_steps', 'map_edge'] : ['map_edge', 'stone_steps'];
  assert.deepEqual(evidence.links.map(link => link.kind), sequence, id);
  assert.deepEqual(trace.receipt.gaps.map(gap => gap.reason), sequence, id);
  const step = evidence.links[climb ? 0 : 1];
  assert(!step.reverse && (climb ? step.rise > 0 : step.rise < 0), id);
  if (!climb) return;
  const [jump, exit] = trace.receipt.gaps;
  assert.equal(jump.footholds.length, 3, id);
  const [foot, middle, top] = jump.footholds;
  assert(foot[1] < middle[1] && middle[1] < top[1], id);
  assert.deepEqual(top, trace.parts[1].points[0], id);
  assert.match(jump.detail, /原地起跳.*中间石阶.*向西南跳.*坡顶/);
  assert.match(exit.detail, /南偏西.*走出洞口.*西部海滩/);
  assert.deepEqual(trace.guide.steps.filter(row => row[7] === '衔接').map(row => row[4]), [jump.detail, exit.detail]);
}

export async function checkExits({edition, graph, book, budget, world, fulfilled}) {
  const options = {budget, preference: 'balanced',
    facts: {version: edition.version.rulesVersion, keys: 0, lit: new Set(), fulfilled}};
  const readTraces = world === undefined && !fulfilled.size;

  // Both pickers must agree with the itinerary. A written crossing has no walking distance.
  // 正选终点、反查起点都要与行程一致。文字指引不计入步行里程。
  function trip(from, to, status, meters, progress, guided = status === 'guided') {
    const label = from + ' → ' + to;
    const network = progress ? graph.forCycle(progress) : graph;
    const query = progress ? {...options, facts: {...options.facts, fulfilled: progress}} : options;
    const result = network.inspect(from, to, budget, world, query.facts.fulfilled);
    assert.equal(classify(result).status, status, label);
    assert.equal(result.meters, meters, label);
    for (const reverse of [false, true]) {
      const reach = network.range(reverse ? to : from, reverse, query, world);
      const other = reverse ? from : to;
      assert(reach.complete, label);
      assert.equal(reach.costs.get(other)?.meters, meters, label);
      assert.equal(reach.guided.has(other), guided, label);
      assert.equal(reach.conditional.has(other), status === 'locked', label);
      assert(!reach.guidedPreview.has(other), label);
    }
    if (status === 'guided') assert.deepEqual(result.waypoints.map(p => p.id), [from, to], label);
    return result;
  }

  for (const [from, to, id, meters] of [
    [church, coast, 'grace-8d37ba9e456fdb', 817], [coast, church, 'grace-3463d8183ecc55', 834],
    [gate, coast, 'grace-b1419ff68bf9db', 1123], [coast, gate, 'grace-dc87b370c1f5d4', 1146],
  ]) {
    const plan = trip(from, to, 'available', meters);
    assert.equal(book.pairs[from][to], id);
    assert.deepEqual(plan.legs.map(leg => leg.id), [id]);
    assert.deepEqual(plan.gates, [], id);
    if (readTraces) await checkClimb(edition, id, from, meters);
  }

  if (hasMixedRoutes(edition.version.programVersion, 122)) {
    const lake = 'grace_liurnia_of_the_lakes_main_east_gate_bridge_trestle';
    const mine = 'grace_liurnia_of_the_lakes_main_raya_lucaria_crystal_tunnel';
    const gates = ['session:crystal-north', 'session:solo-play'];
    for (const [from, to, id] of [[lake, mine, 'grace-a619a21a02629e'], [mine, lake, 'grace-6d095cb9a2a75a']]) {
      const missing = gates.filter(key => !fulfilled.has(key));
      // A complete written route remains in the picker until the measured shortcut opens.
      // 只要实测路线缺少确认，选点列表就会同时保留可用的分段绕行。
      const route = missing.length ? trip(from, to, 'locked', undefined, undefined, true) : trip(from, to, 'available', 489);
      assert.deepEqual(route.gates, missing.length ? missing : gates, id);
      if (!missing.length) assert.deepEqual(route.legs.map(leg => leg.id), [id]);
      else assert(route.waypoints.some(stop => stop.directions), id);
      if (readTraces) {
        for (const key of gates) {
          const locked = graph.inspect(from, to, budget, world, new Set(gates.filter(open => open !== key)));
          assert.equal(locked.state, 'locked', id);
          assert.deepEqual(locked.gates, [key], id);
          assert.equal(locked.meters, undefined, id);
        }
      }
    }
  }
  const guide = (from, to) => trip(from, to, 'guided').waypoints[0];
  if (hasMixedRoutes(edition.version.programVersion, 84)) {
    await checkDragonTemple({edition, book, trip, fulfilled, readTraces});
    // Check walks in one frame, across adjoining floors, and across a shifted origin in both directions.
    // 抽查同图、相邻楼层和跨高度原点的路线。往返禁域时，两次换算的原点差互为相反数。
    if (readTraces) for (const [id, meters, relief, offsets] of [
      ['grace-a66cc8430dc676', 907, 61, [0]],
      ['grace-e0398101157364', 210, 517, [0]],
      ['grace-514e0dd487cf99', 269, 250, [0, 0]],
      ['grace-e2c4e7dd1cc733', 857, 117, [0, 1085.5]],
      ['grace-1a0ed1abcaaef2', 862, 117, [-1085.5, 0]],
    ]) {
      const [origin, , distance, height] = book.routes[id];
      const {trace, evidence} = await journey.readTrack(edition, id, origin);
      assert.deepEqual([distance, height], [meters, relief], id);
      assert.deepEqual([trace.guide.length, trace.guide.relief], [meters, relief], id);
      assert.deepEqual(evidence.links.map(l => l.offsetY ?? 0), offsets, id);
    }
  }
  if (hasMixedRoutes(edition.version.programVersion, 83)) {
    await checkRhia({edition, book, trip, readTraces});
  }
  if (hasMixedRoutes(edition.version.programVersion, 81)) {
    await checkReturns({edition, book, trip, fulfilled, readTraces});
  }
  if (hasMixedRoutes(edition.version.programVersion, 79)) {
    const base = 'grace_shadow_keep_scadutree_base', chapel = 'grace_shadow_keep_tree_worship_sanctum';
    const flag = 'flag:2050480800', open = fulfilled.has(flag);
    for (const [from, to, id] of [[base, chapel, 'grace-ca49b071e8892d'], [chapel, base, 'grace-25f5074b715623']]) {
      const route = trip(from, to, open ? 'available' : 'locked', open ? 125 : undefined);
      assert.deepEqual(route.gates, [flag], id);
      if (open) assert.deepEqual(route.legs.map(leg => leg.id), [id]);
    }
    const cross = 'grace_scadu_altus_main_scaduview_cross', ruins = 'grace_scadu_altus_moorth_ruins';
    const climb = guide(ruins, cross);
    if (hasMixedRoutes(edition.version.programVersion, 120)) {
      const id = 'grace-4f1686ef0381bf';
      const drop = trip(cross, ruins, 'available', 667);
      assert.deepEqual(drop.legs.map(leg => leg.id), [id]);
      assert.deepEqual(drop.gates, []);
      assert.deepEqual(climb.requires, ['须能骑乘灵马，并已打破封印灵魂气流的石堆。']);
      assert.deepEqual([climb.trails.before.point, climb.trails.after.point], [92, 103]);
      if (readTraces) {
        const {trace, evidence} = await journey.readTrack(edition, id, cross);
        assert.equal(trace.guide.steps.length, 24);
        assert.deepEqual(trace.receipt.gaps.map(gap => gap.footholds?.length), [3]);
        assert.deepEqual(evidence.links.map(link => [link.kind, link.forward, link.reverse]), [['stone_steps', true, false]]);
        assert.match(trace.guide.steps[10][4], /第一跳朝东偏北.*第一根石柱.*第二根石柱.*斜坡/);
        assert.match(trace.guide.steps[11][6], /无法原路跳回.*打破封印石堆.*灵马/);
      }
    } else {
      const drop = guide(cross, ruins);
      assert.match(drop.requires[0], /封印石堆.*骑乘灵马.*尚未实走.*请勿跳下/);
      assert.deepEqual(drop.trails.after, climb.trails.before);
      assert.deepEqual([drop.trails.before.point, climb.trails.after.point], [101, 103]);
    }
    if (readTraces) await checkCapital({edition, graph, book, budget, trip});
  }
  const down = guide(graveyard, trail), up = guide(trail, graveyard), through = guide(darklight, trail);
  for (const point of [down, up, through]) {
    assert.match(point.directions, /击败「拷问老者」约里.*两处谏言/);
    assert.match(point.requires.at(-1), /解除战场南门的雾墙.*谷底森林内无法骑乘灵马/);
  }
  assert.match(down.directions, /战场南门.*向南偏西.*长坡下行/);
  assert.match(up.directions, /往北上坡.*往东北.*往北穿过战场南门/);
  assert.match(through.directions, /升降机.*梯子.*击败.*约里.*荒废墓地.*长坡下行/);
  assert.match(through.requires[0], /单向落差.*击败.*约里后才能启用赐福/);
  assert.deepEqual(down.trails, {after: through.trails.after});
  assert.deepEqual(up.trails, {before: down.trails.after});
  trip(trail, darklight, 'unlisted');

  const exit = guide(scorpion, ravine), enter = guide(ravine, scorpion);
  assert.match(exit.requires.join(' '), /墓门已开启.*升降机已启用.*联机雾墙.*结束联机/);
  assert.match(exit.directions, /向西短跳.*南侧的石台.*拉杆.*停稳.*向北短跳上梯.*上升约 35 米.*停稳.*向北短跳到上站.*门槛.*尚未核实/);
  assert.match(enter.requires.join(' '), /停稳.*拉杆无效.*另一端启用升降机.*墓门已开启.*联机雾墙.*结束联机/);
  assert.match(enter.directions, /门槛.*尚未核实.*停稳.*向南短跳上梯.*下降约 35 米.*停稳.*向南短跳到下站/);
  assert.deepEqual(enter.trails, {before: exit.trails.after, after: exit.trails.before});

  if (!readTraces) return;
  // Check both uses of a shared anchor against the recorded route and its return permissions.
  // 同一个接点用于往返时，要逐步核对原轨迹的反向通行许可。
  for (const [origin, stop, id, both] of [
    [trail, down.trails.after, 'walk-6188334625049b', true],
    [darklight, through.trails.before, 'walk-037c5ae302a6fb', false],
    [scorpion, exit.trails.before, 'walk-b5893d87c56c43', true],
    [ravine, exit.trails.after, 'walk-3e5bc1d11477a2', true],
  ]) {
    assert.equal(stop.routeId, id);
    const track = await journey.readTrack(edition, id, origin);
    const anchor = journey.trailStop(track, stop, false);
    if (both) assert.deepEqual(journey.trailStop(track, stop, true), anchor, id);
    else {
      assert(track.evidence.links.some(link => link.kind === 'native_transfer' && link.rise < 0 && !link.reverse));
      assert.throws(() => journey.trailStop(track, stop, true), /trail return/);
    }
  }
}
