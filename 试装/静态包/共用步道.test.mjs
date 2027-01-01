import assert from 'node:assert/strict';
import test from 'node:test';
import {priorWalks} from './中层步行.mjs';

function sample() {
  const complete = {keys: ['a', 'b'], paths: [[1], [0]]};
  const tower = {
    keys: ['a', 'b', 'c', 'd'], paths: [[1], [0], [3], [2]],
    floors: [[2, 2, 'ledge', ['ladder']]],
  };
  const plain = {keys: ['e', 'f'], paths: [[], []], floors: [[0, 2, 'bank']]};
  const rules = {oneWay: ['a'], gates: {b: ['gate']}, sharedPaths: {tower, plain, hill: complete}};
  return {complete, tower, plain, rules};
}

test('independent floor checks preserve every original reference / 核对末段步道时保留原有的岔路编号与门禁', () => {
  const {complete, plain, rules} = sample();
  const backup = structuredClone(rules);
  assert.deepEqual(priorWalks(rules, true), {...rules, sharedPaths: {tower: complete, plain, hill: complete}});
  assert.equal(priorWalks(rules), rules);
  assert.deepEqual(rules, backup);
});

test('a full walk cannot borrow another floor / 从赐福出发的步道不得借用末段路线', () => {
  for (const ref of [-1, 0.5, 2, 3, 4]) {
    const {tower, rules} = sample();
    tower.paths[0] = [ref];
    assert.throws(() => priorWalks(rules, true), /tower/);
  }
  for (const offset of [-1, 0.5, 4, 5, '2']) {
    const {tower, rules} = sample();
    tower.floors[0][0] = offset;
    assert.throws(() => priorWalks(rules, true), /tower/);
  }
  const {tower, rules} = sample();
  tower.paths.pop();
  assert.throws(() => priorWalks(rules, true), /tower/);
});
