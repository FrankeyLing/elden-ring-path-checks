import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const {pickupSpan, readLeg, readTrack} = await import(program('core/dist/journey/index.js'));

async function sample({crossing, canDepart = true, reverse = true} = {}) {
  const points = [[0, 0, 0], [3, 0, 0], [6, 0, 0], [10, 3, 0], [14, 3, 0]];
  const trace = {id: 'walk', origin: 'grace', parts: [{points}], receipt: {gaps: []},
    guide: {levels: ['庭院'], labels: ['赐福', '隐藏墙', '钥匙', '花朵'], steps: [
      [0, 0, 0, '从赐福向东', '去采花。', '', ''],
      [0, 1, 0, '检查岩壁', '敲击岩壁。', '', '', '隐藏墙'],
      [0, 2, 0, '用仓库钥匙开门', '面朝东。', '', '', '用钥匙开门'],
      [0, 4, 0, '采花', '摘下花朵。', '', ''],
    ]}, retrace: {labels: ['出发', '门', '赐福'], steps: [
      [0, 0, 0, '返程向西', '沿路返回。', '', ''],
      [0, 2, 0, '向西', '沿路继续。', '', ''],
      [0, 4, 0, '抵达赐福', '核对名称。', '', ''],
    ]}};
  const links = [];
  if (crossing) {
    const kind = crossing.kind;
    trace.receipt.crossMap = true;
    trace.receipt.gaps.push({reason: kind, detail: '向东过界。'});
    trace.parts[0].frame = {layer: 'M00', point: [500, 300]};
    trace.parts.push({points: [[2, 107, 0], [2, 107, 3]], frame: {layer: 'M01', point: [512, 300]}});
    trace.guide.steps.splice(3, 1, [0, 4, 0, '向东换层', '看清落脚点。', '', '', '衔接'],
      [1, 0, 0, '向北', '沿路走。', '', ''], [1, 1, 0, '采花', '摘下花朵。', '', '']);
    trace.guide.labels.splice(3, 1, '换层', '向北', '花朵');
    links.push({forward: true, reverse: true, meters: 0, rise: 4, offsetY: 100, ...crossing});
    delete trace.retrace;
  }
  const parts = trace.parts.map(({points}, i) => ({floor: 'f' + i, anchors: points.map(() => null), reverse}));
  const edition = {route: async () => trace, connection: async () => ({routeId: trace.id, canDepart, parts, links})};
  return {edition, trace, track: await readTrack(edition, trace.id, trace.origin)};
}

test('the lower cabin stops at the middle ledge before the empty car can be sent down', async () => {
  const trace = {id: 'cabins', origin: 'grace_mountaintops_main_giants_mountaintop_catacombs',
    parts: [{points: [[0, 159.8865, 0], [1, 159.8865, 0]]}, {points: [[1, 79.9331, 0], [2, 79.9331, 0]]},
      {points: [[2, 0, 0], [3, 0, 0]]}],
    receipt: {gaps: [0, 1].map(() => ({reason: 'event_lift', detail: '下行。', mechanism: {kind: 'doubleLift'}}))},
    guide: {levels: ['井口'], labels: ['出发', '乘梯', '换乘', '取物'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '乘梯', '下行。', '', '', '衔接'],
      [1, 1, 0, '换乘', '下行。', '', '', '衔接'], [2, 1, 0, '取物', '', '', '']]}};
  const links = [-79.9534, -79.9331].map(rise => ({kind: 'event_lift', forward: true, reverse: true, meters: 0, rise}));
  const parts = [[null, '9c351f43e1404e435c811e77'], ['47094996d576dd0cd72d70ea', '30d47ffef121f6834423b320'],
    ['1c34093c6614cba7ffcbf303', null]].map(anchors => ({floor: 'm30_18_00_00', reverse: true, anchors}));
  const track = await readTrack({route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links})}, trace.id, trace.origin);
  const back = pickupSpan(track, 5, 0);
  assert.equal(back.guide.length, 3);
  assert.deepEqual(back.links.map(link => link.rise), [79.9331, 79.9534]);
  assert.match(back.receipt.gaps[0].detail, /井底.*拉杆.*中层/);
  assert.match(back.receipt.gaps[1].detail, /中层.*退回石台.*空厢下行.*上层轿厢/);
  assert.deepEqual(pickupSpan(track, 5, 2).receipt.gaps, back.receipt.gaps.slice(0, 1));
  assert.deepEqual(pickupSpan(track, 3, 0).receipt.gaps, back.receipt.gaps.slice(1));
  assert.equal(pickupSpan(track, 0, 5).guide, trace.guide);
  for (const mutate of [t => t.evidence.parts[1].anchors.reverse(), t => t.evidence.links[0].reverse = false,
    t => t.evidence.links[1].reverse = false, t => t.evidence.links[1].rise = -79.9534,
    t => t.evidence.links[1].meters = 80, t => t.evidence.parts.forEach(p => p.floor = 'other')]) {
    const damaged = structuredClone(track);
    mutate(damaged);
    assert.throws(() => pickupSpan(damaged, 5, 0));
  }
});

test('whole spans share the original guide and return instructions without changing the track', async () => {
  const {edition, trace, track} = await sample();
  const before = structuredClone(trace);
  assert.equal(pickupSpan(track, 0, 4).guide, trace.guide);
  const back = pickupSpan(track, 4, 0);
  assert.deepEqual(back.guide, (await readLeg(edition, trace.id, trace.origin, 'site', true)).guide);
  assert.match(back.guide.steps[1][4], /敲一下墙面/);
  assert.deepEqual(trace, before);
});

test('a fork excludes unused endpoints and marks obstacles on the near side of each edge', async () => {
  const {track} = await sample();
  const out = pickupSpan(track, 1, 3), back = pickupSpan(track, 3, 1);
  assert.equal(out.guide.length, 8);
  assert.equal(back.guide.relief, 3);
  assert.deepEqual(back.parts[0].points, out.parts[0].points.toReversed());
  assert.deepEqual(out.guide.labels, ['隐藏墙', '用钥匙开门', '本段终点']);
  assert.deepEqual(back.guide.labels, ['用钥匙开门', '隐藏墙', '本段终点']);
  assert.match(back.guide.steps[0][4], /仓库钥匙/);
  assert.doesNotMatch(JSON.stringify(back.guide), /赐福|采花|朝东/);
  assert.doesNotMatch(JSON.stringify(pickupSpan(track, 0, 1).guide), /隐藏墙|钥匙|采花/);
  assert.match(pickupSpan(track, 4, 3).guide.steps[0][3], /向西/);
});

test('map boundaries keep both frames, reverse height offsets and never repeat outward directions', async () => {
  const {track, trace} = await sample({crossing: {kind: 'map_edge'}});
  const back = pickupSpan(track, 6, 0);
  assert.deepEqual(back.parts.map(p => p.frame), trace.parts.map(p => p.frame).reverse());
  assert.deepEqual(back.guide.steps.filter(s => s[7] === '衔接').map(s => s.slice(0, 2)), [[0, 1]]);
  assert.equal(back.links[0].rise, -4);
  assert.equal(back.links[0].offsetY, -100);
  assert.equal(back.guide.relief, 7);
  assert.doesNotMatch(JSON.stringify(back.receipt), /向东/);
  const crossing = pickupSpan(track, 4, 5);
  assert.equal(crossing.guide.length, 0);
  assert.deepEqual(crossing.guide.steps.map(s => s[1]), [0, 0]);
  assert.equal(crossing.guide.steps[0][3], '向东换层');
  assert.equal(pickupSpan(track, 5, 6).receipt.gaps.length, 0);
});

test('a same-floor step can be taken back with its own landing and no borrowed return', async () => {
  const trace = {id: 'step', origin: 'court',
    parts: [{points: [[0, 0, 0], [1, 0, 0]]}, {points: [[2, 0.5, 0], [3, 0.5, 0]]}],
    receipt: {gaps: [{reason: 'native_transfer', detail: '向东跨步。'}]},
    guide: {levels: ['庭院'], labels: ['出发', '跨步', '花朵'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '向东跨步', '', '', '', '衔接'],
      [1, 1, 0, '采花', '', '', '']]}};
  const link = {kind: 'native_transfer', forward: true, reverse: true, rise: 0.5, meters: 0};
  const parts = trace.parts.map(() => ({floor: 'court', anchors: [null, null], reverse: true}));
  const edition = {route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links: [link]})};
  const track = await readTrack(edition, trace.id, trace.origin);
  const back = pickupSpan(track, 3, 0);
  assert.deepEqual(back.parts[0].points, trace.parts[1].points.toReversed());
  assert.equal(back.links[0].rise, -0.5);
  assert.equal(back.guide.length, 2);
  assert.equal(back.guide.labels.filter(x => x === '短跨步').length, 1);
  assert.doesNotMatch(JSON.stringify(back), /向东|花朵|交界/);
  assert.equal(pickupSpan(track, 2, 1).guide.length, 0);
  assert.equal(link.rise, 0.5);
  parts[0].floor = 'roof';
  assert.throws(() => pickupSpan(track, 3, 0), /pickup return crossing/);
  parts[0].floor = 'court';
  for (const invalid of [{offsetY: 1}, {rise: 1.1}, {meters: 2}, {kind: 'ladder'}, {reverse: false}]) {
    const changed = structuredClone(track);
    Object.assign(changed.evidence.links[0], invalid);
    if (invalid.kind) changed.trace.receipt.gaps[0].reason = invalid.kind;
    assert.throws(() => pickupSpan(changed, 3, 0), /pickup return/);
  }
});

test('reject forbidden approaches only when the selected span actually crosses them', async () => {
  for (const kind of ['native_transfer', 'ladder']) {
    const {track} = await sample({crossing: {kind, reverse: false}});
    assert.throws(() => pickupSpan(track, 5, 4), /pickup return/);
    assert.equal(pickupSpan(track, 6, 5).parts.length, 1);
    assert.equal(pickupSpan(track, 3, 5).links[0].kind, kind);
    track.evidence.links[0].reverse = true;
    assert.throws(() => pickupSpan(track, 6, 0), /pickup return crossing/);
  }
  const {track} = await sample({canDepart: false});
  assert.throws(() => pickupSpan(track, 4, 0), /departure/);
  assert.throws(() => pickupSpan(track, -1, 4), /span/);
  assert.throws(() => pickupSpan(track, 0, 1.5), /span/);
  assert.throws(() => pickupSpan(track, 0, 5), /span/);
  const oneWay = await sample({reverse: false});
  assert.throws(() => pickupSpan(oneWay.track, 3, 2), /pickup return/);
});

test('a return ride reverses station order without adding lift travel to walking distance', async () => {
  for (const kind of ['event_lift', 'paired_lift']) {
    const parts = [0, 8, -4].map(h => ({points: [[0, h, 0], [1, h, 0]]}));
    const links = [8, -12].map(rise => ({kind, forward: true, reverse: true, rise, meters: 0}));
    const trace = {id: 'lift', origin: 'hall', parts, receipt: {gaps: links.map(() => ({reason: kind}))},
      guide: {levels: ['井口'], steps: [[0, 1, 0, '乘升降机', '', '', '', '衔接'],
        [1, 1, 0, '乘升降机', '', '', '', '衔接'], [2, 1, 0, '取物', '', '', '']]}};
    const edition = {route: async () => trace, connection: async () => ({routeId: trace.id, canDepart: true,
      parts: parts.map(() => ({floor: 'hall', anchors: [null, null], reverse: true})), links})};
    const track = await readTrack(edition, trace.id, trace.origin);
    const back = pickupSpan(track, 5, 0);
    assert.deepEqual(back.links.map(l => l.rise), [12, -8]);
    assert.equal(back.guide.length, 3);
    const rides = back.guide.steps.filter(s => s[7] === '衔接');
    assert.deepEqual(rides.map(s => s[3]), ['乘升降机到上层', '乘升降机到下层']);
    assert(rides.every(s => /拉杆/.test(s[4])));
    assert.equal(pickupSpan(track, 2, 1).guide.length, 0);
    for (const change of [{reverse: false}, {meters: 1}, {rise: 2}, {offsetY: 1}]) {
      const changed = structuredClone(track);
      Object.assign(changed.evidence.links[0], change);
      assert.throws(() => pickupSpan(changed, 5, 0), /pickup return/);
      assert.equal(pickupSpan(changed, 5, 2).links.length, 1);
    }
    track.evidence.parts[2].floor = 'roof';
    assert.throws(() => pickupSpan(track, 5, 0), /pickup return crossing/);
  }
});

test('a ladder after a return ride starts at the correct end and keeps its own restriction', async () => {
  const parts = [0, 5, -4].map(h => ({points: [[0, h, 0], [1, h, 0]]}));
  const links = ['ladder', 'event_lift'].map((kind, i) =>
    ({kind, forward: true, reverse: true, rise: i ? -9 : 5, meters: 0}));
  const trace = {id: 'tower', origin: 'hall', parts, receipt: {gaps: links.map(l => ({reason: l.kind}))},
    guide: {levels: ['塔楼'], steps: [[0, 1, 0, '沿梯子向上爬', '', '', '', '衔接'],
      [1, 1, 0, '乘升降机向下', '', '', '', '衔接'], [2, 1, 0, '取物', '', '', '']]}};
  const edition = {route: async () => trace, connection: async () => ({routeId: trace.id, canDepart: true,
    parts: parts.map(() => ({floor: 'hall', anchors: [null, null], reverse: true})), links})};
  const track = await readTrack(edition, trace.id, trace.origin);
  const cues = pickupSpan(track, 5, 0).guide.steps.filter(s => s[7] === '衔接');
  assert.deepEqual(cues.map(s => s[3]), ['乘升降机到上层', '沿梯子向下爬']);
  assert.match(cues[1][4], /梯顶.*攀爬提示.*梯底/);
  links[0].reverse = false;
  assert.throws(() => pickupSpan(track, 5, 0), /pickup return/);
  assert.equal(pickupSpan(track, 5, 2).links.length, 1);
});

test('岩沿返程按跳跃顺序提示方向，第二次跳跃须有独立许可', async () => {
  const links = [{kind: 'native_transfer', forward: true, reverse: true, rise: 0.75, meters: 0},
    {kind: 'stone_steps', forward: true, reverse: true, rise: 1.1, meters: 0}];
  const trace = {id: 'ledge', origin: 'camp', parts: [
    {points: [[4, 0, 0], [3, 0, 0]]}, {points: [[0.2, 0.75, 0], [0.2, 0.75, 1]]},
    {points: [[2.9, 1.85, 1], [4, 1.85, 1]]}],
    receipt: {gaps: links.map(link => ({reason: link.kind}))},
    guide: {levels: ['岩沿'], labels: ['出发', '上跳', '再跳', '花朵'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '上跳', '', '', '', '衔接'],
      [1, 1, 0, '再跳', '', '', '', '衔接'], [2, 1, 0, '采花', '', '', '']]}};
  const parts = trace.parts.map(() => ({floor: 'm60', anchors: [null, null], reverse: true}));
  const track = await readTrack({route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links})}, trace.id, trace.origin);
  const back = pickupSpan(track, 5, 0);
  const turns = back.guide.steps.filter(cue => cue.at(-1) === '衔接');
  assert.deepEqual(turns.map(cue => cue[3]), ['向西跳到下方岩台', '向东跳到下方岩台']);
  assert.deepEqual(turns.map(cue => cue[4]), back.receipt.gaps.map(gap => gap.detail));
  assert.deepEqual(back.links.map(link => link.rise), [-1.1, -0.75]);
  assert.deepEqual(pickupSpan(track, 0, 5).guide, trace.guide);
  for (const invalid of [{reverse: false}, {offsetY: 0.5}, {meters: 2}, {rise: 1.5}]) {
    const changed = structuredClone(track);
    Object.assign(changed.evidence.links[1], invalid);
    assert.throws(() => pickupSpan(changed, 5, 0), /pickup return/);
    assert.equal(pickupSpan(changed, 3, 0).links.length, 1);
  }
});

test('门洞返程要沿地面通过，不能照搬岩台跳跃提示', async () => {
  const trace = {id: 'door', origin: 'grace_limgrave_weeping_peninsula_tombsward_catacombs',
    parts: [{points: [[0, 0, 0], [1, 0, 0]]}, {points: [[1.85, .1274, 0], [4, .1274, 0]]}],
    receipt: {gaps: [{reason: 'stone_steps'}]},
    guide: {levels: ['门洞'], labels: ['出发', '门洞', '花朵'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '向东穿门', '', '', '', '衔接'],
      [1, 1, 0, '采花', '', '', '']]}};
  const parts = trace.parts.map(() => ({floor: 'crypt', anchors: [null, null], reverse: true}));
  const link = {kind: 'stone_steps', forward: true, reverse: true, rise: .1274, meters: 0};
  const track = await readTrack({route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links: [link]})}, trace.id, trace.origin);
  const back = pickupSpan(track, 3, 0);
  const [cue] = back.guide.steps.filter(step => step.at(-1) === '衔接');
  assert.equal(cue[3], '向西穿过门洞');
  assert.match(cue[4], /火焰熄灭/);
  assert.doesNotMatch(cue[4], /跳/);
  assert.equal(back.receipt.gaps[0].detail, cue[4]);
  for (const bad of [{reverse: false}, {rise: .4}, {meters: .1}, {offsetY: 0}]) {
    const changed = structuredClone(track);
    Object.assign(changed.evidence.links[0], bad);
    assert.throws(() => pickupSpan(changed, 3, 0), /pickup return/);
  }
});

test('返回战场时要核实战斗结果并等待雾墙消失', async () => {
  const trace = {id: 'door', origin: 'grace_church_of_bud',
    parts: [{points: [[0, 0, 0], [1, 0, 0]]}, {points: [[1.85, .0211, 0], [4, .0211, 0]]}],
    receipt: {gaps: [{reason: 'encounter_gate'}]},
    guide: {levels: ['门洞'], labels: ['出发', '门洞', '花朵'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '向东穿门', '', '', '', '衔接'],
      [1, 1, 0, '采花', '', '', '']]}};
  const parts = trace.parts.map(() => ({floor: 'm61', anchors: [null, null], reverse: true}));
  const link = {kind: 'encounter_gate', forward: true, reverse: true, rise: .0211, meters: 0};
  const track = await readTrack({route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links: [link]})}, trace.id, trace.origin);
  const back = pickupSpan(track, 3, 0);
  const [cue] = back.guide.steps.filter(step => step.at(-1) === '衔接');
  assert.equal(cue[3], '穿过战场入口');
  assert.match(cue[4], /已击败.*雾墙消失/);
  assert.doesNotMatch(cue[4], /跳/);
  assert.equal(back.receipt.gaps[0].detail, cue[4]);
  for (const bad of [{reverse: false}, {rise: .4}, {meters: .1}, {offsetY: 0}]) {
    const changed = structuredClone(track);
    Object.assign(changed.evidence.links[0], bad);
    assert.throws(() => pickupSpan(changed, 3, 0), /pickup return/);
  }
});

test('洞底缓坡返程沿实测点上坡，保留两端的落脚点', async () => {
  const from = [0, 3.3, 0];
  const footholds = Array.from({length: 30}, (_, i) => {
    const n = i + 1, bend = Math.max(0, n - 25);
    return [-.34 * bend, 3.3 - .11 * n, .4 * Math.min(n, 25) + .21 * bend];
  });
  const trace = {id: 'slope', origin: 'cave',
    parts: [{points: [[0, 3.3, -2], from]}, {points: [footholds.at(-1), [-4, 0, 11]]}],
    receipt: {gaps: [{reason: 'stone_steps', footholds}]},
    guide: {levels: ['洞底'], labels: ['出发', '洞口', '花朵'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '向北下坡', '', '', '', '衔接'],
      [1, 1, 0, '采花', '', '', '']]}};
  const link = {kind: 'stone_steps', forward: true, reverse: true, rise: -3.3, meters: 0};
  const parts = trace.parts.map(() => ({floor: 'm61', anchors: [null, null], reverse: true}));
  const track = await readTrack({route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links: [link]})}, trace.id, trace.origin);
  const expected = [from, ...footholds].toReversed().slice(1);
  for (const [first, last] of [[3, 0], [2, 1]]) {
    const back = pickupSpan(track, first, last);
    const [gap] = back.receipt.gaps;
    assert.deepEqual(gap.footholds, expected);
    assert.match(gap.detail, /沿洞底.*上坡/);
    assert.doesNotMatch(gap.detail, /跳/);
    assert.equal(back.guide.steps.find(cue => cue[7] === '衔接')[4], gap.detail);
  }
  assert.deepEqual(pickupSpan(track, 0, 3).receipt.gaps[0].footholds, footholds);
  for (const invalidate of [
    t => { t.evidence.links[0].reverse = false; },
    t => { t.evidence.parts[1].floor = 'roof'; },
    t => { t.trace.receipt.crossMap = true; },
    t => { t.trace.receipt.gaps[0].footholds.splice(10, 1); },
    t => { t.trace.receipt.gaps[0].footholds[12][1] -= 1; },
    t => { t.trace.receipt.gaps[0].footholds[29] = [-1.7, 0, 11.1]; },
  ]) {
    const changed = structuredClone(track);
    invalidate(changed);
    assert.throws(() => pickupSpan(changed, 3, 0), /pickup return/);
  }
});

test('the Moorth return keeps both jumps, the central stone and the signed ground on both sides', async () => {
  const from = [12505.059, 385.7212, 11206.997], mid = [12506.285, 386.61257664, 11206.18];
  const to = [12507.516, 387.6606, 11206.074];
  const trace = {id: 'moorth', origin: 'grace_scadu_altus_moorth_ruins',
    parts: [{points: [[12504, 385.7, 11207], from]}, {points: [to, [12508.5, 387.66, 11206.2]]}],
    receipt: {gaps: [{reason: 'stone_steps', detail: '经踏石跳上岩台。', footholds: [mid, to]}]},
    guide: {levels: ['岩坡'], labels: ['出发', '踏石', '取物'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '沿踏石登台', '', '', '', '衔接'],
      [1, 1, 0, '取物', '', '', '']]}};
  const link = {kind: 'stone_steps', forward: true, reverse: true, rise: 1.9394, meters: 0};
  const parts = [[null, 'a498c5b9bf58a060f53a2950'], ['9e2c5773a15c35fdad7aca23', null]]
    .map(anchors => ({floor: 'm61', anchors, reverse: true}));
  const track = await readTrack({route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links: [link]})}, trace.id, trace.origin);
  const back = pickupSpan(track, 3, 0);
  assert.deepEqual(back.receipt.gaps[0].footholds, [mid, from]);
  assert.match(back.receipt.gaps[0].detail, /向西跳.*踏石.*向西北跳/);
  assert.equal(back.links[0].rise, -1.9394);
  for (const alter of [
    t => t.trace.receipt.gaps[0].footholds.shift(),
    t => t.trace.receipt.gaps[0].footholds[0][1] += .01,
    t => t.trace.receipt.gaps[0].footholds[1][2] -= .01,
    t => t.evidence.links[0].reverse = false,
    t => t.evidence.links[0].rise += .1,
    t => t.evidence.links[0].rise = .8,
    t => { t.trace.receipt.gaps[0].footholds.shift(); t.evidence.links[0].rise = .8; },
    t => t.evidence.parts[0].anchors[1] = null,
    t => t.evidence.parts[1].anchors[0] = null,
    t => t.trace.origin = 'other',
  ]) {
    const damaged = structuredClone(track);
    alter(damaged);
    assert.throws(() => pickupSpan(damaged, 3, 0));
  }
});

test('a running jump restores both approaches and rejects a missing or misplaced foothold', async () => {
  const points = [[5.9134, 221.3671, -82.8551], [5.8934099, 221.4666711, -82.8850747],
    [6.99185, 221.4882323, -84.61595], [9.10385, 221.4325303, -87.94395],
    [10.2022901, 221.2789538, -89.6748253], [10.0323, 221.2691, -89.5048]];
  const trace = {id: 'fissure', origin: 'grace_liurnia_of_the_lakes_main_stillwater_cave',
    parts: [{points: [[5, 221.4, -82], points[0]]}, {points: [points.at(-1), [11, 221.2, -90]]}],
    receipt: {gaps: [{reason: 'stone_steps', footholds: points.slice(1)}]},
    guide: {levels: ['洞口'], labels: ['出发', '裂缝', '取物'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '助跑起跳', '', '', '', '衔接'],
      [1, 1, 0, '取物', '', '', '']]}};
  const link = {kind: 'stone_steps', forward: true, reverse: true, rise: -.098, meters: 0};
  const parts = [[null, '19d4d496a2578b389b2ddf14'], ['a3f918d7fa93f11364851349', null]]
    .map(anchors => ({floor: 'm31_04_00_00', anchors, reverse: true}));
  const track = await readTrack({route: () => trace, connection: () =>
    ({routeId: trace.id, canDepart: true, parts, links: [link]})}, trace.id, trace.origin);
  const back = pickupSpan(track, 2, 1);
  assert.deepEqual(back.receipt.gaps[0].footholds, points.toReversed().slice(1));
  assert.match(back.receipt.gaps[0].detail, /西北.*助跑约 2 米.*3\.9 米.*向前走约 2 米/);
  assert.deepEqual(pickupSpan(track, 3, 2).receipt.gaps, []);
  for (const mutate of [
    t => t.trace.receipt.gaps[0].footholds.splice(1, 1),
    t => t.trace.receipt.gaps[0].footholds[2][1] += .02,
    t => t.evidence.parts[0].anchors[1] = 'f83b8142bba078c936d46836',
    t => t.evidence.links[0].reverse = false,
  ]) {
    const changed = structuredClone(track);
    mutate(changed);
    assert.throws(() => pickupSpan(changed, 3, 0), /pickup return/);
  }
});

test('Keep the gallery cue only across both ramps / 走完两侧坡道时才提示穿过拱廊', async () => {
  const {trace, track: {evidence}} = await sample();
  const east = 'east-ramp', west = 'west-ramp';
  evidence.parts[0].anchors = [null, east, null, west, null];
  trace.guide.steps = [[0, 0, 0, '向西', '朝拱门前进。', '', ''], [0, 1, 0, '穿过拱廊', '向西偏北走。', '', '', '沿途地标'],
    [0, 3, 0, '上坡', '沿山坡前进。', '', ''], [0, 4, 0, '终点', '抵达目的地。', '', '']];
  trace.retrace.steps = [[0, 0, 0, '下坡', '朝入口前进。', '', ''], [0, 1, 0, '返回东门', '向东偏南走。', '', '', '沿途地标'],
    [0, 3, 0, '上山', '沿山路返回。', '', ''], [0, 4, 0, '赐福', '抵达赐福。', '', '']];
  const book = () => readTrack({route: () => trace, connection: () => evidence}, trace.id, trace.origin);
  const track = await book();
  assert.equal(pickupSpan(track, 1, 3).guide.steps[0][4], '向西偏北走。');
  assert.equal(pickupSpan(track, 3, 1).guide.steps[0][4], '向东偏南走。');
  assert.doesNotMatch(JSON.stringify(pickupSpan(track, 3, 2).guide), /东偏南/);
  const plain = async () => assert.doesNotMatch(JSON.stringify(pickupSpan(await book(), 1, 3).guide), /西偏北/);
  trace.retrace.steps[1].pop();
  await plain();
  trace.retrace.steps[1].push('沿途地标');
  trace.retrace.steps[2][1] = 2;
  await plain();
  trace.retrace.steps[2][1] = 3;
  evidence.canDepart = false;
  await plain();
  evidence.canDepart = true;
  evidence.parts[0].anchors[2] = 'fork';
  assert.doesNotMatch(JSON.stringify(pickupSpan(await book(), 1, 3).guide), /西偏北/);
});

test('Nokron rubble requires the new pair of stances and restores a single jump to the northeast', async () => {
  const from = [832.0273, -583.234, 1216.6516], to = [830.9205, -583.582, 1214.1718];
  const trace = {id: 'rubble', origin: 'grace_nokron_eternal_city',
    parts: [{points: [[833, -583.2, 1217], from]}, {points: [to, [830, -583.582, 1213]]}],
    receipt: {gaps: [{reason: 'stone_steps', detail: '从碎石堆跳到平地。', footholds: [to]}]},
    guide: {levels: ['碎石堆'], labels: ['出发', '跳跃', '取物'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '跳下石沿', '', '', '', '衔接'],
      [1, 1, 0, '取物', '', '', '']]}};
  const link = {kind: 'stone_steps', forward: true, reverse: true, rise: -.348, meters: 0};
  const parts = [[null, '82a46003fbc2045eff5facac'], ['46a15103ea2f548d33bfb3e1', null]]
    .map(anchors => ({floor: 'm12_07_00_00', anchors, reverse: true}));
  const track = await readTrack({route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links: [link]})}, trace.id, trace.origin);
  const back = pickupSpan(track, 3, 0);
  assert.match(back.receipt.gaps[0].detail, /北偏东.*2\.7 米.*碎石堆/);
  assert.deepEqual(back.parts[1].points[0], from);
  assert.equal(back.links[0].rise, .348);
  for (const change of [
    t => t.trace.receipt.gaps[0].footholds.pop(),
    t => t.evidence.parts[0].anchors[1] = 'old',
    t => t.evidence.parts[1].anchors[0] = 'old',
    t => t.evidence.links[0].rise = -.2343,
    t => t.evidence.links[0].reverse = false,
    t => t.trace.parts[0].points[1] = [831.4551, -583.3477, 1217.0015],
  ]) {
    const damaged = structuredClone(track);
    change(damaged);
    assert.throws(() => pickupSpan(damaged, 3, 0));
  }
});

test('the cathedral exit must match the same entrance, latch, floor and landing pair', async () => {
  const trace = {id: 'door', origin: 'grace_scadu_altus_main_cathedral_of_manus_metyr',
    parts: [{points: [[13099.194, 472.0551, 11696.941], [13099.9251, 472.066, 11694.733],
      [13093.043, 472.0164, 11685.983]]},
    {points: [[13092.824, 472.0234, 11683.834], [13097.0374, 472.0414, 11681.1222]]}],
    receipt: {gaps: [{reason: 'switch_door', detail: '下马后推门。', mechanism: {kind: 'opening_side', flag: 2051458560}}]},
    guide: {levels: ['教堂'], labels: ['出发', '推门', '取物'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 2, 0, '下马推门', '', '', '', '衔接'],
      [1, 1, 0, '取物', '', '', '']]}};
  const proof = {routeId: trace.id, canDepart: true, parts: [
    {floor: 'm61', anchors: [null, null, '1df6ae8d059393da09c23764'], reverse: true},
    {floor: 'm61', anchors: ['b563c10d27cda3d4223a10b4', null], reverse: true}],
  links: [{kind: 'switch_door', forward: true, reverse: true, rise: .007, meters: 0}]};
  const track = await readTrack({route: async () => trace, connection: async () => proof}, trace.id, trace.origin);
  assert.deepEqual(pickupSpan(track, 0, 4).guide, trace.guide);
  const back = pickupSpan(track, 4, 0);
  assert.equal(back.links[0].rise, -.007);
  assert.match(back.receipt.gaps[0].detail, /门内.*朝北.*正门/);
  assert.doesNotMatch(JSON.stringify(back.guide), /推门|取物/);
  assert.equal(pickupSpan(track, 4, 3).receipt.gaps.length, 0);
  for (const change of [
    t => t.trace.origin = 'other',
    t => t.trace.receipt.gaps[0].mechanism.flag = 20018540,
    t => t.evidence.parts[1].anchors[0] = 'moved',
    t => t.evidence.parts[0].anchors[2] = 'moved',
    t => t.evidence.parts[1].floor = 'm60',
    t => t.evidence.links[0].reverse = false,
    t => t.evidence.links[0].rise = -.007,
  ]) {
    const bad = structuredClone(track);
    change(bad);
    assert.throws(() => pickupSpan(bad, 4, 0));
  }
});

test('the snow valley jump returns east only across the surveyed pair of banks', async () => {
  const west = [13054.9083, 1602.009, 14562.6507], east = [13057.0879, 1602.0207, 14562.7485];
  const trace = {id: 'snow', origin: 'grace_mountaintops_of_the_giants_ancient_snow_valley_ruins',
    parts: [{points: [[east[0] + 1, east[1], east[2]], east]}, {points: [west, [west[0] - 2, west[1], west[2]]]}],
    receipt: {gaps: [{reason: 'stone_steps', detail: '向西短跳。', footholds: [[...west]]}]},
    guide: {levels: ['谷底'], labels: ['出发', '雪地', '取物'], steps: [
      [0, 0, 0, '从赐福出发', '', '', ''], [0, 1, 0, '向西短跳', '向西短跳。', '', '', '衔接'],
      [1, 1, 0, '取物', '', '', '']]}};
  const parts = [[null, '54251971d63c62eadba9cf84'], ['1a4f6368094215486fe813ef', null]]
    .map(anchors => ({floor: 'm60', reverse: true, anchors}));
  const links = [{kind: 'stone_steps', rise: -.0117, forward: true, reverse: true, meters: 0}];
  const track = await readTrack({route: async () => trace, connection: async () =>
    ({routeId: trace.id, canDepart: true, parts, links})}, trace.id, trace.origin);
  const back = pickupSpan(track, 3, 0);
  assert.equal(back.guide.length, 3);
  assert.equal(back.links[0].rise, .0117);
  assert.match(back.receipt.gaps[0].detail, /面向东方.*2\.2 米.*尚未实走/);
  assert.equal(pickupSpan(track, 2, 1).guide.length, 0);
  assert.equal(pickupSpan(track, 0, 3).guide, trace.guide);
  for (const mutate of [
    t => {t.evidence.parts[0].anchors[1] = 'unverified';},
    t => {t.evidence.parts[1].floor = 'm61';},
    t => {t.evidence.links[0].rise = 0;},
    t => {t.trace.origin = 'another-grace';},
    t => {t.trace.receipt.gaps[0].footholds[0][0] += .01;},
    t => {t.evidence.links[0].reverse = false;},
  ]) {
    const changed = structuredClone(track);
    mutate(changed);
    assert.throws(() => pickupSpan(changed, 3, 0), /pickup return/);
    assert.equal(pickupSpan(changed, 3, 2).guide.length, 2);
  }
});
