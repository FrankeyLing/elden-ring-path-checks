import assert from 'node:assert/strict';
import {cave, longTrips} from '../../数据检查/赐福间步行/龙墓洞窟.mjs';

// A web-only update shares its data pin with the previous player. Only the signed-off
// earlier web files may omit the overview.
// 网页单独更新，数据版本保持不变。只有此前通过验收的那套网页可以不展示总览。
const previous = 'd97edc6fa3b63a19b2eadbb2d28d981ca1f86fff7f4d0ea9963c86de6cc8cfa7';
const original = (version, webDigest) => version === '1.0.0-alpha.32' && webDigest === previous;
const tower = longTrips[2];

const from = longTrips[1].from;
const trips = [
  ...longTrips,
  {from, to: 'grace_church_of_plague', names: ['安歇教堂', '腐败病教堂'], outward: [18, 4]},
  {from, to: 'grace_freezing_lake', names: ['安歇教堂', '结冰湖']},
  {from, to: 'grace_castle_sol_rooftop', names: ['安歇教堂', '索尔城（屋顶）'], gate: 'flag:1051570800'},
];

// Each measured action may cross several maps or combine several routes. Count the
// drawn polylines and their vertices separately from the numbered instruction rows.
// 一次步行可能跨图或经过多条路线。单独核对实线条数、路点总数和需要标号的文字行。
const expected = [
  {spans: 15, points: 954, rows: [6, 8]},
  {spans: 11, points: 561, rows: [4, 6, 7]},
  {spans: 27, points: 1516, rows: [4, 6, 7, 13, 15, 16]},
  {spans: 0, points: 0, rows: []},
  {spans: 34, points: 2230, rows: [4, 6, 7, 13]},
  {spans: 6, points: 352, rows: []},
  {spans: 9, points: 546, rows: []},
];

// Crowded cave approaches and nineteen instructions exercise different limits of the same overview.
// 分别检查长途入洞行程的轨迹和密集出口的十九个编号，两者都在同一张总览中验收。
const dense = [
  {from, to: cave.to, names: ['安歇教堂', '龙墓洞窟'], outward: [20, 5],
    drawing: {spans: 37, points: 2257, rows: [4, 6, 7, 13, 22]}},
  {from: 'grace_scadu_altus_main_bonny_gaol', to: 'grace_gravesite_plain_stone_coffin_fissure_garden_of_deep_purple',
    names: ['波尼监牢', '深紫花园'], outward: [4, 19], layer: 'M10',
    drawing: {spans: 5, points: 209, rows: [0, 3, 4, 5, 6, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]}},
];
const additional = version => ['1.0.0-alpha.32', '1.0.0-alpha.33'].includes(version) ? [] : dense;

export function verifyOverviews(records, version, webDigest) {
  const drawings = [...expected, ...additional(version).map(trip => trip.drawing)];
  assert.deepEqual(records, original(version, webDigest) ? undefined : drawings);
}

// Observe completed canvas strokes without replacing the player's projection or drawing.
// 只记录画布实际描出的路径，投影与绘图仍由玩家页面完成。
function observeLines() {
  const counts = new WeakMap();
  const line = Path2D.prototype.lineTo;
  Path2D.prototype.lineTo = function(...args) {
    counts.set(this, (counts.get(this) ?? 1) + 1);
    return line.apply(this, args);
  };
  const context = CanvasRenderingContext2D.prototype;
  const {clearRect, stroke} = context;
  let gold = [], dotted = [];
  context.clearRect = function(...args) {
    if (this.canvas.matches('.erm-map canvas')) {
      gold = [];
      dotted = [];
    }
    return clearRect.apply(this, args);
  };
  context.stroke = function(...args) {
    const result = stroke.apply(this, args);
    const size = counts.get(args[0]);
    if (size && this.canvas.matches('.erm-map canvas')) {
      if (this.strokeStyle === '#ffe498' && !this.getLineDash().length) gold.push(size);
      if (this.strokeStyle === '#91e4dc' && this.getLineDash().length) dotted.push(size);
    }
    return result;
  };
  globalThis.observedPaths = () => ({gold, dotted});
}

async function drawing(page, reference, layer = 'M00') {
  await page.locator('.erm-map[data-plane="' + layer + '"] img').waitFor();
  if (reference.spans) await page.locator('#map[data-overview="ready"]').waitFor();
  const data = await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const {gold, dotted} = globalThis.observedPaths();
    const pins = [...document.querySelectorAll('.erm-pin[data-kind="directions"]')];
    const rows = pins.map(pin => Number(pin.dataset.id.split(':')[1]));
    return {spans: gold.length, points: gold.reduce((a, b) => a + b, 0), rows: rows.sort((a, b) => a - b), dotted};
  });
  const {dotted, ...measured} = data;
  assert.deepEqual(measured, reference);
  assert.deepEqual(dotted, reference.rows.map(() => 2), 'Each text leg needs its own dashed guide');
  return measured;
}

async function visitDirections(page, block, rows) {
  const url = page.url();
  for (const [position, index] of rows.entries()) {
    const row = block.locator('li[data-leg="' + index + '"]');
    const pin = page.locator('.erm-pin[data-kind="directions"][data-id="directions:' + index + '"]');
    const number = String(position + 1);
    assert.equal(await row.locator('.directions').getAttribute('data-number'), number);
    assert.equal(await pin.locator('.erm-face').innerText(), number);
    await pin.click();
    await row.and(page.locator('[aria-current="step"]')).waitFor();
    assert.equal(await block.locator('li[aria-current="step"]').count(), 1);
    assert.equal(page.url(), url);
  }
  const locate = block.locator('[data-action="waypoint"]').first();
  await locate.click();
  await page.getByRole('button', {name: '返回行程地图'}).click();
  assert.equal(page.url(), url);
}

// A short leg must fit the phone after confirmation, even inside a cross-region itinerary.
// 玩家在跨区行程中确认封印后，短路段必须在手机上清晰可见。
async function checkUnlockedView(page) {
  const target = longTrips[0].to;
  const section = page.locator('.waypoints [data-action="travel-walk"][data-to="' + target + '"]');
  const image = page.locator('.erm-map img');
  const zoom = () => image.evaluate(node => new DOMMatrix(getComputedStyle(node).transform).a);
  await section.waitFor();
  const overview = page.url();
  const initial = await zoom();
  await section.click();
  await page.locator('#page [data-action="seal"][data-id="flag:1045520500"]').click();
  await page.locator('#page [data-action="step"]').first().waitFor();
  assert.equal(new URL(page.url()).searchParams.get('destination'), target);
  await page.waitForFunction(scale => {
    const map = document.querySelector('.erm-map img');
    return map && new DOMMatrix(getComputedStyle(map).transform).a > 2 * scale;
  }, initial);
  await page.goBack();
  await section.waitFor();
  assert.equal(page.url(), overview);
  await page.waitForFunction(scale => {
    const map = document.querySelector('.erm-map img');
    return map && Math.abs(new DOMMatrix(getComputedStyle(map).transform).a - scale) < .001;
  }, initial);
}

export async function checkOverviews(open, url, version, webDigest) {
  const legacy = original(version, webDigest);
  const results = [];
  for (const [index, trip] of [...trips, ...additional(version)].entries()) {
    if (legacy && trip !== tower) continue;
    const page = await open(trip.layer ? {width: 320, height: 640} : {width: 390, height: 844});
    try {
      if (!legacy) await page.addInitScript(observeLines);
      const query = new URLSearchParams({page: 'explore', from: trip.from, destination: trip.to});
      await page.goto(url + '?' + query);
      if (legacy) {
        await checkUnlockedView(page);
        return;
      }
      const panel = page.locator('#page');
      await panel.locator('.grace-travel').waitFor();
      assert.deepEqual(await panel.locator('.itinerary strong,.itinerary h1').allInnerTexts(), trip.names);
      const block = panel.locator('.waypoints');
      const ref = trip.drawing ?? expected[index];
      if (trip.outward) {
        await block.and(page.locator('[data-overview="ready"]')).waitFor();
        const walks = await block.locator('[data-action="travel-walk"]').count();
        const texts = await block.locator('li .directions').allInnerTexts();
        assert.deepEqual([walks, texts.length], trip.outward);
        assert(texts.every(text => text.trim().length > 0));
        assert.match(await block.locator('.passage-text').innerText(), /虚线.*方向/);
        if (trip === tower) assert.match(texts.at(-1), /卡利亚颠倒像/);
      } else if (trip.outward === null) {
        await panel.locator('.callout.warn').filter({hasText: /尚未收录通往|暂未收录从/}).first().waitFor();
        assert.equal(await panel.locator('.waypoints,[data-action="travel-walk"]').count(), 0);
      } else if (trip.gate) {
        await panel.locator('[data-action="seal"][data-id="' + trip.gate + '"]').waitFor();
      }
      assert.equal(await panel.locator('[data-action="destination"]').count(), Number(!trip.gate && trip.outward === undefined));
      assert.equal(await panel.locator('[data-action="step"]').count(), 0);
      results.push(await drawing(page, ref, trip.layer));
      if (trip.drawing) {
        await visitDirections(page, block, ref.rows);
        await drawing(page, ref, trip.layer);
      }
      if (trip.gate) {
        await panel.locator('[data-action="seal"][data-id="' + trip.gate + '"]').click();
        await panel.locator('[data-action="destination"]').waitFor();
        await drawing(page, ref);
      }
      if (trip === tower) {
        await visitDirections(page, block, ref.rows);
        await drawing(page, ref);
        await checkUnlockedView(page);
        await drawing(page, ref);
      }
    } finally {
      await page.close();
    }
  }
  verifyOverviews(results, version, webDigest);
  return results;
}
