import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// Resolve imports against the checkout explicitly selected for this run.
// 每次只从命令指定的源码目录读取模块。
export function source(relative) {
  if (!process.env.ELDEN_SOURCE) throw new Error('Pass a source checkout to the test runner');
  return pathToFileURL(resolve(process.env.ELDEN_SOURCE, relative));
}
