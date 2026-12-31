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

test('verified descents replace a paired crossing with an outbound jump', () => {
  for (const routeId of ['walk-04d86907ce8547', 'walk-069fe7a6f43e29']) {
    const start = {...prior, routeId, links: [{...link, reverse: true}]};
    const descent = {...start, links: [{...link, kind: 'stone_steps'}]};
    checkDetourProof(routeId, descent, start);
    const amend = patch => ({...descent, links: [{...descent.links[0], ...patch}]});
    for (const patch of [{reverse: true}, {forward: false}, {kind: 'native_transfer'}, {meters: 1}]) {
      assert.throws(() => checkDetourProof(routeId, amend(patch), start));
    }
    assert.throws(() => checkDetourProof(routeId, descent, {...start, links: [link]}));
    assert.throws(() => checkDetourProof(routeId, descent, start, {returnStep: true}));
    const moved = {...descent, parts: [part('A', 'B'), part('E', 'G')]};
    assert.throws(() => checkDetourProof(routeId, moved, start));
  }
});

test('a low crossing at the outer wall keeps both endpoints and the historical descent', async () => {
  const {checkStepLanding} = await import('./低处绕行.mjs');
  const routeId = 'walk-2c9e97eb32da55';
  const original = {...prior, routeId};
  const revised = {...original, links: [{...link, rise: -.7186, reverse: true}]};
  checkDetourProof(routeId, {...proof, routeId}, original);
  checkDetourProof(routeId, revised, original, {returnStep: true});
  assert.throws(() => checkDetourProof(routeId, revised, original));
  assert.throws(() => checkDetourProof(routeId, {...proof, routeId}, original, {returnStep: true}));
  assert.throws(() => checkDetourProof(routeId, revised, revised, {returnStep: true}));
  assert.throws(() => checkDetourProof(routeId, {...revised, canDepart: false}, original, {returnStep: true}));
  for (const patch of [{rise: -.7185}, {reverse: false}, {forward: false}, {kind: 'stone_steps'}, {meters: 1}]) {
    const altered = {...revised, links: [{...revised.links[0], ...patch}]};
    assert.throws(() => checkDetourProof(routeId, altered, original, {returnStep: true}));
  }
  const moved = {...revised, parts: [part('A', 'B'), part('E', 'G')]};
  assert.throws(() => checkDetourProof(routeId, moved, original, {returnStep: true}));
  const crossing = {id: routeId, parts: [{points: [[11446.919, 963.9773, 13566.0783]]},
    {points: [[11444.626, 963.2587, 13566.2198]]}],
    receipt: {gaps: [{detail: '面向西，看准下方平台，向前跨到亮线的起点。'}]}};
  const ledger = {...source, origin: 'grace_outer_wall_battleground'};
  checkStepLanding(crossing, ledger, revised);
  assert.throws(() => checkStepLanding(crossing, source, revised));
  for (const part of [0, 1]) {
    const shifted = structuredClone(crossing);
    shifted.parts[part].points[0][0] += .01;
    assert.throws(() => checkStepLanding(shifted, ledger, revised));
  }
});

test('Starfall requires the lever before the drop and preserves the upper ladder', () => {
  const key = 'walk-0da908621ed689';
  const floor = (...anchors) => ({anchors, floor: 'm42_02_00_00', reverse: true});
  const old = {routeId: key, canDepart: true,
    parts: [floor('A', 'B'), floor('C', 'D'), floor('E', 'F'), floor('G', 'H')],
    links: [{...link, kind: 'stone_steps', rise: 0}, {...link, rise: -4.6734},
      {...link, kind: 'ladder', rise: 10.0331}]};
  const next = structuredClone(old);
  next.parts[1] = floor(null, null);
  next.parts[2] = floor(...Array(6).fill(null), 'F');
  next.links[1].rise = -4.3938;
  checkDetourProof(key, next, old);
  for (const change of [
    value => value.parts[1].anchors[0] = 'C',
    value => value.parts[2].anchors[5] = 'E',
    value => value.parts[2].anchors[6] = null,
    value => value.links[0].kind = 'native_transfer',
    value => value.links[1].rise = -4.6734,
    value => value.links[2].reverse = true,
    value => value.parts[3].anchors[0] = 'other',
  ]) {
    const candidate = structuredClone(next);
    change(candidate);
    assert.throws(() => checkDetourProof(key, candidate, old));
  }
});

test('the two stepping stones on the ridge preserve the one-way cliff and both measured returns', () => {
  const ridge = 'walk-03ea52db340642';
  const initial = {...prior, routeId: ridge, links: [{...link, rise: -5.8174}]};
  const revised = {...initial,
    parts: [part('A', '956f6827d721a644e7dc8832'), part('45217a00190c64f3954f2322', 'e86e4f2ff4ee2b23856f910b'),
      part('8ce6a5b5cfa04d8d60286777', 'F')],
    links: [1.4683, -.7715].map(rise => ({...link, kind: 'stone_steps', rise, reverse: true})),
  };
  const verify = (next, previous) => checkDetourProof(ridge, next, previous, {rampReturn: true});
  verify(revised, initial);
  assert.throws(() => checkDetourProof(ridge, revised, initial));
  for (const alter of [
    (p, old) => old.links[0].reverse = true, (p, old) => old.links[0].rise++,
    p => p.links[0].reverse = false, p => p.links[1].reverse = false, p => p.parts[1].anchors.reverse(),
    p => p.links.reverse(), p => p.links.pop(), p => p.parts[2].anchors[1] = 'wrong',
  ]) {
    const [next, previous] = structuredClone([revised, initial]);
    alter(next, previous);
    assert.throws(() => verify(next, previous));
  }
});

test('Stormhill requires all three pairs of jumps and their original landings', () => {
  const routeId = 'walk-f75642184f8b9c';
  const initial = {...prior, routeId, links: [{...link, rise: -11.166}]};
  const revised = {...initial,
    parts: [part('A', '15821cea7a176073ce0b490f'), part('73590e49de660e4d3e63c132', 'efbf6ddd081cf3c6e8692372'),
      part('8bc33898ed6a865e5f5d9fd1', '7579a71897dd8514037db2f8'), part('5df935fb0525fccb9f03768d', 'F')],
    links: [-1.2278, 1.212, .4132].map(rise => ({...link, kind: 'stone_steps', rise, reverse: true})),
  };
  const verify = (next, previous) => checkDetourProof(next.routeId, next, previous, {rampReturn: true});
  verify(revised, initial);
  assert.throws(() => checkDetourProof(routeId, revised, initial));
  for (const change of [
    (p, old) => old.links[0].reverse = true, (p, old) => p.routeId = old.routeId = 'walk-03ea52db340642',
    ...[0, 1, 2].flatMap(i => [p => p.links[i].reverse = false, p => p.links[i].rise += .001,
      p => p.parts[i + 1].anchors[0] = 'other', p => p.parts[i].anchors[1] = 'changed']),
  ]) {
    const [next, previous] = structuredClone([revised, initial]);
    change(next, previous);
    assert.throws(() => verify(next, previous));
  }
});

test('通柱坡中段的两级下落不能原路折返', () => {
  const routeId = 'walk-02674a3707452e';
  const floor = (a, b) => ({...part(a, b), floor: 'm61'});
  const prior = {routeId, canDepart: true, parts: [floor('A', 'B'), floor('C', 'D')],
    links: [{...link, rise: -3.4854, reverse: true}]};
  const next = {...prior, parts: [floor('A', 'da7fecd9824c1e3907b59469'), floor('6be2168e79d7084c17d9acfc', 'f4684c0b6f1a8867a4fd23e5'), floor('6461393528bf81b90ee1f26f', 'D')],
    links: [{...link, rise: -3.8554}, {...link, rise: -1.8122}]};
  checkDetourProof(routeId, next, prior);
  for (const change of [
    p => p.links.reverse(), p => p.links[1].reverse = true, p => p.parts[1].anchors.reverse(),
    p => p.links[0].rise += .01, p => p.parts[2].anchors[1] = 'X',
  ]) {
    const altered = structuredClone(next);
    change(altered);
    assert.throws(() => checkDetourProof(routeId, altered, prior));
  }
  assert.throws(() => checkDetourProof(routeId, next, prior, {returnStep: true}));
});

test('Nokron rubble changes both stances without reversing the old one-way leap', () => {
  const routeId = 'walk-2ed85c0bd7f5dc', floor = 'm12_07_00_00';
  const stone = {...link, kind: 'stone_steps', rise: -.2343};
  const old = {...prior, routeId, parts: prior.parts.map(p => ({...p, floor})), links: [stone]};
  const revised = {...old, parts: [part('A', '82a46003fbc2045eff5facac'), part('46a15103ea2f548d33bfb3e1', 'F')]
    .map(p => ({...p, floor})), links: [{...stone, rise: -.348, reverse: true}]};
  const check = (a, b) => checkDetourProof(routeId, a, b, {jumpReturn: true});
  check(revised, old);
  assert.throws(() => checkDetourProof(routeId, revised, old));
  for (const change of [
    (p, before) => before.links[0].reverse = true, (p, before) => before.links[0].kind = 'native_transfer',
    (p, before) => before.links[0].rise = -.348, p => p.links[0].reverse = false,
    p => p.parts[0].anchors[1] = 'B', p => p.parts[1].anchors[0] = 'E',
    p => p.parts[0].floor = 'm12_02_00_00', p => p.parts[1].reverse = false,
  ]) {
    const pair = structuredClone([revised, old]);
    change(...pair);
    assert.throws(() => check(...pair));
  }
});
