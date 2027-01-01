import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkBranchProof} from './城墙取物.mjs';
import {isTurn, bindTurns, turnSignature, checkWesternReturns, priorWestRoutes} from './分支接续.mjs';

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

test('the tower hands off exactly after the third descent and cannot borrow another scene', () => {
  const road = 'grace-6849066c297629';
  const route = 'walk-021c89c7dfb116';
  assert.equal(turnSignature(road, 36), undefined);
  assert.equal(turnSignature(road, 47), undefined);
  assert.equal(turnSignature(road, 78), '288d95fecdaf0ad0c8836cd49dcd8d53d9586ec4e8657468d04f11116df7f027');
  assert.equal(isTurn('walk-9aa645c83dfe65'), false);
  const branch = (anchor, drops) => ({
    routeId: route, canDepart: true,
    parts: Array.from({length: 4}, (_, i) => ({
      floor: 'm61', reverse: true, anchors: [i === 3 ? anchor : '1'.repeat(24), '2'.repeat(24)],
    })),
    links: drops.map(rise => ({kind: 'native_transfer', forward: true, reverse: false, meters: 0, rise})),
  });
  const prior = branch('dd46f3a4c42150bedea4fb93', [-13.1079, -10.6047, -6.4105]);
  const current = branch('f2482d3af95ae0d8363256f1', [-13.178, -10.7533, -6.6198]);
  checkBranchProof(route, current, prior);
  for (const change of [
    row => {row.links[0].reverse = true;},
    row => {row.links[1].rise = -10.6047;},
    row => {row.links[2].kind = 'ladder';},
    row => {row.parts[3].anchors[0] = 'fd9ca4d5800bda04035b7dc7';},
    row => {row.parts[2].floor = 'm60';},
  ]) {
    const wrong = structuredClone(current);
    change(wrong);
    assert.throws(() => checkBranchProof(route, wrong, prior));
  }
});

test('the second shelf keeps the older outlet and both signed stone descents', () => {
  const road = 'grace-606ceafffe5b70';
  const route = 'walk-04d3f1c4ee15a6';
  for (const count of [36, 47, 78]) assert.equal(turnSignature(road, count), undefined);
  assert.equal(turnSignature(road, 89), 'a875213b8738d75f5e0841e5ab2a423a119d2fe717f8edd76857836ea4eff7f5');
  assert.throws(() => turnSignature(road, 88));
  const branch = (anchor, kind, drops) => ({
    routeId: route, canDepart: true,
    parts: Array.from({length: 3}, (_, i) => ({
      floor: 'm60', reverse: true, anchors: [i === 2 ? anchor : '1'.repeat(24), '2'.repeat(24)],
    })),
    links: drops.map(rise => ({kind, forward: true, reverse: false, meters: 0, rise})),
  });
  const prior = branch('11c7f8b7e7e884bb7a7cc60f', 'native_transfer', [-9.5799, -1.1893]);
  const current = branch('7007748a7db418a47df1c06b', 'stone_steps', [-11.5733, -1.0371]);
  checkBranchProof(route, current, prior);
  for (const change of [
    row => {row.links[0].reverse = true;},
    row => {row.links[1].kind = 'native_transfer';},
    row => {row.links[0].rise = -9.5799;},
    row => {row.parts[2].anchors[0] = '81999993775aaac902153c31';},
    row => {row.parts[2].anchors[1] = '3'.repeat(24);},
  ]) {
    const wrong = structuredClone(current);
    change(wrong);
    assert.throws(() => checkBranchProof(route, wrong, prior));
  }
});

test('roof exits retain the locked eastern walk / 西墙出口须保留东路铁门', () => {
  const original = 'grace-f96d9b042136a3', roof = 'grace-52dde6705aef97';
  const from = 'grace_scadu_altus_main_scadu_altus_west', to = 'grace_castle_ensis_checkpoint';
  const oneWay = ['walk-73275cb6dc9947', 'walk-8a66a3f85cc243'];
  const book = {
    pairs: {[from]: {[to]: original}}, alternatives: {[roof]: original},
    routes: {[roof]: [from, to, 469, 52], [original]: [from, to, 486, 45]},
    restrictions: {gates: {[original]: ['flag:2047448500']}, terrain: {}, returns: {}, thresholds: {},
      oneWay, returnVia: Object.fromEntries(oneWay.map(id => [id, [roof]]))},
  };
  assert.equal(turnSignature(roof, 89), undefined);
  assert.equal(turnSignature(roof, 91), '3e2092af98d018405f17b747fcc8515d4184f1e87eb9ee132d075c6675890db0');
  assert.deepEqual(checkWesternReturns(book).oneWay, []);
  for (const mutate of [
    row => {delete row.restrictions.gates[original];},
    row => {row.restrictions.gates[roof] = ['flag:2047448500'];},
    row => {row.restrictions.returnVia[oneWay[0]] = [original];},
    row => {row.pairs[from][to] = roof;},
    row => {row.alternatives[roof] = roof;},
    row => {row.routes[roof] = [to, from, 469, 52];},
  ]) {
    const wrong = structuredClone(book);
    mutate(wrong);
    assert.throws(() => checkWesternReturns(wrong));
  }
});

test('western branches require the complete index / 西墙分支须核对整组步道', () => {
  const origin = 'grace_scadu_altus_main_scadu_altus_west';
  const sharedPaths = {[origin]: {keys: ['walk-73275cb6dc9947', 'walk-8a66a3f85cc243'], paths: [[], []]}};
  assert.throws(() => priorWestRoutes({sharedPaths}), /western outlet index/);
  const earlier = {sharedPaths: {[origin]: {keys: ['old'], paths: [[]]}}};
  assert.equal(priorWestRoutes(earlier), earlier);
});
