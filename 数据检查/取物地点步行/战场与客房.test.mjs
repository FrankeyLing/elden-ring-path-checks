import assert from 'node:assert/strict';
import {test} from 'node:test';
import {closure, lostConnections} from './闭包.mjs';
import {checkSides} from './战场与客房.mjs';

const hall = ['grace', 'table'], room = ['chest', 'passage'];
const group = {origin: 'grace', near: new Set(hall), far: new Set(room), enter: 'key', exit: 'opened'};
const points = [...hall, ...room];
const doors = [
  {from: 'table', to: 'chest', conditions: ['key']},
  {from: 'chest', to: 'table', conditions: ['opened']},
];
const local = [hall, room].flatMap(([a, b]) => [{from: a, to: b}, {from: b, to: a}]);

function audit(confirmed, roads = [...local, ...doors], assign = () => {}) {
  const flags = new Set(confirmed);
  const old = {
    endpoints: () => points,
    roads: () => [...local, ...doors.map(({from, to}) => ({from, to}))],
    walk: (from, to) => ({state: 'available', roads: [{id: 'old', from, to}]}),
  };
  const graph = closure(points, roads, flags);
  const before = lostConnections(old, old, graph, flags);
  assign(before);
  const result = checkSides([group], graph, flags, before);
  assert.deepEqual(result.grace, {near: 2, far: 2, sameSide: 4});
  return before.losses.map(row => [row.cut.condition, row.count]).sort();
}

test('the room key and an open door release opposite directions independently', () => {
  assert.deepEqual(audit([]), [['key', 4], ['opened', 4]]);
  assert.deepEqual(audit(['key']), [['opened', 4]]);
  assert.deepEqual(audit(['opened']), [['key', 4]]);
  assert.deepEqual(audit(['key', 'opened']), []);
});

test('a detour must retain local movement on both sides while the door stays shut', () => {
  for (const step of local) assert.throws(() => audit([], local.filter(edge => edge !== step)), /\//);
  assert.throws(() => audit([], [...local, {from: 'grace', to: 'passage'}]), /grace\/chest/);
  assert.throws(() => audit(['key'], [...local, {...doors[1], conditions: ['key']}]), /grace\/chest/);
});

test('an equal number of losses cannot hide a different endpoint or a duplicate pair', () => {
  for (const replacement of ['stranger', 'duplicate']) {
    assert.throws(() => audit([], undefined, ({losses}) => {
      const row = losses[0];
      row.ends[1] = replacement === 'duplicate' ? row.ends[0] : replacement;
    }), /\//);
  }
});
