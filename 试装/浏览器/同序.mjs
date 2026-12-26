import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

// Preserve player-visible order. Never sort the responses to make two runs agree.
// 保留玩家看到的顺序，比较前不对两端结果重新排序。
export async function recordParity({url, open, pin}) {
  const page = await open({width: 1180, height: 850});
  const result = {schema: 'player-parity@1', pin, searches: [], routes: []};
  const action = (kind, id) => page.locator('#page [data-action="' + kind + '"]' +
    (id ? '[data-id="' + id + '"]' : ''));
  const rows = async kind => {
    const items = action(kind);
    await items.first().waitFor();
    return items.evaluateAll(list => list.map(row => ({
      id: row.dataset.id, text: row.innerText, disabled: row.disabled,
    })));
  };
  const guide = async (item, site) => {
    const params = new URLSearchParams({page: 'guide', item, site});
    await page.goto(url + '?' + params);
    await action('claim').first().waitFor();
  };

  await page.goto(url);
  await page.locator('.erm-map[data-plane="M00"]').waitFor();
  for (const term of ['锻造石（４）', '熏火教堂', '黄金树立誓']) {
    await page.locator('#search').fill(term);
    await page.locator('#search').press('Enter');
    await page.getByRole('heading', {name: term, exact: true}).waitFor();
    result.searches.push({term, rows: await rows('item')});
  }

  await guide('spell_the_flame_of_frenzy', 'site-062f670605a773c622e9');
  await action('todo').click();
  await action('todo').filter({hasText: '移出待办'}).waitFor();
  await guide('weapon_flame_crest_wooden_shield', 'site-21193476b30879473988');
  await action('claim').first().click();
  await action('claim').filter({hasText: '撤销领取'}).waitFor();
  await action('nearby').click();
  result.nearby = await rows('junction');
  assert.match(result.nearby[0].text, /癫火/);

  await page.goto(url + '?page=guide&item=weapon_sword_of_st_trina&from=grace_first_step');
  await action('graces').click();
  for (const id of ['grace_first_step', 'grace_caelem_ruins']) {
    const toggle = action('lit', id);
    await toggle.click();
    await toggle.and(page.locator('[aria-checked="true"]')).waitFor();
  }
  await action('origin', 'grace_first_step').click();
  await action('availability').click();
  await action('mode', 'travel').filter({hasText: '传送 1 次'}).waitFor();
  result.options = await rows('mode');
  for (const mode of ['walk', 'travel']) {
    await action('mode', mode).click();
    await page.getByText(mode === 'walk' ? /3026 米.*101 步/ : /272 米.*16 步/).waitFor();
    const target = Object.fromEntries(new URL(page.url()).searchParams);
    assert.equal(target.site, 'site-24b1ad210cc0d6442499');
    await page.locator('#page summary').filter({hasText: /文字走法|分享原路线/}).click();
    const text = await page.getByLabel('文字走法', {exact: true}).inputValue();
    assert(text.includes('托莉娜剑'));
    result.routes.push({mode, target, gates: await rows('gate'),
      steps: createHash('sha256').update(text).digest('hex')});
  }
  assert.notEqual(result.routes[0].steps, result.routes[1].steps);
  await page.close();
  return result;
}
