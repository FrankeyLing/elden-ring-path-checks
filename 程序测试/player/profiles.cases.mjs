import {source} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

const {profileView} = await import(source('player/views/profile-guide.js'));
const {itineraryProfiles} = await import(source('player/views/profiles.js'));
const {elevationData} = await import(source('player/views/geometry.js'));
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
