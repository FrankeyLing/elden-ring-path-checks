import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {setImmediate as nextTurn} from 'node:timers/promises';
const {createRelief, terrainIndex} = await import(program('player/map/relief.js'));

// Deliver real cache requests by hand so a late draw never depends on timer precision.
// 手动交付缓存请求，让迟到的绘图结果不受计时精度影响。
async function scene(t, neighbor = false) {
  const jobs = [], shown = [], discarded = [];
  const tile = {id: 'field', kind: 'outside', variant: 'base', layer: 'M00',
    bounds: [0, 0, 256, 256], height: [0, 12], sha256: 'field', size: 1};
  const tiles = [tile];
  if (neighbor) tiles.push({...tile, id: 'neighbor', sha256: 'neighbor', bounds: [-4, 0, -2, 50]});
  const index = new TextEncoder().encode(JSON.stringify({version: 1, tiles}));
  const style = {setProperty() {}};
  const host = {dataset: {}, append() {}, querySelector: () => ({before() {}})};
  const surface = {style, setAttribute() {}, getContext: () => ({transferFromImageBitmap: b => shown.push(b.id)})};
  const label = {querySelector: () => ({previousElementSibling: {}})};
  const controls = () => ({style, children: [{replaceChildren() {}}, {}, label]});
  const globals = {
    document: {createElement: tag => tag === 'canvas' ? surface : controls()},
    OffscreenCanvas: class {}, Option: class {},
    Worker: class {
      postMessage(view) {
        if (view.key) this.onmessage({data: {ready: view.key}});
        else if (view.tiles) jobs.push({...view, finish: () => this.onmessage({data: {id: view.id,
          bitmap: {...view, close: () => discarded.push(view.id)}}})});
      }
      terminate() {}
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => original ? Object.defineProperty(globalThis, name, original) : delete globalThis[name]);
    globalThis[name] = value;
  }
  const relief = createRelief(host, async (_, key) => key === 'index' ? index : new Uint8Array(1), () => {});
  t.after(() => relief.destroy());
  function frame(left, moving = false, native = 3) {
    relief.update({id: 'M00', center: [left + 25, 50], x: -left * 2, y: -50,
      width: 100, height: 100, density: 1, scale: 2, native, moving});
  }
  // Flush each read before drawing the next frame, regardless of the number of promise callbacks.
  // 每次读取结束后再绘制下一帧，避免把回调次数当作读取完成的标志。
  frame(0);
  await nextTurn();
  frame(0);
  await nextTurn();
  frame(0);
  assert.equal(jobs.length, 1);
  jobs[0].finish();
  frame(0);
  return {jobs, shown, discarded, frame};
}

test('a malformed terrain index does not poison the next frame', async () => {
  let reads = 0;
  const data = {version: 1, tiles: [], graces: {start: ['m60_32_43_00', 56]}};
  const index = terrainIndex(async () => {
    reads++;
    if (reads === 1) return new TextEncoder().encode(JSON.stringify({...data, tiles: null}));
    return new TextEncoder().encode(JSON.stringify(data));
  });
  const failure = index();
  assert.equal(index(), failure);
  await assert.rejects(failure, /Unsupported terrain index/);
  const [map, chart] = await Promise.all([index(), index()]);
  assert.deepEqual(chart, data);
  assert.equal(map, chart);
  assert.equal(await index(), map);
  assert.equal(reads, 2);
});

test('panning back keeps the current terrain and releases the redundant bitmap', async t => {
  const {frame, jobs, shown, discarded} = await scene(t);
  frame(60, true);
  frame(0, true);
  jobs[1].finish();
  frame(0);
  assert.deepEqual(shown, [1]);
  assert.deepEqual(discarded, [2]);
  assert.equal(jobs.length, 2);
});

test('a busy renderer keeps the gesture mode until the final view is drawn', async t => {
  const {frame, jobs, shown} = await scene(t);
  frame(60, true);
  frame(120, true);
  assert.equal(jobs.length, 2);
  jobs[1].finish();
  frame(120);
  assert.equal(jobs[2].left, 115);
  assert.equal(jobs[2].localRaster, true);
  jobs[2].finish();
  frame(120);
  assert.equal(shown.at(-1), 3);
  assert.equal(jobs.length, 3);
  frame(0);
  assert.equal(jobs[3].localRaster, false);
});

test('leaving the preload margin during a pan does not redraw unchanged visible ground', async t => {
  const {frame, jobs} = await scene(t, true);
  assert.equal(jobs[0].tiles.length, 2);
  frame(4, true);
  assert.equal(jobs.length, 1);
  frame(4);
  assert.equal(jobs[1].tiles.length, 1);
  jobs[1].finish();
  frame(0, true);
  assert.equal(jobs[2].tiles.length, 2);
});

test('zooming out to the preload range retires a late bitmap without replacing the usable plate', async t => {
  const {frame, jobs, shown, discarded} = await scene(t);
  frame(60, true);
  frame(60, true, .8);
  jobs[1].finish();
  frame(0);
  assert.deepEqual(discarded, [2]);
  assert.deepEqual(shown, [1]);
  assert.equal(jobs.length, 2);
});
