import assert from 'node:assert/strict';
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack, out, mode] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode));
mkdirSync(out);
const browser = await launch();
let site;
try {
  site = await stageSite(realpathSync(web), realpathSync(pack), mode);
  const page = await browser.newPage({viewport: {width: 1180, height: 820}});
  page.setDefaultTimeout(15000);
  const action = key => page.locator('#page [data-action="' + key + '"]');
  const go = (item, place) => page.goto(site.url + '?page=guide&item=' + item + '&site=' + place);
  async function scan() {
    await action('nearby').first().click();
    const done = page.locator('#page [data-action="more"]:enabled, #page [data-action="fallback"]').first();
    await done.waitFor();
    for (let n = 0; n < 6 && await action('more').count(); n++) {
      const before = await action('more').elementHandle();
      await action('more').click();
      await before.waitForElementState('hidden');
      await done.waitFor();
    }
  }
  await go('item_root_resin', 'site-b61de7cb2181b7f117d1');
  await scan();
  const restart = await action('fallback').allTextContents();
  assert.equal(restart.length, 1);
  assert.match(restart[0], /人骨碎片/);
  assert.match(await page.locator('#page').innerText(), /从原赐福重新出发/u);
  await page.screenshot({path: join(out, 'restart.png'), animations: 'disabled'});
  // Add the longer trip first so that insertion order cannot satisfy the distance check.
  // 先登记更远的目标，防止误按登记顺序排列也能通过。
  for (const [item, place] of [['weapon_sword_of_st_trina', 'site-24b1ad210cc0d6442499'],
      ['spell_the_flame_of_frenzy', 'site-062f670605a773c622e9']]) {
    await go(item, place);
    await action('todo').click();
    await action('todo').filter({hasText: '移出待办'}).waitFor();
  }
  await go('armor_gelmir_knight_helm', 'site-0249d004025ba588144a');
  await action('claim').first().click();
  await scan();
  const danger = page.locator('[data-id="obstruction"][data-kind="danger"]');
  await danger.waitFor();
  assert.match(await page.locator('#page').innerText(), /单向落点.*9\.9 米/);
  assert.equal(await action('detour').count(), 0);
  const options = action('fallback');
  const rows = await options.allTextContents();
  assert.equal(rows.length, 2);
  assert.match(rows[0], /癫火.*173 米.*病村/);
  assert.match(rows[1], /托莉娜剑.*272 米.*奇列姆废墟/);
  await danger.waitFor();
  await page.locator('#page').evaluate(el => {el.scrollTop = 0;});
  await page.screenshot({path: join(out, 'landing.png'), animations: 'disabled'});
  await options.first().click();
  await action('step').first().waitFor();
  const params = new URL(page.url()).searchParams;
  assert.equal(params.get('item'), 'spell_the_flame_of_frenzy');
  assert.equal(params.get('site'), 'site-062f670605a773c622e9');
  assert.equal(params.get('from'), 'grace_limgrave_weeping_peninsula_ailing_village_outskirts');
  await go('item_melted_mushroom', 'site-45754919228ac18d3abc');
  await action('nearby').click();
  const entrance = page.locator('[data-id="detour"][data-kind="fork"]');
  await entrance.waitFor();
  await danger.waitFor();
  await entrance.click();
  const toggle = action('detour');
  await toggle.and(page.locator('[aria-expanded="true"]')).waitFor();
  await page.locator('[data-id="ledge"][data-kind="end"]').waitFor();
  const panel = page.locator('#page');
  assert.match(await panel.innerText(), /第 9 步.*第 19 步.*上沿/);
  const steps = await panel.locator('details summary').allTextContents();
  assert.equal(steps.length, 11);
  assert.match(steps.at(-1), /^19 .*拉杆/u);
  const drop = page.locator('[data-id="drop:10"][data-kind="danger"]');
  assert.match(await drop.getAttribute('aria-label'), /第 10 步，向下约 4\.3 米/);
  await drop.click();
  assert.equal(await panel.locator('details[open] summary:focus').innerText(), steps[1]);
  await panel.getByText(/如果书架房间的门打不开/).waitFor();
  await panel.evaluate(el => {el.scrollTop = 0;});
  await page.screenshot({path: join(out, 'detour.png'), animations: 'disabled'});
  await toggle.click();
  await toggle.and(page.locator('[aria-expanded="false"]')).waitFor();
  assert.equal(await panel.locator('details').count(), 0);
  assert.match(await toggle.innerText(), /234 米/);
  writeFileSync(join(out, 'results.json'), JSON.stringify({mode, pin: site.configuration.pin, steps,
    restart, rows, destination: Object.fromEntries(params)}, null, 2));
  console.log(mode, rows);
} finally {
  if (site) stop(site.player, site.resources);
  await browser.close();
}
