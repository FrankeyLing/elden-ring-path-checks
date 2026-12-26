import assert from 'node:assert/strict';
import {readFileSync, realpathSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const checks = JSON.parse(readFileSync(join(root, 'package.json')));
const packageName = '@elden-ring-path/program';
const program = join(root, 'node_modules', packageName);
assert.equal(realpathSync(program), program, 'Install a local package without links');
const manifest = JSON.parse(readFileSync(join(program, 'package.json')));
assert.equal(manifest.name, packageName);
assert(checks.peerDependencies[packageName].split(' || ').includes(manifest.version), 'Wrong program version');
export const programVersion = manifest.version;

// Resolve the public export before serving its compiled files to a browser.
// 浏览器读取的编译结果必须来自本仓实际安装的公共入口。
export function installed(name) {
  const entry = realpathSync(fileURLToPath(import.meta.resolve(packageName + '/' + name)));
  assert.equal(entry, join(program, 'dist', name, 'index.js'));
  return {entry, program};
}
