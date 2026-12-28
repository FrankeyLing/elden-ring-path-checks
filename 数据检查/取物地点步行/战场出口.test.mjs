import assert from 'node:assert/strict';
import {test} from 'node:test';
import {graceNetwork} from '@elden-ring-path/program/journey';
import {exitRule} from './战场出口.mjs';

const loretta = 'flag:15000850', lord = 'flag:34120800';

function requirements(access, marks) {
  const id = access.routeId;
  const flag = exitRule(access, marks);
  const restrictions = {thresholds: {[id]: marks}, gates: flag ? {[id]: [flag]} : {}};
  const version = {snapshotId: 'trial', rulesVersion: 'trial'};
  const book = {...version, schema: 1, pairs: {}, routes: {}, crater: {}, restrictions};
  const graph = graceNetwork(book, version, [access.origin], null);
  return (a, b) => graph.requirements(id, [a, b]).gates;
}

test('a first encounter can enter the arena without a victory', () => {
  for (const [origin, routeId, flag, from] of [
    ['grace_capital_outskirts_sealed_tunnel', 'walk-5c29031a7f5548', lord, 150],
    ['grace_haligtree_town_plaza', 'walk-eeb7b91fd3f7e5', loretta, 58],
  ]) {
    const access = {origin, routeId, level: 'recorded'};
    const gates = requirements(access, [[flag, from + 1, from]]);
    assert.deepEqual(gates(0, from + 3), []);
    assert.deepEqual(gates(from + 3, 0), [flag]);
    assert.throws(() => exitRule(access, [[flag, from, from + 1]]), assert.AssertionError);
  }
});

test('the Sealed Tunnel closes only the outward side of each fog gate', () => {
  const access = {origin: 'grace_divine_tower_west_altus_gate', routeId: 'walk-2fed4edcd57259', level: 'walk'};
  const south = [lord, 22, 21], north = [lord, 28, 29];
  const gates = requirements(access, [south, north]);
  assert.deepEqual(gates(0, 28), []);
  assert.deepEqual(gates(0, 29), [lord]);
  assert.deepEqual(gates(35, 22), []);
  assert.deepEqual(gates(35, 21), [lord]);
  for (const marks of [[], [north], [south], [south, [lord, 29, 28]], [[lord, 21, 22], north]]) {
    assert.throws(() => exitRule(access, marks), assert.AssertionError);
  }
});

test('returning to the promenade is distinct from crossing its outward threshold', () => {
  const access = {origin: 'grace_haligtree_promenade', routeId: 'walk-da4e64c5bdbdb5', level: 'walk'};
  const gates = requirements(access, [[loretta, 17, 18]]);
  assert.deepEqual(gates(0, 20), [loretta]);
  assert.deepEqual(gates(20, 0), []);
  assert.deepEqual(gates(18, 20), []);
  assert.throws(() => exitRule(access, [[lord, 17, 18]]), assert.AssertionError);
  assert.throws(() => exitRule(access, [[loretta, 18, 17]]), assert.AssertionError);
});
