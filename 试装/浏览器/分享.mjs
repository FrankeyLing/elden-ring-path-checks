import assert from 'node:assert/strict';
import {readFileSync, realpathSync} from 'node:fs';
import {join, extname} from 'node:path';
import {installed} from '../../辅助/程序包.mjs';
import {assumeLanding} from './故障样例.mjs';
import {launch} from './本机服务.mjs';
import {downloadProgress} from './周目文件.mjs';
import {example, graces, target} from './分享样例.mjs';

const web = realpathSync(process.argv[2]);
const {program} = installed('release');
const base = 'https://testing.example.org/atlas/';
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json'};
const failures = [];
const action = (page, key) => page.locator('#page [data-action="' + key + '"]');
const mode = (page, key) => action(page, 'mode').and(page.locator('[data-id="' + key + '"]'));
const notice = (page, text) => page.locator('#page').getByText(text, {exact: true}).waitFor();

async function paper(browser) {
  const page = await browser.newPage();
  const bytes = await page.evaluate(() => {
    const sheet = document.createElement('canvas');
    sheet.width = 480;
    sheet.height = 240;
    const pen = sheet.getContext('2d');
    pen.fillStyle = '#f1e4cc';
    pen.fillRect(0, 0, 480, 240);
    return sheet.toDataURL('image/webp').split(',')[1];
  });
  await page.close();
  return Buffer.from(bytes, 'base64');
}

function asset(url, {objects, pin}, site, publicUrl) {
  assert(url.startsWith(site), 'Unexpected network request ' + url);
  const key = new URL(url).pathname.slice(new URL(site).pathname.length) || 'index.html';
  if (key === 'launch.json') return Buffer.from(JSON.stringify({root: './paper/', pin, publicUrl}));
  if (key.startsWith('paper/')) {
    const body = objects.get(key.slice(6));
    assert(body, 'Unregistered fixture ' + key);
    return body;
  }
  assert(/^(?:index\.html|(?:player|core\/dist)\/[\w/-]+\.(?:js|css))$/.test(key), key);
  const path = join(web, key);
  assert.equal(realpathSync(path), path);
  const bytes = readFileSync(path);
  if (key.startsWith('core/dist/')) assert(bytes.equals(readFileSync(join(program, key.slice(5)))), key);
  return bytes;
}

// All requests, including worker reads, resolve in the isolated context. There is no public host.
// 隔离浏览器会拦截所有请求，包括后台线程的读取。测试不会建立公网服务。
async function device(browser, sample, site = base, publicUrl = site) {
  const context = await browser.newContext({serviceWorkers: 'block', viewport: {width: 1180, height: 820}});
  await context.route('**/*', async route => {
    try {
      const url = route.request().url();
      const original = asset(url, sample, site, publicUrl);
      const body = sample.missingCheck && url.endsWith('/player/platform/places.js')
        ? assumeLanding(original, graces[1]) : original;
      const contentType = mime[extname(new URL(url).pathname) || '.html'] ?? 'application/octet-stream';
      await route.fulfill({body, contentType});
    } catch (error) {
      failures.push(error.message);
      await route.abort();
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  return page;
}

async function mark(page, ids) {
  await page.goto(base + '?page=graces');
  for (const id of ids) {
    const toggle = action(page, 'lit').and(page.locator('[data-id="' + id + '"]'));
    await toggle.click();
    await toggle.and(page.locator('[aria-checked="true"]')).waitFor();
  }
}

async function backup(page) {
  await page.goto(base + '?page=cycle');
  return (await downloadProgress(page)).toString('utf8');
}

async function link(page, choice) {
  await mode(page, choice).click();
  await mode(page, choice).and(page.locator('[aria-pressed="true"]')).waitFor();
  const panel = page.locator('.share');
  await panel.locator('summary').click();
  const url = new URL(await panel.getByLabel('原路线链接').inputValue());
  const text = await panel.getByLabel('文字走法').inputValue();
  for (const term of ['白纸桥', '蓝色纸盒', '带一把纸伞', '湿墨', '打开蓝盒']) assert(text.includes(term), term);
  assert.equal(url.origin + url.pathname, base);
  assert.deepEqual([...url.searchParams.keys()], ['share']);
  const share = JSON.parse(url.searchParams.get('share'));
  assert.deepEqual(Object.keys(share).sort(), ['format', 'manifest', 'mode', 'origin', 'refs', 'target']);
  assert.deepEqual(share.target, target);
  assert.equal(share.mode, choice);
  assert.equal(share.origin, graces[0]);
  const first = choice === 'travel' ? {routeId: 'dynamic-fast-travel:' + graces.join(':'), sectionId: 'travel'} :
    {routeId: 'grace-bridge', sectionId: 'approach'};
  assert.deepEqual(share.refs, [{...first, direction: 'forward'},
    {routeId: 'walk-box', sectionId: 'pickup', direction: 'forward'}]);
  return {url: url.href, share};
}

// Sample both spans on the rendered map. The pond remains visible, but teleporting skips the bridge.
// 直接核对画布上的两段线。传送时地图只画池边步行段，白纸桥上不能补线。
async function checkDrawing(page, bridge) {
  await page.waitForFunction(expected => {
    const image = document.querySelector('.erm-map > img')?.getBoundingClientRect();
    const canvas = document.querySelector('.erm-map canvas');
    if (!image || !canvas?.width) return false;
    const bounds = canvas.getBoundingClientRect();
    const pixel = point => {
      const x = (image.left + image.width * point / 480 - bounds.left) * canvas.width / bounds.width;
      const y = (image.top + image.height / 2 - bounds.top) * canvas.height / bounds.height;
      if (x < 1 || y < 1 || x >= canvas.width || y >= canvas.height) return;
      return canvas.getContext('2d').getImageData(x, y, 1, 1).data[3] > 0;
    };
    return pixel(325) && pixel(180) === expected;
  }, bridge);
}

// Return from replanning with the game condition satisfied. The landing alone is unlit.
// 重新规划时确认游戏允许传送，回到原路后，唯一缺少的条件是落点未点亮。
async function checkLanding(browser, sample, url) {
  for (const missingCheck of [false, true]) {
    const page = await device(browser, {...sample, missingCheck});
    try {
      await mark(page, graces.slice(0, 1));
      await page.goto(url);
      await notice(page, '原路线 · 仅供预览');
      await action(page, 'replan').click();
      await action(page, 'availability').click();
      await action(page, 'availability').and(page.locator('[aria-pressed="true"]')).waitFor();
      await page.goBack();
      await notice(page, missingCheck ? '朋友分享的原路线' : '原路线 · 仅供预览');
      assert.equal(await action(page, 'claim').count(), Number(missingCheck));
      assert.equal((await page.locator('#page').innerText()).includes('请核对传送条件'), !missingCheck);
    } finally {
      await page.context().close();
    }
  }
}

async function exercise(sender, visitor) {
  await mark(sender, graces);
  await mark(visitor, graces.slice(0, 1));
  const before = await backup(sender), other = await backup(visitor);
  assert.equal(JSON.parse(before).records.length, 2);
  assert.equal(JSON.parse(other).records.length, 1);
  await sender.goto(base + '?page=guide&item=' + target.itemId + '&from=' + graces[0]);
  await action(sender, 'availability').click();
  await mode(sender, 'travel').filter({hasText: '传送 1 次'}).waitFor();
  const walk = await link(sender, 'walk');
  const transfer = await link(sender, 'travel');
  for (const page of [sender, visitor]) {
    await page.goto(transfer.url);
    await notice(page, '原路线 · 仅供预览');
    await notice(page, '蓝色纸盒');
    await checkDrawing(page, false);
    assert.match(await page.locator('#page').innerText(), /请核对传送条件.*白纸桥.*墨池/);
    assert.equal(await action(page, 'claim').count(), 0);
    assert.equal(await action(page, 'guide').count(), 0);
  }
  await action(visitor, 'replan').click();
  await notice(visitor, '已重新规划 · 返回原路线');
  await notice(visitor, '蓝色纸盒');
  await checkDrawing(visitor, true);
  const replanned = new URL(visitor.url()).searchParams;
  assert.equal(replanned.get('site'), target.siteId);
  assert.equal(replanned.get('mode'), 'walk');
  assert.match(await mode(visitor, 'walk').innerText(), /290 米/);
  await visitor.goBack();
  await notice(visitor, '原路线 · 仅供预览');
  assert.equal(visitor.url(), transfer.url);
  await checkDrawing(visitor, false);
  await visitor.goto(walk.url);
  await notice(visitor, '朋友分享的原路线');
  await action(visitor, 'claim').waitFor();
  await visitor.locator('.start-guide summary').click();
  await action(visitor, 'guide').first().click();
  await visitor.locator('.step').waitFor();
  await visitor.reload();
  await visitor.locator('.step').waitFor();

  const amend = patch => base + '?' + new URLSearchParams({share: JSON.stringify({...walk.share, ...patch})});
  await visitor.goto(amend({manifest: 'a'.repeat(64)}));
  await visitor.locator('#page').getByText(/原路线已无法还原/).waitFor();
  assert.equal(await action(visitor, 'claim').count(), 0);
  await action(visitor, 'replan').click();
  await notice(visitor, '已重新规划 · 返回原路线');
  const updated = new URL(visitor.url()).searchParams;
  assert.equal(updated.get('site'), target.siteId);
  assert.equal(updated.get('from'), graces[0]);
  assert.match(await mode(visitor, 'walk').innerText(), /290 米/);
  await checkDrawing(visitor, true);

  await visitor.goto(amend({manifest: 'a'.repeat(64), origin: 'grace_retired'}));
  await action(visitor, 'replan').click();
  await notice(visitor, '已重新规划 · 返回原路线');
  assert.equal(new URL(visitor.url()).searchParams.has('from'), false);
  await checkDrawing(visitor, false);

  await visitor.goto(amend({target: {...target, siteId: 'old_box'}}));
  await visitor.locator('#page').getByText(/原来的领取点已撤回/).waitFor();
  assert.equal(await action(visitor, 'replan').count(), 0);
  await action(visitor, 'alternatives').click();
  await action(visitor, 'preview').waitFor();
  await visitor.reload();
  await action(visitor, 'preview').waitFor();
  assert.equal(await action(visitor, 'preview').count(), 1);
  assert.equal(await action(visitor, 'claim').count(), 0);
  assert.equal(new URL(visitor.url()).searchParams.get('site'), 'old_box');
  await action(visitor, 'preview').click();
  await action(visitor, 'choose').click();
  await action(visitor, 'claim').waitFor();
  const replacement = new URL(visitor.url()).searchParams;
  assert.equal(replacement.get('site'), target.siteId);
  assert.equal(replacement.get('from'), graces[0]);
  await checkDrawing(visitor, false);
  await mode(visitor, 'walk').click();
  await checkDrawing(visitor, true);

  await visitor.goto(amend({target: {...target, itemId: 'retired_star'}}));
  await visitor.locator('#page').getByText(/原来的领取点已撤回/).waitFor();
  assert.equal(await action(visitor, 'alternatives').count(), 0);
  for (const patch of [{revision: 'private'}, {refs: [...walk.share.refs].reverse()}]) {
    await visitor.goto(amend(patch));
    await notice(visitor, '链接中的路线信息有误。');
    assert.equal(await action(visitor, 'replan').count(), 0);
  }
  assert.equal(await backup(visitor), other);
  assert.equal(await backup(sender), before);
  return transfer.url;
}

const restricted = [
  ['https://localhost:4333/atlas/'], ['https://127.0.0.1/atlas/'], ['https://[::1]/atlas/'],
  ['https://[fd00::1234]/atlas/'], ['https://paper.local/atlas/'], ['https://paper/atlas/'],
  [base, 'https://other.example.org/atlas/'], [base, base + 'other/'], [base, null],
];

async function checkRestricted(browser, sample) {
  for (const [site, publicUrl] of restricted) {
    const page = await device(browser, sample, site, publicUrl);
    try {
      await page.goto(site + '?page=guide&item=' + target.itemId);
      await page.locator('.share summary').click();
      assert.equal(await page.getByLabel('原路线链接').count(), 0, site + ' / ' + publicUrl);
      assert.match(await page.getByLabel('文字走法').inputValue(), /打开蓝盒/);
    } finally {
      await page.context().close();
    }
  }
}

const browser = await launch(['--host-resolver-rules=MAP * ~NOTFOUND']);
try {
  const sample = example(await paper(browser));
  const sender = await device(browser, sample);
  const visitor = await device(browser, sample);
  try {
    const url = await exercise(sender, visitor);
    await checkLanding(browser, sample, url);
    await checkRestricted(browser, sample);
    assert.deepEqual(failures, []);
  } catch (error) {
    for (const page of [sender, visitor]) console.error((await page.locator('body').innerText()).slice(0, 520));
    console.error(failures);
    throw error;
  }
  console.log(JSON.stringify({fixture: 'paper', manifest: sample.pin.manifest.sha256, contexts: 4, landingFaultDetected: true, restricted: restricted.length,
    sharing: ['walk', 'travel', 'preview', 'replan', 'back', 'reload', 'expired', 'retired-origin', 'withdrawn', 'choose-only-alternative', 'unknown-item', 'invalid', 'privacy']}));
} finally {
  await browser.close();
}
