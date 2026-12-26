import assert from 'node:assert/strict';
import {realpathSync} from 'node:fs';
import {launch, stageSite, stop} from './本机服务.mjs';

const [oldWeb, oldData, web, data] = process.argv.slice(2).map(path => realpathSync(path));
assert(data && process.argv.length === 6);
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

try {
  for (const mode of ['local', 'dual']) {
    const site = await stageSite(oldWeb, oldData, mode);
    try {
      await exercise(site, mode);
    } finally {
      stop(site.player, site.resources);
    }
  }
} finally {
  await browser.close();
}
