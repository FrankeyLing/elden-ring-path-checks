import assert from 'node:assert/strict';
import {test} from 'node:test';
import {measuredDescents} from './实测跳落.mjs';
import {checkDetour, checkDetourProof} from './低处绕行.mjs';

const origin = 'grace_limgrave_main_seaside_ruins';
const walks = [...measuredDescents].filter(([, row]) => row.origin === origin);
const part = (left, right) => ({floor: 'm60', reverse: true, anchors: [left, right]});
const link = (kind, rise, reverse) => ({kind, rise, forward: true, reverse, meters: 0});

test('riverbank walks retain the surveyed seam and never reverse the earlier cliff drop', () => {
  assert.equal(walks.length, 44);
  for (const [routeId] of walks) {
    const prior = {routeId, canDepart: true, parts: [part('A', 'B'), part('C', 'D')],
      links: [link('native_transfer', -1.626, true)]};
    const drop = {...prior, links: [link('stone_steps', -2.533, false)]};
    const proof = {...prior, parts: [part('A', '28a6af18f516d59dcaeccb68'), part('14042f0fcf4fdff4a5bbdf36', 'D')],
      links: [link('map_edge', .015, true)]};
    const verify = (value, options = {}) => checkDetourProof(routeId, value, prior, {seamDetour: true, ...options});
    checkDetourProof(routeId, drop, prior);
    verify(proof);
    assert.throws(() => verify(drop));
    assert.throws(() => verify(proof, {seamDetour: false}));
    assert.throws(() => verify(proof, {returnStep: true}));
    for (const change of [
      p => {p.links[0].kind = 'stone_steps';},
      p => {p.links[0].rise = -.015;},
      p => {p.links[0].reverse = false;},
      p => {p.parts[0].anchors[1] = 'B';},
      p => {p.parts[1].anchors[0] = 'C';},
      p => {p.parts[1].anchors[1] = 'Z';},
      p => {p.parts[1].floor = 'm61';},
      p => {p.parts[0].reverse = false;},
    ]) {
      const changed = structuredClone(proof);
      change(changed);
      assert.throws(() => verify(changed));
    }
    const reversed = {...drop, links: [link('stone_steps', -2.533, true)]};
    assert.throws(() => checkDetourProof(routeId, reversed, prior));
    assert.throws(() => verify(reversed));
  }
});

test('the riverbank approach must keep the measured contact points and both original faces', () => {
  const [id, row] = walks[0];
  const start = [11119.279, 67.745, 9138.082], end = [11288.563, 64.6842, 9890.446];
  const transition = {map: row.tile, digest: row.terrain, fromFace: 6476, toFace: 11499,
    edge: 49082, opposite: 53238, flags: [20, 20]};
  const source = {id, origin, parts: [{points: [start]}, {points: [end]}],
    receipt: {gaps: [{reason: 'native_transfer', transition}]}};
  const detail = '沿路往北走到两段路面的交界处。请先看清脚下的高差。';
  const cue = [0, 1, 0, '沿路跨过交界处', detail, '确认前方有落脚处，再沿下一段的标记继续。', '', '衔接'];
  const walk = {id, origin, guide: {steps: [cue], labels: [], levels: [], length: 1, relief: {}},
    parts: [{points: [start, [11239.2949, 64.6564, 9727.9642]]}, {points: [[11239.3099, 64.6714, 9728.0022], end]}],
    receipt: {gaps: [{reason: 'map_edge', detail}]}};
  const proof = {routeId: id, parts: [part('A', 'B'), part('C', 'D')], links: [link('map_edge', .015, true)]};
  const pickup = {origin, meters: 1, proof, seamDetour: true};
  checkDetour(walk, source, pickup);
  for (const change of [
    (w, s) => {s.receipt.gaps[0].transition.map = 'm60_43_38_10';},
    (w, s) => {s.receipt.gaps[0].transition.toFace++;},
    (w, s) => {s.receipt.gaps[0].transition.flags[1] = 52;},
    w => {w.parts[0].points[1][0] += .005;},
    w => {w.parts[1].points[0][2] += .005;},
    w => {w.guide.steps[0][5] = row.cue;},
    w => {w.receipt.gaps[0].footholds = [row.to];},
  ]) {
    const [w, s] = structuredClone([walk, source]);
    change(w, s);
    assert.throws(() => checkDetour(w, s, pickup));
  }
});


test('the church detour keeps its own contact points and cannot borrow the river crossing', () => {
  const routeId = 'walk-1335232dedf378';
  const prior = {routeId, canDepart: true, parts: [part('A', 'B'), part('C', 'D')],
    links: [link('native_transfer', -2.1465, true)]};
  const proof = {...prior, parts: [part('A', '6bdfb8a7b941df366a019ba8'), part('b6cb4a3c24f0d11454c453ca', 'D')],
    links: [link('map_edge', .0002, true)]};
  const verify = value => checkDetourProof(routeId, value, prior, {seamDetour: true});
  verify(proof);
  assert.throws(() => checkDetourProof(routeId, proof, prior));
  assert.throws(() => verify({...proof, links: [link('map_edge', .015, true)]}));
  assert.throws(() => verify({...proof, links: [link('native_transfer', -2.5698, true)]}));
  assert.throws(() => verify({...proof, parts: [part('A', '28a6af18f516d59dcaeccb68'), proof.parts[1]]}));
});
