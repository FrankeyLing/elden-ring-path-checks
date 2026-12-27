import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {join, relative} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {digest, openEdition} from '@elden-ring-path/program/release';

const [site, pack] = process.argv.slice(2);
assert(site && pack, 'Expected staged site and verified player pack');
const launch = JSON.parse(await readFile(join(site, 'launch.json')));
const {publicUrl, root, pin} = launch;
assert.equal(pin.audience, 'public');
assert.equal(new URL(publicUrl).protocol, 'https:');
assert.equal(new URL(root).protocol, 'https:');
await openEdition(path => readFile(join(pack, path)), pin);

// Trust local release addresses only, even when the live launch file is stale.
// 即使线上启动文件已过期，也只会访问本地发行清单指定的站址。
async function read(url, crossOrigin, bytes) {
  // The largest basemap can outlast the request limit used for individual route files.
  // 整张底图的下载时间可能超过单个路线文件的时限。
  const timeout = bytes >= 1024 * 1024 ? 150000 : 30000;
  for (let attempt = 0; ; attempt++) {
    try {
      const headers = crossOrigin ? {Origin: new URL(publicUrl).origin} : {};
      const response = await fetch(url, {headers, redirect: 'error', signal: AbortSignal.timeout(timeout)});
      if (response.status >= 500) throw new Error(String(response.status));
      assert.equal(response.status, 200, url.href);
      if (crossOrigin) {
        const allow = response.headers.get('access-control-allow-origin');
        assert(allow === '*' || allow === headers.Origin, 'Origin rejected by ' + url.href);
      }
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt >= 2 || error instanceof assert.AssertionError) throw error;
      await delay(1000 * (attempt + 1));
    }
  }
}

async function compare(directory, base, crossOrigin) {
  const entries = await readdir(directory, {recursive: true, withFileTypes: true});
  const files = entries.filter(entry => entry.isFile() && entry.name !== '.nojekyll');
  let bytes = 0;
  let cursor = 0;
  async function worker() {
    while (cursor < files.length) {
      const entry = files[cursor++];
      const file = join(entry.parentPath, entry.name);
      const name = relative(directory, file).replaceAll('\\', '/');
      const url = new URL(name === 'index.html' ? '' : name, base);
      const expected = await readFile(file);
      const actual = await read(url, crossOrigin, expected.length);
      assert.equal(await digest(actual), await digest(expected), url.href);
      bytes += actual.length;
    }
  }
  await Promise.all(Array.from({length: 6}, worker));
  return {base, count: files.length, bytes};
}

const web = await compare(site, publicUrl, false);
console.log(JSON.stringify(web));
const assets = await compare(pack, root, true);
console.log(JSON.stringify({...assets, manifest: pin.manifest.sha256}));
