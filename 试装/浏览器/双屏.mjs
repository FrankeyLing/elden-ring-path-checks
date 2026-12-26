import assert from 'node:assert/strict';
import {mkdir, readFile, realpath, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openEdition} from '@elden-ring-path/program/release';
import {launch, stageSite, stop} from './本机服务.mjs';

const [webRoot, packRoot, out, mode = 'local'] = process.argv.slice(2);
assert(out && process.argv.length <= 6 && ['local', 'dual'].includes(mode),
  'Expected WEB PACK OUTPUT [local|dual]');
const web = await realpath(webRoot), pack = await realpath(packRoot);
const key = 'exile';
const screens = [['电脑版演示', 1280, 720], ['手机版演示', 390, 844]];
const report = {mode, key, observations: [], gestures: [], storage: [], errors: []};
const calls = [];
const button = (page, name) => page.getByRole('button', {name, exact: true});
const jump = (page, n) => button(page, '跳到第' + n + '步');
const capture = (page, name) => page.screenshot({path: join(out, name + '.png'), animations: 'disabled'});
let browser, site, steps;

// Match the delivered instructions, including the step number when two landings share a title.
// 同一路线上可能有两个同名落点，所以要同时核对步号、标题和成品包里的指引原文。
async function observe(page, phase, n) {
  const [, , , title, hint] = steps[n - 1];
  await page.waitForFunction(({n, total, title, hint}) => {
    const frames = [...document.querySelectorAll('iframe')];
    const compact = s => s.replace(/\s/g, '');
    return frames.length === 2 && document.body.innerText.includes(title) && frames.every(frame => {
      const text = compact(frame.contentDocument?.body?.innerText ?? '');
      return text.includes('第' + n + '/' + total + '步') && text.includes(compact(title)) && text.includes(compact(hint));
    });
  }, {n, total: steps.length, title, hint});
  const pair = [];
  for (const [name, width, height] of screens) {
    const frame = page.locator('iframe[title="' + name + '"]');
    assert(await frame.isVisible(), name);
    const child = await frame.evaluate(f => ({
      size: [f.contentWindow.innerWidth, f.contentWindow.innerHeight], inert: f.inert,
      paired: new URL(f.contentWindow.location.href).searchParams.getAll('paired'),
    }));
    assert.deepEqual(child.size, [width, height], name);
    assert.deepEqual(child.paired, ['1'], name);
    assert(child.inert, name);
    pair.push(child);
  }
  report.observations.push({phase, n, title, hint, pair});
}

// Send real input to the top page. Calling an event handler in a child would bypass inert.
// 从父页面送入真实操作。直接调用子页事件处理函数会绕过禁止交互的设置。
async function gestures(page) {
  for (const [name] of screens) {
    const frame = page.locator('iframe[title="' + name + '"]');
    await frame.scrollIntoViewIfNeeded();
    const box = await frame.boundingBox();
    assert(box && box.width > 20 && box.height > 20, name);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 8, y + 8, {steps: 3});
    await page.mouse.up();
    await page.touchscreen.tap(x, y);
    await page.mouse.wheel(0, 40);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const events = await frame.evaluate(f => f.contentWindow.reviewGestures);
    assert.deepEqual(events, [], name);
    report.gestures.push({name, events});
  }
}

async function exercise(page, reduced) {
  await page.goto(site.url + '?review=' + key);
  await button(page, reduced ? '继续' : '暂停').waitFor();
  await observe(page, reduced ? 'reduced' : 'start', 1);
  if (!reduced) {
    await observe(page, 'automatic', 2);
    await button(page, '暂停').click();
    await button(page, '继续').waitFor();
    await page.clock.fastForward(15000);
    await observe(page, 'paused', 2);
    return;
  }
  await page.clock.fastForward(15000);
  await gestures(page);
  await observe(page, 'still', 1);
  await capture(page, 'paired');
  await button(page, '下一步').click();
  await observe(page, 'next', 2);
  await button(page, '上一步').click();
  await observe(page, 'previous', 1);
  await button(page, '继续').click();
  await button(page, '暂停').waitFor();
  await observe(page, 'resumed', 2);
  await button(page, '暂停').click();
  for (let n = 1; n <= steps.length; n++) {
    await jump(page, n).click();
    await observe(page, 'jump', n);
  }
  await capture(page, 'last');
  await button(page, '重播').click();
  await observe(page, 'restart', 1);
}

async function scenario(name, reducedMotion) {
  const context = await browser.newContext({viewport: {width: 1800, height: 1080},
    reducedMotion, hasTouch: true, serviceWorkers: 'block'});
  const page = await context.newPage();
  page.setDefaultTimeout(16000);
  page.on('pageerror', error => report.errors.push(error.message));
  await page.clock.install();
  await page.addInitScript(() => {
    window.reviewGestures = [];
    for (const type of ['pointerdown', 'touchstart', 'wheel']) {
      window.addEventListener(type, e => { if (e.isTrusted) window.reviewGestures.push(type); }, true);
    }
  });
  try {
    if (name === 'invalid') {
      await page.goto(site.url + '?review=unknown-review-key');
      await page.getByText('无法打开双屏演示').first().waitFor();
      assert.equal(await page.locator('iframe').count(), 0);
      await capture(page, 'invalid');
    } else {
      await exercise(page, reducedMotion === 'reduce');
    }
    // Opening a demo in a clean context must not even initialize a player profile.
    // 空白环境中打开演示时也不能创建角色或周目数据库。
    const {origins} = await context.storageState({indexedDB: true});
    const stored = origins.flatMap(o => [...o.localStorage, ...(o.indexedDB ?? [])]);
    report.storage.push({name, entries: stored.length});
    assert.equal(stored.length, 0, name);
  } catch (error) {
    await capture(page, 'failed-' + name).catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

await mkdir(out, {recursive: true});
try {
  site = await stageSite(web, pack, mode, calls);
  const {pin} = site.configuration;
  const edition = await openEdition(path => readFile(join(pack, path)), pin);
  const guide = (await edition.registry('featured')).guides[key];
  const route = await edition.route(guide.routeId, guide.origin);
  steps = route.guide.steps;
  assert(steps.length >= 3);
  Object.assign(report, {pin, route: route.id, total: steps.length, page: site.player.host,
    data: site.resources?.host ?? site.player.host});
  browser = await launch();
  await scenario('invalid', 'reduce');
  await scenario('reduced', 'reduce');
  await scenario('autoplay', 'no-preference');
  assert.deepEqual(report.errors, []);
  console.log(JSON.stringify({mode, key, steps: steps.length, observations: report.observations.length, passed: true}));
} catch (error) {
  report.errors.push(error.message);
  throw error;
} finally {
  if (site) stop(site.player, site.resources);
  await browser?.close();
  report.requests = calls.length;
  await writeFile(join(out, 'review.json'), JSON.stringify(report, null, 2) + '\n');
}
