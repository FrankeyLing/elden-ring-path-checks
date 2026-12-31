import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const digest = data => createHash('sha256').update(data).digest('hex');

// Check every copied proof against the independently verified register, even if
// none of the selected player examples happens to traverse its branch.
// 逐条对照独立验收的接续凭据，玩家抽样没有经过的支路也要检查。
export async function adjacentReview({entries, manifest, edition}, book) {
  const expected = new Map();
  const transit = new Set(manifest.transit ?? []);
  assert.equal(transit.size, manifest.transit?.length ?? 0);
  for (const key of transit) assert(key.startsWith('grace-') && entries.get(key)?.adjacent, key);
  if ([...entries.values()].some(entry => entry.adjacent !== undefined)) {
    assert(book && manifest.projection === 'player');
    for (const name of Object.keys(manifest.resources)) {
      if (!name.startsWith('connections/')) continue;
      for (const [key, proof] of Object.entries(JSON.parse(Buffer.from(await edition.resource(name))))) {
        assert(!expected.has(key), key);
        expected.set(key, digest(JSON.stringify(proof)));
      }
    }
  }
  if (transit.size) await verifyTransit(edition, book, transit);
  return (rows, compressed) => {
    const {origin, unpacked, adjacent} = rows[0];
    for (const row of rows) assert.deepEqual(row.adjacent, adjacent, row.id);
    if (adjacent === undefined) return;
    assert(Array.isArray(adjacent) && adjacent.length === 2);
    const [extra, index] = adjacent;
    assert(Number.isSafeInteger(extra) && extra > 0 && unpacked + extra <= 8 * 1024 * 1024);
    assert(Number.isSafeInteger(index) && index > 0 && index <= extra);
    const bytes = gunzipSync(compressed, {maxOutputLength: unpacked + extra});
    assert.equal(bytes.length, unpacked + extra);
    const end = bytes.length - index;
    const raw = bytes.subarray(end);
    const directory = JSON.parse(raw);
    assert.equal(JSON.stringify(directory), raw.toString());
    assert.deepEqual(Object.keys(directory).sort(), ['paths', 'records']);
    const {paths, records} = directory;
    const own = new Map(rows.map(row => [row.id, row])), used = new Set();
    for (const key of own.keys()) if (transit.has(key)) assert(paths[key]?.includes(key), key);
    for (const [id, keys] of Object.entries(paths)) {
      assert((id.startsWith('walk-') || transit.has(id)) && own.has(id), id);
      assert(Array.isArray(keys) && keys.length && new Set(keys).size === keys.length, id);
      for (const key of keys) {
        assert((key !== id || transit.has(key)) && /^(walk|grace)-/.test(key), key);
        if (key.startsWith('grace-')) {
          assert.equal(book.routes[key]?.[0], origin, key);
          assert([id, ...keys].some(k => book.restrictions.returnVia[k]?.includes(key)), key);
        }
        used.add(key);
      }
    }
    assert(used.size);
    assert.deepEqual(new Set(Object.keys(records)), used);
    let position = unpacked;
    for (const key of Object.keys(records)) {
      const row = entries.get(key), ref = records[key];
      assert.equal(row?.origin, origin, key);
      assert(Array.isArray(ref) && ref.length === 3, key);
      const [offset, size, proof] = ref;
      assert.equal(offset, own.has(key) ? row.offset : position, key);
      assert.equal(size, row.size, key);
      assert.equal(digest(bytes.subarray(offset, offset + size)), row.sha256, key);
      assert.equal(proof.digest, row.sha256, key);
      assert.equal(digest(JSON.stringify(proof)), expected.get(key), key);
      if (!own.has(key)) position += size;
    }
    assert.equal(position, end, origin);
  };
}

// A surveyed crossing must retain every original gate, including when its
// first metres use a pickup track instead of the ordinary grace approach.
// 实测近路即使先沿取物支路前进，也必须保留原通道上的全部门槛。
async function verifyTransit(edition, book, transit) {
  const {graceNetwork, shorterCrossing, readLeg} = await import('@elden-ring-path/program/journey');
  const {graces} = await edition.registry('catalog');
  const {travelPolicy} = await edition.registry('player-guide');
  const graph = graceNetwork(book, edition.version, graces.map(g => g.id), travelPolicy);
  for (const id of transit) {
    const edge = graph.byId(id);
    assert(edge && !edge.reverseOf, id);
    const scope = {graces, layer: graces.find(g => g.id === edge.from).position.layer};
    const flags = new Set(edge.conditions);
    for (const missing of flags) {
      const closed = new Set(flags);
      closed.delete(missing);
      assert.equal(await shorterCrossing(edition, graph, edge, scope, closed), undefined, id);
      const stripped = {...edge, conditions: []};
      assert.equal(await shorterCrossing(edition, graph, stripped, scope, closed), undefined, id);
    }
    const original = await readLeg(edition, id, edge.from, edge.to, false);
    const path = await shorterCrossing(edition, graph, edge, scope, flags);
    assert(path?.state === 'available' && path.meters < edge.cost, id);
    assert.equal(path.roads[0].from, edge.from);
    assert.equal(path.roads.at(-1).to, edge.to);
    assert.deepEqual(new Set(path.roads.flatMap(r => r.conditions ?? [])), flags, id);
    let point = original.parts[0].points[0];
    for (const {segment} of path.roads) {
      const track = path.tracks.get(segment.routeId);
      assert.deepEqual(point, track.stops[segment.first].position, segment.routeId);
      point = track.stops[segment.last].position;
    }
    assert.deepEqual(point, original.parts.at(-1).points.at(-1), id);
  }
}
