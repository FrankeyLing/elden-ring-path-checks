import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {copyFile, readFile, writeFile, mkdir, realpath} from 'node:fs/promises';
import {request} from 'node:http';
import {join} from 'node:path';
import {launch} from './本机服务.mjs';
import {recordParity} from './同序.mjs';
import {webDigest} from './网页清单.mjs';

const args = process.argv.slice(2);
const historical = args.at(-1) === '--historical';
if (historical) args.pop();
assert([3, 5].includes(args.length), 'Expected PORTABLE_DIRECTORY NEW_OUTPUT FILE_LIST_SHA256 [ALTERNATE_DIRECTORY ALTERNATE_SHA256] [--historical]');
const [folder, destination, listDigest, alternate, alternateDigest] = args;
assert.equal(process.platform, 'win32');
const root = await realpath(folder);
const url = 'http://127.0.0.1:48620/atlas/';
const {origin, host} = new URL(url);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function inspect(directory, pin) {
  const checksums = await readFile(join(directory, 'files.txt'));
  assert.equal(digest(checksums), pin);
  const batch = await readFile(join(directory, '启动地图.bat'), 'utf8');
  assert(batch.includes('-ListDigest ' + pin));
  const allowed = new Map(checksums.toString().trim().split('\n').map(s => ['/' + s.slice(65), s.slice(0, 64)]));
  const web = await webDigest(join(directory, 'atlas'), allowed);
  const config = JSON.parse(await readFile(join(directory, 'atlas/launch.json')));
  return {directory, pin, allowed, web, config, batchDigest: digest(batch)};
}

const current = await inspect(root, listDigest);
const {allowed, config: {pin: selected, publicUrl}} = current;
const report = {url, listDigest, historical, cases: [], failures: [], starts: [], files: allowed.size,
  webDigest: current.web, batchDigest: current.batchDigest, scriptDigest: digest(await readFile(join(root, 'serve.ps1')))};
await mkdir(destination);
const system = join(process.env.SystemRoot, 'System32');
const shell = join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const options = {cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  env: {...process.env, PATH: system, PSModulePath: join(system, 'WindowsPowerShell/v1.0/Modules')}};

async function start({blocked = false, directory = root, pin = listDigest} = {}) {
  const t = performance.now();
  const child = blocked
    ? spawn(join(system, 'cmd.exe'), ['/d', '/c', '启动地图.bat', '--no-browser'], options)
    : spawn(shell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', join(directory, 'serve.ps1'),
        '-ListDigest', pin, '-NoBrowser'], {...options, cwd: directory});
  let text = '';
  child.stderr.on('data', chunk => {text += chunk;});
  let timer;
  const result = await new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('No startup response: ' + text)), 15000);
    child.once('error', reject);
    child.stdout.on('data', chunk => {
      text += chunk;
      if (text.includes('READY ' + url)) resolve('started');
    });
    child.once('close', code => resolve(code === 2 && text.includes('PORT_BUSY ' + host) ? 'busy' : 'failed'));
  }).finally(() => clearTimeout(timer)).catch(err => {child.kill(); throw err;});
  if (result !== (blocked ? 'busy' : 'started')) {
    child.kill();
    throw new Error('Unexpected startup state: ' + text);
  }
  report.starts.push({result, pin, ms: Math.round(performance.now() - t)});
  return child;
}

// Stop only the child this test created. A foreign listener is never probed or terminated.
// 只停止本次测试创建的子进程。端口被占用时不向原进程发送请求，也不关闭它。
async function stop(child) {
  if (child && child.exitCode === null && !child.signalCode) {
    const done = once(child, 'exit');
    child.kill();
    await done;
  }
}

function probe(path, status, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = request(origin, {path, headers, method, agent: false, timeout: 8000}, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        try {
          assert.equal(res.statusCode, status, path);
          const bytes = Buffer.concat(chunks);
          if (status !== 200 || method === 'HEAD') assert.equal(bytes.length, 0);
          else {
            const key = path === '/atlas/' ? path + 'index.html' : path.split('?')[0];
            assert.equal(digest(bytes), allowed.get(key), path);
            assert.equal(Number(res.headers['content-length']), bytes.length);
            assert.equal(res.headers['cross-origin-resource-policy'], 'same-origin');
            assert.equal(res.headers['access-control-allow-origin'], undefined);
          }
          resolve();
        } catch (err) { reject(err); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Timed out: ' + path)));
    req.end();
  });
}

async function boundaries() {
  await probe('/atlas/', 200);
  await probe('/atlas/launch.json', 200, {}, 'HEAD');
  for (const headers of [{Host: 'other.invalid'}, {Origin: 'http://other.invalid'},
    {Referer: origin + '.invalid/atlas/'}, {'Sec-Fetch-Site': 'cross-site'}])
    await probe('/atlas/', 403, headers);
  await probe('/atlas/', 405, {}, 'POST');
  for (const path of ['/', '/files.txt', '/serve.ps1', '/api/runtime/state', '/atlas/%2e%2e/serve.ps1',
    '/atlas/../serve.ps1', '/atlas/.git/config', '/data/objects/' + '0'.repeat(64) + '.bin'])
    await probe(path, 404);
  await Promise.all(Array.from({length: 10}, () => probe('/data/manifest.json', 200)));
  report.cases.push('local-only', 'read-only', 'file-list', 'parallel');
}

let server, browser;
try {
  server = await start();
  await start({blocked: true});
  report.cases.push('port-conflict');
  await boundaries();
  browser = await launch(['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']);
  report.browser = browser.version();
  const open = async viewport => {
    const page = await browser.newPage({viewport, serviceWorkers: 'block'});
    page.setDefaultTimeout(14000);
    page.on('pageerror', err => report.failures.push(err.message));
    await page.context().route('**/*', route => {
      const target = new URL(route.request().url());
      if (target.origin === origin) return route.continue();
      report.failures.push('External dependency ' + target.origin);
      return route.abort();
    });
    return page;
  };
  const transfers = [];
  const page = await open({width: 1000, height: 820});
  page.on('response', res => {
    if (res.status() !== 200) report.failures.push(res.status() + ' ' + res.url());
    transfers.push({path: new URL(res.url()).pathname, bytes: Number(res.headers()['content-length'])});
  });
  const launched = performance.now();
  await page.goto(url);
  await page.locator('.erm-map[data-plane="M00"]').waitFor();
  await page.locator('#search').fill('托莉娜剑');
  await page.locator('#search').press('Enter');
  await page.locator('[data-action="item"]').first().waitFor();
  report.firstQueryMs = Math.round(performance.now() - launched);
  report.searchFiles = transfers.slice();
  await page.locator('[data-action="item"]').first().click();
  await page.locator('[data-action="claim"]').first().waitFor();
  report.guideFiles = transfers.slice(report.searchFiles.length);
  await page.screenshot({path: join(destination, 'guide.png')});
  if (selected.audience === 'public') {
    // Generate the link without following it. All resources must still come from this installation.
    // 只在本机生成链接，不访问网站。网页用到的资源必须全部来自随包文件。
    const share = page.locator('#page .share');
    await share.locator('summary').click();
    const link = new URL(await share.getByLabel('原路线链接').inputValue());
    assert.equal(link.protocol, 'https:');
    assert.equal(link.origin + link.pathname, publicUrl);
    assert.deepEqual([...link.searchParams.keys()], ['share']);
    assert(link.searchParams.get('share') && !link.hash && !link.username && !link.password);
    assert((await share.getByLabel('文字走法').inputValue()).includes('托莉娜剑'));
    report.share = {website: publicUrl, digest: digest(link.href)};
    report.cases.push('offline-share');
    await share.locator('summary').click();
  }
  await page.locator('[data-action="claim"]').first().click();
  await page.getByRole('button', {name: '撤销领取'}).waitFor();
  await page.reload();
  await page.getByRole('button', {name: '撤销领取'}).waitFor();
  const saved = page.url();
  report.cases.push('offline-search', 'claim');
  await stop(server);
  server = await start();
  await page.goto(saved);
  await page.getByRole('button', {name: '撤销领取'}).waitFor();
  await page.locator('nav [data-action="cycle"]').click();
  await page.locator('#page').getByText('已领取 1 组奖励').waitFor();
  await page.screenshot({path: join(destination, 'restored.png')});
  assert.equal(new URL(page.url()).origin, origin);
  report.cases.push('restart-same-origin');
  if (!historical) {
    const {snapshotId} = JSON.parse(await readFile(join(root, 'data/manifest.json')));
    report.parity = await recordParity({open, url, pin: selected, snapshotId, webDigest: report.webDigest});
    const replay = await open({width: 1440, height: 960});
    await replay.emulateMedia({reducedMotion: 'reduce'});
    if (selected.audience === 'public') {
      await replay.goto(url);
      report.layers = {};
      for (const layer of ['M00', 'M01', 'M10']) {
        if (layer !== 'M00') await replay.locator('#layers [data-id="' + layer + '"]').click();
        const image = replay.locator('.erm-map[data-plane="' + layer + '"] > img');
        report.layers[layer] = await image.evaluate(async element => {
          await element.decode();
          return [element.naturalWidth, element.naturalHeight];
        });
        assert(report.layers[layer].every(size => size > 0));
      }
      report.cases.push('offline-layers');
    }
    await replay.goto(url + 'research.html?to=item_glass_shard&progress=private');
    const link = replay.getByRole('link', {name: '打开玩家地图'});
    await replay.waitForFunction(() => document.querySelector('a')?.search === '?to=item_glass_shard');
    await link.click();
    await replay.locator('[data-action="preview"]').first().waitFor();
    await replay.goto(url + '?review=exile');
    await replay.getByRole('button', {name: '继续', exact: true}).waitFor();
    await replay.getByRole('button', {name: '下一步', exact: true}).click();
    for (const title of ['电脑版演示', '手机版演示']) {
      await replay.frameLocator('iframe[title="' + title + '"]').getByText(/第 2 \/ 7 步/).first().waitFor();
    }
    await replay.screenshot({path: join(destination, 'paired.png')});
    await replay.close();
    report.cases.push('retired-link', 'paired-offline');
  }
  if (alternate) {
    // Reopen the same bookmark after each swap, using a new document and one browser profile.
    // 每次切换版本都在同一浏览器配置里重新打开书签，避免沿用上一版已经加载的页面。
    assert.notEqual(alternateDigest, listDigest);
    const other = await inspect(await realpath(alternate), alternateDigest);
    const nextPin = other.config.pin;
    const sameData = selected.manifest.sha256 === nextPin.manifest.sha256;
    // When data stays fixed, observe a changed file actually loaded by the browser in each direction.
    // 资料未变时，往返切换都须核对浏览器实际加载的变更文件。
    const changed = new Set();
    if (sameData) {
      assert.notEqual(current.web, other.web);
      for (const [path, hash] of allowed) {
        if (path.startsWith('/atlas/') && /\.(?:html|css|js)$/.test(path)
            && other.allowed.has(path) && other.allowed.get(path) !== hash) changed.add(path);
      }
      assert(changed.size, 'No distinct player files');
      report.changedResponses = [];
    }
    function key(response) {
      const location = new URL(response.url());
      return location.pathname === '/atlas/' ? '/atlas/index.html' : location.pathname;
    }
    async function reopen(target) {
      await page.goto('about:blank');
      await stop(server);
      server = await start(target);
      const [response] = await Promise.all([
        sameData && page.waitForResponse(row => changed.has(key(row))),
        page.goto(saved),
      ]);
      if (response) {
        assert.equal(response.status(), 200);
        const path = key(response);
        const sha256 = digest(await response.body());
        assert.equal(sha256, target.allowed.get(path), path);
        report.changedResponses.push({path, sha256});
      }
      const loaded = await page.evaluate(async () => {
        const response = await fetch('./launch.json');
        return (await response.json()).pin;
      });
      assert.deepEqual(loaded, target.config.pin);
    }
    await reopen(other);
    await page.getByRole('button', {name: '撤销领取'}).click();
    await page.getByRole('button', {name: '已拿到物品'}).waitFor();
    await reopen(current);
    await page.getByRole('button', {name: '已拿到物品'}).waitFor();
    await page.screenshot({path: join(destination, 'upgraded.png')});
    report.versions = [selected, nextPin, selected];
    report.webVersions = [current.web, other.web, current.web];
    report.cases.push('swap-read', 'return-after-undo');
  }
  await page.close();
  await stop(server);

  // Simulate a damaged extraction without touching the reviewed installation.
  // 在独立目录模拟解压损坏，保留已核对的试装目录。
  const directory = await realpath(destination);
  await mkdir(join(directory, 'atlas'));
  for (const file of ['serve.ps1', 'files.txt']) await copyFile(join(root, file), join(directory, file));
  await writeFile(join(directory, 'atlas', 'index.html'), '<p>truncated</p>');
  server = await start({directory});
  await probe('/atlas/', 503);
  await probe('/atlas/launch.json', 503);
  report.cases.push('damaged-and-missing');
  assert.deepEqual(report.failures, []);
} catch (error) {
  report.failures.push(error.message.slice(0, 600));
  throw error;
} finally {
  await stop(server);
  await browser?.close();
  const bytes = rows => rows?.reduce((n, row) => n + row.bytes, 0);
  report.searchBytes = bytes(report.searchFiles);
  report.guideBytes = bytes(report.guideFiles);
  await writeFile(join(destination, 'results.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({...report, searchFiles: undefined, guideFiles: undefined, parity: undefined}));
}
