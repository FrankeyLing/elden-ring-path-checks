import {observeLines} from './混合行程.mjs';
import {verifyReturns} from './洞窟返程.mjs';
import {hasMixedRoutes, hasRestoredGraces} from '../版本.mjs';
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
  const ready = hasMixedRoutes(version, 60) ? 11 : hasRestoredGraces(version) || version === '1.0.0-alpha.28' ? 10 : 8;
  // The gates in Belurat and Castle Ensis add possible starts. They must not
  // supply a walking distance until the player confirms the way is open.
  // 塔之镇和恩希斯城的门后新增了候选起点。玩家确认通行前，列表不得给出步行里程。
  const pending = hasMixedRoutes(version, 79) ? 21 : hasMixedRoutes(version, 69) ? 20 : hasMixedRoutes(version, 56) ? 18 : 0;
  async function origins() {
    await count(ready + pending);
    const rows = await action('origin').evaluateAll(nodes => nodes.map(el => [el.dataset.id, el.innerText]));
    assert.equal(rows.length, ready + pending);
    assert.equal(new Set(rows.map(([id]) => id)).size, rows.length);
    assert(rows.every(([, text]) => text.includes('幽影之地')));
    assert(rows.slice(0, ready).every(([, text]) => /步行 \d+ 米/.test(text)));
    assert.match(rows[0][1], /大桥北方[\s\S]*步行 38 米/);
    if (pending) {
      const status = await panel.getByRole('status').innerText();
      assert(status.includes('可步行 ' + ready + ' 处 · 需确认条件 ' + pending + ' 处'));
      if (hasMixedRoutes(version, 60)) {
        assert.match(new Map(rows).get('grace_shadow_realm_belurat_gaol'), /步行 536 米/);
      }
      const locked = new Map(rows.slice(ready));
      assert(locked.has('grace_belurat_tower_settlement') && locked.has('grace_castle_lord_chamber'));
      if (hasMixedRoutes(version, 69)) {
        assert(locked.has('grace_land_of_the_tower_belurat_tower_settlement_stagefront'));
      }
      if (hasMixedRoutes(version, 79)) assert(locked.has('grace_shadow_keep_scadutree_base'));
      for (const text of locked.values()) {
        assert.match(text, hasMixedRoutes(version, 59) ? /步行前需确认通行条件/ : /步行需确认地形或封印/);
        assert.doesNotMatch(text, /步行 \d+ 米/);
      }
    }
    return rows;
  }
  const choices = await origins();
  await action('locate', bridge).click();
  await pin.waitFor();
  await checkTarget(cave);
  await page.reload();
  assert.deepEqual(await origins(), choices);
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

// The shortcut gate matters only on the way up to the library.
// 从讨论室上行到大书库才需核对近路门。
export async function verifyAcademy(open, url, report) {
  const page = await open({width: 390, height: 844});
  const library = 'grace_raya_lucaria_grand_library';
  const parlor = 'grace_debate_parlor';
  const panel = page.locator('#page');
  for (const [from, to] of [[parlor, library], [library, parlor]]) {
    await page.goto(url + '?page=graces&destination=' + to);
    await panel.locator('[data-action="served"]').click();
    await panel.locator('[data-action="served"][aria-pressed="true"]').waitFor();
    const row = panel.locator('[data-action="origin"][data-id="' + from + '"]');
    const text = await row.innerText();
    assert.match(text, /蕾娜菈/);
    assert.match(text, /红狼/);
    assert.equal(text.includes('近路门'), from === parlor);
    assert(text.includes(from === parlor ? '直达需确认 · 3 项' : '直达需确认 · 2 项'));
    assert(await row.evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  report.cases.push('academy-gates');
  await page.close();
}

// Each row starts with the first player version that showed these counts.
// 每行首列是首次出现这组统计值的程序版本。
function pickerCounts(version, history) {
  const row = history.findLast(([since]) => hasMixedRoutes(version, since));
  assert(row, 'Missing picker expectations for ' + version);
  return row.slice(1);
}

// Guided and gated origins, before counting the two capital stairs.
// 下表按顺序列出分段起点数和待确认数，王城的两处阶梯另计。
const castleOrigins = [
  [64, 181, 50], [65, 182, 51], [68, 184, 51], [69, 191, 58], [70, 205, 71],
  [71, 208, 73], [75, 209, 74], [76, 210, 75], [78, 211, 75], [79, 216, 80], [80, 218, 81],
  [81, 221, 84], [85, 222, 85], [89, 223, 85], [90, 224, 85],
];

// Solid, guided and gated counts for the two ends of a mixed journey.
// 起终点两份列表各自记录全程步行数、分段走法数和待确认数。
const graveDestinations = [
  [64, 119, 87, 206], [65, 120, 91, 211], [66, 120, 92, 212], [67, 120, 94, 214],
  [68, 120, 97, 217], [69, 120, 101, 221], [70, 120, 110, 230], [71, 120, 113, 233],
  [74, 120, 115, 235], [75, 120, 117, 237], [76, 120, 118, 238], [79, 120, 123, 243],
  [85, 120, 126, 246],
];
const junctionOrigins = [
  [64, 40, 140, 49], [65, 40, 141, 50], [67, 42, 141, 52], [68, 42, 143, 52],
  [69, 43, 149, 59], [70, 43, 166, 73], [71, 43, 169, 75], [75, 43, 170, 76],
  [76, 44, 170, 77], [78, 44, 171, 77], [79, 44, 176, 82], [80, 44, 178, 83],
  [81, 44, 181, 86], [85, 44, 182, 87], [89, 44, 183, 87], [90, 44, 184, 87],
];

export async function verifyCastle(open, url, report, capture) {
  const page = await open({width: 390, height: 844});
  const hill = 'grace_altus_plateau_main_erdtree_gazing_hill';
  const wall = 'grace_altus_plateau_main_shaded_castle_ramparts';
  const gate = 'grace_altus_plateau_main_shaded_castle_inner_gate';
  const hall = 'grace_altus_plateau_main_castellan_s_hall';
  const panel = page.locator('#page');
  const action = key => panel.locator('[data-action="' + key + '"]');
  const from = id => panel.locator('[data-action="origin"][data-id="' + id + '"]');
  for (const destination of [gate, wall]) {
    await page.goto(url + '?page=graces&destination=' + destination);
    await action('served').click();
    await panel.locator('[data-action="served"][aria-pressed="true"]').waitFor();
    const version = await page.locator('html').getAttribute('data-program');
    const returnWalk = hasMixedRoutes(version, 64);
    const direct = returnWalk || (destination === gate && hasMixedRoutes(version, 62));
    if (returnWalk) {
      // Survey each direction separately. The return uses two rock shelves.
      // 两个方向的实线长度不同，返程要经过两层岩台。
      const other = destination === gate ? wall : gate;
      const meters = destination === gate ? 259 : 232;
      assert.equal(await from(other).locator('.distance').innerText(), '步行 ' + meters + ' 米');
      assert.equal(await action('origin').count(), 2);
      assert.match(await panel.getByRole('status').textContent(), /可步行 1 处 · 需确认条件 1 处/);
      if (destination === wall) assert.match(await from(hall).innerText(), /步行前需确认通行条件/);
    }
    if (destination === gate) {
      await from(hall).waitFor();
      if (direct) {
        assert.match(await from(wall).innerText(), /步行 259 米/);
      }
      assert.match(await from(hall).innerText(), hasMixedRoutes(version, 60) ? /直达需确认.*艾隆梅尔/ : /需确认/);
      assert.doesNotMatch(await panel.getByRole('status').innerText(), /可步行 0 处/);
      await capture(page, 'castle-origins');
      // Preserve focus when a progress update reorders the available origins.
      // 点亮赐福并刷新起点列表后，焦点应留在原来的复选框上。
      const mark = panel.locator('[data-action="lit"][data-id="' + hall + '"]');
      await mark.click();
      await panel.locator('[data-action="lit"][aria-checked="true"][data-id="' + hall + '"]').waitFor();
      assert(await mark.evaluate(el => el === document.activeElement), 'castle origin lost focus');
    }
    // Only the list without a ready walk offers the additional shortcut.
    // 当所有起点都无法直接步行时，列表才会额外提供分段走法按钮。
    const shortcut = panel.getByRole('button', {name: /^查看分段走法 · [0-9]+ 处/});
    if (direct) {
      assert.equal(await shortcut.count(), 0);
      await panel.getByRole('button', {name: '不用传送', exact: true}).click();
    } else await shortcut.click();
    await from(hill).waitFor();
    assert.match(await from(hill).innerText(), /分段走法/);
    if (returnWalk) {
      assert.equal(await from(hill).locator('.distance').innerText(), '分段走法 · 不用快速旅行');
      const [guided, pending] = pickerCounts(version, castleOrigins);
      if (hasMixedRoutes(version, 68)) {
        for (const shack of ['grace_caelid_greyoll_s_dragonbarrow_isolated_merchant_shack',
          'grace_limgrave_weeping_peninsula_isolated_merchants_shack']) {
          assert.equal(await from(shack).locator('.distance').innerText(), '分段走法 · 不用快速旅行');
        }
      }
      // Both capital starts pass through the sanctuary.
      // 王城的这两个起点都要经过黄金树大教堂。
      const stairs = hasMixedRoutes(version, 67) ? ['grace_queens_bedchamber', 'grace_elden_throne'] : [];
      for (const id of stairs) {
        assert.equal(await from(id).locator('.distance').innerText(), '分段走法 · 需确认通行条件');
      }
      assert.equal(await action('origin').count(), 2 + guided + stairs.length);
      const summary = '全程步行 2 处 · 分段走法 ' + (guided + stairs.length) + ' 处，其中 ' + (pending + stairs.length) + ' 处需确认条件';
      assert((await panel.getByRole('status').textContent()).includes(summary), summary);
    }
    assert.equal(new URL(page.url()).searchParams.get('destination'), destination);
    assert.equal(await action('served').getAttribute('aria-pressed'), 'false');
  }
  report.cases.push('castle-origins');
  const version = await page.locator('html').getAttribute('data-program');
  await page.close();
  if (hasMixedRoutes(version, 64)) await verifyGuidedPreview(open, url, report, version);
}

// A gated lift can replace a written section without erasing the rest of a mixed trip.
// 升降机换成带开门条件的实线后，起点和终点列表仍应保留余下的分段走法。
async function verifyGuidedPreview(open, url, report, version) {
  const page = await open({width: 390, height: 844});
  const grave = 'grace_limgrave_stranded_graveyard_stranded_graveyard';
  const fork = 'grace_altus_highway_junction';
  const panel = page.locator('#page');
  const status = panel.getByRole('status');
  for (const reverse of [false, true]) {
    const [solid, guided, pending] = pickerCounts(version, reverse ? junctionOrigins : graveDestinations);
    const query = reverse ? {destination: fork} : {from: grave};
    const action = reverse ? 'origin' : 'end';
    const id = reverse ? grave : fork;
    const row = panel.locator('[data-action="' + action + '"][data-id="' + id + '"]');
    await page.goto(url + '?' + new URLSearchParams({page: 'graces', ...query}));
    await panel.locator('[data-action="served"]').click();
    await panel.locator('[data-action="served"][aria-pressed="true"]').waitFor();
    assert.equal(await row.count(), 0);
    assert.equal(await panel.locator('[data-action="' + action + '"]').count(), solid);
    if (reverse) await panel.locator('[data-action="overland"]').click();
    else await panel.locator('.guide-alternative').filter({hasText: '查看分段走法 · ' + guided + ' 处'}).click();
    await panel.locator('[data-action="overland"][aria-pressed="true"]').waitFor();
    assert.equal(await row.locator('.distance').innerText(), '分段走法 · 需确认通行条件');
    assert.equal(await panel.locator('[data-action="' + action + '"]').count(), solid + guided);
    const summary = '全程步行 ' + solid + ' 处 · 分段走法 ' + guided + ' 处，其中 ' + pending + ' 处需确认条件';
    assert((await status.textContent()).includes(summary), summary);
    await row.click();
    const guide = panel.locator('.waypoints');
    await guide.waitFor();
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('from'), grave);
    assert.equal(params.get('destination'), fork);
    assert.equal(await guide.locator('.passage-summary').innerText(), '10 段可跟线走 · 1 段有实线和文字路标');
    assert.equal(await guide.locator('.passage-condition').count(), 5);
    assert.match(await guide.innerText(), /漂流墓地通往引导之始的石门/);
    assert.match(await guide.innerText(), /迪可达斯符节/);
    assert.equal(await panel.locator('[data-action="destination"]').count(), 0);
  }
  report.cases.push('mixed-gate-pickers');
  if (hasMixedRoutes(version, 78)) await verifyExitChoices(page, url, report, version);
  if (hasMixedRoutes(version, 81)) await verifyReturns(page, url, report, version);
  await page.close();
}

// A new exit may add an origin without creating a reverse walk or bypassing a boss.
// 出口可以增加可选起点，检查器也要核对反向通行限制和沿途首领条件。
async function verifyExitChoices(page, url, report, version) {
  const coast = 'grace_limgrave_main_coastal_cave';
  const island = 'grace_limgrave_main_church_of_dragon_communion';
  const church = 'grace_church_elleh';
  const panel = page.locator('#page');
  const row = (action, id) => panel.locator('[data-action="' + action + '"][data-id="' + id + '"]');
  async function filter(key, action, count) {
    await panel.locator('[data-action="' + key + '"][aria-pressed]').click();
    await panel.locator('[data-action="' + key + '"][aria-pressed="true"]').waitFor();
    assert.equal(await panel.locator('[data-action="' + action + '"]').count(), count);
  }
  await page.goto(url + '?page=graces&from=' + coast);
  await filter('served', 'end', 120);
  assert.match(await panel.getByRole('status').innerText(), /可步行 52 处 · 需确认条件 68 处/);
  assert.match(await row('end', island).innerText(), /击败两名亚人首领/);
  assert.equal(await row('end', 'grace_gatefront').locator('.distance').innerText(), '步行 1146 米');
  assert.equal(await row('end', church).locator('.distance').innerText(), '步行 834 米');
  await row('end', church).click();
  await row('destination', church).click();
  await panel.locator('[data-action="step"]').first().waitFor();
  assert.match(await panel.innerText(), /分两次跳上洞口的岩坡[\s\S]*落到中间石阶[\s\S]*走出海岸洞窟/);
  await page.goto(url + '?page=graces&destination=' + coast);
  const highroad = hasMixedRoutes(version, 80);
  const [origins] = pickerCounts(version, [[78, 115], [80, 116], [81, 117]]);
  await filter('served', 'origin', origins);
  if (highroad) {
    assert.match(await row('origin', 'grace_limgrave_main_highroad_cave').locator('.distance').innerText(), /^步行 /);
  }
  assert.equal(await row('origin', church).locator('.distance').innerText(), '步行 817 米');
  if (hasMixedRoutes(version, 81)) {
    assert.match(await row('origin', island).innerText(), /击败两名亚人首领/);
    assert.match(await panel.getByRole('status').innerText(), /可步行 52 处 · 需确认条件 65 处/);
  } else assert.equal(await row('origin', island).count(), 0);
  report.cases.push('coastal-exit');

  // Verify each written leg from the list where the player selects it.
  // 从起点或终点列表进入分段走法，选中后核对文字提示和行进方向。
  const trail = 'grace_scadu_altus_abyssal_woods_woodland_trail';
  const forest = 'grace_scadu_altus_abyssal_woods_forsaken_graveyard';
  const catacombs = 'grace_scadu_altus_main_darklight_catacombs';
  await page.goto(url + '?page=graces&destination=' + trail);
  await filter('served', 'origin', 3);
  for (const id of [forest, catacombs]) assert.equal(await row('origin', id).count(), 0);
  await filter('overland', 'origin', 8);
  for (const id of [forest, catacombs]) assert.match(await row('origin', id).innerText(), /分段走法/);
  const guide = panel.locator('.waypoints');
  await row('origin', catacombs).click();
  assert.match(await guide.locator('.directions').innerText(), /击败「拷问老者」约里.*荒废墓地.*战场南门.*林中兽径/s);
  assert.match(await guide.innerText(), /须先解除战场南门的雾墙。谷底森林内无法骑乘灵马/);
  const scorpion = 'grace_shadow_realm_scorpion_river_catacombs';
  const ravine = 'grace_land_of_the_tower_rauh_base_ravine_north';
  await page.goto(url + '?page=graces&from=' + scorpion);
  await filter('served', 'end', 0);
  const [guided, pending] = pickerCounts(version, [[78, 88, 52], [85, 90, 54]]);
  await filter('overland', 'end', guided);
  assert((await panel.getByRole('status').innerText()).includes('分段走法 ' + guided + ' 处，其中 ' + pending + ' 处需确认条件'));
  await row('end', ravine).click();
  assert.match(await guide.locator('.directions').innerText(), /上升约 35 米.*门槛处的落脚点尚未核实/s);
  assert.match(await guide.innerText(), /墓门已开启，入口升降机已启用/);
  report.cases.push('forest-origins', 'scorpion-exit');

  const picker = {page, url, panel, row, guide, filter, report};
  if (hasMixedRoutes(version, 83)) await verifyRhia(picker);
  if (hasMixedRoutes(version, 84)) await verifyDragonTemple(picker);
  if (hasMixedRoutes(version, 85)) {
    await verifyVerticalRoutes(picker, version);
    await verifyHaight(picker, version);
  }
}

async function verifyDragonTemple({page, url, panel, row, filter, report}) {
  const lift = 'grace_farum_dragon_temple_lift', roof = 'grace_farum_dragon_temple_rooftop';
  const stone = row('seal', 'flag:13000570'), fog = row('seal', 'session:solo-play');
  const walk = row('destination', roof), actions = panel.locator('[data-action="destination"], [data-action="step"]');
  const swap = page.locator('#swap');
  await page.goto(url + '?page=graces&from=' + lift);
  await filter('served', 'end', 1);
  const choice = row('end', roof);
  assert.match(await choice.innerText(), /龙教堂（屋顶）.*直达需确认 · 2 项.*两把石剑钥匙.*联机雾墙/s);
  await choice.click();
  await stone.waitFor();
  assert.deepEqual(await panel.locator('[data-action="seal"]').allInnerTexts(), ['确认已解除入口封印', '确认当前没有多人联机']);
  assert.equal(await actions.count(), 0);
  await stone.click();
  await stone.waitFor({state: 'detached'});
  assert.equal(await actions.count(), 0);
  await fog.click();
  await walk.waitFor();
  assert.equal(await walk.innerText(), '步行到这里 · 334 米');
  await walk.click();
  const steps = panel.locator('.row[data-action="step"]');
  await steps.first().waitFor();
  assert.equal(await steps.count(), 26);
  assert.match(await panel.innerText(), /从「龙教堂（升降机前）」出发 · 334 米 · 26 步.*单向落差.*尚未实走/s);
  assert.match(await steps.nth(1).innerText(), /乘升降机下行.*下行约 49 米/s);
  assert.match(await steps.nth(21).innerText(), /低约 5\.7 米的斜屋面/);
  assert.match(await steps.nth(23).innerText(), /低约 1\.3 米的屋顶/);

  // Swapping back preserves the seal but starts a fresh multiplayer check.
  // 换回去程时保留入口解封记录，重新确认本次是否已结束联机。
  await swap.click();
  await page.waitForURL(u => u.searchParams.get('from') === roof && u.searchParams.get('destination') === lift);
  await panel.getByText('暂未收录从「龙教堂（屋顶）」步行到「龙教堂（升降机前）」的完整路线。').waitFor();
  assert.equal(await actions.count(), 0);
  assert.equal(await panel.locator('[data-action="seal"]').count(), 0);
  await swap.click();
  await page.waitForURL(u => u.searchParams.get('from') === lift && u.searchParams.get('destination') === roof);
  await fog.waitFor();
  assert.equal(await fog.innerText(), '确认当前没有多人联机');
  assert.equal(await stone.count(), 0);
  assert.equal(await actions.count(), 0);
  await fog.click();
  assert.equal(await walk.innerText(), '步行到这里 · 334 米');
  report.cases.push('dragon-temple-rooftop');
}

async function openWalk({page, panel, row, guide}, from, to, meters, count) {
  const walk = row('destination', to);
  await walk.waitFor();
  const query = new URL(page.url()).searchParams;
  assert.equal(query.get('from'), from);
  assert.equal(query.get('destination'), to);
  assert.equal(await walk.innerText(), '步行到这里 · ' + meters + ' 米');
  assert.equal(await guide.count(), 0);
  await walk.click();
  const steps = panel.locator('.row[data-action="step"]');
  await steps.first().waitFor();
  assert.equal(await steps.count(), count);
  assert((await panel.innerText()).includes(meters + ' 米 · ' + count + ' 步'));
  return steps;
}

async function verifyRhia(picker) {
  const {page, url, panel, row, filter, report} = picker;
  const coast = 'grace_gravesite_plain_cerulean_coast_';
  const rhia = coast + 'finger_ruins_of_rhia', cross = coast + 'cerulean_coast_cross', shore = coast + 'cerulean_coast';
  // Select each walk in the full walking list and swap from the open guide.
  // 在全程步行列表选定终点后打开攻略，交换起终点，核对反向动作和里程。
  for (const [end, meters, count, back, backCount] of [[cross, 901, 40, 907, 32], [shore, 1623, 71, 1629, 61]]) {
    await page.goto(url + '?page=graces&from=' + rhia);
    await filter('served', 'end', 2);
    assert.match(await panel.getByRole('status').innerText(), /可步行 2 处/);
    const choice = row('end', end);
    assert.equal(await choice.locator('.distance').innerText(), '步行 ' + meters + ' 米');
    await choice.click();
    const steps = await openWalk(picker, rhia, end, meters, count);
    assert.match(await steps.nth(24).innerText(), /跳上低岩台.*西偏北.*高约 0\.8 米/s);
    assert.match(await steps.nth(25).innerText(), /西南.*约 2 米/s);
    assert.match(await steps.nth(26).innerText(), /从南端跳上岩沿.*南偏西.*高约 1 米/s);
    assert.match(await steps.nth(27).innerText(), /在岩沿上站稳.*原地向右转/s);
    assert.match(await steps.nth(28).innerText(), /从右侧绕过凸石/);
    await page.locator('#swap').click();
    await openWalk(picker, end, rhia, back, backCount);
    const drop = steps.filter({hasText: '向东北跳到下层岩台'});
    assert.match(await drop.innerText(), /向东北跳到下层岩台.*助跑.*起跳/s);
    assert.equal(await steps.filter({hasText: '跳上低岩台'}).count(), 0);
    await page.locator('#swap').click();
    await openWalk(picker, rhia, end, meters, count);
  }
  report.cases.push('rhia-climb', 'rhia-coast-return');
}

async function verifyVerticalRoutes(picker, version) {
  const hasReturns = hasMixedRoutes(version, 86);
  const {page, url, panel, row, guide, filter, report} = picker;
  const visit = from => page.goto(url + '?page=graces&from=' + from);
  const status = panel.getByRole('status');
  async function selectWalk(from, to, meters, count) {
    await visit(from);
    await filter('served', 'end', 4);
    assert.match(await status.innerText(), /可步行 2 处 · 需确认条件 2 处/);
    const choice = row('end', to);
    assert.equal(await choice.locator('.distance').innerText(), '步行 ' + meters + ' 米');
    await choice.click();
    return openWalk(picker, from, to, meters, count);
  }

  const church = 'grace_church_of_cuckoo', classroom = 'grace_schoolhouse_classroom';
  const swap = page.locator('#swap');
  const academy = await selectWalk(church, classroom, 309, 17);
  assert.match(await academy.nth(2).innerText(), /向东跨到墓地小径.*约 1\.3 米/s);
  assert.match(await academy.nth(13).innerText(), /乘大水车上行.*向西跳上去.*上升约 31 米.*西南角/s);
  report.cases.push('academy-waterwheel');
  if (hasReturns) {
    assert.match(await academy.first().innerText(), /返程时.*水车西侧.*下层墓地换乘/);
    await swap.click();
    const back = await openWalk(picker, classroom, church, 402, 20);
    assert.match(await back.nth(3).innerText(), /乘大水车下到北侧墓地.*向北跳上去/s);
    assert.match(await back.nth(7).innerText(), /换乘东侧上行踏板.*向南跳.*上升约 42 米/s);
    assert.match(await back.nth(16).innerText(), /向西跳上教堂入口的小径.*约 1\.3 米/s);
    await back.nth(3).click();
    await panel.getByText(/随踏板下降约 80 米.*向北跳上岩台/).waitFor();
    await panel.locator('[data-action="all"]').click();
    await back.first().waitFor();
    await swap.click();
    await openWalk(picker, church, classroom, 309, 17);
    assert.match(await academy.nth(13).innerText(), /乘大水车上行/);
    report.cases.push('academy-wheel-return');
  }

  const sewer = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_';
  const road = sewer + 'underground_roadside', depths = sewer + 'forsaken_depths';
  const descent = await selectWalk(road, depths, 951, 61);
  assert.match(await descent.nth(38).innerText(), /从木台跳向南偏东的管顶.*约 3\.8 米.*低约 1\.2 米/s);
  assert.match(await descent.nth(56).innerText(), /顺长梯下到活壶房间.*下行约 10 米/s);
  assert.match(await descent.nth(58).innerText(), /乘升降机下行.*拉杆呼梯.*下行约 140 米/s);
  report.cases.push('forsaken-depths-descent');
  if (hasReturns) {
    await swap.click();
    const back = await openWalk(picker, depths, road, 238, 14);
    assert.match(await back.nth(1).innerText(), /乘升降机上行.*拉杆呼梯.*上行约 140 米/s);
    assert.match(await back.nth(3).innerText(), /沿长梯爬出活壶房间.*爬升约 10 米/s);
    assert.match(await back.nth(6).innerText(), /向东南推开单扇铁门.*从管道这一侧推开铁门/s);
    assert.match(await back.nth(10).innerText(), /爬上木台.*向上爬约 15 米/s);
    assert.match(await back.nth(11).innerText(), /从内侧推开双扇门/);
    await swap.click();
    await openWalk(picker, road, depths, 951, 61);
    assert.match(await descent.nth(38).innerText(), /从木台跳向南偏东的管顶/);
    report.cases.push('forsaken-depths-return');
    await verifyReturnGates(picker, church, sewer, road, version);
  }

  // Torrent is essential for all three jumps. The summit belongs only in the guided list.
  // 登顶要骑灵马连续借用三股气流，山顶只能列入分段走法。
  const peak = 'grace_gravesite_plain_jagged_peak_jagged_peak_';
  await visit(peak + 'mountainside');
  await filter('served', 'end', 0);
  await filter('overland', 'end', 2);
  assert.match(await status.innerText(), /分段走法 2 处，其中 1 处需确认条件/);
  const summit = row('end', peak + 'summit');
  assert.equal(await summit.locator('.distance').innerText(), '分段走法 · 不用快速旅行');
  await summit.click();
  assert.match(await guide.locator('.directions').innerText(), /第一股灵魂气流.*第二股气流.*龙尸旁.*第三股气流.*往东南/s);
  assert.match(await guide.innerText(), /骑乘灵马托雷特.*三股灵魂气流/s);
  assert.equal(await panel.locator('[data-action="destination"]').count(), 0);
  report.cases.push('jagged-peak-ascent');
}

async function verifyReturnGates(picker, church, sewer, road, version) {
  const {page, url, panel, row, report} = picker;
  const visit = (from, destination) => page.goto(url + '?' + new URLSearchParams({page: 'explore', from, destination}));
  const actions = panel.locator('[data-action="destination"], [data-action="step"]');
  const walks = [
    ['grace_debate_parlor', church, 'flag:14000850', '拉达冈的红狼', 594, 31, 19, /换乘东侧上行踏板.*上升约 42 米/s],
    [sewer + 'cathedral_of_the_forsaken', road, 'flag:35000800', '蒙格', 391, 20, 18, /从木台走向双扇门.*从内侧推开双扇门/s],
  ];
  if (hasMixedRoutes(version, 87)) {
    walks.push(['grace_haligtree_promenade', 'grace_haligtree_town', 'flag:15000850', '罗蕾塔',
      197, 9, 6, /乘捷径升降机上行.*井口北侧的拉杆.*上行约 66 米/s]);
  }
  for (const [from, to, boss, name, meters, count, step, action] of walks) {
    await visit(from, to);
    const gate = row('seal', boss);
    await gate.waitFor();
    assert((await panel.innerText()).includes(name));
    assert.equal(await actions.count(), 0);
    await gate.click();
    const steps = await openWalk(picker, from, to, meters, count);
    assert.match(await steps.nth(step - 1).innerText(), action);
  }
  report.cases.push('return-boss-gates');

  // Victory persists across trips, but the floor can collapse on the first descent.
  // 本周目的战胜记录会保留。首次下井时石板可能塌陷，每次出发前都应重新核对。
  const flame = sewer + 'frenzied_flame_proscription';
  const seal = row('seal', 'flag:35000504'), floor = row('seal', 'frenzied-flame:floor-intact');
  await visit(road, flame);
  await seal.waitFor();
  assert.deepEqual(await panel.locator('[data-action="seal"]').allInnerTexts(), ['确认蒙葛特封印已解除', '本次确认石板完整']);
  await seal.click();
  await seal.waitFor({state: 'detached'});
  assert.equal(await actions.count(), 0);
  await floor.click();
  await openWalk(picker, road, flame, 1298, 87);
  await page.locator('#swap').click();
  await panel.getByText('暂未收录从「癫火封印」步行到「地底大道旁」的完整路线。').waitFor();
  assert.equal(await actions.count(), 0);
  await page.locator('#swap').click();
  await floor.waitFor();
  assert.deepEqual(await panel.locator('[data-action="seal"]').allInnerTexts(), ['本次确认石板完整']);
  assert.equal(await actions.count(), 0);
  report.cases.push('frenzied-flame-floor');
}

// Check the first walk separately. The written legs leave the trip total unknown.
// 这里核对首段实线的里程。整趟行程包含文字路标，全程距离未知。
async function verifyHaight({page, url, panel, row, guide, filter, report}, version) {
  const [walks, guided] = pickerCounts(version, junctionOrigins);
  const fort = 'grace_limgrave_main_fort_haight_west', fork = 'grace_altus_highway_junction';
  const shack = 'grace_stormhill_shack';
  const terrain = panel.locator('[data-action="world"]');
  const direct = panel.locator('[data-action="destination"]');
  const scenarios = [
    {world: 'intact', meters: 1711, anchor: {from: fort}, action: 'end', id: fork, solid: 120, total: 246},
    {world: 'crater', meters: 1706, anchor: {destination: fork}, action: 'origin', id: fort, solid: walks, total: walks + guided},
  ];
  for (const {world, meters, anchor, action, id, solid, total} of scenarios) {
    await page.goto(url + '?' + new URLSearchParams({page: 'graces', ...anchor}));
    await filter('served', action, solid);
    const choice = row(action, id);
    assert.equal(await choice.count(), 0);
    await filter('overland', action, total);
    assert.equal(await choice.locator('.distance').innerText(), '分段走法 · 需确认通行条件');
    await choice.click();
    await row('world', world).waitFor();
    assert.deepEqual(await terrain.allInnerTexts(), ['陨石坑未出现', '陨石坑已出现']);
    assert.match(await panel.innerText(), /请选择地形查看分段走法.*全程距离未知/s);
    assert.equal(await direct.count(), 0);
    assert.equal(await guide.count(), 0);

    await row('world', world).click();
    await guide.waitFor();
    assert.equal(await terrain.count(), 0);
    assert.equal(await direct.count(), 0);
    assert.equal(await guide.locator('.passage-summary').innerText(), '3 段可跟线走 · 2 段有实线和文字路标');
    assert.match(await guide.innerText(), /迪可达斯符节的左右两半.*断桥尽头.*高举迪可达斯符节/s);
    const first = guide.locator('[data-action="travel-walk"]').first();
    assert.equal(await first.getAttribute('data-from'), fort);
    assert.equal(await first.getAttribute('data-to'), shack);
    await first.click();
    await panel.locator('[data-action="step"]').first().waitFor();
    const query = new URL(page.url()).searchParams;
    assert.equal(query.get('world'), world);
    assert.equal(query.get('destination'), shack);
    assert((await panel.innerText()).includes(meters + ' 米 · '));
  }
  report.cases.push('haight-guided-terrain');
}

// Stop at the measured entrance. The portal must not add a line to the far side.
// 实线必须止于已核实的入口，画面不能连到传送后的落点。
async function checkEntranceTrail(page, landmark, gold, stop) {
  const show = page.getByRole('button', {name: '查看路线 · ' + landmark});
  await show.waitFor();
  const original = page.url();
  // A preceding locator may have closed before the map paints its restored camera.
  // 定位按钮先恢复，地图在下一帧才还原视野。以完成绘制后的底图为准。
  const camera = () => page.locator('.erm-map > img').evaluate(img => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(img.style.transform)))));
  const before = await camera();
  await show.click();
  const back = page.getByRole('button', {name: '返回行程地图'});
  await back.waitFor();
  await page.waitForFunction(() => observedPaths().gold.length > 0);
  assert.deepEqual(await page.evaluate(() => observedPaths(true)), {gold, dotted: [], active: []});
  if (stop) {
    const end = page.locator('.erm-pin[data-kind="end"]');
    assert.equal(await end.getAttribute('aria-label'), '终点 · ' + landmark);
    assert.deepEqual(await page.evaluate(() => globalThis.entranceStop), stop);
  }
  await back.click();
  await show.waitFor();
  await page.waitForFunction(() => !observedPaths().gold.length);
  assert.deepEqual(await page.evaluate(() => observedPaths(true)), {gold: [], dotted: [], active: []});
  assert.equal(page.url(), original);
  assert.equal(await camera(), before);
}

// Read the last ground point before projection. The worker must trim the cutscene and the arena.
// 在地图投影前核对最后一个落脚点。后台线程应截去转场动作和战场内的轨迹。
function observeEntranceStop() {
  globalThis.Worker = class extends Worker {
    constructor(...args) {
      super(...args);
      this.addEventListener('message', ({data: {result}}) => {
        if (!result?.parts || !result.receipt?.gaps) return;
        globalThis.entranceStop = {
          id: result.id, point: result.parts.at(-1).points.at(-1),
          crossings: result.receipt.gaps.map(gap => gap.reason),
        };
      });
    }
  };
}

// The two bridges share a name. Check the departure ID and the measured end of the line.
// 两座神授桥同名，须同时核对起点编号及实线终点。
async function checkTowerEntrance(page, url, visit) {
  const tower = 'grace_caelid_greyoll_s_dragonbarrow_isolated_divine_tower';
  const royal = 'grace_leyndell_royal_capital_main_divine_bridge';
  const ash = 'grace_leyndell_royal_capital_leyndell_ashen_capital_divine_bridge';
  const panel = page.locator('#page');
  async function approach(from) {
    const earlier = from === royal;
    const box = panel.locator('.callout').filter({hasText: earlier ? '王城 · 使用神授桥' : '灰城 · 使用神授桥'});
    await box.waitFor();
    assert(await box.evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.deepEqual(await box.locator('[data-action="waypoint"]').evaluateAll(items =>
      items.map(el => el.dataset.id)), [from, from]);
    await checkEntranceTrail(page, '神授桥传送门', [earlier ? 36 : 30], {
      id: earlier ? 'walk-7a3d5dc88295dd' : 'walk-9a6b7a47bd5391',
      point: [-453.6879, earlier ? 32.1209 : 32.1208, -344.5778], crossings: [],
    });
  }
  for (const bridge of [royal, ash]) {
    await visit(bridge, tower);
    await approach(bridge);
    assert.equal(await panel.locator('[data-action="destination"]').count(), 0);
  }
  // Confirm the transition through a real walk, then reopen the picker with no selected departure.
  // 用真实行程确认化灰进度，再从没有指定起点的选点页复验。
  await visit('grace_beside_great_bridge', 'grace_maliketh_black_blade');
  const gate = panel.locator('[data-action="seal"][data-id="flag:13000800"]');
  await gate.click();
  await gate.waitFor({state: 'detached'});
  await page.goto(url + '?page=graces&destination=' + tower);
  await panel.locator('[data-action="served"]').click();
  await approach(ash);
}

// Preview a non-walking entrance without replacing the player's trip.
// 预览需要乘石棺抵达的入口，返回后应保留原行程。
export async function verifyEntrance(open, url, report, version) {
  const page = await open({width: 320, height: 700});
  const trails = hasMixedRoutes(version, 75);
  if (trails) await page.addInitScript(observeLines);
  const start = 'grace_grand_cloister';
  const end = 'grace_ainsel_river_main_astel_naturalborn_of_the_void';
  const panel = page.locator('#page');
  const note = panel.locator('.callout').filter({hasText: '从大回廊乘石棺'});
  await page.goto(url + '?page=graces&destination=' + end);
  await panel.locator('[data-action="served"]').click();
  await note.waitFor();
  assert(await note.evaluate(el => el.scrollWidth <= el.clientWidth));
  if (trails) await checkEntranceTrail(page, '瀑布边的石棺', [9, 3, 5, 3, 4, 29]);
  await panel.locator('[data-action="reset-area"]').click();
  await note.waitFor({state: 'detached'});

  await page.goto(url + '?page=explore&from=' + start + '&destination=' + end);
  await note.waitFor();
  const original = page.url();
  const show = note.getByRole('button', {name: '在地图上定位「大回廊」'});
  await show.click();
  const back = note.getByRole('button', {name: '返回行程地图'});
  assert(await back.evaluate(el => getComputedStyle(el).color !== getComputedStyle(el).backgroundColor));
  await back.click();
  await show.waitFor();
  assert.equal(page.url(), original);
  assert.equal(await panel.locator('[data-action="destination"]').count(), 0);
  report.cases.push('coffin-entrance');
  if (trails) {
    await checkEntranceTrail(page, '瀑布边的石棺', [9, 3, 5, 3, 4, 29]);
    const bridge = 'grace_limgrave_stormhill_limgrave_tower_bridge';
    const tower = 'grace_limgrave_stormhill_divine_tower_of_limgrave';
    const visit = (from, destination) => page.goto(url + '?' + new URLSearchParams({page: 'explore', from, destination}));
    await visit('grace_scadu_altus_main_cathedral_of_manus_metyr', 'grace_scadu_altus_main_finger_birthing_grounds');
    await checkEntranceTrail(page, '地下吊钟', [3, 8, 2, 27]);
    if (hasMixedRoutes(version, 87)) {
      await page.addInitScript(observeEntranceStop);
      await visit('grace_beside_great_bridge', 'grace_farum_dragonlord_placidusax');
      await checkEntranceTrail(page, '浮空遗迹上的躺下处', [11, 35, 2, 3, 4, 2, 3, 3, 3, 6, 3, 3], {
        id: 'walk-cb378305dbaee8', point: [53.681, -186.6594, 405.864],
        crossings: ['paired_lift', 'stone_steps', ...Array(8).fill('native_transfer'), 'stone_steps'],
      });
      await visit('grace_ashen_elden_throne', 'grace_fractured_marika');
      await checkEntranceTrail(page, '黄金雾前', [13, 3], {
        id: 'walk-f935ae4217e8b8', point: [86.07, 79.0527, -480.106], crossings: ['map_edge'],
      });
      report.cases.push('arena-entrances');
    }
    if (hasMixedRoutes(version, 88)) {
      await checkTowerEntrance(page, url, visit);
      report.cases.push('isolated-tower-entrance');
    }
    await visit(bridge, tower);
    await checkEntranceTrail(page, '断桥传送门', [36]);
    await panel.getByText('从断桥尽头传送到塔外').waitFor();
    await visit(tower, bridge);
    await panel.getByText('从游戏地图返回塔桥').waitFor();
    assert.equal(await panel.getByText('查看路线 · 断桥传送门').count(), 0);
    await visit('grace_foot_of_forge', 'grace_forge_of_giants');
    const trip = panel.locator('.waypoints[data-overview="ready"]');
    await trip.waitFor();
    assert.match(await trip.innerText(), /已击败火焰巨人/);
    assert.equal(await trip.locator('.directions').count(), 1);
    await page.waitForFunction(() => observedPaths().gold.length === 2);
    assert.deepEqual(await page.evaluate(() => observedPaths()), {gold: [37, 35], dotted: [2]});
    report.cases.push('entrance-trails', 'forge-through-arena');
  }

  const tower = 'grace_liurnia_of_the_lakes_main_divine_tower_of_liurnia';
  await page.goto(url + '?page=explore&from=' + tower + '&destination=grace_deep_siofra_well');
  const well = panel.locator('.callout').filter({hasText: /两把石剑钥匙.*升降机/});
  await well.waitFor();
  assert(await well.evaluate(el => el.scrollWidth <= el.clientWidth));
  report.cases.push('deep-well-entrance');
  await page.close();
}

// Swapping twice must keep the victory but request a fresh check of the multiplayer fog.
// 交换两次起终点后应保留战胜记录，联机雾墙须重新确认。
export async function verifyDescent(open, url, report) {
  const page = await open({width: 390, height: 844});
  const from = 'grace_temple_of_eiglay';
  const to = 'grace_volcano_manor_main_subterranean_inquisition_chamber';
  const panel = page.locator('#page');
  const seal = id => panel.locator('[data-action="seal"][data-id="' + id + '"]');
  const fog = seal('session:solo-play');
  const noble = seal('flag:16000850');
  await page.goto(url + '?page=explore&from=' + from + '&destination=' + to);
  await noble.click();
  await fog.click();
  await panel.locator('[data-action="destination"]').waitFor();
  assert.match(await panel.innerText(), /17\.5 米和 16\.2 米/);
  await page.locator('#swap').click();
  await page.waitForURL(target => target.searchParams.get('from') === to);
  await page.locator('#swap').click();
  await fog.filter({hasText: '确认当前没有多人联机'}).waitFor();
  assert.equal(await noble.count(), 0);
  report.cases.push('descent-confirmation');
  const version = await page.locator('html').getAttribute('data-program');
  if (hasMixedRoutes(version, 64)) {
    // The seal and boss stay recorded. The fog belongs only to the selected trip.
    // 入口解封和战胜记录可沿用。换起点后须重新核对联机雾墙。
    const altar = 'grace_dragon_temple_altar';
    const lift = 'grace_farum_dragon_temple_lift';
    const side = 'grace_farum_dragon_temple_transept';
    await page.goto(url + '?page=explore&from=' + altar + '&destination=' + lift);
    const stone = seal('flag:13000570'), boss = seal('flag:13000850');
    await stone.waitFor();
    assert.match(await panel.innerText(), /两把石剑钥匙/);
    await stone.click();
    await stone.waitFor({state: 'detached'});
    await boss.click();
    await boss.waitFor({state: 'detached'});
    await fog.click();
    await panel.locator('[data-action="destination"]').waitFor();
    await panel.locator('[data-action="graces"]').click();
    await panel.locator('[data-action="served"]').click();
    await panel.locator('[data-action="served"][aria-pressed="true"]').waitFor();
    const rows = panel.locator('[data-action="origin"]');
    assert.equal(await rows.count(), 3);
    assert.match(await panel.getByRole('status').textContent(), /共 3 处，已点亮 0 处 · 需确认条件 3 处/);
    assert.equal(await rows.filter({hasText: /步行 \d+ 米/}).count(), 0);
    await panel.locator('[data-action="origin"][data-id="' + side + '"]').click();
    await fog.filter({hasText: '确认当前没有多人联机'}).waitFor();
    assert.equal(await panel.locator('[data-action="seal"]').count(), 1);
    assert.equal(new URL(page.url()).searchParams.get('from'), side);
    report.cases.push('dragon-temple-reselection');
  }
  if (hasMixedRoutes(version, 66)) {
    // Only the descent starts at the locked call lever.
    // 下行路线才会从未启用的召梯拉杆旁出发。
    const upper = 'grace_altus_plateau_main_abandoned_coffin';
    const lower = 'grace_liurnia_of_the_lakes_ruin_strewn_precipice_magma_wyrm_makar';
    const lever = seal('flag:39200514'), battle = seal('flag:39200800');
    await page.goto(url + '?page=explore&from=' + upper + '&destination=' + lower);
    await lever.waitFor();
    await battle.waitFor();
    await battle.click();
    await battle.waitFor({state: 'detached'});
    await page.locator('#swap').click();
    await page.waitForURL(target => target.searchParams.get('from') === lower);
    await lever.waitFor({state: 'detached'});
    await panel.locator('[data-action="destination"]').waitFor();
    await page.locator('#swap').click();
    await lever.waitFor();
    assert.equal(await battle.count(), 0);
    await lever.click();
    await panel.locator('[data-action="destination"]').waitFor();
    report.cases.push('makar-lift-return');
  }
  if (hasMixedRoutes(version, 76)) {
    const upper = 'grace_leyndell_royal_capital_main_divine_bridge';
    const lower = 'grace_leyndell_royal_capital_main_fortified_manor_first_floor';
    await page.goto(url + '?page=explore&from=' + upper + '&destination=' + lower);
    const walk = panel.locator('[data-action="destination"][data-id="' + lower + '"]');
    await seal('flag:11000600').waitFor();
    assert.equal(await panel.locator('[data-action="seal"]').count(), 3);
    const text = await panel.innerText();
    assert.match(text, /城寨一楼的大厅.*通往庭院的双扇门/);
    assert.match(text, /归还塔.*无法呼梯.*城寨一楼.*停稳/);
    assert.match(text, /王城化灰前可走/);
    for (const id of ['flag:11000546', 'flag:11000600', 'leyndell:pre-ash']) {
      assert.equal(await walk.count(), 0);
      await seal(id).click();
      await seal(id).waitFor({state: 'detached'});
    }
    assert.equal(await walk.innerText(), '步行到这里 · 260 米');
    report.cases.push('divine-bridge-descent');
  }
  await page.close();
}
