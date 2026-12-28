import assert from 'node:assert/strict';

const sizes = [[320, 568], [390, 844], [568, 320], [820, 1180], [844, 390], [1180, 820], [1440, 960]];
const action = (page, key) => page.locator('#page [data-action="' + key + '"]');
const frames = page => page.evaluate(() => new Promise(done =>
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));

// The visible map excludes the inset panel. Compare world coordinates across resized canvases.
// 扣除面板遮挡区域后按地图坐标核对转屏前后的视野。
async function camera(page) {
  await frames(page);
  return page.locator('.erm-map').evaluate(map => {
    const style = getComputedStyle(map);
    const edge = key => parseFloat(style.getPropertyValue('--erm-' + key));
    const bounds = map.getBoundingClientRect();
    const image = map.querySelector('img').getBoundingClientRect();
    const x = bounds.left + (bounds.width + edge('left') - edge('right')) / 2;
    const y = bounds.top + (bounds.height + edge('top') - edge('bottom')) / 2;
    const zoom = image.width / map.querySelector('img').width;
    return [(x - image.left) / zoom, (y - image.top) / zoom, zoom];
  });
}

async function inspect(page, width, height, zoom, navigation) {
  await page.setViewportSize({width, height});
  await page.evaluate(value => { document.documentElement.style.fontSize = value + '%'; }, zoom);
  await frames(page);
  if (navigation) {
    for (const name of ['探索', '本周目']) {
      const button = page.getByRole('navigation').getByRole('button', {name, exact: true});
      assert(await button.isVisible(), name);
      const box = await button.boundingBox();
      assert(box.x >= 0 && box.x + box.width <= width, name);
    }
  }
  const result = await page.evaluate(() => {
    const find = key => document.querySelector(key);
    const page = find('#page'), panel = find('#panel').getBoundingClientRect();
    const blocked = [];
    const controls = '#handle button, #layers button, #layerSelect, .erm-tools button, .erm-pin, header button, #search';
    for (const button of document.querySelectorAll(controls)) {
      const {x, y, width, height} = button.getBoundingClientRect();
      if (!width || !height) continue;
      if (Math.round(width) < 44 || Math.round(height) < 44 ||
          !button.contains(document.elementFromPoint(x + width / 2, y + height / 2)))
        blocked.push(button.id || button.dataset.id || button.outerHTML.slice(0, 80));
    }
    return {width: Math.round(panel.width), overflow: Math.max(0, page.scrollWidth - page.clientWidth),
      height: page.clientHeight, blocked, start: !!find('[data-kind="start"]'), end: !!find('[data-kind="end"]')};
  });
  const label = JSON.stringify({width, height, zoom, result});
  assert(result.height >= 90 && result.overflow <= 1 && !result.blocked.length && result.start && result.end, label);
  if (height > width) assert.equal(result.width, width, label);
  else if (width >= 1180) assert(result.width >= 360 && result.width <= 420, label);
  const warnings = page.locator('#page .callout.warn, #page .key-count');
  assert((await warnings.count()) >= 3, label);
  for (const warning of await warnings.all()) {
    const visible = await warning.evaluate(el => {
      el.scrollIntoView({block: 'end', behavior: 'instant'});
      const rect = el.getBoundingClientRect();
      const clip = document.getElementById('page').getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.bottom - 3);
      return rect.bottom <= clip.bottom + 1 && rect.bottom > clip.top && el.contains(hit);
    });
    assert(visible, label + ' ' + (await warning.innerText()).slice(0, 64));
  }
  return {width, height, zoom, panel: result.width, reading: result.height};
}

async function panelStates(page) {
  const panel = page.locator('#panel'), toggle = page.locator('#handle [data-action="expand"]');
  const grab = page.locator('#caption');
  const move = async y => {
    const box = await grab.boundingBox();
    const x = box.x + box.width / 2;
    await page.mouse.move(x, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, y, {steps: 8});
    await page.mouse.up();
  };
  await toggle.click();
  assert.equal(await panel.getAttribute('data-state'), 'summary');
  await move(190);
  assert.equal(await panel.getAttribute('data-state'), 'reading');
  await move(page.viewportSize().height - 10);
  await page.locator('#resume:focus').waitFor();
  assert.equal(await panel.isHidden(), true);
  await page.locator('.erm-pin[data-kind="end"]').waitFor();
  await page.keyboard.press('Enter');
  assert.equal(await panel.getAttribute('data-state'), 'reading');
  await action(page, 'claim').focus();
  await page.keyboard.press('Escape');
  await page.locator('#resume:focus').waitFor();
  await page.keyboard.press('Enter');
  assert(await action(page, 'claim').evaluate(el => el === document.activeElement));
}

async function keyboard(page, url) {
  await page.goto(url);
  const search = page.locator('#search');
  await search.waitFor();
  await action(page, 'graces').waitFor();
  await search.focus();
  await search.evaluate(input => {
    input.dispatchEvent(new CompositionEvent('compositionstart', {bubbles: true}));
    input.value = '杜鹃';
    input.dispatchEvent(new InputEvent('input', {bubbles: true, isComposing: true}));
    input.form.requestSubmit();
  });
  await frames(page);
  assert.equal(await action(page, 'item').count(), 0);
  assert(await action(page, 'graces').isVisible());
  await search.evaluate(input => {
    input.value = '杜鹃教堂';
    input.dispatchEvent(new CompositionEvent('compositionend', {bubbles: true}));
  });
  const results = action(page, 'item');
  await results.nth(1).waitFor();
  await search.press('ArrowDown');
  assert(await results.first().evaluate(el => el === document.activeElement));
  const labels = await results.allInnerTexts();
  assert(labels.some(label => label.includes('地表')) && labels.some(label => label.includes('位置待核对')));
  await page.goto(url + '?page=graces');
  const copies = page.locator('.grace-row').filter({hasText: '杜鹃教堂'});
  await copies.nth(1).waitFor();
  assert.equal(await copies.locator('[data-action="origin"]:disabled').count(), 1);
  assert.equal(await copies.locator('[data-action="locate"]:disabled').count(), 1);
  const origin = copies.locator('[data-action="origin"]:enabled');
  await origin.focus();
  await page.keyboard.press('ArrowRight');
  await page.locator('.erm-pin:focus').waitFor();
  await page.keyboard.press('Escape');
  assert(await origin.evaluate(el => el === document.activeElement));
  await page.goto(url + '?page=guide&item=item_golden_seed');
  const row = action(page, 'preview').first();
  await row.waitFor();
  await row.focus();
  const id = await row.getAttribute('data-id');
  await page.keyboard.press('ArrowRight');
  await page.locator('.erm-pin:focus[aria-pressed="true"]').waitFor();
  await page.keyboard.press('Escape');
  assert(await row.evaluate(el => el === document.activeElement));
  await page.keyboard.press('Enter');
  await page.locator('[data-action="preview"][aria-current="true"][data-id="' + id + '"]').waitFor();
}

async function mapChoices(page, url, capture) {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(url + '?page=explore&from=grace_gatefront&destination=grace_limgrave_main_agheel_lake_north&world=intact');
  await page.locator('#swap').waitFor();
  await page.locator('#clearTrip').click();
  await page.getByText('从哪里出发？', {exact: true}).waitFor();
  const params = new URL(page.url()).searchParams;
  assert.equal(params.get('world'), 'intact');
  assert(!params.has('from') && !params.has('destination'));
  await page.locator('.erm-pin:is([data-kind="start"],[data-kind="end"])').first().waitFor({state: 'hidden'});
  await page.locator('nav [data-action="cycle"]').click();
  await page.waitForURL(/page=cycle/);
  await page.locator('nav [data-action="home"]').click();
  await page.getByText('从哪里出发？', {exact: true}).waitFor();
  await page.locator('[data-tool="fit"]').click();
  await frames(page);
  const pin = page.locator('.erm-pin[aria-label$="处地点"]').first();
  await pin.click();
  const choices = page.getByRole('group', {name: '相邻地点'});
  await choices.waitFor();
  const box = await choices.boundingBox(), mark = await pin.boundingBox();
  const panel = await page.locator('#panel').boundingBox();
  assert(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= panel.y + 1);
  assert(Math.hypot(Math.max(box.x - mark.x - mark.width, mark.x - box.x - box.width, 0),
    Math.max(box.y - mark.y - mark.height, mark.y - box.y - box.height, 0)) <= 8);
  await capture(page, 'nearby-places');
  await page.keyboard.press('Escape');
  assert(await choices.isHidden());
  assert(await pin.evaluate(el => document.activeElement === el));
}

export async function verifyLayout(open, url, report, capture, navigation) {
  const page = await open({width: 320, height: 568});
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto(url + '?page=guide&item=weapon_sword_of_st_trina&from=grace_first_step');
  await action(page, 'claim').waitFor();
  report.layout = [];
  for (const zoom of [100, 200]) {
    for (const [width, height] of sizes) {
      report.layout.push(await inspect(page, width, height, zoom, navigation));
      if (zoom === 200 && height === 320) await capture(page, 'compact-warnings');
    }
  }
  assert.equal(await page.locator('#page h1').evaluate(el => getComputedStyle(el).animationName), 'none');
  assert.equal(await page.locator('.erm-face').first().evaluate(el => getComputedStyle(el).transitionDuration), '0s');
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  for (const [width, height] of [sizes[1], sizes[3]]) {
    await page.setViewportSize({width, height});
    await panelStates(page);
  }
  await page.locator('.erm-map').focus();
  await page.keyboard.press('+');
  await page.keyboard.press('ArrowRight');
  const before = await camera(page);
  await page.setViewportSize({width: 1180, height: 820});
  const after = await camera(page);
  assert(after.every((value, i) => Math.abs(value - before[i]) < .02), JSON.stringify({before, after}));
  assert(await page.locator('.erm-map').evaluate(map => map === document.activeElement));
  await keyboard(page, url);
  await capture(page, 'keyboard-preview');
  if (navigation) {
    await mapChoices(page, url, capture);
    report.cases.push('mobile-navigation', 'clear-trip', 'nearby-places');
  }
  report.cases.push('orientation', 'keyboard-navigation', 'composition', 'same-name-graces', 'reduced-motion');
  await page.close();
}
