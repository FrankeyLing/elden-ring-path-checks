import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';
import {pickupSpan, readTrack} from '@elden-ring-path/program/journey';

const hash = rows => digest(Buffer.from(JSON.stringify(rows)));
const woods = {
  origin: 'grace_worshippers_woods', layer: 'M01', landing: '57fc086ad06815fd87534ce8',
  point: [1378.35, -747.6165, 1609.75], cue: /传送门.*希芙拉河中层/, offset: 0, sites: 150, routes: 149,
  bindings: '6cf1feace3822e392e7263b510710abd2719376103c99ecfd02d42d902e3d929',
  proofs: 'ba2c30e18b00c7fc08e9eb413e4e0fc2f689bdbc53146855011d692b39af4963',
};
const bank = {
  origin: 'grace_scadu_altus_main_scadu_altus_west', layer: 'M10', point: [11812.649, 519.9503, 11999.526],
  cue: /站在传送门前，选择传送并确认/, sites: 27, routes: 27,
};
const scenes = [
  {...bank, landing: 'b84e39e59576184cd6f0c710', offset: 155,
    bindings: 'dae73dc23e3e55e737abdfd2b35e2dd4733a11291293b1d9d4b3bf913ddebb8a',
    proofs: '06446dd400b58f17e1e36d0df3aa76013ec48d9d97e9e5be6a5b366b69e7dead'},
  {...bank, landing: 'c3e2d712e064405af6d27cdc', offset: 182,
    bindings: 'caea36007282b44816b214984349f0f45dc51e246edab511cec17391944937ad',
    proofs: 'dcdc0331c82c2607159b05856fcdf7988b780fad8c6c723d04aa95025d5c1375'},
];

// Verify every scene independently. The same reward at the same position can have distinct ground anchors.
// 同一位置的同一份奖励在不同场景中可能对应不同的地面锚点，须逐个场景验收。
export async function reviewLandings(edition, catalog, rauh = false) {
  const groups = new Map((rauh ? [woods, ...scenes] : [woods]).map(group => [group.landing,
    {group, bindings: [], routes: new Set()}]));
  const spots = new Map();
  const sources = catalog.sources.map(source => ({...source, sites: source.sites.map(site => {
    const {siteId, claimId, access, position} = site;
    if (access.level !== 'local') {
      assert(!Object.hasOwn(access, 'landing'), siteId);
      return site;
    }
    const entry = groups.get(access.landing);
    assert(entry, siteId);
    const {group, bindings, routes} = entry;
    assert.equal(access.origin, group.origin, siteId);
    assert.equal(position.layer, group.layer, siteId);
    const {routeId, meters} = access;
    routes.add(routeId);
    const row = [siteId, claimId, source.sourceId, position.layer, position.point, access.origin, routeId, meters, access.landing];
    if (group.layer === 'M10') {
      assert(site.sameSpot, siteId);
      row.push(site.sameSpot);
      const identity = [source.sourceId, position];
      const spot = spots.get(site.sameSpot) ?? {identity, scenes: new Set()};
      assert.deepEqual(spot.identity, identity, siteId);
      assert(!spot.scenes.has(access.landing), siteId);
      spot.scenes.add(access.landing);
      spots.set(site.sameSpot, spot);
    }
    bindings.push(row);
    const {landing: _, ...before} = access;
    return {...site, access: {...before, level: 'recorded'}};
  })}));
  assert.equal(spots.size, rauh ? bank.sites : 0);
  for (const spot of spots.values()) assert.equal(spot.scenes.size, scenes.length);
  const {restrictions} = await edition.registry('grace-walks');
  for (const entry of groups.values()) await reviewGroup(edition, restrictions, entry);
  return {...catalog, sources};
}

async function reviewGroup(edition, restrictions, {group, bindings, routes}) {
  const {origin, landing, offset} = group;
  assert.equal(bindings.length, group.sites);
  assert.equal(routes.size, group.routes);
  assert.equal(await hash(bindings.sort(([a], [b]) => a.localeCompare(b))), group.bindings, 'local pickup bindings');
  const keys = [...routes].sort();
  const index = restrictions.sharedPaths[origin];
  assert.equal(index.keys.length, group === woods ? woods.routes : 209, origin);
  assert.deepEqual(index.keys.slice(offset, offset + keys.length), keys, 'local pickup index');
  for (const refs of index.paths.slice(offset, offset + keys.length))
    assert(refs.every(n => n >= offset && n < offset + keys.length), 'helper from a different scene');
  const proofs = new Map();
  for await (const id of edition.routeOrder(keys)) {
    const track = await readTrack(edition, id, origin);
    const {evidence: proof, trace, stops} = track;
    assert.equal(trace.origin, origin, id);
    assert.equal(trace.receipt.gaps.at(-1).reason, 'portal', id);
    assert.match(trace.receipt.gaps.at(-1).detail, group.cue, id);
    assert(proof.canDepart && !trace.receipt.approachOnly && !trace.outlet, id);
    const last = proof.parts.at(-1), gate = proof.links.at(-1);
    assert.equal(last.anchors[0], landing, id);
    assert(last.reverse && gate.forward && !gate.reverse && gate.kind === 'portal', id);
    const first = stops.findIndex(stop => stop.part === proof.parts.length - 1);
    assert(first > 0 && first < stops.length - 1, id);
    assert.deepEqual(stops[first].position, group.point, id);
    for (const [a, b] of [[first, stops.length - 1], [stops.length - 1, first]]) {
      const span = pickupSpan(track, a, b);
      assert.equal(span.parts.length, 1, id);
      assert.deepEqual(span.parts[0].points[0], stops[a].position, id);
      assert.deepEqual(span.parts[0].points.at(-1), stops[b].position, id);
      assert.equal(span.links.length, 0, id);
    }
    assert.throws(() => pickupSpan(track, stops.length - 1, first - 1), id);
    proofs.set(id, [id, proof.digest, proof.canDepart, proof.links, proof.parts]);
  }
  assert.equal(await hash(keys.map(key => proofs.get(key))), group.proofs, 'local pickup traces');
}

// Only the descent needs an intact staircase. The lower floor stays walkable in both directions.
// 上层的楼梯完好时才能下行。落地后，玩家能在下层双向步行。
export async function checkBeluratStairs(edition, rules) {
  const gate = 'belurat:first-stairs-intact';
  const origin = 'grace_shadow_realm_belurat_gaol';
  const ids = Object.keys(rules.gates).filter(id => rules.gates[id].includes(gate)).sort();
  assert.equal(ids.length, 15);
  assert.equal(await hash(ids), '5a3adcf6d67432de72c18a53b0adc35b7e1d3c0eb764b6c80da6f28bdfb52f08');
  assert.deepEqual(Object.keys(rules.thresholds).filter(id => rules.thresholds[id].some(([key]) => key === gate)).sort(), ids);
  const curves = [];
  for (const id of ids) {
    assert.deepEqual(rules.gates[id], [gate], id);
    assert.deepEqual(rules.thresholds[id], [[gate, 17, 18]], id);
    assert(rules.oneWay.includes(id) && !rules.returns[id] && !rules.returnVia[id] && !rules.terrain[id], id);
    assert(!rules.sharedPaths[origin].keys.includes(id), id);
    const track = await readTrack(edition, id, origin);
    const {trace, evidence, stops} = track;
    assert.equal(trace.origin, origin, id);
    assert(!trace.receipt.approachOnly && !trace.outlet && evidence.canDepart, id);
    assert.equal(evidence.parts.length, 2, id);
    assert(evidence.parts.every(p => p.floor === 'm41_00_00_00' && p.reverse), id);
    assert.deepEqual(evidence.links, [{kind: 'stone_steps', rise: -13.1893, meters: 0, forward: true, reverse: false}], id);
    const [upper, lower] = evidence.parts;
    assert.equal(upper.anchors.length, 18, id);
    assert.equal(lower.anchors[0], '2824406d1d911e9161e9aaac', id);
    const last = stops.length - 1;
    assert.equal(pickupSpan(track, 0, last).links.length, 1, id);
    assert.throws(() => pickupSpan(track, last, 0), id);
    for (const [a, b] of [[18, last], [last, 18]]) {
      const span = pickupSpan(track, a, b);
      assert.equal(span.links.length, 0, id);
      assert.deepEqual(span.parts[0].points[0], stops[a].position, id);
      assert.deepEqual(span.parts.at(-1).points.at(-1), stops[b].position, id);
    }
    const gap = trace.receipt.gaps[0], step = trace.guide.steps.find(s => s.at(-1) === '衔接');
    assert.match(gap.detail, /楼梯完好.*补足生命值.*台阶塌陷/, id);
    assert.match(step[6], /如果楼梯已塌.*在断口停下/, id);
    curves.push([id, gap, step, trace.parts[0].points.at(-1), trace.parts[1].points[0], upper.anchors.at(-1), lower.anchors[0]]);
  }
  assert.equal(await hash(curves), 'eb9eea96e96d7c3b7a94223486bc76e74638fccf4da03a7f7188cc9d83a28892');
}

// The approach remains in the guide. Rebuild each group from the original pickup and the last floor.
// 攻略保留原有来路。按取物原始记录和最后一段地面独立重建每组步道。
export async function reviewApproaches(edition, catalog, chamberReturn = false, gaol = false) {
  const {restrictions: rules} = await edition.registry('grace-walks');
  const bindings = new Map(), spots = new Set(), indices = [];
  const sources = catalog.sources.map(source => ({...source, sites: source.sites.map(site => {
    const {siteId, claimId, position, access} = site;
    if (access.approach === undefined) return site;
    const {level, approach, landing, routeId, origin, meters, ...rest} = access;
    assert(level === 'local' && approach === 'unverified' && landing && !bindings.has(routeId), siteId);
    assert(!rules.oneWay.includes(routeId) && !Object.hasOwn(rules.returnVia, routeId) && !Object.hasOwn(rules.returns, routeId) &&
      !rules.gates[routeId] && !rules.terrain[routeId] && !rules.thresholds[routeId], routeId);
    bindings.set(routeId, [source.sourceId, siteId, claimId, site.sameSpot, position.layer, position.point, origin, meters, landing]);
    spots.add(site.sameSpot ?? siteId);
    return {...site, access: {...rest, level: 'recorded', routeId, origin, meters}};
  })}));
  if (gaol) await checkBeluratStairs(edition, rules);
  assert.equal(bindings.size, gaol ? 1600 : chamberReturn ? 1615 : 1626);
  assert.equal(spots.size, gaol ? 1499 : chamberReturn ? 1514 : 1525);
  const scopes = new Map(), floorKeys = new Set();
  for (const origin of Object.keys(rules.sharedPaths).sort()) {
    const {keys, paths, floors} = rules.sharedPaths[origin];
    if (floors === undefined) continue;
    let end = 0;
    for (const [start, count, landing] of floors) {
      assert(start === end && Number.isSafeInteger(count) && count >= 2 && start + count <= keys.length, origin);
      end += count;
      const scope = {stops: new Set()};
      assert(!floorKeys.has(landing), landing);
      floorKeys.add(landing);
      for (let i = start; i < end; i++) {
        const id = keys[i], binding = bindings.get(id);
        assert(binding && binding[6] === origin && binding[8] === landing && !scopes.has(id), id);
        assert(paths[i].every((n, j) => Number.isSafeInteger(n) && n !== i && start <= n && n < end &&
          (!j || n > paths[i][j - 1])), id);
        scopes.set(id, scope);
      }
    }
    assert.equal(end, keys.length, origin);
    assert.equal(paths.length, end, origin);
    indices.push([origin, keys, paths, floors]);
  }
  assert.equal(scopes.size, bindings.size);
  assert.equal(floorKeys.size, gaol ? 262 : chamberReturn ? 263 : 264);
  assert.equal(indices.length, chamberReturn ? 112 : 113);
  const traces = new Map();
  const ids = [...bindings.keys()].sort();
  for await (const id of edition.routeOrder(ids)) {
    const binding = bindings.get(id), scope = scopes.get(id);
    const origin = binding[6];
    const track = await readTrack(edition, id, origin);
    const {trace, evidence, stops} = track;
    const floor = evidence.parts.at(-1), gaps = trace.receipt.gaps;
    assert.equal(trace.origin, origin, id);
    assert(!trace.receipt.approachOnly && !trace.outlet && !trace.receipt.walls && evidence.canDepart, id);
    assert(gaps.length && gaps.length === evidence.links.length && evidence.links.every((link, i) =>
      link.forward && link.kind === gaps[i].reason && ['native_transfer', 'stone_steps'].includes(link.kind)), id);
    assert(floor.reverse && floor.anchors[0] === binding[8] && floor.anchors.at(-1), id);
    const first = stops.findIndex(stop => stop.part === evidence.parts.length - 1), last = stops.length - 1;
    assert(first > 0 && first < last, id);
    const start = [binding[4], floor.floor, stops[first].position];
    scope.start ??= start;
    assert.deepEqual(start, scope.start, id);
    const stance = JSON.stringify(stops[last].position);
    assert(!scope.stops.has(stance), id);
    scope.stops.add(stance);
    for (const [a, b] of [[first, last], [last, first]]) {
      const span = pickupSpan(track, a, b);
      assert.equal(span.links.length, 0, id);
      assert.equal(span.parts.length, 1, id);
      assert.deepEqual(span.parts[0].points[0], stops[a].position, id);
      assert.deepEqual(span.parts[0].points.at(-1), stops[b].position, id);
    }
    traces.set(id, [id, binding, evidence.digest, evidence.parts, evidence.links]);
  }
  assert.equal(traces.size, bindings.size);
  assert.equal(await hash([indices, ids.map(key => traces.get(key))]),
    gaol ? 'c5c0159430deaaed38e2b6947d6bc083d71645e993c2609d0a8fa3692b9c15b7' :
    chamberReturn ? '61b7db8bcb4dd01e966987ac693d44612d39386dca0d7a4d9be6ad459f618354' :
      '52934d31f76c2763fb830f0794049a9787341067e1a5249c3af306502293a0c5', 'verified local floors');
  return {...catalog, sources};
}
