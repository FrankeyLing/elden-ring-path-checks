import {source} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';

const {profileView} = await import(source('player/views/profile-guide.js'));
const {itineraryProfiles, pickupPoints} = await import(source('player/views/profiles.js'));
const {well} = await import(source('player/views/well.js'));
const {elevationData, itineraryOverlay} = await import(source('player/views/geometry.js'));
const {elevationChart} = await import(source('player/views/elevation.js'));
const {terrainIndex} = await import(source('player/map/relief.js'));

const place = (id, x) => ({id, name: id, position: {layer: 'M00', point: [x, 0]}});
const a = place('a', 10), b = place('b', 20), c = place('c', 30);
const baseline = {a: ['m11_00_00_00', 10], b: ['m35_00_00_00', -5], c: ['m35_00_00_00', -14]};
const before = {part: 0, landmark: 'roof'}, after = {part: 0, landmark: 'ladder'};
const trail = {parts: [{points: [[0, 0, 0], [3, -4, 0]]}]};

function leg(arrival) {
  const trace = {parts: [{points: [[0, 20, 0], [1, 11, 0]]}], guide: {length: 12, steps: [[0, 0], [0, 1]]}};
  return {arrival, elevation: elevationData([{section: {kind: 'walk'}, trace}]), steps: [b, c]};
}

test('conditional and open approaches use the same pickup stops without changing the local walk', () => {
  const edge = {from: 'a', to: 'b'};
  const pickup = {...leg(c), origin: b, plan: {origin: a}};
  const loaded = new Map([[edge, {...leg(b), origin: a}]]);
  for (const access of [{preview: [edge]}, {legs: [edge]}]) {
    const points = pickupPoints(access, pickup);
    const [chart] = itineraryProfiles(points, loaded, baseline, undefined, pickup);
    assert.deepEqual([chart.first, chart.last, chart.elevation.meters], ['a', 'c', 24]);
    assert.deepEqual(chart.elevation.stops.map(s => [s.distance, s.height]), [[0, 0], [12, -9], [12, -9], [24, -18]]);
    assert.equal(chart.steps[2].leg.pickup, true);
    assert.equal(pickup.elevation.meters, 12);
    assert.equal(pickup.steps[0].leg, undefined);
  }
});

test('a written approach keeps its gap and never attaches a pickup to a different grace', () => {
  const points = [{...a, directions: 'well'}, b];
  const pickup = {...leg(c), origin: b};
  const charts = origin => itineraryProfiles(points, new Map(), baseline, undefined, {...pickup, origin});
  const [chart] = charts(b);
  assert.equal(chart.elevation.gaps.length, 1);
  assert.equal(chart.elevation.meters, 12);
  assert.equal(chart.last, 'c');
  assert.equal(charts(a)[0].last, 'b');
});

test('a reversed approach meets the following walk without measuring the text gap', () => {
  const edge = {to: c.id};
  const points = [{...a, directions: 'well', trails: {before, after}}, {...b, walk: c.id, preview: [edge]}, c];
  const loaded = new Map([[before, trail], [after, trail], [edge, leg(c)]]);
  const [profile] = itineraryProfiles(points, loaded, baseline);
  const {stops, meters, gaps} = profile.elevation;
  assert.deepEqual(stops.map(p => [p.distance, p.height]), [[0, 0], [5, -4], [5, -19], [10, -15], [10, -15], [22, -24]]);
  assert.equal(meters, 22);
  assert.equal(gaps[0].b.height - gaps[0].a.height, -15);
  assert.deepEqual(profile.steps.slice(0, 4).map(p => p.title), ['a', 'roof', 'ladder', 'b']);
  assert.deepEqual(itineraryProfiles(points, loaded, baseline), [profile]);
  assert.deepEqual(trail.parts[0].points[0], [0, 0, 0]);
  const gap = profileView(profile, 1);
  assert.deepEqual(gap.pins.map(pin => pin.kind), ['start', 'end']);
  assert.deepEqual(gap.lines.map(line => line.kind), ['directions']);
  assert.equal(gap.relief.scene, baseline.a[0]);
  assert.equal(profileView(profile, 2).relief.scene, baseline.b[0]);
});

test('two floors at the same position share a landing pin but never a corridor', () => {
  const common = {point: [4, 6], layer: 'M00', routeId: 'lift'};
  const lines = [0, 1].map(part => ({...common, part, points: [[3, 6], [4, 6]]}));
  const leg = {lines};
  const steps = [0, 1].map(part => ({...common, part, height: 30 - 140 * part, leg, scene: 'sewer'}));
  for (const i of [0, 1]) {
    const view = profileView({steps}, i);
    assert.deepEqual(view.lines, [lines[i]]);
    assert.equal(view.relief.height, steps[i].height);
    assert.equal(view.relief.following, true);
    assert.equal(view.pins.length, 2 - i);
  }
});

test('drawing extra footholds never charges the crossing twice on a clipped approach', () => {
  const trace = {parts: [{points: [[0, 0, 0], [2, 0, 0]]}, {points: [[5, 4, 0], [6, 4, 0]]}],
    links: [{rise: 4, meters: 5}], receipt: {gaps: [{reason: 'stone_steps', footholds: [[5, 4, 0]]}]}};
  const {meters, stops} = elevationData([{trace, section: {kind: 'walk'}}]);
  assert.equal(meters, 8);
  assert.equal(stops.at(-1).height, 4);
});

test('the profile separates successive footholds at the same distance and starts the gap at the rim', () => {
  const rim = {part: 1, landmark: '井沿'};
  const tip = [10, -4, 0];
  const descent = {parts: [{points: [[0, 0, 0], [2, 0, 0]]}, {points: [tip, tip]}],
    receipt: {gaps: [{reason: 'stone_steps', footholds: [[4, 1, 0], [6, -3, 0], tip]}]}};
  const points = [{...a, directions: '顺梯下井', trails: {before: rim}}, b];
  const loaded = new Map([[rim, descent]]);
  const [profile] = itineraryProfiles(points, loaded, baseline);
  assert.equal(profile.elevation.meters, 2);
  const {paths, marks, bands} = elevationChart(profile.elevation);
  const xs = paths[0].line.split('L').slice(1).map(p => Number(p.split(',')[0]));
  assert.equal(xs.length, 4);
  assert(xs.every((x, i) => !i || x > xs[i - 1]));
  assert.equal(bands[0].rise, -11);
  assert.equal(bands[0].x, marks[1].x);
  assert(Math.abs(xs.at(-1) - marks[1].x) < .01);
  assert.deepEqual(itineraryProfiles(points, loaded, baseline), [profile]);
});

test('each written descent starts at the nearest calibrated grace', () => {
  const edge = {to: b.id};
  const points = [{...a, walk: b.id, preview: [edge]}, {...b, directions: 'well'}, c];
  const [profile] = itineraryProfiles(points, new Map([[edge, leg(b)]]), baseline);
  const {gaps, stops} = profile.elevation;
  assert.equal(stops[1].height, -9);
  assert.equal(gaps[0].b.height - gaps[0].a.height, -9);
});

test('text alone can compare two elevations without assigning a horizontal distance', () => {
  const points = [{...a, directions: 'wall'}, {...b, directions: 'steps'}, c];
  const [profile] = itineraryProfiles(points, new Map(), baseline);
  assert.equal(profile.elevation.meters, 0);
  const {bands, marks} = elevationChart(profile.elevation);
  assert.deepEqual(bands.map(b => b.rise), [-15, -9]);
  assert.deepEqual(marks.map(m => m.x), [6, 150, 294]);
  assert.deepEqual(itineraryProfiles(points, new Map()), []);
});

test('incomparable heights keep separate scales and preserve both surveyed approaches', () => {
  const items = [{...a, directions: 'portal', trails: {before, after}}, b];
  const scales = {...baseline, b: ['m12_01_00_00', 1400]};
  for (const heights of [scales, undefined]) {
    const rows = itineraryProfiles(items, new Map([[before, trail], [after, trail]]), heights);
    assert.deepEqual(rows.map(p => [p.first, p.last, p.elevation.stops.at(-1).height]),
      [['a', 'roof', -4], ['ladder', 'b', 4]]);
  }
});

test('a failed middle download never joins the two measured lines', () => {
  const d = place('d', 40);
  const preview = [b, c, d].map(p => ({to: p.id}));
  const items = [{...a, walk: d.id, preview}, d];
  const loaded = new Map([[preview[0], leg(b)], [preview[2], leg(d)]]);
  const [chart] = itineraryProfiles(items, loaded, baseline);
  assert.equal(chart.elevation.gaps[0].kind, 'missing');
  assert.equal(chart.elevation.meters, 24);
  assert.equal(chart.elevation.runs.length, 2);
});

test('the map and the chart share the index and can retry a failed load', async () => {
  let calls = 0;
  const read = terrainIndex(async () => {
    if (++calls === 1) throw new Error('offline');
    return new TextEncoder().encode(JSON.stringify({version: 1, tiles: [], graces: baseline}));
  });
  await assert.rejects(read(), /offline/);
  const [map, chart] = await Promise.all([read(), read()]);
  assert.equal(map, chart);
  assert.deepEqual(chart.graces, baseline);
  assert.equal(calls, 2);
});

test('the east cave and Seethewater give a signed height difference without adding walking meters', () => {
  const heights = {a: ['m16_00_00_00', -133.13], b: ['m60_37_52_00', 792.704]};
  for (const [origin, end, rise] of [[a, b, -52.989], [b, a, 52.989]]) {
    const charts = itineraryProfiles([{...origin, directions: 'cave'}, end], new Map(), heights);
    assert.equal(charts.length, 1);
    const {gaps, meters} = charts[0].elevation;
    assert.equal(meters, 0);
    assert.equal(gaps.length, 1);
    assert.ok(Math.abs(gaps[0].b.height - gaps[0].a.height - rise) < 1e-8);
  }
});

// Use short level approaches so only the well survey contributes to the change in height.
// 井道两端各接一段水平步道，整段高差只来自井道本身。
function wellJourney() {
  const tip = (id, landmark, anchor) => ({routeId: id, part: 0, point: 1, landmark, anchor});
  const before = tip('street', '龙翼下方的井沿', '63cdf4b54653e094808af1c8');
  const after = tip('road', '地底大道入口木门内侧', '01e884384525a001476a5393');
  const start = 'grace_avenue_balcony';
  const end = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside';
  const loaded = new Map();
  const heights = {};
  function approach(id, scene, trail, [x, y, z], offset) {
    loaded.set(trail, {id: trail.routeId, parts: [{points: [[x + offset, y, z], [x, y, z]]}]});
    heights[id] = [scene, y];
    return {id, name: id, position: {layer: 'M00', point: [1000 + x + offset, 1000 - z]}};
  }
  const from = approach(start, 'm11_00_00_00', before, [-247.8368, -64.0886, -150.6502], -4);
  const to = approach(end, 'm35_00_00_00', after, [-160.5155, -88.4311, -189.8898], 6);
  Object.assign(from, {directions: '下井', trails: {before, after},
    requires: ['王城尚未化灰。首次进入时，须从井底一侧依次推开两道门。']});
  const read = () => {
    const points = [from, to];
    const overlay = itineraryOverlay(points, loaded);
    const [chart] = itineraryProfiles(points, loaded, heights, overlay.passages);
    return {overlay, chart};
  };
  return {from, to, before, after, loaded, read};
}

test('the capital well joins both trails and excludes ladder drops from distance / 井道接续两端，梯子只计高差', () => {
  assert.equal(createHash('sha256').update(JSON.stringify(well.parts)).digest('hex'),
    '2640b2de35d49ed876d67ba80837c6cd40eba3b0c381670db668b82664f9f1a8');
  const {read, from} = wellJourney();
  const {overlay, chart} = read();
  const passage = overlay.passages.get(0);
  assert.deepEqual(passage.lines.map(line => line.points.length), [25, 89]);
  for (const line of passage.lines) {
    for (const [i, [x, , z]] of well.parts[line.part].entries()) {
      const [u, v] = line.points[i];
      assert(Math.abs(u - (1000 + x)) < 1e-8 && Math.abs(v - (1000 - z)) < 1e-8);
    }
  }
  assert(!overlay.lines.some(line => line.kind === 'directions'));
  const {steps, elevation} = chart;
  const {stops, gaps, meters} = elevation;
  assert.deepEqual(gaps, []);
  assert.equal(stops.length, 15);
  assert.equal(steps.length, stops.length);
  assert.deepEqual(steps.slice(1, -1).map(s => s.title), well.stops.map(s => s[3]));
  assert.deepEqual(steps[1].requires, from.requires);
  assert.deepEqual(steps.map(s => s.number), Array.from({length: 15}, (_, i) => i + 1));
  assert.ok(steps.every(s => s.leg === steps[0].leg && s.leg.count === 15));
  assert.equal(steps[1].incoming.routeId, 'street');
  assert.equal(steps.at(-2).incoming.routeId, well.id);
  assert.equal(steps.at(-2).routeId, 'road');
  assert.equal(steps[3].scene, 'm11_00_00_00');
  assert.match(steps[3].title, /铁门/);
  assert.match(steps.at(-3).title, /木门/);
  assert.equal(steps.at(-3).scene, 'm35_00_00_00');
  for (const [i, drop] of [[1, 9.4139], [5, 10.0918]]) {
    assert.equal(steps[i].crossing, true);
    assert.equal(stops[i + 1].distance, stops[i].distance);
    assert(Math.abs(stops[i].height - stops[i + 1].height - drop) < 1e-8);
  }
  assert(Math.abs(meters - (4 + 25.98030439481841 + 117.54204273741908 + 6)) < 1e-8);
  assert(Math.abs(stops.at(-1).height + 24.3425) < 1e-8);
  assert.deepEqual(read().chart, chart);
});

test('a mismatched or reversed well survey keeps the original gap / 井道锚点或坐标不符及逆向时保留原缺口', () => {
  for (const invalidate of [
    ({before}) => { before.anchor = 'other'; },
    ({after}) => { after.anchor = 'other'; },
    ({before, loaded}) => { loaded.get(before).parts[0].points[1][1] += 0.001; },
    ({after, loaded}) => { loaded.get(after).parts[0].points[1][0] -= 0.001; },
    ({to}) => { to.position.point[1] += 1; },
    ({from, to}) => { [from.id, to.id] = [to.id, from.id]; },
    ({from, to, before, after}) => {
      [from.id, to.id] = [to.id, from.id];
      [from.position, to.position] = [to.position, from.position];
      from.trails = {before: after, after: before};
    },
    ({before, loaded}) => { loaded.delete(before); },
    ({after, loaded}) => { loaded.delete(after); },
  ]) {
    const journey = wellJourney();
    invalidate(journey);
    const {overlay, chart} = journey.read();
    assert.equal(overlay.passages, undefined);
    assert.equal(overlay.lines.filter(line => line.kind === 'directions').length, 1);
    assert(!overlay.lines.some(line => line.routeId === well.id));
    assert.equal(chart.elevation.gaps[0].kind, journey.loaded.size < 2 ? 'missing' : 'directions');
    let length = 0;
    for (const {parts} of journey.loaded.values()) {
      const [start, end] = parts[0].points;
      length += Math.hypot(...end.map((v, i) => v - start[i]));
    }
    assert.equal(chart.elevation.meters, length);
  }
});
