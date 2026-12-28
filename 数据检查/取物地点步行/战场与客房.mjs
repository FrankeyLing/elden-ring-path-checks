import assert from 'node:assert/strict';
import {openFootpaths} from '@elden-ring-path/program/journey';
import {digest} from '@elden-ring-path/program/release';
import {compareDoor} from './检查站铁门.mjs';
import {reviewExits} from './战场出口.mjs';

const bridge = 'grace_beside_great_bridge', church = 'grace_farum_dragon_temple_transept';
const blade = 'grace_maliketh_black_blade', manor = 'grace_volcano_manor_entrance';
const maliketh = 'flag:13000800', godskin = 'flag:13000850';
const key = 'manor:drawing-room-access', opened = 'flag:16008552';
const arenas = new Map([
  ['walk-0341ca1bae9775', [bridge, maliketh, 30, 29]],
  ['walk-e4a83365735979', [church, godskin, 11, 10]],
  ['walk-7779e1435c4728', [blade, maliketh, 8, 9]],
  ['walk-ca9608fb3e8111', [blade, maliketh, 9, 10]],
]);

// A field review identifies the far side of each door. Preserve both directions on either side.
// 按实测过门记录区分两侧。留在门同一侧的两点应始终能够往返。
export function checkSides(groups, graph, fulfilled, original) {
  const expected = new Map(), reached = new Map();
  const counts = {};
  for (const {origin, near, far, enter, exit} of groups) {
    const points = [...near, ...far];
    assert.equal(new Set(points).size, points.length);
    let sameSide = 0;
    for (const from of points) {
      const start = graph.group.get(from);
      assert.notEqual(start, undefined, from);
      if (!reached.has(start)) reached.set(start, graph.descendants(start));
      for (const to of points) {
        if (from === to) continue;
        const across = far.has(from) !== far.has(to);
        const required = across && (far.has(from) ? exit : enter);
        const blocked = required && !fulfilled.has(required);
        if (!across) sameSide++;
        const pair = from + '/' + to;
        assert.equal(reached.get(start).has(graph.group.get(to)), !blocked, pair);
        if (blocked) expected.set(pair, required);
      }
    }
    counts[origin] = {near: near.size, far: far.size, sameSide};
  }
  // Expand every block. Equal totals can conceal a missing route and an unsanctioned shortcut.
  // 逐对展开断点，防止一条漏断和一条误断抵消。
  assert.deepEqual(original.removed, []);
  assert.equal(original.pairs, expected.size);
  for (const row of original.losses) {
    const flags = new Set();
    for (const from of row.origins) for (const to of row.ends) {
      const pair = from + '/' + to;
      flags.add(expected.get(pair));
      assert(expected.delete(pair), pair);
    }
    assert.equal(flags.size, 1);
    row.cut.condition = flags.values().next().value;
  }
  assert.equal(expected.size, 0);
  return counts;
}

async function reviewRooms({previous, edition, catalog, places, ids, thresholds, revision}) {
  assert.equal(previous.version.manifest, '59e2f3d8069b7c64ebea4462ea59bf5adfd4aa3b9ac0e5dad5e4e9e8b5cf4d2b');
  const groups = new Map([
    [bridge, {exit: maliketh}], [church, {exit: godskin}], [blade, {enter: maliketh}],
    [manor, {enter: key, exit: opened}],
  ]);
  for (const [origin, group] of groups) Object.assign(group, {origin, near: new Set([origin]), far: new Set()});
  const owners = new Map();
  for (const {sites} of catalog.sources) for (const {siteId, access} of sites) {
    const {origin, routeId, level} = access;
    const group = groups.get(origin);
    if (!group || level !== 'walk') continue;
    const current = places.get(siteId)?.access;
    assert.deepEqual([current?.origin, current?.routeId, current?.level], [origin, routeId, level], siteId);
    (ids.includes(routeId) ? group.far : group.near).add(siteId);
    owners.set(routeId, origin);
  }
  assert.deepEqual([...groups.values()].map(g => [g.near.size, g.far.size]), [[5, 1], [1, 1], [1, 2], [67, 13]]);

  // Use the previous catalog and all its passages. Replace only the twelve paths through sealed walls.
  // 沿用旧目录和赐福通道。只有穿过封死墙壁或上锁房门的十二条取物路线改走正门。
  const replacements = new Set(), proofs = [];
  for (const id of ids) {
    const origin = owners.get(id);
    const room = origin === manor;
    const [start, flag, from, to] = room ? [manor, key, 5, 6] : arenas.get(id) ?? [];
    assert(start && origin === start, id);
    const marks = room ? [[opened, to, from], [flag, from, to]] : [[flag, from, to]];
    assert.deepEqual(thresholds[id], marks, id);
    revision.thresholds[id] = marks;
    if (from < to) revision.gates[id] = [flag];
    const before = await previous.connection(id, origin), after = await edition.connection(id, origin);
    proofs.push([id, after]);
    if (!room || id === 'walk-3fa9bcb5904aef') assert.deepEqual(after, before, id);
    else {
      const endpoint = proof => [proof.canDepart, proof.parts.at(-1).floor, proof.parts.at(-1).anchors.at(-1)];
      assert.deepEqual(endpoint(after), endpoint(before), id);
      assert.notEqual(after.digest, before.digest, id);
      replacements.add(id);
    }
  }
  assert.equal(replacements.size, 12);
  assert.equal(await digest(Buffer.from(JSON.stringify(proofs))), '25aeb902ed2143659bbb5a4083a29b98752e68f1e5c2424e98eda6800849429d');
  return {groups, replacements, controls: [maliketh, godskin, key, opened]};
}

export async function inspectPassages(previous, edition, net, graph, fulfilled, book, places, world) {
  const original = await previous.registry('grace-walks');
  const catalog = await previous.registry('catalog');
  const old = original.restrictions;
  const {thresholds, gates} = book.restrictions;
  const ids = Object.keys(thresholds).filter(id => !Object.hasOwn(old.thresholds, id)).sort();
  for (const id of ids) assert(!Object.hasOwn(old.gates, id), id);
  const revision = {...old, thresholds: {...old.thresholds}, gates: {...old.gates}};
  const review = previous.version.programVersion === '1.0.0-alpha.56' ? reviewExits : reviewRooms;
  const {groups, replacements = new Set(), controls} = await review({
    previous, edition, catalog, places, ids, thresholds, revision,
  });
  assert.deepEqual(thresholds, revision.thresholds);
  const pickups = table => Object.entries(table).filter(([id]) => id.startsWith('walk-')).sort();
  assert.deepEqual(pickups(gates), pickups(revision.gates));
  const source = id => replacements.has(id) ? edition : previous;
  const reference = {...previous,
    registry: (name, signal) => name === 'grace-walks' ? {...original, restrictions: revision} : previous.registry(name, signal),
    route: (id, ...args) => source(id).route(id, ...args),
    connection: (id, ...args) => source(id).connection(id, ...args),
  };
  const before = await openFootpaths(previous, 'M00', world);
  const corrected = await openFootpaths(reference, 'M00', world);
  const result = compareDoor(before, corrected, net, graph, fulfilled, controls);
  const sides = checkSides(groups.values(), graph, fulfilled, result.original);
  return {...result, sides, thresholds: ids.length, rerouted: replacements.size};
}
