import assert from 'node:assert/strict';
import {mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {failNextProgressWrite, launch, stageSite, stop} from './本机服务.mjs';

const [web, pack, out, mode] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode), '读屏.mjs <web> <pack> <new-report-directory> local|dual');
const sizes = [[320, 568], [568, 320], [820, 1180], [1440, 960]];
const action = (page, key) => page.locator('#page [data-action="' + key + '"]').first();

// Check names as exposed by the browser and trace each message to its live ancestor.
// 核对浏览器提供给辅助技术的名称，并沿父节点查找对应的播报区域。
async function snapshot(session) {
  const {nodes} = await session.send('Accessibility.getFullAXTree');
  const byId = new Map(nodes.map(node => [node.nodeId, node]));
  const property = (node, key) => node.properties?.find(p => p.name === key)?.value.value;
  const named = (role, text) => {
    const matches = name => typeof text === 'string' ? name.includes(text) : text.test(name);
    const target = nodes.find(n => !n.ignored && n.role?.value === role && matches(n.name?.value ?? ''));
    assert(target, 'Missing accessible ' + role + ' ' + text);
    return target;
  };
  const controls = nodes.filter(n => !n.ignored && ['button', 'searchbox', 'combobox', 'checkbox'].includes(n.role?.value));
  assert(controls.length && controls.every(n => n.name?.value?.trim()), 'A control lacks a name');
  function message(role, pattern, live) {
    const target = named(role, pattern);
    for (let node = target; node; node = byId.get(node.parentId)) {
      if (property(node, 'live') === live) return target.name.value;
    }
    throw new Error('No ' + live + ' announcement for ' + pattern);
  }
  return {named, message, controls: controls.length};
}

async function pan(page) {
  const image = page.locator('#map .erm-map > img');
  const before = await image.boundingBox();
  const point = await page.evaluate(() => {
    const map = document.querySelector('#map');
    const bounds = map.getBoundingClientRect();
    const log = [];
    const watcher = new MutationObserver(entries => log.push(...entries.map(e => e.type)));
    for (const region of document.querySelectorAll('[aria-live], [role="status"], [role="alert"]')) {
      watcher.observe(region, {childList: true, subtree: true, characterData: true});
    }
    window.finishPan = () => { watcher.disconnect(); return log; };
    for (let y = bounds.y + 70; y < bounds.bottom - 35; y += 22)
      for (let x = bounds.right - 80; x > bounds.x + 35; x -= 22)
        if (document.elementFromPoint(x, y)?.matches('.erm-map, .erm-map canvas, .erm-map > img')) return {x, y};
  });
  assert(point, 'No clear map area');
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x - 35, point.y + 18, {steps: 15});
  await page.mouse.up();
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  assert.notDeepEqual(await image.boundingBox(), before, 'Map did not move');
  const mutations = await page.evaluate(() => finishPan());
  assert.deepEqual(mutations, []);
  return mutations.length;
}

async function inspect(page, url, result) {
  const session = await page.context().newCDPSession(page);
  await session.send('Accessibility.enable');
  await page.goto(url);
  await page.locator('.erm-map[data-plane="M00"]').waitFor();
  const controls = await snapshot(session);
  controls.named('searchbox', /搜索物品/);
  controls.named('region', /地图.*方向键.*缩放/);
  const announcements = page.locator('#announcement[role="status"][aria-atomic="true"]');
  assert.equal(await announcements.count(), 1, 'Missing dedicated live status');
  assert.equal(await page.locator('#page[aria-live]').count(), 0, 'The entire panel would be announced');
  result.homeControls = controls.controls;
  const search = page.getByRole('searchbox', {name: /搜索物品/});
  await search.fill('杜鹃教堂');
  await search.press('Enter');
  await page.locator('#page [data-action="item"]').nth(1).waitFor();
  const hits = await snapshot(session);
  result.results = hits.message('StaticText', /杜鹃教堂.*共 2 项/, 'polite');
  assert.equal(await announcements.textContent(), result.results);
  hits.named('button', /杜鹃教堂.*地表/);
  hits.named('button', /杜鹃教堂.*位置待核对/);
  await page.goto(url + '?page=guide&item=item_golden_seed');
  const row = action(page, 'preview');
  await row.waitFor();
  await row.focus();
  await page.keyboard.press('ArrowRight');
  await page.locator('.erm-pin:focus[aria-pressed="true"]').waitFor();
  await page.keyboard.press('Escape');
  assert(await row.evaluate(node => node === document.activeElement));
  await page.keyboard.press('Enter');
  const selected = page.locator('#page [data-action="preview"][aria-current="true"]');
  await selected.waitFor();
  const selectedName = await selected.locator('strong').innerText();
  const preview = await snapshot(session);
  result.selected = selectedName;
  result.place = preview.message('StaticText', '已选 · ' + selectedName, 'polite');
  assert.equal(await announcements.textContent(), result.place);
  preview.named('button', /查看这里的攻略/);
  assert(result.selected && (await selected.ariaSnapshot()).includes(result.selected));
  assert.equal(await selected.count(), 1);
  result.panMessages = await pan(page);
  await page.goto(url + '?page=guide&item=weapon_sword_of_st_trina');
  await action(page, 'claim').waitFor();
  await failNextProgressWrite(page);
  await action(page, 'claim').click();
  const alert = page.getByRole('alert');
  await alert.getByRole('button', {name: '重试保存'}).waitFor();
  const failure = await snapshot(session);
  result.writeFailure = failure.message('StaticText', /尚未保存/, 'assertive');
  await alert.getByRole('button', {name: '重试保存'}).click();
  await alert.waitFor({state: 'hidden'});
  await page.goto(url + '?page=cycle');
  await page.locator('#page').getByText('已领取 1 组奖励').waitFor();
  const [file] = await Promise.all([page.waitForEvent('download'), action(page, 'export').click()]);
  await page.locator('#cycle-file').setInputFiles({
    name: '本周目.json', mimeType: 'application/json', buffer: readFileSync(await file.path()),
  });
  await page.locator('.review').getByRole('heading', {name: '没有新记录'}).waitFor();
  result.import = (await snapshot(session)).message('heading', /没有新记录/, 'polite');
}

mkdirSync(out);
const report = {mode, speech: 'manual-review-required', cases: []};
let browser, site;
try {
  site = await stageSite(realpathSync(web), realpathSync(pack), mode);
  browser = await launch(['--force-renderer-accessibility']);
  report.browser = browser.version();
  report.pin = site.configuration.pin;
  for (const [width, height] of sizes) {
    const page = await browser.newPage({viewport: {width, height}});
    page.setDefaultTimeout(8000);
    const result = {width, height, errors: []};
    report.cases.push(result);
    page.on('pageerror', e => result.errors.push(e.message));
    try {
      await inspect(page, site.url, result);
    } catch (error) {
      result.errors.push(error.message.slice(0, 500));
      await page.screenshot({path: join(out, 'failure-' + width + '.png')});
    } finally {
      await page.close();
    }
    console.log(result);
  }
  report.passed = report.cases.every(test => !test.errors.length);
  if (!report.passed) process.exitCode = 1;
} finally {
  writeFileSync(join(out, 'results.json'), JSON.stringify(report, null, 2));
  await browser?.close();
  stop(site?.player, site?.resources);
}
