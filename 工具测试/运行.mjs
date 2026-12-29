import {spawnSync} from 'node:child_process';
import {globSync, realpathSync, statSync} from 'node:fs';
import {join, resolve} from 'node:path';

const [checkout, mode, ...input] = process.argv.slice(2);
if (!checkout || (mode !== undefined && mode !== '--snapshot')) {
  throw new Error('Usage: node 工具测试/运行.mjs <tools> [--snapshot ...]');
}
const cwd = realpathSync(checkout);
for (const file of ['catalog/compile.mjs', 'scripts/build_route_packs.py', 'authoring/pyproject.toml']) {
  if (!statSync(join(cwd, file)).isFile()) throw new Error('Missing tool source: ' + file);
}
const env = {...process.env, ELDEN_SOURCE: cwd};
if (env.ELDEN_PROGRAM) env.ELDEN_PROGRAM = resolve(env.ELDEN_PROGRAM);

function run(command, args) {
  const result = spawnSync(command, args, {cwd, env, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const here = import.meta.dirname;
const python = env.PYTHON || 'python';
const flags = ['-I', '-B', '-X', 'utf8', join(here, '复验.py')];
if (mode === '--snapshot') {
  run(python, [...flags, mode, ...input]);
} else {
  // Pass each filename explicitly so the default suite stays independent.
  // 逐个传入用例文件，避免检查仓的默认测试误跑工具用例。
  const files = globSync('*/*.cases.mjs', {cwd: here}).sort().map(file => join(here, file));
  if (!files.length) throw new Error('Missing catalog cases');
  run(process.execPath, ['--test', ...files]);
  run(python, flags);
}
