import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {gateIds, graceNetwork, openFootpaths, selectedFootpaths, readTrack, trailStop} = await import(program('core/dist/journey/index.js'));

const version = {snapshotId: 'b'.repeat(64), rulesVersion: 'test'};
const named = (id, kind) => ({id, kind, name: id, aliases: [], en: ''});
const position = {layer: 'M00', point: [1, 1]};
const [seal] = gateIds();
const none = new Set();

function sample() {
  const sites = [];
  const routes = new Map();
  function place(siteId, origin, points, {depart = true, floor = 'valley', level = 'walk'} = {}) {
    const routeId = level === 'here' ? null : 'route-' + siteId;
    const access = {origin, routeId, meters: routeId ? 20 : 0, level};
    sites.push({siteId, claimId: 'claim-' + siteId, name: siteId, area: origin, position, access});
    if (level !== 'walk') return;
    const evidence = {routeId, canDepart: depart, links: [],
      parts: [{floor, anchors: points.map(([x]) => 'mark-' + x), reverse: true}]};
    routes.set(routeId, {trace: {id: routeId, parts: [{points}]}, evidence});
  }
  const catalog = {format: 1, audience: 'internal', ...version, withdrawn: {},
    graces: ['tower', 'bridge'].map(id => ({...named(id, 'grace'), position, area: 'valley'})),
    items: [named('stone', 'item')], sources: [{sourceId: 'rock', items: ['stone'], method: '拾取',
      title: '石头', action: '拾取', finish: '领取', requirements: [], sites, taskClaimId: null}]};
  const book = {schema: 1, ...version, pairs: {tower: {bridge: 'ladder'}}, crater: {},
    routes: {ladder: ['tower', 'bridge', 15, 2]}, restrictions: {gates: {ladder: [seal]}, terrain: {}}};
  const edition = {version, audience: 'internal',
    registry: async name => ({catalog, 'grace-walks': book})[name],
    routeOrder: ids => [...ids], route: async id => routes.get(id).trace,
    connection: async id => routes.get(id).evidence};
  return {place, book, edition, routes};
}

test('one walk traverses two separate junctions and retains directed, expandable spans', async () => {
  const {place, edition} = sample();
  const start = [0, 0, 0], fork = [9, 0, 0], bend = [11, 0, 0];
  place('shield', 'tower', [start, fork, [9, 0, 1]]);
  place('wood', 'tower', [start, fork, [10, 0, 0], bend, [12, 0, 0]]);
  place('seed', 'tower', [start, bend, [11, 0, 1]]);
  const net = await openFootpaths(edition, 'M00');
  const route = net.walk('shield', 'seed', none);
  assert.equal(route.meters, 4);
  assert.deepEqual(route.roads.filter(r => r.segment).map(({segment: s}) =>
    [s.routeId, s.first, s.last]), [['route-shield', 2, 1], ['route-wood', 1, 3], ['route-seed', 1, 2]]);
  assert.equal(net.walk('seed', 'shield', none).meters, 4);
  assert.equal(net.walk('tower', 'shield', none).meters, 10);
});

test('a shared pixel, floor name or landing cannot bypass a gate or grant a return', async () => {
  const {place, edition, book} = sample();
  const line = [[0, 0, 0], [2, 0, 0]];
  place('a', 'tower', line);
  place('ceiling', 'tower', line, {floor: 'cave'});
  place('upper', 'tower', [[0, 0, 0], [2, 0, 1]]);
  place('b', 'bridge', line);
  place('buried', 'tower', line);
  book.restrictions.terrain['route-buried'] = 'crater';
  place('here', 'bridge', [], {level: 'here'});
  place('note', 'tower', [], {level: 'recorded'});
  place('end', 'tower', line, {depart: false});
  const net = await openFootpaths(edition, 'M00');
  const opened = new Set([seal]);
  assert.equal(net.walk('a', 'ceiling', none).meters, 4);
  assert.ok(net.walk('a', 'upper', none).meters > 4);
  assert.equal(net.walk('a', 'end', none).meters, 0);
  assert.equal(net.walk('end', 'a', none).state, 'blocked');
  assert.equal(net.walk('a', 'b', none).state, 'blocked');
  assert.equal(net.walk('a', 'b', opened).meters, 19);
  assert.equal(net.walk('a', 'here', opened).meters, 17);
  assert.equal(net.walk('a', 'b', none).state, 'blocked');
  assert.equal(net.walk('b', 'a', opened).state, 'blocked');
  for (const id of ['note', 'buried']) assert.equal(net.walk('a', id, opened).state, 'missing');
  const crater = await openFootpaths(edition, 'M00', 'crater');
  assert.equal(crater.walk('tower', 'buried', opened).meters, 2);
});

test('a drop permits leaving the landing but blocks walking back up', async () => {
  const {place, edition, routes} = sample();
  place('ledge', 'tower', [[0, 0, 0], [2, 0, 0]]);
  const {trace, evidence} = routes.get('route-ledge');
  trace.parts.push({points: [[2, -5, 0], [4, -5, 0]]});
  evidence.parts.push({floor: 'lower', anchors: ['low', null], reverse: true});
  evidence.links.push({kind: 'native_transfer', forward: true, reverse: false, rise: -5, meters: 0});
  const net = await openFootpaths(edition, 'M00');
  assert.equal(net.walk('tower', 'ledge', none).meters, 4);
  assert.equal(net.walk('ledge', 'tower', none).state, 'blocked');
  evidence.links[0].forward = false;
  await assert.rejects(openFootpaths(edition, 'M00'), /incomplete pickup/);
});

test('junction identities survive repacking and insertion of unrelated routes', async () => {
  const {place, edition} = sample();
  const start = [0, 0, 0], fork = [3, 0, 0];
  place('seed', 'tower', [start, fork, [3, 0, 4]]);
  place('sword', 'tower', [start, fork, [7, 0, 0]]);
  const path = async () => (await openFootpaths(edition, 'M00')).walk('seed', 'sword', none).roads;
  const before = await path();
  assert(before.some(e => e.segment));
  place('ring', 'bridge', [start, [5, 0, 0]]);
  edition.routeOrder = ids => [...ids].reverse();
  assert.deepEqual(await path(), before);
});

test('a one-sided door protects just its crossing, including inside a compressed span', async () => {
  const {place, edition, book} = sample();
  const hall = [[0, 0, 0], [2, 0, 0], [4, 0, 0], [6, 0, 0]];
  place('entry', 'tower', [hall[0], hall[1], [2, 0, 1]]);
  place('fern', 'tower', [...hall, [6, 0, 1]]);
  place('lily', 'tower', [...hall, [6, 0, 2]]);
  const door = 'flag:20018540';
  book.restrictions.thresholds = {};
  for (const id of ['route-fern', 'route-lily']) {
    book.restrictions.gates[id] = [door];
    book.restrictions.thresholds[id] = [[door, 1, 2]];
  }
  const net = await openFootpaths(edition, 'M00');
  assert.equal(net.walk('tower', 'entry', none).meters, 3);
  assert.equal(net.walk('entry', 'fern', none).state, 'blocked');
  assert.equal(net.walk('tower', 'lily', none).state, 'blocked');
  assert.equal(net.walk('fern', 'lily', none).meters, 3);
  assert.equal(net.walk('lily', 'tower', none).meters, 8);
  assert.equal(net.walk('entry', 'fern', new Set([door])).meters, 6);
  book.restrictions.thresholds['route-fern'] = [[door, 4, 5]];
  await assert.rejects(openFootpaths(edition, 'M00'), /threshold outside track/);
  book.restrictions.thresholds['route-fern'] = [[door, 1, 3]];
  await assert.rejects(openFootpaths(edition, 'M00'), /threshold direction/);
});

test('a surveyed turn cannot cross a one-way descent in reverse or borrow a different anchor', async () => {
  const {place, edition, routes} = sample();
  place('fern', 'tower', [[0, 0, 0], [3, 0, 0]]);
  const id = 'route-fern';
  const {trace, evidence} = routes.get(id);
  trace.parts.push({points: [[3, -5, 0], [6, -5, 0]]});
  evidence.parts.push({floor: 'lower', anchors: ['land', 'bend'], reverse: true});
  evidence.links.push({kind: 'drop', forward: true, reverse: false, rise: -5, meters: 0});
  const track = await readTrack(edition, id, 'tower');
  const bend = {part: 1, point: 1, anchor: 'bend'};
  assert.equal(trailStop(track, bend, false).distance, 6);
  assert.equal(trailStop(track, {part: 0, point: 1, anchor: 'mark-3'}, true).distance, 3);
  assert.throws(() => trailStop(track, bend, true), /trail return/);
  assert.throws(() => trailStop(track, {...bend, anchor: 'land'}, false), /trail anchor/);
  evidence.links[0].forward = false;
  assert.throws(() => trailStop(track, bend, false), /trail crossing/);
  evidence.canDepart = false;
  assert.throws(() => trailStop(track, {part: 0, point: 1, anchor: 'mark-3'}, true), /trail departure/);
});

test('a selected pickup keeps the hall key and the return latch on opposite sides', async () => {
  const {place, edition, book} = sample();
  const first = [0, 0, 0], door = [3, 0, 0];
  place('key', 'tower', [first, door, [3, 0, 1]]);
  place('room', 'tower', [first, door, [12, 0, 0]]);
  place('island', 'bridge', [first, [5, 0, 0]]);
  const hall = 'manor:drawing-room-access', latch = 'flag:16008552';
  book.restrictions.gates['route-room'] = [hall];
  book.restrictions.thresholds = {'route-room': [[hall, 1, 2], [latch, 2, 1]]};
  const catalog = await edition.registry('catalog');
  const graces = catalog.graces;
  const network = graceNetwork(book, version, graces.map(g => g.id), null);
  const sites = catalog.sources[0].sites.slice(0, 2);
  const {walk, tracks} = await selectedFootpaths(edition, network, {layer: 'M00', graces, sites});
  assert.deepEqual([...tracks.keys()], ['route-key', 'route-room']);
  assert.equal(walk('island', 'key', none).state, 'missing');
  assert.equal(walk('tower', 'key', none).meters, 4);
  assert.equal(walk('key', 'room', new Set([latch])).state, 'blocked');
  assert.equal(walk('room', 'key', new Set([hall])).state, 'blocked');
  const full = await openFootpaths(edition, 'M00');
  for (const [from, to, condition] of [['room', 'key', latch], ['key', 'room', hall]]) {
    const permission = new Set([condition]);
    assert.equal(walk(from, to, permission).meters, 10);
    assert.deepEqual(walk(from, to, permission), full.walk(from, to, permission));
    assert.equal(walk(from, to, none).state, 'blocked');
  }
});

async function approach(change = () => {}) {
  const {place, edition, book, routes} = sample();
  const start = [0, 0, 0], fork = [2, 0, 0];
  place('seed', 'tower', [start, fork, [3, 0, 0]]);
  place('path', 'tower', [start, fork, [4, 0, 0]]);
  for (const {trace} of routes.values()) trace.guide = {steps: [[0]]};
  change(routes.get('route-path'), book);
  const {graces, sources} = await edition.registry('catalog');
  const network = graceNetwork(book, version, graces.map(g => g.id), null);
  const sites = sources[0].sites.slice(0, 1);
  const paths = await selectedFootpaths(edition, network, {layer: 'M00', graces, sites});
  const ref = {routeId: 'route-path', part: 0, point: 2, anchor: 'mark-4', landmark: '坡脚', join: true};
  const before = paths.walk('seed', 'tower', none).roads, after = paths.walk('tower', 'seed', none).roads;
  return {...paths, before, after, ref};
}

test('a reviewed landmark joins both ends of a pickup at the last shared approach anchor', async () => {
  const {meetTrail, before, after, tracks, ref} = await approach();
  assert.equal(await meetTrail(before, 'tower', {...ref, join: undefined}, 'before'), undefined);
  assert.equal(await meetTrail(before, 'tower', ref, 'after'), undefined);
  assert.equal(await meetTrail(before, 'bridge', ref, 'before'), undefined);
  assert.equal(tracks.has(ref.routeId), false);
  const out = await meetTrail(before, 'tower', ref, 'before');
  const back = await meetTrail(after, 'tower', ref, 'after');
  assert.deepEqual(out.position, [4, 0, 0]);
  const spans = result => result.segments.map(s => [s.routeId, s.first, s.last]);
  assert.deepEqual(spans(out), [['route-seed', 2, 1], ['route-path', 1, 2]]);
  assert.deepEqual(spans(back), [['route-path', 2, 1], ['route-seed', 1, 2]]);
  const near = {...ref, point: 1, anchor: 'mark-2'};
  assert.deepEqual(spans(await meetTrail(before, 'tower', near, 'before')), [['route-seed', 2, 1]]);
  await assert.rejects(meetTrail(before, 'tower', {...ref, anchor: 'mark-0'}, 'before'), /trail anchor/);
});

test('a landmark join needs the same permission as its approach', async () => {
  const {meetTrail, before, ref} = await approach((_, book) => {
    book.restrictions.oneWay = [];
    book.restrictions.gates['route-path'] = [seal];
    book.restrictions.thresholds = {'route-path': [[seal, 1, 2]]};
  });
  const granted = new Set([seal]);
  assert.equal(await meetTrail(before, 'tower', ref, 'before', none), undefined);
  assert.equal(await meetTrail(before, 'tower', ref, 'before', new Set(['other'])), undefined);
  assert((await meetTrail(before, 'tower', ref, 'before', granted)).segments.length);
  const closed = before.map(edge => ({...edge, conditions: ['missing']}));
  assert.equal(await meetTrail(closed, 'tower', ref, 'before', granted), undefined);
});

test('later crossings, different heights, restricted paths and actions keep the grace detour', async () => {
  for (const change of [
    ({evidence}) => { evidence.parts[0].anchors[0] = null; },
    ({evidence}) => { evidence.parts[0].floor = 'upper'; },
    ({evidence}) => { evidence.parts[0].reverse = false; },
    ({trace}) => { trace.parts[0].points[1] = [2, 1, 0]; },
    ({trace}) => { trace.guide.steps[0][7] = 'door'; },
    (_, book) => { book.restrictions.gates['route-path'] = [seal]; },
    (_, book) => { book.restrictions.terrain['route-path'] = 'crater'; },
  ]) {
    const {meetTrail, before, ref} = await approach(change);
    assert.equal(await meetTrail(before, 'tower', ref, 'before'), undefined);
  }
});

test('a pickup can join the street before the first jump but never return over the roof', async () => {
  async function plan(change = () => {}, reverse = false) {
    const {place, edition, book, routes} = sample();
    const start = [0, 0, 0], fork = [2, 0, 0], tip = [4, -5, 0];
    place('seed', 'tower', [start, fork, [3, 0, 0]]);
    place('floor', 'tower', [start, fork, [4, 0, 0]]);
    for (const {trace} of routes.values()) trace.guide = {steps: [[0]]};
    const routeId = 'route-rim';
    const rim = structuredClone(routes.get('route-floor'));
    const {trace, evidence} = rim;
    trace.id = evidence.routeId = routeId;
    trace.parts[0].points[2] = [2.4, 0, 0];
    trace.parts.push({points: [tip, tip]});
    trace.receipt = {gaps: [{reason: 'stone_steps', footholds: [[2.9, .2, 0], tip]}]};
    trace.guide.steps.push([0, 2, 0, '', '', '', '', '衔接']);
    evidence.canDepart = false;
    evidence.parts[0].anchors[2] = 'takeoff';
    evidence.parts.push({floor: 'valley', anchors: ['rim', 'rim'], reverse: true});
    evidence.links.push({forward: true, reverse: false, kind: 'stone_steps', rise: -5, meters: 0});
    const prefix = {routeId: 'route-floor', part: 0, point: 1, anchor: 'mark-2', landmark: '矮墙'};
    const ref = {routeId, part: 1, point: 1, anchor: 'rim', landmark: '井沿', join: true, prefix};
    routes.set(routeId, rim);
    change(rim, ref, book.restrictions);
    const {graces, sources} = await edition.registry('catalog');
    const network = graceNetwork(book, version, graces.map(g => g.id), null);
    const sites = sources[0].sites.slice(0, 1);
    const {walk, meetTrail} = await selectedFootpaths(edition, network, {layer: 'M00', graces, sites});
    const route = reverse ? walk('tower', 'seed', none) : walk('seed', 'tower', none);
    const result = await meetTrail(route.roads, 'tower', ref, reverse ? 'after' : 'before', none);
    return result?.segments.map(s => [s.routeId, s.first, s.last]);
  }
  assert.deepEqual(await plan(), [['route-seed', 2, 1], ['route-rim', 1, 4]]);
  assert.equal(await plan(undefined, true), undefined);
  for (const change of [
    (_, ref) => { delete ref.prefix; },
    ({evidence}) => { evidence.canDepart = true; },
    ({evidence}) => { evidence.links[0].reverse = true; },
    ({evidence}) => { evidence.links[0].kind = 'native_transfer'; },
    ({evidence}) => { evidence.parts[0].anchors[1] = 'other'; },
    ({evidence}) => { evidence.parts[1].floor = 'cellar'; },
    ({trace}) => { trace.parts[0].points[1][1] = .1; },
    ({trace}) => { trace.receipt.gaps[0].footholds.pop(); },
    ({trace}) => { trace.guide.steps[1][1] = 1; },
    (_, ref, rules) => { rules.gates[ref.prefix.routeId] = [seal]; },
    (_, ref, rules) => { rules.gates[ref.routeId] = [seal]; },
  ]) assert.equal(await plan(change), undefined);
});

test('a landing beyond a lift and ladder preserves the original fork and both climbs', async () => {
  async function plan(change = () => {}) {
    const {place, edition, book, routes} = sample();
    const start = [0, 0, 0], fork = [2, 0, 0], upper = [4, 0, 0];
    place('seed', 'tower', [start, fork, [3, 0, 0]]);
    place('floor', 'tower', [start, fork, upper]);
    for (const {trace} of routes.values()) trace.guide = {steps: [[0]]};
    const routeId = 'route-mine';
    const mine = structuredClone(routes.get('route-floor'));
    const {trace, evidence} = mine;
    trace.id = evidence.routeId = routeId;
    trace.parts.push({points: [[4, -10, 0], [8, -10, 0]]}, {points: [[8, -15, 0], [9, -15, 0]]});
    evidence.parts.push({floor: 'valley', anchors: ['lift', 'top'], reverse: true},
      {floor: 'valley', anchors: ['base', 'start'], reverse: true});
    evidence.links.push({forward: true, reverse: true, kind: 'paired_lift', rise: -10, meters: 0},
      {forward: true, reverse: true, kind: 'ladder', rise: -5, meters: 0});
    trace.guide.steps.push([0, 2, 0, '', '', '', '', '衔接'], [1, 1, 1, '', '', '', '', '衔接']);
    const prefix = {routeId: 'route-floor', part: 0, point: 2, anchor: 'mark-4', landmark: '上层'};
    const ref = {routeId, part: 2, point: 1, anchor: 'start', landmark: '梯底', join: true, prefix};
    routes.set(routeId, mine);
    change(mine, ref, book.restrictions);
    const {graces, sources} = await edition.registry('catalog');
    const network = graceNetwork(book, version, graces.map(g => g.id), null);
    const sites = sources[0].sites.slice(0, 1);
    const {walk, meetTrail} = await selectedFootpaths(edition, network, {layer: 'M00', graces, sites});
    const result = await meetTrail(walk('tower', 'seed', none).roads, 'tower', ref, 'after', new Set([seal]));
    return result?.segments.map(s => [s.routeId, s.first, s.last]);
  }
  assert.deepEqual(await plan(), [['route-mine', 6, 1], ['route-seed', 1, 2]]);
  for (const change of [
    (_, ref) => { delete ref.prefix; },
    ({trace}) => { trace.parts[0].points[2] = [4, 0, 1]; },
    ({trace}) => { trace.guide.steps[1][7] = 'door'; },
    ({trace}) => { trace.guide.steps.pop(); },
    ({evidence}) => { evidence.parts[1].floor = 'shaft'; },
    ({evidence}) => { evidence.parts[2].reverse = false; },
    ({evidence}) => { evidence.links[0].reverse = false; },
    ({evidence}) => { evidence.links[1].meters = 5; },
    ({evidence}) => { evidence.links[1].forward = false; },
    ({evidence}) => { evidence.links[1].kind = 'native_transfer'; },
    (_, ref, rules) => { rules.oneWay = [ref.prefix.routeId]; },
    (_, ref, rules) => { rules.gates[ref.routeId] = [seal]; },
    (_, ref, rules) => { rules.terrain[ref.prefix.routeId] = 'crater'; },
  ]) assert.equal(await plan(change), undefined);
});

function belowDrop() {
  const {place, edition, routes, book} = sample();
  place('ledge', 'tower', [[0, 0, 0], [2, 0, 0]]);
  const {trace, evidence} = routes.get('route-ledge');
  trace.origin = 'tower';
  trace.parts.push({points: [[2, -5, 0], [4, -5, 0]]});
  evidence.parts.push({floor: 'lower', anchors: ['low', null], reverse: true});
  evidence.links.push({kind: 'native_transfer', forward: true, reverse: false, rise: -5, meters: 0});
  const id = trace.id + '-exit';
  const outlet = {trace: {id, origin: trace.origin, guide: {steps: [[0, 0]]},
    parts: [{points: [[2, -5, 0], [3, -5, 0]]}, {points: [[3, 0, 0], [0, 0, 0]]}]},
    evidence: {routeId: id, canDepart: false, parts: [
      {floor: 'lower', anchors: ['low', null], reverse: true},
      {floor: 'valley', anchors: [null, 'mark-0'], reverse: true}],
    links: [{kind: 'ladder', forward: true, reverse: false, rise: 5, meters: 0}]}};
  trace.outlet = outlet;
  return {edition, outlet, book};
}

test('a pickup can climb out from a lower fork without reversing its drop', async () => {
  const {edition} = belowDrop();
  const graph = await openFootpaths(edition, 'M00');
  const route = graph.walk('ledge', 'tower', none);
  assert.equal(route.meters, 6);
  assert.deepEqual(route.roads.filter(r => r.segment).map(r => r.segment), [
    {routeId: 'route-ledge', first: 3, last: 2, origin: 'tower'},
    {routeId: 'route-ledge-exit', first: 0, last: 3, origin: 'tower', exit: 'tower'},
  ]);
  assert.equal(graph.walk('tower', 'ledge', none).meters, 4);
});

test('reject an outlet whose position, floor, origin or permitted direction changed', async () => {
  for (const mutate of [
    o => o.trace.parts[0].points[0][1]++,
    o => o.trace.parts[1].points[1][0]++,
    o => o.evidence.parts[0].floor = 'other',
    o => o.evidence.parts[1].anchors[1] = 'mark-2',
    o => o.evidence.parts[0].anchors[1] = 'other',
    o => o.trace.origin = 'bridge',
    o => o.evidence.canDepart = true,
    o => o.evidence.links[0].forward = false,
    (_, book) => book.restrictions.gates['route-ledge'] = [seal],
  ]) {
    const {edition, outlet, book} = belowDrop();
    mutate(outlet, book);
    await assert.rejects(openFootpaths(edition, 'M00'));
  }
});

test('a closed capital outlet leaves its pickup available without accepting an invented direction', async () => {
  const {book, place, edition, routes} = sample();
  place('shield', 'tower', [[0, 0, 0], [1, 0, 0], [1, 0, 1]]);
  const {graces, sources: [{sites}]} = await edition.registry('catalog');
  graces.push({id: 'royal', position}, {id: 'ashen', position});
  const outlet = 'grace-exit';
  book.routes = {[outlet]: ['tower', 'bridge', 15, 2]};
  book.pairs = {tower: {bridge: outlet}};
  book.restrictions = {gates: {[outlet]: ['flag:1045520500']}, terrain: {},
    oneWay: ['walk-witness'], returnVia: {'walk-witness': [outlet]}};
  book.waypoints = {nodes: {}, edges: [], ash: {before: ['royal'], after: ['ashen'], arrivals: [],
    directions: [['tower', 'ashen', '沿城外前进', ['flag:13000800', 'flag:11000600']]]}};
  const base = graceNetwork(book, version, graces.map(g => g.id), null);
  const royal = base.forCycle(['flag:1045520500']);
  const ashen = base.forCycle(['flag:1045520500', 'flag:13000800']);
  function branch(id, origin = 'tower', canDepart = false) {
    const points = [[0, 0, 0], [1, 0, 0], [2, 0, 0]];
    return {trace: {id, origin, parts: [{points}]}, proof: {routeId: id, canDepart, links: [],
      parts: [{floor: 'valley', anchors: points.map(([x]) => 'mark-' + x), reverse: true}]}};
  }
  function choose(graph, peer) {
    const fixture = {...edition, route(id, origin, signal, nearby) {
      nearby.push(branch('walk-witness'), peer);
      return routes.get(id).trace;
    }};
    return selectedFootpaths(fixture, graph, {layer: 'M00', graces, sites, nearby: new Set(['route-shield'])});
  }
  const active = await choose(royal, branch(outlet));
  assert(active.tracks.has(outlet));
  const filtered = await choose(ashen, branch(outlet));
  assert(!filtered.tracks.has(outlet));
  assert.equal(filtered.walk('tower', 'shield', none).state, 'available');
  assert.notEqual(filtered.walk('tower', 'bridge', new Set(['flag:1045520500'])).state, 'available');
  for (const graph of [royal, ashen]) {
    for (const bad of [branch('grace-absent'), branch(outlet, 'bridge'), branch(outlet, 'tower', true)])
      await assert.rejects(choose(graph, bad), /invalid outlet/);
  }
});

test('a shared one-way portal grants walks only beyond its landing', async () => {
  const {place, book, routes, edition} = sample();
  const {sources} = await edition.registry('catalog');
  const start = [0, 0, 0], ledge = [6, 0, 0], landing = 'f'.repeat(24);
  place('lower', 'tower', [start, ledge]);
  const keys = ['sword', 'shield'].map((name, i) => {
    place(name, 'tower', [start, ledge]);
    const {access} = sources[0].sites.at(-1);
    Object.assign(access, {level: 'local', landing});
    const {trace, evidence} = routes.get(access.routeId);
    trace.origin = 'tower';
    trace.receipt = {crossMap: true, gaps: [{reason: 'portal'}]};
    trace.parts.push({points: [[6, 10, 0], [7 + i, 10, 0]]});
    evidence.links.push({kind: 'portal', forward: true, reverse: false, meters: 0, rise: 10});
    evidence.parts.push({floor: 'valley', anchors: [landing, 'end-' + i], reverse: true});
    return access.routeId;
  });
  book.restrictions.sharedPaths = {tower: {keys, paths: [[], []]}};
  const net = await openFootpaths(edition, 'M00');
  for (const [from, to] of [['shield', 'sword'], ['sword', 'shield']]) {
    const path = net.walk(from, to, none);
    assert.equal(path.meters, 3);
    for (const road of path.roads) {
      if (road.segment) assert(Math.min(road.segment.first, road.segment.last) >= 2);
    }
    for (const id of ['tower', 'lower']) {
      assert.equal(net.walk(from, id, none).state, 'blocked');
      assert.equal(net.walk(id, to, none).state, 'blocked');
    }
  }
  const {trace, evidence} = routes.get(keys[0]);
  const access = sources[0].sites[1].access;
  for (const [item, key, bad] of [
    [evidence, 'canDepart', false], [evidence.parts.at(-1), 'reverse', false],
    [evidence.links[0], 'reverse', true], [trace.receipt.gaps[0], 'reason', 'ladder'],
    [access, 'landing', 'b'.repeat(24)], [access, 'level', 'walk'],
  ]) {
    const previous = item[key];
    item[key] = bad;
    await assert.rejects(openFootpaths(edition, 'M00'));
    item[key] = previous;
  }
  delete book.restrictions.sharedPaths;
  await assert.rejects(openFootpaths(edition, 'M00'), /invalid local outlet/);
});

test('a verified floor cannot borrow a grace approach or an adjacent pack / 独立步道不借用赐福来路和同包支路', async () => {
  const {place, book, routes, edition} = sample();
  const {sources, graces} = await edition.registry('catalog');
  const sites = sources[0].sites, landing = 'a'.repeat(24);
  const keys = ['left', 'right'].map((name, i) => {
    place(name, 'tower', [[0, 0, 0], [4, 0, 0]]);
    const {access} = sites.at(-1);
    Object.assign(access, {level: 'local', landing, approach: 'unverified'});
    const {trace, evidence} = routes.get(access.routeId);
    const kind = i ? 'native_transfer' : 'stone_steps';
    trace.origin = 'tower';
    trace.receipt = {gaps: [{reason: kind}]};
    trace.parts.push({points: [[5, 1, 0], [6 + i, 1, 0]]});
    evidence.parts.push({floor: 'ledge', anchors: [landing, name], reverse: true});
    evidence.links.push({kind, forward: true, reverse: true, meters: 0, rise: 1});
    return access.routeId;
  });
  const group = {keys, paths: [[], []], floors: [[0, 2, landing]]};
  book.restrictions.sharedPaths = {tower: group};
  const net = await openFootpaths(edition, 'M00');
  assert.equal(net.walk('left', 'right', none).meters, 3);
  assert.equal(net.walk('right', 'left', none).meters, 3);
  assert.equal(net.walk('tower', 'left', none).state, 'blocked');
  assert.equal(net.walk('right', 'tower', none).state, 'blocked');
  const {trace, evidence} = routes.get(keys[0]);
  for (const [item, key, value] of [
    [evidence, 'canDepart', false], [evidence.parts.at(-1), 'reverse', false],
    [evidence.links[0], 'kind', 'portal'], [trace.receipt.gaps[0], 'reason', 'ladder'],
    [sites[0].access, 'landing', 'b'.repeat(24)], [group, 'floors', []], [group.floors[0], 1, 1],
    [sites[0], 'access', {level: 'walk', meters: 30, routeId: keys[0], origin: 'tower'}],
  ]) {
    const prior = item[key];
    item[key] = value;
    await assert.rejects(openFootpaths(edition, 'M00'));
    item[key] = prior;
  }
  place('well', 'tower', [[0, 0, 0], [4, 0, 0]]);
  const network = graceNetwork(book, version, graces.map(g => g.id), null);
  const view = {...edition, route(id, origin, signal, siblings) {
    siblings.push({trace, proof: evidence});
    return routes.get(id).trace;
  }};
  const chosen = await selectedFootpaths(view, network, {
    layer: 'M00', graces, sites: [sites.at(-1)], nearby: new Set(['route-well']),
  });
  assert(!chosen.tracks.has(keys[0]));
});

test('a recorded approach cannot supply a walk to the last floor / 前段机关不参与末段步行', async () => {
  const {place, book, routes, edition} = sample();
  const {sources} = await edition.registry('catalog');
  const sites = sources[0].sites, landing = 'a'.repeat(24);
  const prefix = ['ladder', 'switch_door'];
  const keys = ['left', 'right'].map((name, i) => {
    place(name, 'tower', [[0, 0, 0], [4, 0, 0]]);
    const {access} = sites.at(-1);
    Object.assign(access, {level: 'local', landing, approach: 'unverified'});
    const {trace, evidence} = routes.get(access.routeId);
    trace.origin = 'tower';
    trace.receipt = {gaps: prefix.map(reason => ({reason}))};
    trace.parts.push({points: [[4, 3, 0], [5, 3, 0]]}, {points: [[6, 3, 0], [7 + i, 3, 0]]});
    evidence.parts.push({floor: 'stairs', anchors: ['upper', 'door'], reverse: true},
      {floor: 'ledge', anchors: [landing, name], reverse: true});
    evidence.links.push(...prefix.map((kind, j) => ({kind, forward: true, reverse: false, meters: 0, rise: j ? 0 : 3})));
    return access.routeId;
  });
  const floor = [0, 2, landing, prefix];
  book.restrictions.sharedPaths = {tower: {keys, paths: [[], []], floors: [floor]}};
  const net = await openFootpaths(edition, 'M00');
  assert.equal(net.walk('left', 'right', none).meters, 3);
  assert.equal(net.walk('right', 'left', none).meters, 3);
  for (const flags of [none, new Set(gateIds())]) {
    assert.equal(net.walk('tower', 'left', flags).state, 'blocked');
    assert.equal(net.walk('right', 'tower', flags).state, 'blocked');
  }
  const {trace, evidence} = routes.get(keys[0]);
  for (const [item, key, value] of [
    [floor, 3, [...prefix].reverse()], [floor, 3, ['ladder']], [floor, 3, ['portal', 'switch_door']],
    [floor, 3, ['ladder', 'switch_door', 'event_lift']], [evidence.links[0], 'forward', false],
    [trace.receipt.gaps[1], 'reason', 'event_lift'], [evidence.parts.at(-1), 'reverse', false],
    [evidence.parts.at(-1).anchors, 0, 'b'.repeat(24)], [evidence, 'canDepart', false],
  ]) {
    const prior = item[key];
    item[key] = value;
    await assert.rejects(openFootpaths(edition, 'M00'));
    item[key] = prior;
  }
  floor.pop();
  await assert.rejects(openFootpaths(edition, 'M00'));
});
