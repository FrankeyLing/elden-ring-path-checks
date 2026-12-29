import assert from 'node:assert/strict';
import {readTrack} from '@elden-ring-path/program/journey';

const area = 'grace_gravesite_plain_cerulean_coast_';
export const rhia = area + 'finger_ruins_of_rhia', cross = area + 'cerulean_coast_cross', shore = area + 'cerulean_coast';
const up = 'grace-0295ad94e541f4', down = 'grace-a66cc8430dc676';

// Round each continuous track before adding it. Jumps and the detour add no walking metres.
// 每段实线的步行距离分别取整后相加。起跳、落地和绕过凸石的动作都不计里程。
async function checkTrack(edition, id, origin, meters, steps, rises) {
  const {trace, evidence} = await readTrack(edition, id, origin);
  const {parts, guide, receipt} = trace;
  assert.equal(guide.length, meters, id);
  assert.equal(guide.steps.length, steps, id);
  assert.equal(parts.length, rises.length + 1, id);
  assert.equal(evidence.canDepart, false, id);
  assert.equal(evidence.parts.length, parts.length, id);
  assert(evidence.parts.every(part => !part.reverse && part.floor === 'm61'), id);
  const kind = id === up ? 'stone_steps' : 'native_transfer';
  assert.deepEqual(evidence.links.map(l => [l.kind, l.forward, l.reverse, l.rise, l.meters]),
    rises.map(rise => [kind, true, false, rise, 0]), id);
  const actions = guide.steps.filter(row => row[7] === '衔接');
  assert.deepEqual(receipt.gaps.map(g => [g.reason, g.detail]), actions.map(row => [kind, row[4]]), id);
  assert.equal(actions.length, rises.length, id);
  const lengths = [];
  for (const [i, {points, frame}] of parts.entries()) {
    assert.deepEqual(frame, {layer: 'M10', point: [-7168, 16640]}, id);
    let length = 0;
    for (let k = 1; k < points.length; k++) {
      length += Math.hypot(...points[k].map((value, j) => value - points[k - 1][j]));
    }
    lengths.push(Math.round(length));
    if (!i) continue;
    const start = parts[i - 1].points.at(-1), end = points[0];
    assert.equal(Number((end[1] - start[1]).toFixed(4)), rises[i - 1], id);
    assert.deepEqual(actions[i - 1].slice(0, 2), [i - 1, parts[i - 1].points.length - 1], id);
    if (id === up) assert.deepEqual(receipt.gaps[i - 1].footholds.at(-1), end, id);
  }
  assert.deepEqual(lengths, id === up ? [648, 2, 0, 251] : [259, 648], id);
  assert.equal(lengths.reduce((a, b) => a + b), meters, id);
  return trace;
}

export async function checkRhia({edition, book, trip, readTraces}) {
  const {edges, directions, ash} = book.waypoints;
  for (const rows of [edges, directions, ash.directions]) {
    assert(!rows.some(([a, b]) => a === rhia && b === cross), 'Obsolete uphill landmark');
  }
  for (const [from, to, meters, ids] of [
    [rhia, cross, 901, [up]], [cross, rhia, 907, [down]],
    [rhia, shore, 1623, [up, 'grace-1f4a7cadf31cd6']],
    [shore, rhia, 1629, ['grace-e03ca8b042fb32', down]],
  ]) {
    const walk = trip(from, to, 'available', meters);
    assert.deepEqual(walk.gates, []);
    assert.deepEqual(walk.legs.map(leg => leg.id), ids);
    for (const leg of walk.legs) {
      assert.equal(book.pairs[leg.from][leg.to], leg.id);
      assert.equal(leg.kind, 'walk');
    }
  }
  if (!readTraces) return;
  assert.match(book.notices[up], /两次跳上岩台.*站稳.*尚未实走/);
  const climb = await checkTrack(edition, up, rhia, 901, 40, [0.8006, 1.0824, 3.4171]);
  const drop = await checkTrack(edition, down, cross, 907, 32, [-1.8398]);
  assert.deepEqual(climb.parts[0].points[0], drop.parts.at(-1).points.at(-1));
  assert.deepEqual(climb.parts.at(-1).points.at(-1), drop.parts[0].points[0]);
  const heights = climb.parts.flatMap(part => part.points.map(p => p[1]));
  assert.equal(Math.round(Math.max(...heights) - Math.min(...heights)), 61);
  assert.equal(climb.guide.relief, 61);
  assert.equal(book.routes[up][3], 61);

  // The second landing is also the turn. The hiker does not step north before the detour.
  // 第二跳落地后原地转身，不能在绕行前多走一段向北的路。
  const {steps} = climb.guide;
  assert.deepEqual(steps.slice(24, 29).map(row => row[3]),
    ['跳上低岩台', '从接续点向西南前进', '从南端跳上岩沿', '在岩沿上站稳', '从右侧绕过凸石']);
  assert.deepEqual(climb.receipt.gaps.map(g => g.footholds.length), [1, 1, 6]);
  assert.deepEqual(climb.parts[0].points.at(-1), [12456.6999, 34.6684, 9658.2962]);
  assert.deepEqual(climb.parts[1].points, [[12453.7525, 35.469, 9659.0843], [12452.1407, 35.9896, 9658.029]]);
  assert.deepEqual(climb.parts[2].points, Array(2).fill([12451.8825, 37.072, 9656.9468]));
  assert.match(steps[24][4], /西偏北.*跳约 3 米.*高约 0\.8 米/);
  assert.match(steps[26][4], /南偏西.*跳约 1 米.*高约 1 米/);
  assert.match(steps[27][4], /原地向右转.*面朝西/);
  assert.match(steps[28][5], /左转往南绕过凸石.*十字记号/);
  assert.deepEqual(drop.parts[0].points.at(-1), [12448.5831, 38.1674, 9660.1114]);
  assert.deepEqual(drop.parts[1].points[0], [12450.9061, 36.3276, 9661.9365]);
  assert.equal(drop.guide.steps[9][3], '向东北跳到下层岩台');
  assert.match(drop.guide.steps[9][5], /低约 1\.8 米.*利亚指头遗迹/);
}
