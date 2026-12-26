import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openCatalog} from '@elden-ring-path/program/catalog';
import {digest} from '@elden-ring-path/program/release';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';
import {openTrial} from '../../辅助/试装.mjs';

const shop = {method: '商店购买'};

// Read the groups independently of the catalog. Two different prices can draw on one stock.
// 根据账本独立核对库存。有些货单的报价不同，但卖出一件后会一起扣减。
function inventory(book, directory) {
  const groups = new Map();
  let retired = 0;
  for (const [id, row] of Object.entries(book.sources)) {
    if (row.kind !== shop.method) continue;
    for (const place of row.merchantEvidence?.original ?? []) {
      assert.equal(book.retiredSites[place.siteId], id);
      const result = directory.bookmark([id, place.siteId, row.rewards[0].item].join('~'));
      assert.equal(result.state, 'withdrawn', place.siteId);
      retired++;
    }

    const stock = row.sharedStock;
    if (!stock) continue;
    const key = 'stock:' + stock.flag;
    assert.equal(row.sites.length, 1, id);
    assert.equal(row.rewards.length, 1, id);
    const [{item, stock: count, price}] = row.rewards;
    assert.equal(count, stock.quantity, id);
    const hit = directory.getBySite(item, row.sites[0]);
    assert.equal(hit?.source.sourceId, id, id);
    assert.equal(hit.recordId, key, id);
    assert.equal(hit.site.claimId, key, id);
    const reward = hit.source.details.rewards.find(r => r.itemId === item);
    assert.equal(reward.stock, count, id);
    assert.equal(reward.price, price, id);
    if (!groups.has(key)) groups.set(key, {item, count, offers: new Map()});
    const group = groups.get(key);
    assert.equal(group.item, item, key);
    assert.equal(group.count, count, key);
    group.offers.set(id, row);
  }
  return {groups, retired};
}

export function verifyStock(book, directory) {
  const {groups, retired} = inventory(book, directory);
  let offers = 0, rejected = 0, pages = 0;
  for (const [key, {item, offers: rows}] of groups) {
    assert(rows.size >= 2, key);
    offers += rows.size;
    for (const [id, row] of rows) {
      checkUniqueKeys(row.sharedStock.sources, rows.keys(), id);
      // Keep the item, site and stock unchanged. Only the seller's stage is wrong.
      // 物品、地点和库存都正确，只把货单换成另一阶段的来源。
      for (const other of rows.keys()) {
        if (other === id) continue;
        const result = directory.resolve({sourceId: other, itemId: item, siteId: row.sites[0], claimId: key});
        assert.equal(result.state, 'missing', id);
        rejected++;
      }
    }
    const choices = directory.choices(item, shop);
    const visible = choices.filter(c => !rows.has(c.target.sourceId));
    assert.equal(choices.length - visible.length, rows.size, key);
    const excluded = {excludeClaims: new Set([key])};
    const size = 7;
    for (let i = 0; i < Math.max(1, visible.length); i += size) {
      const page = directory.choicePage(item, shop, i, size, excluded);
      assert.equal(page.total, visible.length, key);
      assert.equal(page.recovered.unclaimed, rows.size, key);
      assert.deepEqual(page.rows.map(c => c.target), visible.slice(i, i + size).map(c => c.target), key);
      pages++;
    }
  }
  return {groups: groups.size, offers, retired, rejected, pages};
}

if (import.meta.main) {
  const [pack, hash, ledger] = process.argv.slice(2);
  assert.equal(process.argv.length, 5, 'Expected PACK MANIFEST_HASH PLAYER_SOURCES');
  const edition = await openTrial(pack, hash);
  const catalog = await edition.registry('catalog');
  const bytes = await readFile(ledger);
  assert.equal(await digest(bytes), catalog.inputs['player-sources'], 'Wrong player ledger');
  const book = JSON.parse(bytes);
  assert.equal(book.snapshotId, edition.version.snapshotId);
  assert.equal(book.rulesVersion, edition.version.rulesVersion);
  const result = verifyStock(book, await openCatalog(edition));
  assert(result.groups && result.retired, 'No shared or withdrawn merchants were tested');
  console.log(JSON.stringify({version: edition.version, ...result}, null, 2));
}
