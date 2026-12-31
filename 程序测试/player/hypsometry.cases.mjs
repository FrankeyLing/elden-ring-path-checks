import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {localInk} = await import(program('player/map/hypsometry.js'));

const view = {width: 600, height: 400, left: 0, top: 0, scale: 10};
function plain(base, start = 0, width = 31) {
  const values = Uint8Array.from({length: width * 21}, (_, i) => 96 + (start + i % width));
  return {active: true, tile: {point: [0, 40]},
    grid: {x: start * 2, z: 0, width, height: 21, base: base - 24, values}};
}

test('a gentle slope within one band is readable at any world altitude', () => {
  for (const h of [-1488, 0, 840]) {
    const ink = localInk(view, [plain(h)]);
    const shades = [0, 2, 4, 6].map(n => ink(h + n));
    assert.equal(new Set(shades.map(c => c.line)).size, 4);
    for (let i = 1; i < shades.length; i++) {
      assert(shades[i].fill[0] > shades[i - 1].fill[0] + 6);
      assert(shades[i].fill[1] > shades[i - 1].fill[1]);
    }
    assert(shades[3].fill[0] - shades[0].fill[0] > 75);
  }
});

test('tiling, the rendering margin, hidden floors and distant peaks do not change the scale', () => {
  const whole = localInk(view, [plain(0)]);
  const split = localInk({...view, width: 4000, viewport: view}, [
    plain(-256), plain(0, 0, 16), plain(0, 15, 16), plain(252, 32), {...plain(432), active: false},
  ]);
  for (let i = 0; i <= 30; i++) assert.deepEqual(split(i / 4), whole(i / 4));
});

test('very small movements are stable and empty terrain has no false key', () => {
  const slope = plain(0);
  const a = localInk(view, [slope]), b = localInk({...view, left: .1}, [slope]);
  for (let h = 0; h < 8; h++) assert(a(h).fill.every((channel, i) => Math.abs(channel - b(h).fill[i]) <= 1));
  slope.grid.values.fill(0);
  assert.equal(localInk(view, [slope]), undefined);
  assert.equal(localInk(view, []), undefined);
});
