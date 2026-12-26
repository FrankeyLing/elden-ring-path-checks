import assert from 'node:assert/strict';
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack, out, mode] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode), 'expected web, pack, new output directory, local|dual');

// Pin original sentences independently of the catalog projection under test.
// 预期原句来自核准的取法，不能从本次待测目录反推。
const jolan = 'item_swordhand_of_night_jol_n';
const twins = 'item_jol_n_and_anna';
const blade = 'weapon_sword_of_night';
const queelign = 'item_fire_knight_queelign';
const greatsword = 'weapon_queelign_s_greatsword';
const hand = 'accessory_millicent_s_prosthesis';
const insignia = 'accessory_rotten_winged_sword_insignia';
const cases = [
  {item: twins, site: 'site-97a91e4b4b5fb3138487', name: '约兰与安娜', targets: [jolan],
    cue: '随身带着“黑夜剑士”约兰。转换会消耗这份骨灰，强化等级保持不变。'},
  {item: jolan, site: 'site-43d4c17dde9fbe94870f', name: '“黑夜剑士”约兰', targets: [twins],
    cue: '随身带着约兰与安娜。转换会消耗这份骨灰，强化等级保持不变。'},
  {item: jolan, site: 'site-6068c74051d82be9c9dc', name: '“黑夜剑士”约兰', targets: [blade],
    cue: '把赐福覆眼膜交给柱子旁的约兰，收下她的骨灰。若交给她黑暗覆眼膜，本周目就会改领黑夜刀。'},
  {item: blade, site: 'site-870544e2c562e92499be', name: '黑夜刀', targets: [jolan],
    cue: '完成尤弥尔的任务后，回到教堂内约兰原来靠着的柱子旁。交给她黑暗覆眼膜可取得黑夜刀，选择赐福覆眼膜会获得骨灰。'},
  {item: queelign, site: 'site-2a4807693b7f8f0dfdb0', name: '“火焰骑士”昆兰', targets: [greatsword],
    cue: '昆兰每周目只能接受一次覆眼膜。交出赐福覆眼膜后，这一周目就拿不到昆兰的大剑。'},
  {item: greatsword, site: 'site-1fe644232a41f532f87a', name: '昆兰的大剑', targets: [queelign],
    cue: '昆兰每周目只能接受一次覆眼膜。交出黑暗覆眼膜后，这一周目就拿不到昆兰的骨灰。'},
  {item: hand, site: 'site-c6355aae6d2e28028ff1', name: '米莉森的义手', targets: [insignia],
    cue: '挑战成功后，本周目会失去协助她可得的腐败翼剑徽章和纯净金针。义手和她在其他地点的掉落共用一次领取机会。'},
  {item: insignia, site: 'site-276f8e71a31200d4e980', name: '腐败翼剑徽章', targets: [hand],
    cue: '协助成功后，红色挑战记号会消失。要取回纯净金针，请回池边听完米莉森的话，再重新载入区域。'},
  {item: 'item_dung_eater_puppet', site: 'site-684bee15f99ee6a7a303', name: '食粪者的傀儡',
    targets: ['item_mending_rune_of_the_fell_curse'],
    cue: '必须在王城下水道的牢房给食粪者喝下赛尔维斯的药水。这会中断食粪者的结局分支。'},
  {item: 'accessory_retaliatory_crossed_tree', site: 'site-eceead9c257d94560f78', name: '回击交错树',
    targets: ['weapon_obsidian_lamina', 'spell_furious_blade_of_ansbach'],
    cue: '在幽影城保藏库协助蕾妲对付安帕赫，战后向大道旁十字记号的蕾妲报告。这会中断安帕赫的后续任务。'},
  {item: 'armor_eccentric_s_armor', site: 'site-50f99f53452228be2aea', name: '奇异骑士铠甲',
    targets: ['item_ancient_dragon_smithing_stone'],
    cue: '红色和金色记号只能完成其中一次。选择红色记号会结束瑟濂的委托，选择金色记号会结束杰廉的委托。'},
];

const names = new Map(cases.map(row => [row.item, row.name]));
names.set('item_mending_rune_of_the_fell_curse', '忌讳诅咒的修复卢恩');
names.set('weapon_obsidian_lamina', '黑曜薄刀');
names.set('spell_furious_blade_of_ansbach', '安帕赫的狂刃');
names.set('item_ancient_dragon_smithing_stone', '古龙岩锻造石');

const photo = (page, key) => page.screenshot({path: join(out, key + '.png'), animations: 'disabled'});
const occurrences = (text, cue) => text.split(cue).length - 1;

async function verify(page, url, scenario, record) {
  const {site, item, name, cue, targets} = scenario;
  await page.goto(url + '?' + new URLSearchParams({page: 'guide', item, site}));
  const panel = page.locator('#page');
  await panel.locator('.start-guide').waitFor();
  assert.equal(await panel.locator('h1').innerText(), name);
  const warning = panel.locator('.consequence.warn');
  assert.equal(await warning.count(), 1);
  assert(await warning.isVisible());
  record.warning = await warning.innerText();
  assert(record.warning.includes(cue), cue);
  record.visibleCount = occurrences(await panel.innerText(), cue);
  assert.equal(record.visibleCount, 1, '取法原句须在页面上出现一次');
  for (const selector of ['.start-guide', '[data-action="claim"]']) {
    const control = panel.locator(selector);
    assert(await control.isVisible(), selector);
    assert(await control.evaluate(el => {
      const notice = document.querySelector('#page .consequence.warn');
      return !!(notice.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        notice.getBoundingClientRect().bottom <= el.getBoundingClientRect().top + 1;
    }), '应在操作之前说明后果 · ' + selector);
  }
  const share = panel.locator('.share summary');
  await share.click();
  const instructions = await page.getByLabel('文字走法', {exact: true}).inputValue();
  record.sharedCount = occurrences(instructions, cue);
  assert.equal(record.sharedCount, 1, '分享文字须包含一次原句');
  await share.click();

  // Other rewards in the same bundle must not count as alternate outcomes.
  // 同一次领取的套装部件不能充当其他结局。
  const branches = panel.locator('details.branches');
  assert.equal(await branches.count(), 1);
  assert.equal(await branches.evaluate(el => el.open), false);
  await branches.locator('summary').click();
  const choices = branches.locator('[data-action="item"]');
  record.choices = await choices.evaluateAll(rows => rows.map(el => el.dataset.id));
  const target = targets.find(id => record.choices.includes(id));
  assert(target, '缺少可切换的取法 · ' + targets.join(' / '));
  const choice = choices.and(page.locator('[data-id="' + target + '"]'));
  assert(await choice.isVisible());
  await branches.scrollIntoViewIfNeeded();
  await photo(page, site);
  await choice.click();
  await page.getByRole('heading', {name: names.get(target), level: 1, exact: true}).waitFor();
  record.opened = new URL(page.url()).searchParams.get('item');
  assert.equal(record.opened, target);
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
    const page = await browser.newPage({viewport: {width: 820, height: 1180}});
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
