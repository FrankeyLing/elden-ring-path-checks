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

// Replaying a discarded draft must not reopen a conflict when only its history was merged.
// 只合并历史时，重新导入未被采用的暂存文件也不能再次询问。
async function historyOnly(a, b, url) {
  await a.locator('nav [data-action="cycle"]').click();
  const draft = await downloadProgress(a);
  const [pending] = JSON.parse(draft).records;
  assert.equal(pending.id, statue);
  assert.equal(pending.history.at(-1).value, true);
  await toggle(b, statue, true);
  await toggle(b, statue, false);
  await b.goto(url + '?page=cycle');
  const before = await readBack(b);
  assert.equal(before.records.length, 1);
  assert.equal(before.records[0].history.at(-1).value, false);

  await a.locator(retry).click();
  await a.locator('dialog[open] [data-action="merge-pending"][data-id="local"]').click();
  await a.locator('#pending').waitFor({state: 'hidden'});
  const saved = await readBack(b);
  assert.equal(saved.records.length, 1);
  assert.notEqual(saved.revision, before.revision);
  const [{id, history}] = saved.records;
  assert.equal(id, statue);
  assert.equal(history.at(-1).value, false);
  assert(history.some(event => event.op === pending.history.at(-1).op));

  await b.locator('#cycle-file').setInputFiles({name: '暂存.json', mimeType: 'application/json', buffer: draft});
  await b.getByText('没有新记录', {exact: true}).waitFor();
  assert.equal(await b.locator('[data-action="merge"]').count(), 0);
  assert.deepEqual(await readBack(b), saved);
  return {choice: 'local', statue: false, replay: 'unchanged'};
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

    await failNextProgressWrite(a);
    await toggle(a, statue, true);
    await a.locator(retry).waitFor();
    if (choice === 'history') {
      const result = await historyOnly(a, b, url);
      assert.deepEqual(errors, []);
      return result;
    }
    // A second failed write keeps both the claim and the statue pending.
    // 第二次写入也失败，领取和雕像就会一起留在甲页的待保存记录里。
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

    const after = await readBack(b);
    assert.equal(after.undo.import, undefined);
    const result = marks(after, award);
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
  const history = await exercise(browser, site.url, 'history');
  const report = {mode, pin: site.configuration.pin, browser: browser.version(), results, history};
  writeFileSync(join(out, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(mode, results, history);
} finally {
  stop(site?.player, site?.resources);
  await browser.close();
}
