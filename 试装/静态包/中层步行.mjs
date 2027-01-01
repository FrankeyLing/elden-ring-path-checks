import assert from 'node:assert/strict';
import {hasMixedRoutes} from '../版本.mjs';
import {checkGelmirApproach} from './格密尔岩沿.mjs';
import {priorWestRoutes} from './分支接续.mjs';
import {gladeDescents, mistwoodDescents} from './实测跳落.mjs';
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
export async function reviewLandings(edition, catalog, rauh = false, mixed = false) {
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
  const earlier = priorWalks(restrictions, mixed);
  for (const entry of groups.values()) await reviewGroup(edition, earlier, entry);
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

// This approach comes from an existing two-way route. Its receipt includes the old trigger policy.
// 这段来路沿用已登记的双向步道。原通行凭据也记录了沿途触发条件。
export async function readGladeApproach(edition, catalog, rules) {
  const id = 'walk-04f6288222a6b7';
  const origin = 'grace_limgrave_weeping_peninsula_beside_the_crater_pocked_glade';
  const sites = catalog.sources.flatMap(s => s.sites.filter(p => p.access.routeId === id));
  assert.equal(sites.length, 1, id);
  assert.equal(sites[0].siteId, 'site-cfe056f2dab916c66216', id);
  assert.deepEqual(sites[0].access, {level: 'walk', routeId: id, origin, meters: 130}, id);
  assert(!rules.oneWay.includes(id) && !rules.sharedPaths[origin]?.keys.includes(id), id);
  for (const table of ['terrain', 'gates', 'thresholds', 'returns', 'returnVia'])
    assert(!Object.hasOwn(rules[table], id), id);
  const track = await readTrack(edition, id, origin);
  const {trace, evidence} = track;
  assert.equal(await hash([trace, evidence]), '18ac2d7654c80b1db0a313733c5bdeec39d42995fc75f769cafb395ff344ffe2', id);
  assert(evidence.canDepart && evidence.parts.length === 1 && evidence.parts[0].reverse, id);
  assert.deepEqual(trace.receipt.gaps, [], id);
  const points = trace.parts[0].points.slice(0, 17);
  for (const [from, to] of [[0, 16], [16, 0]]) {
    const span = pickupSpan(track, from, to);
    assert.equal(span.parts.length, 1, id);
    assert.equal(span.links.length, 0, id);
    assert.deepEqual(span.parts[0].points, from ? [...points].reverse() : points, id);
  }
  return track;
}

// Keep the one-way jump separate from the returnable landing, even when another trail ends nearby.
// 落地后可在同层折返。附近有其他步道时，也不能从石台原路跳回崖顶。
export async function checkLimgraveTerraces(edition, catalog, rules, mistwood = false, glade = false) {
  const origins = new Map([
    ['grace_limgrave_main_agheel_lake_north', ['3a4ac4cd615f962dd78cefda', -14.1721]],
    ['grace_limgrave_stormhill_warmasters_shack', ['67fa7bf8783b21b894defb2b', -11.5603]],
  ]);
  const oneWay = new Set(rules.oneWay);
  const arrivals = [], ledges = [], descents = [], sharedRoutes = [];
  const witness = glade && await readGladeApproach(edition, catalog, rules);
  for (const source of catalog.sources) for (const {access} of source.sites) {
    const {origin, routeId: id} = access;
    const below = glade && gladeDescents.get(id);
    const jump = below || (mistwood && mistwoodDescents.get(id));
    if (!oneWay.has(id) || (!jump && !origins.has(origin))) continue;
    if (jump) assert.equal(origin, jump.origin, id);
    const [landing, rise] = jump ? [jump.anchors[1], jump.rise] : origins.get(origin);
    const track = await readTrack(edition, id, origin);
    const {trace, evidence, stops} = track;
    if (evidence.parts[1]?.anchors[0] !== landing) continue;
    assert.equal(access.level, 'walk', id);
    assert.equal(access.meters, trace.guide.length, id);
    assert(!rules.sharedPaths[origin]?.keys.includes(id) && !rules.gates[id] &&
      !rules.thresholds[id] && !rules.returnVia[id] && !rules.returns[id] && !rules.terrain[id], id);
    assert(evidence.canDepart && evidence.parts.length === 2 && evidence.parts.every(p => p.reverse), id);
    assert.deepEqual(evidence.links, [{kind: 'stone_steps', rise, meters: 0, forward: true, reverse: false}], id);
    const first = stops.findIndex(stop => stop.part === 1), last = stops.length - 1;
    assert(first > 0 && first < last, id);
    assert.equal(pickupSpan(track, 0, last).links.length, 1, id);
    assert.throws(() => pickupSpan(track, last, 0), id);
    for (const [a, b] of [[first, last], [last, first]]) {
      const span = pickupSpan(track, a, b);
      assert.equal(span.links.length, 0, id);
      assert.deepEqual(span.parts[0].points[0], stops[a].position, id);
      assert.deepEqual(span.parts.at(-1).points.at(-1), stops[b].position, id);
    }
    const [upper, lower] = evidence.parts;
    const cue = trace.guide.steps.find(step => step.at(-1) === '衔接');
    if (below) {
      assert.deepEqual(trace.parts[0].points.slice(0, 17), witness.trace.parts[0].points.slice(0, 17), id);
      assert.deepEqual(upper.anchors.slice(0, 17), witness.evidence.parts[0].anchors.slice(0, 17), id);
      assert.deepEqual([trace.id, trace.origin, evidence.routeId], [id, origin, id], id);
      sharedRoutes.push([id, trace.receipt, trace.parts, evidence.parts]);
    }
    (below ? descents : jump ? ledges : arrivals).push([id, trace.receipt.gaps[0], cue, trace.parts[0].points.at(-1), trace.parts[1].points[0],
      upper.anchors.at(-1), lower.anchors[0]]);
  }
  // Keep both terrain editions separate even where the two ledges share coordinates.
  // 两期地形的岩沿坐标相同，因此要分别核对每条路线的起跳点和落点编号。
  if (mistwood) {
    assert.equal(ledges.length, 30);
    ledges.sort(([a], [b]) => a.localeCompare(b));
    assert.equal(await hash(ledges), '2289d43a3e026bb88d5b6cee2bb5fcc746309c5dc1a983a104b0e05f0834ee82');
  }
  if (glade) {
    assert.equal(descents.length, 16);
    descents.sort(([a], [b]) => a.localeCompare(b));
    sharedRoutes.sort(([a], [b]) => a.localeCompare(b));
    assert.equal(await hash(descents), '4cce46221cf61ff46900b32eb2284500a4a5d409d64bf0afd0ef496f87a1f910');
    assert.equal(await hash(sharedRoutes), 'a198848aa38239dcdcfc6db64d004c5a4e6c012a4535b4713f45a7332f449800');
  }
  assert.equal(arrivals.length, 6);
  arrivals.sort(([a], [b]) => a.localeCompare(b));
  assert.equal(await hash(arrivals), '832038b9ad2e8f672e6a9cf163c88b0183dd6961e816c1c5d5d20d34f4dcbbc2');
}

// Both walls belong to the approach. Check the two sides of each opening before indexing the final tunnel.
// 两面幻影墙都在来路上。先核对每个洞口的两侧，再登记最后一段通道。
export function checkSelliaApproach(trace) {
  const {id, parts, guide} = trace;
  assert(parts.length > 3, id);
  const walls = [];
  for (const [index, step] of guide.steps.entries()) {
    if (step.at(-1) !== '隐藏墙') continue;
    const [stage, before] = step;
    const [next, after] = guide.steps[index + 1] ?? [];
    assert(stage === 2 && next === stage && after === before + 1, id);
    walls.push([before, ...parts[stage].points.slice(before, after + 1)]);
  }
  assert.deepEqual(walls, [
    [10, [62.1715, 177.5203, 61.6493], [61.3324, 177.6555, 61.9444]],
    [23, [42.8548, 175.5651, 72.2694], [40.9427, 175.6138, 74.0092]],
  ], id);
}

// Keep every earlier walk, including portal landings, at its original index. The final
// floors are checked separately against their full traces and the complete index below.
// 原步道及传送门落点都保留原编号。下方会按完整轨迹和全部索引逐组复核末段步道。
export function priorWalks(rules, mixed = false) {
  if (!mixed) return rules;
  rules = priorWestRoutes(rules);
  const sharedPaths = {...rules.sharedPaths};
  for (const [origin, group] of Object.entries(sharedPaths)) {
    const {keys, paths, floors} = group;
    if (!floors) continue;
    const end = floors[0]?.[0];
    assert(Number.isSafeInteger(end) && end >= 0 && end < keys.length && paths.length === keys.length, origin);
    if (!end) continue;
    const refs = paths.slice(0, end);
    assert(refs.every(row => row.every(n => Number.isSafeInteger(n) && n >= 0 && n < end)), origin);
    sharedPaths[origin] = {keys: keys.slice(0, end), paths: refs};
  }
  return {...rules, sharedPaths};
}

// The approach remains in the guide. Rebuild each group from the original pickup and the last floor.
// 攻略保留原有来路。按取物原始记录和最后一段地面独立重建每组步道。
export async function reviewApproaches(edition, catalog, chamberReturn = false, gaol = false, terraces = false, mistwood = false, glade = false, viaduct = false, mixed = false) {
  const {restrictions} = await edition.registry('grace-walks');
  const rules = mixed ? priorWestRoutes(restrictions) : restrictions;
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
  if (terraces || mistwood || glade) await checkLimgraveTerraces(edition, catalog, rules, mistwood, glade);
  const gelmir = mixed && hasMixedRoutes(edition.version.programVersion, 133);
  if (gelmir) await checkGelmirApproach(edition, catalog, restrictions);
  const [sites, distinct, floors, origins, digest] = gelmir
    ? [2157, 1994, 368, 134, '8a676114b1aa35dd336b641c4d270b1314d6a8c1414a4fbc4039d1925f479f78']
    : mixed ? [2169, 2006, 369, 134, 'e5de128ed2a742065f602474ac44c43834aded5660251afbb9a83c7b50382ba2']
    : viaduct ? [2022, 1905, 346, 126, '2142c9a8ecd80a73a5bfd49c2aef357527ef1ee0344ed5fa9f8d7db1179025a7']
    : glade ? [2013, 1865, 336, 125, 'e48ab09e4fa58b3cc79479a4e537736e4a24e48eca7c4bb1dd4f0258133edea8']
    : mistwood ? [1548, 1447, 258, 110, '0f47a424a683a0153ae0638f8e19a392189a3dafed5c43815ecc69825213da1e']
    : terraces ? [1556, 1455, 259, 110, '3fa91e1cdac8f5a3133d82815b50247eec74bdfe8b5950b02855ed3dc04dda69']
    : gaol ? [1600, 1499, 262, 112, 'c5c0159430deaaed38e2b6947d6bc083d71645e993c2609d0a8fa3692b9c15b7']
    : chamberReturn ? [1615, 1514, 263, 112, '61b7db8bcb4dd01e966987ac693d44612d39386dca0d7a4d9be6ad459f618354']
    : [1626, 1525, 264, 113, '52934d31f76c2763fb830f0794049a9787341067e1a5249c3af306502293a0c5'];
  assert.equal(bindings.size, sites);
  assert.equal(spots.size, distinct);
  const original = priorWalks(rules, mixed);
  const scopes = new Map(), floorKeys = new Set();
  for (const origin of Object.keys(rules.sharedPaths).sort()) {
    const {keys, paths, floors} = rules.sharedPaths[origin];
    if (floors === undefined) continue;
    const before = original.sharedPaths[origin];
    let end = before.floors ? 0 : before.keys.length;
    assert(new Set(keys).size === keys.length && !keys.slice(0, end).some(id => bindings.has(id)), origin);
    for (const row of floors) {
      const [start, count, landing, prefix] = row;
      // Only the registered action sequence can precede this floor. Keep its steps out of every span.
      // 核对到达这片地面前的全部动作。双向步道不得包含这些动作。
      if (prefix !== undefined) {
        const actions = ['ladder', 'event_lift', 'paired_lift', 'switch_door', 'spirit_spring'];
        assert(glade && row.length === 4 && Array.isArray(prefix) && prefix.some(k => actions.includes(k)), landing);
        assert(prefix.every(k => actions.includes(k) || k === 'native_transfer' || k === 'stone_steps'), landing);
      } else assert.equal(row.length, 3, landing);
      assert(start === end && Number.isSafeInteger(count) && count >= 2 && start + count <= keys.length, origin);
      end += count;
      const scope = {stops: new Set(), prefix};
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
  assert.equal(floorKeys.size, floors);
  assert.equal(indices.length, origins);
  const traces = new Map();
  let sellia = 0;
  const ids = [...bindings.keys()].sort();
  for await (const id of edition.routeOrder(ids)) {
    const binding = bindings.get(id), scope = scopes.get(id);
    const origin = binding[6];
    const track = await readTrack(edition, id, origin);
    const {trace, evidence, stops} = track;
    const floor = evidence.parts.at(-1), gaps = trace.receipt.gaps;
    assert.equal(trace.origin, origin, id);
    assert(!trace.receipt.approachOnly && !trace.outlet && !trace.receipt.walls && evidence.canDepart, id);
    if (origin === 'grace_caelid_sellia_hideaway') {
      checkSelliaApproach(trace);
      sellia++;
    }
    if (scope.prefix) assert.deepEqual(evidence.links.map(link => link.kind), scope.prefix, id);
    assert(gaps.length && gaps.length === evidence.links.length && evidence.links.every((link, i) =>
      link.forward && link.kind === gaps[i].reason &&
      (scope.prefix ? scope.prefix[i] === link.kind : ['native_transfer', 'stone_steps'].includes(link.kind))), id);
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
  assert.equal(sellia, viaduct ? 40 : 0);
  assert.equal(traces.size, bindings.size);
  assert.equal(await hash([indices, ids.map(key => traces.get(key))]), digest, 'verified local floors');
  return {...catalog, sources};
}
