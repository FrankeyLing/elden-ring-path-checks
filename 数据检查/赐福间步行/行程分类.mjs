import assert from 'node:assert/strict';

// A locked walk may also offer a detour. Count the selected pair once, under its walking status.
// 有条件的全程步行可能附带绕行指引。每组起终点只按步行状态计一次。
export function classify(plan) {
  assert(['available', 'locked', 'terrain', 'blocked'].includes(plan.state), plan.state);
  if (plan.state === 'terrain') {
    const costs = Object.values(plan.costs);
    assert(costs.length && costs.every(cost => plan.guided ? cost === null : Number.isFinite(cost)));
    return {status: plan.guided ? 'guided' : 'terrain'};
  }
  if (plan.state !== 'blocked') return {status: plan.state};
  const points = plan.waypoints;
  if (!points) return {status: 'unlisted'};
  assert(points.length >= 2);
  const gaps = [];
  for (const [i, step] of points.slice(0, -1).entries()) {
    if (!step.walk && !step.directions) gaps.push([step.id, points[i + 1].id]);
  }
  if (!gaps.length) return {status: 'guided'};
  return {status: 'landmarks', gaps, namesOnly: gaps.length === points.length - 1};
}

export function journeyAudit() {
  const counts = {available: 0, locked: 0, terrain: 0, guided: 0, mixed: 0, namesOnly: 0, unlisted: 0};
  const missing = new Map();

  function inspect(plan, choices, destination) {
    const {status, gaps, namesOnly} = classify(plan);
    assert.equal(choices.ready.has(destination), status === 'available', destination);
    assert.equal(choices.solid.has(destination), ['available', 'locked', 'terrain'].includes(status), destination);
    assert.equal(choices.guided.has(destination), status === 'guided', destination);
    if (!gaps) {
      counts[status]++;
      return;
    }
    counts[namesOnly ? 'namesOnly' : 'mixed']++;
    // Count a gap once per itinerary, including loops that cross the same gap again.
    // 同一趟行程即使多次经过同一个缺口，也只计一次。
    const unique = new Map(gaps.map(pair => [JSON.stringify(pair), pair]));
    for (const [key, [from, to]] of unique) {
      if (!missing.has(key)) missing.set(key, {from, to, trips: 0, soleGap: 0});
      const row = missing.get(key);
      row.trips++;
      if (unique.size === 1) row.soleGap++;
    }
  }

  function report(size) {
    assert.equal(Object.values(counts).reduce((sum, n) => sum + n, 0), size * (size - 1));
    const gaps = [...missing.values()].sort((a, b) => b.soleGap - a.soleGap || b.trips - a.trips);
    return {counts, gaps};
  }
  return {inspect, report};
}
