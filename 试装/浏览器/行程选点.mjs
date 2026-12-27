import {hasRestoredGraces} from '../版本.mjs';
import assert from 'node:assert/strict';

const cave = 'grace_shadow_realm_rivermouth_cave';
const bridge = 'grace_gravesite_plain_main_greatbridge_north';
const resin = 'item_knot_resin';
const pickup = 'site-0453cbc1959cea0f456a';

export async function verifyItinerary(open, url, report, capture) {
  const page = await open({width: 1440, height: 900});
  const panel = page.locator('#page');
  const action = (name, id) => panel.locator('[data-action="' + name + '"]' + (id ? '[data-id="' + id + '"]' : ''));
  const pin = page.locator('.erm-pin[data-id="' + bridge + '"]');
  const query = key => new URL(page.url()).searchParams.get(key);
  const count = total => panel.getByRole('status').filter({hasText: '共 ' + total + ' 处'}).waitFor();
  async function checkTarget(from) {
    assert.equal(query('from'), from);
    assert.equal(query('item'), resin);
    assert.equal(query('site'), pickup);
    const stops = panel.locator('.itinerary .stop');
    assert.deepEqual(await stops.locator('strong, h1').allInnerTexts(), [from === cave ? '河尾洞窟' : '大桥北方', '瘤脂']);
    assert.match(await stops.last().innerText(), /「大桥北方」西南侧/);
  }

  await page.goto(url + '?page=graces');
  const served = action('served');
  await served.waitFor();
  // Both builds share a program version. A broken layer control alone must not skip this test.
  // 两版的程序版本号相同。只有旧版文案和旧版组件同时匹配才跳过，不能因分区按钮丢失而跳过。
  if (await served.innerText() === '有步行路线') {
    assert.equal(await page.evaluate(async () => 'itinerary' in await import('./player/views/elements.js')), false);
    assert.equal(await action('grace-layer').count(), 0);
    report.itinerary = 'legacy-no-grace-layers';
    await page.close();
    return;
  }
  await action('origin', cave).click();
  await action('reset-origin').waitFor();
  const zoomOut = page.locator('.erm-map[data-plane="M10"] [data-tool="minus"]');
  await zoomOut.waitFor();
  if (!await pin.isVisible()) await zoomOut.click();
  await pin.click();
  const source = action('source', pickup).filter({hasText: '瘤脂'});
  await source.waitFor();
  assert.equal(query('from'), cave);
  assert.equal(query('destination'), bridge);
  await source.click();
  await panel.locator('.itinerary').getByRole('heading', {name: '瘤脂', exact: true}).waitFor();
  await checkTarget(cave);

  await action('graces').click();
  await count(155);
  assert.equal(await action('grace-layer', 'M10').getAttribute('aria-pressed'), 'true');
  assert.equal(await action('depart').count(), 0);
  await action('grace-layer', 'all').click();
  await count(610);
  await served.click();
  const version = await page.locator('html').getAttribute('data-program');
  const origins = hasRestoredGraces(version) || version === '1.0.0-alpha.28' ? 10 : 8;
  await count(origins);
  const choices = await action('origin').allInnerTexts();
  assert.equal(choices.length, origins);
  assert(choices.every(text => /幽影之地/.test(text) && /步行 \d+ 米/.test(text)));
  assert.match(choices[0], /大桥北方[\s\S]*步行 38 米/);
  await action('locate', bridge).click();
  await pin.waitFor();
  await checkTarget(cave);
  await page.reload();
  await count(origins);
  assert.deepEqual(await action('origin').allInnerTexts(), choices);
  await checkTarget(cave);
  await capture(page, 'itinerary');

  await action('locate', bridge).click();
  await pin.click();
  await action('mode', 'walk').filter({hasText: '步行 38 米'}).waitFor();
  await checkTarget(bridge);
  report.cases.push('itinerary-pickup', 'itinerary-walking-origins');
  // Claiming an item must preserve the chosen start and the exact destination on reload.
  // 领取后刷新页面，核对原起点和选定的那处取物点都没有改变。
  await action('mode', 'walk').click();
  await panel.getByRole('button', {name: '查看最后一步'}).click();
  const claim = action('claim');
  await claim.waitFor();
  const before = page.url();
  await claim.click();
  const undo = panel.getByRole('button', {name: '撤销领取'});
  await undo.waitFor();
  assert.equal(page.url(), before);
  await page.reload();
  await undo.waitFor();
  assert.equal(page.url(), before);
  assert.deepEqual(['from', 'item', 'site'].map(query), [bridge, resin, pickup]);
  await undo.click();
  await panel.getByRole('button', {name: '已拿到物品'}).waitFor();
  assert.equal(page.url(), before);
  report.cases.push('claim-preserves-journey');
  await page.close();
}
