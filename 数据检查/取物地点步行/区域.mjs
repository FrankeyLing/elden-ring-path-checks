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
  // Count only other regions with a grace. A one-way trip to a pickup does not provide an exit.
  // 只统计含有赐福的其他区域。单向走到取物点不能算作通往其他区域的出口。
  const components = [...hubs].map(i => ({
    locations: weights.get(i), graces: members.get(i).filter(id => graces.has(id)),
    incoming: backward.get(i).intersection(hubs).size - 1,
    outgoing: forward.get(i).intersection(hubs).size - 1,
  })).sort((a, b) => b.locations - a.locations);
  const boundaries = {entries: 0, exits: 0, isolated: 0};
  if (hubs.size > 1) for (const {incoming, outgoing} of components) {
    if (!incoming) boundaries.entries++;
    if (!outgoing) boundaries.exits++;
    if (!incoming && !outgoing) boundaries.isolated++;
  }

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
  const starts = new Set(), ends = new Set();
  for (const hub of hubs) {
    for (const i of backward.get(hub)) starts.add(i);
    for (const j of forward.get(hub)) ends.add(j);
  }

  // A pickup may lead to a different grace without permitting a return to its starting region.
  // 从取物点走到另一处赐福，有时仍无法返回出发区域。
  function pickupAccess() {
    const totals = {roundTrip: 0, through: 0, arrivalOnly: 0, departureOnly: 0, neither: 0};
    const stranded = new Set();
    for (const id of sites.keys()) {
      const i = group.get(id);
      if (hubs.has(i)) totals.roundTrip++;
      else if (starts.has(i) && ends.has(i)) totals.through++;
      else if (starts.has(i)) totals.departureOnly++;
      else if (ends.has(i)) {
        totals.arrivalOnly++;
        stranded.add(i);
      } else totals.neither++;
    }

    // Every stranded region reaches at least one terminal region. Assign a shared approach
    // once, to the first exit in the queue. The eventual return must still be surveyed.
    // 每处缺返程的地点都能走到至少一个尽头。若有多个尽头，就把共用来路只计入排在最前的一处。
    // 实际返程仍须另行勘查。
    const queue = [];
    for (const i of stranded) {
      if (forward.get(i).size !== 1) continue;
      const approaches = backward.get(i).intersection(stranded);
      const upstream = [...approaches].reduce((sum, j) => sum + weights.get(j), 0);
      const reference = members.get(i).toSorted()[0];
      queue.push({reference, approaches, upstream});
    }
    queue.sort((a, b) => b.upstream - a.upstream || a.reference.localeCompare(b.reference));
    const exits = queue.map(({reference, approaches, upstream}) => {
      let additional = 0;
      for (const i of approaches) if (stranded.delete(i)) additional += weights.get(i);
      return {reference, origin: sites.get(reference).access.origin, upstream, additional};
    });
    assert.equal(stranded.size, 0);
    assert.equal(exits.reduce((n, e) => n + e.additional, 0), totals.arrivalOnly);
    assert.equal(Object.values(totals).reduce((a, b) => a + b), sites.size);
    return {...totals, exits};
  }

  // Count only missing trips. Sites can already reach each other below a one-way drop.
  // 只给缺失的行程分类。即使玩家跳下后回不到赐福，落点附近的物品之间也可能已经能互走。
  function gaps() {
    const linked = [...ends].reduce((sum, id) => sum + weights.get(id), 0);
    const missing = {betweenGraces: 0, departure: 0, arrival: 0, both: 0};
    for (const [i, size] of weights) {
      let near = linked, far = points.size - linked;
      // Each component already reaches itself, so the subtraction also excludes self trips.
      // 每个区域都能到达自身，所以扣除已通行程时也会去掉起终点相同的组合。
      for (const j of forward.get(i)) {
        if (ends.has(j)) near -= weights.get(j);
        else far -= weights.get(j);
      }
      assert(near >= 0 && far >= 0);
      missing[starts.has(i) ? 'betweenGraces' : 'departure'] += size * near;
      missing[starts.has(i) ? 'arrival' : 'both'] += size * far;
    }
    assert.equal(Object.values(missing).reduce((a, b) => a + b, reachable), possible);
    return missing;
  }
  // A probe can start or end inside a directed section. Walking from the origin to its
  // first stop and walking back from its last stop are independent permissions.
  // 勘查点可能在单向路段中途。能从赐福走到路段起点和能从路段终点返回赐福须分别核对。
  function frontiers(candidates) {
    const representatives = new Map(components.map(({graces}) => [group.get(graces[0]), graces[0]]));
    const options = candidates.map(({from, to}) => ({from: group.get(from), to: group.get(to)}));
    for (const i of hubs) for (const j of forward.get(i)) {
      if (hubs.has(j) && i !== j) options.push({from: i, to: j});
    }
    const trial = closure(hubs, options);
    const covered = new Map();
    for (const i of hubs) {
      const component = trial.group.get(i);
      if (!covered.has(component)) covered.set(component, trial.descendants(component));
    }
    const paths = new Map();
    function reaches(i, j) {
      if (i === j) return true;
      if (weights.has(i) && weights.has(j)) return forward.get(i).has(j);
      if (!paths.has(i)) paths.set(i, descendants(i));
      return paths.get(i).has(j);
    }
    function ends({from, to, conditions, segment: {origin}}) {
      const i = group.get(origin);
      assert(hubs.has(i) && group.has(from) && group.has(to));
      if (conditions?.some(id => !fulfilled.has(id))) return {leave: false, enter: false};
      return {region: representatives.get(i), leave: reaches(i, group.get(from)), enter: reaches(group.get(to), i)};
    }
    function missing(from, to) {
      const key = grace => trial.group.get(group.get(grace));
      return !covered.get(key(from)).has(key(to));
    }
    return {ends, missing};
  }
  const isolatedSites = [...byOrigin].map(([origin, sites]) => ({origin, sites})).sort((a, b) => b.sites - a.sites);
  const observed = {locations: points.size, possible, reachable, components, boundaries, isolatedSites, outside,
    pickupAccess: pickupAccess()};
  const missing = gaps();
  // Both questions use the same directed components as the regional counts.
  // 返程沿用区域统计的有向连通分组，分别核对原赐福和任意赐福。
  function exitFrom(id) {
    const i = group.get(id);
    const origin = sites.get(id).access.origin;
    return {original: forward.get(i).has(group.get(origin)), any: starts.has(i)};
  }
  return {observed, local, missing, backbone: reachable + missing.betweenGraces, simulate, frontiers, exitFrom};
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

// Compare one terrain at a time. Only a missing route on that terrain can be absent from the graph.
// 每次只比较同一地形。必须逐条确认缺席的步行路线确实属于另一种地形。
export function pickupReturns(net, sites, terrainByRoute, terrain, baseline, control) {
  const present = new Set(net.endpoints());
  const counts = {recorded: 0, here: 0, unavailable: 0, returned: 0, conditional: 0, anotherGrace: 0, noExit: 0};
  const pending = new Map();
  for (const [id, {access}] of sites) {
    if (access.level === 'recorded' || access.level === 'here') {
      counts[access.level]++;
      continue;
    }
    const {routeId, origin} = access;
    if (access.level === 'local') {
      assert(present.has(id) && !terrainByRoute[routeId] && !control.exitFrom(id).any && !baseline.exitFrom(id).any, id);
    } else assert.equal(access.level, 'walk', id);
    const required = terrainByRoute[routeId];
    const available = !required || required === terrain;
    assert.equal(present.has(id), available, id);
    if (!available) {
      counts.unavailable++;
      continue;
    }
    if (baseline.exitFrom(id).original) {
      counts.returned++;
      continue;
    }
    const exit = control.exitFrom(id);
    const reason = exit.original ? 'conditional' : exit.any ? 'anotherGrace' : 'noExit';
    counts[reason]++;
    // A single route can serve several pickups. Keep each location in the denominator.
    // 一条路线可以服务多个取物点，归组后仍按实际地点计数。
    if (!pending.has(routeId)) pending.set(routeId, {origin, routeId, reason, sites: []});
    const row = pending.get(routeId);
    assert.equal(row.origin, origin, id);
    assert.equal(row.reason, reason, id);
    row.sites.push(id);
  }
  assert.equal(Object.values(counts).reduce((a, n) => a + n, 0), sites.size);
  const routes = [...pending.values()].sort((a, b) => b.sites.length - a.sites.length || a.routeId.localeCompare(b.routeId));
  return {counts, routes};
}

// Walk backwards through the original survey. Two nearby doors may lead to different floors.
// 逆序读取去程凭据，按两端的地面和锚点区分相邻的门。
function barriers({parts, links, canDepart}) {
  const steps = [];
  const last = parts.at(-1);
  if (!canDepart) steps.push({kind: 'departure', floor: last.floor, at: last.anchors.at(-1)});
  for (let i = parts.length - 1; i >= 0; i--) {
    const {floor, anchors} = parts[i];
    if (!parts[i].reverse) steps.push({kind: 'floor', floor, from: anchors.at(-1), to: anchors[0]});
    if (i && !links[i - 1].reverse) {
      const {kind, rise} = links[i - 1];
      const landing = parts[i - 1];
      steps.push({kind, floor, from: anchors[0], to: landing.anchors.at(-1), targetFloor: landing.floor, rise: -rise});
    }
  }
  return steps;
}

export async function groupBarriers(edition, {counts, routes}, terrainByRoute) {
  const pending = new Map(routes.filter(r => r.reason === 'noExit').map(row => [row.routeId, row]));
  const groups = new Map();
  for await (const id of edition.routeOrder(pending.keys())) {
    const {origin, sites} = pending.get(id);
    const steps = barriers(await edition.connection(id, origin));
    const terrain = terrainByRoute[id] ?? null;
    // Without a directional barrier, retain the route for individual network diagnosis.
    // 找不到单向动作时，单独保留该路线以排查它与路网的接点。
    const key = steps.length ? JSON.stringify([origin, terrain, steps]) : id;
    if (!groups.has(key)) groups.set(key, {origin, terrain, steps, routes: [], sites: 0});
    const group = groups.get(key);
    group.routes.push(id);
    group.sites += sites.length;
  }
  const result = [...groups.values()];
  assert.equal(result.reduce((sum, row) => sum + row.sites, 0), counts.noExit);
  return result.sort((a, b) => b.sites - a.sites || a.routes[0].localeCompare(b.routes[0]));
}
