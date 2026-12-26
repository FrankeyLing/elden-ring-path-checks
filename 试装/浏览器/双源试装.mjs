import assert from 'node:assert/strict';
import {readFileSync, readdirSync, realpathSync, statSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {launch, listen, stop} from './本机服务.mjs';
import {installed, programVersion} from '../../辅助/程序包.mjs';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';

const [pack, manifestHash] = process.argv.slice(2);
assert(process.argv.length === 4 && pack && /^[a-f0-9]{64}$/.test(manifestHash), 'Expected PACK_ROOT MANIFEST_SHA256');
const {program, entry: release} = installed('release');
const catalogModule = installed('catalog').entry;
const data = realpathSync(pack);
assert.notEqual(program, data);
const {digest} = await import(pathToFileURL(release));
const bytes = readFileSync(join(data, 'manifest.json'));
assert.equal(await digest(bytes), manifestHash);
const {resources, statistics, audience, snapshotId} = JSON.parse(bytes);
assert.equal(audience, 'internal');
const expected = {programVersion, audience, manifest: {sha256: manifestHash, size: bytes.length}};
const objects = new Map(Object.entries(resources).map(([key, entry]) => [entry.sha256, key]));
const requests = [];
const files = {};
let corrupt = null;

function count(group, size) {
  const totals = files[group] ??= {files: 0, bytes: 0, largest: 0};
  totals.files++;
  totals.bytes += size;
  totals.largest = Math.max(totals.largest, size);
}

function measureFiles() {
  count('manifest', bytes.length);
  const pending = new Set(objects.keys());
  for (const file of readdirSync(join(data, 'objects'), {withFileTypes: true})) {
    assert(file.isFile() && /^[a-f0-9]{64}\.bin$/.test(file.name), 'Unexpected object');
    const size = statSync(join(file.parentPath, file.name)).size;
    const hash = file.name.slice(0, 64);
    const key = objects.get(hash);
    pending.delete(hash);
    if (!key) count('packs', size);
    else {
      assert.equal(resources[key].size, size, key);
      const category = key.startsWith('routes/') ? 'locations' : key.startsWith('maps/') ? 'maps' : 'registries';
      count(category, size);
    }
  }
  assert.equal(pending.size, 0);
  assert.equal(files.packs.files, statistics.packs);
  assert.equal(files.packs.bytes, statistics.compressedBytes);
  assert.equal(files.packs.largest, statistics.largestPack);
  for (const file of readdirSync(join(program, 'dist'), {recursive: true, withFileTypes: true})) {
    if (file.isFile() && file.name.endsWith('.js')) count('programModules', statSync(join(file.parentPath, file.name)).size);
  }
}

const pageBase = '/elden-ring-path/';
const dataBase = '/editions/' + manifestHash + '/';
const content = new Map([
  [pageBase, Buffer.from('<!doctype html><meta charset=utf-8><link rel=icon href="data:,"><title>Reader trial</title><img alt="map">')],
  ...readdirSync(dirname(catalogModule)).filter(name => name.endsWith('.js'))
    .map(name => [pageBase + 'catalog/' + name, readFileSync(join(dirname(catalogModule), name))]),
  ...['index.js', 'bytes.js'].map(name => [pageBase + 'release/' + name, readFileSync(join(dirname(release), name))]),
]);

// Faults affect a new response buffer only.
// 故障注入仅改动这次响应的内存副本。
function dataFile(req, res, origin) {
  if (req.headers.origin !== origin || req.headers.cookie || req.headers.referer || !req.url.startsWith(dataBase)) return;
  const path = req.url.slice(dataBase.length);
  const match = /^objects\/([a-f0-9]{64})\.bin$/.exec(path);
  if (!match && path !== 'manifest.json') return;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  const key = match ? objects.get(match[1]) ?? 'pack/' + match[1] : 'manifest';
  let body = readFileSync(join(data, path));
  if (corrupt && key.startsWith('pack/')) {
    if (corrupt === 'truncate') body = body.subarray(0, body.length - 1);
    else body[0] ^= 1;
    corrupt = null;
  }
  return {key, body, mime: match ? 'application/octet-stream' : 'application/json'};
}

async function trial(browser, app, root) {
  const context = await browser.newContext({viewport: {width: 390, height: 844}, serviceWorkers: 'block'});
  await context.addCookies([{name: 'trial', value: 'page-only', url: app}]);
  const page = await context.newPage();
  const steps = [];
  let heapPeak = 0, phasePeak = 0;
  const session = await context.newCDPSession(page);
  await session.send('Performance.enable');
  const sample = async () => {
    const {metrics} = await session.send('Performance.getMetrics');
    const used = metrics.find(m => m.name === 'JSHeapUsedSize').value;
    heapPeak = Math.max(heapPeak, used);
    phasePeak = Math.max(phasePeak, used);
  };
  const timer = setInterval(() => sample().catch(() => {}), 50);

  async function phase(name, operation) {
    const start = performance.now();
    const offset = requests.length;
    phasePeak = 0;
    const result = await operation();
    await sample();
    const files = requests.slice(offset);
    steps.push({name, ms: Math.round(performance.now() - start), heapPeak: phasePeak,
      bodyBytes: files.reduce((n, r) => n + r.bytes, 0), files});
    return result;
  }

  try {
    const opened = await phase('open', async () => {
      await page.goto(app + pageBase + '?item=weapon_twinblade');
      return page.evaluate(async ({root, expected}) => {
        const {openEdition, webSource} = await import('./release/index.js');
        globalThis.edition = await openEdition(webSource(new URL(root)), expected);
        return {snapshotId: edition.version.snapshotId, heapLimit: performance.memory.jsHeapSizeLimit};
      }, {root, expected});
    });
    assert.equal(opened.snapshotId, snapshotId);
    assert.deepEqual(steps[0].files.map(f => f.key), ['page', 'index.js', 'bytes.js', 'manifest']);

    const map = await phase('map-and-search', () => page.evaluate(async () => {
      globalThis.guide = await edition.registry('player-guide');
      const {openCatalog} = await import('./catalog/index.js');
      globalThis.directory = await openCatalog(edition);
      const [url, width, height] = guide.assets.M00;
      const data = await edition.resource(url.replace(/^\/assets\//, ''));
      const img = document.querySelector('img');
      img.src = URL.createObjectURL(new Blob([data], {type: 'image/webp'}));
      await img.decode();
      return {width, height, rendered: [img.naturalWidth, img.naturalHeight], sword: directory.search('托莉娜剑').rows[0].id,
        graces: Object.keys(guide.graces).length};
    }));
    // The runtime atlas is downsampled. Its coordinate grid keeps the full world extent.
    // 底图经过缩放，地图坐标仍按原图的完整范围计算。
    assert.deepEqual([map.width, map.height], [9728, 9216]);
    assert.deepEqual(map.rendered, [4096, 3880]);
    assert(Math.abs(map.rendered[0] * map.height / map.width - map.rendered[1]) < 1);
    assert.equal(map.graces, 610);
    assert.equal(map.sword, 'weapon_sword_of_st_trina');
    assert(!requests.some(r => /^(routes|pack)\//.test(r.key)));

    const first = await phase('first-equipment', () => page.evaluate(async () => {
      const {target, site} = directory.choices('weapon_twinblade')[0];
      const {routeId, origin} = site.access;
      const route = await edition.route(routeId, origin);
      return {item: target.itemId, origin, id: route.id, parts: route.parts.length};
    }));
    assert.deepEqual(first, {item: 'weapon_twinblade', origin: 'grace_limgrave_main_seaside_ruins',
      id: 'walk-a9ce944ed89db6', parts: 2});
    const firstBytes = steps.reduce((n, phase) => n + phase.bodyBytes, 0);
    assert.equal(steps[2].files.length, 2);
    assert.match(steps[2].files[0].key, /^routes\//);
    assert.match(steps[2].files[1].key, /^pack\//);
    const wrong = await phase('wrong-origin', () => page.evaluate(async id => {
      try { await edition.route(id, 'grace_caelem_ruins'); }
      catch (error) { return error.code; }
    }, first.id));
    assert.equal(wrong, 'damaged');
    assert.equal(steps.at(-1).files.length, 0);

    // The player reaches the fog seal through the catalog. Confirm the key prompt on the actual walk.
    // 玩家从目录前往白雾封印。钥匙提示必须出现在实际路线中。
    const seal = await phase('remaining-registries', () => page.evaluate(async () => {
      globalThis.graces = await edition.registry('grace-walks');
      const trails = await edition.registry('player-trails');
      const sources = await edition.registry('player-sources');
      const {target, site} = directory.choices('weapon_sword_of_st_trina')[0];
      const {routeId, origin} = site.access;
      return {site: target.siteId, id: routeId, origin, old: Object.keys(trails.items).length,
        present: sources.sources[target.sourceId].sites.includes(target.siteId)};
    }));
    assert.equal(seal.present, true);
    assert.equal(seal.old, 96);
    assert.equal(seal.site, 'site-24b1ad210cc0d6442499');
    assert.equal(seal.origin, 'grace_caelem_ruins');
    assert.equal(seal.id, 'walk-716a2cb91ce4d9');

    const read = () => page.evaluate(async ({id, origin}) => {
      try {
        const route = await edition.route(id, origin);
        const gate = route.receipt.gaps.find(gap => gap.mechanism?.kind === 'forsakenImp');
        return {id: route.id, steps: route.guide.steps.length, parts: route.parts.length,
          keys: gate.mechanism.stoneswordKeys, notice: gate.detail};
      } catch (error) {
        return {code: error.code, map: document.querySelector('img').naturalWidth,
          name: directory.named('weapon_sword_of_st_trina').name};
      }
    }, seal);
    for (const fault of ['truncate', 'corrupt']) {
      corrupt = fault;
      const failed = await phase(fault, read);
      assert.deepEqual(failed, {code: 'damaged', map: map.rendered[0], name: '托莉娜剑'});
      assert.equal(corrupt, null);
    }
    const fixed = await phase('retry', read);
    const {notice, ...shape} = fixed;
    assert.match(notice, /石剑钥匙/);
    assert.deepEqual(shape, {id: seal.id, steps: 15, parts: 4, keys: 1});
    const [truncated, damaged, retried] = steps.slice(-3).map(s => s.files);
    assert.equal(truncated.length, 2);
    assert.match(truncated[0].key, /^routes\//);
    assert.equal(retried.length, 1);
    assert.match(retried[0].key, /^pack\//);
    assert.deepEqual(damaged, retried);
    assert.equal(truncated[1].key, retried[0].key);
    assert.equal(truncated[1].bytes + 1, retried[0].bytes);
    await context.setOffline(true);
    assert.deepEqual(await phase('offline-repeat', read), fixed);
    assert.equal(steps.at(-1).files.length, 0);
    const missing = await phase('offline-miss', () => page.evaluate(async () => {
      const id = 'grace-000b3e134e685c';
      try { await edition.route(id, graces.routes[id][0]); }
      catch (error) { return error.name; }
    }));
    assert.equal(missing, 'TypeError');
    assert.equal(steps.at(-1).files.length, 0);
    await context.setOffline(false);
    const mismatch = await phase('version-mismatch', () => page.evaluate(async ({root, expected}) => {
      const {openEdition, webSource} = await import('./release/index.js');
      try { await openEdition(webSource(new URL(root)), {...expected, programVersion: 'other'}); }
      catch (error) { return error.code; }
    }, {root, expected}));
    assert.equal(mismatch, 'incompatible');
    assert.deepEqual(steps.at(-1).files.map(f => f.key), ['manifest']);
    return {first, firstBytes, map, partial: {...seal, ...fixed}, steps, heapLimit: opened.heapLimit, heapPeak};
  } finally {
    clearInterval(timer);
    await context.close();
  }
}

measureFiles();
const ui = await listen(req => {
  const body = content.get(req.url.split('?')[0]);
  if (body) return {key: req.url.endsWith('.js') ? req.url.split('/').at(-1) : 'page',
    body, mime: req.url.endsWith('.js') ? 'text/javascript' : 'text/html'};
}, requests);
let assets, browser;
try {
  const app = 'http://' + ui.host;
  assets = await listen((req, res) => dataFile(req, res, app), requests);
  const root = 'http://' + assets.host + dataBase;
  const refused = await fetch(root + 'manifest.json', {headers: {Origin: 'http://' + assets.host}});
  assert.equal(refused.status, 403);
  assert.equal(refused.headers.get('access-control-allow-origin'), null);
  browser = await launch(['--enable-precise-memory-info', '--js-flags=--max-old-space-size=256']);
  const result = await trial(browser, app, root);
  const totals = Object.entries(files).filter(([key]) => key !== 'programModules').map(([, row]) => row);
  const dataFiles = totals.reduce((n, row) => n + row.files, 0);
  const dataBytes = totals.reduce((n, row) => n + row.bytes, 0);
  console.log(JSON.stringify({browser: browser.version(), programVersion, manifestHash, statistics, files, dataFiles, dataBytes,
    excludedOriginStatus: refused.status, ...result}, null, 2));
} finally {
  stop(ui, assets);
  await browser?.close();
}
