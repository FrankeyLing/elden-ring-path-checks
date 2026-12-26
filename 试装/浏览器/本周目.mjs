import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {launch, listen, stop} from './本机服务.mjs';
import {dropCancellations, substitute} from './故障样例.mjs';
import {installed, programVersion} from '../../辅助/程序包.mjs';

const [adapter] = process.argv.slice(2);
assert(adapter && process.argv.length === 3, 'Expected the player progress adapter file');
const {entry} = installed('progress');
const files = new Map([
  ['/', Buffer.from('<!doctype html><meta charset=utf-8><link rel=icon href="data:,"><title>Progress</title>')],
  ['/platform.js', readFileSync(adapter)],
  ...['index.js', 'model.js', 'file.js', 'legacy.js'].map(name =>
    ['/progress/' + name, readFileSync(join(dirname(entry), name))]),
]);
const scope = {characterId: 'test-character', cycleId: 'cycle-one', dataVersion: 'edition-1'};
const seed = {kind: 'claim', id: 'golden-seed', value: true};
const gate = {kind: 'mechanism', id: 'shortcut', value: true};
const altar = value => ({kind: 'mausoleum', id: 'weeping', value});

async function open(page, profile = scope, disabled = false) {
  await page.goto('http://' + server.host + '/');
  await page.evaluate(async ({profile, disabled}) => {
    if (disabled) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
      globalThis.restoreStorage = () => Object.defineProperty(globalThis, 'indexedDB', descriptor);
      Object.defineProperty(globalThis, 'indexedDB', {
        configurable: true, get() { throw new DOMException('Disabled', 'SecurityError'); },
      });
    }
    const {openProgressStore} = await import('./platform.js');
    const program = await import('./progress/index.js');
    const accepts = ({kind}) => ['claim', 'mausoleum', 'mechanism'].includes(kind);
    const store = await openProgressStore({program, scope: profile, accepts});
    const stamp = snapshot => ({operationId: crypto.randomUUID(), expectedRevision: snapshot.revision});
    const merge = (text, base = store.state.view) => {
      const remote = program.decodeProgress(text, profile.dataVersion, accepts);
      return program.mergeProgress(base, remote, {...stamp(base), choice: 'incoming'});
    };
    const edit = async mark => {
      const base = store.state.view;
      return (await store.save(program.editProgress(base, {...stamp(base), changes: [mark]}, accepts))).status;
    };
    const read = ({kind, id}) => program.readProgress(store.state.view, kind, id);
    Object.assign(globalThis, {store, stamp, edit, merge, read, program});
  }, {profile, disabled});
}

async function failOnce(page, phase) {
  await page.evaluate(phase => {
    const method = phase === 'read' ? 'get' : 'put';
    const previous = IDBObjectStore.prototype[method];
    IDBObjectStore.prototype[method] = function (...args) {
      IDBObjectStore.prototype[method] = previous;
      if (phase === 'commit') {
        const request = previous.apply(this, args);
        request.onsuccess = () => this.transaction.abort();
        return request;
      }
      throw new DOMException(phase, phase === 'write' ? 'QuotaExceededError' : 'UnknownError');
    };
  }, phase);
}

async function failedSave(browser) {
  const device = await browser.newContext();
  const other = await browser.newContext();
  const page = await device.newPage();
  const reader = await device.newPage();
  const restored = await other.newPage();
  await open(page);
  await failOnce(page, 'write');
  assert.equal(await page.evaluate(mark => edit(mark), seed), 'unsaved');
  assert.deepEqual(await page.evaluate(() => [store.state.error.name, store.state.saved.revision]),
    ['QuotaExceededError', null]);
  await failOnce(page, 'read');
  assert.equal(await page.evaluate(mark => edit(mark), gate), 'unsaved');
  await open(reader);
  assert.equal(await reader.evaluate(mark => read(mark), seed), null);
  const download = page.waitForEvent('download');
  await page.evaluate(() => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([store.exportText()], {type: 'application/json'}));
    link.download = 'progress.json';
    link.click();
  });
  const backup = readFileSync(await (await download).path(), 'utf8');
  await open(restored);
  assert.equal(await restored.evaluate(async text => (await store.save(merge(text))).status, backup), 'saved');
  assert.deepEqual(await restored.evaluate(marks => marks.map(read), [seed, gate]), [true, true]);
  await failOnce(page, 'commit');
  assert.equal(await page.evaluate(async () => (await store.retry()).status), 'unsaved');
  await open(reader);
  assert.deepEqual(await reader.evaluate(marks => marks.map(read), [seed, gate]), [null, null]);
  assert.equal(await page.evaluate(async () => (await store.retry()).status), 'saved');
  await open(page);
  assert.equal(await page.evaluate(() => store.exportText()), backup);
  assert.equal(await page.evaluate(() => store.state.saved.records['claim:golden-seed'].history.length), 1);

  await failOnce(restored, 'commit');
  const undo = () => store.save(program.undoProgress(store.state.view, {...stamp(store.state.view), slot: 'import'}));
  assert.equal((await restored.evaluate(undo)).status, 'unsaved');
  const readback = await other.newPage();
  await open(readback);
  assert.deepEqual(await readback.evaluate(marks => marks.map(read), [seed, gate]), [true, true]);
  assert.equal(await restored.evaluate(async () => (await store.retry()).status), 'saved');
  await open(readback);
  assert.deepEqual(await readback.evaluate(marks => marks.map(read), [seed, gate]), [null, null]);
  await device.close();
  await other.close();
}

async function twoTabs(browser) {
  const context = await browser.newContext();
  const pages = await Promise.all([context.newPage(), context.newPage()]);
  await Promise.all(pages.map(p => open(p)));
  const claims = await Promise.all(pages.map(p => p.evaluate(mark => edit(mark), seed)));
  assert.deepEqual(claims.sort(), ['duplicate', 'saved']);
  const spent = await Promise.all(pages.map((p, i) => p.evaluate(mark => edit(mark), altar(['godrick', 'rennala'][i]))));
  assert.deepEqual([...spent].sort(), ['occupied', 'saved']);
  const winner = spent.indexOf('saved');
  const values = await Promise.all(pages.map(p => p.evaluate(mark => read(mark), altar(false))));
  assert.deepEqual(values, Array(2).fill(['godrick', 'rennala'][winner]));
  const [a, b] = pages;
  await b.evaluate(() => store.refresh());
  await failOnce(b, 'write');
  assert.equal(await b.evaluate(mark => edit(mark), gate), 'unsaved');
  assert.equal(await a.evaluate(mark => edit(mark), {...seed, value: false}), 'saved');
  await b.waitForFunction(() => store.state.invalidated, null, {timeout: 4000});
  assert.equal(await b.evaluate(async () => (await store.retry()).status), 'stale');
  assert.deepEqual(await b.evaluate(() => [store.state.saved.records['claim:golden-seed'].history.at(-1).value,
    Boolean(store.state.pending)]), [false, true]);
  assert.equal(await b.evaluate(async () => {
    const operation = merge(store.exportText(), store.state.saved);
    return (await store.save(operation, {resolvePending: true})).status;
  }), 'saved');
  await a.waitForFunction(() => store.state.invalidated, null, {timeout: 4000});
  await a.evaluate(() => store.refresh());
  assert.deepEqual(await a.evaluate(marks => marks.map(read), [seed, gate]), [false, true]);
  await context.close();
}

async function simultaneousEdits(browser) {
  const page = await browser.newPage();
  await open(page);
  const results = await page.evaluate(async ([a, b]) => {
    const refresh = store.refresh();
    const changes = Promise.all([edit(a), edit(b)]);
    await refresh;
    return {states: await changes, busy: store.state.busy};
  }, [seed, gate]);
  assert.deepEqual(results, {states: ['saved', 'stale'], busy: false});
  await open(page);
  assert.deepEqual(await page.evaluate(marks => marks.map(read), [seed, gate]), [true, null]);
  assert.equal(await page.evaluate(mark => edit(mark), gate), 'saved');
  await open(page);
  assert.deepEqual(await page.evaluate(marks => marks.map(read), [seed, gate]), [true, true]);
  await page.close();
}

async function cancellation(browser) {
  for (const broken of [false, true]) {
    const context = await browser.newContext();
    try {
      if (broken) await substitute(context, '**/progress/file.js', dropCancellations);
      const page = await context.newPage();
      await open(page);
      assert.equal(await page.evaluate(mark => edit(mark), seed), 'saved');
      const old = await page.evaluate(() => store.exportText());
      assert.equal(await page.evaluate(mark => edit(mark), {...seed, value: false}), 'saved');
      assert.equal(await page.evaluate(mark => edit(mark), gate), 'saved');
      await open(page);
      assert.equal(await page.evaluate(mark => read(mark), gate), true);
      const result = await page.evaluate(async ({old, seed}) => {
        const before = read(seed);
        const {status} = await store.save(merge(old));
        return {before, status, after: read(seed)};
      }, {old, seed});
      assert.deepEqual(result, broken ? {before: null, status: 'saved', after: true} :
        {before: false, status: 'unchanged', after: false});
      console.log(JSON.stringify({broken, ...result}));
    } finally {
      await context.close();
    }
  }
}

async function isolation(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await open(page, scope, true);
  assert.equal(await page.evaluate(() => store.state.status), 'unavailable');
  assert.equal(await page.evaluate(mark => edit(mark), seed), 'unsaved');
  const raw = await page.evaluate(() => store.exportText());
  assert.equal(JSON.parse(raw).records.length, 1);
  await page.evaluate(() => restoreStorage());
  assert.equal(await page.evaluate(async () => (await store.retry()).status), 'saved');
  for (const patch of [{cycleId: 'cycle-two'}, {characterId: 'another'}]) {
    await open(page, {...scope, ...patch});
    assert.equal(await page.evaluate(mark => read(mark), seed), null);
    assert.equal(await page.evaluate(mark => edit(mark), gate), 'saved');
    await open(page, {...scope, ...patch});
    assert.equal(await page.evaluate(mark => read(mark), gate), true);
  }
  await open(page, {...scope, dataVersion: 'edition-2'});
  assert.deepEqual(await page.evaluate(() => [store.state.status, store.state.error.code]),
    ['unavailable', 'incompatible']);
  assert.equal(await page.evaluate(mark => edit(mark), gate), 'unsaved');
  await open(page);
  assert.equal(await page.evaluate(() => store.exportText()), raw);
  await context.close();
}

const server = await listen(req => {
  const body = files.get(req.url);
  if (body) return {body, mime: req.url === '/' ? 'text/html' : 'text/javascript'};
});
let browser;
try {
  browser = await launch();
  for (const scenario of [failedSave, twoTabs, simultaneousEdits, isolation, cancellation]) {
    await scenario(browser);
    console.log(browser.version(), programVersion, scenario.name, 'passed');
  }
} finally {
  stop(server);
  await browser?.close();
}
