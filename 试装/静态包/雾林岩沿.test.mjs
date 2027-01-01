import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mistwoodDescents} from './实测跳落.mjs';
import {checkDetourProof} from './低处绕行.mjs';

const part = (from, to) => ({floor: 'm60', reverse: true, anchors: [from, to]});

function crossing(routeId, [upper, lower]) {
  const link = {kind: 'native_transfer', rise: -13.4323, meters: 0, forward: true, reverse: false};
  const prior = {routeId, canDepart: true, parts: [part('A', 'B'), part('C', 'D')], links: [link]};
  const proof = {...prior, parts: [part('A', upper), part(lower, 'D')],
    links: [{...link, kind: 'stone_steps', rise: -12.9618}]};
  return {proof, prior};
}

test('Mistwood preserves each landing on its own terrain even when the positions match', () => {
  const sites = [...mistwoodDescents.values()];
  assert.equal(sites.filter(site => site.tile === 'm60_44_38_00').length, 15);
  assert.equal(sites.filter(site => site.tile === 'm60_44_38_10').length, 15);
  assert.equal(mistwoodDescents.size, 30);
  for (const [id, site] of mistwoodDescents) {
    const other = sites.find(row => row.tile !== site.tile);
    assert.deepEqual([site.from, site.to], [other.from, other.to]);
    const {proof, prior} = crossing(id, site.anchors);
    checkDetourProof(id, proof, prior);
    for (const anchors of [other.anchors, [site.anchors[0], other.anchors[1]], [other.anchors[0], site.anchors[1]]])
      assert.throws(() => checkDetourProof(id, crossing(id, anchors).proof, prior));
  }
});

test('the descent cannot gain a return, change rise or move the pickup', () => {
  for (const [id, {anchors}] of mistwoodDescents) {
    const {proof, prior} = crossing(id, anchors);
    for (const change of [
      record => {record.links[0].reverse = true;},
      record => {record.links[0].rise = -13.4323;},
      record => {record.parts[1].anchors[1] = 'E';},
      record => {record.parts[1].reverse = false;},
    ]) {
      const copy = structuredClone(proof);
      change(copy);
      assert.throws(() => checkDetourProof(id, copy, prior));
    }
    assert.throws(() => checkDetourProof(id, proof, prior, {returnStep: true}));
  }
});
