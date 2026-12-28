import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';

const plaza = 'grace_haligtree_town_plaza', stage = 'grace_haligtree_promenade';
const tunnel = 'grace_capital_outskirts_sealed_tunnel', tower = 'grace_divine_tower_west_altus_gate';
const loretta = 'flag:15000850', lord = 'flag:34120800';

// The first encounter ends inside the arena. Only the return crosses a sealed exit.
// 首次迎战的路线止于场内。只有原路返回才会从内侧穿过雾门。
export function exitRule({origin, routeId, level}, marks) {
  if (origin === plaza || origin === tunnel) {
    const first = origin === plaza;
    assert.equal(routeId, first ? 'walk-eeb7b91fd3f7e5' : 'walk-5c29031a7f5548');
    assert.equal(level, 'recorded');
    assert.deepEqual(marks, [first ? [loretta, 59, 58] : [lord, 151, 150]], routeId);
    return;
  }
  if (origin === stage) {
    assert(['walk', 'recorded'].includes(level));
    assert.equal(marks.length, 1, routeId);
    const [[flag, from, to]] = marks;
    assert.equal(flag, loretta);
    assert.equal(to, from + 1, routeId);
    return loretta;
  }

  // A walk from the tower passes both gates. It leaves across the north gate, then returns across the south.
  // 从塔门口出发会经过两道雾门。去程从北门出场，回程从南门出场。
  assert.equal(origin, tower, routeId);
  assert.equal(level, 'walk');
  assert.equal(marks.length, 2, routeId);
  const [[south, a, b], [north, c, d]] = marks;
  assert.equal(south, lord);
  assert.equal(north, lord);
  assert(a === b + 1 && a < c && d === c + 1, routeId);
  return lord;
}

export async function reviewExits({previous, edition, catalog, places, ids, thresholds, revision}) {
  assert.equal(previous.version.manifest, 'eff62a6059e4133e5ecee49fc99e73a7ecf0335a3857314b524451a31f151935');
  // Pin the independently measured directed point pairs, including the 18 recorded walks.
  // 独立测量的过门点对按路线编号排序后核对摘要，包含只登记位置的 18 条路线。
  assert.equal(ids.length, 36);
  const rows = ids.map(id => [id, thresholds[id]]);
  assert.equal(await digest(Buffer.from(JSON.stringify(rows))), 'f313779d8187a80cf7131406bf9b3d6aadec63cbec3dc6076083cef125fe4552');
  const groups = new Map([
    [plaza, {}], [stage, {enter: loretta}], [tunnel, {}], [tower, {enter: lord, exit: lord}],
  ]);
  for (const [origin, group] of groups) Object.assign(group, {origin, near: new Set([origin]), far: new Set()});
  const routes = new Map();
  for (const {sites} of catalog.sources) for (const {siteId, access} of sites) {
    const {origin, routeId, level} = access;
    const group = groups.get(origin);
    if (!group) continue;
    assert.deepEqual(places.get(siteId)?.access, access, siteId);
    const crosses = ids.includes(routeId);
    if (crosses) routes.set(routeId, access);
    if (level === 'walk') (crosses ? group.far : group.near).add(siteId);
  }
  assert.deepEqual([...groups.values()].map(g => [g.near.size, g.far.size]), [[20, 0], [1, 13], [20, 0], [1, 5]]);
  for (const [id, marks] of rows) {
    const access = routes.get(id);
    assert(access, id);
    const flag = exitRule(access, marks);
    if (flag) revision.gates[id] = [flag];
    revision.thresholds[id] = marks;
    const old = await previous.connection(id, access.origin);
    assert.deepEqual(await edition.connection(id, access.origin), old, id);
  }
  return {groups, controls: [loretta, lord]};
}
