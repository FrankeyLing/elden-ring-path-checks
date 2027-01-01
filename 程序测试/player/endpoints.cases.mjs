import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {reverseTrip, tripLocation} = await import(program('player/session/index.js'));
const {departureSite} = await import(program('player/platform/onward.js'));

const lake = {id: 'lake', position: {layer: 'M00'}};
const cliff = {id: 'cliff', position: {layer: 'M10'}};
const item = {id: 'shield'};
const site = {siteId: 'chest', access: {level: 'walk'}};
const catalog = {itemsAt: () => ['armor', item.id], getBySite: () => ({site})};
const world = 'intact';

test('the same endpoint pair produces a fresh address for each direction', () => {
  const pickup = {itemId: 'shield', siteId: 'chest', sourceId: 'chest-drop', claimId: 'first'};
  const other = {itemId: 'key', siteId: 'door'};
  const stop = {destination: 'lake'};
  assert.deepEqual(tripLocation(stop, pickup, world), {page: 'guide', ...pickup, origin: 'lake', world});
  assert.deepEqual(tripLocation(pickup, stop, world),
    {page: 'explore', fromSite: 'chest', fromItem: 'shield', itemId: 'lake', world});
  assert.deepEqual(tripLocation(pickup, other, world),
    {page: 'guide', fromSite: 'chest', fromItem: 'shield', ...other, world});
  assert.deepEqual(tripLocation(other, pickup, world),
    {page: 'guide', fromSite: 'door', fromItem: 'key', ...pickup, world});
  assert.deepEqual(tripLocation(pickup, null, world),
    {page: 'explore', fromSite: 'chest', fromItem: 'shield', world});
  assert.deepEqual(tripLocation(stop, {destination: 'cliff', routeId: 'old', section: 9}, world),
    {page: 'explore', origin: 'lake', destination: 'cliff', world});
});

test('a blocked return still has endpoints, without the outgoing route or step', () => {
  const leg = {page: 'march', depart: lake.id, world, section: 3, then: 'later', routeId: 'edge'};
  const back = reverseTrip(leg, {state: 'march', origin: lake, item: cliff});
  assert.deepEqual(back, {page: 'explore', origin: cliff.id, destination: lake.id, world});
  assert.deepEqual(reverseTrip(back, {state: 'grace', item: lake, approach: {state: 'blocked'}}),
    {page: 'explore', origin: lake.id, destination: cliff.id, world});
});

test('a clipped leg keeps the full trip endpoints when swapping from either side', () => {
  const origin = departureSite(catalog, site.siteId, item.id);
  const leg = {page: 'guide', fromSite: origin.id, fromItem: item.id, itemId: 'key', siteId: 'door', world};
  const branch = {origin, fromSite: origin.id, item: {id: 'key'}, site: {siteId: 'door'}};
  const landmark = {id: 'fork', position: lake.position};
  for (const preview of [{origin, item: landmark}, {origin: landmark, item: branch.item, site: branch.site}]) {
    assert.deepEqual(reverseTrip(leg, {...preview, branch}), reverseTrip(leg, branch));
  }
});

test('a selected drop survives a round trip through the same site', () => {
  const guide = {page: 'guide', origin: lake.id, itemId: item.id, siteId: site.siteId, world};
  const back = reverseTrip({...guide, mode: 'travel'}, {item, site, origin: cliff});
  assert.deepEqual(back, {page: 'explore', fromSite: site.siteId, fromItem: item.id, itemId: lake.id, world});
  const origin = departureSite(catalog, back.fromSite, back.fromItem);
  assert.deepEqual(reverseTrip(back, {state: 'interrupted', origin, fromSite: origin.id, item: lake}), guide);
  assert.equal(departureSite(catalog, site.siteId).itemId, 'armor');
  assert.equal(departureSite(catalog, site.siteId, 'unrelated').itemId, 'armor');
});

test('swapping two pickups preserves both sites and their selected rewards', () => {
  const origin = departureSite(catalog, site.siteId, item.id);
  const leg = {page: 'guide', fromSite: origin.id, fromItem: item.id, itemId: 'key', siteId: 'door', world};
  assert.deepEqual(reverseTrip(leg, {origin, fromSite: origin.id, item: {id: 'key'}, site: {siteId: 'door'}}),
    {page: 'guide', fromSite: 'door', fromItem: 'key', siteId: origin.id, itemId: item.id, world});
});

test('a picker, shared link, absent destination or recorded-only pickup cannot be swapped', () => {
  for (const page of ['cycle', 'shared', 'graces', 'nearby', 'chain'])
    assert.equal(reverseTrip({page}, {origin: lake, item: cliff}), undefined);
  const page = 'explore';
  assert.equal(reverseTrip({page}, {item: lake}), undefined);
  assert.equal(reverseTrip({page, origin: lake.id}, {item: lake}), undefined);
  assert.equal(reverseTrip({page: 'guide', origin: lake.id}, {item, site: {...site, access: {level: 'recorded'}}}), undefined);
});
