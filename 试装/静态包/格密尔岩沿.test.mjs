import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gelmirDescents} from './实测跳落.mjs';
import {checkDetourProof} from './低处绕行.mjs';
import {checkGelmirApproach} from './格密尔岩沿.mjs';

const part = (from, to) => ({floor: 'm60', reverse: true, anchors: [from, to]});

test('the Gelmir pickups use the surveyed jump and leave the lower path reversible', () => {
  assert.equal(gelmirDescents.size, 12);
  for (const [routeId, {anchors: [upper, lower]}] of gelmirDescents) {
    const link = {kind: 'native_transfer', rise: -1.9547, meters: 0, forward: true, reverse: true};
    const prior = {routeId, canDepart: true, parts: [part('A', 'B'), part('C', 'D')], links: [link]};
    const proof = {...prior, parts: [part('A', upper), part(lower, 'D')],
      links: [{...link, kind: 'stone_steps', rise: -2.6673, reverse: false}]};
    checkDetourProof(routeId, proof, prior);
    for (const change of [
      p => {p.links[0].reverse = true;},
      p => {p.links[0].rise = -1.9547;},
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
    for (const fault of [{reverse: false}, {rise: -2.6673}, {kind: 'stone_steps'}])
      assert.throws(() => checkDetourProof(routeId, proof, {...prior, links: [{...link, ...fault}]}));
  }
});

test('a closed gate or missing bridge approach invalidates all twelve descents', async () => {
  const id = 'walk-8114b01dee9532', origin = 'grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite';
  const sites = [id, ...gelmirDescents.keys()].map(routeId => ({
    siteId: routeId === id ? 'site-3572139f2d50eb821ad0' : routeId,
    access: {routeId, level: 'walk', origin, meters: 218},
  }));
  const tables = ['terrain', 'gates', 'thresholds', 'returns', 'returnVia'];
  const rules = {oneWay: [...gelmirDescents.keys()], sharedPaths: {}, ...Object.fromEntries(tables.map(k => [k, {}]))};
  const blocked = (rows, limits) => assert.rejects(checkGelmirApproach({}, {sources: [{sites: rows}]}, limits),
    {code: 'ERR_ASSERTION'});
  await blocked(sites.slice(1), rules);
  await blocked([...sites, sites[0]], rules);
  await blocked(sites, {...rules, oneWay: [...rules.oneWay, id]});
  await blocked(sites, {...rules, oneWay: rules.oneWay.slice(1)});
  for (const key of [id, ...gelmirDescents.keys()]) {
    for (const table of tables) await blocked(sites, {...rules, [table]: {[key]: ['locked']}});
    await blocked(sites, {...rules, sharedPaths: {[origin]: {keys: [key]}}});
  }
});
