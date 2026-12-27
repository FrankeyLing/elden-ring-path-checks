import assert from 'node:assert/strict';
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {failNextProgressWrite, launch, stageSite, stop} from './本机服务.mjs';
import {downloadProgress} from './周目文件.mjs';

const [web, pack, out, mode] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode));
mkdirSync(out);
const statue = 'flag:1047400570';
const door = 'flag:1047408540';
const gate = (page, id, opened) => page.locator('#page [data-action="gate"][data-id="' + id + '"]')
  .filter({hasText: opened ? '撤销开门记录' : '本周目已打开'});
const claim = page => page.locator('#page [data-action="claim"]');
const retry = '#pending [data-action="retry-save"]';

async function toggle(page, id, opened) {
  await gate(page, id, !opened).click();
  await gate(page, id, opened).waitFor();
}

async function readBack(page) {
  await page.reload();
  await page.locator('#page [data-action="switch"]').first().waitFor();
  return JSON.parse(await downloadProgress(page));
}

function marks(file, award) {
  const value = (kind, id) => file.records.find(row => row.kind === kind && row.id === id)?.history.at(-1).value;
  return {statue: value('mechanism', statue), door: value('mechanism', door), claim: value('claim', award)};
}

async function exercise(browser, url, choice) {
  const context = await browser.newContext({viewport: {width: 1180, height: 820}, reducedMotion: 'reduce'});
  context.setDefaultTimeout(15000);
  const errors = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  try {
    const a = await context.newPage(), b = await context.newPage();
    const guide = url + '?page=guide&item=weapon_sword_of_st_trina';
    await a.goto(guide);
    await gate(a, statue, false).waitFor();
    await b.goto(guide);
    await gate(b, statue, false).waitFor();

    // Fail both writes so the claim and the statue remain a single pending branch.
    // 两次写入都失败，领取和雕像就会一起留在甲页的待保存记录里。
    await failNextProgressWrite(a);
    await toggle(a, statue, true);
    await a.locator(retry).waitFor();
    const award = await claim(a).getAttribute('data-id');
    assert(award);
    await failNextProgressWrite(a);
    await claim(a).click();
    await claim(a).filter({hasText: '取消本次领取'}).waitFor();

    if (choice !== 'auto') {
      await toggle(b, statue, true);
      await toggle(b, statue, false);
    }
    await toggle(b, door, true);
    await b.goto(url + '?page=cycle');
    const before = await readBack(b);
    assert.deepEqual(marks(before, award), {statue: choice === 'auto' ? undefined : false, door: true, claim: undefined});
    await a.locator(retry).click();
    if (choice !== 'auto') {
      const modal = a.locator('dialog[open]');
      const buttons = modal.locator('[data-action="merge-pending"]');
      await buttons.first().waitFor();
      assert.equal(await buttons.count(), 2);
      if (choice === 'local') await a.screenshot({path: join(out, 'conflict.png')});
      await modal.locator('[data-action="cancel-pending"]').click();
      await modal.waitFor({state: 'hidden'});
      assert.deepEqual(await readBack(b), before);
      await claim(a).filter({hasText: '取消本次领取'}).waitFor();
      await gate(a, statue, true).waitFor();
      await a.locator(retry).click();
      await buttons.and(a.locator('[data-id="' + choice + '"]')).click();
      await modal.waitFor({state: 'hidden'});
    }
    await a.locator('#pending').waitFor({state: 'hidden'});
    const opened = choice !== 'local';
    await a.reload();
    await gate(a, statue, opened).waitFor();
    await gate(a, door, true).waitFor();
    await claim(a).filter({hasText: '撤销领取'}).waitFor();

    const result = marks(await readBack(b), award);
    assert.deepEqual(result, {statue: opened, door: true, claim: true});
    assert.deepEqual(errors, []);
    return {choice, ...result};
  } finally {
    await context.close();
  }
}

const browser = await launch();
let site;
try {
  site = await stageSite(realpathSync(web), realpathSync(pack), mode);
  const results = [];
  for (const choice of ['auto', 'local', 'incoming']) results.push(await exercise(browser, site.url, choice));
  const report = {mode, pin: site.configuration.pin, browser: browser.version(), results};
  writeFileSync(join(out, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(mode, results);
} finally {
  stop(site?.player, site?.resources);
  await browser.close();
}
