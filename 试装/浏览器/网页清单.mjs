import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {join, relative, sep} from 'node:path';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

// Match the atlas/ rows in files.txt before the two-origin server substitutes its port.
// 双源服务替换端口前，按 files.txt 中 atlas/ 各行的格式核对原始网页。
export async function webDigest(root, allowed) {
  const lines = [];
  let launch;
  for (const entry of await readdir(root, {recursive: true, withFileTypes: true})) {
    if (entry.isDirectory()) continue;
    assert(entry.isFile(), entry.name);
    const file = join(entry.parentPath, entry.name);
    const path = 'atlas/' + relative(root, file).split(sep).join('/');
    const bytes = await readFile(file);
    if (path === 'atlas/launch.json') launch = JSON.parse(bytes);
    const hash = sha256(bytes);
    if (allowed) assert.equal(hash, allowed.get('/' + path), path);
    lines.push(hash + ' ' + path + '\n');
  }
  assert.equal(launch?.root, '../data/', 'Unexpected resource root in atlas/launch.json');
  if (allowed) assert.equal(lines.length, [...allowed.keys()].filter(key => key.startsWith('/atlas/')).length);
  return sha256(lines.sort().join(''));
}
