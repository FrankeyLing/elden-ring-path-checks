import assert from 'node:assert/strict';
import {realpathSync} from 'node:fs';
import {launch, stageSite, stop} from './本机服务.mjs';

const talisman = 'site-7649fb3279e83e239052';
const stone = 'site-162a0f77547fb463b465';
const grace = 'grace_caelid_dragonbarrow_cave';
const seed = 'site-0812fc41957d8e897e8e';
const source = 'grace_avenue_balcony';
const target = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_forsaken_depths';

async function check(browser, url, viewport) {
  const page = await browser.newPage({viewport, hasTouch: true});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = (action, id) => page.locator('#page [data-action="' + action + '"]' +
    (id ? '[data-id="' + id + '"]' : '')).first();
  const swap = page.locator('#swap');
  const input = page.locator('#search');
  async function find(name, id) {
    await input.fill(name);
    await input.press('Enter');
    await button('item', id).click();
  }
  async function trip(expected) {
    await page.waitForURL(u => Object.entries(expected).every(([k, v]) => u.searchParams.get(k) === v));
    await swap.waitFor();
    assert(await page.locator('#page').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  }
  await page.goto(url + '?page=explore');
  await button('graces').waitFor({state: 'attached'});
  await find('大山羊护符', 'accessory_bull_goat_s_talisman');
  await button('set-end', talisman).click();
  await page.locator('.grace-filters').waitFor();
  await page.reload();
  await page.locator('.grace-filters').waitFor();
  await find('温热石', 'item_warming_stone');
  await button('preview', stone).click();
  await button('from-site', stone).click();
  const forward = {fromSite: stone, fromItem: 'item_warming_stone', site: talisman, item: 'accessory_bull_goat_s_talisman'};
  await trip(forward);
  assert.match(await page.locator('#page').innerText(), /温热石.*125 米/u);
  await swap.click();
  await trip({fromSite: talisman, site: stone, item: forward.fromItem, fromItem: forward.item});
  await swap.click();
  await trip(forward);

  // The return to the cave grace is blocked. Keep both ends so the next swap works.
  // 从护符返回赐福的方向受阻。保留两端，玩家才能再次交换。
  await button('from-site', talisman).click();
  await button('reset-origin').waitFor();
  await find('龙墓洞窟', grace);
  await trip({fromSite: talisman, item: grace});
  assert.equal(await button('step').count(), 0);
  await swap.click();
  await trip({from: grace, site: talisman});
  await page.locator('#clearTrip').click();
  await button('graces').waitFor();
  for (const key of ['from', 'fromSite', 'fromItem', 'site', 'item', 'destination'])
    assert.equal(new URL(page.url()).searchParams.get(key), null);

  // A plain lookup can start the same trip without opening the origin picker first.
  // 直接从物品攻略搜索下一件物品，也能把新地点设为原行程的起点。
  await find('大山羊护符', forward.item);
  await button('set-end', talisman).waitFor();
  await find('温热石', forward.fromItem);
  await button('preview', stone).click();
  await button('from-site', stone).click();
  await trip(forward);
  await button('from-site', talisman).click();
  await button('reset-origin').waitFor();
  await find('黄金种子', 'item_golden_seed');
  await button('preview', seed).click();
  await button('set-end', seed).click();
  await trip({fromSite: talisman, site: seed});
  await swap.click();
  await trip({fromSite: seed, site: talisman});

  await page.goto(url + '?' + new URLSearchParams({page: 'explore', from: source, destination: target}));
  const guide = page.locator('.profile-guide').first();
  const slider = guide.locator('svg');
  await slider.waitFor();
  const box = await slider.boundingBox();
  await page.mouse.click(box.x + box.width * .17, box.y + 16);
  await guide.locator('.profile-instruction').filter({hasText: '按文字走'}).waitFor();
  await slider.press('End');
  await guide.locator('.profile-instruction').filter({hasText: '抵达「弃置恶兆的底层」'}).waitFor();
  for (const [floor, label] of [[-288, '从竖井下站'], [-144, '乘升降机下行']]) {
    await slider.press('ArrowLeft');
    await guide.locator('.profile-instruction').filter({hasText: label}).waitFor();
    await page.locator('.erm-map[data-scene="m35_00_00_00"][data-floor="' + floor + '"]').waitFor();
  }
  await guide.getByText('回到全程').click();
  await guide.getByText('逐步查看路线').waitFor();
  assert.deepEqual(errors, []);
  await page.close();
}

const [root, data] = process.argv.slice(2);
const live = root.startsWith('https://');
const site = live ? {url: root} : await stageSite(realpathSync(root), realpathSync(data), 'local', []);
const browser = await launch();
try {
  for (const viewport of [{width: 390, height: 844}, {width: 1440, height: 910}]) {
    await check(browser, site.url, viewport);
    console.log(viewport.width, 'endpoint selection, swap, text and floor checks passed');
  }
} finally {
  await browser.close();
  if (!live) stop(site.player, site.resources);
}
