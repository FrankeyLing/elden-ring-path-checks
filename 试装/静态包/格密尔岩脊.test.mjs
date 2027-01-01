import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  checkRidge, checkRidgeApproaches, checkRidgeSteps, ridgeDescent as id, ridgeMovement,
} from './格密尔岩脊.mjs';

const origin = 'grace_altus_plateau_mt_gelmir_craftsman_s_shack';
const end = 'grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite';
const east = 'walk-b2d6f35f5b7123';
const west = 'walk-727316b08e5c8f';
const notice = '下马跳上岩脊，向东再跳，转向东北偏东跳到低约 12 米的岩坡。无法原路返回，跳偏可能摔死。尚未实走。';
const restrictions = {
  terrain: {}, gates: {}, thresholds: {}, returns: {}, returnVia: {}, sharedPaths: {}, oneWay: [],
};

function rejects(check, original, edits) {
  check(original);
  for (const edit of edits) {
    const copy = structuredClone(original);
    edit(copy);
    assert.throws(() => check(copy), {name: 'AssertionError'});
  }
}

test('Both Gelmir approaches must remain unrestricted / 岩脊两端复用的步道都须保留原通行条件', () => {
  const book = {
    routes: {[id]: [origin, end, 803, 58]}, pairs: {[origin]: {[end]: id}},
    restrictions, notices: {[id]: notice}, crater: {}, alternatives: {},
  };
  rejects(checkRidge, book, [
    b => b.pairs[end] = {[origin]: id},
    b => b.restrictions.oneWay.push(east),
    b => b.restrictions.gates[west] = ['session:solo-play'],
    b => b.restrictions.returns[east] = ['flag:3045'],
    b => b.restrictions.thresholds[east] = [],
    b => b.restrictions.terrain[west] = 'intact',
    b => b.restrictions.sharedPaths[end] = {keys: [east]},
    b => b.routes[id][3] = 47,
    b => b.notices[id] = '可骑马原路返回。',
  ]);
});

function example() {
  const points = [[9652.234, 912.9365, 13693.2439], [9653.5106, 913.9844, 13692.8059],
    [9656.8214, 913.8003, 13692.7224], [9661.7319, 901.6774, 13695.1999]];
  const detail = '下马，向东偏南跳约 1.4 米，登上高约 1 米的岩脊。向东跳约 3.3 米，再向东北偏东跳约 5.5 米到低约 12.1 米的岩坡。';
  const steps = Array.from({length: 31}, () => []);
  const labels = Array(31).fill('');
  labels.splice(16, 2, '崖边岩脊', '崖下岩坡');
  steps[16] = [0, 80, 2, '跳到岩坡', detail, '落稳再跳，最后一跳无法原路返回，跳偏可能摔死。', '看不清落脚处就停下。', '衔接'];
  steps[17] = [1, 0, 6];
  steps[30] = [1, 60, 3, '抵达格密尔火山（第１休息站）'];
  const parts = [81, 61].map(count => ({points: Array(count).fill(null)}));
  parts[0].points[80] = points[0];
  parts[1].points[0] = [...points[3]];
  const receipt = {gaps: [{reason: 'stone_steps', detail, footholds: points.slice(1)}]};
  return {id, origin, receipt, parts, guide: {length: 803, relief: 58, labels, steps}};
}

test('The measured three jumps retain their order and destinations / 三次跳跃须逐一核对方向和落点', () => {
  const route = example();
  rejects(checkRidgeSteps, route, [
    r => r.receipt.gaps[0].footholds.shift(),
    r => r.receipt.gaps[0].footholds.reverse(),
    r => r.receipt.gaps[0].footholds[1][1] -= 0.001,
    r => r.parts[1].points[0][0] += 0.001,
    r => r.guide.steps[16][1] = 79,
    r => r.guide.steps[16][4] = r.receipt.gaps[0].detail = '从崖边向东直接跳下。',
    r => r.guide.steps[16][5] = '原路返回。',
    r => r.guide.steps[17].push('衔接'),
  ]);
  const [from, to] = [route.parts[0].points.at(-1), route.parts[1].points[0]];
  assert.deepEqual(ridgeMovement.steps[0][1], to.map((v, j) => Math.round((v - from[j]) * 10000)));
});

test('A changed site cannot substitute for the original trail / 不能用别处的站位替代原来路', async () => {
  const site = {siteId: 'site-unknown', access: {level: 'walk', origin, meters: 426, routeId: west}};
  for (const sites of [[], [site], [site, site]]) {
    await assert.rejects(checkRidgeApproaches({}, {sources: [{sites}]}, restrictions, example()),
      {code: 'ERR_ASSERTION'});
  }
});
