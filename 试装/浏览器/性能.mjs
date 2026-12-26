import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {appendFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync} from 'node:fs';
import {arch, cpus, platform, release, totalmem} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {setTimeout as delay} from 'node:timers/promises';
import {launch, stageSite, stop} from './本机服务.mjs';

const profiles = {desktop: [1440, 960], phone: [390, 844], tablet: [820, 1180]};
const [webRoot, packRoot, out, mode, count, profile] = process.argv.slice(2);
assert(out && ['local', 'dual'].includes(mode) && Object.hasOwn(profiles, profile) && /^([1-9]|[12]\d|30)$/.test(count),
  '性能.mjs <web> <pack> <new-report-directory> local|dual 1..30 desktop|phone|tablet');
const [width, height] = profiles[profile];
const web = realpathSync(webRoot), pack = realpathSync(packRoot);
const manifest = JSON.parse(readFileSync(join(pack, 'manifest.json')));
const names = new Map(Object.entries(manifest.resources).map(([id, obj]) => ['objects/' + obj.sha256 + '.bin', id]));
const network = mode === 'dual' ? {delayMs: 80, bytesPerMs: 2500} : null;
const limits = {first: network ? 6000 : 3000, chinese: 150, english: 150, grade: 150, homonym: 150,
  compare: 1500, cold: network ? 2000 : null, warm: network ? 2000 : null, total: null, merge: 1000};
const rounded = n => Math.round(n * 10) / 10;
const elapsed = start => rounded(performance.now() - start);
const bytes = rows => rows.reduce((sum, row) => sum + row.sent, 0);

async function until(deadline) {
  while (performance.now() < deadline) await delay(Math.max(1, Math.floor(deadline - performance.now())));
}

// One download queue covers both origins and all worker connections.
// 页面、后台线程和两个端口共用同一条下行队列。
function delivery() {
  let free = 0;
  return async (res, body, entry) => {
    const start = performance.now();
    entry.name = names.get(entry.key) ?? entry.key;
    entry.sent = 0;
    if (network) await until(start + network.delayMs);
    if (res.destroyed) return;
    entry.headersMs = elapsed(start);
    res.flushHeaders();
    if (!network) {
      res.end(body);
      entry.sent = body.length;
    } else {
      // Absolute deadlines keep timer drift from reducing the configured throughput.
      // 按绝对时间安排每块数据，避免计时器误差逐块累积。
      free = Math.max(free, start + network.delayMs);
      for (let offset = 0; offset < body.length; offset += 65536) {
        const chunk = body.subarray(offset, offset + 65536);
        free += chunk.length / network.bytesPerMs;
        await until(free);
        if (res.destroyed) return;
        res.write(chunk);
        entry.sent += chunk.length;
      }
      res.end();
    }
    entry.durationMs = elapsed(start);
  };
}

// Sample only the process list of the isolated browser started by this run.
// 仅读取本轮独立浏览器报告的进程，不枚举其他桌面应用。
async function monitor(browser) {
  const session = await browser.newBrowserCDPSession();
  let shell, lines;
  if (platform() === 'win32') {
    const poll = [
      'while (($line = [Console]::ReadLine()) -ne $null) {',
      '  $total = [long]0',
      '  foreach ($number in $line.Split(",")) {',
      '    try { $p = [Diagnostics.Process]::GetProcessById([int]$number)',
      '          $total += $p.WorkingSet64; $p.Dispose() } catch {}',
      '  }',
      '  [Console]::WriteLine($total)',
      '}',
    ];
    shell = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', poll.join('\n')], {windowsHide: true});
    lines = createInterface({input: shell.stdout});
  } else assert.equal(platform(), 'linux', 'Working set sampling requires Windows or Linux');
  async function read() {
    const {processInfo} = await session.send('SystemInfo.getProcessInfo');
    const ids = [...new Set(processInfo.map(p => p.id).filter(id => id > 0))];
    let sum = 0;
    if (shell) {
      const ready = once(lines, 'line', {signal: AbortSignal.timeout(5000)});
      shell.stdin.write(ids.join(',') + '\n');
      sum = Number((await ready)[0]);
    } else {
      for (const id of ids) {
        try {
          const status = readFileSync('/proc/' + id + '/status', 'utf8');
          sum += Number(status.match(/^VmRSS:\s+(\d+)/m)?.[1] ?? 0) * 1024;
        } catch (error) { if (error.code !== 'ENOENT') throw error; }
      }
    }
    assert(sum > 0, 'No browser memory readings');
    return sum;
  }
  return {read, close() { shell?.stdin.end(); lines?.close(); }};
}

function trackFrames() {
  let prior, running;
  const pauses = {};
  function tick(now) {
    if (running && prior) pauses[running] = Math.max(pauses[running], now - prior);
    prior = now;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.framesForTrial = name => {
    running = name;
    if (name) pauses[name] = 0;
    return pauses;
  };
}
const painted = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
const action = (page, type, id) => page.locator('#page [data-action="' + type + '"]' + (id ? '[data-id="' + id + '"]' : ''));
async function query(page, text) {
  await page.evaluate(term => {
    const field = document.querySelector('#search');
    field.value = term;
    field.form.requestSubmit();
  }, text);
  await page.waitForFunction(term => {
    const row = document.querySelector('#page [data-action="item"]:enabled');
    return document.querySelector('#page h1')?.textContent === term && row?.getClientRects().length;
  }, text);
  await painted(page);
}

async function importFile(page, record, graces) {
  await page.locator('nav [data-action="cycle"]').click();
  const [download] = await Promise.all([page.waitForEvent('download'), action(page, 'export').click()]);
  const raw = readFileSync(await download.path(), 'utf8');
  // Apply an offline edit using the program in this edition, then import through the normal file picker.
  // 用本版程序模拟另一设备新增赐福，再经正常文件入口导入。
  const changes = await page.evaluate(async ({text, graces}) => {
    const api = await import('./core/dist/progress/index.js');
    const accepts = mark => mark.kind === 'grace' && graces.includes(mark.id);
    const state = api.decodeProgress(text, JSON.parse(text).dataVersion, accepts);
    const edit = api.editProgress(state, {operationId: crypto.randomUUID(), expectedRevision: state.revision,
      changes: graces.map(id => ({kind: 'grace', id, value: true}))}, accepts);
    return api.encodeProgress(edit.after);
  }, {text: raw, graces});
  record.importedRecords = JSON.parse(changes).records.length;
  assert.equal(record.importedRecords, 150);
  return {name: '周目.json', mimeType: 'application/json', buffer: Buffer.from(changes)};
}

async function gestures(page, record) {
  async function drag(x, y, dx, dy) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, {steps: 20});
    await page.mouse.up();
  }
  await query(page, '细小兽骨');
  await action(page, 'item').first().click();
  const candidates = action(page, 'preview');
  await candidates.first().waitFor();
  await page.evaluate(() => framesForTrial('map'));
  const surface = await page.locator('#map').boundingBox();
  const x = surface.x + surface.width * 0.6, y = surface.y + surface.height * 0.2;
  assert(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#map'), [x, y]));
  const image = page.locator('#map img');
  const initial = await image.boundingBox();
  await drag(x, y, 60, 45);
  await painted(page);
  assert.notDeepEqual(await image.boundingBox(), initial, 'No map movement');
  await page.evaluate(() => framesForTrial('candidates'));
  for (let i = 0; i < 5; ++i) {
    const row = candidates.nth(i);
    const id = await row.getAttribute('data-id');
    await row.click();
    await action(page, 'choose', id).waitFor();
  }
  await painted(page);
  await page.evaluate(() => framesForTrial(null));
  if (width > height) await page.setViewportSize({width: 820, height: 1180});
  await painted(page);
  const handle = await page.locator('#caption').boundingBox();
  const panel = page.locator('#panel');
  const before = await panel.getAttribute('data-state');
  await page.evaluate(() => framesForTrial('panel'));
  const parentHeight = await panel.evaluate(element => element.parentNode.clientHeight);
  await drag(handle.x + handle.width / 2, handle.y + handle.height / 2, 0,
    (await panel.boundingBox()).height - parentHeight * (before === 'reading' ? 0.33 : 0.65));
  await painted(page);
  record.panelViewport = page.viewportSize();
  record.pausesMs = await page.evaluate(() => framesForTrial(null));
  assert.notEqual(await panel.getAttribute('data-state'), before);
  assert(Object.values(record.pausesMs).every(x => x > 0));
}

async function exercise(page, url, record) {
  const {requests, timings} = record;
  const button = (type, id) => action(page, type, id);
  async function measure(name, test) {
    const start = performance.now(), position = requests.length, previous = bytes(requests);
    const run = timings[name] = {ok: false, start: position};
    try {
      await test();
      run.ok = true;
    } catch (error) {
      run.error = error.message.slice(0, 400);
      throw error;
    } finally {
      run.ms = elapsed(start);
      run.end = requests.length;
      run.bytes = bytes(requests.slice(position));
      run.transferred = bytes(requests) - previous;
    }
  }
  await measure('first', async () => {
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#search:enabled') !== null);
    await query(page, '托莉娜剑');
  });
  for (const [name, text] of [['chinese', '黄金种子'], ['english', 'Golden Seed'], ['grade', '锻造石(4)'], ['homonym', '熏火教堂']]) {
    await measure(name, async () => {
      await query(page, text);
      if (name === 'homonym') assert.equal(await button('item').count(), 2);
    });
  }
  await page.locator('.brand').click();
  await button('graces').click();
  for (const id of ['grace_first_step', 'grace_caelem_ruins']) {
    const toggle = button('lit', id);
    await toggle.click();
    await toggle.and(page.locator('[aria-checked="true"]')).waitFor();
  }
  const graces = await button('lit').evaluateAll(rows => rows.toSorted((a, b) =>
    Number(b.ariaChecked === 'true') - Number(a.ariaChecked === 'true')).slice(0, 150).map(row => row.dataset.id));
  await button('origin', 'grace_first_step').click();
  await button('reset-origin').waitFor();
  await query(page, '托莉娜剑');
  const walk = button('mode', 'walk');
  const travel = button('mode', 'travel');
  async function firstStep() {
    await walk.click();
    await walk.and(page.locator('[aria-pressed="true"]')).waitFor();
    await button('step', '0').first().click();
    await page.locator('#page .step h2').waitFor();
    await page.locator('#page .step > p').first().waitFor();
    await page.locator('.erm-map[data-plane="M00"]').waitFor();
    await painted(page);
    const cue = await page.locator('#page .step').evaluate(element => {
      const risk = element.querySelector('.callout');
      const details = [element.querySelector('h2'), element.querySelector('p'), risk].filter(Boolean);
      const panel = element.closest('#page').getBoundingClientRect();
      return {text: details.map(node => node.textContent), visible: details.every(node => {
        const rect = node.getBoundingClientRect();
        return rect.top >= panel.top - 1 && rect.bottom <= panel.bottom + 1;
      })};
    });
    record.cue = cue;
    assert(cue.visible && cue.text.length === 3 && cue.text.every(Boolean), 'The instruction or its risk is clipped');
  }
  await measure('total', async () => {
    await button('item', 'weapon_sword_of_st_trina').click();
    await travel.filter({hasText: '游戏当前允许'}).waitFor();
    assert(requests.some(r => r.name === 'grace-walks'));
    await measure('compare', async () => {
      await button('availability').click();
      await travel.filter({hasText: '传送 1 次'}).waitFor();
      assert.match(await walk.innerText(), /3026 米/);
      assert.match(await travel.innerText(), /272 米/);
      await painted(page);
    });
    await measure('cold', firstStep);
  });
  await button('all').click();
  await button('mode', 'local').click();
  await page.getByText(/下方显示当地攻略/).waitFor();
  await measure('warm', firstStep);
  record.cacheHit = timings.warm.bytes === 0;
  const file = await importFile(page, record, graces);
  await measure('merge', async () => {
    await page.locator('#cycle-file').setInputFiles(file);
    await page.locator('.review h2').filter({hasText: '已合并到当前周目'}).waitFor();
    await painted(page);
  });
  await gestures(page, record);
}

async function run(browser, site, monitor, requests, number) {
  const context = await browser.newContext({viewport: {width, height}, serviceWorkers: 'block'});
  const page = await context.newPage();
  const record = {number, requests, timings: {}, errors: [], peakBytes: 0, readings: 0};
  page.on('pageerror', e => record.errors.push(e.message));
  context.on('request', request => {
    const u = new URL(request.url());
    if (!['data:', 'blob:', 'edge:', 'chrome:'].includes(u.protocol) && ![site.player.host, site.resources?.host].includes(u.host)) {
      record.errors.push('Unexpected external request ' + u.protocol + ' ' + u.hostname);
    }
  });
  page.setDefaultTimeout(15000);
  await page.addInitScript(trackFrames);
  let ended = false;
  const capture = (async () => {
    do {
      record.peakBytes = Math.max(await monitor.read(), record.peakBytes);
      record.readings++;
      await delay(150);
    } while (!ended);
  })().catch(e => record.errors.push(e.message));
  try {
    await exercise(page, site.url, record);
  } catch (error) {
    record.errors.push(error.stack.slice(0, 600));
    record.lastPanel = await page.locator('#page').innerText({timeout: 500}).then(text => text.slice(0, 350), () => '');
    await page.screenshot({path: join(out, 'failure-' + number + '.png'), timeout: 2000}).catch(() => {});
  } finally {
    ended = true;
    await capture;
    await context.close();
  }
  const catalog = requests.find(r => r.name === 'catalog');
  if (!catalog || catalog.sent !== manifest.resources.catalog.size) record.errors.push('Missing worker catalog transfer');
  if (network && requests.some(r => r.durationMs != null && (r.headersMs < network.delayMs ||
      r.durationMs + 0.1 < network.delayMs + r.sent / network.bytesPerMs))) record.errors.push('Transfer faster than configured');
  record.bytes = bytes(requests);
  record.worker = {received: catalog?.sent, headersMs: catalog?.headersMs, durationMs: catalog?.durationMs};
  if (record.cacheHit === false) {
    record.timings.warm.ok = false;
    record.errors.push('Warm request downloaded data');
  }
  return record;
}

function distribution(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = (sorted.length - 1) / 2;
  return {median: rounded((sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2),
    p95: sorted[Math.ceil(sorted.length * .95) - 1], max: sorted.at(-1)};
}

function summary(samples) {
  const rows = {};
  for (const [name, limitMs] of Object.entries(limits)) {
    const attempts = samples.map(s => s.timings[name]).filter(Boolean);
    rows[name] = {limitMs, missing: samples.length - attempts.length, failed: attempts.filter(r => !r.ok).length,
      above: attempts.filter(r => limitMs && r.ms > limitMs).length,
      ms: distribution(attempts.map(r => r.ms)), bytes: distribution(attempts.map(r => r.transferred))};
  }
  const pauses = Object.fromEntries(['map', 'candidates', 'panel'].map(key =>
    [key, distribution(samples.map(x => x.pausesMs?.[key]).filter(Number.isFinite))]));
  const failures = samples.filter(s => s.errors.length).length;
  const exceeded = Object.entries(rows).filter(([, r]) => r.limitMs && r.ms?.p95 > r.limitMs).map(([name]) => name);
  const worker = {catalogBytes: distribution(samples.map(s => s.worker.received).filter(Number.isFinite)),
    catalogMs: distribution(samples.map(s => s.worker.durationMs).filter(Number.isFinite))};
  const cacheHits = samples.filter(s => s.cacheHit).length;
  return {measured: samples.length, failures, exceeded, rows, pauses, cacheHits, worker,
    peakBytes: distribution(samples.map(s => s.peakBytes)),
    requests: distribution(samples.map(s => s.requests.length)), bytes: distribution(samples.map(s => s.bytes)),
    passed: samples.length === 30 && !failures && !exceeded.length};
}

mkdirSync(out);
const samples = [];
const calls = [];
let site, browser, sampler;
try {
  site = await stageSite(web, pack, mode, calls, delivery());
  browser = await launch(['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']);
  sampler = await monitor(browser);
  await sampler.read();
  const metadata = {mode, network, profile, viewport: {width, height}, calibration: Number(count) < 30, requested: Number(count),
    host: {os: platform(), release: release(), arch: arch(), processor: cpus()[0].model, memoryBytes: totalmem()},
    browser: browser.version(), edition: site.configuration.pin, snapshotId: manifest.snapshotId,
    started: new Date().toISOString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone};
  for (let i = 1; i <= Number(count); ++i) {
    const entry = await run(browser, site, sampler, calls, i);
    const record = {...entry, requests: calls.splice(0)};
    appendFileSync(join(out, 'samples.jsonl'), JSON.stringify(record) + '\n');
    samples.push(record);
    const result = {...metadata, ...summary(samples)};
    writeFileSync(join(out, 'results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify({number: i, ms: Object.fromEntries(Object.entries(record.timings).map(([k, v]) => [k, v.ms])),
      bytes: record.bytes, worker: record.worker, errors: record.errors}));
    if (result.failures || (!metadata.calibration && i === Number(count) && !result.passed)) process.exitCode = 1;
  }
} finally {
  sampler?.close();
  await browser?.close();
  stop(site?.player, site?.resources);
}
