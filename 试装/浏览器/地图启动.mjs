import assert from 'node:assert/strict';
import {realpathSync} from 'node:fs';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack] = process.argv.slice(2).map(path => realpathSync(path));
const worker = 'player/platform/worker.js';
const browser = await launch();

async function check(failEarly) {
  const calls = [];
  const gate = Promise.withResolvers();
  // Hold a specific response until the worker replies. Network speed must not decide the result.
  // 等后台线程返回后再放行指定请求，避免网络快慢改变检查结果。
  const held = failEarly ? 'launch.json' : 'player/main.js';
  const site = await stageSite(web, pack, 'local', calls, async (res, body, {key}) => {
    if (key === held) await gate.promise;
    if (failEarly && key === worker) return res.writeHead(503, {'Content-Length': 0}).end();
    res.end(body);
  });
  const page = await browser.newPage();
  try {
    await page.addInitScript(() => {
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          if (!String(args[0]).endsWith('/platform/worker.js')) return;
          this.addEventListener('error', () => { window.workerEvent = 'failed'; });
          this.addEventListener('message', () => { window.workerEvent = 'opened'; }, {once: true});
        }
      };
    });
    await page.goto(site.url, {waitUntil: 'commit'});
    await page.waitForFunction(() => window.workerEvent);
    assert.equal(await page.evaluate(() => window.workerEvent), failEarly ? 'failed' : 'opened');
    gate.resolve();
    if (failEarly) {
      await page.locator('#page [data-action=restart]').waitFor();
      await page.locator('#page [data-action=diagnostics]').waitFor();
    } else {
      await page.locator('.erm-marks button').first().waitFor();
      await page.locator('#search:enabled').waitFor();
    }
    for (const path of ['launch.json', 'player/main.js', worker])
      assert.equal(calls.filter(({key}) => key === path).length, 1, path);
  } finally {
    gate.resolve();
    await page.close();
    stop(site.player, site.resources);
  }
}

try {
  await check(false);
  await check(true);
  console.log('Map startup, single requests and early worker failure passed');
} finally {
  await browser.close();
}
