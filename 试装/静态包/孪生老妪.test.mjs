import assert from 'node:assert/strict';
import {test} from 'node:test';
import {expectedCatalog} from './孪生老妪.mjs';
import {checkCategories} from './玩家内容.mjs';

function sample() {
  const oldNeeds = ['one', 'two'].map(item => ({item, name:item, quantity:1}));
  const needs = oldNeeds.map(n => ({...n, role:'oneOf'}));
  const book = {
    sources: {
      shop: {kind:'商店购买', needs:oldNeeds, bellEvidence:{row:101810, anyBell:[8951,8955]}, rewards:[{item:'scrap'}]},
      chest: {needs:[], rewards:[{item:'one',param:8951},{item:'two',param:8955}]},
    },
    items:{one:{sources:['chest']},two:{sources:['chest']}},
  };
  const evidence = {audit:'previous', selection:'unchanged'};
  const summary = {snapshotId:'same', rulesVersion:'one', inputs:{'player-sources':'locked'},
    reports:{'items.json':'old-items', 'sources.jsonl':'old-sources', 'structural.json':'unchanged'}};
  const card = {sourceId:'shop',items:['scrap'],details:{needs:oldNeeds.map(n =>
    ({itemId:n.item,name:n.name,quantity:1,role:'required'}))}};
  const catalog = {snapshotId:'same',rulesVersion:'one',inputs:summary.inputs,evidence,
    items:[{id:'scrap'}],sources:[card,{sourceId:'chest',items:['one','two']}]};
  const offer = {sourceId:'shop',needs:oldNeeds,proofs:['purchase-row101810-example']};
  const before = {hash:'previous',summary,items:{scrap:{methods:[offer]}},
    sources:[{sourceId:'shop'},{sourceId:'chest'}]};
  const after = structuredClone(before);
  after.hash = 'reviewed';
  after.summary.reports['items.json'] = 'new-items';
  after.summary.reports['sources.jsonl'] = 'new-sources';
  after.sources[0].needs = needs;
  after.sources[1].needs = [];
  after.items.scrap.methods[0].needs = structuredClone(needs);
  return [catalog, book, before, after];
}

test('One bell suffices for Glintstone Scrap and the receipt pins both reports', () => {
  const [prior, book, before, after] = sample();
  const current = expectedCatalog(prior, book, before, after);
  assert.equal(current.evidence.audit,'reviewed');
  assert.deepEqual(current.sources[0].details.needs.map(n => n.role),['oneOf','oneOf']);
  assert.deepEqual(prior.sources[0].details.needs.map(n => n.role),['required','required']);
  const table = {schema:'catalog-categories@1',binding:{schema:'catalog-category-inputs@1',
    snapshotId:'same',rulesVersion:'one',inputs:prior.inputs},byItem:{scrap:null}};
  for (const change of [
    x => x.sources[0].details.needs[0].role = 'required',
    x => x.sources[0].details.needs.pop(),
    x => x.sources[1].items.reverse(),
    x => x.evidence.audit = 'previous',
  ]) {
    const broken = structuredClone(current);
    change(broken);
    assert.throws(() => checkCategories(broken, current, table), assert.AssertionError);
  }
});

test('Reject foreign bells, unrelated changes and mismatched evidence', () => {
  for (const change of [
    ([,b]) => b.sources.shop.bellEvidence.row++,
    ([,b]) => b.sources.shop.bellEvidence.anyBell.reverse(),
    ([,b]) => b.sources.chest.rewards[0].param = 8955,
    ([,,r]) => r.hash = 'different',
    ([,,,r]) => r.summary.reports['structural.json'] = 'changed',
    ([,,,r]) => r.summary.extra = true,
    ([,,,r]) => r.sources[0].needs[1].quantity++,
    ([,,,r]) => r.sources[1].needs.push({item:'surprise'}),
    ([,,,r]) => r.sources.reverse(),
    ([,,,r]) => r.items.scrap.methods[0].needs[1].role = 'required',
    ([,,,r]) => r.items.scrap.methods[0].proofs = [],
    ([,,,r]) => r.items.extra = {},
  ]) {
    const input = sample();
    change(input);
    assert.throws(() => expectedCatalog(...input), assert.AssertionError);
  }
});
