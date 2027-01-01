import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {digest} from '@elden-ring-path/program/release';
import {alignedLandings, reviewedLandings} from './取物步行基线.mjs';

import {bindArcades, checkArcadeProof} from './关卡拱廊.mjs';
import {bindMeasuredFloors, checkFloorProof} from './实测站位.mjs';
import {bindBranches, checkBranchProof} from './城墙取物.mjs';
import {tunnel, moatChange, checkMoatRoster, checkMoatProof} from './护城河步道.mjs';
import {groundChange, checkGroundRoster, checkGroundProof} from './共用山坡.mjs';
import {bindIntermediateReturns, bindRunways, bindDetours, bindReturnSteps, checkDetourProof, checkStepLanding, verifyWestJunctions} from './低处绕行.mjs';

const hash = value => digest(Buffer.from(JSON.stringify(value)));
const grotto = 'grace_altus_plateau_main_perfumer_s_grotto';
const fogRift = 'grace_shadow_realm_fog_rift_catacombs';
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
      const {routeId} = before;
      const {meters, origin} = site.access;
      const change = origin === before.origin ? {} : origin === tunnel ? moatChange(before, site) : groundChange(before, site);
      assert.match(routeId, /^walk-/);
      if (site.position.layer === 'M10') shadow++;
      else if (site.position.layer === 'M01') underground++;
      else assert.equal(site.position.layer, 'M00', routeId);
      assert(Number.isSafeInteger(meters) && meters > 0, routeId);
      assert.deepEqual(site.access, {...before, level: 'walk', origin, meters}, routeId);
      assert(!bindings.has(site.siteId), site.siteId);
      bindings.set(site.siteId, [source.sourceId, routeId, origin, meters]);
      const record = replacement ? {origin, meters, rerouted: true} : {origin, meters, ...change};
      if (review.caves === 225 && origin === grotto && before.meters === meters + 1) {
        assert(!replacement && origin === before.origin, routeId);
        record.shortLedge = true;
      }
      if (review.stairDescents && origin === fogRift && meters === before.meters + 1) {
        assert(before.origin === origin && before.level === 'recorded' && site.position.layer === 'M10', routeId);
        record.stairDescent = true;
      }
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
    for (const [id, pickup] of pickups) if (pickup.stairDescent) preserved.delete(id);
    assert.equal(pickups.size - preserved.size, review.stairDescents ?? 0, 'stair descents');
    for (const [id, pickup] of pickups) if (pickup.priorOrigin) preserved.delete(id);
    for (const key of reviewedLandings) assert(preserved.delete(key), 'Missing reviewed landing: ' + key);
    if (review.aligned !== undefined) {
      assert.equal(alignedLandings.length, review.aligned, 'surveyed seam count');
      const shores = [];
      for (const key of alignedLandings) {
        assert(preserved.delete(key), 'Missing surveyed seam: ' + key);
        const pickup = pickups.get(key);
        assert(!pickup.rerouted, key);
        pickup.aligned = true;
        if (review.returnCoast && pickup.origin === coast) {
          pickup.returnCoast = true;
          shores.push(key);
        }
      }
      assert.equal(shores.length, review.returnCoast ?? 0, 'coast returns');
      if (shores.length) {
        assert.equal(await hash(shores.sort()), '1094e4f4c69f70af2bc7546b9583ef0ea269c3b59f73bb0f4443800550f5bb99',
          'surveyed coast walks');
      }
    }
    if (review.branches !== undefined) bindBranches(preserved, pickups, review.branches, review.passageTurns);
    if (review.detours !== undefined) {
      const count = bindRunways(preserved, pickups, review);
      bindDetours(preserved, pickups, review.detours - count, review.caveSlopes, review.seamDetours, review.snowLeaps);
    }
    bindIntermediateReturns(pickups, review);
    if (review.returnSteps) bindReturnSteps(preserved, pickups, review.returnSteps);
    if (review.arcades) bindArcades(preserved, pickups, review.arcades);
    if (review.measuredFloors) bindMeasuredFloors(preserved, pickups, review.measuredFloors);
    if (review.liftStops) bindLiftStops(preserved, pickups, review.liftStops);
    if (review.returnSeams) {
      assert.equal(review.returnSeams, bridgeMeters.size);
      for (const [key, [, meters]] of bridgeMeters) {
        assert(preserved.delete(key), key);
        const pickup = pickups.get(key);
        assert.equal(pickup.origin, 'grace_altus_plateau_main_windmill_village', key);
        assert.equal(pickup.meters, meters, key);
        pickup.returnSeam = true;
      }
    }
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

// Bind each measured return to its own victory event, including gates on the same map.
// 同一张地图上的战场也有各自的胜利条件，验收须逐道核对。
const arenas = new Map([
  ['grace_shadow_keep_scaduview', ['m61', .19, 'flag:2049480800']],
  ['grace_debate_parlor', ['m14_00_00_00', .005, 'flag:14000850']],
  ['grace_gravesite_plain_stone_coffin_fissure_garden_of_deep_purple', ['m22_00_00_00', .0156, 'flag:22000800']],
  ['grace_church_of_bud', ['m61', .0211, 'flag:2044450800']],
]);

// The door opens from the grace side. Every reward uses the same ordered pair of anchors.
// 正门可从赐福一侧推开。各处取物路线都必须按同一顺序通过门两侧的锚点。
const cathedral = new Set(['walk-16a4fa37bcd699', 'walk-528d01c741fdf7', 'walk-7edf9bf159f1e1']);

// A stop may move only along the same continuous floor on the recorded side of the shaft.
// 站位只能沿井口原有一侧的连续地面移动。
const stops = new Map([
  ['grace_crumbling_beast_grave_depths', {
    floor: 'm13_00_00_00', station: 13002512, side: 1, trim: 2, rise: -82.0131, point: [-170.1795, -44.023, 203.5445],
    routes: [
      'walk-265f5acccc255e', 'walk-2715da1e54f1d3', 'walk-4831f5f330c3c7', 'walk-5dc6b8b7831133',
      'walk-5fb1ed768044a0', 'walk-75054a0b32aac6', 'walk-7be97f3ba7878e', 'walk-7c13ddfed2f235',
      'walk-8697f436e0d305', 'walk-ae65db1191c09b', 'walk-bb2f1b6adf4cd1',
    ],
  }],
  ['grace_farum_dragon_temple_lift', {
    floor: 'm13_00_00_00', station: 13002517, side: 1, trim: 8, rise: -49.0, point: [-69.096, -50.0, 507.6379],
    routes: [
      'walk-0a6ff3adfa2cc4', 'walk-2683771a243d9a', 'walk-2f7bf4b72164da', 'walk-404906c8f43106',
      'walk-58404ecee57a6b', 'walk-5a9c032cb309b5', 'walk-60fbce9e4077d3', 'walk-6714c11607840d',
      'walk-7ee3144312c2b6', 'walk-dc23dced39d9d0',
    ],
  }],
  ['grace_erdtree_sanctuary', {
    floor: 'm11_00_00_00', station: 11002526, side: 0, trim: 2, rise: -22.487, point: [-199.7362, 20.55, -362.6774],
    routes: [
      'walk-3bab8fb780b1f7', 'walk-65361002b31125', 'walk-b309542d9b2777', 'walk-baf694dc47d469',
    ],
  }],
  ['grace_leyndell_capital_of_ash', {
    floor: 'm11_05_00_00', station: 11052526, side: 1, trim: 2, rise: 22.487, point: [-199.9087, 20.55, -362.7357],
    routes: [
      'walk-635245ec9ba43b',
    ],
  }],
]);
const ladderRoutes = new Set(['walk-265f5acccc255e', 'walk-7be97f3ba7878e']);

function bindLiftStops(preserved, pickups, count) {
  let found = 0;
  for (const [origin, stop] of stops) {
    for (const id of stop.routes) {
      assert(preserved.delete(id), id);
      const pickup = pickups.get(id);
      assert.equal(pickup?.origin, origin, id);
      assert(!pickup.rerouted && !pickup.priorOrigin, id);
      pickup.liftStop = stop;
      found++;
    }
  }
  assert.equal(found, count, 'lift stops');
}

function checkStopProof(id, proof, previous, pickup) {
  const {side, floor, rise} = pickup.liftStop;
  const climb = ladderRoutes.has(id);
  const links = [{kind: 'paired_lift', forward: true, reverse: false, meters: 0, rise}];
  if (climb) links.push({kind: 'ladder', forward: true, reverse: false, meters: 0, rise: 28.2265});
  assert.deepEqual(previous.links, links, id);
  assert(previous.canDepart && previous.parts.length === links.length + 1, id);
  assert(previous.parts.every(p => p.floor === floor && p.reverse), id);
  const parts = previous.parts.slice();
  const {anchors} = proof.parts[side];
  const fixed = side ? -1 : 0;
  assert(anchors.length >= 2 && anchors.at(fixed) === parts[side].anchors.at(fixed), id);
  assert.match(anchors.at(side ? 0 : -1), /^[0-9a-f]{24}$/, id);
  parts[side] = {...parts[side], anchors};
  assert.deepEqual(proof, {...previous, digest: proof.digest, parts,
    links: links.map(link => ({...link, reverse: true}))}, id);
  if (!climb) pickup.returnRide = true;
}

export function checkStopTrace(walk, source, pickup) {
  const {id, parts, guide} = walk;
  const {side, trim, station, point} = pickup.liftStop;
  const gaps = source.receipt.gaps;
  assert.equal(source.origin, pickup.origin, id);
  assert.equal(gaps[0].landmarks[side].entity, station, id);
  assert.equal(parts.length, gaps.length + 1, id);
  assert.deepEqual(walk.receipt.gaps, gaps.map(({reason, detail}) => ({reason, detail})), id);
  assert.deepEqual(Object.keys(guide).sort(), ['labels', 'length', 'levels', 'relief', 'steps'], id);
  const spans = parts.map(({points}, i) => {
    const old = source.parts[i];
    assert.equal(points.length, pickup.proof.parts[i].anchors.length, id);
    if (i !== side) assert.deepEqual(points, old.points, id);
    else {
      const retained = side ? old.trace.slice(trim) : old.trace.slice(0, -trim);
      assert.deepEqual(points.at(side ? 0 : -1), point, id);
      assert.deepEqual(points[0], retained[0], id);
      assert.deepEqual(points.at(-1), retained.at(-1), id);
      let cursor = 0;
      for (const p of points) {
        while (cursor < retained.length && !isDeepStrictEqual(p, retained[cursor])) cursor++;
        assert(cursor++ < retained.length, id);
      }
    }
    const steps = guide.steps.filter(step => step[0] === i);
    if (i < gaps.length) assert.match(steps.at(-1)[3], i ? /梯/ : /升降机/, id);
    return [null, points.length, steps.length];
  });
  return {parts: spans, crossMap: false, from: pickup.origin, meters: pickup.meters, relief: guide.relief};
}

// A second action may lead to another floor on the same shaft. Keep every intermediate landing.
// 同一座竖井可以通往不同楼层，核验时须保留每次换乘的落脚点。
const platformLandings = new Set([
  '1c34093c6614cba7ffcbf303', '1ef54e0bbfc5840cb7fa1a6d', '2229afe15d8ba95d7da969ca', '299aa17d6a7f293599aa99c4',
  '33531b7326765d7d3f71dfb7', '51ca3f73c7f37b345dfd2e34', '520a744f65806d77ee8bbc90', '5a66d0a9f0b845d38fbcb5e4',
  '654e7e09c09eb4a8f68b888e', '8c332514eb4996b314ac63f3', '9335510b11e5befebdd3678b', '98c63dbd302510f24249e3c8',
  'b314a5b53ed4c6b4dc3c9858', 'bd10019bbe7e4b3f1d5b1fb2', 'c39631f3d903c22ebeb87cb0', 'c75ff807a3c102307d04e7ce',
  'dca0ade960f23843ea1a98bb', 'e36cbc0756cf26d2a95afca8', 'e81503748c67b61e481c74ea', 'fa6b10e9d9915a892680eaf7',
]);

const timedDrops = new Map([
  ['m30_07_00_00', [2, '11156f2b37b884edf096627a', '988298ac8182be244f524ffd', -10.111]],
]);

function timedDrop(proof, i) {
  const stop = timedDrops.get(proof.parts[0].floor);
  return stop?.[0] === i && proof.parts[i].anchors.at(-1) === stop[1]
    && proof.parts[i + 1]?.anchors[0] === stop[2] && proof.links[i].rise === stop[3];
}

// The new launch pad and landing are shared by all lower-hall pickups.
// 前往下层大厅的取物路线共用楼梯平台和落脚点。
const stairStamp = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function checkStairProof(id, proof, previous, pickup) {
  assert.equal(pickup.origin, fogRift, id);
  assert(previous.canDepart && previous.links.length >= 3 && previous.links[2].kind === 'paired_lift', id);
  assert(previous.parts.every(p => p.floor === 'm40_00_00_00' && p.reverse), id);
  const original = {kind: 'native_transfer', rise: -10.4027, meters: 0, forward: true, reverse: false};
  assert.deepEqual(previous.links[1], original, id);
  const anchors = p => stairStamp(p.parts.slice(1, 3).map(part => part.anchors));
  assert.equal(anchors(previous), '5ae3254e07d039eeccec225157a87fed2a319dfb2f7b00ddcef693b3bfccab9e', id);
  assert.equal(anchors(proof), 'adf90738b0d47ea102c0ec15bd870e2f38daab5950f0b837d42bc2b530f846b6', id);
  const parts = previous.parts.map((part, i) => i === 1 || i === 2 ? {...part, anchors: proof.parts[i].anchors} : part);
  const links = previous.links.slice();
  links[1] = {...original, kind: 'stone_steps', rise: -10.0126};
  assert.deepEqual(proof, {...previous, digest: proof.digest, parts, links}, id);
}

export function checkStairTrace(walk, source, pickup) {
  const {id, parts, guide} = walk;
  assert.equal(source.origin, fogRift, id);
  assert.equal(source.guide.length + 1, pickup.meters, id);
  assert.equal(source.receipt.gaps[1].reason, 'native_transfer', id);
  assert.deepEqual(Object.keys(guide).sort(), ['labels', 'length', 'levels', 'relief', 'steps'], id);
  assert.deepEqual(guide.levels, source.guide.levels, id);
  assert.equal(source.parts.length, parts.length, id);
  assert.equal(stairStamp(parts.slice(1, 3).map(p => p.points)), '36a411daacfb07264d1189bafa3cc463fb2731d3cdb8a43315aba87b733ed0fa', id);
  const steps = guide.steps.filter(([i]) => i === 1 || i === 2);
  assert.deepEqual(steps.at(-1), source.guide.steps.filter(s => s[0] === 2).at(-1), id);
  assert.equal(stairStamp(steps.slice(0, -1)), 'eb25c9cab86abbe9ec9355e17078284f2ad17e20cdeb7bb4d2e9cb22b4262e7b', id);
  const transfer = steps.find(s => s.at(-1) === '衔接');
  const landing = parts[2].points[0];
  assert.deepEqual(parts[1].points.at(-1), [-201.65, 208.995, 60.4], id);
  assert.deepEqual(landing, [-204.6124, 198.9824, 60.8727], id);
  assert.deepEqual(walk.receipt.gaps, source.receipt.gaps.map(({reason, detail, stones}, i) => {
    if (i === 1) return {reason: 'stone_steps', detail: transfer[4], footholds: [landing]};
    return stones ? {reason, detail, footholds: stones.legs.map(leg => leg.point)} : {reason, detail};
  }), id);
  const spans = parts.map(({points}, i) => {
    assert.equal(points.length, pickup.proof.parts[i].anchors.length, id);
    if (i !== 1 && i !== 2) assert.deepEqual(points, source.parts[i].points, id);
    return [null, points.length, guide.steps.filter(step => step[0] === i).length];
  });
  return {parts: spans, crossMap: false, from: pickup.origin, meters: pickup.meters, relief: guide.relief};
}

const heroLever = '3d6edd717806a674d731d081';

function bladePlatform(proof) {
  return proof.parts[0].floor === 'm30_08_00_00' && proof.parts[1]?.anchors.at(-1) === heroLever;
}

function checkLeverAction(id, proof, previous, pickup) {
  assert.equal(pickup.origin, 'grace_altus_plateau_main_sainted_hero_s_grave', id);
  const gateOnly = previous.parts.length === 4;
  assert(previous.canDepart && (gateOnly || previous.parts.length === 6) && previous.parts[2].anchors[0] === heroLever, id);
  if (gateOnly) assert.equal(previous.parts[3].anchors[0], '75c17aa59daf428390a163ea', id);
  assert(previous.parts.every(p => p.floor === 'm30_08_00_00' && p.reverse), id);
  assert.deepEqual(previous.links.map(link => link.kind),
    ['stone_steps', 'switch_door', 'switch_door', 'event_lift', 'stone_steps'].slice(0, gateOnly ? 3 : 5), id);
  assert.deepEqual(previous.links.map(link => link.rise), [-10.48, 0, -0.0475, 4.895, 0.0335].slice(0, gateOnly ? 3 : 5), id);
  assert(previous.links.every(link => link.forward && !link.reverse && link.meters === 0), id);
  // A second junction at the lever would let the planner omit the action before the gate.
  // 拉杆操作前后若都标作路口，规划器就可能在穿门前跳过拉杆操作。
  const parts = previous.parts.slice();
  parts[2] = {...parts[2], anchors: [null, ...parts[2].anchors.slice(1)]};
  assert.deepEqual(proof, {...previous, digest: proof.digest, parts}, id);
}

function cabinJourney(proof) {
  if (proof.parts[0]?.floor !== 'm30_18_00_00') return;
  const at = (i, start, end) => proof.parts[i]?.anchors.at(-1) === start && proof.parts[i + 1]?.anchors[0] === end;
  if (at(0, '45093225dde45936c7ce20fb', 'd5841592ec8d9f174855f87d')) {
    if (proof.links.length === 1) return [['paired_lift', -79.9814]];
    if (at(1, 'a175eafb5fd4b9922bd8f5b6', 'aff2d02d7a7bc9989f63ca4f'))
      return [['paired_lift', -79.9814], ['paired_lift', -25.2808]];
  }
  if (at(0, '9c351f43e1404e435c811e77', '47094996d576dd0cd72d70ea') &&
      at(1, '30d47ffef121f6834423b320', '1c34093c6614cba7ffcbf303'))
    return [['event_lift', -79.9534], ['event_lift', -79.9331]];
}

function platformSequence(proof) {
  if (bladePlatform(proof)) return proof.links.length === 5;
  if (proof.links.some(({kind}, i) => kind === 'native_transfer' && timedDrop(proof, i))) return true;
  if (cabinJourney(proof)) return true;
  return proof.links.length >= 2 && platformLandings.has(proof.parts.at(-1).anchors[0]);
}

// Both directions use the same well and the same iron gate. The door stands beyond the ladder.
// 两个方向都使用同一架井梯和同一道铁门。井底水道的末端才是门槛。
const wellGate = 'flag:20008562';

function checkWell(id, proof, previous, pickup) {
  assert(pickup.preserved && !pickup.rerouted && previous.canDepart && previous.parts.length === 3, id);
  assert(previous.parts.every(p => p.reverse && p.floor === 'm20_00_00_00'), id);
  const [top, well, bank] = previous.parts.map(p => p.anchors);
  assert.deepEqual([top.length, well.length], [14, 10], id);
  assert.deepEqual([top.at(-1), well[0], well.at(-1), bank[0]],
    ['d843c21f419e27795e22717f', '72d5dfbf46f962df39ae47ac', '9a71dce9e0f437666c4f2156', '213b666e8d140425b1c0da0a'], id);
  assert.deepEqual(previous.links, [
    {kind: 'ladder', forward: true, reverse: false, meters: 0, rise: -22.3355},
    {kind: 'switch_door', forward: true, reverse: false, meters: 0, rise: 0},
  ], id);
  const links = previous.links.map(link => ({...link, reverse: true}));
  assert.deepEqual(proof, {...previous, digest: proof.digest, links}, id);
  pickup.wellDoor = true;
}

// Bind each threshold to both floor anchors before authorizing a reverse traversal.
// 核准返程前，逐道检查门槛两侧的地面锚点。
const battlePassages = new Map([
  ['walk-9c4aff977d3c62', 'arena'], ['walk-ecb7137c8802ec', 'arena'],
  ['walk-02cb5117b0719b', 'church'], ['walk-5132f5b4a68782', 'church'], ['walk-66d58c05a1d239', 'church'],
  ['walk-439f8487677610', 'cellar'], ['walk-ce4c19443fc7a9', 'secondCellar'],
]);

function checkBattlePassage(id, proof, previous, pickup) {
  const kind = battlePassages.get(id);
  const cellar = kind === 'cellar' || kind === 'secondCellar';
  const floor = cellar ? 'm60' : 'm10_00_00_00';
  const victory = cellar ? 'flag:1044360800' : 'flag:10000800';
  const opened = cellar ? 'flag:1044368540' : 'flag:10008540';
  assert.equal(pickup.origin, cellar ? 'grace_limgrave_main_waypoint_ruins_cellar' : 'grace_stormveil_secluded_cell', id);
  assert(pickup.preserved && !pickup.rerouted && previous.canDepart, id);
  assert(previous.parts.every(part => part.reverse && part.floor === floor), id);
  const anchors = previous.parts.map(p => p.anchors);
  const links = [], thresholds = [];
  function crossing(name, rise, end, a, b) {
    const i = links.length;
    assert.equal(anchors.slice(0, i + 1).reduce((n, row) => n + row.length, 0), end, id);
    assert.deepEqual([anchors[i].at(-1), anchors[i + 1][0]], [a, b], id);
    links.push({kind: name, forward: true, reverse: false, meters: 0, rise});
    thresholds.push([victory, end - 1, end], [victory, end, end - 1]);
    if (name === 'switch_door') thresholds.push([opened, end, end - 1]);
  }
  if (!cellar) crossing('encounter_gate', 0, 5, 'b7422636671cfbd295bbfe93', '278297827d3daaa189c1ec76');
  if (kind === 'church') crossing('switch_door', 0, 22, '415cf8a83aa3c75ec8fc2daa', 'b8cade924ba26194ad38fd99');
  if (kind === 'cellar') crossing('switch_door', .1103, 2, '096de9c73cdeab8c37212012', '07f76a30734a6b29b107d7b0');
  if (kind === 'secondCellar') crossing('switch_door', .1103, 2, '7347a96c61225cb3debe2ccc', '4344cfec59e7033e87607220');
  assert.equal(anchors.length, links.length + 1, id);
  assert.deepEqual(previous.links, links, id);
  assert.deepEqual(proof, {...previous, digest: proof.digest, links: links.map(link => ({...link, reverse: true}))}, id);
  pickup.battlePassage = {victory, thresholds};
}

export function checkPickupChange(id, proof, previous, pickup, caves) {
  if (pickup && battlePassages.has(id)) return checkBattlePassage(id, proof, previous, pickup);
  if (pickup?.origin === 'grace_belurat_tower_settlement' && previous.links[1]?.kind === 'switch_door')
    return checkWell(id, proof, previous, pickup);
  if (pickup?.arcade) return checkArcadeProof(id, proof, previous);
  if (pickup?.measuredFloor) return checkFloorProof(id, proof, previous);
  if (pickup?.stairDescent) return checkStairProof(id, proof, previous, pickup);
  if (pickup?.liftStop) return checkStopProof(id, proof, previous, pickup);
  if (pickup?.branch) return checkBranchProof(id, proof, previous);
  if (pickup?.moat) return checkMoatProof(id, proof, previous);
  if (pickup?.priorOrigin) return checkGroundProof(id, proof, previous);
  if (pickup?.detour) return checkDetourProof(id, proof, previous, pickup);
  const expected = {...previous, digest: proof.digest};
  if (cathedral.has(id)) {
    assert.equal(pickup.origin, 'grace_scadu_altus_main_cathedral_of_manus_metyr', id);
    assert(pickup.preserved && proof.canDepart && proof.parts.length === 2, id);
    assert(proof.parts.every(p => p.reverse && p.floor === 'm61'), id);
    assert.equal(proof.parts[0].anchors.at(-1), '1df6ae8d059393da09c23764', id);
    assert.equal(proof.parts[1].anchors[0], 'b563c10d27cda3d4223a10b4', id);
    const entry = {kind: 'switch_door', rise: .007, meters: 0, forward: true, reverse: false};
    assert.deepEqual(previous.links, [entry], id);
    if (proof.links[0]?.reverse) {
      assert.equal(previous.parts[0].anchors.length, 3, id);
      assert.deepEqual(proof, {...expected, links: [{...entry, reverse: true}]}, id);
      pickup.cathedralExit = true;
    } else assert.deepEqual(proof, expected, id);
    return;
  }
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
  if (pickup?.preserved && previous.links.at(-1)?.kind === 'event_lift'
      && movingExits.has(previous.parts.at(-1).anchors[0])) {
    assert.deepEqual(proof, expected, id);
    return;
  }
  if (pickup?.preserved && bladePlatform(previous)) return checkLeverAction(id, proof, previous, pickup);
  // Validate the complete sequence before admitting either cabin on the way back.
  // 逐段核对完整行程，防止将一部轿厢的返程许可用到另一部轿厢。
  const cabin = pickup?.preserved && cabinJourney(previous);
  const crypt = 'grace_mountaintops_main_giants_mountaintop_catacombs';
  if (pickup?.preserved && proof.links[0]?.reverse && (cabin || pickup.origin === crypt)) {
    assert(cabin && pickup.origin === crypt && previous.parts.length === cabin.length + 1, id);
    assert(previous.canDepart && previous.parts.every(p => p.reverse && p.floor === 'm30_18_00_00'), id);
    const links = cabin.map(([kind, rise]) => ({kind, forward: true, reverse: false, meters: 0, rise}));
    assert.deepEqual(previous.links, links, id);
    assert.deepEqual(proof, {...expected, links: links.map(link => ({...link, reverse: true}))}, id);
    pickup.returnRide = true;
    return;
  }
  if (pickup?.preserved && platformSequence(previous)) {
    assert.deepEqual(proof, expected, id);
    return;
  }
  if (isDeepStrictEqual(proof, expected)) return;
  assert.equal(pickup?.preserved, true, id);
  if (pickup.shortLedge) {
    assert(pickup.origin === grotto && caves === 225, id);
    assert(previous.parts.every(part => part.floor === 'm31_18_00_00' && part.reverse), id);
    assert.deepEqual(previous.links.map(link => link.rise), [-1.2004, -1.2126, -1.0053, -.8298, -1.0523, -.6895], id);
    assert.deepEqual(previous.links.map(link => link.reverse), [false, false, true, true, false, true], id);
  }
  if (pickup.shortLedge || caves && crossings.has(pickup.origin)) {
    assert(previous.links.some(link => link.reverse), id);
    assert(previous.links.every(link => link.forward && ['native_transfer', 'stone_steps'].includes(link.kind)), id);
    assert.deepEqual(proof, {...expected, links: previous.links.map(link => ({...link, reverse: false}))}, id);
    pickup.cave = true;
    return;
  }
  if (arenas.has(pickup.origin) && previous.links[0]?.kind === 'encounter_gate') {
    const [floor, rise, flag] = arenas.get(pickup.origin);
    assert(previous.canDepart && previous.parts.length === 2, id);
    assert(previous.parts.every(part => part.reverse && part.floor === floor), id);
    assert.deepEqual(previous.links, [{kind: 'encounter_gate', forward: true, reverse: false, meters: 0, rise}], id);
    assert.deepEqual(proof, {...expected, links: [{...previous.links[0], reverse: true}]}, id);
    pickup.returnArena = flag;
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

// Each moving exit is valid only in the surveyed direction. Compare the final anchor and height.
// 离开移动平台时只允许实测方向，验收须核对落脚点及其高差。
const movingExits = new Map([
  ['c003e228a4382a7f9b6964e6', ['m30_05_00_00', 5.229, 1]],
  ['7a443219b340f85bbc582b5b', ['m32_01_00_00', -16.4982, 1]],
  ['b9e34c9319a205d4015de28f', ['m32_01_00_00', -36.0575, 1]],
  ['18281f79f7c165b7b53b02e2', ['m40_01_00_00', 0.015, 2]],
  ['33d417f50e479033d66a16ed', ['m40_01_00_00', 14.9965, 2]],
  ['4af25b2cb223bc1ac73426e8', ['m40_01_00_00', 15.0246, 2]],
  ['9d7f1e7752045c4f5a10d88d', ['m30_06_00_00', -20.0465, 1]],
  ['d1228c55711ff616cc3c5a84', ['m30_01_00_00', 4.9, 1]],
  ['e7e98d8f7017c4bfad6ea05e', ['m30_07_00_00', -45.0462, 1]],
]);

function checkMovingExit(proof, restrictions, key, stop) {
  const [floor, rise, count] = stop;
  assert(proof.canDepart && proof.parts.length === count + 1 && proof.parts.every(p => p.floor === floor && p.reverse), key);
  assert(restrictions.oneWay.includes(key) && !restrictions.returnVia?.[key] && !restrictions.returns[key], key);
  const links = [{kind: 'event_lift', forward: true, reverse: false, meters: 0, rise}];
  if (count === 2) links.unshift({kind: 'ladder', forward: true, reverse: false, meters: 0, rise: 9.8642});
  assert.deepEqual(proof.links, links, key);
}

// Bind each new instruction and every junction anchor to the archived route bytes.
// 将新版指引和每个岔口锚点都绑定到原始路线文件。
export async function verifyPickupProofs(pickups, originals, review, restrictions) {
  const evidence = new Map();
  const platforms = [], sequences = new Map(), sidePaths = new Map(), wells = [], battles = [], latches = [];
  const ascents = [], caves = [], rides = [], climbs = [], leaps = [], doors = [], exits = [];
  for (const [key, {origin, proof, preserved, outbound, cave, returnRide}] of pickups) {
    if (pickups.get(key).shortLedge) {
      assert(cave && origin === grotto && restrictions.oneWay.includes(key), key);
      assert(!restrictions.returnVia?.[key] && !restrictions.returns[key] && !restrictions.terrain[key], key);
      assert(!restrictions.gates[key] && !restrictions.thresholds[key], key);
    }
    if (cave) {
      assert(preserved && !outbound && proof.links.every(link => link.reverse === false), key);
      caves.push(key);
    }
    // The gate also leads to pickups that never board the blade platform.
    // 穿过铁门后有一批取物点不经过升降台，须单独核对这些路线的单向许可。
    const gateOnly = bladePlatform(proof) && proof.links.length === 3;
    if (gateOnly || review.platformSequences && (pickups.get(key).stairDescent || preserved && platformSequence(proof))) {
      if (gateOnly) assert(preserved, key);
      const {parts, links} = proof;
      const rising = returnRide === true && !!cabinJourney(proof);
      assert(restrictions.oneWay.includes(key) === !rising, key);
      assert(!restrictions.returnVia?.[key] && !restrictions.returns[key], key);
      assert(!restrictions.gates[key] && !restrictions.thresholds[key] && !restrictions.terrain[key], key);
      assert(parts.every(part => part.floor === parts[0].floor), key);
      const steps = links.map(({kind, rise, meters, forward, reverse}, i) => {
        if (kind === 'native_transfer') assert(timedDrop(proof, i), key);
        else if (kind === 'switch_door') {
          assert(bladePlatform(proof) && (i === 1 || i === 2) && parts[2].anchors[0] === null, key);
        } else assert(['stone_steps', 'event_lift', 'ladder', 'paired_lift'].includes(kind), key);
        assert(meters === 0 && forward === true && reverse === rising, key);
        return [kind, rise, parts[i].anchors.at(-1), parts[i + 1].anchors[0]];
      });
      if (gateOnly) sidePaths.set(key, [origin, parts[3].anchors[0]]);
      else sequences.set(key, [origin, parts[0].floor, steps]);
    }
    if (review.movingExits && proof?.links.at(-1)?.kind === 'event_lift') {
      const stop = movingExits.get(proof.parts.at(-1).anchors[0]);
      if (stop) {
        assert(preserved, key);
        checkMovingExit(proof, restrictions, key, stop);
        platforms.push(key);
      }
    }
    if (pickups.get(key).liftStop) {
      assert(!restrictions.oneWay.includes(key) && !restrictions.gates[key] && !restrictions.thresholds[key], key);
      assert(!restrictions.terrain[key] && !restrictions.returns[key] && !restrictions.returnVia?.[key], key);
    }
    if (returnRide) rides.push(key);
    if (pickups.get(key).returnLeap) leaps.push(key);
    if (cathedral.has(key)) {
      const exit = pickups.get(key).cathedralExit === true;
      assert(restrictions.oneWay.includes(key) === !exit && !restrictions.returnVia?.[key] && !restrictions.returns[key], key);
      assert(!restrictions.gates[key] && !restrictions.terrain[key], key);
      assert.deepEqual(restrictions.thresholds[key], exit ? [['flag:2051458560', 3, 2]] : undefined, key);
      if (exit) latches.push(key);
    }
    if (pickups.get(key).branch) {
      assert(restrictions.oneWay.includes(key) && !restrictions.gates[key] && !restrictions.thresholds[key], key);
    }
    if (pickups.get(key).jumpReturn || pickups.get(key).rampReturn || pickups.get(key).seamDetour || pickups.get(key).snowLeap) {
      assert(!restrictions.oneWay.includes(key) && !restrictions.returnVia[key], key);
      assert(!restrictions.terrain[key] && !restrictions.gates[key] && !restrictions.thresholds[key], key);
      assert(!restrictions.returns[key] && proof.canDepart && proof.links.every(link => link.reverse), key);
    }
    if (pickups.get(key).returnStep) {
      assert(!restrictions.oneWay.includes(key) && !restrictions.gates[key] && !restrictions.returnVia?.[key], key);
      assert(proof.links.length === 1 && proof.links[0].reverse, key);
    }
    if (pickups.get(key).returnThreshold) doors.push(key);
    const victory = pickups.get(key).returnArena;
    if (victory) {
      const end = proof.parts[0].anchors.length;
      assert.deepEqual(restrictions.gates[key], [victory], key);
      assert.deepEqual(restrictions.thresholds[key], [[victory, end - 1, end], [victory, end, end - 1]], key);
      assert(!restrictions.oneWay.includes(key), key);
      exits.push(key);
    }
    if (pickups.get(key).battlePassage) {
      const {victory, thresholds} = pickups.get(key).battlePassage;
      assert(!restrictions.oneWay.includes(key) && !restrictions.terrain[key], key);
      assert(!restrictions.returns[key] && !restrictions.returnVia?.[key], key);
      assert.deepEqual(restrictions.gates[key], [victory], key);
      assert.deepEqual(restrictions.thresholds[key], thresholds, key);
      battles.push(key);
    }
    if (pickups.get(key).wellDoor) {
      assert(!restrictions.oneWay.includes(key) && !restrictions.terrain[key], key);
      assert(!restrictions.returns[key] && !restrictions.returnVia?.[key], key);
      assert.deepEqual(restrictions.gates[key], [wellGate], key);
      assert.deepEqual(restrictions.thresholds[key], [[wellGate, 23, 24], [wellGate, 24, 23]], key);
      wells.push(key);
    } else if (proof?.links.some(link => link.kind === 'ladder' && link.reverse)) {
      assert(proof.canDepart && proof.parts.every(p => p.reverse && p.floor === proof.parts[0].floor), key);
      assert(proof.links.every(link => link.forward && link.reverse && link.meters === 0
        && !Object.hasOwn(link, 'offsetY') && Math.abs(link.rise) > 2
        && ['ladder', 'event_lift', 'paired_lift'].includes(link.kind)), key);
      if (origin === 'grace_limgrave_main_fort_haight_west') {
        // Both versions use this tower. Verify their separate pairs of floor anchors.
        // 两期路线都要登上要塞塔楼，梯脚和梯顶须分别对应各期地面。
        const fort = {
          'walk-6d6f7a7da5ccf4': ['intact', 'c8a525d122f402b1f5509c65', '8aabc943d17872f42c5501df'],
          'walk-b604e2ebfcc98a': ['crater', 'c041a825e502510e15bf27ee', '5978b95c2f721260c76ab1d6'],
        };
        assert.deepEqual(proof.links, [{kind: 'ladder', forward: true, reverse: true, meters: 0, rise: 18.8926}], key);
        assert.deepEqual(proof.parts.map(p => p.floor), ['m60', 'm60'], key);
        assert.deepEqual([restrictions.terrain[key], proof.parts[0].anchors.at(-1), proof.parts[1].anchors[0]], fort[key], key);
        assert(!restrictions.oneWay.includes(key) && !restrictions.returnVia?.[key] && !restrictions.returns[key], key);
        assert(!restrictions.gates[key] && !restrictions.thresholds[key], key);
      }
      if (origin === 'grace_castle_ensis_checkpoint') {
        // Only the two lower approaches cross the checkpoint gate. Pair each with its own terrain.
        // 两条低处路线穿过检查站铁门。每条路线都须核对当期的梯脚和梯顶。
        const ends = new Map([
          ['5e61ea22a37e7734303019cf', ['509e82cc8c85e8ebe11d1a21', -10.868, true]],
          ['b654fce3b6eae4ce7ea16c94', ['8321f448f82f9ce6e3b71705', -10.868, true]],
          ['fe59eac485b85d9be220cc1a', ['5b0c9c9eb516d1e469d2375f', 7.9673, true]],
          ['1ba339cf0bbbfbfbc24d3c50', ['7fc81f55100d70efae17367c', 7.9673, true]],
          ['2b5d81e7ddc7ad257384866d', ['c8a1022c4052c7807d635f8e', 12.0169, false]],
          ['32bfca142a3a703358b935df', ['c247b4cbc0877ee1144380f6', 12.0169, false]],
        ]);
        const start = proof.parts[0].anchors.at(-1);
        assert(ends.has(start), key);
        const [end, rise, guarded] = ends.get(start);
        assert.equal(proof.parts[1].anchors[0], end, key);
        assert.deepEqual(proof.parts.map(p => p.floor), ['m61', 'm61'], key);
        assert.deepEqual(proof.links, [{kind: 'ladder', forward: true, reverse: true, meters: 0, rise}], key);
        assert.deepEqual(restrictions.gates[key], guarded ? ['flag:2047448500'] : undefined, key);
        assert(!restrictions.terrain[key] && !restrictions.thresholds[key] && !restrictions.oneWay.includes(key), key);
        assert(!restrictions.returnVia?.[key] && !restrictions.returns[key], key);
      }
      climbs.push(key);
    }
    if (outbound) {
      assert(preserved && proof.links[0].reverse === false, key);
      ascents.push(key);
    }
    if (pickups.get(key).returnSeam) {
      assert(!preserved && !restrictions.oneWay.includes(key) && !restrictions.returnVia?.[key], key);
      assert(!restrictions.gates[key] && !restrictions.thresholds[key] && !restrictions.terrain[key], key);
      assert(!restrictions.returns[key], key);
    }
    if (pickups.get(key).measuredFloor) {
      assert(!preserved && !proof.canDepart && restrictions.oneWay.includes(key), key);
      assert(!restrictions.gates[key] && !restrictions.thresholds[key] && !restrictions.terrain[key], key);
      assert(!restrictions.returns[key] && !restrictions.returnVia?.[key], key);
    }
    const reference = originals.get(key);
    assert.equal(reference?.origin, pickups.get(key).priorOrigin ?? origin, key);
    assert.equal(proof?.routeId, key, key);
    if (preserved) {
      assert.equal(proof.canDepart, true, key);
      assert(proof.parts.length > 0 && proof.parts.every(part => part.reverse === true), key);
      assert.equal(proof.parts.length, proof.links.length + 1, key);
      assert(proof.links.every(link => link.forward === true), key);
    }
    evidence.set(key, [reference.sha256, proof.digest, await hash(proof)]);
  }
  verifyWestJunctions(pickups, restrictions);
  if (review.caveRunways) {
    const group = restrictions.sharedPaths.grace_liurnia_of_the_lakes_main_stillwater_cave;
    assert.equal(review.caveLedgeReturns, 26);
    assert.equal(group.keys.length, 53);
    assert.equal(await hash(group), '2c51aff4e514a6812577a6d542b719587ea5ac991a9dacf32b4e2b054ff5c964');
    for (const key of group.keys) checkReversible(key);
  } else if (review.caveLedgeReturns) {
    const group = restrictions.sharedPaths.grace_liurnia_of_the_lakes_main_stillwater_cave;
    assert.equal(group.keys.length, 34);
    assert.equal(await hash(group), '487ed988d08511b7fb9462c98c7029d630396c024b242e343a6f0f83a057aa97');
    for (const key of group.keys) checkReversible(key);
  }
  if (review.rubbleReturns) {
    const group = restrictions.sharedPaths.grace_nokron_eternal_city;
    assert.equal(group.keys.length, 114);
    assert.equal(await hash(group), '7458328e3a41fa178c5baf9a59bc28f556e3b4a2a0cf9f3fda2a7fe76d22cf4e');
    // The old one-way exit through the Mimic Tear arena must keep its victory requirement.
    // 通往仿身泪滴战场的旧出口保留单向限制和胜利条件。
    const outlet = 'grace-3fcfa9d8593b75', approach = 'walk-e8e24b0de237a9';
    assert(group.keys.includes(approach) && restrictions.oneWay.includes(approach));
    assert.deepEqual(restrictions.returnVia[approach], [outlet]);
    assert.deepEqual(restrictions.gates[outlet], ['flag:12020850']);
    assert(!restrictions.terrain[outlet] && !restrictions.thresholds[outlet] && !restrictions.returns[outlet]);
    for (const key of group.keys) if (key !== approach) checkReversible(key);
  }
  if (review.roadReturns) {
    const group = restrictions.sharedPaths.grace_altus_plateau_mt_gelmir_road_of_iniquity;
    assert.equal(group.keys.length, 105);
    assert.equal(await hash(group), 'bf901d742a31751e18a2a90bed5e61acb76b0c6156580b12f4d53cdbc4024f16');
    for (const key of group.keys) checkReversible(key);
  }
  if (review.arcades) {
    const group = restrictions.sharedPaths.grace_church_of_plague;
    assert.equal(group.keys.length, 196);
    assert.equal(await hash(group), '50aa489576842443bc35032af0b4a55a41e5e8ab27564e282ce27a7f0b6a5ed8');
    for (const key of group.keys) checkReversible(key);
    for (const [key, pickup] of pickups) if (pickup.arcade) assert(group.keys.includes(key), key);
  }
  if (review.cabinReturns) {
    const group = restrictions.sharedPaths.grace_mountaintops_main_giants_mountaintop_catacombs;
    assert.equal(group.keys.length, 42);
    assert.equal(await hash(group), 'bbf487ea3fed476a2089f66eb328aa1d9aae6bfdd7b4bf637a307f2f7e83b46d');
    for (const key of group.keys) checkReversible(key);
    const cabins = group.keys.filter(key => pickups.get(key)?.returnRide && cabinJourney(pickups.get(key).proof));
    assert.equal(cabins.length, review.cabinReturns);
    assert.equal(await hash(cabins.sort()), '926ff6858ca7a4533f715dc9bb374023a57f7b7afa3750f0ab3a38529b37ef46');
  }
  function checkReversible(key) {
    assert(!restrictions.oneWay.includes(key) && !restrictions.returnVia[key] && !restrictions.returns[key], key);
    assert(!restrictions.terrain[key] && !restrictions.gates[key] && !restrictions.thresholds[key], key);
  }
  if (review.beamReturns) {
    // The signed grace exit is directional and must stay out of the two-way helper list.
    // 已核验的赐福出口有方向限制，不能把它纳入可双向借用的岔路名单。
    const {keys, paths} = restrictions.sharedPaths.grace_ancestral_woods;
    assert.equal(keys.length, 394, 'ancestral woods approaches');
    assert.equal(await hash({keys, paths}),
      '29afb9654279220648e4a3e9febdff0f5bfa28d8cff2ab0b2d3563b580585150', 'ancestral woods junctions');
    const starts = new Set(restrictions.oneWay);
    const policy = keys.map(k => [k, starts.has(k), restrictions.returnVia[k] ?? null]);
    assert.equal(await hash(policy),
      'c3559ed55be62f8beb50c5d9642173aff0c93284b770d8d6c9a2f64d74679b9c', 'ancestral woods outlets');
  }
  assert.equal(latches.length, review.cathedralExits ?? 0, 'cathedral exits');
  if (latches.length) {
    assert.deepEqual(latches.sort(), [...cathedral].sort());
    const group = restrictions.sharedPaths.grace_scadu_altus_main_cathedral_of_manus_metyr;
    assert.equal(group.keys.length, 160);
    assert.equal(await hash(group), '8c1ddbbedd755aabb2549d22b6ef36a00789309e25cb3bc5ef87757a3686fd3f');
    for (const key of group.keys) if (!cathedral.has(key)) checkReversible(key);
  }
  if (sidePaths.size) {
    await reconcile(sidePaths, 13, '89af5f6ebfed2bc0d88df072e5e68cff0751e2766fb98ffce0abc9f2f5c3f95e', 'hero gate paths');
  }
  if (review.platformSequences) {
    const stamps = {
      85: 'efb9214ab4c934d9ad07ed6540350db0c7fea0eaceb979e916dcb11873251765',
      111: '7d4b711652805cef9ea45edfac49f6db71084dd49d317e0f780a7ab4a353e7d2',
      120: 'f6f6d43440b0af4a6d233f14d918f1554c7ab3aef4839d3b10e68e383bbe0b42',
      161: '7d56bf87ab33774a8183e1c49f2a305a98a5774e243b067d4fec387f819a3642',
      172: '80337afbfd79b37bf401597d883b2295927df40488c5e55a5aa7329b6abe8a8b',
    };
    await reconcile(sequences, review.platformSequences, stamps[review.platformSequences], 'platform sequences');
  }
  assert.equal(platforms.length, review.movingExits ?? 0, 'moving platform exits');
  if (platforms.length) {
    assert.equal(await hash(platforms.sort()), '8262c66486875fc4014a9aebb6f0df350bbbee81b1eb6aab1e6af406704efd63',
      'surveyed moving platform roster');
  }
  assert.equal(battles.length, review.battlePassages ?? 0, 'battle passages');
  if (battles.length) assert.deepEqual(battles.sort(), [...battlePassages.keys()].sort(), 'battle returns');
  assert.equal(wells.length, review.wellDoors ?? 0, 'well returns');
  if (wells.length) {
    assert.equal(await hash(wells.sort()), '80f6af20165aaa40692bf4a73ea03c6c51c978d271c3377b3426015dc32b7548',
      'surveyed well roster');
    const group = restrictions.sharedPaths.grace_belurat_tower_settlement;
    assert.deepEqual(group.keys, wells, 'well helper coverage');
    assert.equal(await hash({keys: group.keys, paths: group.paths}),
      '0d3d5fb9b4493099279d37b84715384873d85f6577f3e4decd366d03841890a8', 'well helpers');
  }
  assert.equal(climbs.length, review.returnClimbs ?? 0, 'ladder returns');
  if (climbs.length) {
    // Compare each edition with its own exact roster, including the earlier shadow-only survey.
    // 逐版核对完整名单，保留早期只复核幽影之地梯子的名单。
    const roster = new Map([
      [60, 'f148b3b620fde7342708f3362f68e9d869b1658af95ed65ce3ee5fc5cb292e7f'],
      [330, '83f8362ea6fee3177b950e2ba6bca6e61e43de9b5dc24ca7d9e8086c98e95df5'],
      [344, '3060f6a6e42d805364244ea171804981dc2c6c2af01421469284d90c7dc40f53'],
      [390, '75e8d27bcb60989752580c2012aebc032a93688e3b4a8c909404e82138779f51'],
      [392, '5843e901a44dc7322d57f22016ea39953b81c03b81871c17d2f5160de3420f20'],
      [440, '9d3601a8eb2a66741f56fa9d7724f4927cb1c4464faf34f5acc28ac7652bb5d1'],
    ]).get(climbs.length);
    assert.equal(await hash(climbs.sort()), roster, 'surveyed ladder return roster');
    for (const id of climbs) pickups.get(id).returnClimb = true;
  }
  assert.equal(rides.length, review.returnRides ?? 0, 'lift returns');
  if (rides.length) {
    const roster = new Map([
      [312, '8486067fc74bac977cdef03a3d117094ae086e63d56f8fb28db443eaafb86fc5'],
      [333, '896bc2a16c8283409ed4d586850b9c9e3f02a4208720a75d890d13b56d282b36'],
      [357, '82c3002abc2701ead2aed031dad98466cf9242e0ef0dbdefb1b93c342eab0474'],
      [392, '24f15c7551589217c57447c18832c8a1265bb34c4d245eeba6b4bb43261e1922'],
    ]).get(rides.length);
    assert.equal(await hash(rides.sort()), roster, 'surveyed lift return roster');
  }
  assert.equal(ascents.length, review.outbound ?? 0, 'outbound ascents');
  assert.equal(exits.length, review.returnArenas ?? 0, 'arena returns');
  if (exits.length) {
    assert.equal(await hash(exits.sort()), 'b7d7117ecc4fca3b0a19dbe90cbb90735efcd77f6ecaf2bafdafdf5bbb1c947c',
      'surveyed arena exits');
  }
  assert.equal(doors.length, review.returnThresholds ?? 0, 'doorway returns');
  if (doors.length) {
    const roster = doors.length === 38
      ? 'c198ee6c8c0fe699d6c1374f2176aafeb934298771809807d5e9d0863c0cfb85'
      : '2cbe069f0db5ae0b209de5439208cf3ef2190eb41dc0e9389212bc419347a1db';
    assert.equal(await hash(doors.sort()), roster, 'surveyed doorways');
  }
  assert.equal(leaps.length, review.returnLeaps ?? 0, 'ledge returns');
  assert(!(ascents.length && leaps.length), 'mixed ledge surveys');
  if (ascents.length || leaps.length) {
    assert.equal(await hash([...ascents, ...leaps].sort()), '0a2c0ff189211e11eeb5e95ddde251e741dd68f019896a2f7e68689bcc1db8a1',
      'surveyed ascent roster');
  }
  assert.equal(caves.length, review.caves ?? 0, 'outbound cave crossings');
  if (caves.length) {
    const rosters = {
      205: '369ac49766f57b8a02780e7bd3076050c4f9d7bc34937320daf243202658bfc1',
      225: '3cd9e94f78af10d9eddeb06fca824e0e267a156416e47667c3b807e2d1f5dfdd',
    };
    assert.equal(await hash(caves.sort()), rosters[caves.length], 'surveyed cave roster');
  }
  checkGroundRoster(pickups, originals, review, restrictions);
  checkMoatRoster(pickups, originals, review, restrictions);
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

// Only the short approach to the neighbouring seam changes. Recompute both affected instructions.
// 只有相邻接缝附近的一小段路需要改道。按新路线重算两处受影响的指引。
function checkCoast(walk, source, proof) {
  const {parts, id} = walk;
  assert.equal(source.origin, coast, id);
  assert.equal(source.receipt.gaps[0].boundary.record.row, 67, id);
  assert.deepEqual(proof.links, [{kind: 'map_edge', forward: true, reverse: true, meters: 0, rise: -.0198}], id);
  const west = [...source.parts[0].points.slice(0, -2), [12031, 13.861, 10126.8043], [12031.98, 13.9026, 10126.847]];
  const east = [[12032.0113, 13.8828, 10126.8353], [12032.5672, 13.8077, 10126.2199],
    [12033, 14.2758, 10128.1113], ...source.parts[1].points.slice(1)];
  assert.deepEqual(parts.map(p => p.points), [west, east], id);
  assert.deepEqual(proof.parts[0].anchors.slice(-2), ['1e397c529ef1348ce57dc29c', '144d83d9eafa474d9c6e4d76'], id);
  assert.deepEqual(proof.parts[1].anchors.slice(0, 3),
    ['7466a07a6e5410ea794cf794', 'd7d79c90670f59f7525bfa2e', 'a5053b2e9826f8d770e2540f'], id);
  const meters = points => Math.round(points.slice(1).reduce((total, p, i) =>
    total + Math.hypot(...p.map((x, j) => x - points[i][j])), 0));
  const guide = structuredClone(source.guide);
  const {steps} = guide;
  for (const step of steps) if (step[0] && step[1]) step[1] += 2;
  const before = meters(west.slice(steps[6][1])), after = meters(east.slice(0, steps[9][1] + 1));
  steps[6][4] = '稍向右转，沿亮线走约 ' + before + ' 米。';
  steps[8][3] = '沿海岸向前走';
  steps[8][4] = '先向东南走约 1 米，再转向北，沿亮线前进。这段路全长约 ' + after + ' 米。';
  steps[9][6] = '退回第 9 个标记，沿亮线走约 ' + after + ' 米，就能回到第 10 个标记。';
  guide.length = meters(west) + meters(east);
  const heights = [...west, ...east].map(p => p[1]);
  guide.relief = Math.round(Math.max(...heights) - Math.min(...heights));
  assert.deepEqual(walk.guide, guide, id);
}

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

// Both routes cross the same native edges. Check the common approach and fork.
// 两条路线共用同一对原生地形边。分别核对共用的来路和分岔坐标。
const bridgeMeters = new Map([['walk-365d74ad19647c', [478, 473]], ['walk-8a0cca8ab619b4', [461, 463]]]);

function checkBridge(walk, source, proof) {
  const {id, guide, parts} = walk;
  const [prior, meters] = bridgeMeters.get(id);
  assert.equal(source.guide.length, prior, id);
  assert.equal(parts.length, 2, id);
  const [north, south] = parts.map(p => p.points);
  assert.deepEqual(north.slice(0, -1), source.parts[0].points.slice(0, -1), id);
  const terminal = source.parts[1].points.at(-1);
  assert.deepEqual(south.at(-1), terminal, id);
  assert.deepEqual(south[8], [10439.9361, 844.241, 13986.6899], id);
  assert.equal(proof.parts[1].anchors[8], 'c8c6cddb51e6cfae3b262ba5', id);
  const extra = meters === 473 ? [
    [10440.1185, 844.2724, 13982.6336], [10441.4049, 844.1851, 13977.4842],
    [10443.9809, 844.1851, 13976.5682], [10443.538, 844.1856, 13974.9045],
  ] : [];
  assert.deepEqual(south.slice(9), [...extra, terminal], id);
  assert.deepEqual(south.slice(1, 8), [
    [10428.5152, 844.4121, 14078], [10426.8595, 844.4575, 14077.7137], [10426.1735, 844.6075, 14068.7811],
    [10430.6461, 844.4851, 14046.2273], [10430.1474, 844.535, 14040.4935],
    [10428.9046, 844.6543, 14035.0567], [10431.3539, 844.6148, 14008.7881],
  ], id);
  assert.deepEqual(north.at(-1), [10424.9034, 844.6149, 14080.0084], id);
  assert.deepEqual(south[0], [10424.9029, 844.6651, 14079.989], id);
  assert(proof.parts.every(p => p.floor === 'm60' && p.reverse), id);
  assert.equal(proof.parts[0].anchors.at(-1), '6d0433d674dab2b87494b8ee', id);
  assert.equal(proof.parts[1].anchors[0], '1fdb008ffd03d94ecc11ef0f', id);
  assert.deepEqual(proof.links, [{kind: 'map_edge', forward: true, reverse: true, rise: .0502, meters: 0}], id);
  const expected = structuredClone(source.guide);
  expected.length = meters;
  expected.steps[10][4] = expected.steps[10][4].replace('33 米', '34 米');
  assert.equal(guide.length, meters, id);
  assert.deepEqual(guide.steps.slice(0, 12), expected.steps.slice(0, 12), id);
  assert.equal(guide.steps.at(-1)[1], south.length - 1, id);
  for (let i = 12; i < guide.steps.length - 1; i++) {
    const step = guide.steps[i], last = guide.steps[i + 1][1];
    assert.equal(step[0], 1, id);
    let length = 0;
    for (let j = step[1]; j < last; j++) length += Math.hypot(...south[j].map((x, a) => x - south[j + 1][a]));
    assert(step[4].includes('约 ' + Math.round(length) + ' 米'), id);
  }
}

export function checkPickupLanding(walk, source, {origin, meters, proof, rerouted, aligned, returnClimb = false, returnCoast = false, returnStep = false, returnSeam = false}) {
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
  if (returnSeam) checkBridge(walk, source, proof);
  else if (returnCoast) {
    assert(aligned, id);
    checkCoast(walk, source, proof);
  } else if (aligned) checkSeam(walk, source, proof);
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
      assert(ladderDescents.has(origin) && parts.length === 2 && link.reverse === returnClimb, id);
      if (returnClimb) {
        assert(!source.receipt.trigger && !source.receipt.crossMap, id);
        assert(['grace_altus_plateau_main_shaded_castle_inner_gate', 'grace_castle_ensis_checkpoint',
          'grace_liurnia_of_the_lakes_main_black_knife_catacombs',
          'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside'].includes(origin), id);
      }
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
    } else if (returnStep) {
      assert.deepEqual(prior.transition.flags, [20, 52], id);
      checkStepLanding(walk, source, proof);
      jumps++;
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
