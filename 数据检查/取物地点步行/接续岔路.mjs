import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {graceNetwork, selectedFootpaths} from '@elden-ring-path/program/journey';

// Compare only surviving directions. A complete surveyed crossing can retire a text direction.
// 只比较两版都保留的走法。已有完整实线的通道可以撤下原文字指引。
export function changedApproaches(before, after) {
  const key = ([from, to]) => JSON.stringify([from, to]);
  const next = new Map(after.map(row => [key(row), row]));
  const changes = [];
  for (const row of before) {
    const replacement = next.get(key(row));
    if (!replacement) continue;
    for (const [side, prior] of Object.entries(row[4] ?? {})) {
      const current = replacement[4]?.[side];
      if (!prior.join || isDeepStrictEqual(prior, current)) continue;
      const start = side === 'before';
      changes.push({grace: row[start ? 0 : 1], peer: row[start ? 1 : 0], side, prior, current});
    }
  }
  return changes;
}

async function approaches(edition, world, fulfilled) {
  const [catalog, book] = await Promise.all(['catalog', 'grace-walks'].map(k => edition.registry(k)));
  const network = graceNetwork(book, edition.version, catalog.graces.map(g => g.id), null);
  const sites = Map.groupBy(catalog.sources.flatMap(row => row.sites).filter(s => s.access.level === 'walk'),
    site => site.access.origin);
  return async (grace, side, trail) => {
    const used = new Set();
    if (!trail?.join) return used;
    for (const site of sites.get(grace) ?? []) {
      // Use the same single pickup selection as the player so other stops cannot supply a shortcut.
      // 按玩家单独选取此物品时的范围查路，避免借用其他取物点抄近路。
      const {walk, meetTrail} = await selectedFootpaths(edition, network, {
        layer: site.position.layer, graces: catalog.graces, sites: [site], world,
      });
      const id = site.siteId;
      const trip = side === 'before' ? walk(id, grace, fulfilled) : walk(grace, id, fulfilled);
      if (trip.roads && await meetTrail(trip.roads, grace, trail, side)) used.add(id);
    }
    return used;
  };
}

export async function checkApproachChanges(previous, edition, world, fulfilled) {
  const directions = async pack => (await pack.registry('grace-walks')).waypoints?.directions ?? [];
  const changed = changedApproaches(await directions(previous), await directions(edition));
  if (!changed.length) return;
  const before = await approaches(previous, world, fulfilled);
  const after = await approaches(edition, world, fulfilled);
  for (const {grace, peer, side, prior, current} of changed) {
    const old = await before(grace, side, prior);
    const kept = await after(grace, side, current);
    const lost = [...old].filter(id => !kept.has(id));
    assert.deepEqual(lost, [], 'Lost pickup junctions: ' + [grace, peer, side, ...lost].join(' '));
    console.log('Pickup junctions', grace, peer, side, old.size, kept.size);
  }
}
