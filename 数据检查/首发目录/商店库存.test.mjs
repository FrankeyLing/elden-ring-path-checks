import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createCatalog} from '@elden-ring-path/program/catalog';
import {verifyStock} from './商店库存.mjs';

const snapshot = '8'.repeat(64);
function sample() {
  const offers = ['stall', 'husks'];
  const book = {sources: {}, retiredSites: {former: 'absent'}};
  const item = {id: 'kit', kind: 'item', name: '工具皮袋', en: '', aliases: []};
  const position = {layer: 'M00', point: [1, 2]};
  const sources = [...offers, 'independent'].map((sourceId, i) => {
    const siteId = 'site-' + sourceId;
    const price = i === 1 ? '500 卢恩' : '300 卢恩';
    const sharedStock = i < offers.length ? {flag: 10, quantity: 1, sources: offers} : undefined;
    const method = '商店购买';
    book.sources[sourceId] = {kind: method, sites: [siteId], sharedStock, rewards: [{item: 'kit', stock: 1, price}]};
    const claimId = sharedStock ? 'stock:10' : sourceId;
    const site = {siteId, claimId, name: '摊位', area: '集市', position,
      access: {routeId: 'guide', origin: 'home', level: 'walk', meters: 10}};
    const rewards = [{itemId: 'kit', name: item.name, quantity: 1, stock: 1, price}];
    return {sourceId, sites: [site], method, title: '商店', items: ['kit'], taskClaimId: null,
      action: '购买', finish: '领取', requirements: [],
      details: {mode: 'group', needs: [], rewards, flags: [], alternatives: [], repeat: ''}};
  });
  book.sources.absent = {kind: '商店购买', rewards: [{item: 'kit'}], merchantEvidence: {original: [{siteId: 'former'}]}};
  const grace = {...item, kind: 'grace', id: 'home', name: '赐福', area: '集市', position};
  const data = {format: 1, audience: 'internal', snapshotId: snapshot, rulesVersion: '1',
    sources, items: [item], graces: [grace], withdrawn: {former: 'absent'}};
  return {book, data};
}

function check({book, data}) {
  return verifyStock(book, createCatalog(data, snapshot, 'internal'));
}

test('同一份库存可以有两种报价，售罄后保留独立商店', () => {
  assert.deepEqual(check(sample()), {groups: 1, offers: 2, retired: 1, rejected: 2, pages: 1});
});

test('领取组拆分、独立商店误合并、改价或遗漏撤回地点都必须报错', () => {
  for (const change of [
    data => data.sources[1].sites[0].claimId = 'other',
    data => data.sources[2].sites[0].claimId = 'stock:10',
    data => data.sources[1].details.rewards[0].price = '300 卢恩',
    data => delete data.withdrawn.former,
  ]) {
    const fixture = sample();
    change(fixture.data);
    assert.throws(() => check(fixture), assert.AssertionError);
  }
});
