import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';
import assert from 'node:assert/strict';
import * as api from '@elden-ring-path/program/catalog';

export function verifyGrants(data, directory) {
  const records = new Set();
  const monuments = new Map();
  const modes = {item: 0, group: 0, mausoleum: 0, renewable: 0};
  const current = typeof api.recordId === 'function';
  assert.equal(!!data.startingClasses, current, 'Expected a matching generation of source details');
  let recipes = 0;
  function check(source, site) {
    const id = site?.claimId ?? source.taskClaimId;
    if (!current) {
      assert(directory.hasClaim(id), id);
      return;
    }
    const {mode, rewards} = source.details;
    const independent = new Set();
    for (const item of site?.eligibleItems ?? source.items) {
      const value = api.recordId(source, item, site);
      const shared = rewards.find(r => r.itemId === item)?.sharedId;
      if (mode === 'renewable') {
        assert.equal(value, null, id);
        assert(!directory.hasClaim(id));
      } else if (mode === 'mausoleum') {
        assert.equal(value, site.mausoleumId);
        assert(!directory.hasClaim(value));
        if (!monuments.has(value)) monuments.set(value, new Set());
        monuments.get(value).add(item);
      } else {
        if (shared) assert.equal(value, shared);
        else if (mode === 'group') assert.equal(value, id);
        else {
          assert.equal(mode, 'item');
          assert.notEqual(value, id);
          assert(!independent.has(value), value);
          independent.add(value);
        }
        assert(directory.hasClaim(value), value);
        records.add(value);
      }
    }
  }

  for (const source of data.sources) {
    if (source.taskClaimId) check(source);
    for (const site of source.sites) check(source, site);
    if (!current) continue;
    modes[source.details.mode]++;
    if (source.method === '制作') {
      const output = source.details.rewards[0].quantity;
      const one = api.craftPlan(source, output);
      const next = api.craftPlan(source, output + 1);
      assert.equal(one.batches, 1);
      assert.equal(next.batches, 2);
      assert(one.materials.length > 0);
      const owned = Object.fromEntries(one.materials.map(m => [m.itemId, m.quantity]));
      const rest = api.craftPlan(source, output + 1, owned);
      assert.deepEqual(rest.materials.map(m => m.missing), one.materials.map(m => m.quantity));
      recipes++;
    }
  }
  if (!current) return;
  const previous = Object.entries(data.previousClaims ?? {});
  for (const [old, current] of previous) {
    assert(!records.has(old) && directory.hasClaim(old) && current.length > 0, old);
    assert(current.every(id => records.has(id)), old);
  }
  checkUniqueKeys(directory.claimIds(), [...records, ...previous.map(([key]) => key)], 'claim');
  assert.deepEqual(new Map(directory.mausoleums().map(row => [row.id, new Set(row.items)])), monuments);
  const kit = directory.startingKit();
  assert.deepEqual(kit.classes.map(row => row.name), data.startingClasses);
  assert.equal(kit.classes.length, 10);
  assert(kit.classes.every(c => c.rows.length > 0));
  assert.equal(kit.keepsakes.length, 9);
  assert.equal(kit.keepsakes.find(row => row.itemId === 'item_stonesword_key')?.quantity, 2);
  const poison = directory.sources('item_poison_grease').find(row => row.method === '制作');
  const {materials} = api.craftPlan(poison, 3, {item_root_resin: 1});
  assert.deepEqual(materials.map(r => [r.name, r.missing]), [['根脂', 2], ['毒花', 3]]);
  assert.equal(data.equipmentSets.length, 2);
  for (const set of data.equipmentSets) {
    for (const item of set.items) assert.deepEqual(directory.setFor(item), set);
  }
  return {modes, records: records.size, mausoleums: monuments.size, recipes,
    classes: kit.classes.length, keepsakes: kit.keepsakes.length, sets: data.equipmentSets.length};
}
