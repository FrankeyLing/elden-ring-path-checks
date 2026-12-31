import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {hasMixedRoutes} from '../版本.mjs';
import {launch, stageSite, stop} from './本机服务.mjs';

const [web, pack] = process.argv.slice(2);
assert(web && pack, 'Expected a staged player and its matching pack');
const site = await stageSite(resolve(web), resolve(pack), 'local', []);
const browser = await launch();

async function scan({checkPalette, checkJoins, checkSlope}) {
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
  async function load(key, layers) {
    const bytes = new TextEncoder().encode(JSON.stringify({layers}));
    await ask({key, bytes});
  }
  const fixtures = {
    field: [[0, [box(0, 0, 104, 100), box(47, 30, 62, 70)], []]],
    room: [[0, [box(10, 20, 130, 80)], []], [60, [box(121, 10, 152, 90)], []]],
    tower: [[24, [box(165, 40, 185, 60)], []]],
    plain: [[-36, [box(0, 0, 256, 256)], []]],
  };
  const tiles = [];
  for (const [key, layers] of Object.entries(fixtures)) {
    await load(key, layers);
    tiles.push({id: key, sha256: key, point: [0, 100], bounds: [0, 0, 200, 100],
      kind: ['field', 'plain'].includes(key) ? 'outside' : 'scene'});
  }
  const draw = async options => {
    const {bitmap} = await ask({tiles, width, height, scale: 3, left: 0, top: 0, cool: true, ...options});
    const ctx = pixels();
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return ctx;
  };
  const sample = async options => {
    const ctx = await draw(options);
    return [[4, 50], [18, 50], [55, 50], [54, 25], [81, 50], [113, 50], [144, 50], [174, 50]]
      .map(([x, y]) => [...ctx.getImageData(x * 3, y * 3, 1, 1).data]);
  };
  const doorway = {center: [18, 50], radius: 48, height: 0, scene: 'room'};
  const overview = await sample({});
  const entrance = await sample({windows: [doorway]});
  const follow = await sample({indoor: true, foreground: 'room', low: -6, high: 6});

  // Keep the backing fixed and expand only the room bounds for a full-canvas reference.
  // 固定纸纹的覆盖范围，只放宽室内的边界，取得整幅合成的对照图。
  const full = [-256, -256, 512, 512];
  const bounds = {plain: full, room: [10, 10, 152, 90], tower: [165, 40, 185, 60]};
  const tight = tiles.map(t => ({...t, bounds: bounds[t.id] ?? t.bounds}));
  const wide = tight.map(t => t.kind === 'scene' ? {...t, bounds: full} : t);
  for (const options of [
    {windows: [doorway]},
    {indoor: true, foreground: 'room', low: -6, high: 6},
    {left: 78.25, top: 6.25, scale: 8.125},
    {left: 152.1, top: 8.5, scale: 8.125},
    {left: 220, scale: 8.125},
  ]) {
    for (const cool of [true, false]) {
      const view = {localRaster: true, cool, ...options};
      const reference = read(await draw({...view, tiles: wide}));
      const actual = read(await draw({...view, tiles: tight}));
      const index = actual.findIndex((v, i) => v !== reference[i]);
      if (index !== -1) throw new Error('Room bounds changed pixel ' + Math.floor(index / 4) + ' ' + JSON.stringify(view));
    }
  }
  for (const {id: release} of tiles) worker.postMessage({release});

  // Move each strip under the same screen pixel so the grain is identical in every sample.
  // 把每个高度带的中心移到同一个屏幕像素，排除纸纹的干扰。
  async function shades(kind, cool, count) {
    const levels = Array.from({length: count}, (_, i) => 12 * (i - 3));
    async function strip(id, x, heights) {
      await load(id, heights.map((level, i) => [level, [box(i * 16, 0, i * 16 + 16, 40)], []]));
      return {id, sha256: id, kind, point: [x, 40], bounds: [x, 0, x + 16 * heights.length, 40],
        height: [heights[0], heights.at(-1) + 12]};
    }
    const main = await strip('main', 0, levels);
    const neighbor = await strip('neighbor', 16 * count, [-360, -348]);
    const ctx = new OffscreenCanvas(1, 1).getContext('2d', {willReadFrequently: true});
    const colors = [];
    for (const [i, level] of levels.entries()) {
      const readCenter = async (tiles, options) => {
        const {bitmap} = await ask({width: 384, height: 40, scale: 1, top: 0, left: 16 * i - 152,
          tiles, cool, ...options});
        ctx.clearRect(0, 0, 1, 1);
        ctx.drawImage(bitmap, 160, 20, 1, 1, 0, 0, 1, 1);
        bitmap.close();
        return [...ctx.getImageData(0, 0, 1, 1).data];
      };
      const selection = kind === 'scene' ? {indoor: true, foreground: main.id} : {};
      colors.push({level, base: await readCenter([main]), joined: await readCenter([main, neighbor]),
        selected: await readCenter([main, neighbor], {...selection, low: level, high: level + 12})});
    }
    for (const {id: release} of [main, neighbor]) worker.postMessage({release});
    return colors;
  }
  // Compare a real worker frame before and after changing the height samples inside a single band.
  // 同一高度带内只改变采样高度，直接对比绘图线程交付的两幅图。
  async function slope() {
    const layers = [[0, [box(0, 0, 128, 100)], []]];
    const tile = {kind: 'outside', point: [0, 100], sha256: 'hill', id: 'hill', bounds: [0, 0, 128, 100]};
    const view = {tiles: [tile], scale: 5, width, height, left: 0, top: 0, localRaster: true};
    async function sample(rise) {
      const heights = Array.from({length: 65 * 51}, (_, i) => 96 + (rise ? Math.floor(i % 65 / 2) : 16));
      const relief = [[[0, 0, 65, 51, btoa(String.fromCharCode(...heights))], []]];
      await ask({key: tile.sha256, bytes: new TextEncoder().encode(JSON.stringify({layers, relief}))});
      const colors = [];
      for (const left of [0, .2, 0]) {
        const ctx = await draw({...view, left});
        colors.push([80, 320, 560].map(x => [...ctx.getImageData(x, 250, 1, 1).data]));
      }
      return colors;
    }
    return {hill: await sample(true), level: await sample(false)};
  }
  const slopes = checkSlope && await slope();
  const palette = checkPalette && {
    outside: await shades('outside', false, 12),
    survey: await shades('scene', true, 8),
    paper: await shades('scene', false, 8),
  };
  // Centre a shared edge on a half pixel. Transpose the same field to test both axes.
  // 将共边放在像素正中，再转置同一片地面以核对两个方向。
  async function fieldJoin(vertical) {
    const boundary = 256, pixel = 128, scale = 2;
    const origin = boundary - (pixel + .5) / scale;
    const axes = (across, along) => vertical ? [across, along] : [along, across];
    async function cell(id, ...rings) {
      const faces = rings.map(ring => ring.map(p => axes(...p)));
      const points = faces.flat();
      const bounds = [Math.min, Math.max].flatMap(extreme =>
        [0, 1].map(i => boundary + extreme(...points.map(p => p[i]))));
      const surface = faces.map(face => face.map(([x, y]) => [x, -y]));
      await load(id, [[96, surface, []]]);
      return {id, sha256: id, kind: 'outside', point: [boundary, boundary], bounds};
    }
    const a = await cell('a', box(-36, 16, 0, 88), box(-8, 52, 0, 68));
    const b = await cell('b', box(0, 32, 36, 104), box(0, 52, 8, 68));
    const whole = await cell('whole', box(-36, 16, 0, 32), box(-36, 32, 36, 88),
      box(0, 88, 36, 104), box(-8, 52, 8, 68));
    // A thin slot along a lone tile edge must survive the arrival of a distant tile.
    // 孤立地块的边缘有一道窄缝，远处地块载入后应保留这道窄缝。
    const lone = await cell('lone', box(-1, 16, 36, 104), box(-.125, 40, .125, 48));
    const far = await cell('far', box(512, 16, 548, 104));
    async function edge(...tiles) {
      const ctx = await draw({tiles, scale, left: origin, top: origin, localRaster: true});
      const at = pos => [...ctx.getImageData(...axes(pixel, pixel + scale * pos), 1, 1).data];
      return {firstCliff: at(24), beforeHole: at(44), hole: at(60), afterHole: at(76), lastCliff: at(96)};
    }
    const result = {joined: await edge(a, b), whole: await edge(whole),
      alone: await edge(lone), distant: await edge(lone, far)};
    for (const {id: release} of [a, b, whole, lone, far]) worker.postMessage({release});
    return result;
  }
  const joins = checkJoins && {vertical: await fieldJoin(true), horizontal: await fieldJoin(false)};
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
  return {rows: results, overview, entrance, follow, palette, joins, slopes};
}

function verifyJoins(joins) {
  for (const [axis, {joined, whole, alone, distant}] of Object.entries(joins)) {
    assert.deepEqual(distant, alone, axis + ' changed without an adjacent field');
    assert.deepEqual(joined.hole, whole.hole, axis + ' filled a hole');
    assert(joined.hole[0] < joined.beforeHole[0] && joined.hole[0] < joined.afterHole[0], axis + ' lost a hole');
    // Independent fills and the feathered backing can round a few channel values differently.
    // 独立填充与纸纹边缘的渐变会使部分色值出现小幅舍入误差。
    for (const [point, color] of Object.entries(joined)) {
      const error = Math.max(...color.map((channel, j) => Math.abs(channel - whole[point][j])));
      assert(error <= 4, axis + ' ' + point + ' differs from continuous ground by ' + error);
    }
  }
}

function verifyPalette(palette) {
  const light = ([r, g, b]) => 2126 * r + 7152 * g + 722 * b;
  for (const [style, bands] of Object.entries(palette)) {
    assert.equal(bands.length, style === 'outside' ? 12 : 8);
    for (const [i, {level, base, joined, selected}] of bands.entries()) {
      const name = style + ' at ' + level + ' m';
      assert.equal(base[3], 255, name);
      assert.deepEqual(joined, base, name + ' changed with a neighboring tile');
      assert.deepEqual(selected, base, name + ' changed with floor selection');
      if (i === 0) continue;
      const previous = bands[i - 1];
      assert.equal(level - previous.level, 12);
      if (style === 'outside') assert.notDeepEqual(base, previous.base, name + ' matches the previous band');
      else assert(light(base) > light(previous.base), name + ' did not get lighter');
    }
  }
  const {outside, survey, paper} = palette;
  assert(outside.at(-1).level - outside[0].level > 120);
  assert(light(outside.at(-1).base) > light(outside[0].base), 'Outdoor high ground did not get lighter');
  assert(survey.every(({base: [r, g]}) => g >= r + 4), 'Expected cool indoor floors');
  assert(paper.every(({base: [r, g]}) => r > g), 'Expected warm indoor floors');
}

try {
  const page = await browser.newPage();
  await page.goto(site.url + 'launch.json');
  const {programVersion} = site.configuration.pin;
  const checkPalette = hasMixedRoutes(programVersion, 78), checkJoins = hasMixedRoutes(programVersion, 87);
  const checkSlope = hasMixedRoutes(programVersion, 93);
  const {rows, overview, entrance, follow, palette, joins, slopes} =
    await page.evaluate(scan, {checkPalette, checkJoins, checkSlope});
  if (checkSlope) {
    const {hill, level} = slopes;
    assert.deepEqual(hill[0], hill[2]);
    for (const [foot, middle, crest] of hill) {
      assert(foot[0] + 36 < middle[0] && middle[0] + 24 < crest[0]);
      assert(foot[1] < middle[1] && middle[1] < crest[1]);
    }
    for (const colors of level) {
      const reds = colors.map(c => c[0]);
      assert(Math.max(...reds) - Math.min(...reds) < 15, 'False slope on level ground');
    }
  }
  if (checkPalette) verifyPalette(palette);
  if (checkJoins) verifyJoins(joins);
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
