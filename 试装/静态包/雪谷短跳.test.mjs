import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkDetour, checkDetourProof} from './低处绕行.mjs';

const id = 'walk-02ac9e1870a213';
const origin = 'grace_mountaintops_of_the_giants_ancient_snow_valley_ruins';
const part = (left, right) => ({floor: 'm60', reverse: true, anchors: [left, right]});
const link = (kind, rise, reverse) => ({kind, rise, forward: true, reverse, meters: 0});
const cliff = {routeId: id, canDepart: true, parts: [part('A', 'B'), part('C', 'D')],
  links: [link('native_transfer', -8.1892, false)]};
const proof = {...cliff, parts: [part('A', '54251971d63c62eadba9cf84'), part('1a4f6368094215486fe813ef', 'D')],
  links: [link('stone_steps', -.0117, true)]};

test('only the valley jump allows a return across this cliff', () => {
  const verify = (next, prior = cliff, options = {}) =>
    checkDetourProof(id, next, prior, {origin, snowLeap: true, ...options});
  verify(proof);
  assert.throws(() => verify(proof, cliff, {snowLeap: false}));
  assert.throws(() => verify(proof, cliff, {seamDetour: true}));
  assert.throws(() => verify(proof, cliff, {origin: 'different-grace'}));
  assert.throws(() => verify(cliff));
  assert.throws(() => verify(proof, {...cliff, links: [link('native_transfer', -8.1892, true)]}));
  for (const change of [
    p => {p.links[0].kind = 'map_edge';},
    p => {p.links[0].reverse = false;},
    p => {p.links[0].rise = .0117;},
    p => {p.parts[1].floor = 'm61';},
    p => {p.parts[0].anchors[1] = 'B';},
    p => {p.parts[1].anchors[0] = 'C';},
    p => {p.parts[1].anchors[1] = 'E';},
  ]) {
    const copy = structuredClone(proof);
    change(copy);
    assert.throws(() => verify(copy));
  }
});

test('the player must reach the two surveyed snowbanks and follow the return cue east', () => {
  const start = [13057.0879, 1602.0207, 14562.7485], end = [13054.9083, 1602.009, 14562.6507];
  const transition = {map: 'm60_50_56_00', edge: 74446, opposite: 70328, flags: [20, 52],
    fromFace: 17851, toFace: 3368, digest: 'c5a840af2a02535cddf9733cef01f23ccbbbd73b2dde75c9237e73a29ee751f4'};
  const source = {id, origin, parts: [{points: [[0, 0, 0]]}, {points: [[1, 1, 1]]}],
    receipt: {gaps: [{reason: 'native_transfer', transition}]}};
  const detail = '沿谷底的雪地走到亮线尽头，面向西方，向前短跳约 2.2 米。对面的雪地与脚下几乎齐平。';
  const steps = [[0, 1, 0, '沿谷底向西短跳', detail,
    '落稳后再沿亮线走。返程请在同一处向东跳回。走法按地形推算，尚未实走。',
    '如果身旁是陡坎，请先退回谷底的跳跃标记。', '衔接']];
  const walk = {id, origin, parts: [{points: [[0, 0, 0], start]}, {points: [end, [1, 1, 1]]}],
    receipt: {gaps: [{reason: 'stone_steps', detail, footholds: [end]}]},
    guide: {steps, labels: [], levels: [], length: 0, relief: []}};
  const verify = (next, prior) => checkDetour(next, prior, {origin, proof, snowLeap: true});
  verify(walk, source);
  for (const change of [
    w => {w.parts[0].points[1][0] -= .01;},
    w => {w.parts[1].points[0][1] += .01;},
    w => {w.receipt.gaps[0].footholds = [start];},
    w => {w.guide.steps[0][5] = '返程向西跳回。';},
  ]) {
    const copy = structuredClone(walk);
    change(copy);
    assert.throws(() => verify(copy, source));
  }
  transition.flags[1] = 20;
  assert.throws(() => verify(walk, source));
});
