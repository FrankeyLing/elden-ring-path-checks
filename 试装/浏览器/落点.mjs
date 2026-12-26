import assert from 'node:assert/strict';
import {realpathSync} from 'node:fs';
import {launch, stageSite, stop} from './本机服务.mjs';
import {assumeLanding, substitute} from './故障样例.mjs';

const [web, pack] = process.argv.slice(2).map(path => realpathSync(path));
const start = 'grace_first_step', landing = 'grace_caelem_ruins';
const bolt = 'site-d238a819b91b9c8f0afe';

async function check(browser, url, broken) {
  const context = await browser.newContext({serviceWorkers: 'block'});
  try {
    if (broken) await substitute(context, '**/player/platform/places.js', bytes => assumeLanding(bytes, landing));
    // Observe answers at the worker boundary before the view formats distances and errors.
    // 在页面格式化距离和提示前，先核对后台线程返回的原始答案。
    await context.addInitScript(() => {
      globalThis.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          this.addEventListener('message', ({data: {result}}) => {
            if (result?.answers?.travel && result.available) globalThis.answer = result.answers.travel;
            if (result?.choices) globalThis.locationsRead = result.choices;
          });
        }
      };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(16000);
    const action = (kind, id) => page.locator('#page [data-action="' + kind + '"]' +
      (id ? '[data-id="' + id + '"]' : ''));
    await page.goto(url + '?page=guide&item=weapon_sword_of_st_trina&from=' + start);
    await action('graces').first().click();
    await action('lit', start).click();
    await action('lit', start).and(page.locator('[aria-checked="true"]')).waitFor();
    assert.notEqual(await action('lit', landing).getAttribute('aria-checked'), 'true');
    await action('origin', start).click();
    await action('availability').click();
    await action('availability').and(page.locator('[aria-pressed="true"]')).waitFor();
    const plan = await page.evaluate(() => [answer.state, answer.reason ?? null]);
    const travel = action('mode', 'travel');
    const explanation = await travel.locator('small').first().innerText();
    assert.deepEqual(plan, broken ? ['available', null] : ['blocked', 'unlit-arrival']);
    assert.equal(await travel.isEnabled(), broken);
    assert.equal(explanation.includes('请确认落点赐福已点亮'), !broken);
    assert.match(await action('mode', 'walk').innerText(), /3026 米/);
    if (broken) assert.match(await travel.innerText(), /272 米/);

    await page.locator('#search').fill('爆炸弩箭');
    await page.locator('#search').press('Enter');
    await action('item', 'weapon_explosive_bolt').click();
    const row = action('preview', bolt);
    const distance = await row.locator('i').innerText();
    const approach = await page.evaluate(id => locationsRead.find(c => c.site.siteId === id).approach, bolt);
    assert.equal(approach.transfers, Number(broken));
    assert.equal((await row.innerText()).includes('传送 1 次'), broken);
    assert.equal(distance, broken ? '104 米' : '2858 米');
    return {broken, plan, explanation, distance, transfers: approach.transfers};
  } finally {
    await context.close();
  }
}

const browser = await launch();
try {
  for (const mode of ['local', 'dual']) {
    const site = await stageSite(web, pack, mode);
    try {
      for (const broken of [false, true]) {
        const result = await check(browser, site.url, broken);
        console.log(JSON.stringify({mode, manifest: site.configuration.pin.manifest.sha256, ...result}));
      }
    } finally {
      stop(site.player, site.resources);
    }
  }
} finally {
  await browser.close();
}
