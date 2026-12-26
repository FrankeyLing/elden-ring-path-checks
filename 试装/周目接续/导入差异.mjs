import assert from 'node:assert/strict';
import {mkdir, readFile, realpath, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launch, stageSite, stop} from '../浏览器/本机服务.mjs';

const [siteRoot, dataRoot, expected, out] = process.argv.slice(2);
assert(out && /^[a-f0-9]{64}$/.test(expected), 'Expected web, packed, trusted manifest digest and new output');
const web = await realpath(siteRoot);
const pack = await realpath(dataRoot);
await mkdir(out);

const action = (page, name) => page.locator('#page [data-action="' + name + '"]').first();
const seal = (page, text) => page.locator('[data-action="gate"][data-id="flag:1047400570"]').filter({hasText: text});
const importFile = (page, buffer) => page.locator('#cycle-file').setInputFiles({
  name: '本周目.json', mimeType: 'application/json', buffer,
});

async function exportFile(page) {
  const file = page.waitForEvent('download');
  await action(page, 'export').click();
  return readFile(await (await file).path());
}

async function expand(page, label) {
  const title = page.locator('#page summary').filter({hasText: label});
  await title.click();
  const details = title.locator('..');
  await details.locator('li').first().waitFor();
  assert(await details.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Horizontal overflow');
  return details;
}

async function verify(browser, url, mode, programVersion) {
  const choice = mode === 'dual' ? 'local' : 'incoming';
  const viewport = mode === 'dual' ? {width: 390, height: 844} : {width: 1180, height: 900};
  const a = await browser.newPage({viewport, serviceWorkers: 'block'});
  const b = await browser.newPage({viewport: {width: 1024, height: 900}, serviceWorkers: 'block'});
  const errors = [];
  for (const page of [a, b]) {
    page.setDefaultTimeout(18000);
    page.on('pageerror', error => errors.push(error.message));
  }
  const sword = url + '?page=guide&item=weapon_sword_of_st_trina';
  const cycle = url + '?page=cycle';
  const grace = url + '?page=graces';
  const save = async (box, name) => {
    await box.locator('summary').evaluate(el => el.scrollIntoView({block: 'start', behavior: 'instant'}));
    await a.locator('#page').screenshot({path: join(out, mode + '-' + name + '.png'), animations: 'disabled'});
  };
  try {
    // Fork an actual export, then edit both histories through the player interface.
    // 两台设备接续同一份实际导出文件，再分别通过玩家页面修改进度。
    await a.goto(sword);
    await seal(a, '本周目已打开').click();
    await seal(a, '撤销开门记录').waitFor();
    await a.goto(cycle);
    await b.goto(cycle);
    await importFile(b, await exportFile(a));
    await b.getByText(/已单独保存为/).waitFor();
    await b.getByText(/在下方切换到/).waitFor();
    await b.locator('[data-action="switch"]:enabled').click();
    await b.getByText(/已确认 1 处机关/).waitFor();
    await a.goto(sword);
    await seal(a, '撤销开门记录').click();
    await seal(a, '本周目已打开').waitFor();
    await action(a, 'claim').click();
    await a.getByRole('button', {name: '撤销领取'}).waitFor();
    await a.goto(cycle);
    const original = await exportFile(a);

    await b.goto(sword);
    await seal(b, '撤销开门记录').click();
    await seal(b, '本周目已打开').click();
    await seal(b, '撤销开门记录').waitFor();
    await action(b, 'claim').click();
    await b.getByRole('button', {name: '撤销领取'}).click();
    await action(b, 'claim').filter({hasNotText: '撤销领取'}).waitFor();
    await action(b, 'todo').click();
    await action(b, 'todo').filter({hasText: '移出待办'}).waitFor();
    await b.getByText('开始引导', {exact: true}).click();
    await b.getByRole('button', {name: '按关键地标'}).click();
    await action(b, 'arrive').click();
    await b.getByText(/第 10 \/ 15 步/).waitFor();
    await b.goto(url + '?page=guide&item=item_remembrance_of_the_blasphemous&site=site-77269cb95a2e00edb28d');
    await action(b, 'duplicate').click();
    await action(b, 'unused').waitFor();
    await b.goto(grace);
    await b.locator('[data-action="lit"][data-id="grace_gatefront"]').click();
    await b.getByText(/已点亮 1 处/).waitFor();
    await b.goto(cycle);
    const incoming = await exportFile(b);

    await importFile(a, incoming);
    await a.getByText(/即将合并到/).waitFor();
    const compare = await expand(a, '查看导入差异 · 6 项');
    assert.equal(await compare.locator('li').count(), 6);
    const changes = await compare.innerText();
    for (const expected of ['冲突 · 2', '自动合并 · 4', '机关', '领取', '待办', '灵庙', '行程', '赐福',
      '托莉娜剑', '关卡前方', '已到达', '已复制', '本机原值', '导入文件']) assert(changes.includes(expected), expected);
    assert.doesNotMatch(changes, /flag:|grace_|site-|weapon_|walk-|undefined/);
    if (programVersion !== '1.0.0-alpha.15') assert.match(changes, /机关 · 雕像封印/);
    assert.equal(await compare.locator('input, [role="checkbox"]').count(), 0);
    assert.equal(await a.locator('[data-action="merge"]').count(), 2);
    await save(compare, 'comparison');
    await action(a, 'cancel-import').click();
    await action(a, 'merge').waitFor({state: 'detached'});
    assert.deepEqual(await exportFile(a), original);

    await importFile(a, incoming);
    await a.locator('[data-action="merge"][data-id="' + choice + '"]').click();
    await a.getByText('已合并到当前周目').waitFor();
    const values = buffer => Object.fromEntries(JSON.parse(buffer.toString()).records.map(
      row => [row.kind, row.history.at(-1).value]));
    const merged = values(await exportFile(a));
    assert.equal(merged.mechanism, choice === 'incoming');
    assert.equal(merged.claim, choice === 'local');
    for (const key of ['todo', 'journey', 'grace', 'mausoleum']) assert(merged[key], key);
    await action(a, 'todo').click();
    await a.getByText('我的待办 · 0').waitFor();
    await a.reload();
    await a.getByRole('heading', {name: /上次导入/}).waitFor();
    await a.getByText(/赐福 1 · 机关 1 · 领取 2 · 行程和待办 2，其中 2 项有冲突/).waitFor();
    await a.getByText(choice === 'incoming' ? '全部冲突均已采用导入文件。' : '全部冲突均已保留本机记录。').waitFor();
    const count = choice === 'incoming' ? 5 : 3;
    const undo = await expand(a, '预览撤销 · 恢复 ' + count + ' 项，保留 1 项');
    assert.equal(await undo.locator('li').count(), count + 1);
    assert.match(await undo.locator('li').first().innerText(), /待办.*托莉娜剑[\s\S]*保留.*已移出/);
    assert.match(await undo.innerText(), /撤销后.*无记录/);
    await save(undo, 'undo');
    await action(a, 'undo-import').click();
    await action(a, 'undo-import').waitFor({state: 'detached'});
    const restored = values(await exportFile(a));
    assert.deepEqual(restored, {mechanism: false, claim: true, todo: false,
      journey: null, grace: null, mausoleum: null});

    // A subsequent file should add just one new grace. Editing it makes the whole receipt ineligible.
    // 第二份文件只增加一处赐福。玩家亲自修改后，整批就没有可撤销的记录。
    const mark = page => page.locator('[data-action="lit"][data-id="grace_caelem_ruins"]');
    await b.goto(grace);
    await mark(b).click();
    await b.getByText(/已点亮 2 处/).waitFor();
    await b.goto(cycle);
    await importFile(a, await exportFile(b));
    await a.getByText('已合并到当前周目').waitFor();
    await a.goto(grace);
    await mark(a).click();
    await a.getByText(/已点亮 0 处/).waitFor();
    await a.goto(cycle);
    const protectedOnly = await expand(a, '预览撤销 · 恢复 0 项，保留 1 项');
    assert.match(await protectedOnly.innerText(), /保留.*未点亮/);
    assert.equal(await action(a, 'undo-import').count(), 0);

    await b.goto(grace);
    await action(b, 'select').click();
    await b.getByText(/共 (\d+) 处，已点亮 \1 处/).waitFor();
    await b.goto(cycle);
    const all = await exportFile(b);
    const additions = JSON.parse(all.toString()).records.filter(r => r.kind === 'grace').length - 2;
    assert(additions > 40);
    await importFile(a, all);
    const many = await expand(a, '查看导入差异 · ' + additions + ' 项');
    const items = many.locator('li');
    assert.equal(await items.count(), 20);
    await many.getByRole('button', {name: /继续查看/}).click();
    assert.equal(await items.count(), 40);
    assert(await items.nth(20).evaluate(el => document.activeElement === el));
    assert.deepEqual(errors, []);
    return {viewport, choice, conflicts: 2, automatic: 4, restored: count, protected: 1, protectedOnly: true, additions};
  } finally {
    await Promise.all([a.close(), b.close()]);
  }
}

const browser = await launch();
try {
  for (const mode of ['local', 'dual']) {
    const site = await stageSite(web, pack, mode);
    try {
      const {pin} = site.configuration;
      assert.equal(pin.manifest.sha256, expected);
      const result = await verify(browser, site.url, mode, pin.programVersion);
      const report = JSON.stringify({mode, pin, ...result});
      await writeFile(join(out, mode + '.json'), report + '\n', {flag: 'wx'});
      console.log(report);
    } finally {
      stop(site.player, site.resources);
    }
  }
} finally {
  await browser.close();
}
