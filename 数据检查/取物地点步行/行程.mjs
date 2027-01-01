import assert from 'node:assert/strict';
import * as journey from '@elden-ring-path/program/journey';
import {priorWalks} from '../../试装/静态包/中层步行.mjs';
import {checkPipeOutlet, checkPipeReturns, outletRoute, roadside} from '../../试装/静态包/管道取物.mjs';
import {checkMineOutlet, checkMineReturns, crypt, cryptRoute, mine, mineRoute} from '../../试装/静态包/矿道返程.mjs';

const borrows = (rules, parent) => Object.values(rules.returnVia ?? {}).some(via => via.includes(parent));
const usesCrypt = rules => Object.hasOwn(rules.sharedPaths ?? {}, crypt) || borrows(rules, crypt);
const reviewLadders = rules => checkMineReturns(rules, Object.hasOwn(rules.sharedPaths ?? {}, mine), usesCrypt(rules));

// Only surveyed parent tracks may contribute an exit. A split is allowed at each listed stop.
// 出口必须来自已核验的取物轨迹，且只能在登记的步点分段。
const exits = new Map([
  [outletRoute + '-exit', {
    parent: outletRoute, grace: roadside, stops: [0, 72, 114], verify: checkPipeOutlet,
    present: rules => rules.sharedPaths?.[roadside],
    review: (rules, mixed) => checkPipeReturns(priorWalks(rules, mixed)),
  }],
  [mineRoute + '-exit', {
    parent: mineRoute, grace: mine, stops: [0, 39], verify: checkMineOutlet,
    present: rules => borrows(rules, mineRoute), review: reviewLadders,
  }],
  [cryptRoute + '-exit', {
    // The pool is a landing inside the path. Only the ladder head and grace may join it.
    // 积水厅是返程中途的落脚点，只有梯顶和赐福能接入其他路线。
    parent: cryptRoute, grace: crypt, stops: [0, 94],
    verify: (walk, proof) => checkMineOutlet(walk, proof, true),
    present: usesCrypt, review: reviewLadders,
  }],
]);

export function checkRoads(net, graces, sites, book, world, mixed = false) {
  const {gates, terrain, returns = {}} = book.restrictions;
  // Replay a threshold as a directed step, independently of the planner's span test.
  // 按行进顺序重放门槛位置，独立检查压缩路段是否跨门。
  function expectedGates(id, first, last) {
    const marks = book.restrictions.thresholds?.[id] ?? [];
    if (!marks.length) return gates[id] ?? [];
    const flags = new Set(gates[id]);
    for (const [flag] of marks) flags.delete(flag);
    const step = Math.sign(last - first);
    for (let point = first; point !== last; point += step)
      for (const [flag, a, b] of marks)
        if (point === a && point + step === b) flags.add(flag);
    return [...flags].sort();
  }
  const endpoints = new Set(net.endpoints()), walks = new Map();
  const expected = new Set(graces), landings = new Map();
  for (const [id, {access}] of sites) {
    const {level, origin, routeId} = access;
    if (level === 'recorded' || (terrain[routeId] && terrain[routeId] !== world)) continue;
    assert(graces.has(origin), id);
    expected.add(id);
    if (level === 'walk' || level === 'local') {
      if (level === 'local') {
        assert(access.landing && book.restrictions.sharedPaths[origin].keys.includes(routeId), id);
        landings.set(routeId, access.landing);
      }
      if (walks.has(routeId)) assert.equal(walks.get(routeId), origin, routeId);
      walks.set(routeId, origin);
    } else assert.equal(level, 'here');
  }
  assert.deepEqual(endpoints, expected);

  // Select each terrain variant before checking either end of a road.
  // 核验路段两端之前先按地形选择本次允许的轨迹。
  const passages = new Map();
  for (const [key, [from, to, cost]] of Object.entries(book.routes)) {
    if (!graces.has(from) || !graces.has(to)) continue;
    const alternate = book.crater[key];
    if (!alternate || world === 'intact') passages.set(key, [from, to, cost]);
    else if (world === 'crater') passages.set(alternate[0], [from, to, alternate[1]]);
  }

  // Only a registered detour may use the downhill suffix of a grace passage.
  // 取物后只能沿已登记的岔路接入赐福通道的下坡段。
  const outlets = new Map();
  for (const [id, via] of Object.entries(book.restrictions.returnVia ?? {})) {
    if (!walks.has(id)) continue;
    for (const key of via) {
      const passage = passages.get(key);
      if (!passage) continue;
      assert.equal(passage[0], walks.get(id), key);
      outlets.set(key, passage);
    }
  }

  const reviewed = new Set();
  for (const [id, exit] of exits) {
    const {parent, grace} = exit;
    if (!walks.has(parent) || !exit.present(book.restrictions)) continue;
    if (!reviewed.has(exit.review)) exit.review(book.restrictions, mixed);
    reviewed.add(exit.review);
    assert.equal(walks.get(parent), grace);
    assert(!passages.has(id) && !walks.has(id));
    outlets.set(id, [grace, grace]);
  }

  // An internal node cannot join two different graces, even at the same coordinates.
  // 同一岔口只能属于一个出发赐福，坐标一致的其他赐福必须经过登记通道。
  const owners = new Map(), roads = new Map();
  function bind(node, origin) {
    if (graces.has(node)) return assert.equal(node, origin);
    assert(!sites.has(node), node);
    if (!owners.has(node)) owners.set(node, origin);
    assert.equal(owners.get(node), origin, node);
  }
  let closed = 0;
  for (const road of net.roads()) {
    const {id, from, to, cost, risk, segment, reverseOf, conditions = []} = road;
    assert(!roads.has(id) && from !== to && !road.unlock, id);
    assert(Number.isFinite(cost) && cost >= 0 && risk === 0, id);
    roads.set(id, road);
    if (conditions.length) closed++;
    if (segment) {
      const {routeId, origin, first, last} = segment;
      const outlet = outlets.get(routeId);
      if (outlet) {
        assert.equal(origin, outlet[0], id);
        assert(first < last && !graces.has(from), id);
        const exit = exits.get(routeId);
        if (exit) {
          assert(exit.stops.includes(first) && exit.stops.includes(last), id);
          assert.equal(last === exit.stops.at(-1), to === exit.grace, id);
        } else assert(first > 0, id);
        if (graces.has(to)) assert.equal(to, outlet[1], id);
      } else assert.equal(walks.get(routeId), origin, id);
      const terminal = outlet && to === outlet[1];
      assert.equal(segment.exit, terminal ? to : undefined, id);
      assert([first, last].every(i => Number.isInteger(i) && i >= 0) && first !== last, id);
      assert.deepEqual(conditions, expectedGates(routeId, first, last), id);
      // A portal landing owns a separate set of junctions even if the map uses one grace label.
      // 同一赐福名下，传送落点和原步道的岔口必须分开。
      const landing = landings.get(routeId);
      if (landing) assert(first && last && !outlet && !conditions.length, id);
      const owner = landing ? origin + '/' + landing : origin;
      bind(from, owner);
      if (!terminal) bind(to, owner);
    } else if (graces.has(from) && graces.has(to)) {
      const key = reverseOf ?? id;
      assert(passages.has(key), id);
      const [a, b, meters] = passages.get(key);
      assert.deepEqual([from, to, cost], reverseOf ? [b, a, returns[key]] : [a, b, meters], id);
      assert.deepEqual(conditions, gates[key] ?? [], id);
    } else {
      const leaving = sites.has(from);
      const [site, node] = leaving ? [from, to] : [to, from];
      assert(endpoints.has(site) && sites.has(site), id);
      const {origin, routeId, level} = sites.get(site).access;
      assert.equal(id, (leaving ? 'leave:' : 'arrive:') + site);
      assert.equal(cost, 0, id);
      assert.deepEqual(conditions, expectedGates(routeId, 0, 0), id);
      if (level === 'here') assert.equal(node, origin, site);
      const landing = landings.get(routeId);
      bind(node, landing ? origin + '/' + landing : origin);
    }
  }
  // Compare against the registry to catch passages omitted during graph construction.
  // 逐条比对登记通道，避免遗漏的通道在建图时就被排除在核验之外。
  for (const id of passages.keys()) {
    assert(roads.has(id), id);
    if (Object.hasOwn(returns, id)) assert.equal(roads.get('return:' + id)?.reverseOf, id);
  }
  for (const id of endpoints) {
    if (!sites.has(id)) continue;
    const arrival = roads.get('arrive:' + id), departure = roads.get('leave:' + id);
    assert(arrival, id);
    if (departure) assert.equal(departure.to, arrival.from, id);
    if (sites.get(id).access.level === 'here') assert(departure, id);
  }
  return {roads, counts: {endpoints: endpoints.size, junctions: owners.size, roads: roads.size, closed}};
}

function equalMeters(actual, expected, id) {
  assert(Math.abs(actual - expected) < 1e-7, id + ' meters');
}

// Recompute each leg from the original points and each recorded transition in order.
// 逐段回读原有路点与跨层动作，沿实际通行方向重算步行距离。
function measure({stops, evidence}, first, last) {
  const direction = Math.sign(last - first);
  assert(stops[first] && stops[last] && direction);
  if (direction < 0) assert(evidence.canDepart);
  let distance = 0;
  for (let i = first; i !== last; i += direction) {
    const a = stops[i], b = stops[i + direction];
    if (a.part === b.part) {
      if (direction < 0) assert(evidence.parts[a.part].reverse);
      distance += Math.hypot(...a.position.map((v, j) => v - b.position[j]));
    } else {
      const link = evidence.links[Math.min(a.part, b.part)];
      assert(direction > 0 ? link.forward : link.reverse);
      distance += link.meters;
    }
  }
  return distance;
}

function trackReader(edition) {
  const tracks = new Map();
  async function pickup(routeId, origin) {
    const exit = exits.get(routeId);
    if (!tracks.has(routeId) && exit) {
      assert.equal(origin, exit.grace);
      const parent = await pickup(exit.parent, origin);
      assert(parent.trace.outlet, `missing outlet: ${routeId}`);
      exit.verify(parent.trace, parent.evidence);
      const {trace, evidence} = parent.trace.outlet;
      const nested = {route: () => trace, connection: () => evidence};
      tracks.set(routeId, await journey.readTrack(nested, routeId, origin));
    }
    if (!tracks.has(routeId)) tracks.set(routeId, await journey.readTrack(edition, routeId, origin));
    return tracks.get(routeId);
  }
  return pickup;
}

// Only the parent has a file in the release. Drop each family of tracks before loading the next file.
// 发行包只给原路线分配文件。原路线与附属出口读完后就释放，再读取下一份。
export async function* orderedTracks(edition, sections) {
  const sources = Map.groupBy(sections.keys(), id => exits.get(id)?.parent ?? id);
  for await (const source of edition.routeOrder(sources.keys())) {
    const pickup = trackReader(edition);
    for (const id of sources.get(source)) {
      const roads = sections.get(id);
      const {origin} = roads[0].segment;
      yield {id, roads, origin, track: await pickup(id, origin)};
    }
  }
}

export function replay(edition, roads, sites, fulfilled = new Set()) {
  const pickup = trackReader(edition);
  const local = new Set([...sites.values()].filter(site => site.access.level === 'local').map(site => site.access.routeId));
  return async function verify(from, to, result) {
    let node = from, meters = 0, switches = 0, reversed = 0;
    const turns = new Map();
    function join(nodeId, origin, track, index) {
      if (!index && !exits.has(track.trace.id)) return assert.equal(nodeId, origin);
      const stop = track.stops[index];
      const support = stop.key ?? [track.trace.id, index];
      const anchor = [origin, support, stop.position];
      if (turns.has(nodeId)) assert.deepEqual(turns.get(nodeId), anchor, nodeId);
      else turns.set(nodeId, anchor);
    }
    for (const edge of result.roads) {
      const {id, segment, reverseOf} = edge;
      assert.equal(edge.from, node);
      assert.equal(edge.kind, 'walk');
      const road = roads.get(id);
      assert(road && !road.conditions?.some(key => !fulfilled.has(key)), id);
      assert.deepEqual(edge, {...road, kind: 'walk'}, id);
      if (segment) {
        const {routeId, origin, first, last} = segment;
        const track = await pickup(routeId, origin);
        if (local.has(routeId)) {
          const floor = track.evidence.parts.length - 1;
          assert(track.stops[first].part === floor && track.stops[last].part === floor, id);
        }
        equalMeters(edge.cost, measure(track, first, last), id);
        join(edge.from, origin, track, first);
        if (segment.exit) {
          assert.equal(last, track.stops.length - 1, id);
          assert.equal(edge.to, segment.exit, id);
        } else join(edge.to, origin, track, last);
        if (first > last) reversed++;
      } else if (sites.has(edge.from) || sites.has(edge.to)) {
        const leave = sites.has(edge.from);
        const {access} = sites.get(leave ? edge.from : edge.to);
        if (access.level === 'walk' || access.level === 'local') {
          const track = await pickup(access.routeId, access.origin);
          if (leave) assert(track.evidence.canDepart, id);
          join(leave ? edge.to : edge.from, access.origin, track, track.stops.length - 1);
        }
      } else {
        const leg = await journey.readLeg(edition, reverseOf ?? id, edge.from, edge.to, !!reverseOf);
        assert.equal(leg.guide.length, edge.cost, id);
        if (reverseOf) reversed++;
        switches++;
      }
      node = edge.to;
      meters += edge.cost;
    }
    assert.equal(node, to);
    equalMeters(result.meters, meters, from + ' → ' + to);
    const ids = result.roads.map(edge => edge.id);
    return {meters, roads: ids, switches, reversed};
  };
}
