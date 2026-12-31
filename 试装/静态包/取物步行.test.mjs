import assert from 'node:assert/strict';
import {test} from 'node:test';
import {digest} from '@elden-ring-path/program/release';
import {approvedPassages, checkTrace} from './玩家内容.mjs';
import {checkPickupChange, checkPickupLanding, reviewPickupSites, verifyPickupProofs} from './取物步行.mjs';
import {alignedLandings, reviewedLandings} from './取物步行基线.mjs';

const hash = value => digest(Buffer.from(JSON.stringify(value)));
const key = 'walk-cliff';
const origin = 'overlook';

test('both cabins require the complete original sequence and distinct anchors at the middle landing', () => {
  const origin = 'grace_mountaintops_main_giants_mountaintop_catacombs';
  const upper = ['paired_lift', -79.9814, '45093225dde45936c7ce20fb', 'd5841592ec8d9f174855f87d'];
  const side = ['paired_lift', -25.2808, 'a175eafb5fd4b9922bd8f5b6', 'aff2d02d7a7bc9989f63ca4f'];
  const first = ['event_lift', -79.9534, '9c351f43e1404e435c811e77', '47094996d576dd0cd72d70ea'];
  const lower = ['event_lift', -79.9331, '30d47ffef121f6834423b320', '1c34093c6614cba7ffcbf303'];
  for (const legs of [[upper], [upper, side], [first, lower]]) {
    const parts = Array.from({length: legs.length + 1}, (_, i) => ({
      floor: 'm30_18_00_00', reverse: true, anchors: [legs[i - 1]?.[3] ?? null, legs[i]?.[2] ?? null],
    }));
    const links = legs.map(([kind, rise]) => ({kind, rise, forward: true, reverse: false, meters: 0}));
    const old = {parts, links, canDepart: true, digest: 'old'};
    const now = {...structuredClone(old), digest: 'new', links: links.map(link => ({...link, reverse: true}))};
    const review = {origin, preserved: true};
    checkPickupChange(key, old, old, review);
    assert.equal(review.returnRide, undefined);
    checkPickupChange(key, now, old, review);
    assert.equal(review.returnRide, true);
    for (const mutate of [
      p => p.links[0].meters = 80,
      p => p.parts[1].anchors[0] = 'wrong', p => p.links.at(-1).rise = -80,
      p => p.parts.at(-1).reverse = false,
    ]) {
      const damaged = structuredClone(now);
      mutate(damaged);
      assert.throws(() => checkPickupChange(key, damaged, old, {origin, preserved: true}));
    }
    if (links.length === 2) {
      const incomplete = structuredClone(now);
      incomplete.links[1].reverse = false;
      assert.throws(() => checkPickupChange(key, incomplete, old, {origin, preserved: true}));
      assert.throws(() => checkPickupChange(key, {...now, links: now.links.toReversed()}, old, {origin, preserved: true}));
    }
    for (const mutate of [p => p.parts[1].anchors[0] = 'wrong', p => p.links[0].rise = -79.97,
      p => p.links[0].kind = 'ladder', p => p.parts.at(-1).floor = 'other']) {
      const pair = structuredClone([now, old]);
      pair.forEach(mutate);
      assert.throws(() => checkPickupChange(key, ...pair, {origin, preserved: true}));
    }
    assert.throws(() => checkPickupChange(key, now, old, {origin: 'other', preserved: true}));
  }
});

test('the flower cave preserves each landing and disallows the unsurveyed reverse', () => {
  const pickup = {origin: 'grace_altus_plateau_main_perfumer_s_grotto', preserved: true, shortLedge: true};
  const parts = Array.from({length: 7}, () => ({floor: 'm31_18_00_00', reverse: true, anchors: ['a', 'b']}));
  const links = [-1.2004, -1.2126, -1.0053, -.8298, -1.0523, -.6895].map((rise, i) => ({
    kind: [2, 3, 5].includes(i) ? 'native_transfer' : 'stone_steps',
    forward: true, reverse: [2, 3, 5].includes(i), rise, meters: 0,
  }));
  const previous = {parts, links, canDepart: true, digest: 'old'};
  const proof = {...structuredClone(previous), digest: 'new', links: links.map(link => ({...link, reverse: false}))};
  checkPickupChange(key, proof, previous, pickup, 225);
  assert.equal(pickup.cave, true);
  assert.throws(() => checkPickupChange(key, proof, previous, pickup, 205));
  for (const mutate of [p => p.links[2].reverse = true, p => p.links[4].rise++,
    p => p.parts[3].anchors.shift(), p => p.links.pop()]) {
    const bad = structuredClone(proof);
    mutate(bad);
    assert.throws(() => checkPickupChange(key, bad, previous, pickup, 225));
  }
});

test('the well gate guards both directions between the waterway and the swamp', async () => {
  const origin = 'grace_belurat_tower_settlement', id = 'walk-well';
  const parts = [
    [...Array(13).fill(null), 'd843c21f419e27795e22717f'],
    ['72d5dfbf46f962df39ae47ac', ...Array(8).fill(null), '9a71dce9e0f437666c4f2156'],
    ['213b666e8d140425b1c0da0a', null],
  ].map(anchors => ({floor: 'm20_00_00_00', reverse: true, anchors}));
  const links = [{kind: 'ladder', rise: -22.3355}, {kind: 'switch_door', rise: 0}]
    .map(link => ({...link, meters: 0, forward: true, reverse: false}));
  const source = {canDepart: true, routeId: id, digest: 'source', parts, links};
  const proof = {...source, digest: 'release', links: links.map(link => ({...link, reverse: true}))};
  const pickup = {origin, proof, preserved: true};
  checkPickupChange(id, proof, source, pickup);
  assert(pickup.wellDoor);
  for (const changed of [{...source, canDepart: false}, {...source, parts: [...parts].reverse()},
    {...source, links: [...links].reverse()}, {...source, links: proof.links}]) {
    assert.throws(() => checkPickupChange(id, proof, changed, pickup));
  }
  assert.throws(() => checkPickupChange(id, source, source, pickup));
  const gate = 'flag:20008562';
  const check = moves => verifyPickupProofs(new Map([[id, pickup]]), new Map([[id, {origin}]]), {wellDoors: 1},
    {thresholds: {[id]: moves}, gates: {[id]: [gate]}, terrain: {}, returns: {}, oneWay: []});
  await assert.rejects(check([[gate, 23, 24]]), /walk-well/);
  await assert.rejects(check([[gate, 13, 14], [gate, 14, 13]]), /walk-well/);
  await assert.rejects(check([[gate, 23, 24], [gate, 24, 23]]), /surveyed well roster/);
});

test('the cathedral exit keeps both door anchors and changes only the direction permission', () => {
  const id = 'walk-16a4fa37bcd699';
  const pickup = {origin: 'grace_scadu_altus_main_cathedral_of_manus_metyr', preserved: true};
  const parts = ['1df6ae8d059393da09c23764', 'b563c10d27cda3d4223a10b4']
    .map(anchor => ({floor: 'm61', reverse: true, anchors: [anchor]}));
  const entry = {kind: 'switch_door', forward: true, reverse: false, rise: .007, meters: 0};
  const proof = {canDepart: true, parts, links: [entry], digest: 'entry'};
  checkPickupChange(id, proof, proof, pickup);
  for (const bad of [{...proof, parts: [...parts].reverse()}, {...proof, links: [{...entry, reverse: true}]},
    {...proof, links: [{...entry, kind: 'map_edge'}]}, {...proof, canDepart: false}]) {
    assert.throws(() => checkPickupChange(id, bad, bad, pickup));
  }
  assert.throws(() => checkPickupChange(id, proof, proof, {...pickup, origin: 'other'}));
  const current = {...proof, parts: [{...parts[0], anchors: [null, null, ...parts[0].anchors]}, parts[1]]};
  const open = {...current, links: [{...entry, reverse: true}]};
  assert(!pickup.cathedralExit);
  checkPickupChange(id, open, current, pickup);
  assert.equal(pickup.cathedralExit, true);
  for (const bad of [{...open, canDepart: false}, {...open, links: [{...open.links[0], forward: false}]},
    {...open, parts: [{...current.parts[0], anchors: [null, null, 'moved']}, parts[1]]},
    {...open, parts: [current.parts[0], {...parts[1], floor: 'm60'}]}]) {
    assert.throws(() => checkPickupChange(id, bad, current, pickup));
  }
  assert.throws(() => checkPickupChange(id, open, proof, pickup));
  assert.throws(() => checkPickupChange(id, open, open, pickup));
});

test('the pickup review cannot be applied to an older release', () => {
  const current = {programVersion: '1.0.0-alpha.31', toolVersion: '1.0.0-alpha.30'};
  const previous = {programVersion: '1.0.0-alpha.30', toolVersion: '1.0.0-alpha.29'};
  assert.deepEqual(approvedPassages(current), approvedPassages(previous));
  assert.throws(() => approvedPassages({...previous, toolVersion: current.toolVersion}));
  assert.throws(() => approvedPassages({...current, toolVersion: previous.toolVersion}));
});

test('two pickup sites can share a route only under the reviewed source and origin', async () => {
  function catalog(level, meters) {
    const sites = ['east', 'west'].map(siteId => ({siteId, position: {layer: 'M00'},
      access: {level, meters, routeId: key, origin}}));
    return {sources: [{sourceId: 'ore', sites}]};
  }
  const original = catalog('recorded', 7);
  const current = catalog('walk', 6);
  const row = ['ore', key, origin, 6];
  const review = {sites: 2, routes: 1, bindings: await hash({east: row, west: row})};
  const routes = new Map();
  assert.deepEqual(await reviewPickupSites(current, original, review, routes), original);
  assert.deepEqual(routes.get(key), {origin, meters: 6});
  assert.deepEqual(current, catalog('walk', 6));
  for (const mutate of [
    sites => sites.pop(),
    sites => sites[1].access.origin = 'valley',
    sites => sites[0].access.level = 'recorded',
    sites => sites[1].access.meters++,
    sites => sites[0].position.layer = 'M10',
    sites => sites[0].access.survey = 'private',
    sites => sites[0].siteId = 'west',
  ]) {
    const changed = structuredClone(current);
    mutate(changed.sources[0].sites);
    await assert.rejects(reviewPickupSites(changed, original, review, new Map()));
  }
});

test('火山官邸的十二条改道须各自核对取物点和新里程，即使多条路线等长', async () => {
  const manor = 'grace_volcano_manor_entrance';
  // Five routes end at 125 metres. Match each pickup by identity before comparing distances.
  // 五条路线都是 125 米，须先按编号区分取物点，再逐项核对里程。
  const distances = [[66, 82], [56, 125], [56, 125], [55, 56], [62, 77], [26, 163],
    [42, 147], [62, 76], [56, 125], [57, 125], [65, 81], [56, 125]];
  const catalog = column => ({sources: [{sourceId: 'manor', sites: distances.map((row, i) => ({
    siteId: 'site-' + i, position: {layer: 'M00'},
    access: {level: 'walk', origin: manor, routeId: 'walk-' + i, meters: row[column]},
  }))}]});
  const before = catalog(0), current = catalog(1);
  const bindings = Object.fromEntries(distances.map(([, meters], i) =>
    ['site-' + i, ['manor', 'walk-' + i, manor, meters]]).sort(([a], [b]) => a.localeCompare(b)));
  const review = {sites: 12, routes: 12, rerouted: 12, bindings: await hash(bindings)};
  const pickups = new Map();
  assert.deepEqual(await reviewPickupSites(current, before, review, pickups), before);
  assert.deepEqual(current, catalog(1));
  for (const [i, [, meters]] of distances.entries()) {
    assert.deepEqual(pickups.get('walk-' + i), {origin: manor, meters, rerouted: true});
  }
  for (const mutate of [
    sites => sites[1].access.routeId = sites[2].access.routeId,
    sites => sites[2].access.origin = 'another-grace',
    sites => sites[3].access.meters = distances[3][0],
    sites => sites[5].access.meters++,
  ]) {
    const changed = structuredClone(current);
    mutate(changed.sources[0].sites);
    await assert.rejects(reviewPickupSites(changed, before, review, new Map()));
  }
  await assert.rejects(reviewPickupSites(current, before, {...review, rerouted: 11}, new Map()), /rerouted pickups/);
});

test('绕过封墙后，去程与返程都须覆盖新路线，保留两端站位及双向许可', () => {
  const manor = 'grace_volcano_manor_entrance';
  const path = (length, labels) => ({length, labels, steps: labels.map((name, i) => [0, i, 0, name])});
  const walk = {
    id: key, origin: manor, receipt: {gaps: []},
    parts: [{points: [[0, 0, 0], [0, 0, 2], [3, 0, 2], [3, 0, 0]]}],
    guide: {...path(7, ['赐福', '向东', '向南', '取物点']), levels: [0], relief: 0},
    retrace: path(7, ['起点', '向西', '向南', '赐福']),
  };
  const source = {
    id: key, origin: manor, receipt: {gaps: []},
    parts: [{points: [[0, 0, 0], [3, 0, 0]], faces: [['n16_00_00_00.hkx', 1]]}],
    guide: path(3, ['赐福', '取物点']), retrace: path(3, ['起点', '赐福']),
  };
  const proof = {routeId: key, canDepart: true, links: [],
    parts: [{floor: 'm16_00_00_00', reverse: true, anchors: ['start', 'west', 'east', 'end']}]};
  const approval = {origin: manor, meters: 7, rerouted: true, proof};
  const check = row => checkTrace(row.walk, row.source, {}, row.approval);
  const row = {walk, source, approval};
  assert.deepEqual(check(row), {rebuilt: 1, jumps: 0, seams: 0});
  for (const mutate of [
    r => delete r.approval.rerouted,
    r => delete r.source.retrace,
    r => r.source.receipt.gaps.push({reason: 'map_edge'}),
    r => r.walk.retrace = r.source.retrace,
    r => r.walk.retrace.length = 3,
    r => r.walk.retrace.labels.pop(),
    r => r.walk.retrace.labels = '甲乙丙丁',
    r => r.walk.retrace.steps[0][1] = 1,
    r => r.walk.retrace.steps[1][0] = 1,
    r => r.walk.retrace.steps[1][1] = 1.5,
    r => r.walk.retrace.steps[2][1] = 1,
    r => r.walk.retrace.steps[2][1] = 0,
    r => r.walk.retrace.steps.at(-1)[1] = 2,
    r => r.walk.retrace.extra = true,
    r => r.walk.parts[0].points[0][0] += .01,
    r => r.walk.parts[0].points.at(-1)[2] += .01,
    r => r.approval.proof.canDepart = false,
    r => r.approval.proof.parts[0].reverse = false,
    r => r.approval.proof.parts[0].anchors.pop(),
    r => r.approval.proof.parts[0].floor = 'm60',
  ]) {
    const changed = structuredClone(row);
    mutate(changed);
    assert.throws(() => check(changed), String(mutate));
  }
});

function fixture(kind) {
  const jump = kind === 'native_transfer';
  const detail = jump ? '向下跳到岩台。' : '沿石路走。';
  const gap = {reason: kind, detail};
  const y = jump ? -2 : 0;
  const parts = [{points: [[0, 0, 0], [3, 0, 0]]}, {points: [[3.03, y, 0], [6, y, 0]]}];
  const guide = {steps: [[0, 0], [0, 1, 0, '向东', detail, '衔接'], [1, 0], [1, 1]],
    labels: ['台前', '路口', '石路', '终点'], levels: [0, 1], length: 6, relief: -y || 0};
  const walk = {id: key, origin, parts, guide, receipt: {gaps: [gap]}};
  const source = structuredClone(walk);
  for (const p of source.parts) p.faces = [['n60_10_10_00.hkx', 2]];
  source.parts[0].points[1][0] = 2.95;
  const proof = {routeId: key, digest: 'new', canDepart: true,
    parts: parts.map(() => ({floor: 'm60', anchors: ['a', 'b'], reverse: true})),
    links: [{kind, rise: y, reverse: !jump, forward: true, meters: 0}]};
  return {walk, source, approval: {origin, meters: 6, proof}};
}

test('移送罪人之路的指引须从新站位量到向西转弯处', () => {
  const row = fixture('map_edge');
  const {walk, source, approval} = row;
  walk.origin = source.origin = approval.origin = 'grace_altus_plateau_mt_gelmir_road_of_iniquity';
  source.receipt.gaps[0].detail = '转向北沿坡走约 9 米。';
  const detail = '往西走到平缓的岩面，转向北沿坡走约 10 米。接近前方的岩壁时向西拐。';
  walk.receipt.gaps[0].detail = walk.guide.steps[1][4] = detail;
  walk.parts[1].points = [[2.9793, .0286, .0483], [3, 0, 10], [1, 0, 10]];
  source.parts[1].points[1] = [1, 0, 10];
  walk.guide.steps[3][1] = 2;
  approval.proof.parts[1].anchors.push('c');
  approval.proof.links[0].rise = .0286;
  walk.guide.length = approval.meters = 15;
  const check = r => checkTrace(r.walk, r.source, {}, r.approval);
  assert.deepEqual(check(row), {rebuilt: 1, jumps: 0, seams: 1});
  for (const mutate of [
    r => r.walk.parts[1].points[0][0] += .001,
    r => r.walk.parts[1].points[1][2] *= -1,
    r => r.walk.parts[1].points[2][0] = r.source.parts[1].points[1][0] = 5,
    r => r.walk.guide.steps[1][4] = r.walk.receipt.gaps[0].detail = r.source.receipt.gaps[0].detail,
  ]) {
    const changed = structuredClone(row);
    mutate(changed);
    assert.throws(() => check(changed));
  }
});

test('城前镇的取物路线须保留向东下跳的落脚点和单向提示', () => {
  const row = fixture('native_transfer');
  const {walk, source, approval} = row;
  walk.origin = source.origin = approval.origin = 'grace_castle_front';
  for (const part of source.parts) part.faces = [['n61_48_43_00.hkx', 8]];
  for (const p of approval.proof.parts) p.floor = 'm61';
  approval.proof.links[0].rise = -10.9966;
  walk.parts[1].points = [[5.1565, -10.9966, -.0893], [8.1565, -10.9966, -.0893]];
  source.parts[1].points[1] = [...walk.parts[1].points[1]];
  walk.guide.relief = 11;
  const detail = '面向东看下方约 11 米的岩台，助跑后朝东跳。';
  walk.receipt.gaps[0].detail = detail;
  walk.guide.steps[1] = [0, 1, 0, '跳下', detail, '落地后向东走。', '无法原路跳回。', '衔接'];
  const check = r => checkTrace(r.walk, r.source, {}, r.approval);
  assert.deepEqual(check(row), {rebuilt: 1, jumps: 1, seams: 0, descents: 1});
  for (const change of [
    r => r.approval.proof.links[0].reverse = true,
    r => r.walk.parts[1].points[0][2] *= -1,
    r => r.walk.guide.steps[1][6] = '沿原路返回。',
    r => r.walk.guide.steps[1][4] = r.walk.receipt.gaps[0].detail = '面向西朝西跳。',
  ]) {
    const changed = structuredClone(row);
    change(changed);
    assert.throws(() => check(changed));
  }
});

test('pickup ladders require the surveyed approach, signed descent and player facing', () => {
  const row = fixture('native_transfer');
  const {walk, source, approval} = row;
  walk.origin = source.origin = approval.origin = 'grace_altus_plateau_main_shaded_castle_inner_gate';
  walk.parts[1].points[0] = [4.0508, -7.4743, .0014];
  walk.parts[1].points[1] = source.parts[1].points[1] = [7, -7.4743, 0];
  walk.guide.relief = 7;
  walk.receipt.gaps[0] = {reason: 'ladder', detail: '在梯顶正对梯子站好。出现攀爬提示后，沿梯子向下约 7.47 米。'};
  walk.guide.steps[1][4] = '在梯顶朝东站好，出现攀爬提示后，沿梯子下行约 7 米。';
  Object.assign(approval.proof.links[0], {kind: 'ladder', rise: -7.4743});
  const check = r => checkTrace(r.walk, r.source, {}, r.approval);
  assert.deepEqual(check(row), {rebuilt: 1, jumps: 0, seams: 0, ladders: 1});
  for (const mutate of [
    r => r.approval.proof.links[0].reverse = true,
    r => r.walk.parts[1].points[0][0] += .01,
    r => r.source.receipt.gaps[0].reason = 'map_edge',
    r => r.walk.receipt.gaps[0].detail = '从梯顶跳下去。',
    r => r.walk.guide.steps[1][4] = r.walk.guide.steps[1][4].replace('东', '西'),
  ]) {
    const copy = structuredClone(row);
    mutate(copy);
    assert.throws(() => check(copy));
  }
});

test('a registered ladder preserves the approach and follows the native event on the correct floor', () => {
  const row = fixture('native_transfer');
  const {walk, approval} = row;
  const detail = '在梯底正对梯子站好。出现攀爬提示后，沿梯子向上约 2 米。';
  walk.parts[1].points = [[4, 2, 0], [7, 2, 0]];
  walk.receipt.gaps[0] = {reason: 'ladder', detail};
  walk.guide.steps[1][4] = detail;
  const source = row.source = structuredClone(walk);
  for (const part of source.parts) part.faces = [['n61_10_10_00.hkx', 2]];
  source.parts[0].faces.unshift(['q61_10_11_00_101100_1.hkx', 5]);
  source.receipt.gaps[0].ladder = {entity: 10, scene: 'm61_10_10_00', up: true, registration: [1, 2, 3, 4]};
  for (const part of approval.proof.parts) part.floor = 'm61';
  Object.assign(approval.proof.links[0], {kind: 'ladder', rise: 2});
  const check = r => checkTrace(r.walk, r.source, {}, r.approval);
  assert.deepEqual(check(row), {rebuilt: 0, jumps: 0, seams: 0, ladders: 1});
  for (const mutate of [
    r => r.source.parts[0].faces[0][0] = 'q60_10_11_00_101100_1.hkx',
    r => r.source.parts[0].faces[0][0] = 'z61_10_11_00_101100_1.hkx',
    r => r.source.receipt.gaps[0].ladder.registration.pop(),
    r => r.source.receipt.gaps[0].ladder.up = false,
    r => r.source.receipt.gaps[0].ladder.scene = 'm60_10_10_00',
    r => r.walk.guide.steps[1][4] = '跳到梯底。',
    r => r.source.parts[0].points[1][0] -= .01,
    r => r.approval.proof.links[0].reverse = true,
  ]) {
    const copy = structuredClone(row);
    mutate(copy);
    assert.throws(() => check(copy));
  }
});

test('the review binds the original bytes, displayed route and connection evidence together', async () => {
  const {approval} = fixture('native_transfer');
  const before = new Map([[key, {origin, sha256: 'old'}]]);
  const records = new Map([[key, approval]]);
  const evidence = await hash({[key]: ['old', 'new', await hash(approval.proof)]});
  const check = () => verifyPickupProofs(records, before, {routes: 1, evidence});
  await check();
  before.get(key).sha256 = 'replacement';
  await assert.rejects(check());
  before.get(key).sha256 = 'old';
  approval.proof.parts[0].anchors.reverse();
  await assert.rejects(check());
});

test('reviewed pickups retain both endpoints, signed landings and the permitted direction', () => {
  for (const kind of ['map_edge', 'native_transfer']) {
    const {walk, source, approval} = fixture(kind);
    const testWalk = (route, receipt) => checkTrace(route, source, {}, receipt);
    assert.deepEqual(testWalk(walk, approval), {rebuilt: 1, jumps: Number(kind === 'native_transfer'),
      seams: Number(kind === 'map_edge')});
    assert.throws(() => checkTrace(walk, source));
    for (const mutate of [
      ({walk}) => walk.parts[0].points[0][0]++,
      ({walk}) => walk.parts[1].points[1][2]++,
      ({walk}) => walk.parts[0].points[1][1]++,
      ({walk}) => walk.parts[0].faces = [],
      ({walk}) => walk.guide.steps[1][4] = '改走另一条路。',
      ({approval}) => approval.proof.links[0].reverse = kind !== 'map_edge',
      ({approval}) => approval.proof.parts[0].floor = 'm61',
      ({approval}) => approval.proof.parts[0].anchors[0] = null,
      ({approval}) => approval.proof.links[0].meters = 1,
    ]) {
      const updated = structuredClone({walk, approval});
      mutate(updated);
      assert.throws(() => testWalk(updated.walk, updated.approval));
    }
  }
});

test('保留原轨迹的新增站位须与旧落脚点分开核验，地底按站位逐个计数', async () => {
  assert.equal(await hash(reviewedLandings), '054d76e4ba0c64bb445e1c5e0af0c8592a1d0b1c19a2efc3ed603305e242fcdb');
  const ids = [...reviewedLandings, key, key];
  const catalog = level => ({sources: [{sourceId: 'ore', sites: ids.map((routeId, i) => ({
    siteId: 'site-' + i, position: {layer: routeId === key ? 'M01' : 'M00'},
    access: {level, routeId, meters: 6, origin},
  }))}]});
  const review = async () => {
    const rows = ids.map((routeId, i) => ['site-' + i, ['ore', routeId, origin, 6]]);
    return {sites: ids.length, routes: new Set(ids).size, preserved: 1, underground: 2,
      bindings: await hash(Object.fromEntries(rows.sort(([a], [b]) => a.localeCompare(b))))};
  };
  const rules = await review(), pickups = new Map();
  const check = (projection, result = new Map()) =>
    reviewPickupSites(catalog('walk'), catalog('recorded'), projection, result);
  assert.deepEqual(await check(rules, pickups), catalog('recorded'));
  for (const id of reviewedLandings) assert.deepEqual(pickups.get(id), {origin, meters: 6});
  assert.deepEqual(pickups.get(key), {origin, meters: 6, preserved: true});
  await assert.rejects(check({...rules, underground: 1}), /underground pickups/);
  await assert.rejects(check({...rules, preserved: 2}), /preserved pickups/);
  ids[0] = 'walk-replacement';
  await assert.rejects(check(await review()), /Missing reviewed landing/);
});

test('新增取物路线须保留出发许可和各段的通行方向', async () => {
  const original = new Map([[key, {origin, sha256: 'old'}]]);
  const check = async approval => {
    const evidence = await hash({[key]: ['old', 'new', await hash(approval.proof)]});
    return verifyPickupProofs(new Map([[key, approval]]), original, {routes: 1, evidence});
  };
  const {approval} = fixture('native_transfer');
  approval.preserved = true;
  await check(approval);
  for (const mutate of [
    proof => proof.canDepart = false,
    proof => proof.parts[1].reverse = false,
    proof => proof.links[0].forward = false,
    proof => proof.links.pop(),
  ]) {
    const updated = structuredClone(approval);
    mutate(updated.proof);
    await assert.rejects(check(updated));
  }
});

test('原样接入的轨迹必须逐项复核中途坐标、指引与衔接说明', () => {
  const {walk, source, approval} = fixture('native_transfer');
  source.parts[0].points = structuredClone(walk.parts[0].points);
  approval.preserved = true;
  const check = (route, pickup = approval) => checkTrace(route, source, {}, pickup);
  assert.deepEqual(check(walk), {preserved: 1});
  assert.throws(() => check(walk, {...approval, meters: 7}));
  for (const mutate of [
    route => route.parts[0].points[1][0] += .001,
    route => route.guide.steps[1][4] = '从对面跳回。',
    route => route.guide.length++,
    route => route.receipt.gaps[0].detail = '沿断崖向上爬。',
    route => route.receipt.gaps[0].reason = 'ladder',
  ]) {
    const updated = structuredClone(walk);
    mutate(updated);
    assert.throws(() => check(updated));
  }
});

test('复测接缝只允许在原区间内重定位两端，不能改变中途路点、指引或单行方向', async () => {
  assert.equal(await hash(alignedLandings), '1f9926834ff3aefbf2a1c4993b00d9db432b762d6848bf97b1234858ec4afb2f');
  const row = fixture('map_edge');
  const {walk, source, approval} = row;
  const edge = x => ({interval: [[x, 0, -1], [x, 0, 1]]});
  source.receipt.gaps[0].boundary = {left: edge(3.05), right: edge(3.03)};
  approval.aligned = true;
  const check = r => checkTrace(r.walk, r.source, {}, r.approval);
  const expected = {rebuilt: 1, jumps: 0, seams: 1};
  assert.deepEqual(check(row), expected);
  walk.origin = source.origin = approval.origin = 'grace_gravesite_plain_cerulean_coast_cerulean_coast_west';
  approval.proof.links[0].reverse = false;
  assert.deepEqual(check(row), expected);
  const mismatch = structuredClone(row);
  mismatch.approval.returnCoast = true;
  mismatch.approval.proof.links[0].reverse = true;
  mismatch.source.receipt.gaps[0].boundary.record = {row: 67};
  assert.throws(() => check(mismatch));
  for (const mutate of [
    r => r.walk.parts[0].points[1][0] += .001,
    r => r.source.receipt.gaps[0].boundary.right.interval[0][0] += .01,
    r => r.walk.parts[1].points.splice(1, 0, [4, 0, 0]),
    r => r.walk.guide.labels[0] = '山脚',
    r => r.approval.proof.links[0].reverse = true,
    r => delete r.approval.aligned,
  ]) {
    const changed = structuredClone(row);
    mutate(changed);
    assert.throws(() => check(changed), String(mutate));
  }
});

test('上跳只能收回首处返程许可，下一次跳跃和站位必须逐项保留', async () => {
  const entry = fixture('native_transfer').approval;
  const first = {...entry.proof.links[0], reverse: true, rise: .92};
  const second = {...first, kind: 'stone_steps', reverse: false};
  const previous = {...entry.proof, links: [first, second], parts: [...entry.proof.parts, entry.proof.parts[1]]};
  const proof = structuredClone(previous);
  proof.links[0].reverse = false;
  const pickup = {...entry, proof, preserved: true};
  checkPickupChange(key, previous, previous);
  assert.throws(() => checkPickupChange(key, proof, previous));
  checkPickupChange(key, proof, previous, pickup);
  assert.equal(pickup.outbound, true);
  const source = new Map([[key, {origin, sha256: 'old'}]]);
  const check = review => verifyPickupProofs(new Map([[key, pickup]]), source, review);
  await assert.rejects(check({}), /outbound ascents/);
  await assert.rejects(check({outbound: 1}), /surveyed ascent roster/);
  for (const mutate of [
    p => p.links[0].rise = .93,
    p => p.links[0].forward = false,
    p => p.links[1].reverse = true,
    p => p.links.pop(),
    p => p.parts[0].anchors[0] = 'different',
    p => p.canDepart = false,
  ]) {
    const changed = structuredClone(proof);
    mutate(changed);
    assert.throws(() => checkPickupChange(key, changed, previous, pickup), String(mutate));
  }
});

test('升降机返程必须逐段核对原件，且名单和摘要必须一致', async () => {
  const lift = {kind: 'paired_lift', rise: 8, meters: 0, forward: true, reverse: false};
  const seam = {...lift, kind: 'map_edge', rise: 0, reverse: true};
  const parts = [0, 1, 2].map(() => ({floor: 'hall', anchors: ['original'], reverse: true}));
  const before = {routeId: key, digest: 'old', parts, links: [lift, seam], canDepart: true};
  const proof = {...before, links: [{...lift, reverse: true}, seam]};
  const pickup = {origin, proof, preserved: true};
  checkPickupChange(key, proof, before, pickup);
  assert.equal(pickup.returnRide, true);
  const source = new Map([[key, {origin, sha256: 'old'}]]);
  const check = review => verifyPickupProofs(new Map([[key, pickup]]), source, review);
  await assert.rejects(check({}), /lift returns/);
  await assert.rejects(check({returnRides: 1}), /surveyed lift return roster/);
  for (const mutate of [
    p => p.links[0].rise = -8,
    p => p.parts[0].anchors[0] = 'new',
    p => p.links[1].reverse = false,
    p => p.links[0].offsetY = 7,
    p => p.links[0].meters = 8,
  ]) {
    const changed = structuredClone(proof);
    mutate(changed);
    assert.throws(() => checkPickupChange(key, changed, before, pickup), String(mutate));
  }
  const mixed = {...before, links: [lift, {...lift, kind: 'ladder'}]};
  const wrong = {...mixed, links: mixed.links.map(l => ({...l, reverse: true}))};
  assert.throws(() => checkPickupChange(key, wrong, mixed, pickup));
});

test('摩恩城的两架梯子与升降机须按去程顺序逐段复核', () => {
  const start = 'grace_limgrave_weeping_peninsula_castle_morne_lift';
  const lift = {kind: 'paired_lift', rise: 10, meters: 0, forward: true, reverse: false};
  const ladder = {...lift, kind: 'ladder', rise: -6};
  const parts = [0, 1, 2, 3].map(() => ({floor: 'm60', anchors: ['kept'], reverse: true}));
  const before = {routeId: key, digest: 'old', parts, links: [lift, ladder, ladder], canDepart: true};
  const proof = {...before, links: before.links.map(link => ({...link, reverse: true}))};
  const pickup = {origin: start, proof, preserved: true};
  checkPickupChange(key, proof, before, pickup);
  assert.throws(() => checkPickupChange(key, proof, before, {...pickup, origin}));
  for (const i of [0, 1, 2]) {
    const interrupted = structuredClone(proof);
    interrupted.links[i].reverse = false;
    assert.throws(() => checkPickupChange(key, interrupted, before, pickup));
  }
});

test('梯子与升降机共用一条路径时须分别核对动作及返程名单', async () => {
  const first = {kind: 'ladder', rise: 8, meters: 0, forward: true, reverse: false};
  const second = {...first, kind: 'event_lift', rise: -9};
  const parts = [0, 1, 2].map(() => ({floor: 'hall', anchors: ['original'], reverse: true}));
  const before = {routeId: key, digest: 'old', parts, links: [first, second], canDepart: true};
  const proof = {...before, links: before.links.map(link => ({...link, reverse: true}))};
  const pickup = {origin, proof, preserved: true};
  checkPickupChange(key, proof, before, pickup);
  const source = new Map([[key, {origin, sha256: 'old'}]]);
  const check = review => verifyPickupProofs(new Map([[key, pickup]]), source, review);
  await assert.rejects(check({}), /ladder returns/);
  await assert.rejects(check({returnClimbs: 1}), /surveyed ladder return roster/);
  for (let i = 0; i < 2; i++) {
    const broken = structuredClone(proof);
    broken.links[i].reverse = false;
    assert.throws(() => checkPickupChange(key, broken, before, pickup));
  }
});

test('风暴山丘的两处岩沿要逐一核对原高差和返程许可', () => {
  const first = {kind: 'native_transfer', rise: .7536, forward: true, reverse: true, meters: 0};
  const second = {kind: 'stone_steps', rise: 1.0997, forward: true, reverse: false, meters: 0};
  const old = {canDepart: true, parts: Array.from({length: 3}, () => ({floor: 'm60', reverse: true})),
    links: [first, second], digest: 'out'};
  const pickup = {origin: 'grace_stormhill_shack', preserved: true};
  const current = {...old, digest: 'back', links: [first, {...second, reverse: true}]};
  checkPickupChange(key, current, old, pickup);
  assert.equal(pickup.returnLeap, true);
  for (const mutate of [
    route => route.links[1].reverse = false,
    route => route.links[1].rise = 1.1,
    route => route.links[0].meters++,
    route => route.parts[0].floor = 'other',
  ]) {
    const changed = structuredClone(current);
    mutate(changed);
    assert.throws(() => checkPickupChange(key, changed, old, pickup));
  }
});

test('门槛验收限定原始高差、所在地图和动作数量', () => {
  const link = {kind: 'stone_steps', rise: -.309, forward: true, reverse: false, meters: 0};
  const old = {canDepart: true, parts: [{floor: 'm61', reverse: true}, {floor: 'm61', reverse: true}],
    links: [link], digest: 'out'};
  const pickup = {origin: 'grace_land_of_the_tower_rauh_base_temple_town_ruins', preserved: true};
  const current = {...old, digest: 'back', links: [{...link, reverse: true}]};
  checkPickupChange(key, current, old, pickup);
  assert.equal(pickup.returnThreshold, true);
  for (const mutate of [
    route => route.links.push(link),
    route => route.links[0].rise = -.31,
    route => route.parts[0].floor = 'm60',
  ]) {
    const changed = structuredClone(current);
    mutate(changed);
    assert.throws(() => checkPickupChange(key, changed, old, pickup));
  }
});

test('战场验收限定原始高差、所在地图和动作数量', () => {
  const link = {kind: 'encounter_gate', rise: .0211, forward: true, reverse: false, meters: 0};
  const old = {canDepart: true, parts: [{floor: 'm61', reverse: true}, {floor: 'm61', reverse: true}],
    links: [link], digest: 'out'};
  const pickup = {origin: 'grace_church_of_bud', preserved: true};
  const current = {...old, digest: 'back', links: [{...link, reverse: true}]};
  checkPickupChange(key, current, old, pickup);
  assert.equal(pickup.returnArena, 'flag:2044450800');
  for (const mutate of [
    route => route.links.push(link),
    route => route.links[0].rise = -.31,
    route => route.parts[0].floor = 'm60',
  ]) {
    const changed = structuredClone(current);
    mutate(changed);
    assert.throws(() => checkPickupChange(key, changed, old, pickup));
  }
});

test('双向跨步须绑定已核准的路线和高差', () => {
  const id = 'walk-001def3578e833';
  const pickup = {detour: true, returnStep: true};
  const old = {routeId: id, canDepart: true, parts: ['a', 'b'].map(key => ({
    floor: 'm31_06_00_00', reverse: true, anchors: [key, key + '1'],
  })), links: [{kind: 'native_transfer', forward: true, reverse: false, meters: 0, rise: -1}]};
  const now = {...old, links: [{...old.links[0], reverse: true, rise: -.7563}]};
  checkPickupChange(id, now, old, pickup);
  assert.throws(() => checkPickupChange(id, now, old, {detour: true}));
  assert.throws(() => checkPickupChange(id, now, now, pickup));
  assert.throws(() => checkPickupChange(id, {...now, links: [{...now.links[0], rise: -.7562}]}, old, pickup));
});

test('日荫城内门改走梯子的路线须保留梯脚、梯顶和通行许可', () => {
  const origin = 'grace_altus_plateau_main_shaded_castle_inner_gate';
  const receipt = {gaps: [{reason: 'ladder', detail: '在梯顶正对梯子站好。出现攀爬提示后，沿梯子向下约 7.47 米。'}]};
  const cue = '在梯顶朝东站好，出现攀爬提示后，沿梯子下行约 7 米。';
  const guide = {steps: [[0, 1, 0, '从内门旁的梯子下去', cue, '', '', '衔接']]};
  const parts = [{points: [[0, 0, 0], [1, 8, 1]]}, {points: [[2.0508, .5257, 1.0014], [3, 1, 1]]}];
  const walk = {id: 'walk-06744784a9a75b', parts, receipt, guide};
  const source = {origin, parts: parts.map(p => ({...p, faces: [['n60_39_54_00_395400.hkx', 1]]})),
    receipt: {gaps: [{reason: 'native_transfer'}]}};
  const link = {kind: 'ladder', forward: true, reverse: true, rise: -7.4743, meters: 0};
  const proof = {links: [link], canDepart: true, parts: parts.map(() => ({floor: 'm60', reverse: true, anchors: ['a', 'b']}))};
  const entry = {origin, proof, meters: 10, returnClimb: true};
  assert.equal(checkPickupLanding(walk, source, entry).counts.ladders, 1);
  assert.throws(() => checkPickupLanding(walk, source, {...entry, returnClimb: false}));
  source.receipt.trigger = {wakeEdge: 1};
  assert.throws(() => checkPickupLanding(walk, source, entry));
  delete source.receipt.trigger;
  parts[0].points[1][0] += .001;
  assert.throws(() => checkPickupLanding(walk, source, entry));
});

test('a revised lift landing cannot reverse an unrelated action or change the far anchor', () => {
  const floor = 'm13_00_00_00';
  const parts = [0, 1].map(() => ({floor, reverse: true, anchors: ['a'.repeat(24), 'b'.repeat(24)]}));
  const rise = -49;
  const link = {kind: 'paired_lift', forward: true, reverse: false, meters: 0, rise};
  const previous = {parts, links: [link], canDepart: true, digest: 'before'};
  const proof = structuredClone(previous);
  proof.links[0].reverse = true;
  proof.digest = 'after';
  proof.parts[1].anchors[0] = 'c'.repeat(24);
  const pickup = {liftStop: {side: 1, floor, rise}};
  checkPickupChange(key, proof, previous, pickup);
  assert.equal(pickup.returnRide, true);
  for (const alter of [
    p => {p.parts[1].anchors[1] = 'd'.repeat(24);},
    p => {p.parts[0].floor = 'm11_05_00_00';},
    p => {p.links[0].kind = 'ladder';},
    p => {p.links[0].reverse = false;},
  ]) {
    const changed = structuredClone(proof);
    alter(changed);
    assert.throws(() => checkPickupChange(key, changed, previous, pickup));
  }
});

test('a moving platform with a measured exit cannot borrow a lift return', () => {
  const {approval} = fixture('event_lift');
  approval.preserved = true;
  const previous = approval.proof;
  previous.links[0] = {kind: 'event_lift', forward: true, reverse: false, meters: 0, rise: -16.4982};
  previous.parts[1].anchors[0] = '7a443219b340f85bbc582b5b';
  checkPickupChange(key, structuredClone(previous), previous, approval);
  const reversed = structuredClone(previous);
  reversed.links[0].reverse = true;
  assert.throws(() => checkPickupChange(key, reversed, previous, approval));
});

test('a second platform must preserve the exact intermediate landing and direction', () => {
  const {approval} = fixture('event_lift');
  approval.preserved = true;
  const previous = approval.proof;
  previous.parts.push({...previous.parts[0], anchors: ['1c34093c6614cba7ffcbf303', 'chest']});
  previous.links = [-79.9534, -79.9331].map(rise =>
    ({kind: 'event_lift', forward: true, reverse: false, meters: 0, rise}));
  checkPickupChange(key, structuredClone(previous), previous, approval);
  for (const mutate of [
    proof => proof.links.reverse(),
    proof => proof.links.forEach(link => { link.reverse = true; }),
    proof => { proof.parts[1].anchors[0] = 'wrong floor'; },
  ]) {
    const altered = structuredClone(previous);
    mutate(altered);
    assert.throws(() => checkPickupChange(key, altered, previous, approval));
  }
});

test('the shared upper cabin has no direct return from the middle landing', () => {
  const {approval} = fixture('paired_lift');
  approval.preserved = true;
  const previous = approval.proof;
  for (const part of previous.parts) part.floor = 'm30_18_00_00';
  previous.parts[0].anchors[1] = '45093225dde45936c7ce20fb';
  previous.parts[1].anchors[0] = 'd5841592ec8d9f174855f87d';
  previous.links[0] = {kind: 'paired_lift', forward: true, reverse: false, rise: -79.9814, meters: 0};
  checkPickupChange(key, structuredClone(previous), previous, approval);
  const reverse = structuredClone(previous);
  reverse.links[0].reverse = true;
  assert.throws(() => checkPickupChange(key, reverse, previous, approval));
});

test('the rising floor only opens the measured descent past the ladder', async () => {
  const {approval} = fixture('native_transfer');
  approval.preserved = true;
  const proof = approval.proof;
  proof.parts = Array.from({length: 4}, () => ({floor: 'm30_07_00_00', anchors: ['a', 'b'], reverse: true}));
  proof.parts[2].anchors[1] = '11156f2b37b884edf096627a';
  proof.parts[3].anchors[0] = '988298ac8182be244f524ffd';
  proof.links = ['paired_lift', 'ladder', 'native_transfer'].map((kind, i) =>
    ({kind, forward: true, reverse: false, meters: 0, rise: [-8, 10, -10.111][i]}));
  checkPickupChange(key, proof, proof, approval);
  for (const mutate of [p => p.links[2].reverse = true, p => p.links[2].rise *= -1,
    p => p.parts[3].anchors[0] = 'elsewhere', p => p.links.reverse()]) {
    const bad = structuredClone(proof);
    mutate(bad);
    assert.throws(() => checkPickupChange(key, bad, proof, approval));
  }
  const restrictions = {oneWay: [key], returns: {}, gates: {}, thresholds: {}, terrain: {}};
  for (const patch of [{oneWay: []}, {returnVia: {[key]: ['stair']}}, {gates: {[key]: ['door']}}]) {
    await assert.rejects(verifyPickupProofs(new Map([[key, approval]]), new Map(), {platformSequences: 120},
      {...restrictions, ...patch}), {name: 'AssertionError', message: key});
  }
});

test('Fog Rift stairs bind the new landing to the original pickup and reject an unmeasured descent', async () => {
  const origin = 'grace_shadow_realm_fog_rift_catacombs';
  const catalog = (level, meters) => ({sources: [{sourceId: 'ore', sites: [{siteId: 'hall', position: {layer: 'M10'},
    access: {origin, routeId: key, level, meters}}]}]});
  const before = catalog('recorded', 23), current = catalog('walk', 24);
  const review = {sites: 1, routes: 1, shadow: 1, stairDescents: 1, bindings: await hash({hall: ['ore', key, origin, 24]})};
  const pickups = new Map();
  assert.deepEqual(await reviewPickupSites(current, before, review, pickups), before);
  assert.deepEqual(pickups.get(key), {origin, meters: 24, stairDescent: true});
  const parts = Array.from({length: 4}, () => ({floor: 'm40_00_00_00', reverse: true, anchors: ['a', 'b']}));
  const links = ['stone_steps', 'native_transfer', 'paired_lift'].map((kind, i) =>
    ({kind, rise: [0, -10.4027, -34.99][i], meters: 0, forward: true, reverse: false}));
  const previous = {canDepart: true, parts, links};
  const unchecked = structuredClone(previous);
  Object.assign(unchecked.links[1], {kind: 'stone_steps', rise: -10.0126});
  assert.throws(() => checkPickupChange(key, unchecked, previous, pickups.get(key)));
  const rules = {oneWay: [], gates: {}, thresholds: {}, terrain: {}, returns: {}};
  pickups.get(key).proof = unchecked;
  await assert.rejects(verifyPickupProofs(pickups, new Map(), {platformSequences: 161}, rules),
    {name: 'AssertionError', message: key});
});

test('a lever and its iron gate must stay in order before the moving blade', () => {
  const lever = '3d6edd717806a674d731d081';
  const pickup = {origin: 'grace_altus_plateau_main_sainted_hero_s_grave', preserved: true};
  const parts = Array.from({length: 6}, () => ({floor: 'm30_08_00_00', anchors: ['a', 'b'], reverse: true}));
  parts[1].anchors[1] = parts[2].anchors[0] = lever;
  const links = ['stone_steps', 'switch_door', 'switch_door', 'event_lift', 'stone_steps'].map((kind, i) =>
    ({kind, forward: true, reverse: false, meters: 0, rise: [-10.48, 0, -0.0475, 4.895, 0.0335][i]}));
  const previous = {canDepart: true, parts, links, digest: 'old'};
  const proof = {...structuredClone(previous), digest: 'new'};
  proof.parts[2].anchors[0] = null;
  checkPickupChange(key, proof, previous, pickup);
  const branch = {...previous, parts: structuredClone(parts.slice(0, 4)), links: links.slice(0, 3)};
  branch.parts[3].anchors[0] = '75c17aa59daf428390a163ea';
  const short = {...structuredClone(branch), digest: 'new'};
  short.parts[2].anchors[0] = null;
  checkPickupChange(key, short, branch, pickup);
  for (const [before, after] of [[previous, proof], [branch, short]]) {
    for (const mutate of [p => p.parts[2].anchors[0] = lever, p => p.parts[1].anchors[1] = null,
      p => p.links[2].reverse = true, p => p.links[1].rise++, p => p.links.splice(1, 1)]) {
      const bad = structuredClone(after);
      mutate(bad);
      assert.throws(() => checkPickupChange(key, bad, before, pickup));
    }
  }
  short.parts[3].anchors[0] = branch.parts[3].anchors[0] = 'other';
  assert.throws(() => checkPickupChange(key, short, branch, pickup));
});
