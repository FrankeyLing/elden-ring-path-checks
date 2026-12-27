import assert from 'node:assert/strict';
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {failNextProgressWrite, launch, stageSite, stop} from './本机服务.mjs';
import {downloadProgress} from './周目文件.mjs';

const [web, pack, out, mode] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode));
mkdirSync(out);

async function saveSword(page, url, report) {
  await page.goto(url + '?page=cycle');
  const empty = JSON.parse(await downloadProgress(page));
  assert.equal(empty.format, 'player-progress@1');
  assert(empty.characterId && empty.cycleId);
  assert.deepEqual(empty.records, []);
  report.empty = empty.records.length;

  await page.goto(url + '?page=guide&item=weapon_sword_of_st_trina');
  const claim = page.locator('#page [data-action="claim"]');
  const id = await claim.getAttribute('data-id');
  assert(id);
  await failNextProgressWrite(page);
  await claim.click();
  const retry = page.locator('#pending [data-action="retry-save"]');
  await retry.waitFor();
  await page.locator('nav [data-action="cycle"]').click();
  const draft = JSON.parse(await downloadProgress(page));
  assert.equal(draft.records.length, 1);
  const [award] = draft.records;
  assert.equal(award.kind, 'claim');
  assert.equal(award.id, id);
  assert.equal(award.history.at(-1).value, true);
  report.pending = id;
  await retry.click();
  await page.locator('#pending').waitFor({state: 'hidden'});
  await page.reload();
  const saved = await downloadProgress(page);
  assert.deepEqual(JSON.parse(saved).records, draft.records);
  report.saved = draft.records.length;
  return saved;
}

async function interrupt(page, report) {
  // Block only the trial profile database. Restore its real opener without reloading the page.
  // 只阻止试装周目数据库的访问，恢复读取时保留原页面。
  function blockDatabase() {
    const open = IDBFactory.prototype.open;
    let attempts = 0;
    IDBFactory.prototype.open = function(name, ...args) {
      if (name !== 'elden-ring-path:progress') return open.call(this, name, ...args);
      attempts++;
      throw new DOMException('Test unavailable storage', 'InvalidStateError');
    };
    window.restoreTestStorage = () => {
      IDBFactory.prototype.open = open;
      return attempts;
    };
  }
  await page.addInitScript(blockDatabase);
  await page.reload();
  const panel = page.locator('#page');
  await panel.locator('h1').waitFor();
  await page.locator('#notice').waitFor({state: 'hidden'});
  const retry = panel.getByRole('button', {name: '重新读取周目'});
  const text = await panel.innerText();
  const exports = page.locator('[data-action="export"]:visible:enabled');
  const status = report.interruption = {
    warning: text.includes('暂时无法读取本周目'),
    falseZero: text.includes('已领取 0 组奖励'),
    retry: await retry.isVisible(),
    exports: await exports.count(),
  };
  await page.screenshot({path: join(out, 'unavailable.png')});
  if (status.exports) status.downloadedRecords = JSON.parse(await downloadProgress(page)).records.length;
  // Check the underlying store too. Hiding a button alone would leave other callers able to export a blank file.
  // 直接调用存储入口，确保其他调用方也无法在读档失败时导出空文件。
  report.direct = await page.evaluate(async () => {
    const {openProgressStore} = await import('./player/platform/progress.js');
    const program = await import('./core/dist/progress/index.js');
    const scope = {characterId: 'reader', cycleId: 'failed', dataVersion: 'sample'};
    const store = await openProgressStore({program, scope, accepts: () => true});
    try {
      store.exportText();
      return 'blank';
    } catch (error) {
      return error.name;
    } finally {
      store.close();
    }
  });
  report.blocked = await page.evaluate(() => window.restoreTestStorage());
  assert.equal(report.direct, 'InvalidStateError');
  assert(report.blocked > 0);
  assert.deepEqual(status, {warning: true, falseZero: false, retry: true, exports: 0});
  const time = await page.evaluate(() => performance.timeOrigin);
  await retry.click();
  await panel.getByText('已领取 1 组奖励', {exact: true}).waitFor();
  assert.equal(await page.evaluate(() => performance.timeOrigin), time);
  assert.doesNotMatch(await panel.innerText(), /暂时无法读取本周目/);

  // A notification can fail to refresh a previously verified snapshot. Keep that backup available.
  // 其他标签页发来更新通知时，重新读取也可能失败。此时应允许导出上次核实过的进度。
  const previous = await downloadProgress(page);
  const {characterId, cycleId} = JSON.parse(previous);
  await page.evaluate(blockDatabase);
  await page.evaluate(ids => {
    const channel = new BroadcastChannel('elden-ring-path:progress');
    channel.postMessage({...ids, revision: 'other-tab'});
    channel.close();
  }, {characterId, cycleId});
  await retry.waitFor();
  await panel.getByRole('button', {name: '导出上次的进度'}).waitFor();
  assert.equal(await panel.locator('[data-action="import"]').count(), 0);
  assert(previous.equals(await downloadProgress(page)));
  report.cached = await page.evaluate(() => window.restoreTestStorage());
  assert(report.cached > 0);
  await retry.click();
  await panel.getByText('已领取 1 组奖励', {exact: true}).waitFor();
  assert.equal(await page.evaluate(() => performance.timeOrigin), time);
}

const browser = await launch();
const report = {mode, browser: browser.version(), errors: [], restored: false};
let site;
try {
  site = await stageSite(realpathSync(web), realpathSync(pack), mode);
  report.pin = site.configuration.pin;
  const page = await browser.newPage({viewport: {width: 820, height: 1180}, reducedMotion: 'reduce'});
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => report.errors.push(error.message));
  const original = await saveSword(page, site.url, report);
  await interrupt(page, report);
  const recovered = await downloadProgress(page);
  assert(original.equals(recovered), 'Recovered file differs from the saved cycle');
  await page.screenshot({path: join(out, 'restored.png')});
  assert.deepEqual(report.errors, []);
  report.restored = true;
  console.log(mode, report.interruption, 'restored', recovered.length);
} finally {
  stop(site?.player, site?.resources);
  await browser.close();
  writeFileSync(join(out, 'results.json'), JSON.stringify(report, null, 2) + '\n');
}
