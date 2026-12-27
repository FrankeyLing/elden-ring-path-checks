import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {recordParity} from './同序.mjs';
import {webDigest} from './网页清单.mjs';

const [folder, offline] = process.argv.slice(2);
assert(folder && offline, 'Expected unpacked player and offline browser report');
const report = JSON.parse(await readFile(offline));
const atlas = join(folder, 'atlas');
const {publicUrl, pin} = JSON.parse(await readFile(join(atlas, 'launch.json')));
const {snapshotId} = JSON.parse(await readFile(join(folder, 'data/manifest.json')));
assert.equal(pin.audience, 'public');
assert.equal(new URL(publicUrl).protocol, 'https:');
assert.equal(report.webDigest, await webDigest(atlas));
assert.deepEqual(report.failures, []);
assert.deepEqual(report.parity.pin, pin);

// Exercise both deliveries with the exact same player actions in separate browser profiles.
// 两端用独立的浏览器配置，按同一顺序执行全部玩家操作。
const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'msedge'});
try {
  const open = async viewport => {
    const page = await browser.newPage({viewport});
    page.setDefaultTimeout(45000);
    return page;
  };
  const online = await recordParity({open, url: publicUrl, pin, snapshotId, webDigest: report.webDigest});
  assert.deepEqual(online, report.parity);
  console.log(JSON.stringify({url: publicUrl, browser: browser.version(), online}, null, 2));
} finally {
  await browser.close();
}
