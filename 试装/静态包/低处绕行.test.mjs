import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkDetourProof} from './低处绕行.mjs';
import {checkTrace} from './玩家内容.mjs';

const id = 'walk-0009ec17113713';
const origin = 'ridge';
const link = {kind: 'native_transfer', forward: true, reverse: false, rise: -3, meters: 0};
const part = (a, b) => ({floor: 'm60', reverse: true, anchors: [a, b]});
const prior = {routeId: id, canDepart: true, parts: [part('A', 'B'), part('E', 'F')], links: [link]};
const proof = {...prior, parts: [part('A', 'L'), part('C', 'D'), part('R', 'F')],
  links: [{...link, rise: 0, reverse: true}, link]};
const source = {id, origin, version: 'v', schema: 's',
  receipt: {start: [0, 3, 0], end: [5, 0, 0], gaps: [{reason: 'native_transfer'}]},
  parts: [{points: [[0, 3, 0], [1, 3, 0]]}, {points: [[4, 0, 0], [5, 0, 0]]}],
  guide: {steps: [[0, 0]]}};
const walk = {...source, parts: [source.parts[0], {points: [[2, 3, 0], [3, 3, 0]]}, source.parts[1]],
  receipt: {...source.receipt, gaps: [{reason: 'native_transfer', detail: '跨步'}, {reason: 'native_transfer', detail: '单向下落'}]},
  guide: {length: 3, relief: 3, labels: ['', '', '', '', '', ''], levels: [],
    steps: [[0, 0], [0, 1, '', '', '跨步', '衔接'], [1, 0], [1, 1, '', '', '单向下落', '衔接'], [2, 0], [2, 1]]}};
const read = route => checkTrace(route, source, {}, {detour: true, origin, meters: 3, proof});

test('a detour retains the endpoint anchors and cannot reopen an unavailable return', () => {
  checkDetourProof(id, proof, prior);
  assert.throws(() => checkDetourProof(id, {...proof, links: proof.links.map(a => ({...a, reverse: true}))}, prior));
  assert.throws(() => checkDetourProof(id, {...proof, parts: [part('X', 'B'), ...proof.parts.slice(1)]}, prior));
  assert.throws(() => checkDetourProof(id, proof, {...prior, canDepart: false}));
});

test('the intermediate landing needs matching instructions, distance and a safe drop', () => {
  assert.deepEqual(read(walk), {detours: 1});
  for (const change of [
    route => {route.guide.steps[3][4] = '跨步';},
    route => {route.guide.length = 5;},
    route => {route.parts[1].points[0][0] = 7;},
    route => {route.parts[2].points[0][1] = -3;},
    route => {route.parts[2].points[1][1] = 1;},
    route => {route.receipt.gaps[1].detail = route.guide.steps[3][4] = '上行';},
  ]) {
    const copy = structuredClone(walk);
    change(copy);
    assert.throws(() => read(copy));
  }
});

test('paired jumps preserve the two original directions and reject a different pickup', () => {
  const routeId = 'walk-155370b65dfbe9';
  const start = {...prior, routeId, links: [{...link, rise: 1.07, reverse: true}]};
  const revised = {...start, links: [{...link, kind: 'stone_steps', rise: .8005, reverse: true}]};
  checkDetourProof(routeId, revised, start);
  const outbound = record => ({...record, links: [{...record.links[0], reverse: false}]});
  assert.throws(() => checkDetourProof(routeId, outbound(revised), start));
  assert.throws(() => checkDetourProof(routeId, revised, outbound(start)));
  assert.throws(() => checkDetourProof(routeId, start, start));
  const other = 'walk-00000000000000';
  assert.throws(() => checkDetourProof(other, {...revised, routeId: other}, {...start, routeId: other}));
});
