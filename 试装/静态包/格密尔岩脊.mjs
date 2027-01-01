import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';
import {pickupSpan, readTrack} from '@elden-ring-path/program/journey';

export const ridgeDescent = 'grace-66132bd47bb5d5';
const origin = 'grace_altus_plateau_mt_gelmir_craftsman_s_shack';
const end = 'grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite';
const trails = [
  ['walk-727316b08e5c8f', origin, 'site-da468e7b84dd1f89ecf8', 426, 22,
    '903f43008840aaf0bab0452a6dd6b42e85fa5370baaf5b30ab154ec4ce4ea745'],
  ['walk-b2d6f35f5b7123', end, 'site-04c98e042207f42187b4', 351, 45,
    '568825fbe2d6970fbb2852d398e694bdc15d0f2a384ea0253b1e72de235ce6ca'],
];
export const ridgeMovement = {
  floor: 'm60', continuousRelief: true, verifyGuide: checkRidgeSteps,
  steps: [['stone_steps', [94979, -112591, 19560],
    /下马.*东偏南跳约 1\.4 米.*高约 1 米.*岩脊.*向东跳约 3\.3 米.*东北偏东.*跳约 5\.5 米.*低约 12\.1 米/]],
};

function unrestricted(id, rules) {
  assert(!rules.oneWay.includes(id), id);
  for (const name of ['gates', 'thresholds', 'returns', 'returnVia', 'terrain'])
    assert(!Object.hasOwn(rules[name], id), id);
}

export function checkRidge({routes, pairs, restrictions, notices, crater, alternatives}) {
  const id = ridgeDescent;
  assert.deepEqual(routes[id], [origin, end, 803, 58]);
  assert.equal(pairs[origin]?.[end], id);
  assert.notEqual(pairs[end]?.[origin], id);
  assert.match(notices[id], /下马.*岩脊.*向东.*东北偏东.*低约 12 米.*无法原路返回.*跳偏可能摔死.*尚未实走/);
  assert(!Object.hasOwn(crater, id) && !Object.hasOwn(alternatives, id));
  unrestricted(id, restrictions);
  for (const [trail, from] of trails) {
    unrestricted(trail, restrictions);
    assert(!restrictions.sharedPaths[from]?.keys.includes(trail), trail);
  }
}

export function checkRidgeSteps({id, origin: start, guide, parts, receipt}) {
  assert.equal(id, ridgeDescent);
  assert.equal(start, origin);
  assert.deepEqual([guide.length, guide.relief, guide.steps.length], [803, 58, 31]);
  assert.deepEqual(parts.map(p => p.points.length), [81, 61]);
  assert.deepEqual(guide.steps.flatMap((s, i) => s.at(-1) === '衔接' ? [i] : []), [16]);
  assert.deepEqual(guide.labels.slice(16, 18), ['崖边岩脊', '崖下岩坡']);
  const step = guide.steps[16];
  assert.deepEqual(step.slice(0, 2), [0, 80]);
  assert.deepEqual(guide.steps[17].slice(0, 2), [1, 0]);
  assert.deepEqual(parts[0].points.at(-1), [9652.234, 912.9365, 13693.2439]);
  assert.equal(receipt.gaps.length, 1);
  const [gap] = receipt.gaps;
  assert.equal(gap.reason, 'stone_steps');
  assert.deepEqual(gap.footholds, [
    [9653.5106, 913.9844, 13692.8059],
    [9656.8214, 913.8003, 13692.7224],
    [9661.7319, 901.6774, 13695.1999],
  ]);
  assert.deepEqual(parts[1].points[0], gap.footholds.at(-1));
  assert.equal(step[4], gap.detail);
  assert.match(step[4], ridgeMovement.steps[0][2]);
  assert.match(step[5], /落稳.*最后一跳无法原路返回.*跳偏可能摔死/);
  assert.match(step[6], /看不清落脚处.*停下/);
  assert.equal(guide.steps.at(-1)[3], '抵达格密尔火山（第１休息站）');
}

// Each approach must still follow the issued trail exactly, including the reversed final section.
// 两端都须逐点沿用已发布的步道，终点一侧须按原步道的返程方向核对。
export async function checkRidgeApproaches(edition, catalog, rules, trace) {
  const route = trace ?? (await readTrack(edition, ridgeDescent, origin)).trace;
  checkRidgeSteps(route);
  for (const [i, [id, from, site, meters, count, hash]] of trails.entries()) {
    const sites = catalog.sources.flatMap(s => s.sites.filter(p => p.access.routeId === id));
    assert.equal(sites.length, 1, id);
    assert.equal(sites[0].siteId, site);
    assert.deepEqual(sites[0].access, {level: 'walk', routeId: id, origin: from, meters});
    unrestricted(id, rules);
    assert(!rules.sharedPaths[from]?.keys.includes(id), id);
    const track = await readTrack(edition, id, from);
    const {trace: old, evidence} = track;
    assert.equal(await digest(Buffer.from(JSON.stringify([old, evidence]))), hash, id);
    assert(evidence.canDepart && evidence.parts.length === 1 && evidence.parts[0].reverse, id);
    assert.deepEqual(old.receipt.gaps, []);
    const expected = route.parts[i].points;
    const span = pickupSpan(track, i ? count - 1 : 0, i ? 0 : count - 1);
    assert.equal(span.parts.length, 1);
    assert.deepEqual(span.links, []);
    assert.deepEqual(span.parts[0].points, i ? expected.slice(-count) : expected.slice(0, count), id);
  }
}
