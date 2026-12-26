import assert from 'node:assert/strict';

const action = (page, key) => page.locator('#page [data-action="' + key + '"]');

export async function checkLoadout(page, url, capture) {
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
  assert.equal(await action(page, 'preview').count(), 10);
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
export async function checkHeadband(page, url) {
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
}
