import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openCatalog} from '@elden-ring-path/program/catalog';
import {digest} from '@elden-ring-path/program/release';
import {openTrial} from '../../辅助/试装.mjs';

const [pack, manifest, casesFile, bookFile] = process.argv.slice(2);
assert.equal(process.argv.length, 6, 'Expected PACK MANIFEST_HASH PICKUP_CASES PLAYER_SOURCES');
const examples = await readFile(casesFile);
const register = await readFile(bookFile);
assert.equal(await digest(examples), '4694f31b54b7d347e135ce4fb5ef75277b8366c9583a9e8ad8685951a5aba8db');
assert.equal(await digest(register), 'eaf84d272171639b90aa7645dd36c0f1f8c3e7b10f8fba8d69825f4b0cd621d1');
const book = JSON.parse(register);
const cases = JSON.parse(examples);
const edition = await openTrial(pack, manifest);
const directory = await openCatalog(edition);
const verified = [];
for (const {entityId, search, maps, part, position} of cases) {
  assert.equal(directory.search(search).rows[0]?.id, entityId, search);
  const choices = directory.choices(entityId);
  for (const map of maps) {
    // Recover the original placement from the private register, independently of search order.
    // 按私有登记表还原旧版摆放点，检索顺序变化时也能发现错址。
    const matches = book.items[entityId].sources.flatMap(sourceId =>
      book.sources[sourceId].sites.filter(key => {
        const entry = book.sites[key];
        return entry.part === part && entry.map + '.msb.dcx' === map;
      }).map(siteId => ({siteId, sourceId})));
    assert.equal(matches.length, 1, search);
    const [{sourceId, siteId}] = matches;
    assert.deepEqual(book.sites[siteId].position, [position.x, position.y, position.z]);
    const found = choices.filter(c => c.target.sourceId === sourceId && c.target.siteId === siteId);
    assert.equal(found.length, 1, search);
    const saved = directory.bookmark([sourceId, siteId, entityId].join('~'));
    assert.equal(saved.state, 'resolved', search);
    assert.deepEqual(saved.value.target, found[0].target);
    assert.deepEqual(saved.value.site.position, found[0].site.position);
    const other = cases.find(row => !maps.some(name => row.maps.includes(name)));
    const swapped = directory.bookmark([sourceId, siteId, other.entityId].join('~'));
    assert.notEqual(swapped.state, 'resolved', 'A different item must not inherit the same pickup');
    verified.push({search, ...saved.value.target});
  }
}
assert.equal(verified.length, 18);
console.log(JSON.stringify({version: edition.version, verified}));
