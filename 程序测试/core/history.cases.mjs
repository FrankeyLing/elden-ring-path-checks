import {source as program} from '../../源码.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {replay} = await import(program('core/dist/history/index.js'));

const nodes = ['start', 'lift', 'gate'].map(id => ({id, kind: 'grace'}));
const edges = [
  {id: 'down', from: 'start', to: 'lift', cost: 3, risk: 2, requires: ['open']},
  {id: 'door', from: 'lift', to: 'gate', cost: 1, risk: 0, requires: ['pass'], keyCost: 1},
];
const go = {origin: 'start', target: 'gate', conditions: ['open', 'pass'], keys: 1};

test('replay separates evidence about missing conditions from a playable route', () => {
  const [walk, blocked, short, locked, reverse] = replay({nodes, edges, queries: [
    go, {...go, conditions: []}, {...go, budget: 1}, {...go, keys: 0}, {...go, origin: 'gate', target: 'start'},
  ]});
  assert.deepEqual(walk.edges, ['down', 'door']);
  assert.equal(walk.score, 8);
  assert.deepEqual(blocked.missingConditions, ['open', 'pass']);
  assert.deepEqual(blocked.edges, []);
  assert.deepEqual(blocked.blockedEdges, ['down']);
  assert.equal(short.state, 'budget_exceeded');
  assert.equal(short.expandedEdges, 1);
  assert.deepEqual(locked.blockedEdges, ['door']);
  assert.equal(reverse.state, 'unreachable');
  assert.deepEqual(reverse.missingConditions, []);
});

test('the historical adapter enforces lit endpoints and refuses a forbidden landing', () => {
  const travel = {rule: 'pass', lit: ['start', 'gate'], noDeparture: [], noArrival: []};
  const plan = { ...go, mode: 'travel', travel };
  const [yes, dark, banned] = replay({nodes, edges: [], queries: [
    plan, {...plan, travel: {...travel, lit: ['start']}}, {...plan, travel: {...travel, noArrival: ['gate']}},
  ]});
  assert.equal(yes.state, 'reachable');
  assert.equal(dark.state, 'unreachable');
  assert.equal(banned.state, 'unreachable');
  assert.throws(() => replay({nodes: nodes.slice(1), edges, queries: [plan]}), /endpoint/);
  assert.throws(() => replay({nodes, edges, queries: [{...go, preference: 'other'}]}), /planning query/);
});
