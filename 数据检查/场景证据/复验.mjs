import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {digest, isDigest} from '@elden-ring-path/program/release';
import {openTrial} from '../../辅助/试装.mjs';
import {verifyScenes} from './核对.mjs';

const [pack, manifest, inventory, expected] = process.argv.slice(2);
assert(process.argv.length === 6 && isDigest(expected), 'Expected PACK MANIFEST_SHA256 INVENTORY INVENTORY_SHA256');
const raw = await readFile(inventory);
assert.equal(await digest(raw), expected, 'Review differs from the external inventory');
const result = await verifyScenes(await openTrial(pack, manifest), JSON.parse(raw));
console.log(JSON.stringify({schema: 'survey-report@1', manifest, inventory: expected, ...result}));
