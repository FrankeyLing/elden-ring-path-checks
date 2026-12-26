import assert from 'node:assert/strict';
import {realpathSync} from 'node:fs';
import {launch, stageSite, stop} from './本机服务.mjs';
import {downloadProgress} from './周目文件.mjs';

const [oldWeb, oldData, web, data] = process.argv.slice(2, 6).map(path => realpathSync(path));
const wyndham = process.argv[6] === '--wyndham';
assert(data && process.argv.length === (wyndham ? 7 : 6));
const rejected = [];
const browser = await launch();
async function exercise(site, mode) {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const action = key => page.locator('#page [data-action="' + key + '"]').first();
  const claim = text => action('claim').filter({hasText: text});
  const before = site.configuration.pin;
  await page.goto(site.url + '?page=guide&item=weapon_sword_of_st_trina');
  await action('claim').click();
  await claim('撤销领取').waitFor();

  async function verifyStop(pageRoot, dataRoot, configRoot, expected) {
    site.mount(pageRoot, dataRoot, configRoot);
    await page.reload();
    await action('restart').waitFor();
    assert.match(await page.locator('#page .subtitle').innerText(), expected);
    assert.equal(await action('claim').count(), 0);
    site.mount(oldWeb, oldData);
    await action('restart').click();
    await claim('撤销领取').waitFor();
  }

  // Interrupt data upload, page delivery and entry selection on the original origin.
  // 在同一访问来源上分别模拟数据上传、页面更新和切换入口时中断。
  await verifyStop(oldWeb, data, oldWeb, /版本清单不符/);
  await verifyStop(web, oldData, web, /版本清单不符/);
  await verifyStop(web, oldData, oldWeb, /版本不匹配/);
  site.mount(web, data);
  const after = site.configuration.pin;
  assert.notEqual(before.programVersion, after.programVersion);
  assert.notEqual(before.manifest.sha256, after.manifest.sha256);
  await page.reload();
  await claim('撤销领取').click();
  await page.getByRole('button', {name: '撤销领取'}).waitFor({state: 'hidden'});
  for (const pair of [[oldWeb, oldData], [web, data]]) {
    site.mount(...pair);
    await page.reload();
    await action('claim').waitFor();
    assert.doesNotMatch(await action('claim').innerText(), /撤销领取/);
  }
  console.log(JSON.stringify({mode, before, after, interruptions: 3, cancellationPreserved: true}));
  await page.close();
}

const charm = '?page=guide&item=accessory_lightning_scorpion_charm&source=src-afd5e2c591e1535dca51&site=site-a039f39e45876fb44829';

async function gateAndReward(page, url, opened, change = false) {
  await page.goto(url + charm);
  const gate = page.locator('#page [data-action="gate"][data-id="flag:30070570"]');
  const reward = page.locator('#page [data-action="claim"]');
  for (const [control, on, off] of [[gate, '撤销开门记录', '本周目已打开'], [reward, '撤销领取', '已拿到物品']]) {
    await control.filter({hasText: opened ? on : off}).waitFor();
    if (change) {
      await control.click();
      await control.filter({hasText: opened ? off : on}).waitFor();
    }
  }
  assert.deepEqual(await page.locator('#page .key-count').allInnerTexts(), opened !== change ? [] : ['准备 1 把石剑钥匙']);
  await page.goto(url + '?page=cycle');
  const bytes = await downloadProgress(page);
  const {records} = JSON.parse(bytes);
  assert.equal(records.length, 2);
  assert(records.some(row => row.kind === 'mechanism' && row.id === 'flag:30070570'));
  assert(records.some(row => row.kind === 'claim'));
  assert(records.every(row => row.history.at(-1).value === (opened !== change)));
  return bytes;
}

// Use the real exports as the other device's input. A synthetic record would hide a broken undo receipt.
// 用两份实际导出文件在另一台设备上接续，才能核对导入后生成的撤销记录。
async function verifyUndo(site, opened, cancelled) {
  const device = await browser.newPage();
  device.setDefaultTimeout(12000);
  const upload = buffer => device.locator('#cycle-file').setInputFiles({name: '进度.json', mimeType: 'application/json', buffer});
  try {
    await device.goto(site.url + '?page=cycle');
    await upload(opened);
    await device.getByText(/已单独保存为/).waitFor();
    await device.locator('#page [data-action="switch"]:enabled').click();
    await device.getByText('已领取 1 组奖励', {exact: true}).waitFor();
    await upload(cancelled);
    await device.getByText('已合并到当前周目', {exact: true}).waitFor();
    const merged = await downloadProgress(device);
    assert.deepEqual(JSON.parse(merged).records, JSON.parse(cancelled).records);
    assert.equal(JSON.parse(merged).undo.import.entries.length, 2);
    site.mount(oldWeb, oldData);
    await device.reload();
    assert(merged.equals(await downloadProgress(device)), 'Rollback changed the import receipt');
    await device.locator('#page [data-action="undo-import"]').click();
    await device.getByText('已领取 1 组奖励', {exact: true}).waitFor();
    const restored = await downloadProgress(device);
    const {records, undo} = JSON.parse(restored);
    assert(!undo.import);
    assert.deepEqual(records.map(row => row.history.slice(0, -1)), JSON.parse(cancelled).records.map(row => row.history));
    assert(records.every(row => row.history.at(-1).source === 'undo' && row.history.at(-1).value === true));
    site.mount(web, data);
    assert(restored.equals(await gateAndReward(device, site.url, true)), 'Upgrade lost the undo operation');
  } finally {
    await device.close();
  }
}

async function verifyWyndham(site, mode) {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  try {
    const opened = await gateAndReward(page, site.url, false, true);
    site.mount(oldWeb, oldData);
    await page.reload();
    const back = await downloadProgress(page);
    if (!opened.equals(back)) {
      // Do not write into a profile the fallback cannot decode. Check the untouched original first.
      // 回退版本无法还原周目时禁止写入，先切回新版核实原档。
      site.mount(web, data);
      await page.reload();
      assert(opened.equals(await downloadProgress(page)), 'Current package cannot recover the original profile');
      const count = JSON.parse(back).records.length;
      return mode + ' · 回退后威达姆封印 30070570 与雷对蝎的周目文件不符。原有 2 项，回退后导出 ' +
        count + ' 项。重新启用新版后原档完整。';
    }
    const cancelled = await gateAndReward(page, site.url, true, true);
    for (const row of JSON.parse(cancelled).records) assert.deepEqual(row.history.map(x => x.value), [true, false]);
    for (const pair of [[web, data], [oldWeb, oldData], [web, data]]) {
      site.mount(...pair);
      assert(cancelled.equals(await gateAndReward(page, site.url, false)), 'Gate or pickup cancellation lost');
    }
    await verifyUndo(site, opened, cancelled);
    console.log(JSON.stringify({mode, wyndham: 30070570, preserved: ['opened', 'claim', 'cancelled', 'import', 'undo']}));
  } finally {
    await page.close();
  }
}

try {
  for (const mode of ['local', 'dual']) {
    const site = await stageSite(oldWeb, oldData, mode);
    try {
      await exercise(site, mode);
      if (wyndham) {
        const issue = await verifyWyndham(site, mode);
        if (issue) rejected.push(issue);
      }
    } finally {
      stop(site.player, site.resources);
    }
  }
  assert.equal(rejected.length, 0, rejected.join('\n'));
} finally {
  await browser.close();
}
