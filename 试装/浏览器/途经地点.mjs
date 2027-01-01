import assert from 'node:assert/strict';
import {cave, caveReference, measuredDescent, missing, requiredGates} from '../../数据检查/赐福间步行/龙墓洞窟.mjs';
import {hasMixedRoutes, hasPassages, hasRestoredGraces} from '../版本.mjs';
import {downloadProgress} from './周目文件.mjs';
import {checkOverviews, verifyOverviews} from './混合行程.mjs';

const route = ({from, to}) => ({page: 'explore', from, destination: to});

const makar = 'grace_liurnia_of_the_lakes_ruin_strewn_precipice_magma_wyrm_makar';
const coffin = 'grace_altus_plateau_main_abandoned_coffin';
const lake = 'grace_limgrave_main_agheel_lake_north';
const gate = 'grace_gatefront';
const fruit = {page: 'guide', from: cave.via, item: 'item_rowa_fruit', site: 'site-44bf05b4b203258e7744'};
const phone = {width: 390, height: 844};

export function verifyConnections(record, programVersion, webDigest) {
  const {names, direct} = caveReference(programVersion);
  const expected = {grace: names, item: names, transfers: missing.map(row => row.names)};
  if (direct) expected.direct = direct;
  if (!hasPassages(programVersion)) return assert.deepEqual(record, expected);
  const {lift, passages, mixed, overviews, crossings, ...core} = record;
  if (hasMixedRoutes(programVersion, 79)) {
    assert.deepEqual(crossings, {
      wind: hasMixedRoutes(programVersion, 120)
        ? ['grace_scadu_altus_moorth_ruins', 'directions:0', 'grace_scadu_altus_main_scaduview_cross']
        : ['grace_scadu_altus_main_scaduview_cross', 'directions:0', 'grace_scadu_altus_moorth_ruins'],
      church: '步行到这里 · 125 米', capital: '步行到这里 · 228 米',
      pickup: '全程步行\n步行 748 米\n传送 0 次',
    });
  } else assert.equal(crossings, undefined);
  assert.deepEqual(core, expected);
  if (hasMixedRoutes(programVersion)) verifyOverviews(overviews, programVersion, webDigest);
  else assert.equal(overviews, undefined);
  assert(Number.isInteger(lift.meters) && lift.meters >= 100 && lift.meters < 150);
  assert(Number.isInteger(lift.steps) && lift.steps >= 4);
  assert.equal(lift.next, '亚坛高原');
  assert.equal(passages.length, missing.length);
  for (const [i, {names, condition}] of passages.entries()) {
    assert.deepEqual([names[0], names.at(-1)], missing[i].names);
    const distance = measuredDescent(missing[i], programVersion);
    if (distance) {
      assert.deepEqual(passages[i], {names: missing[i].names, meters: distance, condition: '徒步下崖'});
      continue;
    }
    const gates = requiredGates(missing[i], programVersion);
    if (gates.length) {
      assert.deepEqual(passages[i].gates, gates.sort());
      assert.equal(condition, missing[i].from === cave.from ? '瑟利亚封印' : '战场与城门');
      assert(passages[i].meters > 0 && passages[i].steps > 0);
      continue;
    }
    const dragonbarrow = missing[i].from === cave.from;
    const via = missing[i].to === gate ? '龙墓西方' : '法洛斯要塞';
    assert(names.includes(dragonbarrow ? via : '傍湖断崖'));
    assert.equal(condition, dragonbarrow ? '骑马' : '葛瑞克');
  }
  assert.deepEqual(mixed, {lit: [cave.from, gate].sort(), transfer: ['雷恩魔法师塔', '关卡前方'],
    supplemented: [cave.via, gate].sort()});
}

async function walkToCave(page, go) {
  const panel = page.locator('#page');
  async function measure(from, to) {
    await go(route({from, to}));
    const button = panel.locator('[data-action="destination"]');
    await button.waitFor();
    const meters = Number((await button.innerText()).match(/步行到这里 · (\d+) 米/)?.[1]);
    await button.click();
    await panel.locator('[data-action="step"]').first().waitFor();
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('from'), from);
    assert.equal(params.get('destination'), to);
    return meters;
  }
  const outward = await measure(cave.from, cave.to);
  const back = await measure(cave.to, cave.from);
  await go({page: 'guide', from: cave.from, item: cave.item, site: cave.site});
  const walk = panel.locator('[data-action="mode"][data-id="walk"]:enabled');
  await walk.waitFor();
  const item = Number((await walk.innerText()).match(/步行 (\d+) 米/)?.[1]);
  assert.equal(await panel.locator('.waypoints').count(), 0);
  return {outward, back, item};
}

// A profile may report measured stretches and elevation. A passage must never claim a total distance.
// 高差图可以标出实线里程和高差，文字指引不能把实线里程写成全程距离。
async function passageText(block) {
  return block.evaluate(el => {
    const copy = el.cloneNode(true);
    for (const chart of copy.querySelectorAll('.profile-slot .elevation')) {
      const reading = chart.querySelector('div > span').textContent;
      if (!/^(?:(?:实线 )?\d+ 米 · )?(?:升高|下降|高差) \d+ 米$/.test(reading)) throw new Error(reading);
      if (chart.querySelector('.profile-break') &&
          (!chart.querySelector('.profile-note')?.textContent.includes('里程未知') || /^\d/.test(reading))) {
        throw new Error('Missing distinction between measured and unknown distance');
      }
      chart.remove();
    }
    return copy.textContent;
  });
}

async function preview(page, params, ref) {
  const panel = page.locator('#page');
  const block = panel.locator('.waypoints');
  await block.waitFor();
  const names = await block.locator('li .waypoint-name').allInnerTexts();
  assert.deepEqual(names, ref.names);
  assert.doesNotMatch(await passageText(block), /\d+ 米/);
  const locate = block.locator('[data-action="waypoint"][data-id="' + ref.via + '"]');
  const current = page.url();
  for (const pressed of [true, false]) {
    await locate.click();
    await locate.and(page.locator('[aria-pressed="' + pressed + '"]')).waitFor();
    assert.equal(page.url(), current, 'Preview changed destination');
    for (const [key, value] of Object.entries(params)) {
      if (key !== 'page') assert.equal(new URL(page.url()).searchParams.get(key), value, key);
    }
  }
  assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  return names;
}

// Start each trip with an empty profile so a previous confirmation cannot unlock the next trip.
// 每趟行程都使用空白进度，以免上次确认的赐福让下次操作跳过登记。
async function confirmTrip(open, url, trip, passages, programVersion) {
  const gates = requiredGates(trip, programVersion).sort();
  const page = await open(phone);
  await page.goto(url + '?' + new URLSearchParams(route(trip)));
  const panel = page.locator('#page');
  const card = panel.locator('.grace-travel');
  const confirm = card.locator('[data-action="confirm-travel"]');
  const legs = card.locator('.transfer-leg');
  await confirm.waitFor();
  assert.match(await confirm.innerText(), /两端已点亮/);
  const current = page.url();
  const distance = measuredDescent(trip, programVersion);
  async function checkWalk() {
    if (distance) {
      const walk = panel.locator('[data-action="destination"]');
      assert.equal(await walk.innerText(), '步行到这里 · ' + distance + ' 米');
      assert.equal(await panel.locator('.waypoints').count(), 0);
      assert.equal(page.url(), current);
      return {names: trip.names, meters: distance, condition: '徒步下崖'};
    }
    assert.equal(await panel.locator('[data-action="destination"]').count(), 0);
    assert.equal(page.url(), current);
    const block = panel.locator('.waypoints');
    if (!passages) {
      await panel.locator('.callout.warn').waitFor();
      assert.equal(await block.count(), 0);
      return;
    }
    if (gates.length) {
      const buttons = panel.locator('[data-action="seal"]');
      await buttons.first().waitFor();
      const ids = await buttons.evaluateAll(els => els.map(el => el.dataset.id).sort());
      assert.deepEqual(ids, gates);
      assert.equal(await block.count(), 0);
      return {names: trip.names, gates: ids, condition: trip.from === cave.from ? '瑟利亚封印' : '战场与城门'};
    }
    await block.waitFor();
    const text = await passageText(block);
    assert.match(text, /沿途走法.*不用传送/);
    const conditions = (await block.locator('.passage-condition').allInnerTexts()).join(' ');
    // Older guides estimated the approach. The new trail ends before the safe takeoff point.
    // 旧指引给出气流的大致距离。新实线在起跳点前结束，玩家要先沿崖边寻找落脚处。
    const cliff = hasMixedRoutes(programVersion, 53) && trip.to === 'grace_church_of_plague';
    const landmark = '在西南方向约 40 米外的崖下找白色的灵魂气流。';
    if (cliff) {
      const fort = block.locator('li').filter({has: page.getByText('法洛斯要塞', {exact: true})});
      const directions = await fort.locator('.directions').innerText();
      if (hasMixedRoutes(programVersion, 56)) {
        assert.match(directions, /向南看崖下的白色灵魂气流.*沿崖边.*别从实线尽头直接跳.*骑灵马落入气流/);
      } else {
        assert(directions.includes(landmark));
        assert.match(directions, /骑灵马对准中心落下/);
      }
      assert.equal(conditions, '能召唤灵马托雷特，并已在崖下找到可落地的灵魂气流。');
    }
    assert.doesNotMatch(cliff && !hasMixedRoutes(programVersion, 56) ? text.replace(landmark, '') : text, /\d+\s*米/);
    // Older editions require Torrent for both crossings.
    // 旧版龙墓的两处过崖指引均要求骑乘灵马。
    const condition = conditions.match(/骑?灵马|骑马|葛瑞克/)?.[0].replace(/骑?灵马/, '骑马');
    assert.equal(condition, trip.from === cave.from ? '骑马' : '葛瑞克');
    if (trip.from !== cave.from && trip.to === gate) assert.match(conditions, /铁闸.*玛尔基特/);
    assert(await block.locator('li .directions').count() > 0);
    const undocumented = block.locator('li:not(:last-child)').filter({
      hasNot: page.locator('.directions, [data-action="travel-walk"]')
    });
    assert.equal(await undocumented.count(), 0, trip.names.join(' → '));
    const names = await block.locator('li .waypoint-name').allInnerTexts();
    return {names, condition};
  }
  const evidence = await checkWalk();
  if (distance) passages.push(evidence);
  else if (passages && !gates.length) {
    passages.push(evidence);
    const part = panel.locator('.waypoints [data-action="travel-walk"]').first();
    const {from, to} = await part.evaluate(button => ({...button.dataset}));
    await part.click();
    await panel.locator('[data-action="step"]').first().waitFor();
    const query = new URL(page.url()).searchParams;
    assert.equal(query.get('from'), from);
    assert.equal(query.get('destination'), to);
    await page.goBack();
    await confirm.waitFor();
    assert.deepEqual(await checkWalk(), evidence);
  }
  assert.equal(await legs.count(), 0);
  await confirm.click();
  await panel.locator('[data-travel="available"] .transfer-leg').waitFor();
  assert.equal(await legs.count(), 1);
  const names = await legs.locator('.waypoint-name').allInnerTexts();
  assert.deepEqual(names, trip.names);
  assert.deepEqual(await checkWalk(), evidence);
  await card.locator('[data-action="availability"]').click();
  await confirm.waitFor();
  assert.doesNotMatch(await confirm.innerText(), /点亮/);
  assert.equal(await legs.count(), 0);
  assert.deepEqual(await checkWalk(), evidence);
  if (gates.length) {
    for (const id of gates) {
      const button = panel.locator('[data-action="seal"][data-id="' + id + '"]');
      await button.click();
      await button.waitFor({state: 'detached'});
      assert.equal(page.url(), current);
    }
    const walk = panel.locator('[data-action="destination"]');
    const meters = Number((await walk.innerText()).match(/步行到这里 · (\d+) 米/)?.[1]);
    await walk.click();
    const steps = panel.locator('.row[data-action="step"]');
    await steps.first().waitFor();
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('from'), trip.from);
    assert.equal(params.get('destination'), trip.to);
    passages.push({...evidence, meters, steps: await steps.count()});
  }
  await page.close();
  return names;
}

// Keep the lift's vertical travel separate from the walk on either side.
// 分开核对升降机的垂直行程和两端的步行距离。
async function climb(open, url) {
  const page = await open(phone);
  const panel = page.locator('#page');
  const go = (from, to) => page.goto(url + '?' + new URLSearchParams(route({from, to})));
  const destination = panel.locator('[data-action="destination"]');
  await go(makar, coffin);
  const label = await destination.innerText();
  await destination.click();
  await panel.getByRole('heading', {name: '弃置棺材', exact: true}).waitFor();
  const lift = panel.locator('[data-action="step"]').filter({hasText: '乘升降机上行'});
  await lift.waitFor();
  const body = await panel.innerText();
  const [, distance, count] = body.match(/(\d+) 米\s*·\s*(\d+) 步/) ?? [];
  assert(distance && count && label.includes(distance + ' 米'));
  const steps = Number(count);
  assert.match(body, /马卡尔[\s\S]*乘升降机上行约 125 米[\s\S]*上层[\s\S]*弃置棺材/);
  await lift.click();
  await panel.getByText(/拉杆.*平台/).first().waitFor();
  await page.getByRole('button', {name: '下一步'}).click();
  const title = panel.locator('.step h2');
  await title.filter({hasText: '升降机上层'}).waitFor();
  await panel.locator('[data-action="all"]').click();
  await panel.getByRole('button', {name: '查看最后一步'}).click();
  await title.filter({hasText: /抵达.*弃置棺材/}).waitFor();
  await panel.getByText('第 ' + steps + ' / ' + steps + ' 步', {exact: false}).waitFor();
  await panel.locator('[data-action="depart"][data-id="' + coffin + '"]').click();
  await panel.locator('[data-action="destination"][data-id="grace_altus_plateau"]').click();
  await panel.locator('[data-action="step"]').first().waitFor();
  const next = await panel.getByRole('heading', {name: '亚坛高原', exact: true}).innerText();
  assert.match(await panel.innerText(), /从「弃置棺材」出发/);
  await go(coffin, makar);
  await panel.locator('.grace-travel').waitFor();
  assert.equal(await destination.count(), 0);
  await page.close();
  return {meters: Number(distance), steps, next};
}

async function savedGraces(page, url) {
  await page.goto(url + '?page=cycle');
  const {records} = JSON.parse(await downloadProgress(page));
  assert(records.every(row => row.kind === 'grace' && row.history.length === 1 && row.history[0].value === true));
  return records.map(row => row.id).sort();
}

// Check actual exports so a temporary permission cannot silently light either endpoint.
// 用实际导出的周目核对，避免临时允许传送时自动登记行程起点或终点。
async function transferBetweenWalks(open, url) {
  const page = await open(phone);
  const panel = page.locator('#page');
  const action = (name, id) => panel.locator('[data-action="' + name + '"]' + (id ? '[data-id="' + id + '"]' : ''));
  const go = params => page.goto(url + '?' + new URLSearchParams(params));
  await go(fruit);
  await action('graces').click();
  for (const id of [cave.from, gate]) {
    const mark = action('lit', id);
    await mark.click();
    await mark.and(page.locator('[aria-checked=true]')).waitFor();
  }
  const fork = action('origin', cave.via);
  await fork.locator('.via-travel').filter({hasText: /允许后.*传送 1 次.*步行 813 米/}).waitFor();
  await fork.click();
  const prompt = panel.locator('.travel-confirm');
  const preview = prompt.locator('.travel-preview');
  await preview.filter({hasText: /610 米.*雷恩魔法师塔.*关卡前方.*203 米/}).waitFor();
  assert.equal(await action('confirm-travel').count(), 0);
  await action('availability').click();
  const travel = action('mode', 'travel');
  await travel.and(page.locator('[aria-pressed=true]')).waitFor();
  assert.match(await travel.innerText(), /步行 813 米[\s\S]*传送 1 次/);
  assert.equal(new URL(page.url()).searchParams.get('site'), fruit.site);
  await action('availability').click();
  await preview.waitFor();
  assert(await travel.isDisabled());
  await go(route({from: cave.via, to: lake}));
  await preview.filter({hasText: /610 米.*雷恩魔法师塔.*关卡前方.*193 米/}).waitFor();
  assert.doesNotMatch(await action('confirm-travel').innerText(), /点亮/);
  await action('confirm-travel').click();
  await panel.locator('.walking-leg').nth(1).waitFor();
  const transfer = await panel.locator('.transfer-leg .waypoint-name').allInnerTexts();
  await action('availability').click();
  await preview.waitFor();
  assert.equal(await panel.locator('.transfer-leg').count(), 0);
  const lit = await savedGraces(page, url);
  await page.close();

  const other = await open(phone);
  await other.goto(url + '?page=graces');
  const known = other.locator('#page [data-action="lit"][data-id="' + gate + '"]');
  await known.click();
  await known.and(other.locator('[aria-checked=true]')).waitFor();
  await other.goto(url + '?' + new URLSearchParams(route({from: cave.via, to: lake})));
  const add = other.locator('#page [data-action="confirm-travel"]');
  assert.match(await add.innerText(), /龙墓的岔路.*点亮/);
  await add.click();
  await other.locator('.grace-travel[data-travel="available"] .transfer-leg').waitFor();
  const supplemented = await savedGraces(other, url);
  await other.close();
  return {lit, transfer, supplemented};
}

// This trip requires a mounted jump. Changing filters must preserve both endpoints.
// 这趟行程需要骑马跳过峡谷。切换筛选时，起点和终点都应保留。
async function checkOverland(page, url, programVersion) {
  // Keep a written approach in this filter test once the tower gains a walk via the fort.
  // 雷恩魔法师塔经法洛斯要塞接通后，用亚坛大道三叉口的分段指引核对筛选器。
  const trip = hasMixedRoutes(programVersion, 127)
    ? {from: 'grace_altus_highway_junction', to: gate}
    : missing.find(({from, to}) => from === cave.from && to === gate);
  await page.goto(url + '?' + new URLSearchParams(route(trip)));
  const panel = page.locator('#page');
  await panel.locator('[data-action="graces"]').click();
  const origin = panel.locator('[data-action="origin"][data-id="' + trip.from + '"]');
  await origin.waitFor();
  const initial = page.url();
  for (const action of ['overland', 'served', 'overland']) {
    const button = panel.locator('[data-action="' + action + '"]');
    await button.click();
    await panel.locator('[data-action="' + action + '"][aria-pressed="true"]').waitFor();
    assert.equal(page.url(), initial);
    assert.equal(await panel.locator('.via-travel').count(), 0);
    if (action === 'served') assert.equal(await origin.count(), 0);
    else assert.match(await origin.innerText(), /分段走法/);
  }
}

// Keep the same save across the two capital phases, including the earlier gate confirmation.
// 本周目从旧王城进入灰城后保留开门记录，检查器用同一份存档核对两次规划。
async function checkCrossings(open, url, programVersion) {
  const page = await open(phone);
  const panel = page.locator('#page');
  const go = params => page.goto(url + '?' + new URLSearchParams(params));
  const trip = (from, destination) => go({page: 'explore', from, destination});
  const seal = id => panel.locator('[data-action="seal"][data-id="' + id + '"]');
  const walk = panel.locator('[data-action="destination"]');
  const guide = panel.locator('.waypoints[data-overview="ready"]');
  const ramp = 'grace_altus_plateau_capital_outskirts_capital_rampart';
  const royal = 'grace_east_capital_rampart';
  const ash = 'grace_leyndell_royal_capital_leyndell_ashen_capital_east_capital_rampart';
  const favor = {page: 'guide', from: 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands',
    item: 'accessory_erdtree_s_favor_2', site: 'site-e753cda35f514585565a', source: 'src-729321ed16f90dae6c8e'};
  async function blocked(id) {
    await trip(ramp, id);
    await panel.getByText(/所选地点与本周目记录的王城阶段不符/).waitFor();
    assert.equal(await panel.locator('.waypoints,[data-action="destination"]').count(), 0);
  }
  try {
    // Test the walk and the mounted route separately so that swapping endpoints cannot turn the climb into a walk.
    // 分别核对步道与骑乘指引，防止玩家交换起终点后看到步行上崖的错误路线。
    const ridge = hasMixedRoutes(programVersion, 120);
    const cross = 'grace_scadu_altus_main_scaduview_cross', ruins = 'grace_scadu_altus_moorth_ruins';
    const pick = async (from, to) => {
      await go({page: 'graces', from});
      await panel.locator('[data-action="served"]').click();
      await panel.locator('[data-action="served"][aria-pressed="true"]').waitFor();
      return panel.locator('[data-action="end"][data-id="' + to + '"]');
    };
    if (ridge) {
      const down = await pick(cross, ruins);
      assert.equal(await down.locator('.distance').innerText(), '步行 667 米');
      await down.click();
      assert.equal(await walk.innerText(), '步行到这里 · 667 米');
    }
    const end = ridge ? await pick(ruins, cross) : await pick(cross, ruins);
    assert.equal(await end.count(), 0);
    await panel.locator('[data-action="overland"][aria-pressed]').click();
    assert.match(await end.locator('.distance').innerText(), /分段走法/);
    await end.click();
    const mounted = await guide.innerText();
    if (ridge) {
      assert.match(mounted, /须能骑乘灵马，并已打破封印灵魂气流的石堆/);
      assert.match(mounted, /向东绕上岩台.*往南打破石堆.*骑灵马借风跃上南侧高地/);
    } else {
      assert.match(mounted, /打破崖下的封印石堆.*骑乘灵马.*尚未实走.*灵魂气流/);
      assert.match(mounted, /骑灵马朝正北.*气流东南侧.*落稳前不要下马/);
    }
    assert.equal(await walk.count(), 0);
    const wind = await guide.locator('[data-action="waypoint"]').evaluateAll(nodes => nodes.map(n => n.dataset.id));

    await trip('grace_shadow_keep_scadutree_base', 'grace_shadow_keep_tree_worship_sanctum');
    const battle = seal('flag:2050480800');
    await battle.waitFor();
    assert.match(await panel.innerText(), /连续打倒三次化身.*礼树教堂北门的雾墙/);
    assert.equal(await walk.count(), 0);
    await battle.click();
    const church = await walk.innerText();

    await trip(ramp, royal);
    await seal('flag:1045520500').click();
    const capital = await walk.innerText();
    await blocked(ash);
    await go(favor);
    await panel.getByText(/这条取物路线经过另一阶段的王城/).waitFor();
    assert.equal(await panel.locator('[data-action="mode"],[data-action="step"],[data-action="claim"]').count(), 0);
    await trip('grace_beside_great_bridge', 'grace_maliketh_black_blade');
    await seal('flag:13000800').click();
    await walk.waitFor();
    await blocked(royal);
    await trip(ramp, ash);
    assert.match(await guide.innerText(), /封印和雾墙已解除/);
    assert.doesNotMatch(await guide.innerText(), /玛利喀斯/);
    assert.match(await guide.locator('.directions').innerText(), /上行约 57 米/);
    await page.locator('#swap').click();
    await guide.locator('.directions').filter({hasText: '下行约 57 米'}).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('from'), ash);
    await go(favor);
    const mode = panel.locator('[data-action="mode"][data-id="walk"]:enabled');
    const pickup = await mode.innerText();
    assert.match(await panel.innerText(), /乘升降机到顶层长桥.*乘桥西的升降机下到灰城/s);
    return {wind, church, capital, pickup};
  } finally {
    await page.close();
  }
}

export async function checkConnections(open, url, programVersion, webDigest) {
  const overviews = hasMixedRoutes(programVersion) && await checkOverviews(open, url, programVersion, webDigest);
  const page = await open(phone);
  const go = params => page.goto(url + '?' + new URLSearchParams(params));
  const ref = caveReference(programVersion);
  const direct = ref.direct && await walkToCave(page, go);
  await go(route(ref));
  const grace = await preview(page, route(ref), ref);
  assert.equal(await page.locator('#page [data-action="destination"]').count(), 0);

  const target = {page: 'guide', from: ref.from, item: cave.item, site: cave.site};
  await go(target);
  const item = await preview(page, target, ref);
  assert(await page.locator('#page [data-action="mode"][data-id="walk"]').isDisabled());
  await page.locator('#page [data-action="walking-origins"]').click();
  const local = page.locator('#page [data-action="origin"][data-id="' + cave.to + '"]');
  await local.waitFor();
  assert.equal(await page.locator('#page [data-action="origin"][data-id="' + ref.from + '"]').count(), 0);
  await local.click();
  await page.locator('#page [data-action="mode"][data-id="walk"]:enabled').waitFor();
  const params = new URL(page.url()).searchParams;
  assert.equal(params.get('from'), cave.to);
  assert.equal(params.get('site'), cave.site);
  assert.equal(params.get('item'), cave.item);
  if (hasRestoredGraces(programVersion) || ['1.0.0-alpha.27', '1.0.0-alpha.28'].includes(programVersion)) await checkOverland(page, url, programVersion);
  await page.close();

  const transfers = [];
  const passages = hasPassages(programVersion) ? [] : undefined;
  for (const trip of missing) transfers.push(await confirmTrip(open, url, trip, passages, programVersion));
  const result = {grace, item, transfers};
  if (direct) result.direct = direct;
  if (overviews) result.overviews = overviews;
  if (passages) {
    result.passages = passages;
    result.lift = await climb(open, url);
    result.mixed = await transferBetweenWalks(open, url);
  }
  if (hasMixedRoutes(programVersion, 79)) result.crossings = await checkCrossings(open, url, programVersion);
  verifyConnections(result, programVersion, webDigest);
  return result;
}
