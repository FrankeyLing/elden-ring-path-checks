import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {source} from '../../源码.mjs';

test('Native tiles cover the three master maps, including partial edges and overlap', () => {
  for (const [id, width, height] of [['m00',9728,9216], ['m01',6400,6912], ['m10',5120,6144]]) {
    for (let y = 0; y < height; y += 1024) {
      for (let x = 0; x < width; x += 1024) {
        const name = [id, x / 1024, y / 1024].join('-');
        const file = readFileSync(source('player/map/detail/' + name + '.webp'));
        assert.equal(file.toString('ascii', 8, 16), 'WEBPVP8 ');
        const extent = (start, end) => Math.min(start + 1028, end) - Math.max(0, start - 4);
        assert.equal(file.readUInt16LE(26) & 16383, extent(x, width), name);
        assert.equal(file.readUInt16LE(28) & 16383, extent(y, height), name);
      }
    }
  }
});
