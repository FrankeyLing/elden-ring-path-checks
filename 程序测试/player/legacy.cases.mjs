import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const progress = await import(program('core/dist/progress/index.js'));
const {readLegacy, prepareLegacy, legacyMap, legacyEntry, validSequence} = await import(program('player/platform/legacy.js'));
const {anchor, guidance, pendingAnchor, validAnchor} = await import(program('player/views/landmarks.js'));

const site = {siteId: 'site-1', claimId: 'group', position: {layer: 'M00'},
  access: {routeId: 'walk-1', origin: 'grace-1'}};
const source = {sourceId: 'src-1', items: ['hood', 'helm'], sites: [site], details: {
  mode: 'item', rewards: [{itemId: 'hood'}, {itemId: 'helm', sharedId: 'pickup:7:9'}],
}};
const key = 'journey-v1:src-1~site-1~hood';
const saved = {ver: 'snapshot:7:rules:site-1', owned: ['hood'], completed: false, step: 98,
  mark: JSON.stringify([[1, 5, 4], '登阶'])};
const file = records => JSON.stringify({format: 'player-recovery@1', version: 'snapshot', records});

function fixture() {
  const directory = {sites: {'site-1': {panel: 'M00'}}, sameAction: {hood: {alias: 'src-1'}},
    sources: {'src-1': {sites: ['site-1'], rewards: [{item: 'hood'}, {item: 'helm'}]}}};
  const route = {id: 'walk-1', parts: [{points: [[0, 0, 0], [1, 5, 4], [5, 8, 13]]}],
    guide: {steps: [[0, 0, 0, '出发'], [0, 1, 0, '登阶'], [0, 2, 0, '到达']]}};
  const guide = {guides: {}, graces: {'grace-1': ['地表', '', '', ['M00']]}};
  const book = {entries: {set: {siteId: 'site-1', itemId: 'hood', sourceId: 'src-1', members: source.items}}};
  const catalog = {
    bookmark: key => key === 'src-1~site-1~hood' ? {state: 'resolved',
      value: {target: {itemId: 'hood', siteId: 'site-1', sourceId: 'src-1'}}} : {state: 'missing'},
    sources: item => source.items.includes(item) ? [source] : [],
    grace: id => id === 'grace-1',
    getBySite: (item, id) => id === site.siteId && source.items.includes(item) ? {site, source} : undefined,
  };
  const edition = {
    version: {snapshotId: 'snapshot', rulesVersion: 'rules'},
    registry: async name => name === 'player-sources' ? directory :
      {items: {set: {origin: 'grace-1', entity: 'hood', endpoint: 'end'}}},
    route: async () => route,
  };
  return {directory, route, guide, book, catalog, edition};
}

async function migrate(records, context = fixture()) {
  const raw = file(records);
  const map = legacyMap(structuredClone(await prepareLegacy(raw, context)));
  const blank = progress.createProgress({characterId: 'role', cycleId: 'run', dataVersion: 'snapshot'});
  const result = progress.migrateLegacy(blank, raw, {operationId: 'before', expectedRevision: null}, map,
    row => row.kind !== 'journey' || validAnchor(row.value));
  const get = (kind, id) => progress.readProgress(result.transaction.after, kind, id);
  return {get, review: result.review};
}

test('activation sequence is positive, canonical and independent of later reactivation', () => {
  for (const value of ['7', '19']) assert(validSequence(value));
  for (const value of [null, 7, '0', '-1', '01', '7a', '1e4', '9007199254740992']) assert(!validSequence(value));
});

test('links and saved journeys resolve the same catalog key and reject substitutions', () => {
  const {book, catalog} = fixture();
  const entry = legacyEntry('src-1~site-1~hood', book, catalog);
  assert.equal(entry.relation, 'src-1');
  assert.equal(entry.endpoint, 'site-1');
  assert.equal(entry.entity, 'hood');
  assert.equal(legacyEntry('set', book, catalog), book.entries.set);
  for (const k of [null, '', '~site-1~hood', 'wrong~site-1~hood', 'src-1~site-2~hood', 'src-1~site-1~hood~x'])
    assert.equal(legacyEntry(k, book, catalog), undefined);
});

test('browser extraction leaves unrelated keys and other versions untouched', () => {
  const keys = new Map([['personal', 'private'], ['obtained:other:hood:src-1', 'true'],
    [key, JSON.stringify(saved)], ['grace:snapshot:grace-1', 'false']]);
  const storage = {length: keys.size, key: i => [...keys.keys()][i],
    getItem(name) {
      assert.ok(name === key || name === 'grace:snapshot:grace-1');
      return keys.get(name);
    }};
  assert.equal(readLegacy(storage, 'snapshot'), file([['grace:snapshot:grace-1', false], [key, saved]]));
  assert.equal(readLegacy({length: 0}, 'snapshot'), null);
});

test('aliases use the current record scope and explicit cancellation wins', async () => {
  const {get, review} = await migrate([['obtained:snapshot:hood:alias', true],
    ['obtained:snapshot:helm:src-1', true], ['obtained:snapshot:helm:pickup:7:9', false],
    ['grace:snapshot:grace-1', false], ['journey-v1:set', {...saved, ver: 'snapshot:7:rules:end', completed: true}]]);
  assert.deepEqual(review, []);
  assert.equal(get('claim', 'group/hood'), true);
  assert.equal(get('claim', 'pickup:7:9'), false);
  assert.equal(get('grace', 'grace-1'), false);
});

test('an open instruction survives inserted steps without moving to the next one', async () => {
  const {get} = await migrate([[key, saved]]);
  const landing = anchor('walk-1', 0, 1, [1, 5, 4]);
  const position = get('journey', 'site-1');
  assert.equal(position, pendingAnchor(landing));
  const steps = [{anchor: 'start'}, {anchor: landing}, {anchor: 'end'}];
  assert.equal(guidance(steps, position, 'each').next, 1);
  assert.equal(guidance(steps, landing, 'each').next, 2);
  const done = await migrate([[key, {...saved, completed: true, mark: JSON.stringify([[5, 8, 13], '到达'])}]]);
  assert.equal(done.get('journey', 'site-1'), anchor('walk-1', 0, 2, [5, 8, 13]));
});

test('a changed action, direction, contact, layer or ambiguous landing leaves a review copy', async () => {
  for (const patch of [{mark: 'unknown'}, {direction: 'reverse'}, {contact: 'stone'}, {via: 'detour'}]) {
    const record = {...saved, ...patch};
    const {get, review} = await migrate([[key, record]]);
    assert.equal(get('journey', 'site-1'), null);
    assert.equal(get('claim', 'group/hood'), true);
    assert.deepEqual(review[0].value, record);
  }
  const otherLayer = fixture(), repeated = fixture();
  otherLayer.directory.sites['site-1'].panel = 'M10';
  repeated.route.guide.steps.push([0, 1, 0, '登阶']);
  for (const context of [otherLayer, repeated]) {
    const {get, review} = await migrate([[key, saved]], context);
    assert.equal(get('journey', 'site-1'), null);
    assert.equal(review[0].key, key);
  }
});

test('withdrawal, unknown aliases, bad versions and duplicate keys never imply a claim', async () => {
  const context = fixture();
  context.directory.sources['src-1'].sites.push('retired');
  const {get, review} = await migrate([['obtained:snapshot:hood:src-1', true],
    ['obtained:snapshot:hood:missing', true], [key, {...saved, ver: 'snapshot:7:rules:another'}]], context);
  assert.equal(get('claim', 'group/hood'), null);
  assert.equal(review.length, 3);
  await assert.rejects(migrate([[key, saved], [key, saved]]), {code: 'invalid'});
  await assert.rejects(prepareLegacy(file([[key, saved]]).replace('snapshot', 'older'), context), {code: 'incompatible'});
});
