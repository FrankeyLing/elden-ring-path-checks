import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {graceSchema, hasWaypoints} from '../版本.mjs';
import {verifyConnections} from './途经地点.mjs';
import {readFile, realpath} from 'node:fs/promises';

const [expected, offline, same, dual, audienceName = 'internal'] = process.argv.slice(2);
assert([6, 7].includes(process.argv.length) && ['public', 'internal'].includes(audienceName) && /^[a-f0-9]{64}$/.test(expected),
  'Expected MANIFEST_SHA256 WINDOWS_REPORT LOCAL_REPORT DUAL_REPORT [internal|public]');
const files = await Promise.all([offline, same, dual].map(path => realpath(path)));
assert.equal(new Set(files).size, files.length, 'Reports must be independent');
const hashes = [];
async function load(path, mode) {
  const raw = await readFile(path);
  hashes.push(createHash('sha256').update(raw).digest('hex'));
  const report = JSON.parse(raw);
  assert.deepEqual(report.failures, [], path);
  if (mode === 'windows') {
    assert.equal(report.url, 'http://127.0.0.1:48620/atlas/');
    for (const key of ['offline-search', 'claim', 'restart-same-origin', 'damaged-and-missing'])
      assert(report.cases.includes(key), key);
    for (const hash of [report.listDigest, report.scriptDigest, report.batchDigest])
      assert.match(hash, /^[a-f0-9]{64}$/);
  } else {
    assert.equal(report.mode, mode);
    for (const key of ['same-site', 'travel-conditions', 'todo-before-nearest', 'map-search-receipt'])
      assert(report.cases.includes(key), key);
  }
  assert.equal(report.parity.schema, 'player-parity@2');
  assert.equal(report.parity.pin.manifest.sha256, expected);
  return report;
}

const windows = await load(files[0], 'windows');
const local = await load(files[1], 'local');
const hosted = await load(files[2], 'dual');
const {parity, webDigest} = windows;
const {programVersion, audience, manifest} = parity.pin;
assert.match(programVersion, /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/);
assert.equal(audience, audienceName);
assert(Number.isSafeInteger(manifest.size) && manifest.size > 0);
const historical = /^1\.0\.0-alpha\.(?:[1-9]|1\d|20)$/.test(programVersion);
if (graceSchema(programVersion) === 'grace-notes@2') assert.match(parity.graceLabels, /^[a-f0-9]{64}$/);
if (hasWaypoints(programVersion)) verifyConnections(parity.connections, programVersion, webDigest);
if (!historical || [windows, local, hosted].some(report => Object.hasOwn(report, 'webDigest')))
  assert.match(webDigest, /^[a-f0-9]{64}$/);
assert.deepEqual(local.cases, hosted.cases);
for (const other of [local, hosted]) {
  assert.equal(other.webDigest, webDigest, 'Different web files in ' + other.mode);
  assert.deepEqual(other.parity, parity, 'Different player results in ' + other.mode);
}
assert.deepEqual(parity.searches.map(row => row.term), ['锻造石（４）', '熏火教堂', '黄金树立誓']);
assert(parity.searches.every(row => row.rows.length));
assert(parity.nearby.length >= 2);
const restricted = parity.restricted.find(row => row.id === 'travel');
assert(restricted.disabled && restricted.text.includes('请确认游戏当前允许传送'));
assert.equal(parity.options.find(row => row.id === 'travel').disabled, false);
const {progress} = parity;
assert.equal(progress.revision, 'grace:grace_caelem_ruins');
assert.equal(progress.undo.graces.operationId, progress.revision);
assert.equal(progress.undo.edit.operationId, 'claim:' + progress.records[0].id);
assert.deepEqual(progress.records.map(row => row.id), [
  'src-553e5afc428ae000f083:site-21193476b30879473988',
  'grace_caelem_ruins', 'grace_first_step', 'spell_the_flame_of_frenzy',
]);
assert.deepEqual(parity.routes.map(route => route.mode), ['walk', 'travel']);
const [walk, travel] = parity.routes;
for (const key of ['item', 'site', 'source', 'claim', 'from']) {
  assert(walk.target[key], key);
  assert.equal(walk.target[key], travel.target[key], key);
}
for (const route of parity.routes) assert.match(route.steps, /^[a-f0-9]{64}$/);
assert.notEqual(walk.steps, travel.steps);
console.log(JSON.stringify({schema: 'player-parity-verified@2', pin: parity.pin, webDigest, reports: hashes,
  graceLabels: parity.graceLabels,
  restriction: restricted.text, records: progress.records.length, dataVersion: progress.dataVersion,
  cases: local.cases.length, searches: parity.searches.length, nearby: parity.nearby.length,
  site: walk.target.site, steps: parity.routes.map(route => route.steps)}, null, 2));
