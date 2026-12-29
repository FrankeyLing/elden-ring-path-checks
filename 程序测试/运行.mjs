import {execFileSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const [checkout, edition, ...extra] = process.argv.slice(2);
if (!checkout || extra.length) throw new Error('Usage: npm run test:program -- <program> [edition]');
const cwd = resolve(checkout);
const here = fileURLToPath(new URL('.', import.meta.url));
const env = {...process.env, ELDEN_SOURCE: cwd};
const run = (command, ...args) => execFileSync(command, args, {cwd, env, stdio: 'inherit'});
const node = (...args) => run(process.execPath, ...args);

// Compile with the selected checkout's pinned compiler before importing any modules.
// 在加载模块前，用指定程序仓锁定的编译器构建核心模块。
node('core/node_modules/typescript/bin/tsc', '-p', 'core/tsconfig.json');
const cases = ['core', 'player'].flatMap(group => {
  const folder = join(here, group);
  const files = readdirSync(folder).filter(name => name.endsWith('.cases.mjs'));
  if (!files.length) throw new Error('No test cases in ' + folder);
  return files.map(file => join(folder, file));
});
node('--test', ...cases);
run(env.PYTHON || 'python', '-E', '-s', '-B', '-X', 'utf8', '-m', 'unittest',
  'discover', '-s', join(here, 'runtime'), '-v');
node(join(here, 'session/browser.mjs'));
if (edition) node(join(here, 'player/connections.mjs'), resolve(edition));
