import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {source} from '../../源码.mjs';

const {artwork, landmarks} = await import(source('player/map/gazetteer.js'));
const {findPlaces, placeLayout} = await import(source('player/map/places.js'));
const desktop = {width: 1920, height: 1080};

test('Each map record resolves to a region inside the lossless sheet', () => {
  const sheet = readFileSync(source('player/map/places.webp'));
  assert.equal(sheet.toString('ascii', 8, 16), 'WEBPVP8L');
  const dimensions = sheet.readUInt32LE(21);
  const width = 1 + (dimensions & 16383), height = 1 + ((dimensions >>> 14) & 16383);
  assert.equal(new Set(landmarks.map(site => site.row)).size, 282);
  assert.equal(new Set(landmarks.map(site => site.icon)).size, 83);
  for (const [x, y, w, h, dx, dy, scale] of Object.values(artwork)) {
    assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height);
    assert(Number.isFinite(dx) && Number.isFinite(dy) && scale > 0);
  }
  for (const [plane, count] of [['M00', 208], ['M01', 10], ['M10', 64]]) {
    const sites = landmarks.filter(site => site.layer === plane);
    assert.equal(sites.length, count);
    for (const site of sites) {
      assert(artwork[site.icon] && site.name && site.en);
      assert.equal(site.point.length, 2);
      assert(site.point.every(Number.isFinite));
    }
  }
});

test('The zoom pivot preserves the same landmark, including its own anchor offset', () => {
  const query = ['威达姆废墟', '威达姆地下墓地', '旧亚坦坑道', '贤者的洞窟',
    '火山官邸', '遁世者的破屋', '匠人的破屋', '莱多要塞', '黑夜神域', '雾谷要塞'];
  const icons = [5, 4, 14, 13, 58, 6, 6, 18, 46, 242];
  for (const {width, height} of [desktop, {width: 390, height: 844}]) {
    for (const [i, term] of query.entries()) {
      const [site] = findPlaces(term, {});
      assert.equal(site.icon, icons[i], term);
      const frames = [.2, .65, 1.4, 128].map(zoom => {
        const project = ([x, y]) => [width / 2 + (x - site.point[0]) * zoom, height / 2 + (y - site.point[1]) * zoom];
        const layout = placeLayout(site.layer, project, zoom, width, height, {});
        return {level: layout.level, box: layout.boxes.find(item => item.site.row === site.row)};
      });
      assert.deepEqual(frames.map(f => f.level), [1, 2, 3, 3]);
      assert(frames[0].box.w < frames[1].box.w);
      assert.deepEqual(frames[1].box, frames[2].box);
      assert.deepEqual(frames[2].box, frames[3].box);
    }
  }
});

test('Search respects the active world and retains distinct crossings with identical names', () => {
  assert.deepEqual(findPlaces('Wyndham Ruins', {})[0].point, [2634.701, 3184.51]);
  assert.equal(findPlaces('米凯拉的十字记号', {}).length, 13);
  assert.equal(findPlaces('星星坠落之地', {}).length, 0);
  assert.equal(findPlaces('星星坠落之地', {crater: true})[0].icon, 87);
  assert.equal(findPlaces('罗德尔', {ashen: true})[0].name, '灰城罗德尔');
  assert.equal(findPlaces('罗德尔', {})[0].name, '王城罗德尔');
  assert.deepEqual(findPlaces('  ', {}), []);
});
