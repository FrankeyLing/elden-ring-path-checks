import assert from 'node:assert/strict';

// The two checked paths use the same pickup. Measure both cards without changing the selection.
// 两条已核对的走法通向同一处领取点。保持当前选择，同时测量两份摘要。
export async function verifyComparison(page, capture) {
  const viewport = page.viewportSize();
  const shared = page.locator('.preparation');
  const seal = page.locator('[data-action="gate"][data-id="flag:1047400570"]');
  assert.deepEqual(await shared.locator('li').allTextContents(), ['雕像封印', '朝南的楼梯口', '地窖石门']);
  assert.equal(await shared.locator('.key-count').innerText(), '准备 1 把石剑钥匙');
  assert.equal(await page.locator('.key-count').count(), 1);
  const cards = page.locator('.comparison .option');
  const [walk, travel] = await cards.allInnerTexts();
  assert.match(walk, /步行 3026 米\s*传送 0 次/);
  assert.match(travel, /传送至「奇列姆废墟」[^]*步行 272 米\s*传送 1 次/);
  assert.doesNotMatch(walk + travel, /雕像封印|朝南的楼梯口|地窖石门/);
  for (const [width, height] of [[1440, 960], [390, 844], [568, 320], [320, 568]]) {
    await page.setViewportSize({width, height});
    for (const zoom of [100, 200]) {
      const controls = await page.evaluate(async value => {
        document.documentElement.style.fontSize = value + '%';
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        const view = document.querySelector('#page');
        document.querySelector('.preparation').scrollIntoView({block: 'start', behavior: 'instant'});
        const options = [...view.querySelectorAll('.option')];
        return {excess: view.scrollWidth - view.clientWidth, bounds: options.map(option => {
          const {top, bottom, left, right} = option.getBoundingClientRect();
          return {top, bottom, left, right, overflow: option.scrollWidth - option.clientWidth};
        })};
      }, zoom);
      const [a, b] = controls.bounds;
      assert(Math.max(controls.excess, a.overflow, b.overflow) <= 1, JSON.stringify({width, zoom, controls}));
      if (width <= 568) assert(a.bottom < b.top && a.left === b.left);
      if (width === 1440 && zoom === 100) assert(a.right < b.left && a.top === b.top);
      if (zoom === 100 && [390, 1440].includes(width)) await capture(page, 'comparison-' + width);
    }
  }
  await page.setViewportSize(viewport);
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  await seal.click();
  await seal.filter({hasText: '撤销开门记录'}).waitFor();
  assert.equal(await shared.locator('.confirmed').innerText(), '雕像封印已打开');
  const colors = await shared.locator('li').evaluateAll(rows => rows.map(row => getComputedStyle(row).color));
  assert.notEqual(colors[0], colors[1]);
  assert.equal(await page.locator('.key-count').count(), 0);
  assert.equal(await cards.nth(1).getAttribute('aria-pressed'), 'true');
  await seal.click();
  await page.locator('.key-count').waitFor();
  assert.equal(await shared.locator('.confirmed').count(), 0);
  await checkLayers(page);
  await checkLongPickup(page);
}

async function checkLongPickup(page) {
  const result = await page.evaluate(async () => {
    const {approaches} = await import('./player/views/comparison.js');
    const view = document.createElement('div');
    const section = {from: {layer: 'M00'}, to: {layer: 'M01'}};
    const gaps = ['stone_steps', 'map_edge', 'native_transfer', 'stone_steps', 'portal']
      .map(reason => ({reason}));
    const steps = gaps.map(({reason}, part) => ({part, routeId: 'path', crossing: true, title: reason}));
    const trace = {id: 'path', receipt: {gaps, crossMap: true}};
    const answers = {walk: {state: 'incomplete'}, travel: {state: 'blocked'}};
    approaches(view, {origin: {name: '起点'}, answers, parts: [{section, trace}]},
      {steps, opened: () => false, planes: {M00: '地表', M01: '地下'}});
    const names = selector => [...view.querySelectorAll(selector)].map(el => el.textContent);
    return {visible: names('.preparation > ol li'), folded: names('.preparation details:not([open]) li')};
  });
  assert.deepEqual(result.visible, ['map_edge', 'portal']);
  assert.deepEqual(result.folded, ['stone_steps', 'native_transfer', 'stone_steps']);
}

// Render a repeated directed crossing in a detached panel. Live answers and progress stay intact.
// 在独立面板上模拟同向重复换层，不写入当前行程和玩家进度。
async function checkLayers(page) {
  const output = await page.evaluate(async () => {
    const {approaches} = await import('./player/views/comparison.js');
    const point = layer => ({layer});
    function segment(routeId, from, to, action, kind = 'transition') {
      return {kind, ref: {routeId, direction: 'forward'}, from: point(from), to: point(to), action};
    }
    const down = segment('shaft', 'M00', 'M01', '从井口下降');
    const up = segment('slope', 'M01', 'M00', '沿斜坡上行');
    const warp = segment('warp', 'M01', 'M00', '传送到营地', 'travel');
    const pickup = segment('pickup', 'M01', 'M01', '领取');
    const option = (sections, transfers) => ({state: 'available', path: {
      sections: [...sections, pickup], walkingMeters: 50, transfers,
    }});
    const answers = {walk: option([down, up, down], 0), travel: option([down, warp,
      segment('well', 'M00', 'M01', '乘升降机下降')], 1)};
    const view = document.createElement('div');
    approaches(view, {origin: {name: '井口'}, answers, parts: [{section: pickup, trace: null}]},
      {steps: [], opened: () => false, planes: {M00: '地表', M01: '地下'}});
    return [...view.querySelectorAll('.passages li, .option')].map(el => el.textContent);
  });
  assert.equal(output.length, 3);
  assert.equal(output[0], '地表 → 地下 · 从井口下降');
  assert.match(output[1], /地下 → 地表 · 沿斜坡上行.*地表 → 地下 · 从井口下降.*步行 50 米/);
  assert.match(output[2], /地下 → 地表 · 传送到营地.*地表 → 地下 · 乘升降机下降.*步行 50 米/);
}
