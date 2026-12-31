import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkGroundProof, checkGroundRoster, groundChange} from './共用山坡.mjs';

const river = 'grace_gravesite_plain_main_ellac_river_downstream';
const coast = 'grace_gravesite_plain_cerulean_coast_cerulean_coast';
const id = 'walk-5a3ec8e5328b7a';
const last = 'ddcc4b2d533e2e8e790b1607';

test('a redirected pickup retains the old local grace and original distance', () => {
  const access = {origin: river, meters: 600, level: 'recorded', routeId: id};
  const site = {position: {layer: 'M10'}, access: {...access, meters: 187, origin: coast, level: 'walk'}};
  assert.deepEqual(groundChange(access, site), {priorOrigin: river, priorMeters: 600});
  assert.throws(() => groundChange({...access, origin: coast}, site));
  assert.throws(() => groundChange({...access, level: 'walk'}, site));
  assert.throws(() => groundChange(access, {...site, position: {layer: 'M00'}}));
  assert.throws(() => groundChange(access, {...site, access: {...site.access, origin: river}}));
});

test('the slope cannot introduce a fictitious turn or silently move the original station', () => {
  const old = {routeId: id, parts: [{anchors: [last]}],
    links: Array.from({length: 8}, () => ({kind: 'native_transfer', forward: true, reverse: false}))};
  const anchors = ['a59b7d45ae95da345904ff85', 'e261853a0077065d5f0b2240', ...Array(32).fill(null), last];
  const next = {routeId: id, parts: [{anchors, floor: 'm61', reverse: true}], canDepart: true, links: []};
  checkGroundProof(id, next, old);
  for (const change of [
    p => p.parts[0].anchors[18] = last,
    p => p.parts[0].anchors[0] = last,
    p => p.parts[0].anchors.pop(),
    p => p.parts[0].floor = 'm60',
    p => p.links.push(old.links[0]),
  ]) {
    const bad = structuredClone(next);
    change(bad);
    assert.throws(() => checkGroundProof(id, bad, old));
  }
  assert.throws(() => checkGroundRoster(new Map(), new Map(), {groundApproaches: 138}, {}));
});
