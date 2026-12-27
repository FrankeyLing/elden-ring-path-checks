import assert from 'node:assert/strict';
import {cave, missing} from '../../数据检查/赐福间步行/龙墓洞窟.mjs';

const route = ({from, to}) => ({page: 'explore', from, destination: to});
const expected = {grace: cave.names, item: cave.names, transfers: missing.map(row => row.names)};

export function verifyConnections(record) {
  assert.deepEqual(record, expected);
}

async function preview(page, params) {
  const panel = page.locator('#page');
  const block = panel.locator('.waypoints');
  await block.waitFor();
  const names = await block.locator('li .waypoint-name').allInnerTexts();
  assert.deepEqual(names, cave.names);
  assert.doesNotMatch(await block.innerText(), /\d+ 米/);
  const locate = block.locator('[data-action="waypoint"][data-id="' + cave.via + '"]');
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
async function confirmTrip(open, url, trip) {
  const page = await open({width: 390, height: 844});
  await page.goto(url + '?' + new URLSearchParams(route(trip)));
  const panel = page.locator('#page');
  const card = panel.locator('.grace-travel');
  const confirm = card.locator('[data-action="confirm-travel"]');
  const legs = card.locator('.transfer-leg');
  await confirm.waitFor();
  assert.match(await confirm.innerText(), /两端已点亮/);
  const current = page.url();
  async function noWalk() {
    await panel.locator('.callout.warn').waitFor();
    assert.equal(await panel.locator('.waypoints, [data-action="destination"]').count(), 0);
    assert.equal(page.url(), current);
  }
  await noWalk();
  assert.equal(await legs.count(), 0);
  await confirm.click();
  await panel.locator('[data-travel="available"] .transfer-leg').waitFor();
  assert.equal(await legs.count(), 1);
  const names = await legs.locator('.waypoint-name').allInnerTexts();
  assert.deepEqual(names, trip.names);
  await noWalk();
  await card.locator('[data-action="availability"]').click();
  await confirm.waitFor();
  assert.doesNotMatch(await confirm.innerText(), /点亮/);
  assert.equal(await legs.count(), 0);
  await noWalk();
  await page.close();
  return names;
}

export async function checkConnections(open, url) {
  const page = await open({width: 390, height: 844});
  const go = params => page.goto(url + '?' + new URLSearchParams(params));
  await go(route(cave));
  const grace = await preview(page, route(cave));
  assert.equal(await page.locator('#page [data-action="destination"]').count(), 0);

  const target = {page: 'guide', from: cave.from, item: cave.item, site: cave.site};
  await go(target);
  const item = await preview(page, target);
  assert(await page.locator('#page [data-action="mode"][data-id="walk"]').isDisabled());
  await page.locator('#page [data-action="walking-origins"]').click();
  const local = page.locator('#page [data-action="origin"][data-id="' + cave.to + '"]');
  await local.waitFor();
  assert.equal(await page.locator('#page [data-action="origin"][data-id="' + cave.from + '"]').count(), 0);
  await local.click();
  await page.locator('#page [data-action="mode"][data-id="walk"]:enabled').waitFor();
  const params = new URL(page.url()).searchParams;
  assert.equal(params.get('from'), cave.to);
  assert.equal(params.get('site'), cave.site);
  assert.equal(params.get('item'), cave.item);
  await page.close();

  const transfers = [];
  for (const trip of missing) transfers.push(await confirmTrip(open, url, trip));
  const result = {grace, item, transfers};
  verifyConnections(result);
  return result;
}
