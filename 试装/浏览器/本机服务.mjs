import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {chromium} from 'playwright-core';

export function launch(args = []) {
  const executablePath = process.env.BROWSER_EXE || process.env.CHROMIUM_EXECUTABLE;
  return chromium.launch({executablePath, channel: executablePath ? undefined : process.env.BROWSER_CHANNEL || 'msedge',
    headless: true, args: ['--no-proxy-server', ...args]});
}

// Only the requested host and explicitly listed resources are served.
// 只响应分配给本次试装的主机名和明确列出的资源。
export async function listen(handler, requests) {
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET' || req.headers.host !== server.host) return res.writeHead(403).end();
    try {
      const result = handler(req, res);
      if (!result) return res.writeHead(403).end();
      const {key, body, mime} = result;
      requests?.push({key, bytes: body.length});
      res.writeHead(200, {'Content-Type': mime, 'Content-Length': body.length}).end(body);
    } catch {
      res.writeHead(500).end();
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
