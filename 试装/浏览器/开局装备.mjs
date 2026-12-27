import assert from 'node:assert/strict';

const action = (page, key) => page.locator('#page [data-action="' + key + '"]');

export async function checkLoadout(page, url, capture, grouped) {
  const equipment = page.locator('.equipment');
  const pair = () => equipment.locator('select').evaluateAll(rows => rows.map(el => el.value));
  const gift = page.locator('#page select[data-field="gift"]');
  await page.goto(url + '?start=2006&compare=2001&gift=100306');
  await gift.waitFor();
  assert.deepEqual(await pair(), ['武士', '剑士']);
  assert.equal(await gift.inputValue(), 'item_stonesword_key');
  assert.equal(await equipment.getByText('短弯刀', {exact: true}).count(), 2);
  await capture(page, 'samurai');
  await equipment.getByText('火箭 × 10', {exact: true}).click();
  await action(page, 'preview').first().waitFor();
  assert.equal(await page.locator('#page h1').innerText(), '火箭');
  assert.equal(new URL(page.url()).searchParams.get('form'), '火箭');
  const places = action(page, 'preview');
  assert.equal(await places.count(), grouped ? 9 : 10);
  if (grouped) {
    const paired = places.filter({hasText: '同一地点有 2 条走法'});
    assert.equal(await paired.count(), 1);
    await paired.click();
    const alternative = page.getByRole('button', {name: /同一地点的另一条路线/});
    await alternative.waitFor();
    assert.deepEqual(new Set([await paired.getAttribute('data-id'), await alternative.getAttribute('data-id')]),
      new Set(['site-1184a1e70b06bd919598', 'site-6115d5caf15e45216b23']));
  }
  assert.match(await page.locator('#page').innerText(), /备用箭袋 · 火箭 × 10/);
  await capture(page, 'fire-arrow');
  await action(page, 'back').filter({hasText: '比较开局装备'}).click();
  await gift.waitFor();
  assert.deepEqual(await pair(), ['武士', '剑士']);
  assert.equal(await gift.inputValue(), 'item_stonesword_key');
  await equipment.locator('select').first().selectOption('剑士');
  await equipment.locator('select[data-field="compare"][data-previous="武士"]').waitFor();
  await gift.selectOption('item_golden_seed');
  await page.locator('#page .row[aria-current="true"][data-id="item_golden_seed"]').waitFor();
  await page.reload();
  await gift.waitFor();
  assert.deepEqual(await pair(), ['剑士', '武士']);
  assert.equal(await gift.inputValue(), 'item_golden_seed');
  for (const bad of ['start=2001&compare=2001', 'gift=100306', 'start=2005&gift=100310']) {
    await page.goto(url + '?' + bad);
    await page.getByRole('heading', {name: '找不到这组出身和遗物'}).waitFor();
    assert.equal(await equipment.count(), 0);
  }
}

// A genuine pickup mixed with the wrong form must return to the matching alternatives.
// 旧链接若把真实地点和错误款式配在一起，只能返回该款式的备选地点。
export async function checkHeadband(page, url, grouped) {
  const query = new URLSearchParams({item: 'armor_commoner_s_headband', source: 'src-304d3218499602138a80',
    site: 'site-65cd8b8fce2de093a1fb', form: '居民头巾'});
  await page.goto(url + '?' + query);
  await action(page, 'preview').first().waitFor();
  assert.match(await page.locator('#page .warn').first().innerText(), /原地点提供的是「居民头巾（轻装）」/);
  assert.equal(await action(page, 'preview').count(), 1);
  assert.equal(await action(page, 'preview').getAttribute('data-id'), 'site-e23ee0190d16efc6c654');
  assert(!new URL(page.url()).searchParams.has('source'));
  query.set('form', '居民头巾（轻装）');
  await page.goto(url + '?' + query);
  await page.locator('#page .share').waitFor();
  assert.equal(await page.locator('#page h1').innerText(), '居民头巾（轻装）');
  await checkRewardLinks(page, url);
  const context = await page.context().browser().newContext({viewport: page.viewportSize()});
  try {
    await checkTodoForms(await context.newPage(), url, grouped);
  } finally {
    await context.close();
  }
}

async function checkForm(page, form, site) {
  const choices = action(page, 'preview');
  await choices.first().waitFor();
  assert.equal(await page.getByLabel('实际奖励').inputValue(), form);
  assert.equal(new URL(page.url()).searchParams.get('form'), form || null);
  if (site) {
    assert.equal(await choices.count(), 1);
    assert.equal(await choices.getAttribute('data-id'), site);
  }
}

async function checkRewardLinks(page, url) {
  // The reverse conversion and its ingredient are separate links to the same upgraded ashes.
  // 反向转换和材料各有一个入口，两处都应指向相同强化等级的骨灰。
  const ashes = '约兰与安娜＋１０';
  for (const reverse of [true, false]) {
    await page.goto(url + '?item=item_swordhand_of_night_jol_n&site=site-646b0dc0269640c05dff&source=src-9fe96ea3535651e1859e');
    await page.getByRole('heading', {name: '“黑夜剑士”约兰＋１０', exact: true}).waitFor();
    if (reverse) {
      await page.locator('.branches summary').click();
      const back = page.locator('.branches button');
      assert((await back.innerText()).includes(ashes));
      await back.click();
    } else {
      await page.getByRole('button', {name: '查看' + ashes + '的取法', exact: true}).click();
    }
    await checkForm(page, ashes, 'site-de7285cfc44a21c296ba');
  }
  const light = '火焰主教铠甲（轻装）';
  await page.goto(url + '?item=armor_fire_prelate_gauntlets&site=site-5a66cde7907cd513a11b&source=src-a1430ad5f89035844d76');
  await page.locator('#page summary').filter({hasText: '其他物品'}).click();
  await action(page, 'item').filter({hasText: light}).click();
  await checkForm(page, light, 'site-5a66cde7907cd513a11b');
}

async function checkTodoForms(page, url, grouped) {
  const heading = '选择领取地点 · ' + (grouped ? 69 : 74);
  await page.goto(url + '?' + new URLSearchParams({item: 'armor_commoner_s_headband', form: '居民头巾'}));
  const add = async () => {
    await action(page, 'todo').filter({hasText: '加入待办'}).click();
    await action(page, 'todo').filter({hasText: '移出待办'}).waitFor();
  };
  await add();
  await page.getByLabel('实际奖励').selectOption('');
  await page.getByText(heading, {exact: true}).waitFor();
  await add();
  const rows = page.locator('.todo [data-action="item"]').filter({hasText: '居民头巾'});
  const all = '全部款式与等级';
  for (const form of ['居民头巾', '']) {
    await page.locator('nav [data-action="cycle"]').click();
    await page.getByText('我的待办 · 2', {exact: true}).waitFor();
    assert.equal(await rows.count(), 2);
    await rows.filter(form ? {hasNotText: all} : {hasText: all}).click();
    await checkForm(page, form, form && 'site-e23ee0190d16efc6c654');
  }
  assert.equal(await page.getByText(heading, {exact: true}).count(), 1);
}
