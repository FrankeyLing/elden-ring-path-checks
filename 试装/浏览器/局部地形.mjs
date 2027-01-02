import assert from 'node:assert/strict';

const grave = '?page=guide&item=armor_gelmir_knight_armor&site=site-0249d004025ba588144a' +
  '&source=src-4274385e0148a4d8187b&from=grace_altus_plateau_main_gelmir_hero_s_grave&section=6';
const falls = '?page=march&from=grace_scadu_altus_abyssal_woods_divided_falls' +
  '&destination=grace_scadu_altus_abyssal_woods_church_ruins&section=17';

async function checkTransparency(page) {
  const slider = page.getByRole('slider', {name: '地形透明度'});
  const plate = page.locator('.erm-etching');
  const opacity = () => plate.evaluate(el => Number(getComputedStyle(el).opacity));
  const bounds = await slider.boundingBox();
  assert.equal(await slider.inputValue(), '0');
  const initial = await opacity();
  assert(initial > 0);
  const unchanged = () => page.locator('.erm-map').evaluate(map =>
    [map.querySelector('img').style.cssText, map.querySelector('.erm-marks').innerHTML, map.dataset.plane]);
  const before = await unchanged();
  // Follow an actual drag. The terrain worker must not receive a fresh draw for each value.
  // 模拟拖动，确认滑块的连续变化不会逐次向绘图线程请求新图。
  const monitor = await page.evaluateHandle(() => {
    const post = Worker.prototype.postMessage;
    let draws = 0;
    Worker.prototype.postMessage = function(message, ...args) {
      if (Array.isArray(message?.tiles) && message.scope) ++draws;
      return post.call(this, message, ...args);
    };
    return () => { Worker.prototype.postMessage = post; return draws; };
  });
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + 7, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2, y, {steps: 12});
  await page.mouse.up();
  assert(Math.abs(await opacity() - initial / 2) < .02);
  await slider.press('End');
  assert.equal(await opacity(), 0);
  assert.equal(await slider.getAttribute('aria-valuetext'), '100%');
  assert(await slider.isVisible());
  await slider.press('Home');
  assert.equal(await opacity(), initial);
  assert.equal(await monitor.evaluate(stop => stop()), 0);
  await monitor.dispose();
  assert.deepEqual(await unchanged(), before);
}

export async function verifyRelief(open, url, report, capture, transparency = false) {
  const page = await open({width: 390, height: 844});
  const style = page.getByLabel('室内画风');
  const altitude = page.getByLabel('地形高度');
  const camera = () => page.locator('.erm-map > img').evaluate(img => img.style.transform);
  const drawn = name => page.locator('.erm-map[data-relief="' + name + '"] .erm-etching').waitFor();
  await page.goto(url + grave);
  await drawn('survey');
  assert.equal(await style.inputValue(), 'survey');
  const chart = page.locator('.elevation svg');
  const before = await camera();
  const step = await chart.getAttribute('aria-valuenow');
  await capture(page, 'indoor-survey');

  // The same floor, camera and route must survive a change of ink without fetching new data.
  // 切换画风时复用已载入的地形，保留楼层、视野和路线步骤。
  const reads = [];
  const track = req => { if (req.url().endsWith('.bin')) reads.push(req.url()); };
  page.on('request', track);
  if (transparency) await checkTransparency(page);
  await altitude.selectOption({label: '全览'});
  await style.selectOption('paper');
  await drawn('paper');
  assert.equal(await altitude.inputValue(), 'all');
  assert.equal(await camera(), before);
  assert.equal(await chart.getAttribute('aria-valuenow'), step);
  await capture(page, 'indoor-paper');
  await style.selectOption('survey');
  await drawn('survey');
  page.off('request', track);
  assert.deepEqual(reads, []);
  await page.goto(url + falls);
  await drawn('paper');
  assert(await style.isHidden());
  assert.deepEqual(await altitude.locator('option').allTextContents(), ['跟随', '全览', '低处', '中段', '高处']);
  await capture(page, 'outdoor-paper');
  if (transparency) await page.getByRole('slider', {name: '地形透明度'}).press('ArrowRight');
  await chart.press('ArrowRight');
  await page.locator('.elevation svg[aria-valuenow="19"]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('section'), '18');
  await page.setViewportSize({width: 1330, height: 850});
  await drawn('paper');
  for (let i = 0; i < 9; ++i) await page.locator('.erm-tools [data-tool="minus"]').click();
  await page.locator('.erm-etching').waitFor({state: 'hidden'});
  assert(await altitude.isHidden());
  const slider = page.getByRole('slider', {name: '地形透明度'});
  if (transparency) assert(await slider.isHidden());
  for (let i = 0; i < 9; ++i) await page.locator('.erm-tools [data-tool="plus"]').click();
  await drawn('paper');
  assert(await style.isHidden());
  if (transparency) assert.equal(await slider.inputValue(), '1');
  await page.close();
  report.cases.push('indoor-ink', 'outdoor-zoom', 'elevation-step');
}

// Previewing a doorway must not advance the walk. A subsequent step resumes automatic selection.
// 查看门的另一侧不改变步行进度，翻步时恢复按路线选图。
export async function verifyDoor(open, url, report, capture) {
  const page = await open({width: 390, height: 844});
  const dungeon = 'grace_altus_plateau_main_wyndham_catacombs';
  const river = 'grace_altus_plateau_mt_gelmir_seethewater_river';
  const view = style => page.locator('.erm-map[data-relief="' + style + '"] .erm-etching').waitFor();
  const door = page.locator('.erm-pin[data-kind="passage"]');
  const camera = () => page.locator('.erm-map > img').evaluate(el => el.style.transform);
  for (const [from, destination, step] of [[river, dungeon, 17], [dungeon, river, 2]]) {
    const entering = from === river;
    const before = entering ? 'paper' : 'survey', after = entering ? 'survey' : 'paper';
    await page.goto(url + '?' + new URLSearchParams({page: 'march', from, destination, section: step - 1}));
    await view(before);
    // Editions 75 and 76 use the same route data. Check the installed map capability.
    // 第 75 和第 76 版共用路线数据，按本次载入的地图功能检查入口。
    const {combined, continuous} = await page.evaluate(async () => {
      const map = await import('./player/map/passages.js');
      return {combined: 'doorwayView' in map, continuous: 'crossesDoorway' in map};
    });
    const joined = combined ? page.locator('.erm-map[data-doorways]') : null;
    if (joined) {
      await joined.waitFor();
      await capture(page, entering ? 'wyndham-approach' : 'wyndham-exit');
    }
    const initial = page.url(), position = await camera();
    // A hidden canvas can flash the world map between two valid screenshots.
    // 即使切换前后的截图都正常，中间短暂隐藏画布也会让世界底图闪现。
    const monitor = continuous && await page.locator('.erm-etching').evaluateHandle(canvas => {
      let hidden = canvas.hidden;
      const observer = new MutationObserver(() => { hidden ||= canvas.hidden; });
      observer.observe(canvas, {attributes: true, attributeFilter: ['hidden']});
      return () => { observer.disconnect(); return hidden || !canvas.isConnected; };
    });
    for (const style of [after, before, after]) {
      await door.click();
      await view(style);
      await joined?.waitFor();
      assert.equal(page.url(), initial);
      assert.equal(await camera(), position);
    }
    if (monitor) {
      assert.equal(await monitor.evaluate(stopped => stopped()), false, 'Hidden doorway preview');
      await monitor.dispose();
    }
    if (entering) await capture(page, 'wyndham-preview');
    await page.getByRole('button', {name: '下一步', exact: true}).click();
    await page.locator('.elevation svg[aria-valuenow="' + (step + 1) + '"]').waitFor();
    await view(after);
    await page.getByRole('button', {name: '上一步', exact: true}).click();
    await view(before);
    assert.equal(page.url(), initial);
  }
  report.cases.push('door-preview-both-sides');
  await page.close();
}
