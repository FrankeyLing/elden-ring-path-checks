import assert from 'node:assert/strict';
import {classify} from './行程分类.mjs';

const royal = ['leyndell:pre-ash', 'flag:1045520500'], transition = 'flag:13000800';
const scenarios = {before: royal, after: [transition], mixed: [transition, ...royal]};
const before = {available: 5072, locked: 10285, terrain: 105, guided: 36029, unlisted: 28881};
const after = {available: 5012, locked: 9547, terrain: 105, guided: 23165, unlisted: 42543};

// Some roads outside Leyndell also require the old seal. Check both ends of authorized returns.
// 城外也有路段要求旧王城的封印已经解除。检查器按登记的方向核对这些路段和准许的返程。
export function capitalRoads(book) {
  const ash = book.waypoints.ash;
  const old = new Set(ash.before), later = new Set(ash.after);
  const closed = new Set();
  for (const [id, [from, to]] of Object.entries(book.routes)) {
    if (!book.restrictions.gates[id]?.some(key => royal.includes(key))) continue;
    closed.add(from + '>' + to);
    if (Object.hasOwn(book.restrictions.returns, id)) closed.add(to + '>' + from);
  }
  const admits = (from, to) => !old.has(from) && !old.has(to) && !closed.has(from + '>' + to);
  const anchored = (from, to) => later.has(from) || later.has(to);
  const entrances = new Map();
  for (const [from, to, text, checks] of ash.directions) {
    const key = from + '>' + to;
    assert(anchored(from, to) && admits(from, to) && !entrances.has(key) && checks.length > 1, key);
    entrances.set(key, {text, checks});
  }
  function check(plan, ashen, confirmed) {
    const allowed = ashen ? admits : (a, b) => !anchored(a, b);
    for (const {from, to} of plan.legs ?? []) assert(allowed(from, to), from + ' → ' + to);
    const path = plan.waypoints;
    let crossing = false;
    for (let i = 1; i < (path?.length ?? 0); i++) {
      const point = path[i - 1], to = path[i].id;
      assert(allowed(point.id, to), point.id + ' → ' + to);
      const entry = entrances.get(point.id + '>' + to);
      if (entry) {
        assert(ashen && !crossing && !point.walk);
        assert.equal(point.directions, entry.text);
        assert.deepEqual(point.requires, confirmed ? entry.checks.slice(1) : entry.checks);
        crossing = true;
      }
    }
    return crossing;
  }
  return {old, later, admits, anchored, check};
}

function checkChoice(range, id, status, meters, label) {
  const ready = range.costs.has(id), conditional = range.conditional.has(id);
  assert.equal(ready, status === 'available', label);
  assert.equal(range.costs.get(id)?.meters, meters, label);
  assert.equal(conditional, status === 'locked' || status === 'terrain', label);
  const guided = range.guided.has(id) || range.guidedPreview.has(id);
  assert.equal(!ready && !conditional && guided, status === 'guided', label);
}

// Compare the two selectors and the actual journey for every ordered pair on the surface.
// 检查器逐对核对地表全部起终点，比较正向选终点、反查起点和实际规划的结果。
export function checkCapitalCycles({book, graph, version, mapped, budget, distances, programVersion}) {
  const roads = capitalRoads(book);
  const surface = mapped.flatMap((g, index) => g.position.layer === 'M00' ? [[g.id, index]] : []);
  const result = {};
  for (const [name, markers] of Object.entries(scenarios)) {
    const ashen = name !== 'before', hidden = ashen ? roads.old : roads.later;
    const current = graph.forCycle(markers);
    const fulfilled = new Set(markers);
    const query = {budget, preference: 'balanced', facts: {version: version.rulesVersion, keys: 0, lit: new Set(), fulfilled}};
    const {dist} = distances(undefined, id => {
      const [from, to] = book.routes[id];
      if (hidden.has(from) || hidden.has(to) || (ashen && !roads.admits(from, to))) return false;
      const {terrain, gates} = book.restrictions;
      return !terrain[id] && (gates[id] ?? []).every(key => fulfilled.has(key));
    });
    const into = new Map();
    for (const [id] of surface) {
      assert.equal(current.unavailable(id), hidden.has(id), id);
      const reverse = current.range(id, true, query);
      assert(reverse.complete, id);
      into.set(id, reverse);
    }
    const statuses = {};
    let count = 0, denied = 0, crossings = 0;
    for (const [from, i] of surface) {
      const forward = current.range(from, false, query);
      assert(forward.complete, from);
      for (const [to, j] of surface) {
        if (from === to) continue;
        const label = name + ' ' + from + ' → ' + to;
        const plan = current.inspect(from, to, budget, undefined, fulfilled);
        const {status} = classify(plan);
        count++;
        statuses[status] = (statuses[status] ?? 0) + 1;
        assert.equal(plan.meters ?? Infinity, dist[i][j], label);
        checkChoice(forward, to, status, plan.meters, label);
        checkChoice(into.get(to), from, status, plan.meters, label);
        if (hidden.has(from) || hidden.has(to)) {
          assert.equal(status, 'unlisted', label);
          assert.equal(plan.legs, undefined, label);
          denied++;
        }
        if (roads.check(plan, ashen, true)) crossings++;
      }
    }
    assert.equal(count, surface.length * (surface.length - 1));
    assert.equal(denied, count - (surface.length - hidden.size) * (surface.length - hidden.size - 1));
    assert.equal(crossings > 0, ashen);
    if (programVersion === '1.0.0-alpha.79') {
      assert.equal(count, 80372);
      assert.equal(denied, ashen ? 5022 : 3920);
      assert.deepEqual(statuses, ashen ? after : before);
    }
    result[name] = {markers, count, denied, crossings, statuses};
  }
  assert.deepEqual(result.after.statuses, result.mixed.statuses);
  assert.equal(result.after.crossings, result.mixed.crossings);
  return result;
}
