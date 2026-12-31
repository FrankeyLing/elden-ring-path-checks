import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bindBranches, checkBranchProof, checkBranch} from './城墙取物.mjs';

const origin = 'grace_altus_plateau_main_shaded_castle_inner_gate';
const id = 'walk-048ef33cc3c7e1';
const landing = [[10128.8677, 734.0789, 13943.6711], [10129.49, 727.353, 13940.44], [10133.5531, 714.2793, 13941.0073]];
const actions = [
  ['ladder', [10078.4219, 734.8275, 13990.9759], [10079.4727, 727.3532, 13990.9773]],
  ['ladder', [10132.8604, 723.9602, 13962.9024], [10133.7667, 735.9469, 13962.4798]],
  ['stone_steps', [10128.377, 735.7554, 13947.6749], landing.at(-1)],
  ['ladder', [10127.5336, 724.9987, 13900.2536], [10126.8264, 719.0353, 13899.5464]],
  ['native_transfer', [10126.16, 719.0345, 13897.52], [10128.1685, 717.5161, 13896.4538]],
  ['ladder', [10045.9463, 719.1053, 13922.5079], [10046.3689, 734.9873, 13923.4142]],
];

function record(links) {
  const parts = Array.from({length: links.length + 1}, () => ({floor: 'm60', anchors: ['A', 'B'], reverse: true}));
  return {routeId: id, canDepart: true, links, parts};
}

const link = (kind, rise) => ({kind, forward: true, reverse: false, rise, meters: 0});
const prior = record([link('ladder', -7.47), link('ladder', 11.99), link('native_transfer', -6.2), link('native_transfer', -.84)]);
const proof = record(actions.map(([kind, start, end]) => link(kind, end[1] - start[1])));

test('the branch binds a complete roster and preserves both endpoint anchors', () => {
  checkBranchProof(id, proof, prior);
  assert.throws(() => bindBranches(new Set([id]), new Map([[id, {origin}]]), 1));
  for (const alter of [
    item => {item.parts[0].anchors[0] = 'X';},
    item => {item.parts.at(-1).anchors[1] = 'Y';},
    item => {item.links[0].reverse = true;},
    item => {item.links[1].rise *= -1;},
    item => {item.links[3].kind = 'native_transfer';},
    item => {item.links[4].forward = false;},
    item => {item.links[5].meters = 1;},
  ]) {
    const bad = structuredClone(proof);
    alter(bad);
    assert.throws(() => checkBranchProof(id, bad, prior));
  }
});

test('the inner gate route must visit each ledge in order and land at the original ladder', () => {
  const gaps = actions.map(([reason]) => ({reason, detail: reason}));
  gaps[2].footholds = landing;
  const parts = proof.parts.map((_, i) => ({points: [
    actions[i - 1]?.[2] ?? [10061.121, 734.8275, 14000.096],
    actions[i]?.[1] ?? [10014.0256, 733.5001, 14018.6541],
  ]}));
  const steps = actions.map(([kind], i) => [i, 1, i, '', kind, '', '衔接']);
  const route = {id, parts, receipt: {gaps}, guide: {steps, relief: 22}};
  const pickup = {origin, meters: 362, proof};
  checkBranch(route, route, pickup);
  for (const alter of [
    value => {value.receipt.gaps[2].footholds.splice(1, 1);},
    value => {value.parts[3].points[1][2] += .1;},
    value => {value.guide.steps[4][4] = '原路返回';},
  ]) {
    const bad = structuredClone(route);
    alter(bad);
    assert.throws(() => checkBranch(bad, route, pickup));
  }
});
