import assert from 'node:assert/strict';

// Match loadPath: the drawn points must meet, even if the receipts name the same grace.
// 与 loadPath 一致。即使两张凭据指向同一赐福，也要核对两段实线实际绘出的端点。
function endpoint(id, part, at, terrain) {
  const point = part?.points?.at(at);
  assert(Array.isArray(point) && point.length === 3 && point.every(Number.isFinite), 'Missing junction point: ' + id);
  return {id, point, terrain, frame: part.frame};
}

function distance(a, b) {
  return Math.hypot(...b.map((value, i) => value - a[i]));
}

export function walkJunctions(book) {
  const graces = new Map();
  const variants = new Map(Object.entries(book.crater).map(([normal, [id]]) => [id, normal]));
  const pending = new Set([...Object.keys(book.routes), ...variants.keys()]);
  function at(grace) {
    if (!graces.has(grace)) graces.set(grace, {arrivals: [], walks: [], pickups: []});
    return graces.get(grace);
  }

  // Keep only the endpoints. A crater replacement uses both graces of its original route.
  // 只保留端点。陨石坑出现后，替代路线沿用原路线的起点和终点赐福。
  function add(walk) {
    pending.delete(walk.id);
    if (walk.receipt?.approachOnly) return;
    const {id, origin, parts} = walk;
    const original = variants.get(id);
    const route = book.routes[original ?? id];
    const terrain = original ? 'crater' : Object.hasOwn(book.crater, id) ? 'intact' : book.restrictions.terrain[id];
    const start = endpoint(id, parts[0], 0, terrain);
    if (!route) {
      at(origin).pickups.push(start);
      return;
    }
    assert.equal(origin, route[0], id);
    const end = endpoint(id, parts.at(-1), -1, terrain);
    const from = at(origin), to = at(route[1]);
    from.walks.push(start);
    to.arrivals.push(end);
    if (!original && Object.hasOwn(book.restrictions.returns, id)) {
      assert(parts.length === 1 && !walk.receipt.gaps?.length && walk.retrace?.steps?.length,
        'Incomplete return: ' + id);
      from.arrivals.push(start);
      to.walks.push(end);
    }
  }

  function verify() {
    assert.equal(pending.size, 0, 'Missing walk: ' + pending.values().next().value);
    const counts = {walks: 0, pickups: 0};
    const examples = [];
    let failed = 0;
    function compare(grace, arrival, departures, kind) {
      for (const departure of departures) {
        if (arrival.terrain && departure.terrain && arrival.terrain !== departure.terrain) continue;
        counts[kind]++;
        const gap = distance(arrival.point, departure.point);
        const a = arrival.frame, b = departure.frame;
        const mismatch = a && b && (a.layer !== b.layer || distance(a.point, b.point) !== 0);
        if (gap <= .10 && !mismatch) continue;
        failed++;
        if (examples.length < 10) examples.push(grace + ' ' + arrival.id + ' -> ' + departure.id +
          ' (' + gap.toFixed(5) + ' m' + (mismatch ? ', map frame mismatch' : '') + ')');
      }
    }
    for (const [grace, {arrivals, walks, pickups}] of graces) {
      for (const arrival of arrivals) {
        compare(grace, arrival, walks, 'walks');
        compare(grace, arrival, pickups, 'pickups');
      }
    }
    assert.equal(failed, 0, 'Unverified junctions: ' + failed + '\n' + examples.join('\n') +
      '\nChecked: ' + counts.walks + ' walks, ' + counts.pickups + ' pickups');
    return counts;
  }
  return {add, verify};
}
