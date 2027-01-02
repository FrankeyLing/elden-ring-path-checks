import assert from 'node:assert/strict';
import {realpathSync} from 'node:fs';
import {launch, stageSite, stop} from './本机服务.mjs';

const talisman = 'site-7649fb3279e83e239052';
const stone = 'site-162a0f77547fb463b465';
const grace = 'grace_caelid_dragonbarrow_cave';
const seed = 'site-0812fc41957d8e897e8e';
const source = 'grace_avenue_balcony';
const target = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_forsaken_depths';

async function checkWell(page, url) {
  const route = {
    page: 'guide', item: 'weapon_fingerprint_stone_shield', source: 'src-a984d42dcad3b3e5e1e4',
    site: 'site-f0570ce4c6d37cfa9107', from: 'grace_leyndell_royal_capital_main_lower_capital_church',
  };
  await page.goto(url + '?' + new URLSearchParams({...route, claim: route.source + ':' + route.site}));
  const guide = page.locator('.profile-guide').first();
  const slider = guide.locator('svg');
  await guide.getByRole('button', {name: '从井沿下井'}).click();
  assert.match(await guide.innerText(), /首次进入时，须从井底一侧依次推开两道门/);
  assert.equal(await guide.locator('.profile-break').count(), 0);
  // Both ends of each ladder must share the same walking distance.
  // 每架梯子的上下两端必须显示相同的步行里程。
  const steps = [
    '龙翼下方的井沿，423 米 · 升高 1 米', '从梯脚走向铁门，423 米 · 下降 9 米',
    '推开井底铁门，431 米', '右转找第二架梯子，444 米',
    '顺第二架梯子下行，449 米 · 下降 8 米', '穿过鼠群通道，449 米 · 下降 18 米',
    '在拐角转向东南，473 米', '沿长廊走向楼梯，482 米', '转到楼梯上方，516 米',
    '沿楼梯下行，524 米', '在平台上找木门，535 米', '推开地底大道的木门，562 米',
    '地底大道入口木门内侧，566 米 · 下降 24 米',
  ];
  for (const [i, text] of steps.entries()) {
    if (i) await slider.press('ArrowRight');
    assert.ok((await slider.getAttribute('aria-valuetext')).startsWith(text), text);
    assert.ok((await guide.locator('.profile-number').innerText()).includes(`第 ${i + 5} / 20 步`));
    if (i === 0) await page.locator('.erm-map[data-scene="m11_00_00_00"][data-floor="-72"]').waitFor();
  }
  await page.locator('.erm-map[data-scene="m35_00_00_00"][data-floor="-96"]').waitFor();
  await guide.getByText('回到全程').click();
  await guide.getByText('逐步查看路线').waitFor();
  assert.match(await guide.innerText(), /1868 米 · 下降 304 米/);
  await slider.press('End');
  await guide.locator('.profile-leg').filter({hasText: '弃置恶兆的大教堂 → 指纹石盾'}).waitFor();
  assert.match(await guide.innerText(), /取物 · 第 16 \/ 16 步/);
}

async function checkPickup(page, url) {
  const from = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside';
  await page.goto(url + '?page=guide&item=weapon_fingerprint_stone_shield&from=' + from);
  const guide = page.locator('.profile-guide');
  const slider = guide.locator('svg');
  const button = name => page.getByRole('button', {name, exact: true});
  async function totals() {
    await slider.waitFor();
    assert.equal(await page.locator('#page .elevation').count(), 1);
    assert.match(await guide.innerText(), /1263 米 · 下降 270 米/);
    assert.equal(await slider.getAttribute('aria-valuemax'), '84');
  }
  await totals();
  await button('逐步查看路线').click();
  await guide.getByText('地底大道旁 → 弃置恶兆的底层').waitFor();
  await page.locator('.erm-map[data-floor="-108"]').waitFor();
  await button('回到全程').click();
  await button('从「弃置恶兆的大教堂」开始取物').click();
  await guide.getByText('弃置恶兆的大教堂 → 指纹石盾').waitFor();
  assert.match(await guide.innerText(), /1104 米 · 下降 200 米/);
  await guide.getByText('上一步', {exact: true}).click();
  await guide.getByText('弃置恶兆的底层 → 弃置恶兆的大教堂').waitFor();
  await guide.getByText('下一步', {exact: true}).click();
  await guide.getByText('弃置恶兆的大教堂 → 指纹石盾').waitFor();
  await slider.press('End');
  await page.locator('.erm-map[data-scene="m35_00_00_00"][data-floor="-372"]').waitFor();
  assert.match(await guide.innerText(), /取物 · 第 16 \/ 16 步/);
  await button('回到全程').click();
  await button('确认已击败蒙格').click();
  await button('已击败蒙格 · 撤销').waitFor();
  await totals();
  await page.reload();
  await totals();
  await button('当地攻略').click();
  await button('查看全程').waitFor();
  assert.equal(await guide.count(), 0);
  await button('查看全程').click();
  await totals();
}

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
  await guide.getByRole('button', {name: '从井沿下井'}).click();
  await guide.locator('.profile-instruction').filter({hasText: '顺第一架梯子'}).waitFor();
  await slider.press('End');
  await guide.locator('.profile-instruction').filter({hasText: '抵达「弃置恶兆的底层」'}).waitFor();
  for (const [floor, label] of [[-288, '从竖井下站'], [-144, '乘升降机下行']]) {
    await slider.press('ArrowLeft');
    await guide.locator('.profile-instruction').filter({hasText: label}).waitFor();
    await page.locator('.erm-map[data-scene="m35_00_00_00"][data-floor="' + floor + '"]').waitFor();
  }
  await guide.getByText('回到全程').click();
  await guide.getByText('逐步查看路线').waitFor();
  await checkWell(page, url);
  await checkPickup(page, url);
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
    console.log(viewport.width, 'endpoint selection, swap, well and floor checks passed');
  }
} finally {
  await browser.close();
  if (!live) stop(site.player, site.resources);
}
