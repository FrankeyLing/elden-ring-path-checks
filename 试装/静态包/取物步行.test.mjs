import assert from 'node:assert/strict';
import {test} from 'node:test';
import {digest} from '@elden-ring-path/program/release';
import {approvedPassages, checkTrace} from './玩家内容.mjs';
import {reviewPickupSites, verifyPickupProofs} from './取物步行.mjs';

const hash = value => digest(Buffer.from(JSON.stringify(value)));
const key = 'walk-cliff';
const origin = 'overlook';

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
