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

  const group = new Map(), outgoing = [];
  for (const root of finishingOrder(next)) {
    if (group.has(root)) continue;
    const component = outgoing.length;
    outgoing.push(new Set());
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
      if (from !== to) outgoing[from].add(to);
    }
  }

  function descendants(root) {
    const visited = new Set([root]);
    for (const node of visited) for (const to of outgoing[node]) visited.add(to);
    return visited;
  }
  return {group, descendants, components: outgoing.length};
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
    if (!groups.has(i)) groups.set(i, {grace: 0, site: 0});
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
  return {graph, totals, componentsWithEndpoints: groups.size};
}
