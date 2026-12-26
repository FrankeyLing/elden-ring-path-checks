import assert from 'node:assert/strict';
import {readFileSync, readdirSync, realpathSync} from 'node:fs';
import {basename, join} from 'node:path';
import {openTrial} from '../../辅助/试装.mjs';
import {launch, stageSite, stop} from '../../试装/浏览器/本机服务.mjs';

const [pageRoot, dataRoot, digest, mode] = process.argv.slice(2);
assert(['local', 'dual'].includes(mode), 'Expected page, data, manifest digest and local or dual');
const web = realpathSync(pageRoot);
const pack = realpathSync(dataRoot);
const edition = await openTrial(pack, digest);
const notices = ['workbench.html', 'research.html'];
const assets = ['app.js', 'styles.css', 'framework.js', 'research-app.js', 'coordinate-map.js', 'map-render-budget.js'];
const forbidden = [...notices, ...assets];
const sample = 'composable_v5_endpoint_dragon_burnt_twinblade';
const report = {mode, version: edition.version, staticFiles: 0, refused: [], bookmarks: [], journeys: []};

function inspectFiles(directory) {
  for (const file of readdirSync(directory, {withFileTypes: true})) {
    const path = join(directory, file.name);
    assert.equal(realpathSync(path), path, file.name);
    if (file.isDirectory()) {
      inspectFiles(path);
      continue;
    }
    report.staticFiles++;
    if (notices.includes(file.name) && directory === web) continue;
    assert(!forbidden.includes(file.name.toLowerCase()), path);
    if (!/\.(?:html|js|css)$/i.test(file.name)) continue;
    const text = readFileSync(path, 'utf8');
    for (const old of forbidden) assert(!text.includes(old), path + ' contains ' + old);
    assert.doesNotMatch(text, /\b(?:calculateRoute|findBlockedRequirements|fastTravelEdgesFrom|findBestGraceOrigin)\s*\(|\/api\/routes\/plan/);
  }
}

async function refused(url) {
  for (const key of [...assets, 'assets/maps/catalog.json', 'api/catalog/coordinate-map', 'api/routes/plan']) {
    const response = await fetch(new URL(key, url), {redirect: 'error'});
    assert([403, 404].includes(response.status), key);
    assert.equal((await response.arrayBuffer()).byteLength, 0, key);
    report.refused.push(key);
  }
}

async function openNotice(page, url, name, query, expected) {
  const response = await page.goto(url + name + query);
  assert.equal(response.status(), 200);
  assert.match(response.headers()['cache-control'], /\bno-store\b/);
  const raw = readFileSync(join(web, name.endsWith('.html') ? name : name + '.html'));
  assert.deepEqual(await response.body(), raw);
  await page.getByRole('heading', {name: '研究台已退役', exact: true}).waitFor();
  assert.deepEqual(await page.locator('script').evaluateAll(tags =>
    tags.map(tag => [tag.type, tag.getAttribute('src')])), [['module', 'player/retired.js']]);
  assert.equal(await page.locator('a').count(), 1);
  assert.equal(await page.locator('form, input, button, iframe, canvas').count(), 0);
  const link = page.getByRole('link', {name: '打开玩家地图', exact: true});
  const href = await link.getAttribute('href');
  assert(href.startsWith('./'));
  const target = new URL(href, page.url());
  assert.equal(target.origin + target.pathname, url);
  assert.deepEqual([...target.searchParams.entries()].sort(), Object.entries(expected).sort());
  assert.equal(target.hash, '');
  await page.keyboard.press('Tab');
  assert(await link.evaluate(a => document.activeElement === a));
  report.bookmarks.push({name, target: expected.to || null, origin: expected.from || null});
}

async function redirects(page, url) {
  for (const name of notices) {
    await openNotice(page, url, name, '?to=' + sample + '&from=grace_first_step&mode=travel&flag=yes#old',
      {to: sample, from: 'grace_first_step'});
    await openNotice(page, url, name, '?to=grace_first_step', {to: 'grace_first_step'});
    await openNotice(page, url, name, '?to=a&to=b&from=start', {});
    await openNotice(page, url, name, '?to=only&from=a&from=b', {to: 'only'});
    await openNotice(page, url, name, '?from=start', {});
    for (const invalid of ['%20', '%0A', '%2F%2Fexample.invalid', 'x'.repeat(2049)]) {
      await openNotice(page, url, name, '?to=' + invalid, {});
    }
    await openNotice(page, url, name, '?to=a%26flag%3Db&from=%00', {to: 'a&flag=b'});
    await openNotice(page, url, name.slice(0, -5), '?to=' + sample, {to: sample});
  }
}

async function play(context, url, requests) {
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await redirects(page, url);
  // Notice pages must not read a player's data, even after visiting another alias.
  // 即使换到另一个旧地址，退役页也不得读取玩家数据。
  const allowed = [...notices, 'workbench', 'research', 'player/retired.js', 'player/session/index.js'];
  const noticeFiles = new Set(allowed.map(path => new URL(path, url).pathname));
  for (const path of requests) assert(noticeFiles.has(path), path);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  assert.deepEqual(await page.evaluate(() => indexedDB.databases()), []);
  requests.length = 0;
  const follow = async () => {
    await page.keyboard.press('Enter');
    await page.waitForURL(u => u.origin + u.pathname === url);
  };
  await follow();
  await page.locator('#page [data-action="claim"]').first().waitFor();
  const selected = new URL(page.url()).searchParams;
  assert.equal(selected.get('item'), 'weapon_twinblade');
  assert.equal(selected.get('site'), 'site-73bea1e4cbc2edc25ff5');
  report.journeys.push('twinblade');
  await openNotice(page, url, 'workbench.html', '?to=item_glass_shard&from=grace_caelem_ruins&profile=old',
    {to: 'item_glass_shard', from: 'grace_caelem_ruins'});
  await follow();
  await page.locator('#page [data-action="preview"]').first().waitFor();
  const ambiguous = new URL(page.url()).searchParams;
  assert.equal(ambiguous.get('item'), 'item_glass_shard');
  assert.equal(ambiguous.get('from'), 'grace_caelem_ruins');
  assert(!ambiguous.has('site') && !ambiguous.has('profile'));
  report.journeys.push('ambiguous');
  const missing = '失效旧地点';
  const old = {to: missing, from: 'grace_caelem_ruins'};
  await openNotice(page, url, 'research.html', '?' + new URLSearchParams(old), old);
  await follow();
  await page.waitForFunction(term => document.querySelector('#search')?.value === term, missing);
  assert.equal(await page.locator('[data-action="claim"]').count(), 0);
  assert.equal(new URL(page.url()).searchParams.get('from'), old.from);
  report.journeys.push('missing');
  requests.length = 0;
  const home = await page.goto(url);
  assert.deepEqual(await home.body(), readFileSync(join(web, 'index.html')));
  assert.match(await page.title(), /交界地行路图/);
  assert.equal(await page.locator('html').getAttribute('data-program'), edition.version.programVersion);
  await page.getByRole('heading', {name: '从哪里出发？'}).waitFor();
  const entries = await page.locator('link[rel=stylesheet], script').evaluateAll(
    nodes => nodes.map(n => n.src || n.href));
  assert.equal(new Set(entries).size, entries.length);
  assert.equal(await page.locator('script[type="module"][src]').count(), 1);
  assert(requests.includes(new URL('player/main.js', url).pathname));
  for (const link of entries) {
    assert(link.startsWith(url) && requests.includes(new URL(link).pathname), link);
    const key = link.slice(url.length);
    assert.match(key, /^player\/(?:[\w-]+\/)*[\w-]+\.(?:css|js)$/);
    const body = await fetch(link, {redirect: 'error'});
    assert.equal(body.status, 200);
    assert.deepEqual(Buffer.from(await body.arrayBuffer()), readFileSync(join(web, key)));
  }
  const search = page.getByRole('searchbox', {name: '搜索物品、装备或赐福'});
  await search.fill('托莉娜剑');
  await search.press('Enter');
  await page.locator('#page [data-action="item"]').first().press('Enter');
  await page.locator('#page [data-action="claim"]').first().waitFor();
  assert.equal(new URL(page.url()).searchParams.get('item'), 'weapon_sword_of_st_trina');
  for (const link of await page.locator('a').evaluateAll(nodes => nodes.map(n => n.href))) {
    assert(!forbidden.includes(basename(new URL(link).pathname)), link);
  }
  assert(requests.every(path => !forbidden.includes(basename(path)) && !path.includes('/api/')));
  assert.deepEqual(errors, []);
  report.journeys.push('keyboard');
}

inspectFiles(web);
assert.deepEqual(readFileSync(join(web, notices[0])), readFileSync(join(web, notices[1])));
const site = await stageSite(web, pack, mode);
let browser;
try {
  assert.equal(site.configuration.pin.manifest.sha256, digest);
  await refused(site.url);
  browser = await launch(['--disable-background-networking', '--disable-component-update']);
  const context = await browser.newContext({serviceWorkers: 'block'});
  const allowed = new Set([site.player.host, site.resources?.host]);
  const requests = [], blocked = [];
  await context.route('**/*', async route => {
    const address = new URL(route.request().url());
    if (address.protocol !== 'http:' || !allowed.has(address.host)) {
      blocked.push(address.pathname);
      return route.abort();
    }
    requests.push(address.pathname);
    // Map extension-free links to local files without changing the visible address.
    // 模拟托管平台隐藏扩展名的规则，地址栏保留无后缀的路径。
    if (notices.some(name => address.href.split('?')[0] === site.url + name.slice(0, -5))) {
      address.pathname += '.html';
      const response = await route.fetch({url: address.href, maxRedirects: 0});
      return route.fulfill({response});
    }
    return route.continue();
  });
  await play(context, site.url, requests);
  assert.deepEqual(blocked, []);
  console.log(JSON.stringify(report));
} finally {
  await browser?.close();
  stop(site.player, site.resources);
}
