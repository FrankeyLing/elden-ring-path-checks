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
export function closure(endpoints, roads) {
  const next = new Map(), prior = new Map();
  function add(id) {
    if (!next.has(id)) {
      next.set(id, []);
      prior.set(id, []);
    }
  }
  for (const id of endpoints) add(id);
  for (const {from, to, conditions} of roads) {
    add(from);
    add(to);
    if (conditions?.length) continue;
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

export function coverage(net, graces, sites) {
  const endpoints = new Set(net.endpoints());
  const graph = closure(endpoints, net.roads());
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
