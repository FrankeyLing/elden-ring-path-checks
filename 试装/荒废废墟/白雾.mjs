import assert from 'node:assert/strict';
import {mkdir, realpath, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

import {launch, stageSite, stop} from '../浏览器/本机服务.mjs';
import {substitute} from '../浏览器/故障样例.mjs';

const [siteRoot, dataRoot, expected, out] = process.argv.slice(2);
assert(out && /^[a-f0-9]{64}$/.test(expected), 'Expected web, packed, trusted manifest digest and new output');
const web = await realpath(siteRoot);
const pack = await realpath(dataRoot);
await mkdir(out);

async function verify(browser, url, mode) {
  const context = await browser.newContext({serviceWorkers: 'block', viewport: {width: 1024, height: 920}});
  const pattern = '**/player/views/panel.js';
  const errors = [];
  const results = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(16000);
    page.on('pageerror', error => errors.push(error.message));
    const guide = page.locator('#page');
    const seal = guide.locator('[data-action="gate"][data-id="flag:1047400570"]');
    const door = guide.locator('[data-action="gate"][data-id="flag:1047408540"]');
    const count = guide.locator('.key-count');
    const help = guide.getByRole('button', {name: '查看石剑钥匙的取法', exact: true});
    async function observe(stage, opened, stale = false) {
      const action = opened ? '撤销开门记录' : '本周目已打开';
      await seal.filter({hasText: action}).waitFor();
      assert.equal(await seal.innerText(), action, stage);
      assert.equal(await door.innerText(), '本周目已打开', stage);
      const notice = await count.allTextContents();
      assert.deepEqual(notice, opened && !stale ? [] : ['准备 1 把石剑钥匙'], stage);
      const links = await help.count();
      assert.equal(links, Number(!opened), stage);
      results.push({stage, seal: action, notice, links});
      await guide.getByRole('heading', {name: '出发前确认'}).evaluate(heading =>
        heading.scrollIntoView({block: 'start', behavior: 'instant'}));
      await guide.screenshot({path: join(out, mode + '-' + stage + '.png'), animations: 'disabled'});
    }

    await page.goto(url);
    await page.locator('#search').fill('托莉娜剑');
    await page.locator('#search').press('Enter');
    await guide.locator('[data-action="item"][data-id="weapon_sword_of_st_trina"]').click();
    await observe('sealed', false);
    await seal.click();
    await observe('opened', true);
    await page.reload();
    await observe('saved', true);

    // Omit the opened check in the total only. The recorded seal and door must stay intact.
    // 只让钥匙合计漏掉已开封印的判断，保留原有的封印和石门记录。
    await substitute(context, pattern, bytes => Buffer.from(bytes.toString('utf8')
      .replace('!opened(step.gate) && step.gate?.keys', 'step.gate?.keys')));
    await page.reload();
    await observe('fault', true, true);
    await context.unroute(pattern);
    await page.reload();
    await observe('restored', true);
    await seal.click();
    await observe('undo', false);
    assert.deepEqual(errors, []);
    return results;
  } finally {
    await context.close();
  }
}

const browser = await launch();
try {
  for (const mode of ['local', 'dual']) {
    const site = await stageSite(web, pack, mode);
    try {
      const {pin} = site.configuration;
      assert.equal(pin.manifest.sha256, expected);
      const results = await verify(browser, site.url, mode);
      const report = JSON.stringify({mode, pin, results});
      await writeFile(join(out, mode + '.json'), report + '\n', {flag: 'wx'});
      console.log(report);
    } finally {
      stop(site.player, site.resources);
    }
  }
} finally {
  await browser.close();
}
