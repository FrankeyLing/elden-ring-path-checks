import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {reliefCache} = await import(program('player/map/relief-cache.js'));

function controlledWorker(t, receive) {
  const original = globalThis.Worker;
  t.after(() => {
    if (original) globalThis.Worker = original;
    else delete globalThis.Worker;
  });
  globalThis.Worker = class {
    postMessage({key}) {
      if (key) receive(() => this.onmessage({data: {ready: key}}));
    }
    terminate() {}
  };
  const calls = [];
  const cache = reliefCache(async (action, key) => {
    assert.equal(action, 'terrain');
    calls.push(key);
    return new Uint8Array(1);
  }, () => {}, assert.fail, assert.fail);
  t.after(() => cache.destroy());
  return {cache, calls};
}

test('prefetch warms the center, then loads all visible sheets and reuses them after a zoom out', async t => {
  const tiles = Array.from({length: 90}, (_, i) => ({sha256: String(i), size: 1024}));
  const {cache, calls} = controlledWorker(t, notify => notify());

  async function fill(prefetch) {
    for (let i = 0; i <= tiles.length; i++) {
      const before = calls.length;
      const visible = cache.visible(tiles, prefetch);
      assert(calls.length - before <= 5);
      if (before === calls.length) return visible;
      await Promise.resolve();
    }
    assert.fail('The same view never finished loading');
  }
  assert.deepEqual(await fill(true), tiles.slice(0, 12));
  assert.equal(calls.length, 12);
  assert.deepEqual(await fill(false), tiles);
  await fill(true);
  assert.deepEqual(await fill(false), tiles);
  assert.deepEqual(calls, tiles.map(t => t.sha256));
});

test('a busy renderer does not hold network slots or accumulate an unbounded queue', async t => {
  const delivered = [], tiles = Array.from({length: 40}, (_, i) => ({sha256: String(i), size: 1000}));
  const {cache, calls} = controlledWorker(t, notify => delivered.push(notify));
  for (let n = 1; n <= 6; n++) {
    assert.equal(cache.visible(tiles).length, 0);
    assert.equal(calls.length, Math.min(n * 5, 25));
    await Promise.resolve();
  }
  for (const notify of delivered.splice(0, 3)) notify();
  assert.deepEqual(cache.visible(tiles), tiles.slice(0, 3));
  assert.equal(calls.length, 28);
  await Promise.resolve();
});
