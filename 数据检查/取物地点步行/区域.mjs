import assert from 'node:assert/strict';
import {closure} from './闭包.mjs';

// Only measured roads enter the baseline. Keep missing sites in the denominator.
// 基线仅采用实测路段。没有步行轨迹的地点也计入分母。
export function regions(net, graces, sites, fulfilled = new Set()) {
  const points = new Set([...graces, ...sites.keys()]);
  assert.equal(points.size, graces.size + sites.size);
  for (const id of net.endpoints()) assert(points.has(id), id);
  const {group, descendants} = closure(points, net.roads(), fulfilled);
  const members = Map.groupBy(points, id => group.get(id));
  const weights = new Map(), forward = new Map(), backward = new Map();
  for (const [i, ids] of members) {
    weights.set(i, ids.length);
    backward.set(i, new Set());
  }
  for (const i of members.keys()) {
    const targets = new Set();
    for (const j of descendants(i)) if (members.has(j)) {
      targets.add(j);
      backward.get(j).add(i);
    }
    forward.set(i, targets);
  }

  function count(mass, links = forward) {
    let sum = 0;
    for (const [i, targets] of links) {
      const n = mass.get(i);
      for (const j of targets) sum += n * (mass.get(j) - Number(i === j));
    }
    assert(Number.isSafeInteger(sum) && sum >= 0 && sum <= possible);
    return sum;
  }
  const possible = points.size * (points.size - 1);
  const reachable = count(weights);
  const hubs = new Set(Array.from(graces, id => group.get(id)));
  const isolated = i => weights.get(i) === 1 && forward.get(i).size === 1 && backward.get(i).size === 1;

  // Attaching an isolated site transfers its weight without opening a shortcut between graces.
  // 孤立地点没有来路和去路。把它计入所属赐福时，不会在两处赐福之间引入捷径。
  const attached = new Map(weights), byOrigin = new Map();
  let outside = 0;
  for (const [site, {access: {origin}}] of sites) {
    const i = group.get(site);
    if (!isolated(i)) continue;
    if (!graces.has(origin)) {
      outside++;
      continue;
    }
    const j = group.get(origin);
    attached.set(i, 0);
    attached.set(j, attached.get(j) + 1);
    byOrigin.set(origin, (byOrigin.get(origin) ?? 0) + 1);
  }
  const local = count(attached);
  const components = [...hubs].map(i => ({
    locations: weights.get(i), graces: members.get(i).filter(id => graces.has(id)),
  })).sort((a, b) => b.locations - a.locations);

  // Recompute marginal gains after each choice. Overlapping alternatives never count twice.
  // 每次选择后重新计算其余通道能新增的行程，避免重复计算绕路和替代方案。
  function simulate(candidates) {
    const copy = index => new Map(Array.from(index, ([i, ids]) => [i, new Set(ids)]));
    const downstream = copy(forward), upstream = copy(backward);
    // A hypothetical crossing adds exactly the previously missing trips from its upstream
    // regions to its downstream regions. Snapshot both sides before closing a cycle.
    // 假设补齐一个方向，就从能到达起点的区域中逐个扣除原来可达的终点。
    // 新路可能形成环，所以更新前要固定两端的区域集合。
    function gain({from, to}, apply = false) {
      assert(graces.has(from) && graces.has(to));
      const a = group.get(from), b = group.get(to);
      if (downstream.get(a).has(b)) return 0;
      const starts = [...upstream.get(a)], ends = [...downstream.get(b)];
      let delta = 0;
      for (const i of starts) for (const j of ends) {
        if (downstream.get(i).has(j)) continue;
        delta += weights.get(i) * weights.get(j);
        if (apply) {
          downstream.get(i).add(j);
          upstream.get(j).add(i);
        }
      }
      return delta;
    }

    const plan = [];
    let total = reachable;
    for (;;) {
      let best, delta = 0;
      for (const route of candidates) {
        const next = gain(route);
        if (next > delta) {
          best = route;
          delta = next;
        }
      }
      if (!best) break;
      total += gain(best, true);
      plan.push({...best, delta, total});
    }
    assert.equal(total, count(weights, downstream));
    return {total, plan};
  }
  // An ideal inter-grace network can only connect trips that already reach and leave a grace.
  // 如果只补赐福间的通道，行程的两端就必须已经能走到赐福、从赐福走出。
  function backbone() {
    const starts = new Set(), ends = new Set();
    for (const hub of hubs) {
      for (const i of backward.get(hub)) starts.add(i);
      for (const j of forward.get(hub)) ends.add(j);
    }
    const destinations = [...ends].reduce((sum, id) => sum + weights.get(id), 0);
    let total = reachable;
    for (const i of starts) {
      let missing = destinations;
      for (const j of forward.get(i)) if (ends.has(j)) missing -= weights.get(j);
      total += weights.get(i) * missing;
    }
    assert(Number.isSafeInteger(total) && total <= possible);
    return total;
  }
  const isolatedSites = [...byOrigin].map(([origin, sites]) => ({origin, sites})).sort((a, b) => b.sites - a.sites);
  const observed = {locations: points.size, possible, reachable, components, isolatedSites, outside};
  return {observed, local, backbone: backbone(), simulate};
}

// Follow named intermediate landmarks only. Stop at every grace, including one on another plane.
// 只沿有文字指引的中间地标接续。遇到任意赐福就停下，避免借另一位面的赐福跨区。
export function corridors({directions, nodes}, graces) {
  const byStart = Map.groupBy(directions.filter(([, , , requires]) => !requires.length), row => row[0]);
  const candidates = [];
  for (const from of graces) {
    const paths = new Map([[from, []]]);
    for (const [point, via] of paths) {
      for (const [, to] of byStart.get(point) ?? []) {
        if (paths.has(to)) continue;
        if (graces.has(to)) candidates.push({from, to, via});
        if (Object.hasOwn(nodes, to)) paths.set(to, [...via, to]);
      }
    }
  }
  return candidates.sort((a, b) => a.via.length - b.via.length || a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
}
