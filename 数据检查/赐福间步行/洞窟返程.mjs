import assert from 'node:assert/strict';
import {readTrack, trailStop} from '@elden-ring-path/program/journey';

const coast = 'grace_limgrave_main_coastal_cave', island = 'grace_limgrave_main_church_of_dragon_communion';
const cave = 'grace_mountaintops_main_cave_of_forlorn', inner = 'grace_inner_consecrated_snowfield';
const tomb = 'grace_mountaintops_main_giant_conquering_hero_s_grave', grave = 'grace_giants_gravepost';
const chiefs = ['flag:31150800'], seal = ['flag:1050560570', 'session:solo-play'];

// Both jumps must land on the next recorded section. The intermediate rock is a separate foothold.
// 两次跳跃结束时必须落在下一段实线的起点。中间的岩台单独记作落脚点。
function checkSteps(trace, i, ascending) {
  const {footholds} = trace.receipt.gaps[i];
  assert.equal(footholds.length, 2);
  const [middle, end] = footholds;
  const start = trace.parts[i].points.at(-1);
  assert.deepEqual(end, trace.parts[i + 1].points[0]);
  if (ascending) assert(start[1] < middle[1] && middle[1] < end[1]);
  else assert(start[1] > middle[1] && middle[1] > end[1]);
  return middle;
}

async function checkExit(edition, id, start, meters, relief) {
  const {trace, evidence} = await readTrack(edition, id, start);
  const snow = start === cave;
  assert.equal(trace.guide.length, meters, id);
  assert.equal(trace.guide.steps.length, snow ? 20 : 28, id);
  // The two maps share the same vertical datum. Measure the full track across section boundaries.
  // 洞内外沿用同一高度基准，所以要从全部实线路点中取最高、最低两点。
  const heights = trace.parts.flatMap(part => part.points.map(p => p[1]));
  assert.equal(Math.round(Math.max(...heights) - Math.min(...heights)), snow ? 18 : 56, id);
  assert.equal(trace.guide.relief, snow ? 18 : 56, id);
  assert.equal(relief, trace.guide.relief, id);
  const kinds = snow ? ['stone_steps', 'stone_steps']
    : ['map_edge', 'stone_steps', 'encounter_gate', 'encounter_gate', 'stone_steps'];
  assert.deepEqual(trace.receipt.gaps.map(g => g.reason), kinds, id);
  assert.deepEqual(evidence.links.map(g => g.kind), kinds, id);
  assert(!evidence.canDepart && evidence.links.every(g => g.forward && !g.reverse), id);
  const gaps = trace.receipt.gaps;
  if (snow) {
    assert.deepEqual(checkSteps(trace, 0, true), [-49.61, 1249.9502768862626, 54.915]);
    assert.match(gaps[0].detail, /朝西南.*西侧.*岩台.*向南偏东.*上层通道/);
    assert.match(gaps[1].detail, /封印已经解除.*上行.*雪地/);
  } else {
    checkSteps(trace, 1, false);
    checkSteps(trace, 4, true);
    assert.match(gaps[2].detail, /两名亚人首领.*后门.*大厅/);
    assert.match(gaps[4].detail, /原地起跳.*小平台.*东北.*上层岩道/);
  }
}

export async function checkReturns({edition, book, trip, fulfilled, readTraces}) {
  for (const [from, to, id, meters, required] of [
    [island, coast, 'grace-94cabe8eefedbe', 483, chiefs],
    [coast, island, 'grace-21f89d5e72007a', 469, chiefs],
    [cave, inner, 'grace-b169304db833e3', 478, seal],
    [inner, cave, 'grace-ed75c00aeebb94', 478, seal],
    ['grace_consecrated_snowfield', cave, 'grace-a222aa96b4ab60', 828, seal],
  ]) {
    assert.equal(book.pairs[from][to], id);
    const missing = required.filter(k => !fulfilled.has(k));
    const open = !missing.length;
    const route = trip(from, to, open ? 'available' : 'locked', open ? meters : undefined);
    assert.deepEqual(route.gates, open ? required : missing, id);
    if (open) assert.deepEqual(route.legs.map(leg => leg.id), [id]);
    if (readTraces && (from === cave || from === island)) await checkExit(edition, id, from, meters, book.routes[id][3]);
  }

  // The return joins the path above the two drops, before either one-way link.
  // 返程在两处单向落差上方接回实线，不能沿下行轨迹倒走。
  const climb = trip(tomb, grave, 'guided').waypoints[0];
  const descent = trip(grave, tomb, 'guided').waypoints[0];
  assert.match(climb.requires.join(' '), /墓门已打开.*升降机已启用.*召唤灵马托雷特.*二段跳.*尚未实走/);
  assert.match(climb.directions, /乘升降机上行.*墓门.*联机雾墙.*灵马二段跳.*东岸.*雪坡.*接上实线/);
  assert.match(descent.directions, /单向落差.*西岸.*二段跳.*升降机下行/);
  assert.deepEqual(climb.trails.before, descent.trails.after);
  const top = climb.trails.after, bottom = descent.trails.before;
  assert.equal(top.routeId, bottom.routeId);
  assert.deepEqual([top.part, top.point, bottom.part, bottom.point], [0, 55, 3, 13]);

  if (!readTraces) return;
  const outdoor = await readTrack(edition, 'walk-027e86bc40e26d', grave);
  assert.equal(top.routeId, 'walk-027e86bc40e26d');
  assert.equal(climb.trails.before.routeId, 'walk-7df4a13fa6c612');
  const indoor = await readTrack(edition, climb.trails.before.routeId, tomb);
  assert.equal(trailStop(indoor, climb.trails.before, false).distance.toFixed(2), '10.36');
  assert.equal(trailStop(outdoor, top, true).distance.toFixed(2), '283.35');
  assert.deepEqual(outdoor.evidence.links.map(g => g.reverse), [false, true, false]);
  assert.throws(() => trailStop(outdoor, bottom, true), /trail return/);

  // The route to the outer snowfield must pass through the inner snowfield first.
  // 返回化圣雪原时必须先经过化圣雪原（深处）。
  const onward = trip(cave, 'grace_consecrated_snowfield', 'available', 949, new Set(seal));
  assert.deepEqual(onward.legs.map(leg => leg.id), ['grace-b169304db833e3', 'grace-e79ccd222d9f98']);
}
