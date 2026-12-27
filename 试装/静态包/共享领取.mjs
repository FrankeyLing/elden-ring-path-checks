import assert from 'node:assert/strict';
import {recordId} from '@elden-ring-path/program/catalog';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';

function positive(value) {
  return Number.isSafeInteger(value) && value > 0;
}

// A partial drop must name only the rewards retained by the reviewed catalog.
// 裁剪掉落清单后，说明中只能列出核准目录保留的奖励。
function checkInstructions(source, original) {
  const id = source.sourceId;
  const partial = original.kind === '地图角色掉落' && original.rewards.length > source.items.length;
  if (!partial) {
    assert.equal(source.action, original.action, id + '.action');
    assert.equal(source.finish, original.finish, id + '.finish');
    return;
  }
  const kept = original.rewards.filter(r => source.items.includes(r.item));
  checkUniqueKeys(kept.map(r => r.item), source.items, id);
  const names = rows => rows.map(r => r.name).join('、');
  assert(original.action.includes(names(original.rewards)), id);
  assert.equal(source.action, original.action.replace(names(original.rewards), names(kept)), id + '.action');
  assert.equal(source.finish, '查看获得物品的提示，确认已取得当前所选物品。', id + '.finish');
}

// Every flag on a multi-lot pickup must describe the same interaction and the same scene object.
// 一次拾取涉及多个标志时，各行必须对应同一次交互和同一个场景物件。
function checkPickup(source, entry, action, raw) {
  const {items, rows, flags} = action;
  const id = source.sourceId;
  assert.equal(source.method, '固定拾取', id);
  assert.equal(entry.actions.length, 1, id);
  assert.deepEqual(items, source.items, id);
  assert.equal(flags.length, items.length, id);
  const sorted = [...rows].sort((a, b) => a - b);
  assert(sorted.every((row, i) => row === sorted[0] + i), id);
  const spot = raw.sites[entry.sites[0]]?.sameSpot;
  assert(spot && entry.sites.every(site => raw.sites[site]?.sameSpot === spot), id);
  const original = raw.sources[id];
  assert.equal(original.kind, source.method, id);
  assert.deepEqual(original.rewards.map(r => r.item), items, id);
  assert(original.rewards.every(r => r.rate === undefined && !r.action), id);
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
  const triggers = new Map(), grants = new Map(), records = new Map(), lots = new Map();
  const sources = old.sources.map(source => {
    const id = source.sourceId;
    if (!pending.has(id)) return source;
    const entry = pending.get(id);
    pending.delete(id);
    checkUniqueKeys(Object.keys(entry), ['fields', 'sites', 'actions'], id);
    assert.deepEqual(entry.fields, ['action', 'finish'], id);
    assert(entry.fields.every(field => typeof source[field] === 'string' && source[field].trim()), id);
    checkInstructions(source, raw.sources[id]);
    assert.deepEqual(entry.sites, raw.sources[id].sites, id);
    assert.deepEqual(entry.sites, source.sites.map(s => s.siteId), id);
    assert.equal(source.details.mode, 'group', id);
    const rewardIds = new Map();
    for (const action of entry.actions) {
      checkUniqueKeys(Object.keys(action), ['kind', 'rows', 'flags', 'items', 'claimId', 'aliases'], id);
      const {kind, rows, flags, items, claimId, aliases} = action;
      assert(['lot', 'gesture'].includes(kind) && Array.isArray(items) && items.length, id);
      assert(Array.isArray(rows) && rows.length === items.length && rows.every(positive), id);
      assert.equal(new Set(rows).size, rows.length, id);
      assert(Array.isArray(flags) && flags.every(positive) && new Set(flags).size === flags.length, id);
      assert(typeof claimId === 'string' && claimId && Array.isArray(aliases), id);
      if (kind === 'lot') {
        assert(flags.length > 0, id);
        if (flags.length > 1) checkPickup(source, entry, action, raw);
        if (claimId.startsWith('collection:')) assert(flags.length === 1 && claimId === 'collection:' + flags[0], id);
        for (const [i, row] of rows.entries()) {
          const slot = {flag: flags[i] ?? flags[0], item: items[i]};
          if (lots.has(row)) assert.deepEqual(lots.get(row), slot, id);
          lots.set(row, slot);
        }
      }
      if (kind === 'gesture') {
        assert.equal(flags.length, 0, id);
        assert.equal(items.length, 1, id);
        const original = raw.sources[id].rewards.find(r => r.item === items[0]);
        assert.equal(rows[0], original?.param, id + ' gesture');
      }
      const events = (kind === 'gesture' ? rows : flags).map(n => kind + ':' + n);
      for (const event of events) {
        assert.equal(triggers.get(event) ?? claimId, claimId, id);
        triggers.set(event, claimId);
      }
      if (grants.has(claimId)) {
        const known = grants.get(claimId);
        checkUniqueKeys(known.events, events, claimId);
        if (flags.length > 1) assert.deepEqual(events.map(event => known.items[known.events.indexOf(event)]), items, id);
        assert.deepEqual(known.aliases, aliases, claimId);
      } else grants.set(claimId, {events, aliases, items});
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
    const splits = source.sites.some(site => Object.hasOwn(review.split, site.claimId)) ||
      !source.sites.length && Object.hasOwn(review.split, source.taskClaimId);
    const mode = splits ? 'item' : source.details.mode;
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
