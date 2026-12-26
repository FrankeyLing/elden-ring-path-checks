import assert from 'node:assert/strict';
import {mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack, out, mode, oldWeb, oldPack] = process.argv.slice(2);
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

async function download(page) {
  const file = page.waitForEvent('download');
  await action(page, 'export').click();
  return readFileSync(await (await file).path());
}

let original, current, browser;
try {
  original = await stageSite(realpathSync(oldWeb), realpathSync(oldPack), mode, []);
  current = await stageSite(realpathSync(web), realpathSync(pack), mode, []);
  browser = await launch();
  const a = await browser.newPage(), b = await browser.newPage({viewport: {width: 820, height: 1180}});
  for (const page of [a, b]) {
    page.setDefaultTimeout(16000);
    page.on('pageerror', error => errors.push(error.message));
  }
  // Export from the old player so history and undo receipts go through the real importer.
  // 先用旧版实际导出进度，再用新版核对操作历史和撤销记录。
  await change(a, original.url, helmet, rider[1], false);
  await change(a, original.url, armor, rider[0], false);
  await change(a, original.url, book, insect[1], false);
  await cycle(a);
  const buffer = await download(a);
  assert.equal(active(buffer).length, 3);
  await b.goto(current.url + '?page=cycle');
  const upload = () => b.locator('#cycle-file').setInputFiles({name: '旧周目.json', mimeType: 'application/json', buffer});
  await upload();
  await b.getByText(/已单独保存为/).waitFor();
  await b.locator('[data-action="switch"]:enabled').click();
  await b.locator('#page').getByText('已领取 1 组奖励').waitFor();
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
  assert.deepEqual(active(await download(b)).sort(), expected);
  await upload();
  await b.getByRole('heading', {name: '没有新记录', exact: true}).waitFor();
  assert.deepEqual(active(await download(b)).sort(), expected);
  assert.deepEqual(errors, []);
  writeFileSync(join(out, 'results.json'), JSON.stringify({mode, original: original.configuration.pin,
    current: current.configuration.pin, before: active(buffer), after: expected, errors}, null, 2));
} finally {
  await browser?.close();
  stop(original?.player, original?.resources);
  stop(current?.player, current?.resources);
}
