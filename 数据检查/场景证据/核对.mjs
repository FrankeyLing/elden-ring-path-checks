import assert from 'node:assert/strict';
import {isDigest} from '@elden-ring-path/program/release';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';

function fields(row, required, optional = []) {
  assert(row && typeof row === 'object' && !Array.isArray(row), 'Expected an object');
  const known = new Set([...required, ...optional]);
  assert(Object.keys(row).every(key => known.has(key)), 'Unexpected field in the review');
  assert(required.every(key => Object.hasOwn(row, key)), 'Incomplete review');
}

function distinct(keys, label) {
  assert(keys.length && keys.every(id => typeof id === 'string' && /^[a-z][a-z0-9_-]*$/.test(id)),
    'Missing or invalid ' + label);
  checkUniqueKeys(keys, new Set(keys), label);
}

function checkGrant(binding, id, interaction, sites, book, sources) {
  fields(binding, ['site', 'source', 'map', 'part', 'lot', 'event', 'items']);
  const {site, source, map, part, lot, event, items} = binding;
  distinct([site, source], 'grant');
  distinct(items, 'reward');
  assert.equal(sites[site], id, id);
  assert.deepEqual(sources.get(site), [source], id);
  const location = book.sites[site];
  assert.equal(location.role, 'destination', id);
  assert.equal(location.map, map, id);
  assert.equal(location.part, part, id);
  assert.deepEqual(interaction.sites, [site], id);
  assert.deepEqual(interaction.end, location.position, id);
  assert.equal(interaction.mapId, map, id);
  assert.equal(interaction.part, part, id);
  assert.equal(interaction.lot, lot, id);
  assert.equal(interaction.event ?? null, event, id);
  checkUniqueKeys(book.sources[source].rewards.map(row => row.item), items, id);
}

// Only inspect the named evidence field. The same digest in a caption cannot certify a crossing.
// 只核对指定的证据字段。相同摘要即使出现在说明文字里，也不能充当跨越证据。
function marks(receipt, field) {
  if (field === 'survey') {
    const value = receipt.interaction?.support?.survey;
    return value ? [[-1, field, value]] : [];
  }
  const result = [];
  for (const [index, gap] of (receipt.gaps ?? []).entries()) {
    if (field === 'measurement' || field === 'proof') {
      if (gap.mechanism?.[field]) result.push([index, field, gap.mechanism[field]]);
    } else if (gap.stones && Object.hasOwn(gap.stones, field)) {
      assert.equal(gap.reason, 'stone_steps');
      assert.deepEqual(gap.stones.departure, gap.end);
      assert.deepEqual(gap.stones.legs.at(-1).point, gap.start);
      result.push([index, gap.stones[field], gap.stones.digest]);
    }
  }
  return result;
}

export async function verifyScenes(edition, input) {
  fields(input, ['schema', 'snapshot', 'scenes', 'walks']);
  assert.equal(input.schema, 'survey-replay@1');
  assert(isDigest(input.snapshot));
  assert.equal(input.snapshot, edition.version.snapshotId, 'Different snapshot');
  distinct(input.scenes.map(scene => scene.id), 'scene');
  distinct(input.walks.map(row => row.id), 'walk');
  const scenes = new Map();
  for (const scene of input.scenes) {
    fields(scene, ['id', 'field', 'proof']);
    assert.match(scene.field, /^[a-z][a-zA-Z]*$/);
    assert(isDigest(scene.proof));
    scenes.set(scene.id, scene);
  }
  const [walks, book] = await Promise.all([edition.registry('walk-index'), edition.registry('player-sources')]);
  const sources = new Map();
  for (const [source, entry] of Object.entries(book.sources)) {
    for (const site of entry.sites) {
      if (!sources.has(site)) sources.set(site, []);
      sources.get(site).push(source);
    }
  }
  const sites = {...walks.sites, ...walks.partialSites};
  assert.equal(Object.keys(sites).length, Object.keys(walks.sites).length + Object.keys(walks.partialSites).length,
    'A site cannot be in both indexes');
  const used = new Set();
  let bindings = 0;
  let steps = 0;
  for (const row of input.walks) {
    fields(row, ['id', 'origin', 'digest', 'checks'], ['grant']);
    const {id, origin, digest, checks} = row;
    distinct([origin], 'origin');
    assert(isDigest(digest));
    assert.notEqual(!!walks.routes[id], !!walks.partialRoutes[id], id);
    assert.equal((walks.routes[id] ?? walks.partialRoutes[id])[0], origin, id);
    assert.equal((await edition.connection(id, origin)).digest, digest, id);
    const {receipt} = await edition.route(id, origin);
    distinct(checks.map(entry => entry.scene), 'scene on ' + id);
    for (const entry of checks) {
      fields(entry, ['scene', 'points']);
      const scene = scenes.get(entry.scene);
      assert(scene && entry.points.length, id);
      const observed = marks(receipt, scene.field).filter(([, , proof]) => proof === scene.proof);
      assert.deepEqual(observed.map(([i, tag]) => [i, tag]), entry.points, id);
      used.add(scene.id);
      steps += observed.length;
    }
    if (Object.hasOwn(row, 'grant')) {
      checkGrant(row.grant, id, receipt.interaction, sites, book, sources);
      bindings++;
    }
  }
  checkUniqueKeys(used, scenes.keys(), 'survey');
  return {scenes: used.size, routes: input.walks.length, bindings, steps};
}
