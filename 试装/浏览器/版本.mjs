import assert from 'node:assert/strict';
import {readFileSync, realpathSync} from 'node:fs';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack] = process.argv.slice(2).map(path => realpathSync(path));

async function exercise(browser, site, mode) {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const action = key => page.locator('#page [data-action="' + key + '"]').first();
  const sword = site.url + '?page=guide&item=weapon_sword_of_st_trina';
  const claim = () => page.getByRole('button', {name: '撤销领取'});
  async function configure(edit) {
    await page.context().route('**/launch.json', async route => {
      const response = await route.fetch();
      const json = await response.json();
      edit(json);
      await route.fulfill({response, json});
    }, {times: 1});
  }
  try {
    await page.goto(sword);
    await action('claim').click();
    await claim().waitFor();

    // Fail before any cycle is opened. Reloading the intact pair must restore the same claim.
    // 在打开周目前中断启动。重新加载匹配版本时，原领取记录必须保留。
    const cases = [
      ['旧网页', cfg => { cfg.pin.programVersion = '0.1.0'; }, '网页和地图版本不匹配'],
      ['错误清单', cfg => { cfg.pin.manifest.sha256 = '0'.repeat(64); }, '地图文件与版本清单不符'],
      ['错误范围', cfg => { cfg.pin.audience = 'public'; }, '地图的使用范围与当前版本不符'],
      ['错误上限', cfg => { cfg.searchBudget = 0; }, '查路次数设置无效'],
    ];
    for (const [label, edit, title] of cases) {
      await configure(edit);
      await page.reload();
      await page.locator('#page .subtitle').filter({hasText: title}).waitFor();
      assert.equal(await action('claim').count(), 0, label);
      await action('restart').click();
      await claim().waitFor();
    }

    await configure(cfg => { cfg.searchBudget = 3; });
    await page.goto(site.url + '?page=guide&item=item_golden_seed&from=grace_first_step');
    await action('drop-origin').waitFor();
    assert.equal(await action('preview').count(), 0);
    const pending = page.waitForEvent('download');
    await action('diagnostics').click();
    const {searchBudget, requests} = JSON.parse(readFileSync(await (await pending).path(), 'utf8'));
    const stopped = requests.find(row => row.action === 'detail' && row.outcome === 'budget');
    assert.equal(searchBudget, 3);
    assert.equal(stopped.examined, searchBudget);
    await action('drop-origin').click();
    await action('preview').waitFor();
    assert.equal(await page.locator('#page h1').innerText(), '黄金种子');
    await page.goto(sword);
    await claim().waitFor();
    console.log(JSON.stringify({mode, recoveries: cases.length, searchBudget, examined: stopped.examined}));
  } finally {
    await page.close();
  }
}

const browser = await launch();
try {
  for (const mode of ['local', 'dual']) {
    const site = await stageSite(web, pack, mode);
    try {
      await exercise(browser, site, mode);
    } finally {
      stop(site.player, site.resources);
    }
  }
} finally {
  await browser.close();
}
