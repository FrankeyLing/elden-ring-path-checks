import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkCategories, checkConnections, checkGraces, checkTrace} from './玩家内容.mjs';

const id = 'walk-ruins';
const walk = {
  id, schema: 1, origin: 'gate', version: 'one',
  parts: [{points: [[1, 2, 3], [2, 2, 4]]}, {points: [[3, 4, 1]]}],
  returnParts: [{points: [[3, 4, 1], [1, 2, 3]]}],
  guide: {steps: [['开门', 2]], length: 3, labels: ['石门'], levels: [1], relief: 0},
  retrace: {steps: [['向南', 2]], labels: ['赐福'], length: 2},
  receipt: {start: 'gate', end: 'chest', bridgeStop: {grace: 'tower'}, crossMap: false,
    gaps: [{detail: '用钥匙解除封印', reason: 'seal', mechanism: {kind: 'seal', flag: 'open', stoneswordKeys: 1}}]},
};
const source = structuredClone(walk);
source.receipt.auditNotes = 'local';
source.guide.evidence = ['local'];
source.parts[0].mesh = 'private';

test('Keep both directions, the fog seal and its exact cost', () => {
  checkTrace(walk, source);
  for (const change of [
    row => row.parts.reverse(),
    row => row.returnParts[0].points.pop(),
    row => row.guide.steps[0][0] = '跳下',
    row => delete row.guide.levels,
    row => delete row.retrace,
    row => row.receipt.gaps[0].mechanism.stoneswordKeys++,
    row => row.receipt.gaps[0].mechanism.flag = 'unrelated',
    row => row.receipt.bridgeStop.grace = 'wrong',
    row => row.parts[0].mesh = 'private',
  ]) {
    const changed = structuredClone(walk);
    change(changed);
    assert.throws(() => checkTrace(changed, source), /walk-ruins/);
  }
});

function fixture(hash, changes = {}) {
  const proof = {routeId: id, digest: hash, canDepart: false, links: [], ...changes};
  return {
    manifest: {resources: {'connections/ab': {}}},
    edition: {resource: async () => new TextEncoder().encode(JSON.stringify({[id]: proof}))},
    entries: new Map([[id, {sha256: hash, prefix: 'ab'}]]),
  };
}

test('Connections may only replace the digest with that of the current trace', async () => {
  const old = fixture('old');
  assert.equal(await checkConnections(fixture('new'), old, new Set()), 1);
  await assert.rejects(checkConnections(fixture('new', {digest: 'old'}), old, new Set()), /walk-ruins/);
  await assert.rejects(checkConnections(fixture('new', {canDepart: true}), old, new Set()), /walk-ruins/);
  const missing = fixture('new');
  missing.entries.set('walk-other', {sha256: 'other', prefix: 'ab'});
  await assert.rejects(checkConnections(missing, old, new Set()), /walk-other/);
});

test('A crater walk is required at the original grace but cannot be used as a junction', async () => {
  const book = {
    pairs: {gate: {tower: 'ordinary'}},
    routes: {ordinary: ['gate', 'tower', 12, 3]},
    crater: {ordinary: ['after-impact', 23, 4]},
  };
  const starts = new Map();
  const variants = checkGraces(starts, book);
  assert.deepEqual([...variants], ['after-impact']);
  assert.equal(starts.get('after-impact'), 'gate');
  assert.throws(() => checkGraces(new Map(), {...book, crater: {other: ['wrong']}}), /wrong/);
  assert.throws(() => checkGraces(new Map(), {...book, crater: {ordinary: ['ordinary']}}), /ordinary/);

  const candidate = fixture('new');
  const baseline = fixture('old');
  await assert.rejects(checkConnections(candidate, baseline, variants), /after-impact/);
  candidate.entries.set('after-impact', {sha256: 'variant'});
  assert.equal(await checkConnections(candidate, baseline, variants), 1);
  await assert.rejects(checkConnections(candidate, baseline, new Set([id])), /Unexpected proof/);
});

test('Only a category supported by the same source snapshot may be added', () => {
  const old = {
    snapshotId: 'archive', rulesVersion: 'one', inputs: {'player-sources': 'fixed'},
    items: [{id: 'spell', name: '星光'}, {id: 'sword', name: '托莉娜剑'}],
  };
  const {snapshotId, rulesVersion, inputs} = old;
  const table = {
    schema: 'catalog-categories@1', binding: {schema: 'catalog-category-inputs@1', snapshotId, rulesVersion, inputs},
    byItem: {spell: 'sorcery', sword: null},
  };
  const current = structuredClone(old);
  current.items[0].category = 'sorcery';
  assert.deepEqual(checkCategories(current, old, table), {accessory: 0, spirit_ash: 0, sorcery: 1, incantation: 0});
  for (const mutate of [
    row => row.items.reverse(),
    row => row.items[1].category = 'accessory',
    row => row.items[1].category = null,
    row => delete row.items[0].category,
    row => row.items[0].name = '星光碎片',
    row => row.items[0].category = 'incantation',
    row => row.snapshotId = 'new',
    (_, t) => delete t.byItem.sword,
    (_, t) => t.byItem.extra = null,
    (_, t) => t.binding.snapshotId = 'new',
    (_, t) => t.binding.rulesVersion = 'two',
    (_, t) => t.binding.inputs['player-sources'] = 'new',
    (row, t) => row.items[0].category = t.byItem.spell = 'unknown',
  ]) {
    const [copy, altered] = structuredClone([current, table]);
    mutate(copy, altered);
    assert.throws(() => checkCategories(copy, old, altered), assert.AssertionError);
  }
});
