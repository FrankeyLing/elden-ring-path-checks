import assert from 'node:assert/strict';

// Modify one response in a disposable browser context, never the installed program.
// 每次只在隔离浏览器中替换响应内容，不写入已安装的程序。
function replaceOnce(bytes, before, after) {
  const source = bytes.toString('utf8');
  assert.equal(source.split(before).length, 2, 'Fault site has moved: ' + before);
  return Buffer.from(source.replace(before, after));
}

export function assumeLanding(bytes, landing) {
  assert(/^grace_[a-z_]+$/.test(landing));
  return replaceOnce(bytes, 'lit: new Set(lit)', 'lit: new Set([...lit, "' + landing + '"])');
}

export function countOpenedKeys(bytes) {
  return replaceOnce(bytes, 's.gate?.key && !opened(s.gate)', 's.gate?.key');
}

export function dropCancellations(bytes) {
  const expression = 'Object.keys(progress.records).sort().map(key => progress.records[key])';
  // Lose a cancellation once it falls outside the last undo receipt.
  // 模拟撤销按钮转向下一次编辑后，保存程序误删此前的取消记录。
  return replaceOnce(bytes, expression, expression +
    '.filter(row => row.history.at(-1).value !== false || row.history.at(-1).op === progress.undo.edit?.operationId)');
}

export async function substitute(context, pattern, change) {
  await context.route(pattern, async route => {
    const response = await route.fetch();
    assert(response.ok(), route.request().url());
    await route.fulfill({response, body: change(await response.body())});
  });
}
