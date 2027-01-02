import assert from 'node:assert/strict';
import {observeLines} from './混合行程.mjs';

const mushroom = 'site-2e0169ca752104551583';
const shield = 'site-d2233c64bdc8ceb6b3cd';
const pinion = 'site-04a8c9cb6ebd49fc3d54';
const firstTower = 'site-d1b4ac75bcc6eda35794';
const spiral = 'site-f00847ef1beba1e16038';
const seed = 'site-982a6bc6b7da77be2482';
const fruit = 'site-d125fc57c2a700659e8a';
const cliffs = 'grace_lake_facing_cliffs';
const shack = 'grace_stormhill_shack';
const gate = 'grace_gatefront';
const lake = 'grace_limgrave_main_agheel_lake_north';
const castle = 'grace_castle_front';

// Keep the recorded route geometry with its data edition. / 各版路线分别核对实测轨迹。
function expectedRoutes(version) {
  return version === '1.0.0-alpha.134' ? {
    shield: [409, 26, [3, 3, 3, 2, 2, 2, 3, 3, 23, 2, 4, 4, 4]],
    selected: [3, 3, 2, 2, 2, 3, 3, 23, 2, 4, 4, 4],
    lastStep: 7, castleDistance: 1045,
    tower: [27, [5, 3, 3, 5, 6, 15, 6, 2, 4, 2, 2, 3, 6, 2, 2]],
    fruit: [52, 121, 2, 5, 3, 3],
    returnTrip: [3, 3, 8, 7, 17, 9, 8, 5, 80, 12, 2, 6, 7, 8, 28, 5, 2],
  } : {
    shield: [410, 19, [14, 23, 11]],
    selected: [5, 9, 23, 11],
    lastStep: 4, castleDistance: 1046,
    tower: [37, [5, 3, 3, 2, 4, 6, 3, 4, 4, 6, 2, 2, 3, 2, 2, 2, 2, 3, 2, 2, 3, 2, 2, 2, 3, 2, 2]],
    fruit: [52, 121, 6, 5],
    returnTrip: [5, 8, 7, 17, 9, 8, 5, 80, 12, 2, 6, 7, 8, 28, 6],
  };
}

async function checkTrip(open, url, width, height, capture, swap, routes) {
  const page = await open({width, height});
  await page.addInitScript(observeLines);
  const panel = page.locator('#page');
  const chart = panel.locator('.elevation svg');
  const action = (key, id) => panel.locator('[data-action="' + key + '"]' + (id == null ? '' : '[data-id="' + id + '"]'));
  const pin = (kind, id) => page.locator('.erm-pin[data-kind="' + kind + '"][data-id="' + id + '"]');

  function location(fromSite, item, site = null, section = null) {
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('fromSite'), fromSite);
    assert.equal(params.get('from'), null);
    assert.equal(params.get('item'), item);
    assert.equal(params.get('site'), site);
    assert.equal(params.get('section'), section);
  }

  async function switchPlane(id) {
    const button = page.locator('#layers [data-id="' + id + '"]');
    if (await button.isVisible()) await button.click();
    else await page.selectOption('#layerSelect', id);
  }

  async function depart(site) {
    await action('from-site', site).click();
    await action('reset-origin').waitFor();
    location(site, null);
  }

  async function choose(name, id) {
    await page.locator('#search').fill(name);
    await page.locator('#search').press('Enter');
    await panel.getByRole('heading', {name, exact: true}).waitFor();
    await action('item', id).click();
  }

  async function checkDeparture(item) {
    await action('drop-origin').waitFor();
    location(mushroom, item);
    assert.equal(await action('graces').count(), 0);
    assert.equal(await panel.locator('.itinerary .stop strong').innerText(), originName);
  }

  async function lines(gold, active, dotted = []) {
    await page.waitForFunction(n => globalThis.observedPaths().gold.length === n, gold.length);
    const drawing = await page.evaluate(include => globalThis.observedPaths(include), active !== undefined);
    assert.deepEqual(drawing, {gold, dotted, ...(active && {active})});
    assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  }

  async function overview(origin, meters, count, gold) {
    await panel.locator('.elevation svg[aria-valuemax="' + count + '"]').waitFor();
    await pin('start', origin).waitFor();
    await pin('end', 'end').waitFor();
    assert.match(await panel.innerText(), new RegExp('\\b' + meters + ' 米'));
    await lines(gold);
  }

  async function currentStep() {
    await panel.locator('.elevation svg[aria-valuenow="2"]').waitFor();
    await page.locator('.erm-pin[data-id="step:1"][aria-pressed="true"]').waitFor();
    location(mushroom, 'weapon_gilded_greatshield', shield, '1');
    const title = await panel.locator('.step h2').innerText();
    assert((await chart.getAttribute('aria-valuetext')).includes(title));
    await lines(routes.selected);
    return title;
  }

  // A temporary query can outlive the page. Reopen the current trip even when
  // its destination was selected while reading a different route.
  // 临时搜索页刷新后应能返回当前行程，即使玩家是在另一条路线中选定的终点。
  async function lookup(name, step, gold) {
    const place = page.getByRole('button', {name: '回到' + name, exact: true});
    const active = await page.evaluate(() => globalThis.observedPaths(true).active);
    await page.locator('#search').fill('黄金种子');
    await page.locator('#search').press('Enter');
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await action('item', 'item_golden_seed').waitFor();
      assert((await place.innerText()).includes(step));
      await lines(gold, active);
    }
    await place.click();
    await place.waitFor({state: 'hidden'});
  }

  async function interrupted(origin, layer) {
    await action('from-site', origin).waitFor();
    await page.locator('.erm-map[data-plane="' + layer + '"]').waitFor();
    await pin('end', castle).waitFor();
    location(origin, castle);
    assert.equal(await action('step').count(), 0);
    assert.equal(await chart.count(), 0);
    await lines([]);
  }

  // Both stop icons must be reachable outside the sheet, including the diamond at a busy grace.
  // 窄屏面板不能遮住起终点。即使终点赐福周围聚集了许多地点，也要保留菱形标记。
  async function endpoints(start, end) {
    for (const [kind, id] of [['start', start], ['end', end]]) {
      const mark = pin(kind, id);
      await mark.locator('.erm-face[data-icon="' + kind + '"] svg').waitFor();
      assert(await mark.evaluate(node => {
        const box = node.getBoundingClientRect();
        return node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }), kind + ' pin is covered');
    }
  }

  async function mixed(origin, item, site, links, gold) {
    const query = new URLSearchParams({page: site ? 'guide' : 'explore', fromSite: origin, item});
    if (site) query.set('site', site);
    await page.goto(url + '?' + query);
    const list = panel.locator('.waypoints[data-overview="ready"]');
    const walks = list.locator('[data-action="travel-walk"]');
    async function verify() {
      await list.waitFor();
      location(origin, item, site);
      assert.equal(await page.locator('#caption').textContent(), '本次行程');
      assert.deepEqual(await walks.evaluateAll(rows => rows.map(b => [b.dataset.from, b.dataset.to])), links);
      await endpoints(origin, site ? 'end' : item);
      await lines(gold, [], [2]);
    }
    await verify();
    const leg = site ? 1 : 2;
    const marker = pin('directions', 'directions:' + leg);
    assert.equal(await marker.locator('.erm-face').innerText(), '1');
    await marker.click();
    await list.locator('li[data-leg="' + leg + '"][aria-current="step"] .directions[data-number="1"]').waitFor();
    await verify();
    await capture(page, (site ? 'pickup-mixed-item-' : 'pickup-mixed-grace-') + width);
    if (site) {
      await walks.last().click();
      await overview(cliffs, 27, 3, [5]);
      location(null, item, site);
    } else {
      await walks.first().click();
      await overview(origin, 135, 6, [14]);
      location(origin, gate);
    }
    await page.goBack();
    await verify();
  }

  await page.goto(url + '?page=guide&item=item_mushroom&site=' + mushroom);
  await depart(mushroom);
  const originName = await panel.locator('h1').innerText();
  // The altered headband has several pages of locations, unlike the original form.
  // 轻装头巾有多页领取地点。切换款式、翻页和刷新时都要保留出发地点。
  const headband = 'armor_commoner_s_headband';
  await choose('居民头巾', headband);
  await checkDeparture(headband);
  const form = panel.locator('select[data-field="form"]');
  await form.selectOption('居民头巾（轻装）');
  await action('sites', 30).click();
  await action('sites', 0).waitFor();
  await checkDeparture(headband);
  const pick = await action('preview').first().getAttribute('data-id');
  await page.reload();
  await action('sites', 0).waitFor();
  await checkDeparture(headband);
  assert.equal(await form.inputValue(), '居民头巾（轻装）');
  assert.equal(await action('preview').first().getAttribute('data-id'), pick);
  await capture(page, 'pickup-choices-' + width);
  await action('home').click();
  await action('reset-origin').waitFor();
  location(mushroom, null);
  await choose('亚基尔湖北方', lake);
  await overview(mushroom, 328, 14, [14, 23]);
  location(mushroom, lake);
  assert.doesNotMatch(await action('step', 0).last().innerText(), /从终点出发/);
  await lookup('亚基尔湖北方', '共 14 步', [14, 23]);
  await overview(mushroom, 328, 14, [14, 23]);
  location(mushroom, lake);

  // Keep the pickup origin through search, location preview and a fresh browser load.
  // 搜索、预览领取地点和重新载入页面时，起点都应保留为原先的取物点。
  await choose('金黄大盾', 'weapon_gilded_greatshield');
  await checkDeparture('weapon_gilded_greatshield');
  await action('preview', shield).click();
  await action('choose', shield).click();
  await overview(mushroom, ...routes.shield);
  location(mushroom, 'weapon_gilded_greatshield', shield);
  await capture(page, 'pickup-trip-' + width);
  await action('step', 0).first().click();
  await action('all').waitFor();
  await action('step', 1).click();
  const step = await currentStep();
  await page.reload();
  assert.equal(await currentStep(), step);
  await lookup('金黄大盾', '第 2 步 · ' + step, routes.selected);
  assert.equal(await currentStep(), step);
  await capture(page, 'pickup-resume-' + width);
  await action('all').click();
  await action('continue-item').click();
  await action('claim').first().waitFor();
  location(null, 'weapon_gilded_greatshield', shield);
  await overview(lake, 82, 5, [11]);

  // Changing the plane must not silently replace the departure or draw a connecting line.
  // 跨位面选点时，保留起点并清空旧轨迹。玩家仍可返回取物点对应的赐福。
  await depart(shield);
  await choose('城前镇', castle);
  await interrupted(shield, 'M10');
  await depart(shield);
  await pin('start', shield).waitFor();
  await switchPlane('M01');
  await page.locator('.erm-map[data-plane="M01"]').waitFor();
  await pin('start', shield).waitFor({state: 'hidden'});
  await switchPlane('M00');
  await pin('start', shield).waitFor();
  await page.reload();
  await pin('start', shield).waitFor();
  await choose('城前镇', castle);
  await interrupted(shield, 'M10');
  await action('item', lake).click();
  await overview(shield, 82, 5, [11]);
  location(shield, lake);

  // The monster only spawns after the boss fight, even when arriving from another pickup.
  // 即使从另一个取物点走来，也必须先击败首领，目标敌人才会出现。
  await page.goto(url + '?page=guide&item=item_glass_shard&site=site-00d1fc3faa0c32a188ac&fromSite=site-0776d2f374cde897b4df');
  const condition = panel.getByText(/瑟涅桑克斯被击败后/);
  await condition.waitFor();
  await action('step', routes.lastStep).first().click();
  await action('all').waitFor();
  await condition.waitFor();

  // The outward walk contains an eleven-metre drop. The same two traces cannot be used uphill.
  // 去程中途要跳下约十一米的岩台。返程不能沿这两段轨迹逆向攀升。
  await page.goto(url + '?page=guide&item=item_flight_pinion&site=' + pinion);
  await overview(castle, routes.castleDistance, 32, [80, 56]);
  await depart(pinion);
  await choose('城前镇', castle);
  await interrupted(pinion, 'M10');
  assert.equal(await action('item', castle).count(), 0);
  await depart(pinion);
  await choose('亚基尔湖北方', lake);
  const checkReturn = action('item', castle);
  assert.equal(await checkReturn.innerText(), '查询能否返回出发赐福');
  await checkReturn.click();
  await interrupted(pinion, 'M10');
  await pin('start', pinion).waitFor();
  assert.equal(await action('item', castle).count(), 0);
  await capture(page, 'pickup-drop-' + width);
  if (swap) {
    const reverse = page.getByRole('button', {name: '交换起点和终点', exact: true});
    await reverse.click();
    await overview(castle, routes.castleDistance, 32, [80, 56]);
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('from'), castle);
    assert.equal(params.get('item'), 'item_flight_pinion');
    assert.equal(params.get('site'), pinion);
    await page.reload();
    await reverse.click();
    await interrupted(pinion, 'M10');
    await capture(page, 'swap-endpoints-' + width);

    await page.goto(url + '?page=explore&item=' + lake);
    await action('set-end', lake).click();
    await page.waitForURL(current => current.searchParams.get('destination') === lake);
    await page.reload();
    await page.getByRole('searchbox', {name: /^(按名称查找赐福|搜索物品或赐福)$/u}).fill('关卡前方');
    await action('origin', gate).click();
    await action('destination', lake).waitFor();
    await lines([23]);
    await reverse.click();
    await action('destination', gate).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('from'), lake);
    await lines([23]);
    await capture(page, 'destination-first-' + width);
  }

  // This climb reuses the same trail across several forks. Advancing one step
  // should move one highlight and the elevation cursor to the next span.
  // 从第一塔爬向螺旋塔时，同一条取物路线经过多个岔口。前进到下一段时，
  // 高差图的游标应同步移动，地图只能高亮当前一段。
  await page.goto(url + '?page=guide&fromSite=' + firstTower + '&item=weapon_golden_bolt&site=' + spiral);
  const [towerSteps, spans] = routes.tower;
  await overview(firstTower, 296, towerSteps, spans);
  for (const [index, gold, active, position] of [
    [2, spans.toSpliced(1, 1), [3], '22 米 · 升高 1 米'],
    [3, spans.with(2, 2), [2], '32 米 · 升高 5 米'],
  ]) {
    await action('step', index).click();
    await page.locator('.erm-pin[data-id="step:' + index + '"][aria-pressed="true"]').waitFor();
    location(firstTower, 'weapon_golden_bolt', spiral, String(index));
    assert.equal(await chart.getAttribute('aria-valuenow'), String(index + 1));
    assert((await chart.getAttribute('aria-valuetext')).endsWith(position));
    await lines(gold, active);
  }
  await capture(page, 'pickup-spiral-' + width);

  // The broken bridge works downhill only. On the way back the route through Stormveil
  // requires the chapel doors as well as the portcullis and both battlefields.
  // 断桥只可下行。返程要穿过史东薇尔城，须核对圣堂双扇门、正门铁闸和两处战场。
  await mixed(mushroom, cliffs, null, [[mushroom, gate], [gate, shack]], [52, 121, 14, 37]);
  await mixed(seed, 'item_rowa_fruit', fruit, [[seed, shack], [cliffs, fruit]], routes.fruit);
  await page.goto(url + '?page=guide&fromSite=' + fruit + '&item=item_golden_seed&site=' + seed);
  const gates = ['flag:10000800', 'flag:10008540', 'stormveil:portcullis-open', 'flag:10000850'];
  await action('seal').first().waitFor();
  assert.deepEqual(await action('seal').evaluateAll(rows => rows.map(b => b.dataset.id).sort()), gates.toSorted());
  location(fruit, 'item_golden_seed', seed);
  assert.equal(await page.locator('#caption').textContent(), '本次行程');
  await endpoints(fruit, seed);
  await capture(page, 'pickup-mixed-locked-' + width);
  for (const id of gates.slice(0, -1)) {
    assert.equal(await panel.locator('.waypoints').count(), 0);
    assert.equal(await action('step').count(), 0);
    await lines([], []);
    const seal = action('seal', id);
    await seal.click();
    await seal.filter({hasText: '撤销'}).waitFor();
  }
  // Start at world scale to detect a stale camera when the final gate opens.
  // 先查看全图，确认最后一道门解锁后，地图会重新缩放到整条路线。
  const scale = () => page.locator('.erm-map > img').evaluate(img => new DOMMatrix(img.style.transform).a);
  await endpoints(fruit, seed);
  await lines([], []);
  const pair = await scale();
  await page.locator('.erm-tools [data-tool="fit"]').click();
  await page.waitForFunction(previous => new DOMMatrix(document.querySelector('.erm-map > img').style.transform).a < previous, pair);
  const world = await scale();
  await action('seal', gates.at(-1)).click();
  await overview(fruit, 1322, 70, routes.returnTrip);
  assert(await scale() > world);
  await endpoints(fruit, 'end');
  location(fruit, 'item_golden_seed', seed);
  await capture(page, 'pickup-mixed-reverse-' + width);
  await page.close();
}

export async function verifyPickupDeparture(open, url, report, capture, swap, version) {
  const routes = expectedRoutes(version);
  for (const [width, height] of [[390, 844], [1366, 900]]) await checkTrip(open, url, width, height, capture, swap, routes);
  if (swap) report.cases.push('swap-endpoints', 'destination-first');
  report.cases.push('pickup-choices', 'pickup-to-grace', 'pickup-to-pickup', 'pickup-resume',
    'pickup-return', 'pickup-plane', 'pickup-drop', 'pickup-spiral', 'pickup-mixed-grace',
    'pickup-mixed-item', 'pickup-mixed-reverse');
}
