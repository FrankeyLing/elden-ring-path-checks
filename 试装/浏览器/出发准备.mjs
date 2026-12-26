import assert from 'node:assert/strict';
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack, out, mode] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode), 'expected web, pack, new output directory, local|dual');

// Keep expected actions independent of the notices and equipment being tested.
// 预期动作独立取自已核准的路线，不能用被测的提示或装备表生成。
const horse = 'item_spectral_steed_whistle';
const stone = 'item_stonesword_key';
const pair = ['item_gaol_upper_level_key', 'item_gaol_lower_level_key'];
const cases = [
  {item: 'item_glass_shard', site: 'site-0d6eb5065d37c62f3574', name: '玻璃碎片',
    cues: ['瑟涅桑克斯', '击败后', '地面', '休息后'], omit: ['尖刺山山顶']},
  {item: 'item_glass_shard', site: 'site-408e22ff5e620e987d71', name: '玻璃碎片',
    cues: ['尖刺山山顶', '灵马', '72 米', '坠亡'], needs: [horse], omit: ['瑟涅桑克斯', '休息后']},
  {item: 'item_messmerfire_grease', site: 'site-0d88deed3a29f7e1ac7c', name: '梅瑟莫火油脂',
    cues: ['只能从外面打开', '食堂', '壁炉', '雾墙', '结束多人联机']},
  {item: 'item_lamenter_s_mask', site: 'site-dc300488fbc9018b0e7f', name: '喟叹者面具',
    needs: pair, cues: ['监牢上层钥匙', '监牢下层钥匙', '只需持有', '开门时不会消耗'], omit: ['解除封印会消耗']},
  {item: 'weapon_twinblade', site: 'site-73bea1e4cbc2edc25ff5', name: '双头剑',
    needs: [horse], cues: ['灵马', '二段跳', '南墙']},
  {item: 'item_arteria_leaf', site: 'site-7605db24f59831bb736c', name: '亚缇莉亚叶',
    needs: [horse], cues: ['东坡山脚', '6.9 米', '第 1、2、5 跳'], once: [/结束多人联机/g, /八次二段跳/g]},
  {item: 'item_banished_knight_oleg', site: 'site-116b1c1592e5b67fbf3d', name: '“失乡骑士”奥雷格',
    needs: [stone], cues: ['漂流墓地', '战车'], sealCost: '准备 2 把石剑钥匙'},
  {item: 'item_alexander_s_innards', site: 'site-16903da3a02bb14a0de9', name: '亚历山大的内容物',
    needs: [stone], cues: ['龙教堂升降机', '会消耗 2 把石剑钥匙']},
  {item: 'item_sanctuary_stone', site: 'site-d870be01073fe08339f3', name: '神殿石',
    needs: ['item_imbued_sword_key'], cues: ['四钟楼', '会消耗 1 把魔石剑钥匙', '14.7 米']},
  {item: 'armor_cuckoo_surcoat', site: 'site-ebe753a306b3f38f42e9', name: '杜鹃筒形外衣',
    needs: ['item_carian_inverted_statue'], cues: ['倒转', '卡利亚颠倒像', '台座'], omit: ['会消耗']},
  {item: 'weapon_sword_of_st_trina', site: 'site-24b1ad210cc0d6442499', name: '托莉娜剑', seal: true},
];

const action = (page, key) => page.locator('#page [data-action="' + key + '"]');
const photo = (page, key) => page.screenshot({path: join(out, key + '.png'), animations: 'disabled'});
const controls = page => action(page, 'prepare').evaluateAll(rows => rows.map(row => row.dataset.id));

async function copiedWalk(page) {
  const summary = page.locator('.share summary');
  await summary.click();
  const text = await page.getByLabel('文字走法', {exact: true}).inputValue();
  await summary.click();
  return text;
}

async function seal(page, record) {
  const count = page.locator('#page .key-count');
  const toggle = action(page, 'gate').and(page.locator('[data-id="flag:1047400570"]'));
  const check = async opened => {
    await toggle.filter({hasText: opened ? '撤销开门记录' : '本周目已打开'}).waitFor();
    assert.deepEqual(await count.allTextContents(), opened ? [] : ['准备 1 把石剑钥匙']);
    assert.deepEqual(await controls(page), opened ? [] : [stone]);
    const messages = await page.locator('#page .departure').allInnerTexts();
    assert.doesNotMatch(messages.join(''), /石剑钥匙/);
    if (opened) assert.doesNotMatch(await page.locator('#page').innerText(), /石剑钥匙/);
    await (opened ? toggle : count).scrollIntoViewIfNeeded();
    await photo(page, record.site + (opened ? '-opened' : '-closed'));
  };
  await check(false);
  const text = await copiedWalk(page);
  assert.equal(text.match(/(?:一|1)\s*把石剑钥匙/g)?.length, 1);
  await toggle.click();
  await check(true);
  await page.reload();
  await toggle.filter({hasText: '撤销开门记录'}).waitFor();
  assert.equal(await count.count(), 0);
  await toggle.click();
  await count.waitFor();
  assert.deepEqual(await controls(page), [stone]);
  record.seal = ['1 把', '已打开', '刷新保留', '撤销后恢复 1 把'];
}

async function verify(page, url, scenario, record) {
  const {item, site, name, needs = [], cues, omit = []} = scenario;
  await page.goto(url + '?' + new URLSearchParams({page: 'guide', item, site}));
  await page.locator('#page .start-guide').waitFor();
  assert.equal(await page.locator('#page h1').innerText(), name);
  if (scenario.seal) return seal(page, record);
  const block = page.locator('#page .departure');
  await block.waitFor();
  record.notes = await block.locator('p').allInnerTexts();
  record.links = await controls(page);
  await block.scrollIntoViewIfNeeded();
  await photo(page, site);
  assert.deepEqual(record.links, needs);
  assert.deepEqual(record.notes, [...new Set(record.notes)]);
  assert(await block.evaluate(el => !!(el.compareDocumentPosition(document.querySelector('.start-guide')) &
    Node.DOCUMENT_POSITION_FOLLOWING)));
  const notes = record.notes.join('\n');
  const text = await copiedWalk(page);
  for (const line of record.notes) assert(text.includes(line), line);
  record.copied = true;
  for (const cue of cues) assert(notes.includes(cue), cue);
  // A cost stated in the original directions and repeated in the equipment hint is still one payment.
  // 路线说明与装备提示如果都写了同一笔消耗，玩家可能误以为要准备两份。
  for (const phrase of scenario.once ?? []) assert.equal(notes.match(phrase)?.length, 1, phrase.source);
  if (scenario.sealCost) {
    assert.deepEqual(await page.locator('#page .key-count').allInnerTexts(), [scenario.sealCost]);
    assert.doesNotMatch(notes, /石剑钥匙/);
    assert.equal(text.match(/(?:两|2)\s*把石剑钥匙/g)?.length, 1);
  } else if (needs.includes(stone) || needs.includes('item_imbued_sword_key')) {
    assert.equal(notes.match(/[一二两12]\s*把(?:魔)?石剑钥匙/g)?.length, 1, notes);
    assert.equal(notes.match(/会消耗/g)?.length, 1, notes);
  }
  for (const cue of omit) assert(!notes.includes(cue) && !text.includes(cue), cue);
  await page.setViewportSize({width: 390, height: 844});
  await page.getByRole('button', {name: '预览第一步', exact: true}).click();
  await action(page, 'all').waitFor();
  assert.deepEqual(await block.locator('p').allInnerTexts(), record.notes);
  assert.deepEqual(await controls(page), needs);
  assert.equal(await action(page, 'arrive').count(), 0);
  await block.scrollIntoViewIfNeeded();
  assert(await page.locator('#page').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await photo(page, site + '-first');
  record.firstStep = true;
  if (item === 'item_lamenter_s_mask') {
    for (const key of pair) {
      await action(page, 'prepare').and(page.locator('[data-id="' + key + '"]')).click();
      await page.getByRole('heading', {level: 1, name: key === pair[0] ? '监牢上层钥匙' : '监牢下层钥匙'}).waitFor();
      await page.getByRole('button', {name: '回到喟叹者面具'}).click();
      await action(page, 'all').waitFor();
      assert.equal(new URL(page.url()).searchParams.get('site'), site);
      assert.deepEqual(await controls(page), pair);
      assert.match(await page.locator('#page').innerText(), /第 1 \/ /);
    }
    await photo(page, site + '-return');
  }
}

mkdirSync(out);
const browser = await launch();
const results = {mode, browser: browser.version(), cases: [], failures: []};
let server;
try {
  server = await stageSite(realpathSync(web), realpathSync(pack), mode);
  results.pin = server.configuration.pin;
  for (const scenario of cases) {
    const {site, item} = scenario;
    const page = await browser.newPage({viewport: {width: 1180, height: 960}});
    page.setDefaultTimeout(10000);
    const record = {site, item};
    results.cases.push(record);
    page.on('pageerror', error => results.failures.push({site, error: error.message}));
    try {
      await verify(page, server.url, scenario, record);
    } catch (error) {
      results.failures.push({site, error: error.message});
      await photo(page, site + '-failure');
    } finally {
      await page.close();
    }
  }
  console.log(mode, results.cases.length, 'sites checked');
  assert.deepEqual(results.failures, []);
} finally {
  if (server) stop(server.player, server.resources);
  await browser.close();
  writeFileSync(join(out, 'results.json'), JSON.stringify(results, null, 2));
}
