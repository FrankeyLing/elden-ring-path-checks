import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {checkItems} from './物品编号.mjs';

const expected = createHash('sha256').update('seed\nsword\n').digest('hex');
const empty = {sources: []};

test('首发物品即使暂时没有取法也保留编号', async () => {
  assert.equal(await checkItems({items: {sword: empty, seed: empty}}, expected), 2);
});

test('首发范围拒绝缺项和数量相同的错项', async () => {
  for (const items of [{seed: empty}, {seed: empty, key: empty}]) {
    await assert.rejects(checkItems({items}, expected), /keys changed/);
  }
});
