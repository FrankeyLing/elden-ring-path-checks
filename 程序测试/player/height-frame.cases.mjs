import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
const {heightFrame} = await import(program('player/views/height-frame.js'));

function rise(first, before, last, after) {
  const a = heightFrame(first), b = heightFrame(last);
  if (a.group !== b.group) return;
  return Math.round((after + b.offset - before - a.offset) * 10000) / 10000;
}

test('the capital and the sewers share the well datum', () => {
  const city = 'm11_00_00_00', drain = 'm35_00_00_00';
  assert.deepEqual(heightFrame(city), {group: 'm60', offset: 1087.521});
  assert.deepEqual(heightFrame(drain), heightFrame(city));
  assert.deepEqual(heightFrame('m11_05_00_00'), heightFrame(drain));
  assert.equal(rise(city, -83.52251, drain, -83.52251), 0);
  assert.equal(rise(city, -49.9144, drain, -98.5206), -48.6062);
  assert.equal(rise(city, -57.5005, drain, -98.551), -41.0505);
  assert.equal(rise(city, -49.9144, drain, -279.2351), -229.3207);
  assert.equal(rise(drain, -279.2351, city, -49.9144), 229.3207);
  assert.equal(rise(city, -118.9, 'm60_45_52_00', 968.621), 0);
});

test('scenes compare only inside a consistent reference frame', () => {
  assert.equal(rise('m20_00_00_00', 212, 'm20_01_00_00', 0), 0);
  assert.equal(rise('m22_00_00_00', 435, 'm61', 0), 0);
  assert.equal(rise('m60_44_52_10', 12, 'm60', 7), -5);
  assert.equal(rise('m12_02_00_00', -617.3, 'm12_07_00_00', -617.3), 0);
  for (const [a, b] of [
    ['m60', 'm61'], ['m60', 'm12_02_00_00'], ['m12_02_00_00', 'm12_03_00_00'],
    ['m34_14_00_00', 'm11_00_00_00'], ['m25_00_00_00', 'm61'], ['m99_88_00_00', 'm60'],
  ]) assert.equal(rise(a, 0, b, 0), undefined);
  assert.deepEqual(heightFrame('m99_88_00_00'), {group: 'm99_88_00_00', offset: 0});
  for (const key of [null, undefined, '', 0]) assert.equal(heightFrame(key), undefined);
});

test('all calibrated scenes and local-only exceptions retain their checked millimetre offsets', () => {
  // Signed rows are sorted by scene. Their values come from the native conversion and measured crossings.
  // 按场景排序后核对带符号的偏移量，原值取自原生换算表和已验证的跨图通道。
  const scenes = ['m60', 'm61'];
  const blocks = {
    10:[0,1], 11:[0,5,10], 12:[1,2,3,4,5,7,8,9], 13:[0], 14:[0], 15:[0], 16:[0], 18:[0], 19:[0],
    20:[0,1], 21:[0,1,2], 22:[0], 25:[0], 28:[0], 30:Array.from({length:21}, (_, i) => i),
    31:[0,1,2,3,4,5,6,7,9,10,11,12,15,17,18,19,20,21,22], 32:[0,1,2,4,5,7,8,11],
    34:[10,11,12,13,14,15], 35:[0], 39:[20], 40:[0,1,2], 41:[0,1,2], 42:[0,2,3], 43:[0,1],
  };
  for (const [area, cells] of Object.entries(blocks))
    for (const i of cells) scenes.push('m' + area + '_' + String(i).padStart(2, '0') + '_00_00');
  const rows = scenes.sort().map(scene => {
    const {group, offset} = heightFrame(scene);
    return [scene, [group, Math.round(offset * 1000)]];
  });
  assert.equal(rows.length, 96);
  assert.equal(createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    'c54350061b674faa397759c3e1f06b50e6d033b01b65146291c4978951cf49ac');
});

test('the manor uses only the adjacent field tile for each calibrated exit', () => {
  const manor = 'm16_00_00_00';
  for (const gate of ['m60_36_53_00', 'm60_36_54_00']) {
    assert.deepEqual(heightFrame(manor, gate), {group: 'm60', offset: 978.952});
  }
  assert.deepEqual(heightFrame(manor, 'm60_37_52_00'), {group: 'm60', offset: 978.823});
  assert.deepEqual(heightFrame(manor, 'm60_37_53_00'), heightFrame(manor));
  assert.equal(heightFrame(manor).group, manor);
});
