import assert from 'node:assert/strict';
import {test} from 'node:test';
import {charoDescent as id, charoMovement, checkCharoDescent, checkCharoSteps} from './卡罗墓地.mjs';

const origin = 'grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave';
const end = 'grace_gravesite_plain_cerulean_coast_finger_ruins_of_rhia';

function rejects(check, original, edits) {
  check(original);
  for (const edit of edits) {
    const copy = structuredClone(original);
    edit(copy);
    assert.throws(() => check(copy), {name: 'AssertionError'});
  }
}

test('The two drops cannot be used to climb back to Charo / 两次跳落不能倒作返回卡罗墓地的上行路线', () => {
  const book = {
    routes: {[id]: [origin, end, 961, 94]},
    pairs: {[origin]: {[end]: id}},
    notices: {[id]: '下马跳到岩台，向东走到第二个起跳点。跳偏可能摔死，无法原路返回。尚未实走。'},
    restrictions: {oneWay: [], gates: {}, thresholds: {}, returns: {}, returnVia: {}, terrain: {}, sharedPaths: {}},
    crater: {}, alternatives: {},
  };
  rejects(checkCharoDescent, book, [
    b => b.pairs[end] = {[origin]: id},
    b => b.restrictions.returns[id] = origin,
    b => b.restrictions.returnVia[id] = ['walk-00000000000000'],
    b => b.restrictions.gates[id] = ['session:solo-play'],
    b => b.notices[id] = '可以骑马返回。',
    b => b.routes[id][3] = 50,
  ]);
});

test('Rhia uses two landings and the walk between them / 通往利亚指头遗迹的指引保留两处落点和岩台步行段', () => {
  const steps = Array.from({length: 35}, () => []);
  const warning = '跳偏可能摔死，无法原路返回。';
  const labels = Array(35).fill('');
  labels.splice(9, 4, '墓地南侧崖沿', '崖壁中段的岩台', '岩台东端', '崖脚斜坡');
  steps[9] = [0, 41, 0, '跳到岩台', '下马向南偏西跳约 8.1 米，落到低约 12.9 米的岩台。', '', warning, '衔接'];
  steps[10] = [1, 0, 2, '沿岩台向东下行', '向东走约 10 米，下降约 5 米。', '在岩台东端面向东南。'];
  steps[11] = [1, 1, 2, '跳到斜坡', '从岩台东端向东南跳约 5.8 米，落到低约 10.9 米的斜坡。', '', warning, '衔接'];
  steps[12] = [2, 0, 6];
  steps[34] = [2, 68, 5, '抵达利亚指头遗迹'];
  const parts = [42, 2, 69].map(count => ({points: Array(count).fill(null)}));
  parts[0].points[41] = [12446.05, 77.9878, 9810.91];
  parts[1].points = [[12443.47, 65.0775, 9803.262], [12452.47, 60.1243, 9804.284]];
  parts[2].points[0] = [12455.5745, 49.2547, 9799.3601];
  const gaps = [9, 11].map((mark, i) => ({
    reason: 'stone_steps', detail: steps[mark][4], footholds: [[...parts[i + 1].points[0]]],
  }));
  const walk = {id, origin, receipt: {gaps}, parts, guide: {length: 961, relief: 94, labels, steps}};
  rejects(checkCharoSteps, walk, [
    w => w.parts[1].points.reverse(),
    w => w.parts[1].points[1] = w.parts[1].points[0],
    w => w.receipt.gaps[1].footholds[0][1] += 0.001,
    w => w.guide.steps[9][4] = w.receipt.gaps[0].detail = '直接下到坡底。',
    w => w.guide.steps[10].push('衔接'),
    w => w.guide.steps[11][1] = 0,
    w => w.guide.steps[12][0] = 1,
    w => w.guide.steps[9][6] = '跳下即可。',
  ]);
  for (const [i, [kind, delta]] of charoMovement.steps.entries()) {
    const from = parts[i].points.at(-1), to = parts[i + 1].points[0];
    assert.equal(kind, gaps[i].reason);
    assert.deepEqual(delta, to.map((value, j) => Math.round((value - from[j]) * 10000)));
  }
});
