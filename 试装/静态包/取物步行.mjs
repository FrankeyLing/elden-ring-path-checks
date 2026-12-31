import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {digest} from '@elden-ring-path/program/release';
import {reviewedLandings} from './取物步行基线.mjs';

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
    assert.equal(preserved.size, review.preserved, 'preserved pickups');
    for (const key of preserved) {
      const pickup = pickups.get(key);
      assert(!pickup.rerouted, key);
      pickup.preserved = true;
    }
  }
  return {...current, sources};
}

// Bind each new instruction and every junction anchor to the archived route bytes.
// 将新版指引和每个岔口锚点都绑定到原始路线文件。
export async function verifyPickupProofs(pickups, originals, review) {
  const evidence = new Map();
  for (const [key, {origin, proof, preserved}] of pickups) {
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

export function checkPickupLanding(walk, source, {origin, meters, proof, rerouted}) {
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
      assert(link.reverse === true && Math.hypot(...delta) < .1, id);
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
      assert(Number.isSafeInteger(entity) && entity > 0 && link.reverse === false, id);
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
