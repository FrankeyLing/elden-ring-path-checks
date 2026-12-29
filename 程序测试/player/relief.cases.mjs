import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {rulerLeft} = await import(program('player/map/marks.js'));
const {crossesDoorway, doorwayView, passages} = await import(program('player/map/passages.js'));
const {fadeAt, heightOptions, localSheet, routeRelief, sheetsFor, visibleSheets} = await import(program('player/map/sheets.js'));

test('the scale clears the Shaded Castle label and never covers the other route', () => {
  const view = {left: 0, right: 390, bottom: 357};
  const ramparts = {x: 251, y: 330, w: 60, h: 15};
  const path = [[0, 320], [97, 320]];
  assert.equal(rulerLeft(view, 70, [], []), 242);
  assert.equal(rulerLeft(view, 70, [ramparts], []), 16);
  assert.equal(rulerLeft(view, 70, [ramparts], [path]), undefined);
  assert.equal(rulerLeft({...view, left: 100}, 70, [ramparts], [path]), 116);
});

const grave = {layer: 'M00', kind: 'scene', variant: 'base', id: 'grave',
  frame: [24, 29], bounds: [11, 20, 90, 95], height: [20, 95]};
const outside = {...grave, kind: 'outside', id: 'm60_45_36_00'};
const crater = {...outside, id: 'm60_45_36_10', variant: 'alternate'};

test('One reversible ramp follows the scale of the original bitmap', () => {
  assert.equal(fadeAt(.85), 0);
  assert.equal(fadeAt(2.2), 1);
  assert.ok(Math.abs(fadeAt(Math.sqrt(.85 * 2.2)) - .5) < 1e-8);
  for (let n = 1; n <= 300; n++) assert.ok(fadeAt(n / 100) >= fadeAt((n - 1) / 100));
});

test('A dungeon under the pointer is not automatically the foreground', () => {
  const tiles = [outside, grave], center = [40, 48];
  assert.equal(localSheet(tiles, {}, center), undefined);
  assert.equal(localSheet(tiles, {scene: 'grave'}, center), grave);
  assert.equal(localSheet(tiles, {scene: 'grave', frame: [-300, 10]}, center), undefined);
  assert.equal(localSheet(tiles, {frame: [24, 29]}, [200, 500]), undefined);
  assert.equal(localSheet(tiles, {frame: [24.04, 29]}, center), grave);
});

test('A crater changes only the matching outdoor sheet', () => {
  const tiles = [outside, grave, crater, {...crater, id: 'm61_44_45_10', layer: 'M10'}];
  for (const state of [undefined, 'intact']) assert.deepEqual(sheetsFor(tiles, 'M00', state), [outside, grave]);
  assert.deepEqual(sheetsFor(tiles, 'M00', 'crater'), [grave, crater]);
  assert.deepEqual(sheetsFor(tiles, 'M10', 'crater'), []);
});

test('Ramps follow parts of the selected route and omit unmeasured heights', () => {
  const step = {frame: grave.frame, point: [30, 31], routeId: 'walk', layer: 'M00', part: 0, height: 84};
  const walk = {steps: [step, {...step, height: 61}, {...step, part: 1, height: 42},
    {...step, part: 2, height: null}, {...step, layer: 'M01', part: 3}, {...step, routeId: 'other', part: 4}]};
  const context = routeRelief(walk, 2, 'M00');
  const options = heightOptions(context, grave, [grave]);
  assert.deepEqual(options.map(o => o.id), ['follow', 'all', 'leg-0', 'leg-1']);
  assert.deepEqual([options[0].low, options[0].high], [36, 48]);
  assert.deepEqual([options[2].low, options[2].high], [61, 84]);
  assert.equal(heightOptions(routeRelief(walk, null, 'M00'), grave, [grave])[0].id, 'all');
  assert.equal(heightOptions(context, undefined, [outside]).at(-1).name, '高处');
});

test('Door previews share a narrow marker while preserving each actual landing', () => {
  const tiles = [outside, grave];
  assert.equal(passages({tiles}).size, 0);
  const names = {grave: '地牢'};
  const links = [['loading', [outside.id, 15, 30, 21], [grave.id, 15.4, 30, 34]]];
  const doors = passages({tiles, passages: {names, links}});
  const [enter] = doors.get(outside.id), [exit] = doors.get(grave.id);
  assert.notEqual(enter.id, exit.id);
  assert.equal(enter.label, '入口 · 查看地牢');
  assert.equal(exit.label, '入口 · 查看室外');
  assert.deepEqual(enter.anchor, exit.anchor);
  assert.deepEqual(enter.target.anchor, [15.4, 30]);
  assert.deepEqual(exit.target.anchor, [15, 30]);
  assert.equal(enter.target.height, 34);
  assert.equal(enter.target.narrow, true);
  assert.equal(localSheet(tiles, enter.target, enter.anchor), grave);
  assert.equal(localSheet(tiles, exit.target, exit.anchor), undefined);
  assert.equal(heightOptions(enter.target, grave, tiles)[0].name, '入口高度');
});

test('A lift crossing planes keeps its own landing even when the horizontal coordinates coincide', () => {
  const below = {...grave, layer: 'M01'};
  const links = [['paired_lift', [outside.id, 15, 30, 64], [grave.id, 15, 30, 24]]];
  const doors = passages({tiles: [outside, below], passages: {names: {grave: '井底'}, links}});
  const [lift] = doors.get(outside.id);
  assert.equal(lift.target.narrow, false);
  assert.equal(lift.target.layer, below.layer);
  assert.equal(lift.label, '升降机 · 查看井底');
  assert.equal(doors.get(grave.id)[0].target.height, 64);
});

test('A doorway uses both local heights without moving either tile or inviting another floor', () => {
  const neighbor = {...outside, id: 'field2', bounds: [85, 30, 120, 90]};
  const tiles = [outside, neighbor, grave];
  const link = ['loading', [outside.id, 70, 36, 321], [grave.id, 73, 40, -12]];
  const doors = passages({tiles, passages: {names: {}, links: [link]}});
  const bounds = [50, 25, 120, 120];
  const plan = (from, low, high, area = bounds) =>
    doorwayView(tiles, doors.get(from.id), area, {low, high});
  const enter = plan(outside, 312, 324);
  const exit = plan(grave, -18, -6);
  assert.equal(enter[0].height, -12);
  assert.equal(exit[0].height, 321);
  assert.deepEqual(enter[0].center, [71.5, 38]);
  assert.deepEqual(enter[0].center, exit[0].center);
  const center = enter[0].center;
  assert(crossesDoorway(enter, exit, center));
  assert(crossesDoorway(exit, enter, center));
  assert(!crossesDoorway(enter, enter, center));
  assert(!crossesDoorway(enter, exit, [0, 0]));
  assert(!crossesDoorway(enter, [], center));
  const otherFloor = {...exit[0], link: 1};
  assert(!crossesDoorway(enter, [otherFloor], center));
  assert.deepEqual(plan(outside, 0, 12), []);
  assert.deepEqual(plan(grave, -18, -6, [200, 300, 400, 500]), []);
  assert.deepEqual(doorwayView([outside], doors.get(outside.id), bounds, {}), []);
});

test('Nearby lift stops, remote gates and separate planes never share a doorway cutaway', () => {
  const tiles = [outside, grave, {...grave, id: 'other', layer: 'M01'}];
  const p = [outside.id, 20, 30, 70], q = [grave.id, 20, 30, 12];
  const links = ['event_lift', 'paired_lift', 'portal', 'waygate', 'coffin'].map(k => [k, p, q]);
  links.push(['map_edge', p, [grave.id, 50, 30, 70]], ['loading', p, ['other', 20, 30, 70]]);
  const pins = passages({tiles, passages: {names: {}, links}}).get(outside.id);
  assert.equal(pins.length, 7);
  assert.deepEqual(doorwayView(tiles, pins, outside.bounds, {}), []);
});

test('The full drawing area includes rooms without doors and fields far from the focus', () => {
  const far = {...outside, id: 'coast', bounds: [200, 30, 400, 90]};
  const rooms = Array.from({length: 50}, (_, i) => ({...grave, id: 'room' + i}));
  const tiles = [far, ...rooms, grave, outside];
  const bounds = [50, 30, 213, 50], center = [80, 40];
  assert.deepEqual(visibleSheets(tiles, bounds, center), [outside, ...rooms, grave, far]);
  assert.deepEqual(visibleSheets(tiles, bounds, center, grave), [grave, outside, ...rooms, far]);
  assert.deepEqual(visibleSheets(tiles, far.bounds, [300, 45], grave), [far]);
});

test('The royal and ashen capitals are mutually exclusive even when looking into another room', () => {
  const royal = {...grave, id: 'm11_00_00_00'}, ashen = {...grave, id: 'm11_05_00_00'};
  const plan = (...args) => visibleSheets([royal, ashen, grave], grave.bounds, [40, 42], ...args);
  assert.deepEqual(plan(), [royal, grave]);
  assert.deepEqual(plan(ashen, royal.id), [ashen, grave]);
  assert.deepEqual(plan(grave, ashen.id), [grave, ashen]);
});
