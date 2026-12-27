import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';
import {downloadProgress} from './周目文件.mjs';

const [web, pack, out, mode, oldWeb, oldPack, ...fallback] = process.argv.slice(2);
assert(oldPack && [0, 2].includes(fallback.length), 'Expected web pack out mode oldWeb oldPack [rollbackWeb rollbackPack]');
const latest = [realpathSync(web), realpathSync(pack)];
const rollback = fallback.map(path => realpathSync(path));
mkdirSync(out, {recursive: false});
const rider = ['site-0d4ddac8a2cf47fdc51d', 'site-e03ff7db1fed4a53d1f2'];
const insect = ['site-19b52c57960c18eded7f', 'site-e7985e6c1f4434808318'];
const helmet = 'armor_night_s_cavalry_helm', armor = 'armor_night_s_cavalry_armor';
const book = 'item_forager_brood_cookbook_4', flower = 'item_shadow_sunflower';
const active = file => JSON.parse(file).records.filter(r => r.kind === 'claim' && r.history.at(-1).value).map(r => r.id);
const errors = [];
const action = (page, name) => page.locator('#page [data-action="' + name + '"]').first();

async function guide(page, root, item, site, received) {
  await page.goto(root + '?page=guide&item=' + item + '&site=' + site);
  const mark = action(page, 'claim');
  await mark.waitFor();
  assert.equal(await mark.innerText(), received ? '撤销领取' : '已拿到物品', item + ':' + site);
  return mark;
}

async function change(page, root, item, site, received) {
  await (await guide(page, root, item, site, received)).click();
  await page.getByRole('button', {name: received ? '已拿到物品' : '撤销领取', exact: true}).waitFor();
}

async function cycle(page) {
  await page.locator('nav [data-action="cycle"]').click();
  await action(page, 'switch').waitFor();
}

async function importCycle(page, root, buffer) {
  await page.goto(root + '?page=cycle');
  const upload = () => page.locator('#cycle-file').setInputFiles({name: '旧周目.json', mimeType: 'application/json', buffer});
  await upload();
  await page.getByText(/已单独保存为/).waitFor();
  await page.locator('[data-action="switch"]:enabled').click();
  await page.locator('#page').getByText('已领取 1 组奖励').waitFor();
  return upload;
}

// Leda's letter has one receipt. The two walks keep different arrival markers.
// 蕾妲留下的信只领取一次。两条路线分别保留各自的到达标记。
async function letter(page, previous, site) {
  const root = site.url;
  const item = 'item_message_from_leda';
  const source = 'src-90b9e012f66b6b6811db:';
  const first = 'site-42a557c3f9b3c68fb1eb';
  const rauh = 'site-d8fe337aca81c48c5930', moorth = 'site-3ecc16f941dd46618058';

  async function places() {
    await page.goto(root + '?page=guide&item=' + item);
    const rows = page.locator('#page [data-action="preview"]');
    await rows.first().waitFor();
    return rows;
  }

  async function locations(received) {
    const rows = await places();
    const sites = await rows.evaluateAll(list => list.map(row => row.dataset.id));
    assert.equal(sites.length, 12);
    assert.equal(new Set(sites).size, 12);
    assert.equal(await rows.filter({hasText: '已领取'}).count(), received ? 12 : 0);
    const paired = rows.filter({hasText: '同一地点有 2 条走法'});
    assert.equal(await paired.count(), 2);
    for (const id of await paired.evaluateAll(list => list.map(row => row.dataset.id))) {
      await page.locator('#page [data-action="preview"][data-id="' + id + '"]').click();
      const alternate = page.getByRole('button', {name: /同一地点的另一条路线/});
      await alternate.waitFor();
      assert.equal(await alternate.count(), 1);
      assert.equal((await alternate.innerText()).includes('已领取'), received);
      sites.push(await alternate.getAttribute('data-id'));
    }
    assert.equal(new Set(sites).size, 14);
    if (received) {
      await page.screenshot({path: join(out, 'letter.png'), animations: 'disabled'});
      const alternate = page.getByRole('button', {name: /同一地点的另一条路线/});
      const id = await alternate.getAttribute('data-id');
      await alternate.click();
      await action(page, 'claim').waitFor();
      assert.equal(new URL(page.url()).searchParams.get('site'), id);
      assert.equal(await action(page, 'claim').innerText(), '撤销领取');
    }
    assert([first, rauh, moorth].every(site => sites.includes(site)));
    return sites;
  }

  async function arrive(site, step) {
    await guide(page, root, item, site, true);
    const start = page.locator('#page .start-guide summary');
    assert.equal(await start.innerText(), '开始引导');
    await start.click();
    await page.locator('.start-guide [data-action="guide"][data-id="each"]').click();
    await page.getByText(/第 1 \/ 2 步/).waitFor();
    if (step === 2) await page.getByRole('button', {name: '下一步', exact: true}).click();
    const confirm = action(page, 'arrive');
    await page.getByText('第 ' + step + ' / 2 步').waitFor();
    const anchor = await confirm.getAttribute('data-id');
    assert(anchor);
    await confirm.click();
    await page.getByRole('button', {name: /上次确认/}).waitFor();
    return anchor;
  }

  await change(page, previous, item, moorth, false);
  await guide(page, previous, item, rauh, false);
  await cycle(page);
  const old = await downloadProgress(page);
  assert.deepEqual(active(old), [source + moorth]);
  const replay = await importCycle(page, root, old);
  const sites = await locations(true);

  // Keep the browser origin fixed. The previous edition labels individual sites in the same save.
  // 回退时沿用浏览器的原地址。旧版会按各个地点显示同一周目里的领取记录。
  const visits = [];
  async function roundTrip(file, received) {
    if (!rollback.length) return;
    const current = site.configuration.pin;
    site.mount(...rollback);
    const pin = site.configuration.pin;
    assert.notEqual(pin.manifest.sha256, current.manifest.sha256);
    assert.notEqual(pin.programVersion, current.programVersion);
    const rows = await places();
    const ids = list => list.map(row => row.dataset.id);
    assert.deepEqual((await rows.evaluateAll(ids)).sort(), [...sites].sort());
    const claimed = await rows.filter({hasText: '已领取'}).evaluateAll(ids);
    assert.deepEqual(claimed, received ? [first] : []);
    await cycle(page);
    assert(file.equals(await downloadProgress(page)), 'Rollback changed the receipts or arrival markers');
    site.mount(...latest);
    assert.deepEqual(await locations(received), sites);
    await cycle(page);
    assert(file.equals(await downloadProgress(page)), 'Upgrade changed the receipts or arrival markers');
    visits.push({pin, claimed, received, bytes: file.length, sha256: createHash('sha256').update(file).digest('hex')});
  }

  await change(page, root, item, rauh, true);
  await locations(false);
  await cycle(page);
  await replay();
  await page.getByRole('heading', {name: '没有新记录', exact: true}).waitFor();
  assert.deepEqual(active(await downloadProgress(page)), []);

  await change(page, root, item, rauh, false);
  await locations(true);
  const steps = {[rauh]: await arrive(rauh, 1), [moorth]: await arrive(moorth, 2)};
  assert.notEqual(steps[rauh], steps[moorth]);
  await cycle(page);
  const collected = await downloadProgress(page);
  assert.deepEqual(active(collected), [source + first]);
  await roundTrip(collected, true);
  await change(page, root, item, moorth, true);
  await locations(false);
  await cycle(page);
  const final = await downloadProgress(page);
  assert.deepEqual(active(final), []);
  const walks = JSON.parse(final).records.filter(row => row.kind === 'journey');
  assert.deepEqual(Object.fromEntries(walks.map(row => [row.id, row.history.at(-1).value])), steps);
  await roundTrip(final, false);
  return {sites, previous: source + moorth, shared: source + first, steps, revoked: true, visits};
}

let original, current, browser;
try {
  original = await stageSite(realpathSync(oldWeb), realpathSync(oldPack), mode, []);
  current = await stageSite(...latest, mode, []);
  browser = await launch();
  const a = await browser.newPage(), b = await browser.newPage({viewport: {width: 820, height: 1180}});
  const c = await browser.newPage({viewport: {width: 1180, height: 820}});
  for (const page of [a, b, c]) {
    page.setDefaultTimeout(16000);
    page.on('pageerror', error => errors.push(error.message));
  }
  // Export from the old player so history and undo receipts go through the real importer.
  // 先用旧版实际导出进度，再用新版核对操作历史和撤销记录。
  await change(a, original.url, helmet, rider[1], false);
  await change(a, original.url, armor, rider[0], false);
  await change(a, original.url, book, insect[1], false);
  await cycle(a);
  const buffer = await downloadProgress(a);
  assert.equal(active(buffer).length, 3);
  const upload = await importCycle(b, current.url, buffer);
  await action(b, 'review-claim').waitFor();
  assert.equal(await b.locator('summary').filter({hasText: '领取记录 · 1'}).count(), 1);
  await b.screenshot({path: join(out, 'review.png'), animations: 'disabled'});
  await guide(b, current.url, flower, insect[0], false);
  await guide(b, current.url, book, insect[1], false);
  await change(b, current.url, helmet, rider[0], true);
  await guide(b, current.url, armor, rider[1], false);
  await change(b, current.url, armor, rider[1], false);
  await guide(b, current.url, helmet, rider[0], true);
  await change(b, current.url, book, insect[0], false);
  await guide(b, current.url, book, insect[1], true);
  await guide(b, current.url, flower, insect[0], false);
  await cycle(b);
  await action(b, 'review-claim').click();
  await action(b, 'review-claim').waitFor({state: 'detached'});
  await b.reload();
  await action(b, 'switch').waitFor();
  assert.equal(await b.locator('[data-action="review-claim"]').count(), 0);
  const expected = ['src-7d2b47f55a615406f0c2:' + rider[0], 'src-85a3b20bc54ff6b271c9:' + insect[0] + '/' + book];
  assert.deepEqual(active(await downloadProgress(b)).sort(), expected);
  await upload();
  await b.getByRole('heading', {name: '没有新记录', exact: true}).waitFor();
  assert.deepEqual(active(await downloadProgress(b)).sort(), expected);
  const leda = await letter(c, original.url, current);
  assert.deepEqual(errors, []);
  writeFileSync(join(out, 'results.json'), JSON.stringify({mode, original: original.configuration.pin,
    current: current.configuration.pin, before: active(buffer), after: expected, leda, errors}, null, 2));
} finally {
  await browser?.close();
  stop(original?.player, original?.resources);
  stop(current?.player, current?.resources);
}
