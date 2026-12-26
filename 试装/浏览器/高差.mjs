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
  writeFileSync(join(out, 'results.json'), JSON.stringify({mode, pin: site.configuration.pin, results}, null, 2));
  console.log(mode, results.length);
} finally {
  if (site) stop(site.player, site.resources);
  await browser.close();
}
