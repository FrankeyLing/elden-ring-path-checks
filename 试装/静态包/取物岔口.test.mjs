import assert from 'node:assert/strict';
import {test} from 'node:test';
import {approvedPassages} from './玩家内容.mjs';
import {checkOutletAnchors, checkPickupOutlets, checkWheelLanding, checkWheelReturns} from './取物岔口.mjs';

const passage = 'grace-2dec7740edfc10';

test('龙教堂岔口必须沿用同一段地面的两个步点', () => {
  const parts = [49, 3, 3, 16, 3, 2, 3, 8, 21, 2, 3, 5].map(n => ({anchors: Array(n).fill(null)}));
  const proof = {parts: structuredClone(parts)};
  proof.parts[1].anchors = ['1a01162ecb2f2153d5053bc0', '9e0370fa644323306510e9dc', null];
  const recorded = structuredClone(parts);
  checkOutletAnchors(passage, proof, recorded);
  assert.deepEqual(recorded, proof.parts);
  for (const alter of [
    rows => rows[1].anchors.reverse(),
    rows => rows[1].anchors.pop(),
    rows => [rows[1], rows[2]] = [rows[2], rows[1]],
    rows => rows[1].anchors.fill(null),
  ]) {
    const bad = structuredClone(proof);
    alter(bad.parts);
    assert.throws(() => checkOutletAnchors(passage, bad, parts), /grace-2dec7740edfc10/);
    assert(parts.every(row => row.anchors.every(anchor => anchor === null)));
  }
});

test('删除战场门槛或额外指定出口都会中断取物岔口验收', () => {
  const id = 'walk-33b4f83ef3dfc6';
  const rules = {gates: {}, oneWay: [id], returnVia: {[id]: [passage, 'another']}};
  const registry = {routes: {[passage]: ['altar', 'roof']}, pairs: {altar: {roof: passage}}, restrictions: rules};
  assert.throws(() => checkPickupOutlets(registry), /grace-2dec7740edfc10/);
  rules.gates[passage] = ['flag:13000850'];
  assert.throws(() => checkPickupOutlets(registry), /walk-33b4f83ef3dfc6/);
  rules.returnVia[id] = [passage];
  rules.oneWay = [];
  assert.throws(() => checkPickupOutlets(registry), /walk-33b4f83ef3dfc6/);
});

test('管道与岔口沿用原通道时须保留程序和制图工具的配对', () => {
  const current = {programVersion: '1.0.0-alpha.101', toolVersion: '1.0.0-alpha.99'};
  const prior = {programVersion: '1.0.0-alpha.100', toolVersion: '1.0.0-alpha.98'};
  const passages = approvedPassages(current);
  assert.equal(passages.size, 23);
  assert.deepEqual(passages, approvedPassages(prior));
  for (const [a, b] of [[current, prior], [prior, current]])
    assert.throws(() => approvedPassages({...a, toolVersion: b.toolVersion}), /survey edition/);
});

const wheel = 'grace-9c80130937db58';

test('水车出口只允许在墓地岩台的第一个步点转向', () => {
  const parts = [{}, {floor: 'm14_00_00_00', anchors: Array(13).fill(null)}];
  const proof = {parts: structuredClone(parts)};
  proof.parts[1].anchors[0] = 'd74fb9b6afa06ee2ccb97af6';
  const recorded = structuredClone(parts);
  checkWheelLanding(wheel, proof, recorded);
  assert.deepEqual(recorded, proof.parts);
  checkWheelLanding(passage, proof, parts);
  assert(parts[1].anchors.every(anchor => anchor === null));
  for (const alter of [
    anchors => anchors.reverse(),
    anchors => anchors.pop(),
    anchors => anchors.fill(null),
    anchors => anchors[1] = anchors[0],
  ]) {
    const bad = structuredClone(proof);
    alter(bad.parts[1].anchors);
    assert.throws(() => checkWheelLanding(wheel, bad, parts), /grace-9c80130937db58/);
  }
  parts[1].floor = 'm14_01_00_00';
  assert.throws(() => checkWheelLanding(wheel, proof, parts), /grace-9c80130937db58/);
});

test('水车出口拒绝数量正确却未经核准的取物路线', () => {
  const from = 'grace_schoolhouse_classroom', to = 'grace_church_of_cuckoo';
  const oneWay = Array.from({length: 23}, (_, i) => 'walk-' + i);
  const rules = {oneWay, returnVia: Object.fromEntries(oneWay.map(id => [id, [wheel]]))};
  assert.throws(() => checkWheelReturns({
    routes: {[wheel]: [from, to, 402, 84]}, pairs: {[from]: {[to]: wheel}}, restrictions: rules,
  }), /grace-9c80130937db58/);
});

test('艾拉克河洞窟的两处岔口须分别落在对应石台的第一步', () => {
  const id = 'grace-68fe3e44c9ad4f';
  const parts = [0, 0, 0, 29, 72].map(n => ({anchors: Array(n).fill(null)}));
  const proof = {parts: structuredClone(parts)};
  proof.parts[3].anchors[0] = 'e6f60134af8d0901a205dd6c';
  proof.parts[4].anchors[0] = '82fa5c664b56405814834cd3';
  const crossings = new Map();
  const recorded = structuredClone(parts);
  checkOutletAnchors(id, proof, recorded, crossings);
  assert.deepEqual(recorded, proof.parts);
  assert.equal(crossings.get(id), proof);
  const previous = structuredClone(parts);
  checkOutletAnchors(id, proof, previous);
  assert.deepEqual(previous, parts);
  const bad = structuredClone(proof);
  const [a, b] = bad.parts.slice(3);
  [a.anchors[0], b.anchors[0]] = [b.anchors[0], a.anchors[0]];
  assert.throws(() => checkOutletAnchors(id, bad, parts, crossings), /grace-68fe3e44c9ad4f/);
  assert.equal(crossings.get(id), proof);
});
