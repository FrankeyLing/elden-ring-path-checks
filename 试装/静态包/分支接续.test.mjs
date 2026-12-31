import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkBranchProof} from './城墙取物.mjs';
import {isTurn, bindTurns, turnSignature} from './分支接续.mjs';

const key = 'walk-8ca713b7f01753';
const road = 'grace-73ac17329dcb8c';
const anchor = 'fc7236f0f8281418012d5ca8';
const links = [-.7926, -.9922, -5.7158, -1.1732, .645].map((rise, i) => ({
  kind: i === 0 || i === 4 ? 'stone_steps' : 'native_transfer', forward: true, reverse: false, meters: 0, rise,
}));
const parts = Array.from({length: 6}, (_, i) => ({
  floor: 'm22_00_00_00', reverse: true, anchors: [i === 5 ? anchor : '1'.repeat(24), '2'.repeat(24)],
}));
const proof = {routeId: key, canDepart: true, parts, links};

test('a one-way descent keeps both pickup endpoints and the exact branch floor', () => {
  assert(isTurn(key));
  assert(!isTurn(road));
  checkBranchProof(key, proof, proof);
  for (const change of [
    x => {x.links[2].reverse = true;},
    x => {x.parts.at(-1).anchors[0] = '3'.repeat(24);},
    x => {x.parts.at(-1).floor = 'm35_00_00_00';},
    x => {x.parts.at(-1).anchors[1] = null;},
    x => {x.parts[0].anchors[0] = null;},
    x => {x.links.pop();},
    x => {x.links[0].kind = 'switch_door';},
  ]) {
    const changed = structuredClone(proof);
    change(changed);
    assert.throws(() => checkBranchProof(key, changed, proof));
  }
});

test('the chamber keeps the first landing separate from the arena exit', () => {
  const route = 'walk-208d6cb4c1f60c';
  const chamber = 'grace-a05bf539342577';
  const site = {origin: 'grace_volcano_manor_main_subterranean_inquisition_chamber'};
  const picks = new Map([[route, site]]);
  assert(isTurn(route));
  assert.equal(turnSignature(chamber, 36), undefined);
  assert.equal(turnSignature(chamber, 47), '12b7d6b59762c5bba32a6971f3b0507462281afc0aadbac19350a3dda5f83f96');
  assert.throws(() => bindTurns(new Set([route]), picks, 37));
  const prior = {
    routeId: route, canDepart: true,
    parts: [
      {floor: 'm16_00_00_00', reverse: true, anchors: ['2f708060b42b442e2618efda', null]},
      {floor: 'm16_00_00_00', reverse: true, anchors: ['d232ce780a159f5914b9aca0', '2'.repeat(24)]},
    ],
    links: [{kind: 'native_transfer', forward: true, reverse: false, meters: 0, rise: -4.8202}],
  };
  const current = structuredClone(prior);
  current.parts[1].anchors[0] = 'c8b7db9c445719d38f2113c8';
  current.links[0].rise = -4.3839;
  checkBranchProof(route, current, prior);
  for (const change of [
    row => {row.links[0].reverse = true;},
    row => {row.links[0].kind = 'paired_lift';},
    row => {row.parts[1].anchors[0] = '320bbfc64085a3ccc251164b';},
    row => {row.parts[1].anchors[1] = null;},
    row => {row.parts[1].floor = 'm16_01_00_00';},
  ]) {
    const modified = structuredClone(current);
    change(modified);
    assert.throws(() => checkBranchProof(route, modified, prior));
  }
});
