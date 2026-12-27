import assert from 'node:assert/strict';
import {test} from 'node:test';
import {withGrantReview} from './共享领取.mjs';
import {checkCategories} from './玩家内容.mjs';

function sample() {
  const inputs = {'player-sources': '1'.repeat(64)};
  const source = (sourceId, items, places) => ({
    sourceId, items, sites: places.map(siteId => ({siteId, claimId: siteId})),
    action: '与集物虫交谈', finish: '查看置物包',
    details: {mode: 'group', rewards: items.map(itemId => ({itemId, quantity: 1}))},
  });
  const sources = [source('first', ['book', 'flower'], ['hill']),
    source('other', ['book'], ['road', 'camp']), source('boss', ['rune'], ['castle']),
    source('tower', ['rune'], ['top'])];
  const old = {inputs, sources, items: ['book', 'flower', 'rune'].map(id => ({id}))};
  const sequence = [{source: 'boss', action: '击败首领'}, {source: 'tower', action: '恢复力量'}];
  const raw = {sources: Object.fromEntries(sources.map(s => [s.sourceId, {...s, sites: s.sites.map(p => p.siteId)}])),
    items: {book: {}, flower: {}, rune: {sequence: sequence.map(step => ({...step, note: '核查记录'}))}}};
  const book = {kind: 'lot', rows: [5], flags: [22], items: ['book'], claimId: 'road', aliases: ['camp']};
  const flower = {kind: 'lot', rows: [6], flags: [23], items: ['flower'], claimId: 'hill/flower', aliases: []};
  const review = {schema: 'shared-grants@1', sourceSha256: inputs['player-sources'], evidenceSha256: '2'.repeat(64),
    entries: {
      first: {fields: ['action', 'finish'], sites: ['hill'], actions: [book, flower]},
      other: {fields: ['action', 'finish'], sites: ['road', 'camp'], actions: [structuredClone(book)]},
    }, split: {hill: ['road', 'hill/flower']}};
  const table = {schema: 'catalog-categories@1', binding: {schema: 'catalog-category-inputs@1', inputs},
    byItem: {book: null, flower: null, rune: null}};
  const current = structuredClone(old);
  current.sources[0].details.mode = 'item';
  current.sources[0].details.rewards[0].sharedId = 'road';
  current.sources[0].details.rewards[1].sharedId = 'hill/flower';
  current.sources[1].details.rewards[0].sharedId = 'road';
  current.items[2].sequence = sequence;
  current.previousClaims = {camp: ['road'], hill: ['road', 'hill/flower']};
  return {old, raw, review, table, current};
}

test('the former hill entry branches, but two later locations lead to the same cookbook', () => {
  const {old, raw, review, table, current} = sample();
  const {catalog, counts} = withGrantReview(old, raw, review);
  assert.deepEqual(counts, {sources: 2, claims: 2, aliases: 1, split: 1, previousClaims: 2, sequences: 1});
  checkCategories(current, catalog, table);
  assert.throws(() => checkCategories(current, old, table), assert.AssertionError);
  for (const mutate of [
    row => row.previousClaims.hill.pop(),
    row => row.previousClaims.hill.reverse(),
    row => row.previousClaims.castle = ['road'],
    row => row.previousClaims.camp = ['hill/flower'],
    row => delete row.previousClaims.camp,
    row => row.items[2].sequence.reverse(),
    row => row.items[2].sequence[0].note = '核查记录',
    row => row.items[2].sequence[0].action = '恢复力量',
    row => delete row.items[2].sequence,
    row => row.items[0].sequence = [],
    row => row.sources[0].details.mode = 'group',
    row => row.sources[1].details.mode = 'item',
    row => row.sources[0].details.rewards[1].sharedId = 'road',
    row => row.sources[1].details.rewards[0].quantity++,
    row => row.sources[2].details.rewards[0].sharedId = 'road',
  ]) {
    const changed = structuredClone(current);
    mutate(changed);
    assert.throws(() => checkCategories(changed, catalog, table), assert.AssertionError);
  }
});

test('reject misplaced sites, mismatched evidence, conflicting triggers and ambiguous aliases', () => {
  for (const mutate of [
    r => r.sourceSha256 = '3'.repeat(64),
    r => r.evidenceSha256 = '',
    r => r.entries.other.sites.reverse(),
    r => r.entries.first.fields.pop(),
    r => r.entries.other.actions[0].claimId = 'hill',
    r => r.entries.other.actions[0].flags = [999],
    r => r.entries.other.actions[0].aliases.push('hill'),
    r => r.entries.other.actions[0].aliases = [],
    r => r.entries.first.actions[1].items = ['book'],
    r => r.entries.first.actions[1].rows = [],
    r => r.entries.first.actions[1].claimId = 'castle',
    r => r.split.hill.reverse(),
    r => r.split.camp = ['road', 'hill/flower'],
    (r, old) => old.sources[0].details.rewards[1].sharedId = 'wrong',
    (r, old, raw) => raw.items.rune.sequence[0].source = 'first',
  ]) {
    const {old, raw, review} = sample();
    mutate(review, old, raw);
    assert.throws(() => withGrantReview(old, raw, review), assert.AssertionError);
  }
});

test('a gesture taught at either a site or a task uses the same original gesture number', () => {
  const {old, raw, review} = sample();
  const task = structuredClone(old.sources[1]);
  Object.assign(task, {sourceId: 'task', sites: [], taskClaimId: 'talk'});
  old.sources.push(task);
  raw.sources.task = {...raw.sources.other, sites: []};
  review.entries.task = {...structuredClone(review.entries.other), sites: []};
  for (const id of ['first', 'other', 'task']) {
    raw.sources[id].rewards = [{item: 'book', param: 27}];
    const action = review.entries[id].actions[0];
    Object.assign(action, {kind: 'gesture', rows: [27], flags: [], aliases: ['camp', 'talk']});
  }
  assert.deepEqual(withGrantReview(old, raw, review).catalog.previousClaims.talk, ['road']);
  raw.sources.task.rewards[0].param++;
  assert.throws(() => withGrantReview(old, raw, review), /task gesture/);
});

test('two guaranteed rows at one spot share a claim and neither flag can be reused', () => {
  function run(mutate = () => {}) {
    const {old, raw, review} = sample();
    const pickup = old.sources[0], original = raw.sources.first;
    pickup.method = original.kind = '固定拾取';
    original.rewards = pickup.items.map(item => ({item}));
    raw.sites = {hill: {sameSpot: 'hill'}};
    const action = {kind: 'lot', rows: [11, 10], flags: [72, 71], items: [...pickup.items], claimId: 'hill', aliases: []};
    review.entries.first.actions = [action];
    review.split = {};
    mutate(action, review.entries.other.actions[0], raw);
    return withGrantReview(old, raw, review).catalog.sources[0].details;
  }
  const details = run();
  assert.equal(details.mode, 'group');
  assert.deepEqual(details.rewards.map(r => r.sharedId), ['hill', 'hill']);
  for (const mutate of [
    a => a.flags = [71, 71],
    a => a.flags.push(73),
    a => a.rows = [10, 12],
    a => a.items.reverse(),
    (a, other) => other.flags = [71],
    (a, other) => other.rows = [10],
    (a, other, raw) => delete raw.sites.hill.sameSpot,
    (a, other, raw) => raw.sources.first.rewards[1].action = '再领取一次',
  ]) assert.throws(() => run(mutate), assert.AssertionError);
});

test('a partial drop lists only retained items and keeps an existing collection', () => {
  const {old, raw, review} = sample();
  const source = old.sources[0];
  const original = raw.sources.first;
  original.kind = '地图角色掉落';
  original.action = '死亡时可能留下笔记、花、铠甲。';
  original.rewards = [{item: 'book', name: '笔记'}, {item: 'flower', name: '花'}, {item: 'armor', name: '铠甲'}];
  source.action = '死亡时可能留下笔记、花。';
  source.finish = '查看获得物品的提示，确认已取得当前所选物品。';
  source.details.rewards[1].sharedId = 'collection:23';
  review.entries.first.actions[1].claimId = 'collection:23';
  review.entries.first.actions[0].aliases.push('hill');
  review.entries.other.actions[0].aliases.push('hill');
  review.split = {};
  const run = () => withGrantReview(old, raw, review).catalog.sources[0].details;
  assert.equal(run().mode, 'group');
  assert.deepEqual(run().rewards.map(r => r.sharedId), ['road', 'collection:23']);
  source.action = original.action;
  assert.throws(run, assert.AssertionError);
});
