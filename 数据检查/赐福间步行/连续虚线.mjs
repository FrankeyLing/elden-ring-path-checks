// Measure the planner's ordered legs before drawing. Only located ends on one layer form a bearing.
// 按规划顺序检查各段。文字段两端都在同一张地图上有位置时，才会出现方向虚线。
export function bearingAudit(mapped, onDash) {
  const layers = new Map(mapped.map(p => [p.id, p.position.layer]));
  const totals = Object.fromEntries([...new Set(layers.values())].map(layer => [layer, {
    dashes: 0, trips: 0, consecutive: 0, joins: 0, longest: 0, starts: 0, ends: 0,
    unguarded: 0, consecutiveText: 0, samples: [],
  }]));
  const runs = new Map();
  function inspect(points) {
    if (!points?.length) return;
    const first = points[0].id, last = points.at(-1).id;
    const layer = layers.get(first);
    if (!layer || layers.get(last) !== layer) return;
    const row = totals[layer];
    const legs = points.slice(0, -1).map((p, i) => {
      if (!p.directions) return p.walk || p.preview?.length ? 'walk' : 'unknown';
      const at = layers.get(p.id);
      return at && at === layers.get(points[i + 1].id) ? 'dash' : 'note';
    });
    const text = kind => kind === 'dash' || kind === 'note';
    if (legs.some((kind, i) => text(kind) && text(legs[i - 1]))) row.consecutiveText++;
    if (!legs.includes('dash')) return;
    row.trips++;
    // Keep the original waypoint indices for the gap report. Either side can supply the intervening walk.
    // 缺口报告沿用原地点下标。相邻两段中的任一段都可能提供中间的实线。
    const between = i => (legs[i - 1] === 'dash' && points[i - 1].trails?.after) ||
      (legs[i] === 'dash' && points[i].trails?.before);
    if (legs[0] === 'dash' && !between(0)) row.starts++;
    if (legs.at(-1) === 'dash' && !between(legs.length)) row.ends++;
    let length = 0, seen = false, unguarded = false;
    for (const [i, kind] of legs.entries()) {
      if (kind !== 'dash') {
        length = 0;
        continue;
      }
      if (between(i)) length = 0;
      const before = !!between(i) || legs[i - 1] === 'walk';
      const after = !!between(i + 1) || legs[i + 1] === 'walk';
      if (!before || !after) unguarded = true;
      onDash?.(points[i].id, points[i + 1].id, before, after);
      row.dashes++;
      row.longest = Math.max(row.longest, ++length);
      if (length < 2) continue;
      if (!seen) row.consecutive++;
      seen = true;
      row.joins++;
      const triple = [points[i - 1].id, points[i].id, points[i + 1].id];
      const key = JSON.stringify([layer, ...triple]);
      if (!runs.has(key)) runs.set(key, {layer, triple, first, last, count: 0});
      runs.get(key).count++;
    }
    if (unguarded) row.unguarded++;
  }
  function report() {
    for (const [layer, row] of Object.entries(totals)) {
      row.samples = [...runs.values()].filter(r => r.layer === layer).sort((a, b) => b.count - a.count);
    }
    return totals;
  }
  return {inspect, report};
}
