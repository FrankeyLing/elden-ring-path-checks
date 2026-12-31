import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkBranchProof} from './城墙取物.mjs';
import {isTurn} from './分支接续.mjs';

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
