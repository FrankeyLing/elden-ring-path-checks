import assert from 'node:assert/strict';
import {readFileSync, mkdirSync, writeFileSync, realpathSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {failNextProgressWrite, launch, stageSite, stop} from './本机服务.mjs';
import {graceSchema, groupsScenes, hasMixedRoutes, hasPassages} from '../版本.mjs';
import {recordParity} from './同序.mjs';
import {webDigest} from './网页清单.mjs';
import {downloadProgress} from './周目文件.mjs';
import {openEdition} from '@elden-ring-path/program/release';
import {verifyLayout} from './布局.mjs';
import {verifyDoor, verifyRelief} from './局部地形.mjs';
import {verifyPickupDeparture} from './取物点出发.mjs';
import {verifyAcademy, verifyCastle, verifyDescent, verifyEntrance, verifyItinerary} from './行程选点.mjs';
import {verifyComparison} from './走法.mjs';
import {checkSharedSeal} from './共用封印.mjs';
import {checkLoadout, checkHeadband} from './开局装备.mjs';

const [webRoot, packRoot, out, mode = 'local', evidence, evidenceHash] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode));
const web = realpathSync(webRoot);
const pack = realpathSync(packRoot);
const report = {mode, cases: [], failures: [], bytes: 0};
mkdirSync(out, {recursive: true});
const calls = [], pages = [];
const manifest = JSON.parse(readFileSync(join(pack, 'manifest.json')));
const projected = manifest.projection === 'player';
assert(projected ? evidence && /^[a-f0-9]{64}$/.test(evidenceHash) : !evidence && !evidenceHash,
  'A player-only trial requires a full audit pack and its reviewed manifest hash');
const routeKey = 'walk-716a2cb91ce4d9';
let browser, site;

const byAction = (page, key) => page.locator('#page [data-action="' + key + '"]').first();
async function open(viewport, context) {
  const page = context ? await context.newPage() : await browser.newPage({viewport});
  pages.push(page);
  page.on('pageerror', e => report.failures.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text().slice(0, 160)); });
  page.setDefaultTimeout(14000);
  return page;
}
async function capture(page, name) {
  await page.screenshot({path: join(out, name + '.png'), animations: 'disabled'});
}
async function search(page, text) {
  await page.locator('#search').fill(text);
  await page.locator('#search').press('Enter');
  await page.getByRole('heading', {name: text, exact: true}).waitFor();
  await byAction(page, 'item').waitFor();
}

// A single chest has two approaches. Select the matching ground without confirming it twice.
// 同一个宝箱有两种地形走法，选好走法后不应再次询问陨石坑状态。
async function checkCrater(url) {
  const page = await open({width: 390, height: 844});
  const item = url + '?page=guide&item=item_dectus_medallion_left';
  for (const [label, world, metres, approach] of [['陨石坑未出现', 'intact', 346, 1552], ['陨石坑已出现', 'crater', 345, 1549]]) {
    await page.goto(item);
    await byAction(page, 'preview').click();
    const choices = page.locator('#page [data-action="choose"]');
    await choices.filter({hasText: label}).click();
    await byAction(page, 'claim').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('world'), world);
    assert.equal(await byAction(page, 'world').count(), 0);
    assert((await page.locator('#page').innerText()).includes('从「海德要塞西方」出发 · ' + metres + ' 米'));
    if (!hasMixedRoutes(manifest.programVersion, 82)) continue;

    // Press the primary action without filtering by label. Picking the matching button would mask a wrong default.
    // 直接点击主按钮。按地形名称选择按钮会漏掉默认路线选错的情况。
    const siteId = new URL(page.url()).searchParams.get('site');
    const total = approach + metres;
    await page.goto(item + '&from=grace_church_elleh&mode=walk&world=' + world);
    const row = byAction(page, 'preview');
    await row.waitFor();
    assert.equal(await page.locator('#page [data-action="preview"]').count(), 1);
    const summary = await row.innerText();
    assert(summary.includes(total + ' 米'));
    assert(summary.includes('前段 ' + approach + ' 米 · 当地 ' + metres + ' 米'));
    assert(!summary.includes('前段待核对'));
    await row.click();
    await choices.first().waitFor();
    assert.equal(await choices.count(), 2);
    assert((await choices.first().innerText()).includes(label));
    assert.equal(await choices.first().getAttribute('data-id'), siteId);
    assert.notEqual(await choices.last().getAttribute('data-id'), siteId);
    await choices.first().click();
    await byAction(page, 'claim').waitFor();
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('world'), world);
    assert.equal(params.get('site'), siteId);
    assert.equal(params.get('from'), 'grace_church_elleh');
    assert.equal(await byAction(page, 'world').count(), 0);
    assert((await page.locator('#page').innerText()).includes('从「艾雷教堂」出发 · ' + total + ' 米'));
  }
  if (hasMixedRoutes(manifest.programVersion, 82)) report.cases.push('selected-terrain');
  await page.close();
}

async function collect(url) {
  const page = await open({width: 1440, height: 960});
  const baseline = calls.length;
  const measured = () => calls.slice(baseline).reduce((sum, c) => sum + c.bytes, 0);
  const t = performance.now();
  await page.goto(url);
  await page.locator('.erm-map[data-plane="M00"]').waitFor();
  await page.getByRole('heading', {name: '从哪里出发？'}).waitFor();
  report.mapReadyMs = Math.round(performance.now() - t);
  report.startBytes = measured();
  report.startFiles = calls.slice(baseline);
  for (const key of ['player-sources', 'walk-index', 'player-search']) {
    const obsolete = manifest.resources[key];
    if (obsolete) assert(!report.startFiles.some(row => row.key.includes(obsolete.sha256)));
  }
  await capture(page, 'explore');
  const query = performance.now();
  await search(page, '锻造石(4)');
  report.firstQueryMs = Math.round(performance.now() - query);
  assert.deepEqual(await page.locator('#page .line strong').allTextContents(), ['锻造石【４】', '失色锻造石【４】']);
  await search(page, '托莉娜剑');
  await byAction(page, 'item').click();
  await byAction(page, 'claim').waitFor();
  report.firstGuideBytes = measured();
  report.guideFiles = calls.slice(baseline + report.startFiles.length);
  await capture(page, 'local');
  const share = page.locator('.share');
  await share.locator('summary').click();
  await share.getByLabel('文字走法').waitFor();
  assert.equal(await share.locator('textarea').count(), 1);
  const text = await share.getByLabel('文字走法').inputValue();
  for (const needle of ['托莉娜剑', '奇列姆废墟', '石剑钥匙', '领取方式']) assert(text.includes(needle), needle);
  assert(!/characterId|cycleId|revision|grace_|flag:|claimId/.test(text));
  await share.locator('summary').click();
  report.cases.push('local-directions');
  await byAction(page, 'step').nth(0).click();
  await byAction(page, 'all').waitFor();
  await page.getByRole('button', {name: '查看石剑钥匙的取法'}).click();
  await byAction(page, 'preview').waitFor();
  await page.reload();
  await byAction(page, 'preview').waitFor();
  await page.locator('#back').click();
  await byAction(page, 'all').waitFor();
  assert.match(await page.locator('#page').innerText(), /第 1 \/ 15 步/);
  await page.goForward();
  await byAction(page, 'preview').waitFor();
  await page.goBack();
  await byAction(page, 'all').click();
  report.cases.push('key-return');
  await page.getByRole('button', {name: '查看最后一步'}).click();
  await failNextProgressWrite(page);
  await byAction(page, 'claim').click();
  await page.locator('#pending').waitFor();
  await capture(page, 'quota');
  const download = page.waitForEvent('download');
  await page.locator('#pending [data-action="export"]').click();
  const exported = readFileSync(await (await download).path(), 'utf8');
  assert(exported.includes('src-a24e2e2a45e32a0d0230'));
  await page.locator('[data-action="retry-save"]').click();
  await page.locator('#pending').waitFor({state: 'hidden'});
  await page.reload();
  await page.getByRole('button', {name: '撤销领取'}).waitFor();
  await page.locator('nav [data-action="cycle"]').click();
  await page.locator('#page').getByText('已领取 1 组奖励').waitFor();
  report.cases.push('quota-export-retry');
  await page.close();
}

async function slowMap(url) {
  const page = await open({width: 820, height: 1180});
  const [surface] = Object.entries(manifest.resources).filter(([name]) => name.includes('/M00/'));
  let resume, started, count = 0;
  const wait = new Promise(done => { resume = done; });
  const request = new Promise(done => { started = done; });
  await page.context().route('**/' + surface[1].sha256 + '.bin', async route => {
    count++;
    started();
    await wait;
    return route.abort();
  });
  try {
    await page.goto(url);
    await page.getByRole('heading', {name: '从哪里出发？'}).waitFor();
    await Promise.race([request, page.waitForTimeout(2500)]);
    await search(page, '锻造石(4)');
    await search(page, '托莉娜剑');
    assert.equal(count, 1);
    assert.equal(await page.locator('.erm-map[data-plane]').count(), 0);
  } finally {
    resume();
  }
  await page.getByText(/底图未能载入/).waitFor();
  assert.match(await byAction(page, 'item').innerText(), /托莉娜剑/);
  await page.context().unroute('**/' + surface[1].sha256 + '.bin');
  const surfaceButton = page.locator('#layers [data-id="M00"]');
  if (await surfaceButton.isVisible()) await surfaceButton.click();
  else await page.locator('#layerSelect').selectOption('M00');
  await page.locator('.erm-map[data-plane="M00"]').waitFor();
  assert.match(await byAction(page, 'item').innerText(), /托莉娜剑/);
  report.cases.push('search-before-map', 'map-only-retry');
  await page.close();
}

async function interruption(url) {
  const page = await open({width: 820, height: 1180});
  await page.goto(url);
  await page.locator('.erm-map[data-plane="M00"]').waitFor();
  const {createHash} = await import('node:crypto');
  const shard = createHash('sha256').update(routeKey).digest('hex').slice(0, 2);
  const bucket = manifest.resources['routes/' + shard];
  const row = JSON.parse(readFileSync(join(pack, 'objects', bucket.sha256 + '.bin')))[routeKey];
  const suffix = row.pack.sha256 + '.bin';
  let blocked = false;
  await page.context().route('**/' + suffix, route => {
    blocked = true;
    return route.abort();
  }, {times: 1});
  await search(page, '托莉娜剑');
  await byAction(page, 'item').click();
  await byAction(page, 'retry').waitFor();
  assert(blocked);
  const count = calls.length;
  await byAction(page, 'retry').click();
  await byAction(page, 'claim').waitFor();
  // Framing a recovered route may start its first terrain requests in parallel.
  // 路线恢复后地图会对准当前步骤，此时可能同时开始加载周围地形。
  const terrain = new Map(Object.entries(manifest.resources).filter(([key]) => key.startsWith('terrain/'))
    .map(([, file]) => ['objects/' + file.sha256 + '.bin', file.size]));
  if (manifest.resources['terrain/index']) {
    const worker = 'player/map/etching.js';
    terrain.set(worker, readFileSync(join(web, worker)).length);
  }
  const recovered = calls.slice(count);
  assert.equal(new Set(recovered.map(o => o.key)).size, recovered.length);
  const retries = recovered.filter(({key, bytes}) => !terrain.has(key) || bytes !== terrain.get(key));
  assert.deepEqual(retries.map(o => o.key), ['objects/' + suffix]);
  await capture(page, 'tablet');
  await page.locator('[data-action="collapse"]').click();
  await page.locator('#resume').waitFor();
  await capture(page, 'collapsed');
  await page.locator('#resume').click();
  await page.locator('nav [data-action="cycle"]').click();
  await page.locator('#page summary').filter({hasText: '遇到问题？'}).click();
  const pending = page.waitForEvent('download');
  await byAction(page, 'diagnostics').click();
  const raw = readFileSync(await (await pending).path(), 'utf8');
  assert.doesNotMatch(raw, /托莉娜剑|characterId|cycleId|siteId|weapon_|grace_|https?:|revision|[\/]objects[\/]/);
  const {version, requests} = JSON.parse(raw);
  assert.equal(version.manifest, site.configuration.pin.manifest.sha256);
  assert(requests.some(row => row.action === 'search' && row.candidates > 0));
  const failure = requests.find(row => row.action === 'plan' && row.outcome === 'failed');
  assert(failure);
  assert(requests.some(row => row.action === 'plan' && row.nextSuccessAfter === failure.id &&
    row.outcome === 'ok' && row.bytes === retries[0].bytes && row.elapsedMs >= 0 && row.readMs >= 0));
  report.cases.push('interrupted-pack', 'diagnostic-export');
  await page.close();
}

async function candidates(url) {
  const page = await open({width: 1180, height: 820});
  await page.goto(url);
  await page.locator('.erm-map[data-plane="M00"]').waitFor();
  await search(page, '熏火教堂');
  await page.locator('#page .row').filter({hasText: '仅供登记'}).waitFor();
  const other = page.locator('#page .row').filter({hasText: '仅供登记'});
  assert.match(await other.innerText(), /地表.*旧目录.*「腐败旁露台」西北侧.*仅供登记/u);
  await capture(page, 'smoldering-church');
  assert.match(await page.locator('#page').innerText(), /地表.*「.+」.*侧.*18 组来源/u);
  assert.equal(await page.locator('#page .row').count(), 2);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'item');
  await search(page, '黄金树立誓');
  assert.equal(new Set(await page.locator('#page .line i').allTextContents()).size, 3);
  await search(page, '细小兽骨');
  await byAction(page, 'item').click();
  await byAction(page, 'preview').waitFor();
  const bones = groupsScenes(manifest.programVersion) ? 5164 : 5870;
  await page.getByRole('heading', {name: '选择领取地点 · ' + bones, exact: true}).waitFor();
  assert.equal(await page.locator('[data-action="preview"]').count(), 30);
  await byAction(page, 'sites').click();
  await page.getByText(/本页第 31 至 60 处/).waitFor();
  const selected = await byAction(page, 'preview').getAttribute('data-id');
  await byAction(page, 'preview').click();
  await byAction(page, 'choose').waitFor();
  await capture(page, 'preview');
  await byAction(page, 'choose').click();
  await byAction(page, 'claim').waitFor();
  await page.goBack();
  await byAction(page, 'choose').waitFor();
  assert.equal(await byAction(page, 'choose').getAttribute('data-id'), selected);
  await page.reload();
  await byAction(page, 'choose').waitFor();
  assert.equal(await byAction(page, 'choose').getAttribute('data-id'), selected);
  report.cases.push('disambiguation', 'paged-restore');
  await page.close();
}

async function graces(url) {
  const page = await open({width: 1440, height: 960});
  await page.goto(url);
  await byAction(page, 'graces').click();
  await page.getByText(/共 610 处，已点亮 0 处/).waitFor();
  const filter = page.getByRole('searchbox', {name: /^(按名称查找赐福|搜索物品或赐福)$/u});
  const status = page.locator('#page [role="status"]');
  const area = page.getByRole('combobox', {name: '赐福地区'});
  const expectMarks = async (total, lit) =>
    status.filter({hasText: '共 ' + total + ' 处，已点亮 ' + lit + ' 处'}).waitFor();
  if (graceSchema(manifest.programVersion) === 'grace-notes@2') {
    await filter.fill('大回廊');
    await page.locator('.grace-row').filter({hasText: '可定位的同名赐福在腐败湖（通往艾丝缇'}).waitFor();
    await expectMarks(2, 0);
    await capture(page, 'grand-cloister');
  }
  await filter.fill('熏火教堂');
  await expectMarks(2, 0);
  const church = page.locator('[data-action="lit"][data-id="grace_smoldering_church"]');
  await church.click();
  await expectMarks(2, 1);
  await byAction(page, 'undo-graces').click();
  await expectMarks(2, 0);
  assert.equal(await page.locator('#page [aria-checked="mixed"]').count(), 2);
  await church.click();
  await expectMarks(2, 1);
  await byAction(page, 'invert').click();
  await expectMarks(2, 1);
  const active = page.locator('#page [aria-checked="true"]');
  await active.and(page.locator('[data-id="grace_caelid_main_smoldering_church"]')).waitFor();
  await area.selectOption('宁姆格福');
  await expectMarks(0, 0);
  await byAction(page, 'undo-graces').click();
  await page.locator('#page [data-action="undo-graces"]:disabled').waitFor();
  await area.selectOption('');
  await expectMarks(2, 1);
  assert.equal(await active.getAttribute('data-id'), 'grace_smoldering_church');
  assert.equal(await page.locator('#page [aria-checked="mixed"]').count(), 1);
  await filter.fill('');
  await expectMarks(610, 1);
  await byAction(page, 'select').click();
  await expectMarks(610, 610);
  await page.reload();
  await expectMarks(610, 610);
  await byAction(page, 'clear').click();
  await expectMarks(610, 0);
  await byAction(page, 'undo-graces').click();
  await expectMarks(610, 610);
  await capture(page, 'grace-batch');
  report.cases.push('grace-scope', 'grace-invert-undo');
  await filter.fill('关卡前方');
  await page.locator('[data-action="depart"][data-id="grace_gatefront"]').click();
  await page.locator('[data-action="destination"][data-id="grace_caelem_ruins"]').click();
  await page.getByRole('heading', {name: '奇列姆废墟', exact: true}).waitFor();
  await byAction(page, 'step').waitFor();
  assert.match(await page.locator('#page').innerText(), /2287 米/);
  await byAction(page, 'step').click();
  await byAction(page, 'all').waitFor();
  await capture(page, 'march');
  await page.goto(url + '?walk=grace-0021d0e56940eb');
  await page.getByRole('button', {name: /陨石坑已出现/}).click();
  const edition = await openEdition(key => readFileSync(join(pack, key)), site.configuration.pin);
  const book = await edition.registry('grace-walks');
  if (book.restrictions) {
    const [variant] = book.crater['grace-0021d0e56940eb'];
    assert.deepEqual(book.restrictions.gates[variant], ['flag:1050390201']);
    const confirm = byAction(page, 'seal');
    await confirm.waitFor();
    assert.equal(await byAction(page, 'step').count(), 0);
    await confirm.click();
    report.cases.push('sellia-seal');
  }
  await byAction(page, 'step').waitFor();
  assert.match(await page.locator('#page').innerText(), /3654 米/);
  await capture(page, 'crater');
  report.cases.push('directed-walk', 'crater-bookmark');
  await page.close();
}

async function resumeFile(url) {
  const a = await open({width: 1440, height: 950});
  const b = await open({width: 820, height: 1180});
  const sword = url + '?page=guide&item=weapon_sword_of_st_trina';
  async function cycle(page) {
    await page.locator('nav [data-action="cycle"]').click();
    await byAction(page, 'switch').waitFor();
  }
  const upload = (page, buffer) => page.locator('#cycle-file').setInputFiles({
    name: '周目.json', mimeType: 'application/json', buffer,
  });
  const gate = (page, text) => page.locator('[data-action="gate"][data-id="flag:1047400570"]').filter({hasText: text});
  await a.goto(sword);
  await gate(a, '本周目已打开').click();
  await gate(a, '撤销开门记录').waitFor();
  await byAction(a, 'claim').click();
  await a.getByRole('button', {name: '撤销领取'}).waitFor();
  await cycle(a);
  const original = await downloadProgress(a);
  await b.goto(url + '?page=cycle');
  await upload(b, original);
  await b.getByText(/已单独保存为/).waitFor();
  await b.locator('[data-action="switch"]:enabled').click();
  await b.locator('#page').getByText('已领取 1 组奖励').waitFor();
  await b.goto(sword);
  await gate(b, '撤销开门记录').click();
  await gate(b, '本周目已打开').click();
  await gate(b, '撤销开门记录').waitFor();
  await b.goto(url + '?page=graces');
  await b.locator('[data-action="lit"][data-id="grace_gatefront"]').click();
  await b.getByText(/已点亮 1 处/).waitFor();
  await cycle(b);
  const incoming = await downloadProgress(b);
  await a.goto(sword);
  await gate(a, '撤销开门记录').click();
  await gate(a, '本周目已打开').waitFor();
  await cycle(a);
  await upload(a, incoming);
  await byAction(a, 'merge').waitFor();
  assert.equal(await a.locator('[data-action="merge"]').count(), 2);
  await capture(a, 'merge');
  await a.getByRole('button', {name: '采用导入文件'}).click();
  await a.getByText('已合并到当前周目').waitFor();
  const merged = await downloadProgress(a);
  await upload(a, incoming);
  await a.getByText('没有新记录').waitFor();
  assert.deepEqual(await downloadProgress(a), merged);
  await upload(a, Buffer.from('{'));
  await a.getByText(/无法读取这份记录/).waitFor();
  assert.deepEqual(await downloadProgress(a), merged);
  await a.goto(sword);
  await gate(a, '撤销开门记录').click();
  await gate(a, '本周目已打开').waitFor();
  await cycle(a);
  await a.getByText(/撤销时会保留之后又改过的 1 项/).waitFor();
  await byAction(a, 'undo-import').click();
  await byAction(a, 'undo-import').waitFor({state: 'detached'});
  const after = JSON.parse((await downloadProgress(a)).toString());
  const latest = kind => after.records.filter(r => r.kind === kind).map(r => r.history.at(-1).value);
  assert.deepEqual(latest('mechanism'), [false]);
  assert.deepEqual(latest('grace'), [null]);
  assert.deepEqual(latest('claim'), [true]);
  await a.locator('#cycle-label').fill('二周目');
  await byAction(a, 'new-cycle').click();
  await a.locator('#page').getByText('已领取 0 组奖励').waitFor();
  const next = JSON.parse((await downloadProgress(a)).toString());
  assert.equal(next.characterId, after.characterId);
  assert.notEqual(next.cycleId, after.cycleId);
  await a.reload();
  await a.locator('[data-action="switch"]:enabled').first().click();
  await a.locator('#page').getByText('已领取 1 组奖励').waitFor();
  report.cases.push('separate-cycle', 'same-character-conflict', 'invalid-and-duplicate-import', 'protected-undo');
  await a.close();
  await b.close();
}

async function shortcuts(url) {
  const page = await open({width: 1180, height: 820});
  await page.goto(url);
  await page.locator('#page summary').filter({hasText: '精选路线'}).click();
  const choices = page.locator('#page [data-action="featured"]');
  assert.equal(await choices.count(), 4);
  await choices.first().click();
  await byAction(page, 'claim').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('site'), 'site-73bea1e4cbc2edc25ff5');
  assert.match(await page.locator('#page').innerText(), /傍海古遗迹/);
  await page.goto(url + '?guide=exile');
  await byAction(page, 'member').waitFor();
  const members = page.locator('#page [data-action="member"]');
  assert.equal(await members.count(), 4);
  assert.match(await page.locator('#page').innerText(), /回程分 3 段/);
  await members.last().click();
  await members.last().and(page.locator('[aria-pressed="true"]')).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('site'), 'site-31c0f5fff7abe4ec2208');
  await capture(page, 'exile');
  const hood = members.filter({hasText: '风帽'});
  await hood.click();
  await hood.and(page.locator('[aria-pressed="true"]')).waitFor();
  await byAction(page, 'claim').click();
  await page.getByRole('heading', {name: /流刑士兵套装 · 1 \/ 4/}).waitFor();
  assert.equal(await members.filter({hasText: '✓'}).count(), 1);
  const other = members.last();
  await other.click();
  const markOwned = byAction(page, 'claim').filter({hasText: '已拿到物品'});
  await markOwned.click();
  await page.getByRole('heading', {name: '流刑士兵套装 · 2 / 4'}).waitFor();
  const rest = members.filter({hasNotText: '✓'});
  assert.equal(await rest.count(), 2);
  for (const piece of [rest.first(), rest.last(), rest.first()]) {
    await piece.click();
    await piece.and(page.locator('[aria-pressed="true"]')).waitFor();
    await markOwned.waitFor();
    assert.equal(await page.getByText('本轮没掉').count(), 0);
    assert.equal(await rest.count(), 2);
  }
  await capture(page, 'exile-two');
  await other.click();
  await byAction(page, 'claim').filter({hasText: '撤销领取'}).click();
  await page.getByRole('heading', {name: '流刑士兵套装 · 1 / 4'}).waitFor();
  await hood.click();
  await byAction(page, 'claim').filter({hasText: '撤销领取'}).click();
  await page.getByRole('heading', {name: /流刑士兵套装 · 0 \/ 4/}).waitFor();
  report.cases.push('single-piece', 'two-pieces', 'repeat-farming');
  await page.goto(url + '?share=%7B%7D');
  await page.getByRole('heading', {name: '原路线暂不可用'}).waitFor();
  assert.equal(await byAction(page, 'replan').count(), 0);
  await page.goto(url + '?share=%7B%7D&item=weapon_twinblade');
  await page.getByRole('heading', {name: '从哪里出发？'}).waitFor();
  report.cases.push('internal-share-rejected');
  await page.goto(url + '?guide=gelmir&item=weapon_twinblade');
  await page.getByRole('heading', {name: '从哪里出发？'}).waitFor();
  const missing = '原地图中已移除的目标';
  await page.goto(url + '?' + new URLSearchParams({to: missing, from: 'grace_caelem_ruins'}));
  await page.getByRole('heading', {name: missing, exact: true}).waitFor();
  assert.equal(await page.locator('#search').inputValue(), missing);
  assert.equal(new URL(page.url()).searchParams.get('from'), 'grace_caelem_ruins');
  assert.equal(await byAction(page, 'claim').count(), 0);
  await page.goto(url + '?to=item_glass_shard&from=grace_caelem_ruins');
  await byAction(page, 'preview').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('from'), 'grace_caelem_ruins');
  assert.equal(new URL(page.url()).searchParams.get('site'), null);
  const first = await byAction(page, 'preview').innerText();
  assert.match(first, /[东南西北]侧/u);
  assert.match(first, /前段 \d+ 米.*当地 \d+ 米/u);
  await byAction(page, 'preview').click();
  await page.locator('#page [data-action="preview"][aria-current="true"]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('site'), null);
  await capture(page, 'historical-choices');
  await page.goto(url + '?demo=walk-038b638fa5');
  await byAction(page, 'claim').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('item'), 'item_crafting_kit');
  const previous = {
    from: 'grace_church_elleh', entity: 'item_crafting_kit', relation: 'src-9b5ff63efb493b7d6e9b',
    endpoint: 'site-85d3eaf8a983fd71dc9f', v: manifest.snapshotId, seq: '7', rules: manifest.rulesVersion,
  };
  const guide = [previous.relation, previous.endpoint, previous.entity].join('~');
  const query = new URLSearchParams({guide, ...previous});
  await page.goto(url + '?' + query);
  await byAction(page, 'claim').waitFor();
  const restored = new URL(page.url()).searchParams;
  assert.equal(restored.get('site'), previous.endpoint);
  assert.equal(restored.get('source'), previous.relation);
  assert.equal(restored.get('item'), previous.entity);
  assert.equal(restored.get('from'), previous.from);
  query.set('endpoint', 'site-replaced');
  await page.goto(url + '?' + query);
  await page.getByRole('heading', {name: '从哪里出发？'}).waitFor();
  assert.equal(await byAction(page, 'claim').count(), 0);
  report.cases.push('historical-pickup', 'separate-return', 'ambiguous-link');
  await page.close();
}

async function methods(url) {
  const page = await open({width: 820, height: 1180});
  const go = (item, site) => page.goto(url + '?page=guide&item=' + item + '&site=' + site);
  await page.goto(url + '?page=classes');
  const kit = page.locator('.equipment');
  await kit.waitFor();
  assert.deepEqual(await kit.locator('select').evaluateAll(rows => rows.map(el => el.value)), ['流浪骑士', '武士']);
  for (const label of ['箭矢 × 20', '火箭 × 10', '长弓', '打刀']) assert((await kit.innerText()).includes(label), label);
  await capture(page, 'kit');
  await checkLoadout(page, url, capture, groupsScenes(manifest.programVersion));
  await checkHeadband(page, url, groupsScenes(manifest.programVersion));
  await checkSharedSeal(page, url, capture, manifest.toolVersion);
  await page.goto(url + '?page=guide&item=item_poison_grease');
  const count = page.getByLabel('想制作的数量');
  await count.fill('3');
  await page.getByLabel('已有根脂').fill('1');
  const summary = page.locator('.recipe summary', {hasText: '还缺根脂 2 份'});
  await summary.click();
  await byAction(page, 'ingredient').waitFor();
  await capture(page, 'recipe');
  await byAction(page, 'ingredient').click();
  await page.getByRole('heading', {name: '根脂', exact: true}).waitFor();
  await page.goBack();
  await summary.waitFor();
  assert.equal(await count.inputValue(), '3');
  assert.equal(await page.getByLabel('已有根脂').inputValue(), '1');
  await go('item_jol_n_and_anna', 'site-97a91e4b4b5fb3138487');
  const warning = page.locator('.consequence.warn');
  await warning.waitFor();
  assert.match(await warning.innerText(), /转换会消耗这份骨灰/);
  assert(await warning.evaluate(el => !!(el.compareDocumentPosition(document.querySelector('.start-guide')) &
    Node.DOCUMENT_POSITION_FOLLOWING)));
  await warning.scrollIntoViewIfNeeded();
  await capture(page, 'jolan');
  await page.getByRole('button', {name: '查看最后一步'}).click();
  await page.getByRole('heading', {name: '领取方式'}).waitFor();
  assert.match(await page.locator('#page .warn').last().innerText(), /转换会消耗这份骨灰/);
  for (let visit = 0; visit < 2; visit++) {
    await go('item_grave_keeper_s_brainpan', 'site-7cf52cfa860321658460');
    await page.getByRole('heading', {name: '领取方式'}).waitFor();
    assert.equal(await page.locator('#page [data-action="claim"], #page input[type="date"]').count(), 0);
    assert.doesNotMatch(await page.locator('#page').innerText(), /上次采集|采集时间/u);
  }
  await go('armor_gelmir_knight_helm', 'site-0249d004025ba588144a');
  await byAction(page, 'claim').click();
  await page.getByRole('heading', {name: /格密尔骑士套装 · 4 \/ 4/}).waitFor();
  await byAction(page, 'member').click();
  await byAction(page, 'claim').filter({hasText: '撤销领取'}).click();
  await page.getByRole('heading', {name: /格密尔骑士套装 · 0 \/ 4/}).waitFor();
  report.cases.push('equipment', 'ingredients', 'conversion', 'renewable', 'group-receipt');
  await page.close();
}

async function mapDirectory(url) {
  const page = await open({width: 1440, height: 960});
  const grace = 'grace_altus_plateau_main_sage_s_cave';
  await page.goto(url + '?page=guide&item=' + grace);
  const group = page.getByRole('heading', {name: '从这里出发 · 23 组来源'});
  await group.waitFor();
  const pin = page.locator('.erm-marks [data-id="' + grace + '"]');
  assert.match(await pin.getAttribute('aria-label'), /23 组来源/);
  const previous = await group.elementHandle();
  await pin.click();
  await previous.waitForElementState('hidden');
  await group.waitFor();
  const sources = page.locator('details.sources');
  assert(await sources.count() > 0);
  assert.equal(await page.locator('details.sources:not([open])').count(), 0);
  assert.equal(await sources.locator('.source').count(), 23);
  const mask = page.locator('[data-action="source"][data-item="armor_skeletal_mask"]');
  await mask.scrollIntoViewIfNeeded();
  assert.equal(await mask.getAttribute('data-id'), 'site-df94b177ad9464fd8f39');
  await capture(page, 'sources');
  await mask.click();
  const claim = byAction(page, 'claim');
  await claim.waitFor();
  const key = await claim.getAttribute('data-id');
  await page.goBack();
  await mask.waitFor();
  assert(await mask.evaluate(el => el.closest('details').open));
  await mask.click();
  await claim.click();
  await claim.filter({hasText: '撤销领取'}).waitFor();
  await search(page, '亡骨面具');
  await byAction(page, 'item').click();
  await claim.filter({hasText: '撤销领取'}).waitFor();
  assert.equal(await claim.getAttribute('data-id'), key);
  await page.locator('nav [data-action="cycle"]').click();
  await page.locator('summary').filter({hasText: '领取记录'}).click();
  await page.locator('[data-action="source"][data-id="site-df94b177ad9464fd8f39"]').click();
  await claim.filter({hasText: '撤销领取'}).waitFor();
  assert.equal(await claim.getAttribute('data-id'), key);
  report.cases.push('grace-sources', 'map-search-receipt');
  await page.close();
}

async function continuation(url) {
  const page = await open({width: 1180, height: 850});
  const flame = 'spell_the_flame_of_frenzy';
  const shield = 'weapon_flame_crest_wooden_shield';
  const target = 'site-062f670605a773c622e9';
  const start = 'site-21193476b30879473988';
  const at = (item, site) => url + '?page=guide&item=' + item + '&site=' + site;
  const check = (name, text) => byAction(page, name).filter({hasText: text}).waitFor();
  await page.goto(at(flame, target));
  await byAction(page, 'todo').click();
  await check('todo', '移出待办');
  await page.goto(at(shield, start));
  await byAction(page, 'claim').click();
  await check('claim', '撤销领取');
  await byAction(page, 'nearby').click();
  const candidates = page.locator('[data-action="junction"]');
  const top = candidates.first();
  await top.waitFor();
  const first = await top.innerText();
  for (const text of ['211 米', '癫火', '待办', '64 米', '第 3 个标记', '54 米']) assert(first.includes(text), text);
  assert.match(await candidates.nth(1).innerText(), /23 米 · 蘑菇/);
  const glass = candidates.filter({hasText: '玻璃碎片'});
  const glassRows = await glass.evaluateAll(rows => rows.map(row => [
    row.dataset.id, row.querySelector('strong').innerText, row.querySelector('small').innerText.split(' · ')[0],
  ]));
  assert.deepEqual(glassRows, [
    ['site-016f89621d1d5ab6d522/item_glass_shard', '约 40 米 · 玻璃碎片', '「病村外」西南侧'],
    ['site-4420eaab6bfa016edaca/item_glass_shard', '约 40 米 · 玻璃碎片', '「病村外」南侧'],
    ['site-c29040e754178439bd54/item_glass_shard', '约 49 米 · 玻璃碎片', '「病村外」西南侧'],
  ]);
  await top.click();
  await byAction(page, 'follow').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('item'), shield);
  await capture(page, 'junction');
  const stand = id => page.locator('[data-action="standing"][data-id="' + id + '"]');
  await stand('grace').click();
  await check('junction', '173 米');
  assert.doesNotMatch(await top.innerText(), /折返|节省/);
  await stand('here').click();
  await stand('grace').click();
  await check('junction', '173 米');
  await stand('here').click();
  await check('junction', '211 米');
  await byAction(page, 'more').click();
  await page.locator('#page .secondary').filter({hasText: '已查 42 /'}).waitFor();
  await top.click();
  await byAction(page, 'follow').click();
  await page.getByRole('heading', {name: '在岔口接上金色线'}).waitFor();
  const address = new URL(page.url()).searchParams;
  assert.equal(address.get('via'), start);
  assert.equal(address.get('site'), target);
  assert.equal(address.get('item'), flame);
  await capture(page, 'continuation');
  await byAction(page, 'claim').click();
  await check('claim', '撤销领取');
  await page.reload();
  await check('claim', '撤销领取');
  await page.goto(at(shield, start));
  await byAction(page, 'nearby').click();
  await top.waitFor();
  assert.equal(await candidates.filter({hasText: '癫火'}).count(), 0);
  await page.locator('nav [data-action="cycle"]').click();
  await page.locator('.todo [data-action="item"]').filter({hasText: '癫火'}).click();
  await check('todo', '移出待办');
  report.cases.push('todo-before-nearest', 'grace-recalculation', 'junction-preview', 'verified-turn', 'claim-exclusion');
  await page.close();
}

async function opportunities(url) {
  const context = await browser.newContext({viewport: {width: 1180, height: 820}});
  const a = await open(null, context);
  const b = await open(null, context);
  const openSite = (page, item, site) => page.goto(url + '?page=guide&item=item_remembrance_of_the_' + item + '&site=site-' + site);
  await openSite(a, 'blasphemous', '77269cb95a2e00edb28d');
  await byAction(a, 'duplicate').waitFor();
  await openSite(b, 'twin_moon_knight', 'a6dd493895aba9157e06');
  await byAction(b, 'duplicate').waitFor();
  await Promise.all([a, b].map(page => byAction(page, 'duplicate').evaluate(el => el.click())));
  const status = page => page.locator('p.warn').filter({hasText: '本周目已使用'});
  for (const page of [a, b]) await status(page).waitFor();
  assert.equal(await status(a).innerText(), await status(b).innerText());
  const loser = await byAction(a, 'correct').count() ? a : b;
  const winner = loser === a ? b : a;
  assert.equal(await byAction(winner, 'correct').count(), 0);
  await capture(loser, 'conflict');
  await byAction(loser, 'correct').click();
  await byAction(winner, 'correct').waitFor();
  await byAction(loser, 'unused').click();
  for (const page of [a, b]) await byAction(page, 'duplicate').waitFor();
  report.cases.push('mausoleum-race');
  await context.close();
}

async function filtered(url) {
  const page = await open({width: 1180, height: 820});
  await page.goto(url + '?page=guide&item=item_golden_seed&from=grace_caelem_ruins');
  await byAction(page, 'preview').waitFor();
  const filter = id => page.locator('#page [data-action="filter"][data-id="' + id + '"]');
  await filter('unclaimed').click();
  await filter('guided').click();
  await filter('origins').click();
  const recover = page.getByRole('button', {name: /取消“仅从此处出发”可找回/});
  const [, count] = /可找回 (\d+) 处/u.exec(await recover.innerText());
  await recover.click();
  await page.getByRole('heading', {name: '选择领取地点 · ' + count, exact: true}).waitFor();
  await byAction(page, 'preview').waitFor();
  for (const key of ['unclaimed', 'guided']) assert.equal(await filter(key).getAttribute('aria-pressed'), 'true');
  const rows = await page.locator('#page [data-action="preview"] .line i').allTextContents();
  const distances = rows.map(s => Number.parseInt(s, 10));
  assert(distances.length > 1 && distances.every(Number.isFinite));
  assert.deepEqual(distances, distances.toSorted((a, b) => a - b));
  await capture(page, 'filters');
  report.cases.push('filter-recovery', 'distance-from-origin');
  await page.close();
}

async function track(url) {
  const page = await open({width: 820, height: 1180});
  await page.goto(url + '?page=guide&item=weapon_sword_of_st_trina');
  const overview = page.locator('.landmarks');
  await overview.waitFor();
  const listed = [];
  for (const child of await overview.locator(':scope > [data-action="step"]').all()) {
    const id = Number(await child.getAttribute('data-id'));
    const segment = child.locator('xpath=following-sibling::*[1][self::details]');
    if (await segment.count()) {
      await segment.locator('summary').click();
      const rows = segment.locator('[data-action="step"]');
      await rows.last().waitFor();
      listed.push(...await rows.evaluateAll(nodes => nodes.map(node => Number(node.dataset.id))));
      assert.equal(listed.at(-1), id);
      await segment.locator('summary').click();
    } else listed.push(id);
  }
  assert.deepEqual(listed, Array.from({length: 15}, (_, i) => i));
  assert.match(await overview.innerText(), /宝箱/u);
  report.cases.push('landmark-steps');
  await page.getByText('开始引导', {exact: true}).click();
  await page.getByRole('button', {name: '按关键地标'}).click();
  const body = page.locator('#page');
  await byAction(page, 'arrive').waitFor();
  assert.match(await body.innerText(), /第 8 \/ 15 步/);
  await capture(page, 'landmark');
  await page.getByRole('button', {name: '下一步'}).click();
  await page.getByRole('button', {name: '返回当前步'}).click();
  await byAction(page, 'arrive').click();
  await page.getByText(/第 10 \/ 15 步/).waitFor();
  await page.reload();
  await page.getByRole('button', {name: /上次确认.*雕像/}).waitFor();
  await page.locator('nav [data-action="home"]').click();
  await byAction(page, 'resume-trip').click();
  await page.getByText(/第 8 \/ 15 步/).waitFor();
  await page.getByRole('button', {name: '更改出发赐福'}).waitFor();
  await page.getByRole('button', {name: '返回当前步'}).click();
  await page.getByText(/第 10 \/ 15 步/).waitFor();
  report.cases.push('home-resume');
  await page.locator('[data-tool="minus"]').click();
  // Repainting reuses focused buttons, so compare pins by identity and check the selected step separately.
  // 地图重绘会复用已有按钮来保留焦点。逐个核对标记位置，并单独检查当前步骤能否点到。
  const screen = async () => {
    await page.locator('.erm-pin[data-id="step:9"]').waitFor();
    const markers = await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [...document.querySelectorAll('.erm-pin')].map(pin => {
        const box = pin.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return {
          id: pin.dataset.id, kind: pin.dataset.kind, position: pin.style.transform,
          pressed: pin.getAttribute('aria-pressed') === 'true',
          visible: pin.classList.contains('erm-named') || pin.dataset.step === '10',
          front: pin.contains(hit),
        };
      });
    });
    const active = markers.filter(pin => pin.pressed);
    assert.deepEqual(active.map(pin => pin.id), ['step:9']);
    assert(active[0].visible && active[0].front, 'The current step must stay readable and clickable');
    assert.equal(new Set(markers.map(pin => pin.id)).size, markers.length);
    return markers.map(({id, kind, position}) => [id, kind, position]).sort(([a], [b]) => a.localeCompare(b));
  };
  const original = await screen();
  await page.getByRole('button', {name: '查看石剑钥匙的取法'}).click();
  await byAction(page, 'preview').waitFor();
  const strip = page.getByRole('button', {name: '回到托莉娜剑'});
  assert.match(await strip.innerText(), /第 10 步/);
  await capture(page, 'reading-place');
  await strip.click();
  await page.getByText(/第 10 \/ 15 步/).waitFor();
  assert.deepEqual(await screen(), original, 'The original map must return at the same scale and position');
  await byAction(page, 'all').click();
  await page.getByRole('button', {name: '查看最后一步'}).click();
  await byAction(page, 'claim').click();
  await page.getByRole('button', {name: '撤销领取'}).click();
  await page.getByRole('button', {name: '已拿到物品'}).waitFor();
  await page.getByRole('button', {name: '返回当前步'}).click();
  await page.getByText(/第 10 \/ 15 步/).waitFor();
  await capture(page, 'resume');
  report.cases.push('landmark-progress', 'preview-without-arrival');
  await page.close();
}

async function compare(url) {
  const page = await open({width: 1440, height: 960});
  const key = '?page=guide&item=weapon_sword_of_st_trina&from=grace_first_step';
  const choice = mode => page.locator('#page [data-action="mode"][data-id="' + mode + '"]');
  const text = value => page.locator('#page').getByText(value, {exact: true}).first();
  const gate = page.locator('[data-action="gate"][data-id="flag:1047400570"]');
  await page.goto(url + key.split('&from=')[0]);
  await page.getByText(/272 米.*15 步/).waitFor();
  await page.getByRole('button', {name: '先去这个赐福'}).click();
  const approach = hasPassages(manifest.programVersion)
    ? '从「奇列姆废墟」再走 272 米到领取点。勾选已点亮的赐福可查传送。'
    : '先走到「奇列姆废墟」，再走 272 米到领取点。';
  await page.locator('#page .subtitle').filter({hasText: approach}).waitFor();
  await page.locator('[data-action="origin"][data-id="grace_first_step"]').click();
  await page.getByText(/3026 米.*101 步/).waitFor();
  await byAction(page, 'claim').waitFor();
  assert(await choice('travel').isDisabled());
  assert.match(await choice('travel').innerText(), /点亮/);
  await text('准备 1 把石剑钥匙').waitFor();
  await gate.click();
  await text('撤销开门记录').waitFor();
  assert.equal(await text('准备 1 把石剑钥匙').count(), 0);
  await page.reload();
  await text('撤销开门记录').waitFor();
  await gate.click();
  await text('准备 1 把石剑钥匙').waitFor();
  await byAction(page, 'graces').click();
  for (const id of ['grace_first_step', 'grace_caelem_ruins']) {
    const toggle = page.locator('[data-action="lit"][data-id="' + id + '"]');
    await toggle.click();
    await toggle.and(page.locator('[aria-checked="true"]')).waitFor();
  }
  await page.locator('[data-action="origin"][data-id="grace_first_step"]').click();
  await byAction(page, 'claim').waitFor();
  assert.match(await choice('travel').innerText(), /游戏当前允许/);
  await byAction(page, 'availability').click();
  await choice('travel').filter({hasText: '传送 1 次'}).waitFor();
  assert.match(await choice('travel').innerText(), /272 米/);
  assert.match(await choice('walk').innerText(), /3026 米/);
  await choice('walk').click();
  await page.getByText(/3026 米.*101 步/).waitFor();
  const walk = new URL(page.url()).searchParams;
  assert.equal(walk.get('site'), 'site-24b1ad210cc0d6442499');
  await capture(page, 'walk');
  await choice('travel').click();
  await page.getByText(/272 米.*16 步/).waitFor();
  const travel = new URL(page.url()).searchParams;
  for (const id of ['item', 'source', 'site', 'claim']) assert.equal(travel.get(id), walk.get(id));
  await capture(page, 'transfer');
  await verifyComparison(page, capture);
  await byAction(page, 'availability').click();
  await page.getByText(/272 米.*15 步/).waitFor();
  assert(await choice('travel').isDisabled());
  assert.equal(await page.getByText('撤销领取').count(), 0);
  report.cases.push('unlock-restore-undo', 'same-site', 'travel-conditions');
  await page.close();
}

async function warning(url) {
  const page = await open({width: 320, height: 568});
  await page.goto(url);
  await page.locator('.erm-map[data-plane="M00"]').waitFor();
  // Read the withdrawn instruction outside the web server. Only the selected step reaches the view.
  // 从试装站点以外的核查包读取已撤回的提示，只把这一处步骤传给页面。
  const root = projected ? realpathSync(evidence) : pack;
  const pin = site.configuration.pin;
  const edition = await openEdition(key => readFileSync(join(root, key)), projected ? {...pin, audience: 'internal',
    programVersion: JSON.parse(readFileSync(join(root, 'manifest.json'))).programVersion,
    manifest: {sha256: evidenceHash, size: readFileSync(join(root, 'manifest.json')).length}} : pin);
  assert.equal(edition.version.snapshotId, manifest.snapshotId);
  assert.equal(edition.version.rulesVersion, manifest.rulesVersion);
  const id = 'walk-3c427d89892dce', origin = 'grace_scadu_altus_abyssal_woods_abyssal_woods';
  const route = await edition.route(id, origin);
  if (projected) {
    const player = await openEdition(key => readFileSync(join(pack, key)), pin);
    await assert.rejects(player.route(id, origin), {code: 'missing'});
  }
  await page.evaluate(async ([title, hint, next, lost]) => {
    const ui = await import('./player/views/panel.js');
    const panel = document.querySelector('#panel');
    panel.dataset.state = 'reading';
    document.querySelector('#page').replaceChildren(ui.instruction({title, hint, next, lost, crossing: true}),
      ui.actions(ui.button('退回上个标记', 'test')));
  }, route.guide.steps[2].slice(3, 7));
  const body = page.locator('#page');
  assert.match(await body.innerText(), /高约 5.8 米/);
  for (const [width, height] of [[320, 568], [568, 320], [390, 844], [844, 390]]) {
    await page.setViewportSize({width, height});
    for (const scale of [1, 2]) {
      await page.evaluate(size => { document.documentElement.style.fontSize = size * 100 + '%'; }, scale);
      const warning = page.locator('#page .warn');
      await warning.scrollIntoViewIfNeeded();
      assert(await page.locator('#layerSelect').isVisible());
      const inset = await page.locator('#layerSelect').boundingBox();
      const sheet = await page.locator('#panel').boundingBox();
      assert(inset.y + inset.height <= sheet.y || inset.x >= sheet.x + sheet.width);
      assert(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await page.getByRole('button', {name: '退回上个标记'}).click();
      await capture(page, 'gap-' + width + '-' + scale);
    }
  }
  report.cases.push('height-gap');
  await page.close();
}

try {
  report.webDigest = await webDigest(web);
  site = await stageSite(web, pack, mode, calls);
  browser = await launch();
  const {url, configuration} = site;
  for (const check of [collect, slowMap, continuation, mapDirectory, methods, opportunities, interruption, warning, candidates, graces, compare, track, shortcuts, filtered, resumeFile]) await check(url);
  if (hasMixedRoutes(manifest.programVersion, 74)) await checkCrater(url);
  if (manifest.resources['terrain/index']) await verifyRelief(open, url, report, capture, hasMixedRoutes(manifest.programVersion, 74));
  if (hasMixedRoutes(manifest.programVersion, 56)) await verifyPickupDeparture(open, url, report, capture, hasMixedRoutes(manifest.programVersion, 57), manifest.programVersion);
  await verifyItinerary(open, url, report, capture);
  if (hasMixedRoutes(manifest.programVersion, 62)) await verifyEntrance(open, url, report, manifest.programVersion);
  if (hasMixedRoutes(manifest.programVersion, 63)) await verifyDescent(open, url, report);
  if (hasMixedRoutes(manifest.programVersion, 61)) await verifyAcademy(open, url, report);
  if (hasMixedRoutes(manifest.programVersion, 59)) {
    await verifyDoor(open, url, report, capture);
    await verifyCastle(open, url, report, capture);
  }
  await verifyLayout(open, url, report, capture, hasMixedRoutes(manifest.programVersion, 58));
  report.parity = await recordParity({url, open, pin: configuration.pin, snapshotId: manifest.snapshotId, webDigest: report.webDigest});
  assert.equal(await webDigest(web), report.webDigest, 'Web files changed during the trial');
  assert.deepEqual(report.failures, []);
} catch (error) {
  report.failures.push(error.message.slice(0, 500));
  for (const [i, page] of pages.entries()) if (!page.isClosed()) await capture(page, 'failure-' + i);
  throw error;
} finally {
  report.bytes = calls.reduce((sum, c) => sum + c.bytes, 0);
  report.browser = browser?.version();
  writeFileSync(resolve(out, 'results.json'), JSON.stringify(report, null, 2));
  await browser?.close();
  stop(site?.player, site?.resources);
  console.log(report);
}
