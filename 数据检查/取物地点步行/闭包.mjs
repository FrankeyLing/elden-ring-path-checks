import assert from 'node:assert/strict';

// Iterative depth-first traversal keeps long one-way chains off the call stack.
// 迭代执行深度优先搜索，避免单行路太长时耗尽调用栈。
function finishingOrder(next) {
  const seen = new Set(), order = [];
  for (const root of next.keys()) {
    if (seen.has(root)) continue;
    seen.add(root);
    const stack = [{node: root, offset: 0}];
    while (stack.length) {
      const top = stack.at(-1);
      const neighbours = next.get(top.node);
      if (top.offset === neighbours.length) {
        order.push(stack.pop().node);
        continue;
      }
      const node = neighbours[top.offset++];
      if (!seen.has(node)) {
        seen.add(node);
        stack.push({node, offset: 0});
      }
    }
  }
  return order.reverse();
}

// Internal junctions may connect components but never contribute endpoints.
// 岔口可以连接两个分量，统计起终点时只计入目录地点。
export function closure(endpoints, roads, fulfilled = new Set()) {
  const next = new Map(), prior = new Map();
  function add(id) {
    if (!next.has(id)) {
      next.set(id, []);
      prior.set(id, []);
    }
  }
  for (const id of endpoints) add(id);
  for (const {from, to, conditions, unlock} of roads) {
    assert(!unlock, 'A changing inventory requires a stateful search');
    add(from);
    add(to);
    if (conditions?.some(id => !fulfilled.has(id))) continue;
    next.get(from).push(to);
    prior.get(to).push(from);
  }

  const group = new Map(), outgoing = new Map(), incoming = new Map();
  for (const root of finishingOrder(next)) {
    if (group.has(root)) continue;
    const component = outgoing.size;
    outgoing.set(component, new Set());
    incoming.set(component, new Set());
    const pending = [root];
    group.set(root, component);
    while (pending.length) {
      for (const node of prior.get(pending.pop())) {
        if (group.has(node)) continue;
        group.set(node, component);
        pending.push(node);
      }
    }
  }
  for (const [start, adjacent] of next) {
    const from = group.get(start);
    for (const end of adjacent) {
      const to = group.get(end);
      if (from === to) continue;
      outgoing.get(from).add(to);
      incoming.get(to).add(from);
    }
  }

  // A breadth-first visit also measures how many road sections separate two points.
  // 广度优先遍历同时记录两点间最少要走多少段路。
  function distances(edges, start) {
    const steps = new Map([[start, 0]]);
    for (const [id, depth] of steps) {
      for (const other of edges.get(id)) if (!steps.has(other)) steps.set(other, depth + 1);
    }
    return steps;
  }

  function survey(component, members, points, graces) {
    const outward = distances(outgoing, component), inward = distances(incoming, component);
    const references = [];
    const ordered = [...members].sort();
    let reference = ordered.find(id => graces.has(id)) ?? ordered[0];
    const expected = reachable => new Set([...points].filter(id => reachable.has(group.get(id))));
    const destinations = expected(outward), origins = expected(inward);
    const outwardOnly = destinations.size - members.size, inwardOnly = origins.size - members.size;

    // Start at a grace when possible. Prefer a distant pickup, then a long return in the same group.
    // 优先从赐福开始，再选去程经过路段较多的取物点和返程经过路段较多的地点。
    while (reference !== undefined) {
      references.push(reference);
      const forward = distances(next, reference), backward = distances(prior, reference);
      const out = points.intersection(forward), back = points.intersection(backward);
      assert.deepEqual(out, destinations, reference + ' outward');
      assert.deepEqual(back, origins, reference + ' inward');
      assert.deepEqual(out.intersection(back), members, reference + ' round trip');
      if (references.length === 3) break;
      const remaining = ordered.filter(id => !references.includes(id));
      const pickups = remaining.filter(id => !graces.has(id));
      const first = references.length === 1;
      const candidates = first && pickups.length ? pickups : remaining;
      const hops = first ? forward : backward;
      reference = candidates.reduce((best, id) =>
        best === undefined || hops.get(id) > hops.get(best) ? id : best, undefined);
    }
    return {references, both: members.size, outwardOnly, inwardOnly,
      disconnected: points.size - members.size - outwardOnly - inwardOnly};
  }
  const descendants = root => new Set(distances(outgoing, root).keys());
  return {group, descendants, survey, components: outgoing.size};
}

// Partition each old component by its new membership. A split can hide behind a larger total.
// 按新版分量拆分每个旧分量，即使可达总数增加，也能找出失去连接的地点。
export function lostConnections(previous, current, graph, fulfilled = new Set()) {
  const points = new Set(previous.endpoints()), present = new Set(current.endpoints());
  const before = closure(points, previous.roads(), fulfilled);
  const removed = [], blocks = new Map();
  for (const id of points) {
    const group = before.group.get(id);
    if (!blocks.has(group)) blocks.set(group, new Map());
    const row = blocks.get(group);
    const key = present.has(id) ? graph.group.get(id) : null;
    if (key === null) removed.push(id);
    if (!row.has(key)) row.set(key, []);
    row.get(key).push(id);
  }

  // Replay one old trip per lost block and name the first step outside today's reachable set.
  // 每组失联地点重放一条旧路线，定位首次走出新版可达范围的路段。
  function breakAt(from, to, reached) {
    if (!present.has(from) || !present.has(to)) return {missing: !present.has(from) ? from : to};
    const path = previous.walk(from, to, fulfilled);
    assert.equal(path.state, 'available');
    const road = path.roads.find(edge => !reached.has(graph.group.get(edge.to)));
    assert(road, 'No cut on the former path');
    return {road: road.id, from: road.from, to: road.to};
  }

  const losses = [];
  let pairs = 0;
  for (const [prior, starts] of blocks) {
    const destinations = before.descendants(prior);
    for (const [now, origins] of starts) {
      const reached = now === null ? new Set() : graph.descendants(now);
      for (const destination of destinations) {
        for (const [target, ends] of blocks.get(destination) ?? []) {
          if (reached.has(target)) continue;
          const count = origins.length * (ends.length - Number(origins === ends));
          if (!count) continue;
          pairs += count;
          const cut = breakAt(origins[0], ends[Number(origins === ends)], reached);
          losses.push({origins, ends, count, cut});
        }
      }
    }
  }
  return {removed, pairs, losses};
}

export function coverage(net, graces, sites, fulfilled = new Set()) {
  const endpoints = new Set(net.endpoints());
  const graph = closure(endpoints, net.roads(), fulfilled);
  const sets = {grace: graces, site: sites};
  const groups = new Map();
  for (const id of endpoints) {
    assert.notEqual(graces.has(id), sites.has(id), id);
    const i = graph.group.get(id);
    if (!groups.has(i)) groups.set(i, {grace: 0, site: 0, members: new Set()});
    groups.get(i).members.add(id);
    groups.get(i)[graces.has(id) ? 'grace' : 'site']++;
  }

  // Distinct locations sharing a stance still count. Remove only the diagonal of each block.
  // 共用站位的不同地点仍分别计数，每组只扣除起点等于终点的组合。
  const totals = [];
  for (const [from, origins] of Object.entries(sets)) {
    for (const [to, targets] of Object.entries(sets)) {
      const total = origins.size * targets.size - (from === to ? origins.size : 0);
      totals.push({from, to, total, reachable: 0});
    }
  }
  for (const [i, origin] of groups) {
    for (const j of graph.descendants(i)) {
      const target = groups.get(j);
      if (!target) continue;
      for (const row of totals) {
        const same = i === j && row.from === row.to;
        row.reachable += origin[row.from] * (target[row.to] - Number(same));
      }
    }
  }
  for (const row of totals) {
    assert(Number.isSafeInteger(row.reachable) && row.reachable >= 0 && row.reachable <= row.total);
    row.percent = row.total ? Number((100 * row.reachable / row.total).toFixed(6)) : null;
  }
  const count = graces.size + sites.size;
  assert.equal(totals.reduce((n, r) => n + r.total, 0), count * (count - 1));
  const surveys = Array.from(groups, ([component, {members}]) =>
    graph.survey(component, members, endpoints, graces));
  surveys.sort((a, b) => b.both - a.both || a.references[0].localeCompare(b.references[0]));
  const summary = {
    locations: count, isolated: count - endpoints.size, arrivalOnly: 0, departureOnly: 0,
    throughOnly: 0, withGrace: 0, localOnly: 0, largest: surveys[0]?.both ?? 0,
    possible: count * (count - 1), reachable: 0, reciprocal: 0,
  };
  // A return to a nearby pickup need not reach a grace. Count both classes separately.
  // 取物点之间能往返时，玩家有时走不回赐福。两类地点分开计数。
  for (const {references, both, outwardOnly, inwardOnly} of surveys) {
    summary.reachable += both * (both - 1 + outwardOnly);
    summary.reciprocal += both * (both - 1);
    if (both > 1) {
      if (graces.has(references[0])) summary.withGrace += both;
      else summary.localOnly += both;
    } else if (outwardOnly && inwardOnly) summary.throughOnly++;
    else if (outwardOnly) summary.departureOnly++;
    else if (inwardOnly) summary.arrivalOnly++;
    else summary.isolated++;
  }
  assert.equal(summary.reachable, totals.reduce((n, row) => n + row.reachable, 0));
  assert.equal(summary.isolated + summary.arrivalOnly + summary.departureOnly +
    summary.throughOnly + summary.withGrace + summary.localOnly, count);
  return {graph, totals, surveys, summary, componentsWithEndpoints: groups.size};
}

// Pool the denominators within each plane. A cross-plane trip is never in scope.
// 汇总时只累加各个位面的分母，避免把跨位面行程计入总数。
export function walkingRates(summaries) {
  const sum = key => summaries.reduce((n, row) => n + row[key], 0);
  const possible = sum('possible');
  const percent = key => possible ? Number((100 * sum(key) / possible).toFixed(6)) : null;
  return {locations: sum('locations'), isolated: sum('isolated'), withGrace: sum('withGrace'),
    reachablePercent: percent('reachable'), reciprocalPercent: percent('reciprocal')};
}
