import assert from 'node:assert/strict';
import * as journey from '@elden-ring-path/program/journey';
import {classify} from './行程分类.mjs';

const coast = 'grace_limgrave_main_coastal_cave';
const church = 'grace_church_elleh', gate = 'grace_gatefront';
const woods = 'grace_scadu_altus_abyssal_woods_';
const graveyard = woods + 'forsaken_graveyard', trail = woods + 'woodland_trail';
const darklight = 'grace_scadu_altus_main_darklight_catacombs';
const scorpion = 'grace_shadow_realm_scorpion_river_catacombs';
const ravine = 'grace_land_of_the_tower_rauh_base_ravine_north';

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
  function trip(from, to, status, meters) {
    const label = from + ' → ' + to;
    const result = graph.inspect(from, to, budget, world, fulfilled);
    assert.equal(classify(result).status, status, label);
    assert.equal(result.meters, meters, label);
    for (const reverse of [false, true]) {
      const reach = graph.range(reverse ? to : from, reverse, options, world);
      const other = reverse ? from : to;
      assert(reach.complete, label);
      assert.equal(reach.costs.get(other)?.meters, meters, label);
      assert.equal(reach.guided.has(other), status === 'guided', label);
      assert(!reach.conditional.has(other) && !reach.guidedPreview.has(other), label);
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

  const guide = (from, to) => trip(from, to, 'guided').waypoints[0];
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
