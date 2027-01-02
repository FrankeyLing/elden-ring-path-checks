// Use the installed reader for the atlases and the independent return. Other overlays use test coordinates.
// 用已安装的读取器打开底图和独立回程。其他覆盖层使用人工构造的坐标。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openEdition} from '@elden-ring-path/program/release';
import {programVersion} from '../../辅助/程序包.mjs';
import {launch, listen, stop} from './本机服务.mjs';

const [web, root, sha256, evidence] = process.argv.slice(2);
assert(web && root && /^[a-f0-9]{64}$/.test(sha256) && process.argv.length <= 6,
  'Expected MAP_MODULE_DIR PACK_ROOT MANIFEST_SHA256 [EVIDENCE_DIR]');
const size = readFileSync(join(root, 'manifest.json')).length;
const edition = await openEdition(path => readFile(join(root, path)),
  {manifest: {size, sha256}, programVersion, audience: 'internal'});
const {assets, graces} = await edition.registry('player-guide');
const files = new Map([
  ['/', Buffer.from('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width">' +
    '<link rel=icon href="data:,"><link rel=stylesheet href="map.css"><style>body{margin:0}main{height:100dvh}</style><main></main>')],
  ...['index.js', 'marks.js', 'map.css'].map(name => ['/' + name, readFileSync(join(web, name))]),
]);
for (const id of ['M00', 'M01']) {
  files.set('/' + id, await edition.resource(assets[id][0].replace(/^\/assets\//, '')));
}
const server = await listen(req => {
  const body = files.get(req.url);
  const mime = req.url === '/' ? 'text/html' : req.url.endsWith('.css') ? 'text/css' :
    req.url.endsWith('.js') ? 'text/javascript' : 'image/webp';
  if (body) return {body, mime};
});
const frames = page => page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
const view = page => page.evaluate(() => chart.camera());

async function mount(page) {
  await page.goto('http://' + server.host + '/');
  await page.evaluate(async assets => {
    const {createMap} = await import('./index.js');
    globalThis.planes = {};
    for (const id of ['M00', 'M01']) {
      const [, width, height] = assets[id];
      planes[id] = {id, width, height, bytes: await (await fetch('/' + id)).arrayBuffer()};
    }
    globalThis.selects = [];
    globalThis.hovered = null;
    globalThis.chart = createMap(document.querySelector('main'), {
      onSelect: id => selects.push(id), onHover: id => globalThis.hovered = id,
    });
    await chart.setPlane(planes.M00);
    globalThis.center = [5000, 6300];
    globalThis.sample = [
      ['start', [5110, 6240], '出发赐福'], ['fork', [5046, 6290], '石桥岔口'],
      ['level', [4970, 6332], '地窖入口'], ['end', [4890, 6360], '宝箱'],
    ].map(([kind, point, label]) => ({kind, point, label, id: kind}));
    chart.setPins(sample);
    chart.setLines([
      {points: [sample[0].point, [5080, 6256], [5075, 6282], sample[1].point], kind: 'active'},
      {points: [sample[1].point, [5000, 6290], sample[2].point], kind: 'both'},
      {points: [sample[2].point, [4922, 6341], sample[3].point]},
    ]);
    chart.fit(sample.map(pin => pin.point), {padding: 78, maxZoom: 2.4});
  }, assets);
  await frames(page);
}

async function layout(page) {
  const measures = await page.evaluate(() => {
    const img = document.querySelector('.erm-map > img').getBoundingClientRect();
    return sample.map(pin => {
      const el = document.querySelector('[data-id="' + pin.id + '"]');
      const {x, y, width, height} = el.getBoundingClientRect();
      const cx = x + width / 2, cy = y + height / 2;
      const target = document.elementFromPoint(cx, cy);
      return {id: pin.id, width: el.clientWidth, height: el.clientHeight, clickable: target === el, error: Math.max(
        Math.abs(cx - (img.x + pin.point[0] * img.width / planes.M00.width)),
        Math.abs(cy - (img.y + pin.point[1] * img.height / planes.M00.height)))};
    });
  });
  assert(measures.every(pin => pin.clickable && pin.width >= 44 && pin.height >= 44), JSON.stringify(measures));
  assert(measures.every(pin => pin.error < 1), JSON.stringify(measures));
}

async function gestures(page) {
  const map = page.locator('.erm-map');
  const end = page.locator('[data-id="end"]');
  await end.focus();
  assert.equal(await page.evaluate(() => hovered), 'end');
  await end.press('Enter');
  await page.locator('[data-id="start"]').tap();
  assert.deepEqual(await page.evaluate(() => selects), ['end', 'start']);
  const origin = await view(page);
  await map.press('ArrowRight');
  await map.press('+');
  assert((await view(page)).center[0] > origin.center[0]);
  assert((await view(page)).zoom > origin.zoom);
  const after = await view(page);
  await page.setViewportSize({width: 1180, height: 820});
  await frames(page);
  assert.deepEqual(await view(page), after);
  await page.mouse.move(300, 250);
  await page.mouse.down();
  await page.mouse.move(360, 280, {steps: 5});
  await page.mouse.up();
  const dragged = await view(page);
  assert(dragged.center[0] < after.center[0] && dragged.center[1] < after.center[1]);
  await page.mouse.wheel(0, -120);
  await frames(page);
  const zoomed = await view(page);
  assert(zoomed.zoom > dragged.zoom);
  assert(Math.abs(zoomed.center[0] - 230 / zoomed.zoom - (dragged.center[0] - 230 / dragged.zoom)) < 0.01);
  const session = await page.context().newCDPSession(page);
  const touch = (type, points) => session.send('Input.dispatchTouchEvent', {type,
    touchPoints: points.map((x, id) => ({x, y: 140, id}))});
  await touch('touchStart', [200, 300]);
  await touch('touchMove', [175, 325]);
  await touch('touchEnd', []);
  await frames(page);
  assert((await view(page)).zoom > zoomed.zoom);
  await page.evaluate(camera => {
    chart.restore(camera);
    chart.setPins([...sample].reverse());
  }, dragged);
  await frames(page);
  assert.deepEqual(await view(page), dragged);
}

async function gaps(page) {
  await page.evaluate(() => {
    chart.setInsets({left: 340, bottom: 120});
    chart.setPins([]);
    chart.setLines([{points: [[4900,6300],[4960,6300]]}, {points: [[5040,6300],[5100,6300]]}]);
    chart.focus(center, 1);
  });
  await frames(page);
  const pixels = await page.evaluate(() => {
    const ctx = document.querySelector('canvas').getContext('2d');
    const x = (innerWidth + 340) / 2, y = (innerHeight - 120) / 2;
    return [-65, 0, 65].map(offset => ctx.getImageData(x + offset, y, 1, 1).data[3] > 0);
  });
  assert.deepEqual(pixels, [true, false, true]);
  const reversed = await page.evaluate(async () => {
    const {lines} = await import('./marks.js');
    const outbound = [[4900,6300],[5000,6300],[5100,6300]];
    return lines([{points: outbound}, {points: [...outbound].reverse(), kind: 'return'}]);
  });
  assert.equal(reversed.length, 1);
  assert.equal(reversed[0].kind, 'both');
  await assert.rejects(page.evaluate(() => chart.setLines([{points: [[1,2],[NaN,1]]}])), /Invalid map point/);
}

async function returnSpans(page) {
  const inspect = input => page.evaluate(async data => {
    const {returnPlan, lines} = await import('./marks.js');
    const plan = returnPlan(data);
    return {...plan, repeated: lines(plan.lines)};
  }, input);
  const input = (kind, world, part = 0) => ({kind, world, part, routeId: 'test',
    points: world.map(([x, , z]) => [x, z])});
  const walk = input('walk', [[0,0,0],[5,0,0],[10,0,0],[15,0,0]]);
  walk.first = 7;
  const back = input('return', [[15,0,0],[12,0,2],[10,0,0],[8,0,0],[5,0,0],[0,0,2]]);
  const split = await inspect([walk, back]);
  assert.deepEqual(split.turn, [15,0]);
  assert.deepEqual(split.forks, [[10,0],[5,0]]);
  assert.deepEqual(split.lines.map(line => [line.kind, line.first, line.points]), [
    ['walk',7,[[0,0],[5,0]]], ['both',8,[[5,0],[10,0]]], ['walk',9,[[10,0],[15,0]]],
    ['return',0,[[15,0],[12,2],[10,0]]], ['return',4,[[5,0],[0,2]]],
  ]);
  assert.deepEqual(split.repeated, split.lines);

  // A projection can hide stairs, backtracking, and the distance between two disconnected spans.
  // 投影可能掩盖高度变化、局部折返和断口，所以要逐个核对这些反例。
  const straight = input('walk', [[0,0,0],[10,0,0]]);
  for (const legs of [
    [[[0,0,0],[5,0,0],[10,0,0]]],
    [[[10,0,0],[5,1,0],[0,0,0]]],
    [[[10,0,0],[5,0,0.11],[0,0,0]]],
    [[[10,0,0],[3,0,0],[6,0,0],[0,0,0]]],
    [[[10,0,0],[6,0,0]],[[4,0,0],[0,0,0]]],
    [[[10,8,0],[0,8,0]]],
  ]) {
    const trial = [straight, ...legs.map((leg, i) => input('return', leg, i))];
    const plan = await inspect(trial);
    assert.deepEqual(plan.lines.map(l => l.points), trial.map(l => l.points));
    assert.deepEqual(plan.lines.map(l => l.kind), trial.map(l => l.kind));
    assert.deepEqual(plan.repeated, plan.lines);
    assert.deepEqual(plan.forks, []);
    if (legs[0][0][1] === 8) assert.equal(plan.turn, null);
  }
  await assert.rejects(inspect([{...straight, world: [[0,0,0]]}]), /Invalid world points/);

  // Keep independent expectations for the two short shared spans in the verified castle route.
  // 城内路线有两小段去程与回程重叠。用独立登记的点位序号检查这两处。
  const {guides: {exile}} = await edition.registry('featured');
  const route = await edition.route(exile.routeId, exile.origin);
  assert.deepEqual(route.parts.map(p => p.points.length), [3,8,7]);
  assert.deepEqual(exile.return.map(p => p.length), [41,63,11]);
  const outward = route.parts.map((p, i) => input('walk', p.points, i));
  const homeward = exile.return.map((p, i) => input('return', p, i));
  const actual = await inspect([...outward, ...homeward].map(p => ({...p, routeId: route.id})));
  assert.deepEqual(actual.turn, outward[2].points[6]);
  assert.deepEqual(actual.forks, [[0,2],[0,4],[1,46],[1,48]].map(([part, i]) => homeward[part].points[i]));
  assert.deepEqual(actual.lines.map(l => [l.kind, l.part, l.first, l.points.length]), [
    ['walk',0,0,3], ['walk',1,0,3], ['both',1,2,2], ['walk',1,3,5],
    ['walk',2,0,5], ['both',2,4,2], ['walk',2,5,2],
    ['return',0,0,3], ['return',0,4,37], ['return',1,0,47], ['return',1,48,15], ['return',2,0,11],
  ]);
  for (const l of actual.lines) {
    assert.equal(l.routeId, route.id);
    const original = (l.kind === 'return' ? homeward : outward)[l.part].points;
    assert.deepEqual(l.points, original.slice(l.first, l.first + l.points.length));
  }
  assert.deepEqual(actual.repeated, actual.lines);
  const tips = await page.evaluate(async () => {
    const {drawLines} = await import('./marks.js');
    const ctx = new OffscreenCanvas(52,40).getContext('2d');
    drawLines(ctx, [{kind: 'both', points: [[14,20],[38,20]]}], p => p);
    return [22,30].map(x => ctx.getImageData(x,15,1,1).data[0] > 180);
  });
  assert.deepEqual(tips, [true, true]);
}

async function controls(page) {
  await page.evaluate(() => {
    chart.setInsets({});
    chart.setLines([]);
    chart.focus(center, 1);
    chart.setPins([{id: 'edge', label: '控件旁的地点', count: 23,
      point: [center[0] + innerWidth / 2 - 30, center[1] + innerHeight / 2 - 75]}]);
  });
  await frames(page);
  const marker = page.getByRole('button', {name: /23 组来源/});
  await marker.tap();
  assert.equal(await page.evaluate(() => selects.at(-1)), 'edge');
  await page.getByRole('button', {name: '放大'}).click();
  assert.equal((await view(page)).zoom, 1.5);
  await page.getByRole('button', {name: '缩小'}).click();
  assert.equal((await view(page)).zoom, 1);
  await page.getByRole('button', {name: '全图'}).click();
  assert.equal((await view(page)).manual, false);
}

async function crowds(page) {
  await page.evaluate(() => {
    chart.setInsets({});
    chart.setLines([]);
    chart.focus(center, 0.3);
    chart.setPins(['北', '中', '南'].map(id => ({id, kind: 'grace', label: id + '侧赐福', point: center})));
  });
  await frames(page);
  await page.getByRole('button', {name: '3 处地点', exact: true}).click();
  await page.getByRole('button', {name: '南侧赐福'}).click();
  await frames(page);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.id), '南');
  assert.equal(await page.evaluate(() => selects.at(-1)), '南');
  await page.evaluate(() => chart.focus(center, 2));
  await frames(page);
  const locations = await page.locator('.erm-pin').evaluateAll(nodes => nodes.map(el => {
    const {x, y} = el.getBoundingClientRect();
    return [x, y];
  }));
  assert.equal(locations.length, 3);
  for (const [i, a] of locations.entries()) {
    assert(locations.slice(i + 1).every(b => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) >= 44));
  }
  await page.evaluate(graces => {
    chart.fit();
    chart.setPins(graces);
  }, Object.entries(graces).filter(([, row]) => row[3]?.[0] === 'M00').map(([id, [label, , , [, x, y]]]) =>
    ({id, label, kind: 'grace', point: [x, y]})));
  await frames(page);
  const counts = await page.locator('.erm-pin').evaluateAll(nodes => nodes.map(el => el.ids.length));
  assert(counts.length > 3 && counts.some(n => n > 1));
}

async function planes(page) {
  const before = await view(page);
  const failed = await page.evaluate(async () => {
    try { await chart.setPlane({...planes.M00, bytes: new Uint8Array([0])}); }
    catch (error) { return error.name; }
  });
  assert.equal(failed, 'EncodingError');
  assert.deepEqual(await view(page), before);
  const swapped = await page.evaluate(() => Promise.all([chart.setPlane(planes.M00), chart.setPlane(planes.M01)]));
  assert.deepEqual(swapped, [false, true]);
  await frames(page);
  assert.equal((await view(page)).plane, 'M01');
  assert.equal(await page.locator('.erm-pin').count(), 0);
  await assert.rejects(page.evaluate(camera => chart.restore(camera), before), /Wrong map plane/);
  await page.evaluate(() => chart.destroy());
  assert.equal(await page.locator('.erm-map').count(), 0);
}

let browser;
try {
  browser = await launch();
  const page = await browser.newPage({hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce'});
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const [width, height] of [[320, 568], [390,844], [568,320], [820,1180], [1180,820], [1440,960]]) {
    await page.setViewportSize({width, height});
    await mount(page);
    await layout(page);
    if (evidence) await page.screenshot({path: join(evidence, 'overlay-' + width + '.png')});
  }
  await gestures(page);
  await gaps(page);
  await returnSpans(page);
  await controls(page);
  await crowds(page);
  await planes(page);
  assert.deepEqual(errors, []);
  console.log(browser.version(), '6 viewports, keyboard, mouse, touch, gaps, groups, layer replacement, castle return passed');
} finally {
  stop(server);
  await browser?.close();
}
