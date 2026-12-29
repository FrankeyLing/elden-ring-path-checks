import assert from 'node:assert/strict';
import test from 'node:test';
import {graceNetwork} from '@elden-ring-path/program/journey';
import {changedApproaches} from './接续岔路.mjs';

const start = {join: true, routeId: 'west', point: 8};
const end = {join: true, routeId: 'east', point: 7};
const incoming = ['gate', 'cave', '下坡', [], {before: start, after: end}];
const returning = ['cave', 'gate', '上坡', [], {before: end, after: start}];

test('a moved fork is checked in both directions regardless of row order', () => {
  const current = {...start, point: 10};
  const there = [...incoming.slice(0, 4), {before: current, after: end}];
  const back = [...returning.slice(0, 4), {before: end, after: current}];
  assert.deepEqual(changedApproaches([incoming, returning], [back, there]), [
    {grace: 'gate', peer: 'cave', side: 'before', prior: start, current},
    {grace: 'gate', peer: 'cave', side: 'after', prior: start, current},
  ]);
});

test('a missing endpoint on a retained direction must not hide a lost junction', () => {
  const remaining = [...incoming.slice(0, 4), {after: end}];
  assert.deepEqual(changedApproaches([incoming, returning], [remaining]), [
    {grace: 'gate', peer: 'cave', side: 'before', prior: start, current: undefined},
  ]);
  assert.deepEqual(changedApproaches([incoming], [structuredClone(incoming)]), []);
});

test('unchanged landmarks still recheck affected pickups in both directions', () => {
  const version = {snapshotId: 'snapshot', rulesVersion: 'rules'};
  const sites = new Map([['gate', ['flower', 'ore'].map(siteId => ({siteId, access: {routeId: siteId}}))]]);
  const scope = restrictions => ({sites, network: graceNetwork({
    ...version, schema: 1, routes: {}, pairs: {}, crater: {}, restrictions,
  }, version, ['gate', 'cave'], null)});
  const rows = [incoming, returning];
  const delta = restrictions => changedApproaches(rows, rows, {before: scope({}), after: scope(restrictions)})
    .map(({grace, side, sites}) => [grace, side, [...sites]]);
  const both = ids => [['gate', 'before', ids], ['gate', 'after', ids]];
  assert.deepEqual(delta({gates: {west: ['flag:13000800']}}), both(['flower', 'ore']));
  assert.deepEqual(delta({terrain: {flower: 'intact'}}), both(['flower']));
  assert.deepEqual(delta({oneWay: ['ore']}), both(['ore']));
  assert.deepEqual(delta({thresholds: {ore: [['flag:13000800', 2, 1]]}}), both(['ore']));
  assert.deepEqual(delta({oneWay: ['elsewhere']}), []);
});
