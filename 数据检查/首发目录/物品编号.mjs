import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';

// Keep the list private and pin its sorted keys independently of the available acquisition methods.
// 物品清单留在私有数据仓，独立核对排序后的编号，取法变化不得缩减首发范围。
const launchDigest = 'e90d0d96b45fad86fbd0248f9c144b40d7aea4636bbae2907ace3ef2469a15ad';

export async function checkItems(book, expected = launchDigest) {
  assert(book?.items && typeof book.items === 'object' && !Array.isArray(book.items), 'Missing player-sources.items');
  return checkKeys(Object.keys(book.items), expected);
}

export async function checkKeys(keys, expected = launchDigest) {
  keys = [...keys].sort();
  const bytes = new TextEncoder().encode(keys.join('\n') + '\n');
  assert.equal(await digest(bytes), expected, 'Launch item keys changed');
  return keys.length;
}
