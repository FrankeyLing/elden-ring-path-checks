import assert from 'node:assert/strict';
import {hasMixedRoutes} from '../版本.mjs';

const island = 'grace_limgrave_main_church_of_dragon_communion';
const coast = 'grace_limgrave_main_coastal_cave';
const cave = 'grace_mountaintops_main_cave_of_forlorn';
const inner = 'grace_inner_consecrated_snowfield';
const fog = 'session:solo-play';

export async function verifyReturns(page, url, report, version) {
  const panel = page.locator('#page');
  const action = (key, id) => panel.locator('[data-action="' + key + '"][data-id="' + id + '"]');
  const visit = args => page.goto(url + '?' + new URLSearchParams(args));
  const steps = panel.locator('[data-action="step"]');
  async function swap(from, destination) {
    await page.locator('#swap').click();
    await page.waitForURL(u => u.searchParams.get('from') === from && u.searchParams.get('destination') === destination);
    await panel.locator('.itinerary').waitFor();
  }
  async function confirm(id) {
    const button = action('seal', id).filter({hasText: /^确认/});
    await button.waitFor();
    assert.equal(await panel.locator('[data-action="destination"], [data-action="step"]').count(), 0, id);
    await button.click();
    await button.waitFor({state: 'detached'});
  }

  // A swap keeps the boss victory or the seal, but the fog must be checked on every new trip.
  // 交换起终点后沿用本周目的战胜和解封记录。新行程要重新确认联机雾墙。
  for (const [from, destination, flag, meters, count, back] of [
    [island, coast, 'flag:31150800', 483, 28, 469],
    [cave, inner, 'flag:1050560570', 478, 20, 478],
  ]) {
    const snow = from === cave;
    await visit({page: 'march', from, destination});
    await action('seal', flag).waitFor();
    assert.match(await panel.innerText(), snow ? /两把石剑钥匙.*结束多人联机/s : /两名亚人首领/);
    await confirm(flag);
    if (snow) await confirm(fog);
    await steps.first().waitFor();
    const text = await panel.innerText();
    assert(text.includes(meters + ' 米 · ' + count + ' 步'));
    assert.match(text, snow ? /分两次跳上岩阶.*西侧凸出的岩台.*走出安身洞窟/s
      : /不要使用地上的返回点.*两名亚人首领.*原地起跳.*小平台/s);
    for (const [start, end, length] of [[destination, from, back], [from, destination, meters]]) {
      await swap(start, end);
      if (snow) await confirm(fog);
      const walk = action('destination', end);
      await walk.waitFor();
      assert.equal(await walk.innerText(), '步行到这里 · ' + length + ' 米');
      assert.equal(await action('seal', flag).count(), 0);
      if (snow) assert.match(await action('seal', fog).innerText(), /本次已结束联机.*撤销确认/);
    }
  }
  report.cases.push('coastal-chief-return', 'snowfield-seal-return');

  // A mounted link belongs only in the guided list. Check its direction and both map anchors.
  // 骑乘只能列入分段走法。核对骑乘方向和虚线两端的地标。
  const tomb = 'grace_mountaintops_main_giant_conquering_hero_s_grave', grave = 'grace_giants_gravepost';
  await visit({page: 'graces', from: tomb});
  await panel.locator('[data-action="served"]').click();
  await panel.locator('[data-action="served"][aria-pressed="true"]').waitFor();
  assert.equal(await panel.locator('[data-action="end"]').count(), 0);
  const destinations = hasMixedRoutes(version, 85) ? 241 : 237;
  await panel.locator('.guide-alternative').filter({hasText: '查看分段走法 · ' + destinations + ' 处'}).click();
  await action('end', grave).waitFor();
  assert.equal(await panel.locator('[data-action="end"]').count(), destinations);
  assert.match(await action('end', grave).innerText(), /分段走法/);
  await action('end', grave).click();
  const written = panel.locator('.waypoints');
  await written.waitFor();
  const ascent = await written.innerText();
  assert.match(ascent, /实线到升降机下站西侧的通道.*乘升降机上行.*墓门.*灵马二段跳.*从雪坡西北侧的岩台沿实线走到巨人墓碑/s);
  assert.match(ascent, /墓门已打开.*升降机已启用.*灵马托雷特.*尚未实走/s);
  assert.equal(await panel.locator('[data-action="destination"]').count(), 0);
  await swap(grave, tomb);
  await written.filter({hasText: '升降机下行'}).waitFor();
  assert.match(await written.innerText(), /单向落差.*二段跳.*升降机下行/s);
  report.cases.push('mounted-tomb-return');
}
