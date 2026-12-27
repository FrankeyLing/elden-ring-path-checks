import assert from 'node:assert/strict';
import {hasWyndhamSeal} from '../版本.mjs';

const favor = {name: '黄金树的恩惠', item: 'accessory_erdtree_s_favor',
  source: 'src-9d2d5808cf84ed0279db', site: 'site-95f6eb88cfcb6b3a9d8c'};
const seal = {name: '龙飨印记', item: 'weapon_dragon_communion_seal',
  source: 'src-04600aca86f7ecb73fab', site: 'site-6c017832a1ed4cdb248e'};

export async function checkSharedSeal(page, url, capture, toolVersion) {
  const guide = page.locator('#page');
  const gate = guide.locator('[data-action="gate"]');
  const keys = guide.locator('.key-count');

  async function visit({name, item, source, site}) {
    const address = new URL(url);
    address.search = new URLSearchParams({item, source, site}).toString();
    await page.goto(address.href);
    await guide.locator('.start-guide').waitFor();
    assert.equal(await guide.locator('h1').innerText(), name);
    assert.equal(new URL(page.url()).searchParams.get('site'), site);
  }

  // The statue and doorway share one flag. Only the statue spends keys.
  // 雕像和门洞共用一个机关编号，只有在雕像前解封时才消耗钥匙。
  async function check(opened, photo) {
    await guide.locator('.start-guide').waitFor();
    // Wait for the saved state before counting buttons. The old guide can still be visible after a click.
    // 点击后旧攻略可能短暂保留。等新状态显示后再核对按钮数量。
    await gate.filter({hasText: opened ? '撤销开门记录' : '本周目已打开'}).waitFor();
    assert.equal(await gate.count(), 1, await guide.locator('h1').innerText());
    assert.equal(await gate.getAttribute('data-id'), 'flag:18000570');
    assert.deepEqual(await keys.allInnerTexts(), opened ? [] : ['准备 2 把石剑钥匙']);
    const text = await guide.innerText();
    if (opened) assert.doesNotMatch(text, /石剑钥匙/);
    else assert.equal(text.match(/准备 2 把石剑钥匙/g)?.length, 1);
    if (photo) {
      await (opened ? gate : keys).scrollIntoViewIfNeeded();
      await capture(page, photo);
    }
  }

  await visit(favor);
  await check(false, 'fringefolk-favor');
  await gate.click();
  await check(true);
  await visit(seal);
  await check(true);
  await page.reload();
  await check(true, 'fringefolk-open');
  await gate.click();
  await check(false);
  await visit(favor);
  await check(false, 'fringefolk-restored');

  await visit({name: '绿龟护符', item: 'accessory_green_turtle_talisman',
    source: 'src-3015547a076a5537d645', site: 'site-18668fc955905a80d37d'});
  const toggle = flag => gate.and(guide.locator('[data-id="flag:' + flag + '"]'));
  const confirm = async (flag, opened) => {
    await toggle(flag).click();
    await toggle(flag).filter({hasText: opened ? '撤销开门记录' : '本周目已打开'}).waitFor();
  };
  assert.equal(await gate.count(), 2);
  await confirm(1045398550, true);
  assert.deepEqual(await keys.allInnerTexts(), ['准备 1 把石剑钥匙']);
  await confirm(1045390570, true);
  assert.equal(await keys.count(), 0);
  await confirm(1045398550, false);
  assert.equal(await keys.count(), 0);
  await confirm(1045390570, false);
  assert.deepEqual(await keys.allInnerTexts(), ['准备 1 把石剑钥匙']);

  // Two nearby statues in Wyndham open different doors.
  // 威达姆地下墓地与废墟的雕像各控制一扇门。
  if (hasWyndhamSeal(toolVersion)) {
    const charm = {name: '雷对蝎', item: 'accessory_lightning_scorpion_charm',
      source: 'src-afd5e2c591e1535dca51', site: 'site-a039f39e45876fb44829'};
    await visit(charm);
    assert.equal(await gate.count(), 1);
    assert.deepEqual(await keys.allInnerTexts(), ['准备 1 把石剑钥匙']);
    await confirm(30070570, true);
    assert.equal(await keys.count(), 0);
    await visit({name: '太阳城盾', item: 'weapon_sun_realm_shield',
      source: 'src-e59bd863dac834803445', site: 'site-c319d18d8dce887f254e'});
    await toggle(1038520570).filter({hasText: '本周目已打开'}).waitFor();
    assert.deepEqual(await keys.allInnerTexts(), ['准备 1 把石剑钥匙']);
    await visit(charm);
    await toggle(30070570).filter({hasText: '撤销开门记录'}).waitFor();
    assert.equal(await keys.count(), 0);
    await confirm(30070570, false);
    assert.deepEqual(await keys.allInnerTexts(), ['准备 1 把石剑钥匙']);
    await gate.scrollIntoViewIfNeeded();
    await capture(page, 'wyndham');
  }

  await visit({name: '玉露', item: 'item_dewgem', source: 'src-c6916fc58a2daf9e7dd9',
    site: 'site-8dd56e39b2d58ac17cd1'});
  const prepare = guide.locator('[data-action="prepare"]');
  assert.deepEqual(await keys.allInnerTexts(), ['准备 1 把魔石剑钥匙']);
  assert.equal(await prepare.getAttribute('data-id'), 'item_imbued_sword_key');
  await confirm(2047440610, true);
  assert.equal(await keys.count(), 0);
  assert.equal(await prepare.count(), 0);
  await confirm(2047440610, false);
  assert.deepEqual(await keys.allInnerTexts(), ['准备 1 把魔石剑钥匙']);
}
