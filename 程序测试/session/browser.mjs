// Intercept every request in an isolated browser context. No application service is required.
// 在隔离的浏览器环境中拦截全部请求，测试不依赖已启动的应用服务。
import {source} from '../../源码.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root = 'https://session.test/elden-ring-path/';
const moduleSource = readFileSync(source('player/session/index.js'), 'utf8');
const fixture = `<!doctype html><meta charset="utf-8">
<input id="query"><div id="panel" style="height:80px;overflow:auto">
<button id="stone">Stone key</button><div style="height:900px"></div></div>
<script type="module">
import {createSession} from './session.js';
const query = document.querySelector('#query'), panel = document.querySelector('#panel');
function display({location, view}, reason) {
  query.value = view.query ?? '';
  document.getElementById(view.focusId)?.focus({preventScroll: true});
  panel.scrollTop = view.scrollTop ?? 0;
  document.body.dataset.page = location.page;
  document.body.dataset.reason = reason;
}
window.session = createSession({
  initial: {location: {page: 'explore'}},
  validateTarget: target => target.siteId !== 'withdrawn',
  onRestore: display,
});
display(session.current, 'initial');
</script>`;

const sword = {page: 'guide', itemId: 'st-trina', siteId: 'cellar', sourceId: 'chest', claimId: 'sword',
  routeId: 'walk-guide', origin: 'grace-caelem', mode: 'walk', section: 2};
const view = {camera: {plane: 'M00', center: [4906.98, 6368.09], zoom: 1.6, manual: true},
  panel: 'reading', scrollTop: 424, focusId: 'stone', query: '托莉娜剑', previewId: 'seal', step: 11};
const key = {page: 'explore', itemId: 'stone-key'};
const state = page => page.evaluate(() => session.current);

async function navigation(page) {
  await page.goto(root);
  await page.evaluate(({sword, view, key}) => {
    session.push(sword, {...view, scrollTop: 0});
    session.remember({scrollTop: view.scrollTop});
    session.push(key, {query: '石剑钥匙'});
  }, {sword, view, key});
  await page.goBack();
  await page.waitForSelector('body[data-page="guide"]');
  assert.deepEqual(await state(page), {location: sword, view});
  assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.querySelector('#panel').scrollTop]),
    ['stone', view.scrollTop]);
  const link = page.url();
  assert.equal(link, root + '?page=guide&item=st-trina&source=chest&site=cellar&claim=sword&route=walk-guide' +
    '&from=grace-caelem&mode=walk&section=2');
  await page.goForward();
  await page.waitForSelector('body[data-page="explore"]');
  assert.deepEqual(await state(page), {location: key, view: {query: '石剑钥匙'}});
  await page.evaluate(() => session.back());
  await page.waitForSelector('body[data-page="guide"]');
  await page.reload();
  assert.deepEqual(await state(page), {location: sword, view});
  await page.evaluate(() => session.forward());
  await page.waitForSelector('body[data-page="explore"]');
  const length = await page.evaluate(() => history.length);
  await page.evaluate(sword => session.replace(sword, {panel: 'closed'}), sword);
  assert.equal(await page.evaluate(() => history.length), length);
  assert.equal(page.url(), link);
  await page.goto(root + '?page=guide&site=withdrawn&progress=private');
  assert.equal(await page.evaluate(() => session.rejected.reason), 'unknown-target');
  assert.deepEqual(await state(page), {location: {page: 'explore'}, view: {}});
  await page.goto(root + '?page=guide&item=first&item=second');
  assert.equal(await page.evaluate(() => session.rejected.reason), 'invalid-link');
  await page.goto(link + '&character=private&graces=secret&revision=one#hidden');
  assert.equal(page.url(), link);
  assert.deepEqual(await state(page), {location: sword, view: {}});
  await assert.rejects(page.evaluate(() => session.push({page: 'guide', cycleId: 'personal'})), /cycleId/);
  await assert.rejects(page.evaluate(() => session.remember({progress: 'personal'})), /progress/);
  assert.deepEqual(await state(page), {location: sword, view: {}});
}

async function retry(page, calls) {
  const results = await page.evaluate(async () => {
    const request = key => session.load(key, async signal => {
      const response = await fetch('./' + key, {signal});
      if (!response.ok) throw Error(key + ' unavailable');
      return response.text();
    });
    const all = () => Promise.allSettled(['map', 'index', 'route', 'map'].map(request));
    const first = await all();
    session.remember({scrollTop: 20});
    const second = await all();
    return [first, second].map(batch => batch.map(row => row.status === 'fulfilled' ? row.value : row.reason.message));
  });
  assert.deepEqual(results, [['map', 'index', 'route unavailable', 'map'], ['map', 'index', 'route', 'map']]);
  assert.deepEqual(calls, {map: 1, index: 1, route: 2});
}

async function lookup(page) {
  const guide = {location: sword, view: {camera: view.camera, frequency: 'each'}};
  const lookup = {depth: 0, name: '托莉娜剑', step: '第 3 步', guide};
  await page.goto(root);
  await page.evaluate(({sword, guide, lookup, key}) => {
    session.replace(sword, guide.view);
    session.push(key, {lookup});
  }, {sword, guide, lookup, key});
  assert.equal(page.url(), root + '?page=explore&item=stone-key');
  await page.reload();
  assert.deepEqual(await state(page), {location: key, view: {lookup}});
  for (const bad of [{...guide, location: key}, {...guide, location: {...key, fromSite: 'mushroom'}},
      {...guide, location: {...key, itemId: 'grace_gatefront'}}, {...guide, view: {...guide.view, lookup}},
      {...guide, view: {...guide.view, camera: {...view.camera, zoom: 0}}}]) {
    await assert.rejects(page.evaluate(({lookup, bad}) =>
      session.remember({lookup: {...lookup, guide: bad}}), {lookup, bad}), /Invalid session field/);
  }
  await page.evaluate(() => session.returnToGuide());
  await page.waitForSelector('body[data-page="guide"]');
  assert.deepEqual(await state(page), guide);

  const trip = {location: {page: 'explore', fromSite: 'mushroom', itemId: 'grace_gatefront', section: 3},
    view: {camera: view.camera}};
  const place = {depth: 0, name: '关卡前方', step: '第 4 步', guide: trip};
  await page.evaluate(({trip, place, key}) => {
    session.replace(trip.location, trip.view);
    session.push(key, {lookup: place});
  }, {trip, place, key});
  await page.reload();
  assert.deepEqual(await state(page), {location: key, view: {lookup: place}});
  await page.evaluate(() => session.returnToGuide());
  await page.waitForSelector('body[data-reason="popstate"]');
  assert.deepEqual(await state(page), trip);
}

async function stale(page) {
  const observed = await page.evaluate(async () => {
    const start = () => session.load('next', signal => {
      globalThis.observedSignal = signal;
      return new Promise(resolve => { globalThis.finish = resolve; });
    }).then(value => value, error => error.name);
    const delayed = start();
    await Promise.resolve();
    session.push({page: 'guide', itemId: 'another'});
    const aborted = observedSignal.aborted;
    const old = await delayed;
    const fresh = await session.load('next', () => 'fresh');
    finish('late');
    const same = await session.load('next', () => 'duplicate');
    const queued = session.load('next', () => 'duplicate').catch(error => error.name);
    session.invalidate();
    return [aborted, old, fresh, same, await queued, await session.load('next', () => 'recomputed')];
  });
  assert.deepEqual(observed, [true, 'AbortError', 'fresh', 'fresh', 'AbortError', 'recomputed']);
  await page.evaluate(() => {
    globalThis.late = session.load('pending', () => new Promise(() => {})).catch(error => error.name);
  });
  await page.goBack();
  assert.equal(await page.evaluate(() => late), 'AbortError');
  assert.equal(await page.evaluate(() => {
    session.destroy();
    return history.scrollRestoration;
  }), 'auto');
  await assert.rejects(page.evaluate(() => session.load('late', () => 1)), /closed/);
}

const executablePath = process.env.BROWSER_EXE || process.env.CHROMIUM_EXECUTABLE;
const browser = await chromium.launch({executablePath, channel: executablePath ? undefined : process.env.BROWSER_CHANNEL || 'msedge',
  headless: true, args: ['--no-proxy-server']});
try {
  const page = await browser.newPage({serviceWorkers: 'block'});
  const calls = {};
  page.setDefaultTimeout(5000);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (!url.href.startsWith(root)) return route.abort();
    const key = url.pathname.split('/').at(-1);
    if (!key) return route.fulfill({contentType: 'text/html', body: fixture});
    if (key === 'session.js') return route.fulfill({contentType: 'text/javascript', body: moduleSource});
    calls[key] = (calls[key] ?? 0) + 1;
    return route.fulfill({status: key === 'route' && calls[key] === 1 ? 503 : 200, body: key});
  });
  await navigation(page);
  await retry(page, calls);
  await stale(page);
  await lookup(page);
  console.log(browser.version(), 'history, reload, public links, resource retry and cancellation passed', calls);
} finally {
  await browser.close();
}
