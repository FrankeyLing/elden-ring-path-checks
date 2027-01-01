import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
const { digest, openEdition, webSource } = await import(program('core/dist/release/index.js'));

const json = value => new TextEncoder().encode(JSON.stringify(value));
const snapshotId = '8'.repeat(64);
const id = 'walk-fog';
const origin = 'grace-ruins';
const sample = { version: snapshotId, id, origin, parts: [{ gate: 'seal' }] };

async function fixture({ changeIndex, changeManifest, changePack, changeRoute, compressed, proofDigest } = {}) {
  const files = new Map();
  const calls = [];
  const make = async bytes => ({ size: bytes.length, sha256: await digest(bytes) });
  async function store(bytes) {
    const ref = await make(bytes);
    files.set('objects/' + ref.sha256 + '.bin', bytes);
    return ref;
  }
  const prefix = (await digest(new TextEncoder().encode(id))).slice(0, 2);
  const route = json({ ...sample, ...changeRoute });
  const packet = Buffer.concat([json({}), route]);
  const pack = await store(changePack ?? gzipSync(packet));
  const entry = { ...await make(route), origin, pack, offset: 2, unpacked: packet.length, ...changeIndex };
  const index = await store(json({ [id]: entry }));
  const flags = { snapshotId, rulesVersion: 'first', programVersion: '1.0', toolVersion: 'first' };
  const guide = compressed
    ? {...await store(gzipSync(json(flags))), codec: 'gzip', unpacked: json(flags).length, ...compressed}
    : await store(json(flags));
  const connections = await store(json({[id]: {routeId: id, digest: proofDigest ?? entry.sha256}}));
  const manifest = json({
    ...flags, formatVersion: 1, minReaderVersion: 1, audience: 'internal',
    resources: { ['routes/' + prefix]: index, ['connections/' + prefix]: connections, guide },
    ...changeManifest,
  });
  files.set('manifest.json', manifest);
  const reference = { manifest: await make(manifest), programVersion: flags.programVersion, audience: 'internal' };
  const source = async name => {
    calls.push(name);
    assert(files.has(name), name);
    return files.get(name);
  };
  return { source, files, calls, reference, store, packPath: 'objects/' + pack.sha256 + '.bin' };
}

test('registries share the bounded decompressor and reject ambiguous metadata', async () => {
  for (const compressed of [{}, {unpacked: 1}, {unpacked: 0}, {unpacked: 67_108_865}, {codec: 'raw'}]) {
    const {source, reference} = await fixture({compressed});
    const read = async () => (await openEdition(source, reference)).registry('guide');
    if (!Object.keys(compressed).length) assert.equal((await read()).snapshotId, snapshotId);
    else await assert.rejects(read, {code: 'damaged'});
  }
});

test('connection evidence must describe the requested original route', async () => {
  const f = await fixture();
  const edition = await openEdition(f.source, f.reference);
  const fetched = await edition.connection(id, origin);
  fetched.routeId = 'edited';
  assert.equal((await edition.connection(id, origin)).routeId, id);
  assert.equal(f.calls.length, 3);
  await assert.rejects(edition.connection(id, origin, AbortSignal.abort()), {name: 'AbortError'});
  await assert.rejects(edition.connection(id, 'other'), {code: 'damaged'});
  const mismatch = await fixture({proofDigest: '0'.repeat(64)});
  const stale = await openEdition(mismatch.source, mismatch.reference);
  await assert.rejects(stale.connection(id, origin), {code: 'damaged'});
});

test('a fresh query fetches the manifest, its index shard and one intact pack', async () => {
  const { source, reference, calls } = await fixture();
  const opened = await openEdition(source, reference);
  assert.deepEqual(calls, ['manifest.json']);
  const first = await opened.route(id, origin);
  assert.deepEqual(first, sample);
  first.parts.length = 0;
  assert.deepEqual(await opened.route(id, origin), sample);
  assert.equal(calls.length, 3);
  assert.equal((await opened.registry('guide')).snapshotId, snapshotId);
  await assert.rejects(opened.resource('not-listed'), { code: 'missing' });
});

test('switching between a connector and its last mile retains both verified packs', async () => {
  const {source, reference, files, calls, packPath} = await fixture();
  const manifest = JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
  const store = async bytes => {
    const sha256 = await digest(bytes);
    files.set('objects/' + sha256 + '.bin', bytes);
    return {size: bytes.length, sha256};
  };
  const next = {...sample, id: 'walk-door'};
  const route = json(next), pack = await store(gzipSync(route));
  const prefix = (await digest(new TextEncoder().encode(next.id))).slice(0, 2);
  manifest.resources['routes/' + prefix] = await store(json({
    [next.id]: {...await store(route), origin, pack, offset: 0, unpacked: route.length},
  }));
  const bytes = json(manifest);
  files.set('manifest.json', bytes);
  const edition = await openEdition(source, {...reference, manifest: {size: bytes.length, sha256: await digest(bytes)}});
  for (const expected of [sample, next, sample, next])
    assert.deepEqual(await edition.route(expected.id, origin), expected);
  for (const key of [packPath, 'objects/' + pack.sha256 + '.bin'])
    assert.equal(calls.filter(path => path === key).length, 1);
});

test('wrong departure and cancelled requests cannot issue a pack read', async () => {
  const { source, reference, calls } = await fixture();
  const opened = await openEdition(source, reference);
  await assert.rejects(opened.route(id, origin, AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(calls.length, 1);
  await assert.rejects(opened.route(id, 'another-grace'), { code: 'damaged' });
  assert.equal(calls.length, 2);
});

test('a truncated download is retried without fetching a second index', async () => {
  const { source, reference, files, calls, packPath } = await fixture();
  const opened = await openEdition(source, reference);
  const complete = files.get(packPath);
  files.set(packPath, complete.slice(0, -1));
  await assert.rejects(opened.route(id, origin), { code: 'damaged' });
  files.set(packPath, complete);
  assert.deepEqual(await opened.route(id, origin), sample);
  assert.deepEqual(calls.slice(2), [packPath, packPath]);
});

test('deployment scope, format and program versions are enforced before map access', async () => {
  const { source, reference } = await fixture();
  await assert.rejects(openEdition(source, { ...reference, audience: 'public' }), { code: 'restricted' });
  await assert.rejects(openEdition(source, { ...reference, programVersion: 'older' }), { code: 'incompatible' });
  for (const changeManifest of [{ minReaderVersion: 2 }, { formatVersion: 0 }]) {
    const f = await fixture({ changeManifest });
    await assert.rejects(openEdition(f.source, f.reference), { code: 'incompatible' });
  }
});

test('manifest and location corruption cannot reach a different resource', async () => {
  const { source, reference, files } = await fixture();
  files.get('manifest.json')[0] = 0;
  await assert.rejects(openEdition(source, reference), { code: 'damaged' });
  const bad = await fixture({ changeManifest: { resources: { '../data': reference.manifest } } });
  await assert.rejects(openEdition(bad.source, bad.reference), { code: 'damaged' });
  await assert.rejects(webSource(new URL('https://example.invalid/releases/a/'))('../b/map', 1), { code: 'damaged' });
});

test('validate unpacked size, slice, identity, version and origin even in correctly hashed packages', async () => {
  for (const changes of [
    { changePack: new Uint8Array([1, 2]) },
    ...[{ unpacked: 3 }, { unpacked: 10000 }, { offset: -1 }, { offset: 1 },
      { offset: 3 }, { sha256: '1'.repeat(64) }].map(changeIndex => ({ changeIndex })),
    ...[{ version: '2'.repeat(64) }, { id: 'other' }, { origin: 'other' },
      { origin: undefined }, { parts: [] }].map(changeRoute => ({ changeRoute })),
  ]) {
    const { source, reference } = await fixture(changes);
    const opened = await openEdition(source, reference);
    await assert.rejects(opened.route(id, origin), { code: 'damaged' });
  }
});

test('a bulk walk keeps matching packs together across index buckets and honours cancellation', async () => {
  const {source, reference, files, store} = await fixture();
  const manifest = JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
  // The first and third buckets share a pack. Read order must not split their traces.
  // 第一桶与第三桶共用一个分包，批量回读时两条轨迹应当相邻。
  const ids = ['walk-yard', 'walk-mill'];
  const values = ids.map(id => json({...sample, id}));
  const bytes = Buffer.concat(values);
  const pack = await store(gzipSync(bytes));
  for (const [i, key] of ids.entries()) {
    const prefix = (await digest(new TextEncoder().encode(key))).slice(0, 2);
    manifest.resources['routes/' + prefix] = await store(json({
      [key]: {...await store(values[i]), origin, pack, offset: i ? values[0].length : 0, unpacked: bytes.length},
    }));
  }
  const raw = json(manifest);
  files.set('manifest.json', raw);
  const edition = await openEdition(source, {...reference, manifest: {size: raw.length, sha256: await digest(raw)}});
  const input = [id, ...ids];
  const order = [];
  for await (const key of edition.routeOrder(input)) order.push((await edition.route(key, origin)).id);
  assert.deepEqual(order, [...ids, id]);
  const controller = new AbortController();
  const cursor = edition.routeOrder(input, controller.signal);
  assert.equal((await cursor.next()).value, ids[0]);
  controller.abort();
  await assert.rejects(cursor.next(), {name: 'AbortError'});
});

test('walk batches read six tables at most and reuse both proofs and indexes', async () => {
  const {source, files, reference, store} = await fixture();
  const manifest = JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
  const ids = new Map();
  for (let i = 0; ids.size < 8; i++) {
    const key = 'trail-' + i;
    const prefix = (await digest(new TextEncoder().encode(key))).slice(0, 2);
    if (ids.has(prefix)) continue;
    ids.set(prefix, key);
    const bytes = json({...sample, id: key});
    const pack = await store(gzipSync(bytes));
    const entry = {...await store(bytes), origin, pack, offset: 0, unpacked: bytes.length};
    manifest.resources['routes/' + prefix] = await store(json({[key]: entry}));
    manifest.resources['connections/' + prefix] = await store(json({[key]: {routeId: key, digest: entry.sha256}}));
  }
  const raw = json(manifest);
  files.set('manifest.json', raw);
  let pending = 0, peak = 0, reads = 0;
  const edition = await openEdition(async name => {
    if (name === 'manifest.json') return source(name);
    reads++;
    peak = Math.max(peak, ++pending);
    await new Promise(resolve => setImmediate(resolve));
    pending--;
    return source(name);
  }, {...reference, manifest: {size: raw.length, sha256: await digest(raw)}});
  const order = [];
  for await (const key of edition.routeOrder(ids.values(), undefined, 'tracks')) {
    order.push((await edition.connection(key, origin)).routeId);
  }
  assert.deepEqual(order, [...ids.keys()].sort().map(prefix => ids.get(prefix)));
  assert.equal(peak, 6);
  assert.equal(reads, 2 * ids.size);
});

test('an aborted batch does not publish unfinished reads and can be retried', async () => {
  const {source, reference} = await fixture();
  const control = new AbortController();
  let reads = 0;
  const edition = await openEdition(async name => {
    if (name !== 'manifest.json' && ++reads === 2) control.abort();
    return source(name);
  }, reference);
  await assert.rejects(edition.routeOrder([id], control.signal, 'tracks').next(), {name: 'AbortError'});
  assert.equal(reads, 2);
  assert.equal((await edition.routeOrder([id], undefined, 'tracks').next()).value, id);
  assert.equal((await edition.connection(id, origin)).routeId, id);
});

async function withAdjacent(mutate = () => {}) {
  const peer = {...sample, id: 'walk-peer'};
  const body = Buffer.concat([json({}), json(sample)]);
  const proof = {routeId: peer.id, digest: await digest(json(peer)), canDepart: false};
  const ref = [body.length, json(peer).length, proof];
  const data = {paths: {[id]: [peer.id]}, records: {[peer.id]: ref}};
  mutate(data, peer, ref);
  const extra = json(peer), index = json(data);
  const changeIndex = {adjacent: [extra.length + index.length, index.length]};
  const changePack = gzipSync(Buffer.concat([body, extra, index]));
  const f = await fixture({changeIndex, changePack});
  return {pack: await openEdition(f.source, f.reference), calls: f.calls};
}

test('a verified branch shares the original request and never changes the primary route', async () => {
  const {pack, calls} = await withAdjacent();
  const adjacent = [];
  assert.deepEqual(await pack.route(id, origin, undefined, adjacent), sample);
  assert.equal(calls.length, 3);
  assert.equal(adjacent.length, 1);
  assert.equal(adjacent[0].trace.id, 'walk-peer');
  assert.equal(adjacent[0].proof.canDepart, false);
  adjacent[0].proof.canDepart = true;
  assert.deepEqual(await pack.route(id, origin), sample);
  const again = [];
  await pack.route(id, origin, undefined, again);
  assert.equal(again[0].proof.canDepart, false);
  assert.equal(calls.length, 3);
});

test('corrupt sibling evidence cannot authorize a route or add an extra endpoint', async () => {
  for (const change of [
    data => data.paths[id].push('walk-peer'),
    data => data.paths[id].push(id),
    data => data.paths[id].push('walk-absent'),
    (_, peer) => { peer.origin = 'grace-wrong'; },
    (_, peer, row) => { row[0]--; },
    (_, peer, row) => { row[1]++; },
    (_, peer, row) => { row[2].routeId = 'walk-other'; },
    (_, peer, row) => { row[2].digest = '0'.repeat(64); },
  ]) {
    const {pack} = await withAdjacent(change);
    const nearby = [];
    await assert.rejects(pack.route(id, origin, undefined, nearby), {code: 'damaged'});
    assert.equal(nearby.length, 0);
  }
  for (const adjacent of [null, [], [0, 0], [1, 2], [5.5, 1], [2 ** 23, 1]]) {
    const f = await fixture({changeIndex: {adjacent}});
    const pack = await openEdition(f.source, f.reference);
    await assert.rejects(pack.route(id, origin), {code: 'damaged'});
  }
});
