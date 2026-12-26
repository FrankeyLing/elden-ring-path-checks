import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openEdition} from '@elden-ring-path/program/release';
import {programVersion} from './程序包.mjs';

export async function openTrial(root, sha256) {
  assert.match(sha256, /^[a-f0-9]{64}$/);
  const {length: size} = await readFile(join(root, 'manifest.json'));
  return openEdition(key => readFile(join(root, key)), {
    audience: 'internal', programVersion, manifest: {sha256, size},
  });
}
