import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const {connectFrom, gateLabels, gateIds, rankConnections, readTrack} = await import(program('core/dist/journey/index.js'));

function sample({id = 'cross', floor = 'surface', anchors = ['grace', 'fork', null],
    points = [[0, 0, 0], [3, 0, 4], [8, 0, 4]], reverse = true, canDepart = true, stairs} = {}) {
  const trace = {id, parts: [{points}]};
  const proof = {routeId: id, canDepart, parts: [{anchors, floor, reverse}], links: []};
  if (stairs) {
    trace.parts.push({points: [[8, -5, 4], [9, -5, 4]]});
    proof.parts.push({floor: 'cellar', reverse: true, anchors: ['stair', null]});
    proof.links.push({kind: 'stairs', meters: 0, rise: -5, forward: true, reverse: true, ...stairs});
  }
  return readTrack({route: async () => trace, connection: async () => proof}, id, 'grace');
}

test('mechanism names follow the same registry as progress records', () => {
  assert.deepEqual(gateLabels().map(([id]) => id), gateIds());
  const labels = new Map(gateLabels());
  assert.equal(labels.size, gateIds().length);
  assert.match(labels.get('shadow-keep:main-gate-open'), /正门已打开，门内的升降机已启用/);
  assert.equal(labels.get('flag:1047400570'), '雕像封印');
  assert.match(labels.get('flag:1049390201'), /西北侧封印/);
  assert.match(labels.get('flag:1049390800'), /诺克斯剑士/);
  assert.match(labels.get('flag:11000850'), /金色幻影/);
  assert.match(labels.get('flag:35000504'), /蒙葛特封印/);
  assert.match(labels.get('frenzied-flame:floor-intact'), /首次塌陷前/);
  assert.match(labels.get('flag:11000501'), /化灰前.*蒙葛特.*拒绝的刺.*赐福/);
  assert.match(labels.get('leyndell:pre-ash'), /王城尚未化灰/);
  assert.match(labels.get('flag:11000546'), /城寨一楼.*庭院.*双扇门.*大厅/);
  assert.match(labels.get('flag:11000600'), /神授桥升降机.*城寨一楼.*停稳/);
  assert.match(labels.get('flag:11050800'), /灰城.*葛孚雷/);
  assert.match(labels.get('flag:11050850'), /灰城.*基甸/);
});

test('branch at verified landing, not at an overlapping location on another floor', async () => {
  const start = await sample();
  const match = connectFrom(start);
  const next = await sample({id: 'chest', points: [[0, 0, 0], [3, 0, 4], [3, 0, 9]]});
  const plan = match(next);
  assert.equal(plan.backtrack, 5);
  assert.equal(plan.meters, 10);
  assert.equal(plan.saved, 10);
  assert.equal(plan.to.point, 1);
  assert.equal(connectFrom(start, true)(next).backtrack, 0);
  assert.equal(match(await sample({floor: 'cellar'})), undefined);
  assert.equal(match(await sample({points: [[0, 5, 0], [3, 5, 4], [3, 5, 9]]})), undefined);
  assert.equal(connectFrom(await sample({canDepart: false}))(next), undefined);
  assert.equal(connectFrom(await sample({reverse: false}))(next), undefined);
});

test('forward reach and reverse permission are independent and level changes add no straight jump', async () => {
  const start = await sample({stairs: {reverse: false}});
  const next = await sample();
  const match = connectFrom(start);
  assert.equal(match(next), undefined);
  assert.equal(match.obstruction.link.rise, -5);
  assert.deepEqual(match.obstruction.stop.position, [8, -5, 4]);
  assert.equal(connectFrom(start, true).obstruction, undefined);
  assert.equal(connectFrom(next).obstruction, undefined);
  assert.equal(connectFrom(next)(start).meters, 11);
  assert.equal(connectFrom(next)(await sample({stairs: {forward: false}})), undefined);
  await assert.rejects(sample({stairs: {rise: 5}}), /level/);
  await assert.rejects(sample({anchors: []}), /part/);
});

test('map frame offsets only reconcile elevations and never grant reverse travel', async () => {
  const tunnel = await sample({stairs: {rise: 0, offsetY: -5, reverse: false}});
  const outside = await sample();
  assert.equal(connectFrom(tunnel)(outside), undefined);
  assert.equal(connectFrom(outside)(tunnel).meters, 11);
  await assert.rejects(sample({stairs: {rise: 0, offsetY: -4}}), /level/);
  await assert.rejects(sample({stairs: {offsetY: '0'}}), /level/);
});

test('rejoin an earlier marker and follow the verified approach only up to the ledge', async () => {
  const trace = {id: 'loop', parts: [
    {points: [[0, 0, 0], [0, 0, 3]]}, {points: [[0, 0, 3], [0, 4, 0]]},
    {points: [[0, 0, 0], [1, 0, 0]]},
  ]};
  const proof = {routeId: 'loop', canDepart: true, parts: ['junction', 'lever', 'junction'].map(key =>
    ({floor: 'cave', anchors: [key, null], reverse: true})), links: [
    {kind: 'switch_door', meters: 0, rise: 0, forward: true, reverse: false},
    {kind: 'native_transfer', meters: 0, rise: -4, forward: true, reverse: false},
  ]};
  const track = await readTrack({route: async () => trace, connection: async () => proof}, 'loop', 'cave');
  const loop = () => connectFrom(track).detour(() => true);
  const route = loop();
  assert.equal(route.backtrack, 1);
  assert.equal(route.meters, 9);
  assert.equal(route.end.part, 1);
  assert.equal(route.to.part, 0);
  assert.equal(connectFrom(track).detour(() => false), undefined);
  assert.equal(connectFrom(track, true).detour(() => true), undefined);
  proof.links[0].forward = false;
  assert.equal(loop(), undefined);
  proof.links[0].forward = true;
  proof.parts[2].reverse = false;
  assert.equal(loop(), undefined);
});

test('a reachable todo takes precedence and equal walks use stable location keys', () => {
  const rows = [{todo: false, meters: 12, siteId: 'b'}, {todo: true, meters: 211, siteId: 'c'},
    {todo: false, meters: 12, siteId: 'a'}];
  assert.deepEqual(rankConnections(rows).map(row => row.siteId), ['c', 'a', 'b']);
  assert.equal(rows[0].siteId, 'b');
});

test('a shared turn is allowed on the near side of a locked threshold only', async () => {
  const start = await sample();
  const near = await sample({id: 'near', points: [[0, 0, 0], [3, 0, 4], [3, 0, 9]]});
  const across = await sample({id: 'across', points: [[0, 0, 0], [3, 0, 4], [3, 0, 9]]});
  const match = connectFrom(start, false, (id, first, last) =>
    first > last || first !== (id === 'near' ? 0 : 1));
  assert.equal(match(near).to.point, 1);
  assert.equal(match(across), undefined);
  const closed = connectFrom(start, false, (_, first, last) => first < last);
  assert.equal(closed(near), undefined);
});
