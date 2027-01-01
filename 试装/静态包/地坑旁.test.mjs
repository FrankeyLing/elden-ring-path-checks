import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gladeDescents} from './实测跳落.mjs';
import {checkDetourProof} from './低处绕行.mjs';
import {readGladeApproach} from './中层步行.mjs';

const part = (from, to) => ({floor: 'm60', reverse: true, anchors: [from, to]});

test('the glade pickups use the surveyed jump and leave the lower path reversible', () => {
  assert.equal(gladeDescents.size, 16);
  for (const [routeId, {anchors: [upper, lower]}] of gladeDescents) {
    const link = {kind: 'native_transfer', rise: -6.9839, meters: 0, forward: true, reverse: false};
    const prior = {routeId, canDepart: true, parts: [part('A', 'B'), part('C', 'D')], links: [link]};
    const proof = {...prior, parts: [part('A', upper), part(lower, 'D')],
      links: [{...link, kind: 'stone_steps', rise: -10.5688}]};
    checkDetourProof(routeId, proof, prior);
    for (const change of [
      p => {p.links[0].reverse = true;},
      p => {p.links[0].rise = -6.9839;},
      p => {p.parts[0].anchors[1] = 'B';},
      p => {p.parts[1].anchors[0] = 'C';},
      p => {p.parts[1].anchors[1] = 'E';},
      p => {p.parts[1].reverse = false;},
      p => {p.parts[1].floor = 'm61';},
    ]) {
      const copy = structuredClone(proof);
      change(copy);
      assert.throws(() => checkDetourProof(routeId, copy, prior));
    }
    assert.throws(() => checkDetourProof(routeId, proof, prior, {returnStep: true}));
    for (const fault of [{reverse: true}, {rise: -10.5688}, {kind: 'stone_steps'}])
      assert.throws(() => checkDetourProof(routeId, proof, {...prior, links: [{...link, ...fault}]}));
  }
});

test('a restricted or unpublished path cannot supply the shared glade approach', async () => {
  const routeId = 'walk-04f6288222a6b7', siteId = 'site-cfe056f2dab916c66216';
  const origin = 'grace_limgrave_weeping_peninsula_beside_the_crater_pocked_glade';
  const access = {routeId, level: 'walk', origin, meters: 130};
  const tables = ['terrain', 'gates', 'thresholds', 'returns', 'returnVia'];
  const rules = {oneWay: [], sharedPaths: {}, ...Object.fromEntries(tables.map(k => [k, {}]))};
  const blocked = (sites, restrictions) => assert.rejects(
    readGladeApproach({}, {sources: [{sites}]}, restrictions), {code: 'ERR_ASSERTION'});
  for (const change of [{level: 'local'}, {level: 'recorded'}, {origin: 'other'}, {meters: 131}])
    await blocked([{siteId, access: {...access, ...change}}], rules);
  const site = {siteId, access};
  for (const sites of [[], [site, site], [{siteId: 'other', access}]]) await blocked(sites, rules);
  for (const table of tables) await blocked([site], {...rules, [table]: {[routeId]: ['locked']}});
  await blocked([site], {...rules, oneWay: [routeId]});
  await blocked([site], {...rules, sharedPaths: {[origin]: {keys: [routeId]}}});
});
