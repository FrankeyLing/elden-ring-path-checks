import assert from 'node:assert/strict';
import {mkdirSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack, out, width, height, repeats] = process.argv.slice(2);
const viewport = {width: Number(width), height: Number(height)};
const count = Number(repeats);
assert(Object.values(viewport).every(n => Number.isInteger(n) && n >= 640));
assert(Number.isInteger(count) && count > 0);
mkdirSync(out);
const requests = [], runs = [], errors = [];
const site = await stageSite(realpathSync(web), realpathSync(pack), 'local', requests);
const browser = await launch();

async function counters(session) {
  const {metrics} = await session.send('Performance.getMetrics');
  return Object.fromEntries(metrics.map(m => [m.name, m.value]));
}

// Dispatch one sample per animation callback. These intervals measure scheduling, not monitor refresh.
// 每次动画回调只推进一次手势。间隔反映回调调度，不用于推算屏幕实际显示了多少帧。
async function gesture({motion, x, y}) {
  const map = document.querySelector('.erm-map'), image = map.querySelector(':scope > img');
  const initial = image.getBoundingClientRect();
  const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
  let previous = await tick();
  const intervals = [], positions = new Set();
  for (let i = 0; i < 24; ++i) {
    if (motion === 'zoom') map.dispatchEvent(new WheelEvent('wheel',
      {clientX: x, clientY: y, deltaY: i < 12 ? -14 : 14, cancelable: true}));
    if (motion === 'drag') map.dispatchEvent(new PointerEvent('pointermove',
      {pointerId: 1, clientX: x + 75 * Math.sin((i + 1) * Math.PI / 12), clientY: y, buttons: 1}));
    const now = await tick();
    intervals.push(now - previous);
    positions.add(image.style.transform);
    previous = now;
  }
  const final = image.getBoundingClientRect();
  return {intervals, positions: positions.size,
    drift: Math.max(...['left', 'top', 'width', 'height'].map(k => Math.abs(initial[k] - final[k]))),
    pins: map.querySelector('.erm-marks').childElementCount};
}

async function measure(page, session, scene, motion) {
  const point = await page.evaluate(drag => {
    const x = innerWidth * .6, y = innerHeight * .52;
    if (!drag) return {x, y};
    for (let offset = 0; offset < 200; offset += 10) {
      if (document.elementFromPoint(x, y + offset)?.matches('.erm-map')) return {x, y: y + offset};
    }
  }, motion === 'drag');
  assert(point, 'No free pan target');
  if (motion === 'drag') {
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
  }
  const before = await counters(session);
  const result = await page.evaluate(gesture, {motion, ...point});
  const after = await counters(session);
  if (motion === 'drag') await page.mouse.up();
  if (motion !== 'idle') assert(result.positions >= 12, 'Gesture did not move the map');
  assert(result.pins > 0);
  assert(result.drift < 1, 'Camera drift: ' + result.drift);
  const ordered = result.intervals.toSorted((a, b) => a - b);
  const rank = p => Number(ordered[Math.ceil(ordered.length * p) - 1].toFixed(2));
  const styles = after.RecalcStyleCount - before.RecalcStyleCount;
  const sample = {scene, motion, pins: result.pins, medianMs: rank(.5), p95Ms: rank(.95),
    over33ms: ordered.filter(n => n > 1000 / 30 + .2).length, styles,
    layouts: after.LayoutCount - before.LayoutCount, intervals: result.intervals};
  runs.push(sample);
  console.log(scene, motion, result.pins, sample.medianMs, sample.p95Ms, sample.over33ms, styles);
}

try {
  const page = await browser.newPage({viewport, deviceScaleFactor: 1, reducedMotion: 'reduce'});
  page.on('pageerror', error => errors.push(error.message));
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const {gpu} = await (await browser.newBrowserCDPSession()).send('SystemInfo.getInfo');
  const report = {browser: browser.version(), viewport, device: gpu.devices[0].deviceString,
    compositing: gpu.featureStatus.gpu_compositing, runs, errors};
  const save = () => writeFileSync(join(out, 'frames.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('scene motion pins medianMs p95Ms slow styles');
  await page.goto(site.url + '?page=explore');
  await page.locator('.erm-marks button').first().waitFor();
  await page.waitForTimeout(1400);
  report.open = {requests: requests.length, bytes: requests.reduce((n, r) => n + r.bytes, 0)};
  async function sample(scene) {
    await measure(page, session, scene, 'idle');
    for (const motion of ['drag', 'zoom']) {
      for (let n = 0; n < count; n++) {
        await measure(page, session, scene, motion);
        save();
      }
    }
  }
  await sample('world');
  await page.locator('#search').fill('黄金种子');
  await page.locator('#search').press('Enter');
  await page.locator('#page [data-action="item"][data-id="item_golden_seed"]').click();
  await page.locator('#page [data-action="preview"]').first().waitFor();
  await page.waitForTimeout(1000);
  await sample('gold');
  await page.goto(site.url + '?page=explore&from=grace_shadow_keep_church_district_entrance' +
    '&destination=grace_shadow_keep_storehouse_loft');
  await page.locator('.erm-map[data-relief] .erm-marks button').first().waitFor();
  await page.waitForTimeout(1000);
  await sample('castle');
  // Exercise natural wheel easing separately so event bursts cannot hide a missed zoom tick.
  // 单独检查连续滚轮事件的动画，确保最终倍率和指针下的坐标都正确。
  await page.emulateMedia({reducedMotion: 'no-preference'});
  const image = page.locator('.erm-map > img');
  const initial = await image.boundingBox();
  const x = viewport.width * .6, y = viewport.height * .52;
  await page.evaluate(([x, y]) => {
    const map = document.querySelector('.erm-map');
    for (let i = 0; i < 6; i++) map.dispatchEvent(new WheelEvent('wheel',
      {clientX: x, clientY: y, deltaY: -14, cancelable: true}));
  }, [x, y]);
  const factor = Math.exp(6 * 14 * .0025);
  await page.waitForFunction(width => Math.abs(document.querySelector('.erm-map > img')
    .getBoundingClientRect().width - width) < 1, initial.width * factor);
  const final = await image.boundingBox();
  assert(Math.abs(x + (initial.x - x) * factor - final.x) < 1);
  assert(Math.abs(y + (initial.y - y) * factor - final.y) < 1);
  assert.deepEqual(errors, []);
  // A style pass per marker is a regression regardless of how fast this computer is.
  // 逐个标记触发样式重算时直接报错，避免机器性能掩盖问题。
  for (const r of runs) assert(r.styles <= 6 * r.intervals.length, r.scene + ' ' + r.motion + ': ' + r.styles);
} finally {
  await browser.close();
  stop(site.player, site.resources);
}
