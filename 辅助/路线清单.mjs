import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {digest} from '@elden-ring-path/program/release';

// Use the same frozen route inventory for discovery and release verification.
// 路段排查与发行复验共用同一份封存路线清单。
export async function routeInventory(inventory, inventoryHash) {
  const rawInventory = await readFile(inventory);
  assert.equal(await digest(rawInventory), inventoryHash, 'Inventory differs from the frozen input');
  const originals = new Map();
  for (const line of rawInventory.toString('utf8').trimEnd().split(/\r?\n/)) {
    const row = JSON.parse(line);
    const key = /^data\/route-([^/]+)\.json$/.exec(row.path)?.[1];
    if (!key) continue;
    assert(!originals.has(key), key);
    originals.set(key, row);
  }
  assert(originals.size > 0, inventory);
  return originals;
}
