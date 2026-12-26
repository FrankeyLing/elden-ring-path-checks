import assert from 'node:assert/strict';
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack, out, mode] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode), 'expected web, pack, new output directory, local|dual');

// Pin the boss and tower independently of the order produced by the page.
// 分别指定首领和神授塔的地点，避免页面次序颠倒时测试也跟着颠倒。
const runes = [
  ['godrick', '葛瑞克', 'site-3e0c709140c6c1c75377', 'site-ff71a095fc72779ffeeb'],
  ['malenia', '玛莲妮亚', 'site-aae9dd6f775fce3fe3bd', 'site-a48306fc73d1b6fb9029'],
  ['mohg', '蒙格', 'site-777908fef207193b06d3', 'site-81db22e3f8a99a7d2c72'],
  ['morgott', '蒙葛特', 'site-34d30b20116bd1bb6168', 'site-a770671cd312bea626b2'],
  ['radahn', '拉塔恩', 'site-2230bd2043f39d8d8ae0', 'site-0f2d111c8cdbe0adf34b'],
  ['rykard', '拉卡德', 'site-7c3451112e61b431ca15', 'site-6b97c29b077a3bb9a7e4'],
];
const actions = ['第 1 阶段 · 击败首领，取得大卢恩', '第 2 阶段 · 前往神授塔，恢复力量'];
const viewport = {width: 390, height: 844};

async function records(page) {
  const {origins} = await page.context().storageState({indexedDB: true});
  const databases = origins.find(row => row.origin === new URL(page.url()).origin)?.indexedDB;
  const cycles = databases?.find(db => db.name === 'elden-ring-path:progress')?.stores.find(s => s.name === 'cycles');
  assert(Array.isArray(cycles?.records), '未读取到周目表');
  return cycles.records;
}

async function verify(page, url, record) {
  const {name, item, sites} = record;
  const panel = page.locator('#page');
  const choices = panel.locator('[data-action="preview"]');
  const claim = panel.locator('[data-action="claim"]');
  const heading = text => panel.getByRole('heading', {name: text, exact: true});
  const done = [false, false];
  const title = i => actions[i] + (done[i] ? ' · 已登记' : '');
  const selector = i => '[data-id="' + sites[i] + '"]';
  const photo = async (key, anchor) => {
    await anchor.scrollIntoViewIfNeeded();
    assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({path: join(out, item + '-' + key + '.png'), animations: 'disabled'});
  };
  async function list(filter = false) {
    await page.goto(url + '?page=guide&item=' + item);
    await heading('取得与恢复 · 2').waitFor();
    await heading(name).waitFor();
    assert.deepEqual(await choices.locator('strong').allTextContents(), actions);
    assert.deepEqual(await choices.evaluateAll(els => els.map(el => el.dataset.id)), sites);
    assert.deepEqual((await choices.locator('small').allTextContents()).map(text => text.startsWith('已领取')), done);
    if (!filter) return;
    const toggle = panel.locator('.filter [data-action="filter"][data-id="unclaimed"]');
    await toggle.click();
    await toggle.and(page.locator('[aria-pressed="true"]')).waitFor();
    const remaining = sites.filter((_, i) => !done[i]);
    if (remaining.length) await heading('取得与恢复 · ' + remaining.length).waitFor();
    else await panel.getByText('按当前筛选没有找到领取地点。', {exact: true}).waitFor();
    const found = await choices.evaluateAll(els => els.map(el => el.dataset.id));
    assert.deepEqual(found, remaining);
    record.filters.push({registered: [...done], unclaimed: found});
  }
  const other = i => panel.locator('[data-action="source"]' + selector(1 - i));
  async function guide(i) {
    await heading(title(i)).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('site'), sites[i]);
    assert.equal(await panel.locator('h1').innerText(), name);
    assert.equal(await other(i).getAttribute('data-item'), item);
    assert.equal(await other(i).innerText(), title(1 - i) + ' ›');
    assert.equal(await claim.innerText(), done[i] ? '撤销领取' : '已拿到物品');
    const id = await claim.getAttribute('data-id');
    assert(id && id !== record.claims[1 - i]);
    if (record.claims[i]) assert.equal(record.claims[i], id);
    record.claims[i] = id;
    record.steps.push({current: sites[i], registered: [...done], other: await other(i).innerText()});
  }
  async function select(i) {
    const before = await records(page);
    await panel.locator('[data-action="preview"]' + selector(i)).click();
    await panel.locator('[data-action="choose"]' + selector(i)).click();
    await guide(i);
    assert.deepEqual(await records(page), before, '预览和选择地点后周目不应变化');
  }
  async function switchFrom(i) {
    const before = await records(page);
    await other(i).click();
    await guide(1 - i);
    assert.deepEqual(await records(page), before, '切换阶段后周目不应变化');
  }
  async function toggle(i) {
    const before = await records(page);
    await claim.click();
    done[i] = !done[i];
    await guide(i);
    assert.notDeepEqual(await records(page), before);
  }
  await list();
  await photo('list', choices.last());
  await select(0);
  await photo('boss', heading(title(0)));
  await switchFrom(0);
  await photo('tower', heading(title(1)));
  await switchFrom(1);
  await toggle(0);
  await switchFrom(0);
  await list(true);
  await photo('unclaimed', choices.first());
  await select(1);
  await toggle(1);
  await switchFrom(1);
  await list(true);
  await panel.getByRole('button', {name: '取消“未登记”可找回 2 处', exact: true}).click();
  await heading('取得与恢复 · 2').waitFor();
  await select(0);
  await toggle(0);
  await switchFrom(0);
  await list(true);
}

mkdirSync(out);
const browser = await launch();
const results = {mode, viewport, browser: browser.version(), cases: [], failures: []};
let server;
try {
  server = await stageSite(realpathSync(web), realpathSync(pack), mode);
  results.pin = server.configuration.pin;
  for (const [slug, boss, ...sites] of runes) {
    const item = 'item_' + slug + '_s_great_rune';
    const record = {item, name: boss + '的大卢恩', sites, claims: [], steps: [], filters: []};
    results.cases.push(record);
    const page = await browser.newPage({viewport, reducedMotion: 'reduce', serviceWorkers: 'block'});
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => results.failures.push({item, error: error.message}));
    try {
      await verify(page, server.url, record);
    } catch (error) {
      results.failures.push({item, error: error.stack});
      console.error(item, error.message);
      await page.screenshot({path: join(out, item + '-failure.png')});
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(results.failures, []);
  console.log(mode, results.cases.length, 'great runes, 12 stages checked');
} finally {
  if (server) stop(server.player, server.resources);
  await browser.close();
  writeFileSync(join(out, 'results.json'), JSON.stringify(results, null, 2));
}
