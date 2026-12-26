import assert from 'node:assert/strict';
import test from 'node:test';
import {checkUniqueKeys} from '../辅助/逐项核对.mjs';

test('大清单的错误只报告第一个编号', () => {
  const expected = Array.from({length: 73000}, (_, i) => 'claim-' + i);
  checkUniqueKeys(expected, expected, 'grant');
  assert.throws(() => checkUniqueKeys([], expected, 'grant'), /missing: claim-0$/);
  const actual = expected.slice();
  actual[1] = 'claim-0';
  assert.throws(() => checkUniqueKeys(actual, expected, 'grant'), /repeated: claim-0$/);
});
