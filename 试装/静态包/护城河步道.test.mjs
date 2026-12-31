import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkMoatRoster, moatChange, tunnel} from './护城河步道.mjs';

const id = 'walk-04d4c2144c8847';
const bank = 'grace_outer_wall_phantom_tree';

test('Retain the old reference / 取物点从坑道接入后保留高岸原记录', () => {
  const before = {origin: bank, routeId: id, meters: 500, level: 'recorded'};
  const site = {position: {layer: 'M00'}, access: {origin: tunnel, routeId: id, meters: 230, level: 'walk'}};
  assert.deepEqual(moatChange(before, site), {priorOrigin: bank, priorMeters: 500, moat: true});
  assert.throws(() => moatChange({...before, level: 'walk'}, site));
  assert.throws(() => moatChange({...before, origin: tunnel}, site));
  assert.throws(() => moatChange(before, {...site, access: {...site.access, origin: bank}}));
  assert.throws(() => moatChange(before, {...site, position: {layer: 'M10'}}));
});

test('Bind the complete shoreline / 护城河步道必须整组复核，保留原有限制', () => {
  const pickups = new Map([[id, {moat: true, priorOrigin: bank, priorMeters: 500, origin: tunnel,
    meters: 230, proof: {digest: 'changed'}}]]);
  const originals = new Map([[id, {sha256: 'original'}]]);
  const rules = {oneWay: [], gates: {}, terrain: {}, thresholds: {}, returnVia: {}, returns: {}, sharedPaths: {}};
  const review = changes => checkMoatRoster(pickups, originals, {moatBranches: 1}, {...rules, ...changes});
  checkMoatRoster(new Map(), new Map(), {}, {});
  assert.throws(() => checkMoatRoster(pickups, originals, {moatBranches: 38}, rules), /moat branches/);
  assert.throws(() => review({}), /verified moat walks/);
  const byRoute = error => error.code === 'ERR_ASSERTION' && error.message === id;
  assert.throws(() => review({oneWay: [id]}), byRoute);
  for (const field of ['gates', 'terrain', 'thresholds', 'returnVia', 'returns'])
    assert.throws(() => review({[field]: {[id]: ['changed']}}), byRoute);
  for (const grace of [bank, tunnel]) {
    assert.throws(() => review({sharedPaths: {[grace]: {}}}),
      error => error.code === 'ERR_ASSERTION' && !error.message.includes('verified moat walks'));
  }
});
