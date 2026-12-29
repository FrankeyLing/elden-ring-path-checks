export function boundaryCounts() {
  const counts = () => ({ready: 0, conditional: 0, guided: 0, unknown: 0});
  return {incoming: counts(), outgoing: counts(), roundTrips: 0};
}

function classify(range, other) {
  if (range.ready.has(other)) return 'ready';
  if (range.solid.has(other)) return 'conditional';
  return range.guided.has(other) ? 'guided' : 'unknown';
}

// Count a return only when the same two graces work in both directions.
// 只统计同一对赐福的往返，避免把不同地点的进路和出路配成往返。
export function recordBoundary(point, scene, other, inbound, outbound) {
  const entry = classify(inbound, other);
  const exit = classify(outbound, other);
  const both = inbound.solid.has(other) && outbound.solid.has(other);
  for (const counts of [point, scene]) {
    counts.incoming[entry]++;
    counts.outgoing[exit]++;
    if (both) counts.roundTrips++;
  }
}

