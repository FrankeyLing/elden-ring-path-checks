import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const {createPlanner, gateIds, graceNetwork, travelBlock} = await import(program('core/dist/journey/index.js'));

const known = new Set(['ruins', 'church', 'gate']);
const rules = {version: 'guide', rule: 'allowed', graces: known, noDeparture: new Set(), noArrival: new Set()};
const facts = {version: 'guide', lit: known, fulfilled: new Set(['allowed']), keys: 1};
const query = {from: 'gate', to: 'chest', facts, preference: 'balanced', budget: 1000};
const edge = (from, to, cost, fields) => ({id: from + '-' + to, from, to, cost, risk: 0, ...fields});
const last = edge('ruins', 'chest', 12);
const walk = edge('gate', 'ruins', .5);

test('browsing destinations preserves direction, unlock changes and limited searches', () => {
  const planner = createPlanner([walk, {...last, conditions: ['open']}], rules);
  const fulfilled = new Set();
  const start = {...query, facts: {...facts, keys: 0, lit: new Set(), fulfilled}};
  assert.equal(planner.walkTo(start).state, 'blocked');
  fulfilled.add('open');
  const path = planner.walkTo(start);
  assert.equal(path.score, 12.5);
  path.route.pop();
  assert.deepEqual(planner.walkTo(start).route, planner.solve(start).walk.route);
  assert.equal(planner.walkTo({...start, to: 'ruins'}).score, .5);
  assert.equal(planner.walkTo({...start, budget: 1}).state, 'budget');
  assert.equal(planner.walkTo({...start, from: 'chest', to: 'gate'}).state, 'blocked');
  fulfilled.delete('open');
  assert.equal(planner.walkTo(start).state, 'blocked');
});

test('a preview never displaces or unlocks the current walk while browsing the same start', () => {
  let probes = 0;
  class Conditions extends Set {
    has(value) { probes++; return super.has(value); }
  }
  const planner = createPlanner([walk, {...last, conditions: ['open']}], null);
  const request = (fulfilled, from = 'gate') => planner.walkTo({
    ...query, from, facts: {...facts, keys: 0, lit: new Set(), fulfilled: new Conditions(fulfilled)},
  });
  assert.equal(request([]).state, 'blocked');
  assert.equal(request(['open', 'extra']).score, 12.5);
  assert.equal(probes, 2);
  for (let i = 0; i < 3; i++) {
    assert.equal(request([]).state, 'blocked');
    assert.equal(request(['extra', 'open']).score, 12.5);
  }
  assert.equal(probes, 2);
  assert.equal(request(['extra']).state, 'blocked');
  assert.equal(request([]).state, 'blocked');
  assert.equal(probes, 4);
  assert.equal(request(['open', 'extra'], 'ruins').score, 12);
  assert.equal(request([], 'ruins').state, 'blocked');
  assert.equal(probes, 6);
});

test('a displaced crossing shares the origin with gate previews without reusing a blocked walk', () => {
  let probes = 0;
  class Conditions extends Set {
    has(value) { probes++; return super.has(value); }
  }
  const planner = createPlanner([walk, {...last, conditions: ['open'], disabledBy: 'raised'}], null);
  const request = (...flags) => planner.walkTo({
    ...query, facts: {...facts, keys: 0, lit: new Set(), fulfilled: new Conditions(flags)},
  });
  function inspect() {
    assert.equal(request('raised').state, 'blocked');
    assert.equal(request('open', 'raised').state, 'blocked');
    assert.equal(request('open').score, 12.5);
  }
  inspect();
  const first = probes;
  assert.ok(first > 0);
  inspect();
  assert.equal(probes, first);
  assert.equal(request().state, 'blocked');
  const evicted = probes;
  assert.equal(request('raised').state, 'blocked');
  assert.ok(probes > evicted);
});

test('terrain-dependent walks require an explicit world and a verified forward binding', () => {
  const version = {snapshotId: 'test', rulesVersion: 'first'};
  const book = {schema: 1, ...version, routes: {ridge: ['gate', 'ruins', 52, 6]},
    pairs: {gate: {ruins: 'ridge'}}, crater: {ridge: ['detour', 74, 2]}};
  const api = graceNetwork(book, version, known, null);
  assert.equal(api.direct('ruins', 'gate'), undefined);
  assert.equal(api.direct('gate', 'ruins').state, 'terrain');
  assert.equal(api.direct('gate', 'ruins', 'crater').edge.id, 'detour');
  const plan = {...query, to: 'ruins'};
  assert.equal(api.solve(plan).walk.state, 'blocked');
  assert.equal(api.solve(plan, 'intact').walk.score, 52);
  assert.equal(api.solve(plan, 'crater').walk.score, 74);
  assert.equal(api.solve(plan, 'crater').travel.state, 'blocked');
  assert.equal(api.walkingOrigins('ruins', 1).costs.has('gate'), false);
  assert.deepEqual(api.walkingOrigins('ruins', 1, 'intact').costs.get('gate'), {meters: 52, transfers: 0});
  assert.deepEqual(api.walkingOrigins('ruins', 1, 'crater').costs.get('gate'), {meters: 74, transfers: 0});
  assert.throws(() => graceNetwork({...book, pairs: {}}, version, known, null));
  assert.throws(() => graceNetwork(book, version, known, {...version, rule: 'on', graces: [...known]}));
});

test('a gate and terrain on separate legs must both be satisfied in either search direction', () => {
  const version = {snapshotId: 'test', rulesVersion: facts.version};
  const flag = 'flag:1050390201';
  const opened = new Set([flag]);
  const book = {schema: 1, ...version, routes: {a: ['gate', 'ruins', 8, 1], b: ['ruins', 'church', 9, 2]},
    pairs: {gate: {ruins: 'a'}, ruins: {church: 'b'}}, crater: {b: ['pit', 6, 1]},
    restrictions: {gates: {a: [flag]}, terrain: {pickup: 'crater'}}};
  const api = graceNetwork(book, version, known, null);
  assert.equal(api.direct('gate', 'church'), undefined);
  assert.equal(api.inspect('gate', 'church', 50).state, 'locked');
  assert.equal(api.inspect('church', 'gate', 50).state, 'blocked');
  assert.deepEqual(api.inspect('gate', 'church', 50, undefined, opened).costs, {intact: 17, crater: 14});
  assert.deepEqual(api.inspect('gate', 'church', 50, undefined, opened, 'pickup').costs, {crater: 14});
  for (const [id, reverse, end] of [['gate', false, 'church'], ['church', true, 'gate']]) {
    const result = api.walkingRange(id, reverse, 50);
    assert.equal(result.costs.has(end), false);
    assert.equal(result.conditional.has(end), true);
    assert.equal(api.walkingRange(id, reverse, 50, 'crater', opened).costs.get(end).meters, 14);
    assert.equal(api.walkingRange(id, reverse, 50, 'intact', opened, 'pickup').costs.has(end), false);
  }
  assert.equal(api.inspect('gate', 'church', 1, 'intact', opened).state, 'budget');
  const bypass = graceNetwork({...book, routes: {...book.routes, road: ['gate', 'church', 30, 1]},
    pairs: {...book.pairs, gate: {...book.pairs.gate, church: 'road'}},
    crater: {...book.crater, road: ['detour', 35, 1]}}, version, known, null);
  assert.deepEqual(bypass.inspect('gate', 'church', 50).costs, {intact: 30, crater: 35});
  assert.throws(() => graceNetwork({...book, restrictions: {gates: {a: ['unknown']}, terrain: {}}}, version, known, null));
});

test('walking origins match forward walks, including indirect, one-way and isolated graces', () => {
  const version = {snapshotId: 'test', rulesVersion: facts.version};
  const ids = [...known, 'exit', 'island'];
  const book = {schema: 1, ...version, crater: {}, routes: {
    ridge: ['gate', 'ruins', 52, 6], lane: ['gate', 'church', 7, 0],
    steps: ['church', 'ruins', 12, 1], drop: ['ruins', 'exit', 3, 3],
  }, pairs: {gate: {ruins: 'ridge', church: 'lane'}, church: {ruins: 'steps'}, ruins: {exit: 'drop'}}};
  const api = graceNetwork(book, version, ids, {...version, rule: rules.rule, graces: ids,
    noDeparture: [], noArrival: []});
  const lit = new Set(ids);
  const result = api.walkingOrigins('ruins', 3);
  assert.equal(result.complete, true);
  assert.equal(result.examined, 3);
  assert.deepEqual(result.costs, new Map([
    ['ruins', {meters: 0, transfers: 0}],
    ['church', {meters: 12, transfers: 0}],
    ['gate', {meters: 19, transfers: 0}],
  ]));
  for (const to of ids) {
    const {costs} = api.walkingOrigins(to, query.budget);
    for (const from of ids) {
      const {walk} = api.solve({...query, facts: {...facts, lit}, from, to});
      assert.equal(costs.has(from), walk.state === 'available');
      if (costs.has(from)) assert.deepEqual(costs.get(from), {meters: walk.score, transfers: 0});
    }
  }
  assert.equal(api.walkingOrigins('ruins', 1).complete, false);
  assert.throws(() => api.walkingOrigins('missing', 1), /grace destination/);
  assert.throws(() => api.walkingOrigins('ruins', 0), /budget/);
  assert.throws(() => api.walkingOrigins('ruins', 1, 'unknown'), /terrain/);
});

test('a cheaper walk does not suppress a distinct transfer to the same chest', () => {
  const planner = createPlanner([walk, last], rules);
  const result = planner.solve(query);
  assert.equal(result.walk.score, 12.5);
  assert.equal(result.travel.score, 13);
  assert.deepEqual(result.travel.route.map(e => e.id), ['dynamic-fast-travel:gate:ruins', last.id]);
  assert.deepEqual(result.walk.route.map(e => e.id), [walk.id, last.id]);
  assert.equal(planner.solve({...query, budget: 1}).walk.state, 'budget');
  assert.equal(planner.solve({...query, from: 'chest', to: 'gate'}).walk.state, 'blocked');
});

test('every departure and landing uses both activation and complete region rules', () => {
  for (const [settings, progress, reason] of [
    [null, facts, 'rules'],
    [{...rules, noDeparture: null}, facts, 'rules'],
    [{...rules, version: 'unknown'}, facts, 'rules'],
    [{...rules, noDeparture: new Set(['gate'])}, facts, 'departure'],
    [{...rules, noArrival: new Set(['ruins'])}, facts, 'arrival'],
    [rules, {...facts, lit: new Set(['gate'])}, 'unlit-arrival'],
    [rules, {...facts, lit: new Set(['ruins'])}, 'unlit-departure'],
    [rules, {...facts, fulfilled: new Set()}, 'condition'],
  ]) {
    assert.equal(travelBlock(settings, progress, 'gate', 'ruins'), reason);
    const result = createPlanner([walk, last], settings).solve({...query, facts: progress});
    assert.equal(result.travel.state, 'blocked', reason);
    assert.equal(result.walk.state, 'available');
  }
  assert.equal(travelBlock(rules, facts, 'gate', 'gate'), 'same');
});

test('keep the key for the second seal and respect persistent gates', () => {
  const gates = [edge('gate', 'ruins', 1, {unlock: {id: 'early', keys: 1}}),
    edge('gate', 'valley', 2), edge('valley', 'ruins', 3),
    edge('ruins', 'chest', 4, {unlock: {id: 'late', keys: 1}})];
  const planner = createPlanner(gates, null);
  assert.equal(planner.solve(query).walk.score, 9);
  assert.equal(planner.solve({...query, facts: {...facts, keys: 0}}).walk.state, 'blocked');
  const opened = planner.solve({...query, facts: {...facts, fulfilled: new Set(['early'])}}).walk;
  assert.equal(opened.score, 5);
  assert.equal(opened.remainingKeys, 0);
  assert.deepEqual(opened.opened, ['late']);
});

test('an invalid detour cannot be displayed or hide a longer legal approach', () => {
  const edges = [edge('church', 'gate', 0), edge('gate', 'chest', 2)];
  const short = createPlanner(edges, rules).solve(query);
  assert.equal(short.travel.state, 'blocked');
  const alternate = createPlanner([...edges, edge('ruins', 'chest', 9)], rules).solve(query);
  assert.equal(alternate.travel.score, 10);
  assert.equal(alternate.walk.score, 2);
  const limited = createPlanner(edges, rules).solve({...query, budget: short.examined - 1});
  assert.equal(limited.travel.state, 'budget');
});

test('a fully lit map shares transfer expansions without dropping a blocked departure', () => {
  const lit = new Set(Array.from({length: 610}, (_, i) => 'site-' + i));
  const settings = {...rules, graces: lit, noDeparture: new Set(['site-0']), noArrival: new Set(['site-9'])};
  const access = {...query, facts: {...facts, lit}, from: 'site-0', to: 'site-8'};
  const planner = createPlanner([edge('site-0', 'site-2', 50)], settings);
  const sweep = planner.approaches(access);
  assert.equal(sweep.complete, true);
  assert.equal(sweep.costs.size, 609);
  assert.equal(sweep.costs.has('site-9'), false);
  assert.deepEqual(sweep.costs.get('site-8'), {meters: 50, transfers: 1});
  assert.equal(planner.solve(access).travel.score, 51);
  assert.equal(planner.solve({...access, to: 'site-9'}).travel.state, 'blocked');
});

test('reference stops preserve direction, terrain and locks without inventing walking distance', () => {
  const version = {snapshotId: 'test', rulesVersion: facts.version};
  const flag = 'flag:1050390201';
  const book = {schema: 1, ...version, routes: {lane: ['gate', 'ruins', 30, 1]},
    pairs: {gate: {ruins: 'lane'}}, crater: {lane: ['alternate', 45, 2]},
    restrictions: {gates: {lane: [flag]}, terrain: {}},
    waypoints: {nodes: {fork: 'Lower trail'}, edges: [['ruins', 'fork'], ['fork', 'church']]}};
  const api = graceNetwork(book, version, known, null);
  const unlocked = new Set([flag]);
  const partial = api.inspect('gate', 'church', 50, 'intact');
  assert.equal(partial.state, 'blocked');
  assert.equal(partial.meters, undefined);
  assert.equal(partial.waypoints[0].walk, 'ruins');
  assert.equal(partial.waypoints[0].requires.length, 1);
  assert.deepEqual(partial.waypoints.slice(1), [{id: 'ruins'}, {id: 'fork', name: 'Lower trail'}, {id: 'church'}]);
  assert.equal(api.walkingRange('gate', false, 50, 'intact').costs.has('ruins'), false);
  assert.equal(api.inspect('gate', 'church', 50, undefined, unlocked).waypoints, undefined);
  const hint = api.inspect('gate', 'church', 50, 'crater', unlocked);
  assert.equal(hint.state, 'blocked');
  assert.equal(hint.meters, undefined);
  assert.deepEqual(hint.waypoints, [{id: 'gate', walk: 'ruins'}, {id: 'ruins'}, {id: 'fork', name: 'Lower trail'}, {id: 'church'}]);
  assert.equal(api.inspect('church', 'ruins', 50).waypoints, undefined);
  assert.equal(api.walkingOrigins('church', 50, 'crater', unlocked).costs.size, 1);
  assert.equal(api.inspect('gate', 'ruins', 50, 'crater', unlocked).meters, 45);
  for (const pair of [['gate', 'ruins'], ['ruins', 'unknown'], ['ruins', 'ruins'], ['ruins']])
    assert.throws(() => graceNetwork({...book, waypoints: {nodes: {}, edges: [pair]}}, version, known, null));
});

test('a sealed route keeps its gates alongside a usable one-way detour', () => {
  const version = {snapshotId: 'test', rulesVersion: facts.version};
  const flag = 'flag:1050390201';
  const book = {schema: 1, ...version, routes: {
    lane: ['gate', 'ruins', 30, 1], castle: ['gate', 'church', 10, 1]},
    pairs: {gate: {ruins: 'lane', church: 'castle'}}, crater: {},
    restrictions: {gates: {castle: [flag]}, terrain: {}},
    waypoints: {nodes: {fork: 'Path'}, edges: [], directions: [
      ['ruins', 'fork', 'Walk downhill', []], ['fork', 'church', 'Over the bridge', []],
      ['ruins', 'church', 'Cross the river', ['Lower the water first']]]}};
  const api = graceNetwork(book, version, known, null);
  const result = api.inspect('gate', 'church', 100);
  assert.equal(result.state, 'locked');
  assert.deepEqual(result.gates, [flag]);
  assert.deepEqual(result.waypoints.map(p => p.id), ['gate', 'ruins', 'fork', 'church']);
  assert.equal(result.waypoints[0].walk, 'ruins');
  assert.equal(result.meters, undefined);
  assert.equal(api.walkingRange('gate', false, 100).costs.has('church'), false);
  assert.equal(api.inspect('church', 'gate', 100).waypoints, undefined);
  const confirmed = api.inspect('gate', 'church', 100, undefined, new Set([flag]));
  assert.equal(confirmed.meters, 10);
  assert.equal(confirmed.waypoints, undefined);
  book.waypoints.directions.shift();
  const sealed = graceNetwork(book, version, known, null);
  assert.equal(sealed.inspect('gate', 'church', 100).waypoints, undefined);
});

test('every registered passage requires its own confirmation', () => {
  const version = {snapshotId: 'test', rulesVersion: 'guide'};
  const flags = gateIds();
  for (const key of flags) {
    const book = {schema: 1, ...version, routes: {passage: ['gate', 'exit', 10, 1]},
      pairs: {gate: {exit: 'passage'}}, crater: {},
      restrictions: {gates: {passage: [key]}, terrain: {}}};
    const api = graceNetwork(book, version, ['gate', 'exit'], null);
    const opened = new Set(flags.filter(value => value !== key));
    const inspect = () => api.inspect('gate', 'exit', 100, undefined, opened);
    assert.deepEqual(inspect(), {state: 'locked', gates: [key]});
    opened.add(key);
    assert.equal(inspect().meters, 10);
    assert.equal(api.inspect('exit', 'gate', 100, undefined, opened).state, 'blocked');
  }
});

test('a spur belongs to the full trip endpoint, never an intermediate grace or pickup', () => {
  const version = {snapshotId: 'test', rulesVersion: facts.version};
  const low = {routeId: 'walk-low', part: 0, point: 1, anchor: 'fork', landmark: 'Junction'};
  const high = {...low, routeId: 'walk-high', landmark: 'Cliff', join: true};
  const spur = {...low, throughText: 'Stay on the main road.'};
  const rows = [
    ['ruins', 'church', 'Walk to the fork.', [], {before: spur, after: high}],
    ['church', 'ruins', 'Leave the fork.', [], {before: high, after: spur}],
  ];
  const make = () => graceNetwork({schema: 1, ...version, crater: {},
    pairs: {gate: {ruins: 'out'}, ruins: {gate: 'back'}},
    routes: {out: ['gate', 'ruins', 30, 1], back: ['ruins', 'gate', 30, 1]},
    waypoints: {nodes: {}, edges: [], directions: rows}}, version, known, null);
  const api = make();
  const route = (from, to, pickup, ends) => api.inspect(from, to, 100, undefined, new Set(), pickup, ends)
    .waypoints.find(point => point.directions);
  for (const step of [route('gate', 'church'), route('ruins', 'church', undefined, {from: 'site', to: 'church'})]) {
    assert.equal(step.directions, spur.throughText);
    assert.deepEqual(step.trails, {after: high});
  }
  for (const step of [route('church', 'gate'), route('church', 'ruins', 'walk-pickup')]) {
    assert.equal(step.directions, spur.throughText);
    assert.deepEqual(step.trails, {before: high});
  }
  assert.deepEqual(route('ruins', 'church').trails, {before: low, after: high});
  assert.deepEqual(route('church', 'ruins').trails, {before: high, after: low});
  assert.equal(route('church', 'ruins').directions, 'Leave the fork.');
  assert.equal(route('gate', 'church').directions, spur.throughText);
  rows[0][4] = {before: spur, after: spur};
  assert.throws(make, /ambiguous through directions/);
  rows[0][4] = {before: {...spur, throughText: ' '}};
  assert.throws(make, /trail endpoint/);
  for (const trail of [{...spur, join: true}, {...high, join: 1}, {...high, part: 1}]) {
    rows[0][4] = {before: trail};
    assert.throws(make, /trail endpoint/);
  }
});

test('guided previews expose both locks without recording them or changing the reachable set', () => {
  const version = {snapshotId: 'test', rulesVersion: 'guide'};
  const flags = ['flag:1034500737', 'flag:1045520800'];
  const book = {schema: 1, ...version, routes: {exit: ['tower', 'slope', 8, 1], enter: ['bridge', 'wall', 3, 1]},
    pairs: {tower: {slope: 'exit'}, bridge: {wall: 'enter'}}, crater: {},
    restrictions: {gates: {exit: [flags[0]], enter: [flags[1]]}, terrain: {}},
    waypoints: {nodes: {}, edges: [], directions: [['slope', 'bridge', 'Take the lift.', ['Bring both halves.']]]}};
  const ids = ['tower', 'slope', 'bridge', 'wall'];
  const api = graceNetwork(book, version, ids, null);
  const opened = new Set();
  const inspect = () => api.inspect('tower', 'wall', 100, undefined, opened);
  const first = inspect();
  assert.equal(first.state, 'blocked');
  assert.equal(first.meters, undefined);
  assert.equal(first.legs, undefined);
  assert.deepEqual(first.waypoints.map(p => p.id), ids);
  assert.match(first.waypoints[0].requires[0], /菈妮魔法师塔/);
  assert.deepEqual(first.waypoints[1].requires, ['Bring both halves.']);
  assert.match(first.waypoints[2].requires[0], /龙装大树守卫/);
  assert.equal(opened.size, 0);
  assert.equal(api.walkingRange('tower', false, 100).costs.size, 1);
  // Both pickers must keep each conditional guide separate from measured and open journeys.
  // 选择起点或终点时，都要把待确认的分段预览与实线路线和已开放的行程区分开。
  const options = {...query, facts: {...facts, keys: 0, fulfilled: opened, lit: new Set()}};
  for (const reverse of [false, true]) {
    const [start, end, stop] = reverse ? ['wall', 'tower', 'bridge'] : ['tower', 'wall', 'slope'];
    const result = api.range(start, reverse, options);
    assert(result.complete && result.guidedPreview.has(end));
    assert(!result.guided.has(end) && !result.costs.has(end) && !result.conditional.has(end));
    assert(result.conditional.has(stop) && !result.guidedPreview.has(stop));
    assert.equal(api.range(end, reverse, options).guidedPreview.size, 0);
    assert.equal(api.range(start, reverse, {...options, budget: 1}).complete, false);
    assert.equal(api.range(start, reverse, options, undefined, 'exit').guidedPreview.size, 0);
  }
  assert.equal(opened.size, 0);
  assert.equal(api.inspect('wall', 'tower', 100).waypoints, undefined);
  assert.equal(api.inspect('tower', 'slope', 100).state, 'locked');
  opened.add(flags[0]);
  assert.equal(inspect().waypoints[0].requires, undefined);
  assert.deepEqual(inspect().waypoints[2], first.waypoints[2]);
  opened.add(flags[1]);
  assert.equal(inspect().waypoints[2].requires, undefined);
  assert(api.range('tower', false, options).guided.has('wall'));
  assert(!api.range('wall', true, options).guidedPreview.has('tower'));
  assert.equal(inspect().state, 'blocked');
  opened.clear();
  assert.deepEqual(inspect(), first);
});

test('a written approach to a terrain fork stays guided in both pickers and has no measured total', () => {
  const version = {snapshotId: 'test', rulesVersion: facts.version};
  const flag = 'flag:1050390201';
  const book = {schema: 1, ...version, routes: {road: ['fork', 'fort', 12, 1]},
    pairs: {fork: {fort: 'road'}}, crater: {road: ['rim', 18, 2]},
    restrictions: {gates: {rim: [flag]}, terrain: {medal: 'crater'}},
    waypoints: {nodes: {}, edges: [['gap', 'fork']], directions: [['gate', 'fork', 'Turn east.', []]]}};
  const api = graceNetwork(book, version, ['gate', 'gap', 'fork', 'fort'], null);
  const query = {budget: 100, preference: 'balanced', facts: {...facts, fulfilled: new Set()}};
  const preview = api.inspect('gate', 'fort', 100);
  assert.deepEqual(preview, {state: 'terrain', guided: true, costs: {intact: null, crater: null}});
  for (const reverse of [false, true]) {
    const [start, end] = reverse ? ['fort', 'gate'] : ['gate', 'fort'];
    const range = api.range(start, reverse, query);
    assert(range.complete && range.guidedPreview.has(end));
    assert(!range.guided.has(end) && !range.costs.has(end) && !range.conditional.has(end));
    assert(!api.range(end, reverse, query).guidedPreview.has(start));
    assert(!api.range(start, reverse, {...query, budget: 1}).complete);
  }
  assert.equal(api.inspect('fort', 'gate', 100).state, 'blocked');
  assert.equal(api.inspect('gap', 'fort', 100).state, 'blocked');
  assert(!api.range('fort', true, query).guidedPreview.has('gap'));
  const steps = world => api.inspect('gate', 'fort', 100, world).waypoints;
  assert.equal(steps('intact')[0].directions, 'Turn east.');
  assert.equal(steps('intact')[1].requires, undefined);
  assert.equal(steps('crater')[1].requires.length, 1);
  assert.deepEqual(api.inspect('gate', 'fort', 100, undefined, new Set(), 'medal').costs, {crater: null});
  assert(api.range('fort', true, query, undefined, 'medal').guidedPreview.has('gate'));
  assert.equal(query.facts.fulfilled.size, 0);
});

test('a permanent switch retires a crossing in both pickers and preserves confirmed progress in previews', () => {
  const version = {snapshotId: 'test', rulesVersion: 'guide'};
  const flag = 'flag:21010500', claim = 'reward', door = 'flag:1045520800';
  const rule = {flag, claim, before: [['lower', 'upper']], after: [['upper', 'lower'], ['upper', 'roof']]};
  const directions = [
    ['lower', 'upper', 'Climb up.', ['Before lifting.']],
    ['upper', 'lower', 'Jump down.', ['After lifting.']],
    ['upper', 'roof', 'Take the beam.', ['After lifting.']],
  ];
  const ids = ['lower', 'upper', 'roof', 'exit', 'side'];
  const make = (switches = [rule]) => graceNetwork({schema: 1, ...version, crater: {},
    routes: {door: ['upper', 'exit', 12, 1]}, pairs: {upper: {exit: 'door'}},
    restrictions: {gates: {door: [door]}, terrain: {}},
    waypoints: {nodes: {}, edges: [['lower', 'upper']], directions, switches}}, version, ids, null);
  const api = make();
  assert.deepEqual(api.switches, [{flag, claim}]);
  const opened = new Set();
  const options = {...query, facts: {...facts, keys: 0, fulfilled: opened, lit: new Set()}};
  const inspect = (a, b) => api.inspect(a, b, 100, undefined, opened);
  const before = inspect('lower', 'upper');
  assert.deepEqual(before.waypoints[0].switch, {flag, claim, active: false, after: false});
  assert.deepEqual(before.waypoints[0].requires, ['Before lifting.']);
  for (const active of [false, true]) {
    if (active) opened.add(flag);
    for (const end of ['lower', 'roof']) {
      const point = inspect('upper', end).waypoints[0];
      assert.deepEqual(point.switch, {flag, claim, active, after: true});
      assert.deepEqual(point.requires, active ? [] : ['After lifting.']);
    }
    for (const reverse of [false, true]) {
      const [start, end] = reverse ? ['upper', 'lower'] : ['lower', 'upper'];
      const range = api.range(start, reverse, options);
      assert.equal(range.guided.has(end), !active);
      assert(!range.guidedPreview.has(end));
      const [a, b] = reverse ? ['exit', 'lower'] : ['lower', 'exit'];
      assert.equal(api.range(a, reverse, options).guidedPreview.has(b), !active);
    }
  }
  for (const end of ['upper', 'exit']) {
    const route = inspect('lower', end);
    assert.equal(route.waypoints, undefined);
    assert.deepEqual(route.blockedBy, {flag, claim, active: true, after: false, from: 'lower', to: 'upper'});
  }
  assert.equal(inspect('lower', 'side').blockedBy, undefined);
  assert.deepEqual([...opened], [flag]);
  opened.clear();
  assert.deepEqual(inspect('lower', 'upper'), before);
  assert.throws(() => make([{...rule, flag: 'unknown'}]), /direction switch/);
  assert.throws(() => make([{...rule, after: rule.before}]), /switch requirement/);
  assert.throws(() => make([{...rule, before: [['side', 'upper']]}]), /switch requirement/);
  directions.push(['lower', 'side', 'Go around.', []], ['side', 'upper', 'Take the stairs.', []]);
  const alternate = make().inspect('lower', 'upper', 100, undefined, new Set([flag]));
  assert.deepEqual(alternate.waypoints.map(point => point.id), ['lower', 'side', 'upper']);
  assert.equal(alternate.blockedBy, undefined);
});

test('a place-only gap keeps both sides of a locked crossing visible without displacing an open guide', () => {
  const version = {snapshotId: 'test', rulesVersion: 'guide'};
  const flag = 'flag:1045520800';
  const book = {schema: 1, ...version, routes: {door: ['gate', 'wall', 9, 1]},
    pairs: {gate: {wall: 'door'}}, crater: {}, restrictions: {gates: {door: [flag]}, terrain: {}},
    waypoints: {nodes: {}, edges: [['wall', 'slope']],
      directions: [['slope', 'end', 'Follow the cliff.', []]]}};
  const ids = ['gate', 'wall', 'slope', 'end'];
  const inspect = () => graceNetwork(book, version, ids, null).inspect('gate', 'end', 100);
  const result = inspect();
  assert.equal(result.state, 'blocked');
  assert.deepEqual(result.waypoints.map(p => p.id), ids);
  assert.match(result.waypoints[0].requires[0], /龙装大树守卫/);
  assert.deepEqual(result.waypoints[1], {id: 'wall'});
  assert.equal(result.waypoints[2].directions, 'Follow the cliff.');
  const api = graceNetwork(book, version, ids, null);
  assert(!api.range('gate', false, query).guidedPreview.has('end'));
  assert(!api.range('end', true, query).guidedPreview.has('gate'));
  book.waypoints.edges = [['wall', 'slope'], ['gate', 'slope']];
  assert.deepEqual(inspect().waypoints.map(p => p.id), ['gate', 'slope', 'end']);
});

test('a lift joins onward walks, but an unmeasured crossing keeps its direction and conditions', () => {
  const version = {snapshotId: 'test', rulesVersion: 'guide'};
  const book = {schema: 1, ...version, routes: {lift: ['gate', 'hill', 122, 10]},
    pairs: {gate: {hill: 'lift'}}, crater: {}, waypoints: {nodes: {}, edges: [['gate', 'ruins']],
      directions: [['hill', 'ruins', 'Cross the bridge.', ['Open the gate.']]]}};
  const api = graceNetwork(book, version, ['gate', 'hill', 'ruins'], null);
  assert.equal(api.inspect('gate', 'hill', 100).meters, 122);
  const trip = api.inspect('gate', 'ruins', 100);
  assert.equal(trip.meters, undefined);
  assert.deepEqual(trip.waypoints, [{id: 'gate', walk: 'hill'},
    {id: 'hill', directions: 'Cross the bridge.', requires: ['Open the gate.']}, {id: 'ruins'}]);
  assert.equal(api.inspect('ruins', 'gate', 100).waypoints, undefined);
  assert(api.range('ruins', true, query).guided.has('gate'));
  assert(!api.range('ruins', false, query).guided.has('gate'));
});

test('preview reuses lit intermediates in both directions without changing progress', () => {
  const version = {snapshotId: 'test', rulesVersion: 'guide'};
  const ids = ['gate', 'tower', 'bridge', 'lake'];
  const book = {schema: 1, ...version, crater: {}, pairs: {gate: {tower: 'out'}, bridge: {lake: 'in'}},
    routes: {out: ['gate', 'tower', 610, 0], in: ['bridge', 'lake', 193, 0]}};
  const policy = {...version, rule: 'allowed', graces: ids, noDeparture: ['bridge'], noArrival: ['tower']};
  const api = graceNetwork(book, version, ids, policy);
  const start = {...query, to: 'lake', facts: {...facts, fulfilled: new Set(), lit: new Set(['tower', 'bridge'])}};
  assert.deepEqual(api.preview(start), {origin: 'gate', from: 'tower', to: 'bridge',
    allowed: false, missing: [], before: 610, after: 193});
  for (const reverse of [true, false]) {
    const range = api.range(reverse ? 'lake' : 'gate', reverse, start);
    assert.deepEqual(range.transfers.get(reverse ? 'gate' : 'lake'), {meters: 803, transfers: 1});
    assert.equal(range.allowed, false);
    assert.equal(api.range(reverse ? 'gate' : 'lake', reverse, start).transfers.size, 0);
  }
  assert.equal(api.preview({...start, budget: 1}), undefined);
  assert.equal(start.facts.fulfilled.size, 0);
  assert.deepEqual([...start.facts.lit], ['tower', 'bridge']);
  start.facts.lit.delete('tower');
  assert.deepEqual(api.preview(start).missing, ['gate']);
  start.facts.lit.clear();
  assert.deepEqual(api.preview(start).missing, ['gate', 'lake']);
});

test('one sweep uses the same gates, walking distance and transfer eligibility as point planning', () => {
  const planner = createPlanner([last, edge('gate', 'ruins', 10), edge('gate', 'locked', 1, {
    unlock: {id: 'seal', keys: 2},
  })], rules);
  const result = planner.approaches(query);
  assert(result.complete);
  assert.equal(result.costs.has('locked'), false);
  assert.deepEqual(result.costs.get('chest'), {meters: 12, transfers: 1});
  assert.equal(planner.solve(query).travel.score, 13);
  const none = {...facts, lit: new Set(['gate'])};
  assert.deepEqual(planner.approaches({...query, facts: none}).costs.get('chest'), {meters: 22, transfers: 0});
  assert.equal(planner.approaches({...query, budget: 1}).complete, false);
});

test('forbidden branches, invalid weights, risk and ties', () => {
  const north = edge('gate', 'north', 4);
  const south = edge('gate', 'south', 4);
  const options = [north, south, edge('north', 'chest', 3), edge('south', 'chest', 3),
    edge('gate', 'cave', 0, {conditions: ['unlocked']}), edge('cave', 'chest', 0),
    edge('gate', 'chest', 3, {risk: 4})];
  for (const list of [options, [...options].reverse()]) {
    const plan = createPlanner(list, null);
    assert.equal(plan.solve(query).walk.route[0].id, north.id);
    assert.equal(plan.solve({...query, preference: 'fast'}).walk.route[0].to, 'chest');
  }
  for (const value of [Infinity, NaN, -1]) assert.throws(() => createPlanner([edge('a', 'b', value)], null));
  assert.throws(() => createPlanner([north, north], null));
});

test('A mounted return shares the solo gate without adding walking distance / 骑乘返程受联机雾墙限制且不计入步行', () => {
  const version = {snapshotId: 'test', rulesVersion: facts.version};
  const solo = 'session:solo-play';
  const before = {routeId: 'bank', part: 0, point: 2, anchor: 'a', landmark: '河岸'};
  const after = {routeId: 'wing', part: 0, point: 1, anchor: 'b', landmark: '翼面'};
  const back = ['ruins', 'gate', '向东二段跳', ['请先结束多人联机。', '须骑灵马。'], {before, after}];
  const book = {schema: 1, ...version, routes: {drop: ['gate', 'ruins', 40, 5]}, pairs: {gate: {ruins: 'drop'}},
    crater: {}, restrictions: {gates: {drop: [solo]}, terrain: {}},
    waypoints: {nodes: {}, edges: [], directions: [back]}};
  const api = graceNetwork(book, version, known, null);
  for (const active of [false, true]) {
    const fulfilled = new Set(active ? [solo] : []);
    const search = {budget: 50, preference: 'balanced', facts: {...facts, fulfilled}};
    const forward = api.inspect('gate', 'ruins', 50, undefined, fulfilled);
    const returnTrip = api.inspect('ruins', 'gate', 50, undefined, fulfilled);
    assert.equal(forward.state, active ? 'available' : 'locked');
    assert.equal(returnTrip.state, 'blocked');
    assert.equal(returnTrip.meters, undefined);
    assert.deepEqual(returnTrip.waypoints[0].requires, back[3]);
    assert.equal(api.walkingOrigins('gate', 50, undefined, fulfilled).costs.has('ruins'), false);
    for (const [from, to, reverse] of [['ruins', 'gate', false], ['gate', 'ruins', true]]) {
      const sweep = api.range(from, reverse, search);
      assert.equal(sweep.guided.has(to), active);
      assert.equal(sweep.guidedPreview.has(to), !active);
    }
  }
  for (const change of [
    b => b.waypoints.directions[0][3].shift(),
    b => delete b.waypoints.directions[0][4].after,
    b => b.restrictions.gates.drop.push('flag:1050390201'),
  ]) {
    const broken = structuredClone(book);
    change(broken);
    assert.throws(() => graceNetwork(broken, version, known, null), /conditional return directions/);
  }
});
