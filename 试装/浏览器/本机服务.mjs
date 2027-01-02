import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFileSync, realpathSync} from 'node:fs';
import {createServer} from 'node:http';
import {extname, join} from 'node:path';
import {chromium} from 'playwright-core';

export function launch(args = []) {
  const executablePath = process.env.BROWSER_EXE || process.env.CHROMIUM_EXECUTABLE;
  return chromium.launch({executablePath, channel: executablePath ? undefined : process.env.BROWSER_CHANNEL || 'msedge',
    headless: true, args: ['--no-proxy-server', ...args]});
}

export async function failNextProgressWrite(page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function() {
      IDBObjectStore.prototype.put = put;
      throw new DOMException('Test disk full', 'QuotaExceededError');
    };
  });
}

// Only the requested host and explicitly listed resources are served.
// 只响应分配给本次试装的主机名和明确列出的资源。
export async function listen(handler, requests, transport) {
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET' || req.headers.host !== server.host) return res.writeHead(403).end();
    try {
      const result = handler(req, res);
      if (!result) return res.writeHead(403).end();
      const {key, body, mime} = result;
      const entry = {key, bytes: body.length};
      requests?.push(entry);
      res.setHeader('Content-Type', mime);
      res.setHeader('Content-Length', body.length);
      if (transport) await transport(res, body, entry);
      else res.end(body);
    } catch {
      if (res.headersSent) res.destroy();
      else res.writeHead(500, {'Content-Length': 0}).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  server.host = '127.0.0.1:' + server.address().port;
  return server;
}

export function stop(...servers) {
  for (const server of servers) {
    server?.close();
    server?.closeAllConnections();
  }
}

const mime = {'.webp': 'image/webp', '.html': 'text/html', '.json': 'application/json', '.js': 'text/javascript', '.css': 'text/css'};
function serve(base, key) {
  const path = join(base, key);
  assert.equal(realpathSync(path), path);
  return {key, body: readFileSync(path), mime: mime[extname(key)] ?? 'application/octet-stream'};
}

export async function stageSite(web, pack, mode, calls, transport) {
  assert(mode === 'local' || mode === 'dual');
  let configuration, configFile;
  // The origin stays fixed so a rollback must recover the same browser records.
  // 保持访问来源不变，才能验证回退后浏览器能否读到原来的记录。
  function mount(pageRoot, dataRoot, configRoot = pageRoot) {
    const body = readFileSync(join(configRoot, 'launch.json'));
    const next = JSON.parse(body);
    configFile = body;
    web = pageRoot;
    pack = dataRoot;
    configuration = next;
  }
  mount(web, pack);
  const prefix = '/atlas/';
  let player, resources;
  function getAsset(req, res) {
    if (!/^\/data\/(?:manifest\.json|objects\/[a-f0-9]{64}\.bin)$/.test(req.url)) return;
    if (mode === 'dual') {
      const origin = 'http://' + player.host;
      if (req.headers.origin !== origin) return;
      res.setHeader('Access-Control-Allow-Origin', origin);
    }
    return serve(pack, req.url.slice(6));
  }

  function getPage(req, res) {
    const path = new URL(req.url, 'http://' + player.host).pathname;
    if (mode === 'local' && path.startsWith('/data/')) return getAsset(req, res);
    if (!path.startsWith(prefix)) return;
    const key = path.slice(prefix.length) || 'index.html';
    if (key === 'launch.json') {
      const body = mode === 'dual' ? Buffer.from(JSON.stringify({...configuration,
        root: 'http://' + resources.host + '/data/'})) : configFile;
      return {key, body, mime: mime['.json']};
    }
    if (!/^(?:(?:index|research|workbench)\.html|launch\.json|player\/map\/(?:places|detail\/m(?:00|01|10)-\d-\d)\.webp|(?:player|core\/dist)\/[\w./-]+\.(?:js|css))$/.test(key)) return;
    return serve(web, key);
  }
  try {
    player = await listen(getPage, calls, transport);
    if (mode === 'dual') resources = await listen(getAsset, calls, transport);
    return {player, resources, url: 'http://' + player.host + prefix, mount, get configuration() {return configuration;}};
  } catch (error) {
    stop(player, resources);
    throw error;
  }
}
