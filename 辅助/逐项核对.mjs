import assert from 'node:assert/strict';

// A full text diff of tens of thousands of entries can exhaust memory on a bad release.
// 数万条记录错配时，生成整份文本差异会耗尽内存。只报告首个不一致的编号。
export function checkUniqueKeys(actual, expected, label) {
  const remaining = new Set(expected);
  for (const key of actual) {
    assert(remaining.delete(key), label + ' unexpected or repeated: ' + key);
  }
  assert(!remaining.size, label + ' missing: ' + remaining.values().next().value);
}
