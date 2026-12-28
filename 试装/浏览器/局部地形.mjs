import assert from 'node:assert/strict';

const grave = '?page=guide&item=armor_gelmir_knight_armor&site=site-0249d004025ba588144a' +
  '&source=src-4274385e0148a4d8187b&from=grace_altus_plateau_main_gelmir_hero_s_grave&section=6';
const falls = '?page=march&from=grace_scadu_altus_abyssal_woods_divided_falls' +
  '&destination=grace_scadu_altus_abyssal_woods_church_ruins&section=17';

export async function verifyRelief(open, url, report, capture) {
  const page = await open({width: 390, height: 844});
  const style = page.getByLabel('室内画风');
  const altitude = page.getByLabel('地形高度');
  const camera = () => page.locator('.erm-map img').evaluate(img => img.style.transform);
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
  await chart.press('ArrowRight');
  await page.locator('.elevation svg[aria-valuenow="19"]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('section'), '18');
  await page.setViewportSize({width: 1330, height: 850});
  await drawn('paper');
  for (let i = 0; i < 9; ++i) await page.locator('.erm-tools [data-tool="minus"]').click();
  await page.locator('.erm-etching').waitFor({state: 'hidden'});
  assert(await altitude.isHidden());
  for (let i = 0; i < 9; ++i) await page.locator('.erm-tools [data-tool="plus"]').click();
  await drawn('paper');
  assert(await style.isHidden());
  await page.close();
  report.cases.push('indoor-ink', 'outdoor-zoom', 'elevation-step');
}
