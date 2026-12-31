import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {digest} from '@elden-ring-path/program/release';
import {alignedLandings, reviewedLandings} from './取物步行基线.mjs';

import {bindDetours, checkDetourProof} from './低处绕行.mjs';

const hash = value => digest(Buffer.from(JSON.stringify(value)));
const castleFront = 'grace_castle_front';
const roadOfIniquity = 'grace_altus_plateau_mt_gelmir_road_of_iniquity';

async function reconcile(rows, count, expected, label) {
  assert.equal(rows.size, count, label);
  const ordered = Object.fromEntries([...rows.keys()].sort().map(key => [key, rows.get(key)]));
  assert.equal(await hash(ordered), expected, label);
}

// Keep the original catalog intact. A single walk may serve multiple rewards at one stance.
// 保留完整目录。同一取物站位上的多件奖励可能共用一条路线。
export async function reviewPickupSites(current, original, review, pickups) {
  let shadow = 0, underground = 0, rerouted = 0;
  const previous = new Map(original.sources.map(source => [source.sourceId, source]));
  const bindings = new Map();
  const sources = current.sources.map(source => {
    const sites = new Map(previous.get(source.sourceId).sites.map(site => [site.siteId, site.access]));
    return {...source, sites: source.sites.map(site => {
      const before = sites.get(site.siteId);
      const replacement = before?.level === 'walk' && before.meters !== site.access.meters;
      if (site.access.level !== 'walk' || (!replacement && before?.level !== 'recorded')) return site;
      if (replacement) rerouted++;
      const {routeId, origin} = before;
      const {meters} = site.access;
      assert.match(routeId, /^walk-/);
      if (site.position.layer === 'M10') shadow++;
      else if (site.position.layer === 'M01') underground++;
      else assert.equal(site.position.layer, 'M00', routeId);
      assert(Number.isSafeInteger(meters) && meters > 0, routeId);
      assert.deepEqual(site.access, {...before, level: 'walk', meters}, routeId);
      assert(!bindings.has(site.siteId), site.siteId);
      bindings.set(site.siteId, [source.sourceId, routeId, origin, meters]);
      const record = replacement ? {origin, meters, rerouted: true} : {origin, meters};
      if (pickups.has(routeId)) assert.deepEqual(pickups.get(routeId), record, routeId);
      else pickups.set(routeId, record);
      return {...site, access: before};
    })};
  });
  await reconcile(bindings, review.sites, review.bindings, 'pickup sites');
  assert.equal(shadow, review.shadow ?? 0, 'shadow pickups');
  assert.equal(underground, review.underground ?? 0, 'underground pickups');
  assert.equal(rerouted, review.rerouted ?? 0, 'rerouted pickups');
  assert.equal(pickups.size, review.routes, 'pickup routes');
  if (review.preserved !== undefined) {
    // The binding digest fixes the entire roster. Remove every pre-existing landing before marking new walks.
    // 整份站位摘要已锁定路线清单。先逐条扣除旧落脚点，余下的路线须与原始轨迹一致。
    const preserved = new Set(pickups.keys());
    for (const key of reviewedLandings) assert(preserved.delete(key), 'Missing reviewed landing: ' + key);
    if (review.aligned !== undefined) {
      assert.equal(alignedLandings.length, review.aligned, 'surveyed seam count');
      for (const key of alignedLandings) {
        assert(preserved.delete(key), 'Missing surveyed seam: ' + key);
        const pickup = pickups.get(key);
        assert(!pickup.rerouted, key);
        pickup.aligned = true;
      }
    }
    if (review.detours !== undefined) bindDetours(preserved, pickups, review.detours);
    assert.equal(preserved.size, review.preserved, 'preserved pickups');
    for (const key of preserved) {
      const pickup = pickups.get(key);
      assert(!pickup.rerouted, key);
      pickup.preserved = true;
    }
  }
  return {...current, sources};
}

// Keep outward-only caves distinct from separately surveyed ladders and lifts.
// 单向洞窟与另行复核返程的梯子和升降机须分别核对。
const crossings = new Set([
  'grace_scadu_altus_main_recluses_river_downstream', 'grace_altus_plateau_main_seethewater_cave',
  'grace_caelid_dragonbarrow_cave', 'grace_limgrave_weeping_peninsula_tombsward_cave',
  'grace_gravesite_plain_stone_coffin_fissure_fissure_cross', 'grace_mountaintops_main_cave_of_forlorn',
]);

// Signed rises and floors distinguish these four openings from the drops beyond them.
// 用原始高差及所在地图区分四处门洞和穿门后的跳落点。
const thresholds = new Map([
  ['grace_limgrave_weeping_peninsula_tombsward_catacombs', ['m30_00_00_00', .1274]],
  ['grace_altus_plateau_main_unsightly_catacombs', ['m30_12_00_00', -.0028]],
  ['grace_gravesite_plain_main_scorched_ruins', ['m61', -.0099]],
  ['grace_land_of_the_tower_rauh_base_temple_town_ruins', ['m61', -.309]],
]);

export function checkPickupChange(id, proof, previous, pickup, caves) {
  if (pickup?.detour) return checkDetourProof(id, proof, previous);
  const expected = {...previous, digest: proof.digest};
  // For the first ascent, the raw mesh already exposed both directions. Bind those unchanged proofs too.
  // 原始地面已经为第一处上跳登记了两个方向，所以凭据未变的路线也须逐条核对。
  const ledge = pickup?.origin === 'grace_stormhill_shack' ? .7536
    : pickup?.origin === 'grace_limgrave_weeping_peninsula_church_of_pilgrimage' ? .92 : 0;
  if (ledge && pickup.preserved && previous.links[0]?.rise === ledge && proof.links[0]?.reverse) {
    const [first, second] = previous.links;
    assert.deepEqual(first, {kind: 'native_transfer', rise: ledge, forward: true, reverse: true, meters: 0}, id);
    assert(previous.canDepart && previous.parts.every(p => p.reverse && p.floor === 'm60'), id);
    assert(previous.links.length === 1 || (previous.links.length === 2 && ledge === .7536), id);
    if (second) assert.deepEqual(second, {kind: 'stone_steps', rise: 1.0997, forward: true, reverse: false, meters: 0}, id);
    assert.deepEqual(proof, {...expected, links: previous.links.map(link => ({...link, reverse: true}))}, id);
    pickup.returnLeap = true;
    return;
  }
  if (isDeepStrictEqual(proof, expected)) return;
  assert.equal(pickup?.preserved, true, id);
  if (caves && crossings.has(pickup.origin)) {
    assert(previous.links.some(link => link.reverse), id);
    assert(previous.links.every(link => link.forward && ['native_transfer', 'stone_steps'].includes(link.kind)), id);
    assert.deepEqual(proof, {...expected, links: previous.links.map(link => ({...link, reverse: false}))}, id);
    pickup.cave = true;
    return;
  }
  if (thresholds.has(pickup.origin) && previous.links[0]?.kind === 'stone_steps') {
    const [floor, rise] = thresholds.get(pickup.origin);
    assert(previous.canDepart && previous.parts.length === 2, id);
    assert(previous.parts.every(part => part.reverse && part.floor === floor), id);
    assert.deepEqual(previous.links, [{kind: 'stone_steps', forward: true, reverse: false, meters: 0, rise}], id);
    assert.deepEqual(proof, {...expected, links: [{...previous.links[0], reverse: true}]}, id);
    pickup.returnThreshold = true;
    return;
  }
  const rides = previous.links.filter(link => ['event_lift', 'paired_lift', 'ladder'].includes(link.kind));
  if (rides.length) {
    assert(previous.parts.every(p => p.reverse && p.floor === previous.parts[0].floor), id);
    const links = previous.links.map(link => {
      if (rides.includes(link)) {
        assert(link.forward && !link.reverse && !Object.hasOwn(link, 'offsetY'), id);
        assert(link.meters === 0 && Math.abs(link.rise) > 2, id);
        return {...link, reverse: true};
      }
      assert(link.kind === 'map_edge' && link.forward && link.reverse, id);
      return link;
    });
    assert.deepEqual(proof, {...expected, links}, id);
    if (rides.some(link => link.kind === 'ladder')) {
      const kinds = previous.links.map(link => link.kind);
      if (kinds[0] === 'paired_lift') {
        const morne = pickup.origin === 'grace_limgrave_weeping_peninsula_castle_morne_lift';
        assert(morne || pickup.origin === 'grace_altus_plateau_main_wyndham_catacombs'
          || pickup.origin === 'grace_liurnia_of_the_lakes_ruin_strewn_precipice_ruin_strewn_precipice', id);
        assert(kinds.length === 2 || (morne && kinds.length === 3), id);
        assert(kinds.slice(1).every(kind => kind === 'ladder'), id);
      } else if (!kinds.every(kind => kind === 'ladder')) {
        assert.deepEqual(kinds, ['ladder', 'event_lift'], id);
      }
    } else pickup.returnRide = true;
    return;
  }
  const [ascent, ...rest] = previous.links;
  assert(ascent?.kind === 'native_transfer' && ascent.forward && ascent.reverse, id);
  assert(ascent.rise > 0 && ascent.rise <= 1.2 && !Object.hasOwn(ascent, 'offsetY'), id);
  assert(!rest.length || (rest.length === 1 && rest[0].kind === 'stone_steps' && !rest[0].reverse), id);
  assert.deepEqual(proof, {...expected, links: [{...ascent, reverse: false}, ...rest]}, id);
  pickup.outbound = true;
}

// Bind each new instruction and every junction anchor to the archived route bytes.
// 将新版指引和每个岔口锚点都绑定到原始路线文件。
export async function verifyPickupProofs(pickups, originals, review) {
  const evidence = new Map();
  const ascents = [], caves = [], rides = [], climbs = [], leaps = [], doors = [];
  for (const [key, {origin, proof, preserved, outbound, cave, returnRide}] of pickups) {
    if (cave) {
      assert(preserved && !outbound && proof.links.every(link => link.reverse === false), key);
      caves.push(key);
    }
    if (returnRide) rides.push(key);
    if (pickups.get(key).returnLeap) leaps.push(key);
    if (pickups.get(key).returnThreshold) doors.push(key);
    if (proof?.links.some(link => link.kind === 'ladder' && link.reverse)) {
      assert(proof.canDepart && proof.parts.every(p => p.reverse && p.floor === proof.parts[0].floor), key);
      assert(proof.links.every(link => link.forward && link.reverse && link.meters === 0
        && !Object.hasOwn(link, 'offsetY') && Math.abs(link.rise) > 2
        && ['ladder', 'event_lift', 'paired_lift'].includes(link.kind)), key);
      climbs.push(key);
    }
    if (outbound) {
      assert(preserved && proof.links[0].reverse === false, key);
      ascents.push(key);
    }
    const reference = originals.get(key);
    assert.equal(reference?.origin, origin, key);
    assert.equal(proof?.routeId, key, key);
    if (preserved) {
      assert.equal(proof.canDepart, true, key);
      assert(proof.parts.length > 0 && proof.parts.every(part => part.reverse === true), key);
      assert.equal(proof.parts.length, proof.links.length + 1, key);
      assert(proof.links.every(link => link.forward === true), key);
    }
    evidence.set(key, [reference.sha256, proof.digest, await hash(proof)]);
  }
  assert.equal(climbs.length, review.returnClimbs ?? 0, 'ladder returns');
  if (climbs.length) {
    // Compare each edition with its own exact roster, including the earlier shadow-only survey.
    // 逐版核对完整名单，保留早期只复核幽影之地梯子的名单。
    const roster = new Map([
      [60, 'f148b3b620fde7342708f3362f68e9d869b1658af95ed65ce3ee5fc5cb292e7f'],
      [330, '83f8362ea6fee3177b950e2ba6bca6e61e43de9b5dc24ca7d9e8086c98e95df5'],
      [344, '3060f6a6e42d805364244ea171804981dc2c6c2af01421469284d90c7dc40f53'],
    ]).get(climbs.length);
    assert.equal(await hash(climbs.sort()), roster, 'surveyed ladder return roster');
    for (const id of climbs) pickups.get(id).returnClimb = true;
  }
  assert.equal(rides.length, review.returnRides ?? 0, 'lift returns');
  if (rides.length) {
    assert.equal(await hash(rides.sort()), '8486067fc74bac977cdef03a3d117094ae086e63d56f8fb28db443eaafb86fc5',
      'surveyed lift return roster');
  }
  assert.equal(ascents.length, review.outbound ?? 0, 'outbound ascents');
  assert.equal(doors.length, review.returnThresholds ?? 0, 'doorway returns');
  if (doors.length) {
    assert.equal(await hash(doors.sort()), '2cbe069f0db5ae0b209de5439208cf3ef2190eb41dc0e9389212bc419347a1db',
      'surveyed doorways');
  }
  assert.equal(leaps.length, review.returnLeaps ?? 0, 'ledge returns');
  assert(!(ascents.length && leaps.length), 'mixed ledge surveys');
  if (ascents.length || leaps.length) {
    assert.equal(await hash([...ascents, ...leaps].sort()), '0a2c0ff189211e11eeb5e95ddde251e741dd68f019896a2f7e68689bcc1db8a1',
      'surveyed ascent roster');
  }
  assert.equal(caves.length, review.caves ?? 0, 'outbound cave crossings');
  if (caves.length) {
    assert.equal(await hash(caves.sort()), '369ac49766f57b8a02780e7bd3076050c4f9d7bc34937320daf243202658bfc1',
      'surveyed cave roster');
  }
  await reconcile(evidence, review.routes, review.evidence, 'pickup evidence');
}

// Match each ladder to its approach, floor and signed displacement in tenths of a millimetre.
// 按出发赐福核对梯子所在的地面和有向位移，位移以十分之一毫米计。
const ladderDescents = new Map([
  ['grace_castle_ensis_checkpoint', ['m61', [9064, -108680, -4226], '面向东南']],
  ['grace_altus_plateau_main_shaded_castle_inner_gate', ['m60', [10508, -74743, 14], '朝东站好']],
  ['grace_liurnia_of_the_lakes_main_black_knife_catacombs', ['m30_05_00_00', [0, -51620, -11921], '朝南站好']],
  ['grace_leyndell_royal_capital_main_lower_capital_church', ['m11_00_00_00', [-5000, -30421, 8660], '面向西北']],
  ['grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside',
    ['m35_00_00_00', [7071, -99997, -7071], '朝东南站好']],
]);

// A replacement may move the corridor, but must still serve the same two endpoints both ways.
// 改道可以绕过封墙，起终点和双向通行许可必须保留。
function checkReturn(walk, source, meters) {
  const {id, parts, retrace} = walk;
  assert(source.retrace && parts.length === 1 && !source.receipt.gaps?.length, id);
  assert.deepEqual(Object.keys(retrace).sort(), ['labels', 'length', 'steps'], id);
  assert(Array.isArray(retrace.steps) && Array.isArray(retrace.labels), id);
  assert.equal(retrace.length, meters, id);
  assert.equal(retrace.labels.length, retrace.steps.length, id);
  assert.equal(retrace.steps[0][1], 0, id);
  assert.equal(retrace.steps.at(-1)[1], parts[0].points.length - 1, id);
  let last = -1;
  for (const [part, index] of retrace.steps) {
    assert(part === 0 && Number.isSafeInteger(index) && index > last, id);
    last = index;
  }
}

const coast = 'grace_gravesite_plain_cerulean_coast_cerulean_coast_west';
const shortApproaches = new Set([
  'walk-232f648bfe71a4', 'walk-510987133f7f9b', 'walk-657b580bcbe23b', 'walk-fe08a08c364c66',
]);

// Recompute each station in the signed interval. Preserve the exact approach, guide and direction.
// 从原始边界区间复算两侧站位。其余轨迹、指引和通行方向必须逐项相同。
function checkSeam(walk, source, proof) {
  const {id, parts, origin} = walk;
  assert.equal(parts.length, 2, id);
  assert.equal(proof.links[0].kind, 'map_edge', id);
  assert.equal(proof.links[0].reverse, origin !== coast, id);
  assert.deepEqual(walk.guide, source.guide, id);
  const gap = source.receipt.gaps[0];
  const edge = gap.boundary ?? gap.subedge;
  const along = shortApproaches.has(id) ? .4 : .5;
  const inset = gap.subedge ? .25 : .5;
  for (const [i, side] of ['left', 'right'].entries()) {
    const prior = source.parts[i].points, current = parts[i].points;
    const [u, v] = edge[side].interval;
    const index = i ? 0 : prior.length - 1;
    const rest = points => i ? points.slice(1) : points.slice(0, -1);
    assert.deepEqual(rest(current), rest(prior), id);
    assert.equal(current[index].length, 3, id);
    for (const [axis, old] of prior[index].entries()) {
      const expected = ((1 - along) * u[axis] + along * v[axis]) * (1 - inset) + inset * old;
      const actual = current[index][axis];
      assert.equal(actual, Number(actual.toFixed(4)), id);
      assert(Math.abs(actual - expected) <= .00005000001, id);
    }
  }
}

export function checkPickupLanding(walk, source, {origin, meters, proof, rerouted, aligned, returnClimb = false}) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(source.origin, origin, id);
  assert(!receipt.crossMap && !source.returnParts?.length, id);
  if (rerouted) checkReturn(walk, source, meters);
  else assert(!source.retrace, id);
  assert.equal(parts.length, source.parts.length, id);
  assert.equal(proof.canDepart, true, id);
  assert.equal(parts.length, proof.parts.length, id);
  assert.equal(proof.links.length, parts.length - 1, id);
  assert.equal(receipt.gaps.length, proof.links.length, id);
  assert.equal(source.receipt.gaps?.length ?? 0, proof.links.length, id);
  assert.deepEqual(parts[0].points[0], source.parts[0].points[0], id);
  assert.deepEqual(parts.at(-1).points.at(-1), source.parts.at(-1).points.at(-1), id);
  const spans = proof.parts.map(({floor, anchors, reverse}, i) => {
    // Several dungeons project onto the surface map but retain their own floor identifiers.
    // 地下墓地会显示在地表底图上，其地面仍使用场景自己的编号。
    assert.equal(reverse, true, id);
    assert(anchors.length >= 2 && anchors[0] && anchors.at(-1), id);
    for (const [file] of source.parts[i].faces) {
      assert.match(file, /^[nq]\d{2}(?:_\d{2}){3}[_.]/, id);
      assert.equal(floor, 'm' + file.slice(1, /^[nq]6[01]_/.test(file) ? 3 : 12), id);
    }
    return [floor, anchors.length, guide.steps.filter(step => step[0] === i).length];
  });
  if (aligned) checkSeam(walk, source, proof);
  let jumps = 0, seams = 0, ladders = 0, descents = 0;
  const transfers = guide.steps.filter(step => step.at(-1) === '衔接');
  assert.equal(transfers.length, proof.links.length, id);
  const gaps = receipt.gaps.map(({reason, detail}, i) => {
    const link = proof.links[i];
    const prior = source.receipt.gaps[i];
    const rebuiltLadder = reason === 'ladder' && prior.reason === 'native_transfer';
    if (!rebuiltLadder) assert.equal(prior.reason, reason, id);
    assert.equal(reason, link.kind, id);
    assert(link.forward === true && link.meters === 0 && !Object.hasOwn(link, 'offsetY'), id);
    if (reason !== 'ladder') assert.equal(transfers[i][4], detail, id);
    const start = parts[i].points.at(-1), end = parts[i + 1].points[0];
    const delta = end.map((x, axis) => x - start[axis]);
    assert(Math.abs(delta[1] - link.rise) < .0001, id);
    if (reason === 'map_edge') {
      if (!aligned) assert.equal(link.reverse, true, id);
      assert(Math.hypot(...delta) < .1, id);
      if (origin === roadOfIniquity) {
        // The revised crossing moves the approach south along the same edge. Derive the cue from the first turn.
        // 新站位沿原共边南移。按接缝后第一个转弯的位置复核指引。
        assert.equal(parts.length, 2, id);
        assert(proof.parts.every(p => p.floor === 'm60'), id);
        assert.deepEqual(delta.map(n => Math.round(n * 10000)), [-207, 286, 483], id);
        const [, turn, west] = parts[1].points;
        assert(turn[2] > end[2] && west[0] < turn[0], id);
        const meters = Math.round(Math.hypot(...turn.map((n, j) => n - end[j])));
        assert.equal(meters, 10, id);
        assert.match(prior.detail, /向北沿坡走约 9 米/, id);
        assert.equal(detail, `往西走到平缓的岩面，转向北沿坡走约 ${meters} 米。接近前方的岩壁时向西拐。`, id);
      } else {
        assert.equal(detail, prior.detail, id);
      }
      seams++;
    } else if (rebuiltLadder) {
      assert(ladderDescents.has(origin) && parts.length === 2 && link.reverse === false, id);
      const [floor, displacement, facing] = ladderDescents.get(origin);
      assert(proof.parts.every(p => p.floor === floor), id);
      assert.deepEqual(delta.map(n => Math.round(n * 10000)), displacement, id);
      assert.equal(link.rise, displacement[1] / 10000, id);
      const metersDown = Math.round(-displacement[1] / 100) / 100;
      const cue = transfers[i][4];
      if (origin === 'grace_castle_ensis_checkpoint') assert.match(guide.steps[0][4], /检查站南侧.*铁门.*升起/, id);
      assert(cue.includes(facing) && cue.endsWith('约 ' + Math.round(metersDown) + ' 米。'), id);
      assert.match(cue, /出现攀爬提示后，沿梯子(向下爬|下行)/, id);
      assert.equal(detail, `在梯顶正对梯子站好。出现攀爬提示后，沿梯子向下约 ${metersDown} 米。`, id);
      ladders++;
    } else if (reason === 'ladder') {
      // Native ladder events change eligibility only. Retain every approach point and instruction.
      // 原生梯子仅改变取物地点的通行资格，沿路坐标和提示须逐项保留。
      const {entity, registration, up, scene} = prior.ladder;
      assert.equal(parts.length, 2, id);
      assert(Number.isSafeInteger(entity) && entity > 0 && link.reverse === returnClimb, id);
      assert(registration.length === 4 && registration.every(Number.isSafeInteger), id);
      assert.equal(up, link.rise > 0, id);
      assert(link.rise !== 0 && Math.abs(Math.hypot(delta[0], delta[2]) - 1) < .0001, id);
      assert(proof.parts.every(p => p.floor === (/^m6[01]_/.test(scene) ? scene.slice(0, 3) : scene)), id);
      assert.deepEqual(parts.map(p => p.points), source.parts.map(p => p.points), id);
      assert.deepEqual(guide, source.guide, id);
      assert.equal(detail, prior.detail, id);
      assert.match(detail, up ? /梯底.*攀爬提示.*向上/ : /梯顶.*攀爬提示.*向下/, id);
      ladders++;
    } else {
      assert(reason === 'native_transfer' && link.reverse === false && link.rise < 0, id);
      assert.match(detail, /跳/, id);
      // All eleven forks begin below the same one-way ledge.
      // 十一处岔口共用同一处单向下落，逐条核对起跳和落脚方向。
      if (origin === castleFront) {
        assert.equal(parts.length, 2, id);
        assert(proof.parts.every(p => p.floor === 'm61'), id);
        assert.deepEqual(delta.map(n => Math.round(n * 10000)), [21565, -109966, -893], id);
        assert.equal(link.rise, -10.9966, id);
        assert.match(detail, /面向东.*下方约 11 米.*助跑.*朝东跳/, id);
        assert.match(transfers[i][6], /无法原路跳回/, id);
        descents++;
      }
      jumps++;
    }
    return {reason, detail};
  });
  const rebuilt = parts.some(({points}, i) => !isDeepStrictEqual(points, source.parts[i].points));
  const approved = {from: origin, meters, relief: guide.relief, parts: spans, crossMap: false};
  return {approved, gaps, counts: {rebuilt: Number(rebuilt), jumps, seams,
    ...(ladders && {ladders}), ...(descents && {descents})}};
}
