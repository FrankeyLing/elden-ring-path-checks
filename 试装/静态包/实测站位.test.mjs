import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkFloorProof, checkMeasuredFloor} from './实测站位.mjs';

const id = 'walk-00f396f0e4f36f';

test('a measured landing cannot create a junction or a reverse jump', () => {
  const before = {routeId: id, canDepart: false, links: [], digest: 'before',
    parts: [{floor: 'm60', reverse: true, anchors: ['a']}]};
  const proof = {...before, digest: 'after',
    links: [{kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise: -2}],
    parts: [...before.parts, {floor: 'm60_51_43_00', reverse: false, anchors: [null]}]};
  checkFloorProof(id, proof, before);
  for (const change of [
    row => {row.canDepart = true;},
    row => {row.links[0].reverse = true;},
    row => {row.parts[1].reverse = true;},
    row => {row.parts[1].anchors[0] = 'b';},
    row => {row.parts[0].anchors[0] = 'b';},
  ]) {
    const copy = structuredClone(proof);
    change(copy);
    assert.throws(() => checkFloorProof(id, copy, before));
  }
});

test('the last step stops on the measured ground short of the reward', () => {
  const origin = 'grace_bestial_sanctum', start = [0, 1, 0], stand = [0, 1, 2], end = [0, 1, 3];
  const leg = {kind: 'walk', from: start, via: [[0, 1, 1]], to: stand,
    label: '入口', action: '沿路走', cue: '核对站位', recovery: '返回入口'};
  const words = [leg.label, leg.action, leg.cue, leg.recovery];
  const interaction = {kind: 'measuredFloors', start, stand, end, distance: 2,
    support: {kind: 'measuredFloors', radius: 0.30, floors: [leg]}};
  const source = {id, origin, parts: [{points: [start]}], receipt: {interaction, end},
    guide: {steps: [[0, 0, 0, ...words]], labels: ['入口'], levels: ['入口'], floorPlan: {places: ['入口', '终点']}}};
  const pickup = {measuredFloor: true, origin, meters: 2, proof: {canDepart: false, links: [],
    parts: [{anchors: ['a', null, null]}]}};
  const walk = {parts: [{points: [start, ...leg.via, stand]}], receipt: {gaps: []},
    guide: {steps: [[0, 0, 0, ...words], [0, 2, 1, '终点', leg.cue, '请在这里核对目标和获取提示。', leg.recovery]],
      labels: ['入口', '终点'], levels: ['入口', '终点'], length: 2, relief: 0}};
  checkMeasuredFloor(walk, source, pickup);
  for (const change of [
    route => {route.parts[0].points[2] = end;},
    route => {route.parts[0].points.splice(1, 1);},
    route => {route.guide.steps[0][4] = '径直跳下';},
  ]) {
    const copy = structuredClone(walk);
    change(copy);
    assert.throws(() => checkMeasuredFloor(copy, source, pickup));
  }
});
