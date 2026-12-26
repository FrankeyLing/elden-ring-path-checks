import assert from 'node:assert/strict';
import {recordId} from '@elden-ring-path/program/catalog';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';

function positive(value) {
  return Number.isSafeInteger(value) && value > 0;
}

// Rebuild the relation from old saved records. A split can never be a direct alias.
// 以旧版实际保存的领取编号为起点重建映射。拆成多份的旧记录不能直接套用别名。
function migration(records, grants, split) {
  const previous = new Map(), ambiguous = new Map(), aliases = new Map();
  for (const [oldId, ids] of records) {
    if (ids.size > 1) ambiguous.set(oldId, [...ids]);
    else if (!ids.has(oldId)) {
      const [target] = ids;
      previous.set(oldId, [target]);
      if (!aliases.has(target)) aliases.set(target, []);
      aliases.get(target).push(oldId);
    }
  }
  assert.deepEqual(split, Object.fromEntries(ambiguous), 'Ambiguous claims');
  for (const [id, action] of grants) {
    assert(!previous.has(id) && !ambiguous.has(id), 'Reused former claim: ' + id);
    checkUniqueKeys(action.aliases, aliases.get(id) ?? [], id);
    if (!records.has(id)) {
      const candidates = [...ambiguous].filter(([, targets]) => targets.includes(id));
      assert(!aliases.has(id) && candidates.some(([oldId]) => id === oldId + '/' + action.items[0]), id);
    }
  }
  return Object.fromEntries([...previous, ...ambiguous]);
}

export function withGrantReview(old, raw, review) {
  checkUniqueKeys(Object.keys(review), ['schema', 'sourceSha256', 'evidenceSha256', 'entries', 'split'], 'grant table');
  assert.equal(review.schema, 'shared-grants@1');
  assert.match(review.sourceSha256, /^[a-f0-9]{64}$/);
  assert.match(review.evidenceSha256, /^[a-f0-9]{64}$/);
  assert.equal(review.sourceSha256, old.inputs['player-sources'], 'Shared grant sources');
  const pending = new Map(Object.entries(review.entries));
  const triggers = new Map(), grants = new Map(), records = new Map();
  const sources = old.sources.map(source => {
    const id = source.sourceId;
    if (!pending.has(id)) return source;
    const entry = pending.get(id);
    pending.delete(id);
    checkUniqueKeys(Object.keys(entry), ['fields', 'sites', 'actions'], id);
    assert.deepEqual(entry.fields, ['action', 'finish'], id);
    for (const field of entry.fields) {
      assert(typeof source[field] === 'string' && source[field].trim(), id);
      assert.equal(source[field], raw.sources[id]?.[field], id + '.' + field);
    }
    assert.deepEqual(entry.sites, raw.sources[id].sites, id);
    assert.deepEqual(entry.sites, source.sites.map(s => s.siteId), id);
    assert.equal(source.details.mode, 'group', id);
    const rewardIds = new Map();
    for (const action of entry.actions) {
      checkUniqueKeys(Object.keys(action), ['kind', 'rows', 'flags', 'items', 'claimId', 'aliases'], id);
      const {kind, rows, flags, items, claimId, aliases} = action;
      assert(['lot', 'gesture'].includes(kind) && Array.isArray(items) && items.length, id);
      assert(Array.isArray(rows) && rows.length === items.length && rows.every(positive), id);
      assert(Array.isArray(flags) && flags.length === (kind === 'lot' ? 1 : 0) && flags.every(positive), id);
      assert(typeof claimId === 'string' && claimId && Array.isArray(aliases), id);
      if (kind === 'gesture') {
        assert.equal(items.length, 1, id);
        const original = raw.sources[id].rewards.find(r => r.item === items[0]);
        assert.equal(rows[0], original?.param, id + ' gesture');
      }
      const trigger = kind + ':' + (flags[0] ?? rows[0]);
      assert.equal(triggers.get(trigger) ?? claimId, claimId, id);
      triggers.set(trigger, claimId);
      if (grants.has(claimId)) {
        const known = grants.get(claimId);
        assert.equal(known.trigger, trigger, claimId);
        assert.deepEqual(known.aliases, aliases, claimId);
      } else grants.set(claimId, {trigger, aliases, items});
      for (const item of items) {
        assert(source.items.includes(item) && !rewardIds.has(item), id + ' ' + item);
        rewardIds.set(item, claimId);
        for (const site of source.sites.length ? source.sites : [undefined]) {
          const previous = recordId(source, item, site);
          assert(previous, id);
          if (!records.has(previous)) records.set(previous, new Set());
          records.get(previous).add(claimId);
        }
      }
    }
    checkUniqueKeys(source.items, rewardIds.keys(), id);
    const rewards = source.details.rewards.map(reward => {
      const sharedId = rewardIds.get(reward.itemId);
      assert(sharedId && (!Object.hasOwn(reward, 'sharedId') || sharedId === reward.sharedId), id);
      return {...reward, sharedId};
    });
    checkUniqueKeys(rewards.map(r => r.itemId), rewardIds.keys(), id);
    const mode = new Set(rewardIds.values()).size > 1 ? 'item' : source.details.mode;
    return {...source, details: {...source.details, rewards, mode}};
  });
  assert(!pending.size, 'Unknown shared grant source: ' + pending.keys().next().value);
  const previousClaims = migration(records, grants, review.split);

  // The unprojected source book fixes both the order and wording of each rune step.
  // 以完整包的原始来源表为准，逐步核对每件大卢恩的获取顺序和原文。
  const bySource = new Map(sources.map(s => [s.sourceId, s]));
  let sequences = 0;
  const items = old.items.map(item => {
    const steps = raw.items[item.id].sequence;
    if (!steps?.length) return item;
    sequences++;
    assert.equal(steps.length, 2, item.id);
    assert.notEqual(steps[0].source, steps[1].source, item.id);
    const sequence = steps.map(({source, action}) => {
      assert(bySource.get(source)?.items.includes(item.id) && typeof action === 'string' && action.trim(), item.id);
      return {source, action};
    });
    return {...item, sequence};
  });
  const splits = Object.keys(review.split).length;
  const total = Object.keys(previousClaims).length;
  const counts = {sources: Object.keys(review.entries).length, claims: grants.size,
    aliases: total - splits, split: splits, previousClaims: total, sequences};
  return {catalog: {...old, items, sources, previousClaims}, counts};
}
