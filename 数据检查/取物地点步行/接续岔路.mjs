import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {graceNetwork, selectedFootpaths} from '@elden-ring-path/program/journey';

// A junction needs both tracks. Compare the planner's effective gates, terrain and diversion rules.
// 岔路要接通两条轨迹。按规划器实际使用的门、地形和绕行限制核对两端。
function affectedSites({before, after}, grace, trail) {
  const changed = id => before.network.mayDivert(id) !== after.network.mayDivert(id) ||
    !isDeepStrictEqual(before.network.requirements(id), after.network.requirements(id));
  const all = changed(trail.routeId);
  return new Set((before.sites.get(grace) ?? [])
    .filter(site => all || changed(site.access.routeId)).map(site => site.siteId));
}

// Compare only surviving directions. A complete surveyed crossing can retire a text direction.
// 只比较两版都保留的走法。已有完整实线的通道可以撤下原文字指引。
export function changedApproaches(before, after, scope) {
  const key = ([from, to]) => JSON.stringify([from, to]);
  const next = new Map(after.map(row => [key(row), row]));
  const changes = [];
  for (const row of before) {
    const replacement = next.get(key(row));
    if (!replacement) continue;
    for (const [side, prior] of Object.entries(row[4] ?? {})) {
      const current = replacement[4]?.[side];
      if (!prior.join) continue;
      const start = side === 'before';
      const change = {grace: row[start ? 0 : 1], peer: row[start ? 1 : 0], side, prior, current};
      if (isDeepStrictEqual(prior, current)) {
        if (!scope) continue;
        change.sites = affectedSites(scope, change.grace, prior);
        if (!change.sites.size) continue;
      }
      changes.push(change);
    }
  }
  return changes;
}

async function approaches(edition, world, fulfilled) {
  const [catalog, book] = await Promise.all(['catalog', 'grace-walks'].map(k => edition.registry(k)));
  const network = graceNetwork(book, edition.version, catalog.graces.map(g => g.id), null);
  const sites = Map.groupBy(catalog.sources.flatMap(row => row.sites).filter(s => s.access.level === 'walk'),
    site => site.access.origin);
  async function joined(grace, side, trail, selected) {
    const used = new Set();
    if (!trail?.join) return used;
    for (const site of sites.get(grace) ?? []) {
      if (selected && !selected.has(site.siteId)) continue;
      // Use the same single pickup selection as the player so other stops cannot supply a shortcut.
      // 按玩家单独选取此物品时的范围查路，避免借用其他取物点抄近路。
      const {walk, meetTrail} = await selectedFootpaths(edition, network, {
        layer: site.position.layer, graces: catalog.graces, sites: [site], world,
      });
      const id = site.siteId;
      const trip = side === 'before' ? walk(id, grace, fulfilled) : walk(grace, id, fulfilled);
      if (trip.roads && await meetTrail(trip.roads, grace, trail, side, fulfilled)) used.add(id);
    }
    return used;
  }
  return {directions: book.waypoints?.directions ?? [], sites, network, joined};
}

export async function checkApproachChanges(previous, edition, world, fulfilled) {
  const before = await approaches(previous, world, fulfilled);
  const after = await approaches(edition, world, fulfilled);
  const changes = changedApproaches(before.directions, after.directions, {before, after});
  for (const {grace, peer, side, prior, current, sites} of changes) {
    const old = await before.joined(grace, side, prior, sites);
    const kept = await after.joined(grace, side, current, sites);
    const lost = [...old].filter(id => !kept.has(id));
    assert.deepEqual(lost, [], 'Lost pickup junctions: ' + [grace, peer, side, ...lost].join(' '));
    console.log('Pickup junctions', grace, peer, side, old.size, kept.size);
  }
}
