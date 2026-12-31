import assert from 'node:assert/strict';
import {readTrack} from '@elden-ring-path/program/journey';

// A short vertical gap may run straight through a ceiling. Retain a longer approach
// only when it reduces the height difference. Neither point grants passage.
// 最短间隔可能穿过天花板。较远的备选点只有在高差更小时才保留。勘查位置不授予通行许可。
function consider(choices, floor, a, b, radius) {
  const [x, y, z] = a.position;
  const rise = b.position[1] - y;
  const distance = Math.hypot(b.position[0] - x, rise, b.position[2] - z);
  if (distance > radius) return;
  const height = Math.abs(rise);
  if (choices.some(p => p.distance <= distance && Math.abs(p.rise) <= height)) return;
  for (let i = choices.length - 1; i >= 0; i--) {
    const p = choices[i];
    if (p.distance >= distance && Math.abs(p.rise) >= height) choices.splice(i, 1);
  }
  const stop = (p, leg) => ({position: p.position, ...leg});
  choices.push({floor, distance, rise, start: stop(a, a.leave), end: stop(b, b.enter)});
}

// Index arrivals by map frame and horizontal cell. Search the nine cells touching each departure.
// 按地图坐标系和水平网格索引入口。每个出口只查本格和周围八格。
export function neighbours(points, missing, radius) {
  assert(Number.isFinite(radius) && radius > 0);
  const cell = n => Math.floor(n / radius);
  const arrivals = new Map();
  for (const p of points) {
    if (!p.enter) continue;
    const {floor, position: [x, , z], region} = p;
    const key = JSON.stringify([floor, cell(x), cell(z)]);
    if (!arrivals.has(key)) arrivals.set(key, new Map());
    const groups = arrivals.get(key);
    if (!groups.has(region)) groups.set(region, []);
    groups.get(region).push(p);
  }
  const pairs = new Map();
  for (const p of points) {
    if (!p.leave) continue;
    const {floor, region: from, position: [x, , z]} = p;
    for (let i = cell(x) - 1; i <= cell(x) + 1; i++) for (let j = cell(z) - 1; j <= cell(z) + 1; j++) {
      const groups = arrivals.get(JSON.stringify([floor, i, j]));
      if (!groups) continue;
      for (const [to, batch] of groups) {
        if (from === to || !missing(from, to)) continue;
        const key = JSON.stringify([from, to]);
        if (!pairs.has(key)) pairs.set(key, {from, to, choices: []});
        const {choices} = pairs.get(key);
        for (const q of batch) consider(choices, floor, p, q, radius);
      }
    }
  }
  const order = (a, b) => a.distance - b.distance;
  const found = [...pairs.values()].filter(({choices}) => choices.length);
  for (const {choices} of found) choices.sort(order);
  return found.sort((a, b) => order(a.choices[0], b.choices[0]));
}

export async function inspectFrontiers(edition, net, {ends, missing}, radius) {
  const sections = Map.groupBy([...net.roads()].filter(road => road.segment), road => road.segment.routeId);
  const positions = new Map();
  for await (const id of edition.routeOrder(sections.keys())) {
    const roads = sections.get(id);
    const {origin} = roads[0].segment;
    const track = await readTrack(edition, id, origin);
    for (const road of roads) {
      const {first, last} = road.segment;
      const {region, leave, enter} = ends(road);
      if (!leave && !enter) continue;
      assert(road.segment.origin === origin && track.stops[first] && track.stops[last]);
      for (let i = Math.min(first, last); i <= Math.max(first, last); i++) {
        const {part, key, position, distance} = track.stops[i];
        if (!key) continue;
        const floor = track.evidence.parts[part].floor;
        const tag = JSON.stringify([region, floor, position]);
        if (!positions.has(tag)) positions.set(tag, {region, floor, position});
        const sample = positions.get(tag);
        const stop = {origin, route: id, first, last, index: i, distance};
        if (leave && (!sample.leave || sample.leave.distance > distance)) sample.leave = stop;
        if (enter && (!sample.enter || sample.enter.distance > distance)) sample.enter = stop;
      }
    }
  }
  const directions = neighbours([...positions.values()], missing, radius);
  return {radius, routes: sections.size, anchors: positions.size, directions};
}
