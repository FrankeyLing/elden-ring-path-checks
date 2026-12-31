import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

// Bind each action to both supporting faces, in travel order. Identical coordinates on
// different floors or opposite directions must never share a verification task.
// 按行走顺序绑定动作两侧的地面。楼层或行进方向不同，即使坐标相同也要分别核验。
function surface(trace, part, end) {
  const face = part?.faces?.at(end ? -1 : 0);
  if (!face) return null;
  const scene = face[0].slice(1, 12);
  const stamp = trace.sources['m' + scene + '.json.gz'];
  return [face, stamp, part.frame ?? null];
}

export function actionIndex() {
  const actions = new Map(), routes = new Map();
  function add(trace, layer, sites) {
    const {id, origin, receipt, parts} = trace;
    assert(!routes.has(id) && sites.length, id);
    const steps = [], gaps = receipt.gaps ?? [];
    assert.equal(gaps.length + 1, parts.length, id);
    for (const [index, gap] of gaps.entries()) {
      const a = surface(trace, parts[index], true), b = surface(trace, parts[index + 1], false);
      const scope = a?.[1] && b?.[1] ? [a, b] : [id, index];
      const key = createHash('sha256').update(JSON.stringify([layer, scope, gap])).digest('hex');
      const entry = actions.get(key) ?? {layer, kind: gap.reason, example: [id, index], routes: 0, sites: 0};
      if (!steps.includes(key)) {
        entry.routes++;
        entry.sites += sites.length;
      }
      actions.set(key, entry);
      steps.push(key);
    }
    // Empty lists need endpoint checks. Even a fully covered list must pass the whole journey.
    // 无动作的路线从端点查起。所有动作都有凭据后，整条行程也须回放。
    routes.set(id, {origin, layer, sites, steps});
  }
  function report() {
    const placed = [...routes.values()];
    const ranked = [...actions].sort(([, a], [, b]) => b.sites - a.sites || b.routes - a.routes);
    const summary = {sites: placed.reduce((sum, row) => sum + row.sites.length, 0),
      routes: routes.size, noActions: placed.filter(row => !row.steps.length).length,
      occurrences: placed.reduce((sum, row) => sum + row.steps.length, 0), actions: actions.size};
    const bundles = Map.groupBy([...routes.keys()], id => JSON.stringify(routes.get(id).steps));
    const endpoints = bundles.get('[]') ?? [];
    bundles.delete('[]');
    const surveys = [...bundles].map(([steps, ids]) => ({
      steps: JSON.parse(steps), routes: ids,
      sites: ids.reduce((sum, id) => sum + routes.get(id).sites.length, 0),
    })).sort((a, b) => b.sites - a.sites);
    return {summary, actions: Object.fromEntries(ranked), surveys, endpoints, routes: Object.fromEntries(routes)};
  }
  return {add, report};
}
