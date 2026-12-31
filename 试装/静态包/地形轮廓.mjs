import assert from 'node:assert/strict';
import {atlasOffset} from '@elden-ring-path/program/catalog';
import {digest, isDigest} from '@elden-ring-path/program/release';
import {hasMixedRoutes} from '../版本.mjs';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';

const atlas = {M00: [9728, 9216], M01: [6400, 6912], M10: [5120, 6144]};
const vector = (value, size) => Array.isArray(value) && value.length === size && value.every(Number.isFinite);
const indexKey = 'terrain/index';

async function read({edition, manifest}, name) {
  const ref = manifest.resources[name];
  assert(ref && ref.codec === 'gzip', name);
  checkUniqueKeys(Object.keys(ref), ['sha256', 'size', 'codec', 'unpacked', 'contentSha256'], name);
  // The reader authenticates the compressed object. Check its decoded content against the separate receipt.
  // 读取器会核对压缩文件，回读时再按解压后的内容摘要逐份复验。
  const bytes = await edition.resource(name);
  assert.equal(bytes.length, ref.unpacked, name);
  assert.equal(await digest(bytes), ref.contentSha256, name);
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
}

function tileIndex(tiles, resources) {
  const scenes = new Map(), objects = new Map();
  assert(Array.isArray(tiles) && tiles.length, 'empty terrain');
  for (const tile of tiles) {
    const {id, layer, kind, variant, frame, point, bounds, height, sha256, size} = tile;
    assert.match(id, /^m\d\d_\d\d_\d\d_(00|10)$/);
    assert(!scenes.has(id) && Object.hasOwn(atlas, layer), id);
    const field = id.startsWith('m60_') || id.startsWith('m61_');
    assert.equal(kind, field ? 'outside' : layer === 'M01' ? 'below' : 'scene', id);
    if (field) assert.equal(layer, id.startsWith('m60_') ? 'M00' : 'M10', id);
    assert.equal(variant, field && id.endsWith('_10') ? 'alternate' : 'base', id);
    assert(vector(frame, 2) && vector(point, 2) && vector(bounds, 4) && vector(height, 2), id);
    assert(bounds[0] < bounds[2] && bounds[1] < bounds[3] && height[0] <= height[1], id);
    assert(isDigest(sha256), id);
    const name = 'terrain/' + sha256;
    assert.equal(resources[name]?.sha256, sha256, id);
    assert.equal(resources[name].size, size, id);
    scenes.set(id, tile);
    if (!objects.has(name)) objects.set(name, []);
    objects.get(name).push(tile);
  }
  for (const {id, variant} of tiles) {
    if (variant === 'alternate') assert(scenes.has(id.slice(0, -2) + '00'), id);
  }
  return {scenes, objects};
}

// Keep measurements separate from the polygon topology. A missing grid can be a sub-cell ledge.
// 高度样本与地面轮廓分开核验。窄于采样间距的岩台可能没有任何格点。
export function checkBand(data, base, lines, [low, high], inside, id) {
  assert(Array.isArray(data) && data.length === 2, id);
  const [grid, tags] = data;
  assert(Array.isArray(tags) && tags.length === lines.length, id);
  for (const h of tags) assert(Number.isInteger(h) && h % 2 === 0 && h >= low && h <= high, id);
  if (grid === null) return;
  assert(Array.isArray(grid) && grid.length === 5, id);
  const [x, z, w, h, encoded] = grid;
  assert([x, z, w, h].every(Number.isSafeInteger) && x % 2 === 0 && z % 2 === 0, id);
  assert(w > 0 && h > 0 && w * h <= 1048576 && typeof encoded === 'string', id);
  assert(inside([x, z]) && inside([x + 2 * (w - 1), z + 2 * (h - 1)]), id);
  const raw = Buffer.from(encoded, 'base64');
  assert(raw.length === w * h && raw.toString('base64') === encoded && raw.some(Boolean), id);
  // Each quarter-metre sample can lie half a step outside the original vertical extent.
  // 四舍五入到四分之一米，极值最多偏离原地面八分之一米。
  for (const value of raw) {
    if (!value) continue;
    const elevation = base - 24 + value / 4;
    assert(elevation >= low - .125 && elevation <= high + .125, id);
  }
}

function checkContours({origin, layers, relief}, tile, sampled) {
  const {id, point: [x, y], frame, bounds: [left, top, right, bottom], height: [low, high]} = tile;
  assert(vector(origin, 3) && Array.isArray(layers) && layers.length, id);
  assert(Math.abs(x - origin[0] - frame[0]) < 1e-6 && Math.abs(y + origin[2] - frame[1]) < 1e-6, id);
  // Repaired edges use a centimetre grid. Allow half a grid unit at the measured boundary.
  // 重算投影重叠的边界时会用到厘米网格，在测量边界处允许半个最小刻度的舍入误差。
  const inside = p => vector(p, 2) && x + p[0] >= left - .005 && x + p[0] <= right + .005
    && y - p[1] >= top - .005 && y - p[1] <= bottom + .005;
  let previous = -Infinity;
  if (sampled && tile.kind !== 'scene') assert(Array.isArray(relief) && relief.length === layers.length, id);
  else assert.equal(relief, undefined, id);
  for (const [i, row] of layers.entries()) {
    assert(Array.isArray(row) && row.length === 3, id);
    const [base, rings, lines] = row;
    assert(Number.isInteger(base) && base % 12 === 0 && base > previous && base <= high && base + 12 >= low, id);
    previous = base;
    assert(Array.isArray(rings) && rings.length && Array.isArray(lines), id);
    for (const ring of rings) {
      assert(Array.isArray(ring) && ring.length >= 4 && ring.every(inside), id);
      assert.deepEqual(ring[0], ring.at(-1), id);
    }
    if (relief) checkBand(relief[i], base, lines, tile.height, inside, id);
    for (const line of lines) assert(Array.isArray(line) && line.length >= 2 && line.every(inside), id);
  }
}

function checkGraces(graces, scenes, guide) {
  assert(graces && !Array.isArray(graces) && Object.keys(graces).length, 'terrain graces');
  const mapped = Object.keys(guide.graces).filter(key => guide.graces[key][3]);
  checkUniqueKeys(Object.keys(graces), mapped, 'terrain grace');
  for (const [layer, size] of Object.entries(atlas)) {
    assert.deepEqual(guide.assets[layer].slice(1, 3), size, layer);
  }
  for (const [id, entry] of Object.entries(graces)) {
    assert(Array.isArray(entry) && entry.length === 2 && Number.isFinite(entry[1]), id);
    const scene = scenes.get(entry[0]);
    const pin = guide.graces[id]?.[3];
    assert(scene && pin?.[0] === scene.layer, id);
    const [layer, u, v] = pin;
    const [dx, dy] = atlasOffset(layer, guide.assets[layer], u, v);
    const [left, top, right, bottom] = scene.bounds;
    const [low, high] = scene.height;
    assert(u + dx >= left - .1 && u + dx <= right + .1 && v + dy >= top - .1 && v + dy <= bottom + .1, id);
    assert(entry[1] >= low - .1 && entry[1] <= high + .1, id);
  }
}

function checkPassages(passages, scenes) {
  assert.deepEqual(Object.keys(passages).sort(), ['links', 'names']);
  const rooms = [...scenes.values()].filter(t => t.kind !== 'outside').map(t => t.id);
  checkUniqueKeys(Object.keys(passages.names), rooms, 'passage names');
  for (const name of Object.values(passages.names)) assert(typeof name === 'string' && name.trim());
  const seen = new Set();
  for (const link of passages.links) {
    const [kind, a, b] = link;
    assert.equal(link.length, 3);
    assert(['loading', 'map_edge', 'portal', 'waygate', 'event_lift', 'paired_lift', 'coffin',
      'stone_steps', 'encounter_gate'].includes(kind), 'passage type');
    assert.notEqual(a[0], b[0], 'same passage tile');
    const pair = JSON.stringify([a, b].sort(([u], [v]) => u.localeCompare(v)));
    assert(!seen.has(pair), 'duplicate passage');
    seen.add(pair);
    for (const [id, ...position] of [a, b]) {
      assert(vector(position, 3) && scenes.has(id), 'passage coordinates');
      const [x, y, h] = position;
      const {bounds: [l, t, r, d], height: [low, high]} = scenes.get(id);
      assert(x >= l - .1 && x <= r + .1 && y >= t - .1 && y <= d + .1 && h >= low - .1 && h <= high + .1,
        'passage beyond terrain ' + id);
    }
  }
}

export async function checkTerrain(candidate, approved) {
  const {resources} = candidate.manifest;
  assert(isDigest(approved), 'terrain approval');
  assert.equal(resources[indexKey]?.contentSha256, approved, indexKey);
  const {tiles, graces, passages, ...header} = await read(candidate, indexKey);
  assert.deepEqual(header, {version: 1, interval: 12, contours: 2, atlas}, indexKey);
  const {scenes, objects} = tileIndex(tiles, resources);
  if (passages !== undefined) checkPassages(passages, scenes);
  const keys = [indexKey, ...objects.keys()];
  checkUniqueKeys(Object.keys(resources).filter(key => key.startsWith('terrain/')), keys, 'terrain');
  checkGraces(graces, scenes, await candidate.edition.registry('player-guide'));
  // Shared geometry is decoded once. Check every placement, including alternate fields.
  // 共用的地形文件只解压一次，每个场景及其变体都要复核坐标。
  for (const [name, placements] of objects) {
    const shape = await read(candidate, name);
    for (const tile of placements) checkContours(shape, tile, hasMixedRoutes(candidate.manifest.programVersion, 93));
  }
  return {keys, counts: {index: approved, tiles: scenes.size, objects: objects.size, graces: Object.keys(graces).length}};
}
