import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack] = process.argv.slice(2);
assert(web && pack, 'Expected a staged player and its matching pack');
const site = await stageSite(resolve(web), resolve(pack), 'local', []);
const browser = await launch();

async function scan() {
  const {openEdition} = await import('./core/dist/release/index.js');
  const {sheetsFor, visibleSheets} = await import('./player/map/sheets.js');
  const {doorwayView, passages} = await import('./player/map/passages.js');
  const {pin, root} = await (await fetch('launch.json')).json();
  const edition = await openEdition(async name => new Uint8Array(await (await fetch(root + name)).arrayBuffer()), pin);
  const index = JSON.parse(new TextDecoder().decode(await edition.resource('terrain/index')));
  const worker = new Worker('./player/map/etching.js', {type: 'module'});
  const ask = message => new Promise((resolve, reject) => {
    worker.onmessage = ({data}) => resolve(data);
    worker.onerror = reject;
    worker.postMessage(message);
  });
  const width = 640, height = 512;
  const pixels = () => new OffscreenCanvas(width, height).getContext('2d', {willReadFrequently: true});
  const read = ctx => ctx.getImageData(0, 0, width, height).data;
  // A passage crosses a hole in a field and continues beyond the 48 metre feather.
  // 通道穿过室外地面的孔洞，向远处延伸到入口渐变范围以外。
  const box = (x, y, u, v) => [[x, y], [x, v], [u, v], [u, y], [x, y]];
  const fixtures = {
    field: [[0, [box(0, 0, 104, 100), box(47, 30, 62, 70)], []]],
    room: [[0, [box(10, 20, 130, 80)], []], [60, [box(121, 10, 152, 90)], []]],
    tower: [[24, [box(165, 40, 185, 60)], []]],
    plain: [[-36, [box(0, 0, 256, 256)], []]],
  };
  const tiles = [];
  for (const [key, layers] of Object.entries(fixtures)) {
    const bytes = new TextEncoder().encode(JSON.stringify({layers}));
    await ask({key, bytes});
    tiles.push({id: key, sha256: key, point: [0, 100], bounds: [0, 0, 200, 100],
      kind: ['field', 'plain'].includes(key) ? 'outside' : 'scene'});
  }
  const sample = async options => {
    const {bitmap} = await ask({tiles, width, height, scale: 3, left: 0, top: 0, cool: true, ...options});
    const ctx = pixels();
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return [[4, 50], [18, 50], [55, 50], [54, 25], [81, 50], [113, 50], [144, 50], [174, 50]]
      .map(([x, y]) => [...ctx.getImageData(x * 3, y * 3, 1, 1).data]);
  };
  const doorway = {center: [18, 50], radius: 48, height: 0, scene: 'room'};
  const overview = await sample({});
  const entrance = await sample({windows: [doorway]});
  const follow = await sample({indoor: true, foreground: 'room', low: -6, high: 6});
  for (const {id: release} of tiles) worker.postMessage({release});
  const doors = passages(index), results = [];
  for (const focus of index.tiles.filter(t => t.kind !== 'outside')) {
    const [l, t, r, b] = focus.bounds;
    const center = [(l + r) / 2, (t + b) / 2];
    const scale = Math.min(width / (r - l + 50), height / (b - t + 50));
    const left = center[0] - width / scale / 2, top = center[1] - height / scale / 2;
    const bounds = [left, top, left + width / scale, top + height / scale];
    const tiles = visibleSheets(sheetsFor(index.tiles, focus.layer), bounds, center, undefined, focus.id);
    if (!tiles.includes(focus)) throw new Error('Omitted ' + focus.id);
    const pins = tiles.filter(t => t.kind === 'outside').flatMap(t => doors.get(t.id) ?? []);
    const windows = doorwayView(tiles, pins, bounds, {});
    const keys = new Set(), floors = pixels(), image = pixels();
    // Trace the original rings independently of the worker's floor selection and doorway masks.
    // 直接描出原始地面轮廓，检查范围不受绘图线程选层和入口渐变的影响。
    for (const tile of tiles) {
      const key = tile.sha256;
      const bytes = await edition.resource('terrain/' + key);
      if (!keys.has(key)) {
        await ask({key, bytes});
        keys.add(key);
      }
      if (tile !== focus) continue;
      const [x, y] = tile.point;
      floors.setTransform(scale, 0, 0, -scale, (x - left) * scale, (y - top) * scale);
      for (const [, rings] of JSON.parse(new TextDecoder().decode(bytes)).layers) {
        floors.beginPath();
        for (const ring of rings) {
          floors.moveTo(...ring[0]);
          for (const p of ring.slice(1)) floors.lineTo(...p);
          floors.closePath();
        }
        floors.fill('evenodd');
      }
    }
    const mask = read(floors);
    const view = {width, height, left, top, scale, tiles, cool: true};
    const row = {scene: focus.id, area: 0, transparent: 0, wrongFloor: 0};
    for (const inside of [false, true]) {
      const heightAt = focus.height[0];
      const {bitmap} = await ask(inside ? {...view, indoor: focus.kind === 'scene', foreground: focus.id,
        low: heightAt - 6, high: heightAt + 6} : {...view, windows});
      image.clearRect(0, 0, width, height);
      image.drawImage(bitmap, 0, 0);
      bitmap.close();
      const colors = read(image);
      for (let i = 0; i < colors.length; i += 4) {
        if (mask[i + 3] !== 255) continue;
        if (!inside) row.area++;
        if (colors[i + 3] !== 255) row.transparent++;
        if (inside && focus.kind === 'scene' && colors[i + 1] < colors[i] + 4) row.wrongFloor++;
      }
    }
    for (const release of keys) worker.postMessage({release});
    results.push(row);
  }
  worker.terminate();
  return {rows: results, overview, entrance, follow};
}

try {
  const page = await browser.newPage();
  await page.goto(site.url + 'launch.json');
  const {rows, overview, entrance, follow} = await page.evaluate(scan);
  const ink = points => points.map(([r, g, , alpha]) => alpha < 255 ? 'missing' : r + 9 < g ? 'room' : 'field');
  assert.deepEqual(ink(overview), ['field', 'field', 'room', 'field', 'field', 'room', 'room', 'room']);
  assert.deepEqual(ink(follow), ['field', 'room', 'room', 'room', 'room', 'room', 'room', 'room']);
  assert.equal(ink(entrance)[1], 'room');
  assert(overview[3][0] > entrance[3][0] && entrance[3][0] > follow[3][0]);
  for (const i of [0, 2, 4, 5, 6, 7]) assert.deepEqual(entrance[i], overview[i]);
  console.log(JSON.stringify(rows));
  assert(rows.length && rows.every(r => r.area > 0));
  assert.deepEqual(rows.filter(r => r.transparent || r.wrongFloor), []);
} finally {
  await browser.close();
  stop(site.player, site.resources);
}
