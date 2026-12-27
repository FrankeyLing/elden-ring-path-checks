import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {digest, openEdition} from '@elden-ring-path/program/release';
import {programVersion} from './程序包.mjs';

export async function openTrial(root, sha256, {reference = false, previousPlayer = false, bytes, indexes, audience = 'internal'} = {}) {
  assert.match(sha256, /^[a-f0-9]{64}$/);
  const raw = bytes ?? await readFile(join(root, 'manifest.json'));
  assert.equal(await digest(raw), sha256, 'Untrusted manifest');
  const manifest = JSON.parse(raw);
  // The source edition can precede the installed release. Never relax the candidate version.
  // 允许对照包早于当前程序。待验收的版本必须与已安装的程序一致。
  assert(['internal', 'public'].includes(audience) && manifest.audience === audience, 'Wrong distribution scope');
  if (reference) {
    assert.equal(audience, 'internal', 'Private reference required');
    assert.equal(manifest.projection, undefined, 'Full reference required');
  }
  if (previousPlayer) {
    assert.equal(audience, 'public', 'Expected a published comparison pack');
    assert.equal(manifest.projection, 'player');
  }
  const version = reference || previousPlayer ? manifest.programVersion : programVersion;
  const read = async (key, size) => {
    const value = indexes?.get(key) ?? await readFile(join(root, key));
    assert.equal(value.length, size, key);
    return value;
  };
  return openEdition(read, {audience, programVersion: version, manifest: {sha256, size: raw.length}});
}
