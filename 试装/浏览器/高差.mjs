import assert from 'node:assert/strict';
import {mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack, out, mode, cases] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode));
const known = [
  ['weapon_blade_of_calling', 'site-b91e7b8cc8279a538f2a', 5, 14.1059],
  ['item_melted_mushroom', 'site-6683d7138ce1740864b9', 20, 0],
  ['accessory_haligdrake_talisman', 'site-c66d662c7c43bd903565', 10, .7012],
];
const inputs = cases ? JSON.parse(readFileSync(cases)) : known;
for (const expected of known) assert(inputs.some(row => JSON.stringify(row) === JSON.stringify(expected)));
mkdirSync(out);
const browser = await launch();
const results = [];
let site;
try {
  site = await stageSite(realpathSync(web), realpathSync(pack), mode);
  const page = await browser.newPage({viewport: {width: 820, height: 1180}});
  page.setDefaultTimeout(12000);
  for (const [item, place, step, rise] of inputs) {
    assert(Number.isInteger(step) && step > 0 && Number.isFinite(rise));
    const query = new URLSearchParams({page: 'guide', item, site: place, section: step - 1});
    await page.goto(site.url + '?' + query);
    const profile = page.locator('#page .profile[open]');
    const caption = await profile.locator('summary').innerText();
    const points = await profile.locator('button').evaluateAll(nodes => nodes.map(button =>
      [Number(button.dataset.id) + 1, button.getBoundingClientRect().top]));
    const same = Math.abs(rise) < .05;
    assert.equal(caption, same ? '通行位置 · 两端同高' :
      '换层位置 · ' + (rise < 0 ? '下行 ' : '上行 ') + Math.abs(rise).toFixed(1) + ' 米', item);
    assert.deepEqual(points.map(([i]) => i), [step, step + 1]);
    assert.equal(Math.sign(points[0][1] - points[1][1]), same ? 0 : Math.sign(rise), item);
    results.push({item, place, step, caption, points});
    if (known.some(row => row[1] === place))
      await page.screenshot({path: join(out, place + '.png'), animations: 'disabled'});
  }
  const [item, blade] = known[0];
  const openStep = async (id, place, section) =>
    page.goto(site.url + '?' + new URLSearchParams({page: 'guide', item: id, site: place, section}));
  await openStep(item, blade, 3);
  const graph = page.locator('#page .profile');
  await page.locator('#page .profile[open]').waitFor();
  const next = page.getByRole('button', {name: '下一步', exact: true});
  await next.click();
  const pins = {};
  for (const [id, label] of [['step:4', '井口登梯处'], ['recall:4', '召回拉杆'], ['step:5', '侧门']]) {
    const marker = page.locator('.erm-pin[data-id="' + id + '"]');
    await marker.waitFor();
    assert((await marker.getAttribute('aria-label')).includes(label), label);
    pins[id] = await marker.getAttribute('style');
  }
  assert.equal(new Set(Object.values(pins)).size, 3);
  assert.match(await graph.innerText(), /侧门/);
  await page.screenshot({path: join(out, 'lift.png'), animations: 'disabled'});
  await next.click();
  await page.locator('#page .profile:not([open])').waitFor();
  await graph.locator('summary').click();
  await page.locator('#page .profile[open]').waitFor();
  await openStep('item_dewkissed_herba', 'site-ac508e760154dcb509c8', 20);
  const plane = layer => page.locator('.erm-map[data-plane="' + layer + '"]');
  await plane('M00').locator('[data-id="step:20"]').waitFor();
  await next.click();
  await plane('M01').locator('[data-id="step:21"]').waitFor();
  const active = await page.locator('.erm-pin[data-id="step:21"]').boundingBox();
  assert(active && active.x > 0 && active.y > 0, 'The active underground point must appear on screen');
  assert.equal(await page.locator('.erm-pin[data-id="step:20"]').count(), 0);
  await page.screenshot({path: join(out, 'underground.png'), animations: 'disabled'});
  await page.getByRole('button', {name: '上一步', exact: true}).click();
  await plane('M00').locator('[data-id="step:20"]').waitFor();
  writeFileSync(join(out, 'results.json'), JSON.stringify({mode, pin: site.configuration.pin, results,
    pins, layers: ['M00', 'M01', 'M00']}, null, 2));
  console.log(mode, results.length);
} finally {
  if (site) stop(site.player, site.resources);
  await browser.close();
}
