import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

// Each landing fixes the prefix, the supporting floor and the exact routes that can turn here.
// 每处落脚点分别核对原路前段、承托地面和允许在此转向的取物路线。
const chamber = 'grace-a05bf539342577';
const viaduct = 'grace-6849066c297629';
const bower = 'grace-606ceafffe5b70';
const westWall = 'grace-52dde6705aef97';
const passages = new Map([
  [westWall, {
    origin: 'grace_scadu_altus_main_scadu_altus_west',
    exit: 'grace_castle_ensis_checkpoint',
    alternativeOf: 'grace-f96d9b042136a3',
    floor: 'm61',
    anchors: '3e2092af98d018405f17b747fcc8515d4184f1e87eb9ee132d075c6675890db0',
    landings: new Map([
      [2, ['710fce66ff6a421c298fed5e', 'c155728b2bbd50a2121821e46349caf0ed1f96c441791d9edfcbb459cde4ede5', ['walk-8a66a3f85cc243']]],
      [3, ['73496da2a36afafb4127bbff', '8412f4458baa15a9cc406e780218ebf3df7e69ec2b2d93c1cc90efc9c4e96607', ['walk-73275cb6dc9947']]],
    ]),
  }],
  [bower, {
    origin: 'grace_altus_highway_junction',
    exit: 'grace_altus_plateau_main_bower_of_bounty',
    floor: 'm60',
    anchors: 'a875213b8738d75f5e0841e5ab2a423a119d2fe717f8edd76857836ea4eff7f5',
    landings: new Map([
      [2, ['7007748a7db418a47df1c06b', 'fba8bc0b72c7dbb9f252795d3e659d8ec41d68802e096cabde0e39e01e4a9853', [
        'walk-04d3f1c4ee15a6', 'walk-094d4fbffebc56', 'walk-539f11816cd1e6', 'walk-55061bec58b05d',
        'walk-681cc85bed23a3', 'walk-6ed6b49f151672', 'walk-ab614577658c56', 'walk-c4263e3a897900',
        'walk-d526f3c1fc818d', 'walk-e9e73e350d471b', 'walk-ef7a03f07bc41d',
      ]]],
    ]),
  }],
  [viaduct, {
    origin: 'grace_rauh_viaduct_minor_tower',
    exit: 'grace_rauh_ancient_ruins_east',
    floor: 'm61',
    anchors: '288d95fecdaf0ad0c8836cd49dcd8d53d9586ec4e8657468d04f11116df7f027',
    landings: new Map([
      [3, ['f2482d3af95ae0d8363256f1', '77fa96dfaf1c69025999a4e281d405ddebd773cecc08fb89cb142e3fc4be3508', [
        'walk-021c89c7dfb116', 'walk-058b6c97fe76e7', 'walk-0893fce13f6569', 'walk-09460005336747',
        'walk-135b0bcff72266', 'walk-1ce0019ca10878', 'walk-290233c4981bb6', 'walk-29a932a6e5601b',
        'walk-2f1c22f88b407b', 'walk-403bc89d8f9b4d', 'walk-4d271014afcd14', 'walk-5e1db3117adee0',
        'walk-5ecae9b135719a', 'walk-6081ed64b69ebc', 'walk-80731f9c74d764', 'walk-89f9dcab6db628',
        'walk-95c4d11fd129bd', 'walk-969ffce61ccbf4', 'walk-9e5161f5875b50', 'walk-aa8fcb4c0cb2bd',
        'walk-b49dd1a6e7dc1d', 'walk-b927434a315592', 'walk-bc9f72bc060c9a', 'walk-bda019218ea035',
        'walk-c2fb24f7c04ae5', 'walk-cf243bb85abd20', 'walk-d3c6e77cc08663', 'walk-e8c8a742edbdb2',
        'walk-e965b7f06fcad9', 'walk-ec9a1aecb7167b', 'walk-ffcb48e4423870',
      ]]],
    ]),
  }],
  [chamber, {
    origin: 'grace_volcano_manor_main_subterranean_inquisition_chamber',
    exit: 'grace_volcano_manor_main_abductor_virgin',
    floor: 'm16_00_00_00',
    anchors: '12b7d6b59762c5bba32a6971f3b0507462281afc0aadbac19350a3dda5f83f96',
    landings: new Map([
      [1, ['c8b7db9c445719d38f2113c8', '9c83c2a7205f8b41475d3c1767a82020203fdbc9fedefd18952cca1e75ce48b3', [
        'walk-208d6cb4c1f60c', 'walk-320abee03465f1', 'walk-33d5e94f1aec61', 'walk-3c3cb1ed948302',
        'walk-554699e5925afa', 'walk-6e64a780a6cd66', 'walk-86aae4f6ba7e20', 'walk-9854db841c6f8d',
        'walk-b58ee676065da6', 'walk-ebc34826f67256', 'walk-faf64e1ce27d99',
      ]]],
    ]),
  }],
  ['grace-73ac17329dcb8c', {
    origin: 'grace_gravesite_plain_stone_coffin_fissure_fissure_cross',
    exit: 'grace_gravesite_plain_stone_coffin_fissure_fissure_waypoint',
    floor: 'm22_00_00_00',
    anchors: 'd97ecfc2542b831b15598a13453406e07cf556076bcc67ce06e4c9138467645f',
    landings: new Map([
      [5, ['fc7236f0f8281418012d5ca8', '0d27081ae33d13187a85f6b107ea15352fda11fc71204ee802909071366a1541', [
        'walk-8ca713b7f01753',
      ]]],
      [7, ['c577985673dfeb9944b6cf40', '54d61b51aea67475688ae056551f2edbb7de2f0c3ac47382986c528cfeb51bbe', [
        'walk-0367a8f2209f77', 'walk-1094fae3d7e99c', 'walk-3b2e0a0dc39085', 'walk-4b6c84416b7859',
        'walk-50e6e579090b90', 'walk-5ff7d84308ab5d', 'walk-62d056ec12ae3e', 'walk-787d779b4b5a94',
        'walk-79d19c013d5a97', 'walk-7b5f4cc09fb993', 'walk-7ff7ad6060fe03', 'walk-82bbbd2f8fa7ba',
        'walk-843a75b680fd50', 'walk-89279e91184171', 'walk-9dd2d0e5e0aecb', 'walk-a2fa0495af6e68',
        'walk-a56d26aac98552', 'walk-b004f183140b1d', 'walk-b3561388071827', 'walk-b97eeb0fb5d343',
        'walk-c795707fe246dc', 'walk-c92312d4122ca1', 'walk-d075db7cc6d749', 'walk-da28e6f893056b',
        'walk-da88c0eae93dad', 'walk-ed729a56f3283f', 'walk-f5a43073cf6d0b',
      ]]],
      [8, ['bc24402658072bef2573f233', '4a391b54797d63bd64caea856f49df47d46eec44b13e5175fb3483a8a4ab7450', [
        'walk-59873831ef014b', 'walk-aec980af91adf6', 'walk-b32c6bc5c96785',
      ]]],
      [9, ['6e1ca452d2411a1f112b07f6', 'b650b2a36d3feefb5018f276962407ba42c58289f1fb0cf56e9ba72d79a60482', [
        'walk-48ef4c349e53fc', 'walk-5f515a21a15425', 'walk-e2954f1eceb3f0', 'walk-e5b573678f1176',
      ]]],
      [10, ['c44b2bc21af4db4b9445a6d4', 'ecb5984cecca04a82e34d6218d9206e214acdc21cc370523c9d4a673cbf32320', [
        'walk-58fe7b2d6a5379',
      ]]],
    ]),
  }],
]);
const branches = new Map();
for (const [id, passage] of passages) {
  for (const [span, [anchor, signature, keys]] of passage.landings) {
    for (const key of keys) {
      assert(!branches.has(key), key);
      branches.set(key, {id, passage, span, anchor, signature});
    }
  }
}
export const isTurn = id => branches.has(id);
// Each snapshot admits only the branches and landing signatures approved together.
// 每版只接受与该版一起核准的取物分支和落脚点摘要。
const bowerTurns = new Map([...branches].filter(([, {id}]) => id !== westWall));
const towers = new Map([...bowerTurns].filter(([, {id}]) => id !== bower));
const chambers = new Map([...towers].filter(([, {id}]) => id !== viaduct));
const fissure = new Map([...chambers].filter(([, {id}]) => id !== chamber));
const rosters = new Map([fissure, chambers, towers, bowerTurns, branches].map(rows => [rows.size, rows]));
function roster(count) {
  const entries = rosters.get(count);
  assert(entries, 'pickup turns');
  return entries;
}
export function turnSignature(id, count) {
  const entry = passages.get(id);
  if (entry && [...roster(count).values()].some(row => row.id === id)) return entry.anchors;
}

export function bindTurns(preserved, pickups, count) {
  if (!count) return 0;
  for (const [key, {passage}] of roster(count)) {
    const row = pickups.get(key);
    assert(preserved.delete(key) && row?.origin === passage.origin && !row.rerouted, key);
    row.branch = true;
  }
  return count;
}

function passageReturns(road) {
  const group = new Map([...branches].filter(([, {id}]) => id === road));
  assert(group.size > 0, road);
  return book => checkReturns(book, group, key => group.has(key));
}
export const checkWesternReturns = passageReturns(westWall);
export const checkBowerReturns = passageReturns(bower);
export const checkViaductReturns = passageReturns(viaduct);
export const checkTurnReturns = book => checkReturns(book, book.chamberReturn ? chambers : fissure, isTurn);

function checkReturns({routes, pairs, restrictions, alternatives}, active, isApproved) {
  const returnVia = {...restrictions.returnVia};
  const roads = new Set([...active.values()].map(({id}) => id));
  for (const id of roads) {
    const {origin, exit, alternativeOf} = passages.get(id);
    assert.deepEqual(routes[id].slice(0, 2), [origin, exit], id);
    assert.equal(pairs[origin]?.[exit], alternativeOf ?? id, id);
    if (alternativeOf) {
      assert.equal(alternatives?.[id], alternativeOf, id);
      assert.deepEqual(routes[alternativeOf].slice(0, 2), [origin, exit], id);
      assert.deepEqual(restrictions.gates[alternativeOf], ['flag:2047448500'], id);
    }
  }
  for (const key of [...active.keys(), ...roads]) {
    assert.deepEqual(restrictions.gates[key], key === chamber ? ['flag:16000860'] : undefined, key);
    assert(!restrictions.terrain[key] && !restrictions.thresholds[key] && !restrictions.returns[key], key);
  }
  for (const [key, {id}] of active) {
    assert.deepEqual(returnVia[key], [id], key);
    delete returnVia[key];
  }
  const picks = restrictions.oneWay.filter(isApproved);
  assert.deepEqual(picks.sort(), [...active.keys()].sort(), 'one-way turns');
  return {...restrictions, oneWay: restrictions.oneWay.filter(key => !isApproved(key)), returnVia};
}

export function checkTurnProof(key, proof, prior) {
  const {passage, span, anchor} = branches.get(key);
  for (const p of [prior, proof]) {
    assert.equal(p.routeId, key);
    assert(p.canDepart && p.parts.length === p.links.length + 1 && p.links.some(link => !link.reverse), key);
    assert(p.parts.every(part => part.floor === passage.floor && part.reverse && part.anchors.length >= 2), key);
    assert(p.links.every(link => link.forward && link.meters === 0 && !Object.hasOwn(link, 'offsetY')), key);
  }
  for (const i of [0, -1]) {
    const pin = prior.parts.at(i).anchors.at(i);
    assert(pin && proof.parts.at(i).anchors.at(i) === pin, key);
  }
  if (passage === passages.get(westWall)) {
    const original = ['native_transfer', 'native_transfer', 'stone_steps'];
    assert.deepEqual(prior.links.map(link => link.kind), original.slice(0, span), key);
    assert.deepEqual(prior.links.map(link => link.rise), [-.9885, -8.2454, -8.5677].slice(0, span), key);
    assert.deepEqual(proof.links.map(link => link.rise), [-4.8648, -9.0787, -8.5677].slice(0, span), key);
    assert(prior.links.every(link => !link.reverse) && proof.links.every(link => link.kind === 'stone_steps'), key);
  }
  if (passage === passages.get(bower)) {
    assert.deepEqual(prior.links.map(link => link.rise), [-9.5799, -1.1893], key);
    assert.deepEqual(proof.links.map(link => link.rise), [-11.5733, -1.0371], key);
    assert(prior.links.every(link => link.kind === 'native_transfer' && !link.reverse), key);
    assert(proof.links.every(link => link.kind === 'stone_steps' && !link.reverse), key);
  }
  if (passage === passages.get(viaduct)) {
    assert.deepEqual(prior.links.map(link => link.rise), [-13.1079, -10.6047, -6.4105], key);
    assert.deepEqual(proof.links.map(link => link.rise), [-13.178, -10.7533, -6.6198], key);
    for (const p of [prior, proof]) assert(p.links.every(link => link.kind === 'native_transfer' && !link.reverse), key);
  }
  assert.equal(proof.parts[span].anchors[0], anchor, key);
  assert.equal(proof.links.length, span, key);
  assert(proof.links.every(link => !link.reverse && ['native_transfer', 'stone_steps'].includes(link.kind)), key);
}

// The two new branches share an exit with nine previous pickups. Keep the earlier helper on each.
// 新分支的通道也是九条既有步道的出口。每条步道原来的返程岔路都须保留。
const westernHelpers = [
  'walk-12ddaf7b89ff38', 'walk-28d6fa9f1e2200', 'walk-297908431a5110',
  'walk-38c11fb117afb5', 'walk-3dfb5fe905f78e', 'walk-a05016807c419c',
  'walk-d975bdac6bed35', 'walk-da6bc3f8e428da', 'walk-e1c6849661428b',
];
const westernFork = 'walk-a55c765c3d4737';
const westernKeys = [...branches].filter(([, branch]) => branch.id === westWall).map(([id]) => id);

export function priorWestRoutes(rules) {
  const {origin} = passages.get(westWall);
  const index = rules.sharedPaths[origin];
  if (!index || !westernKeys.some(id => index.keys.includes(id))) return rules;
  const {keys, paths, floors} = index;
  assert.equal(createHash('sha256').update(JSON.stringify({floors, keys, paths})).digest('hex'),
    '0e58eb7c9af4a5c2a37b22ddc7f20b112e76cd9b7ec038d3fb784b4c122e20de', 'western outlet index');
  const returnVia = {...rules.returnVia};
  for (const id of westernKeys) assert.deepEqual(returnVia[id], [westWall], id);
  for (const id of westernHelpers) {
    assert.deepEqual(returnVia[id], [westWall, westernFork], id);
    returnVia[id] = [westernFork];
  }
  // Remove only the two new rows and translate every surviving reference to its former index.
  // 仅扣除两条新步道，将保留的岔路编号和楼层起点逐一还原。
  const prior = keys.filter(id => !westernKeys.includes(id));
  const position = new Map(prior.map((id, i) => [id, i]));
  const old = {keys: prior,
    paths: paths.flatMap((refs, i) => position.has(keys[i]) ? [refs.map(n => position.get(keys[n]))] : []),
    floors: floors.map(([offset, ...tail]) => [position.get(keys[offset]), ...tail])};
  return {...rules, returnVia, sharedPaths: {...rules.sharedPaths, [origin]: old}};
}

function checkWestAnchors(pickups, rules, crossing) {
  const {origin, floor} = passages.get(westWall);
  const anchor = 'c2e096bb3233f6eacfb84a0d';
  assert.equal(crossing.parts[1].floor, floor);
  assert.equal(crossing.parts[1].anchors[6], anchor);
  for (const key of westernHelpers) {
    const {proof, preserved, origin: from} = pickups.get(key);
    assert(preserved && from === origin && proof.canDepart, key);
    assert.deepEqual(rules.returnVia[key], [westWall, westernFork], key);
    assert(proof.parts[1].floor === floor && proof.parts[1].anchors.includes(anchor), key);
    assert(!proof.links[0].reverse && proof.links.slice(1).every(link => link.reverse), key);
    assert(proof.parts.slice(1).every(part => part.reverse), key);
  }
}

export function checkTurnPickups(pickups, rules, crossings, count) {
  if (roster(count).has(westernKeys[0])) checkWestAnchors(pickups, rules, crossings.get(westWall));
  for (const [key, {id, passage, span, anchor}] of roster(count)) {
    const row = pickups.get(key);
    const ref = crossings.get(id);
    assert(ref && !ref.canDepart && row.branch && !row.preserved && row.origin === passage.origin, key);
    assert.deepEqual(rules.returnVia[key], [id], key);
    assert.deepEqual(row.proof.links, ref.links.slice(0, span), key);
    assert.equal(ref.parts[span].floor, row.proof.parts.at(-1).floor, key);
    assert.equal(ref.parts[span].anchors[0], anchor, key);
    assert.equal(row.proof.parts.at(-1).anchors[0], anchor, key);
  }
}

export function checkTurnTrace(walk, source, {origin, proof, meters}) {
  const {id, parts, receipt, guide} = walk;
  const {span, signature, passage} = branches.get(id);
  assert.equal(origin, passage.origin, id);
  assert.equal(parts.length, span + 1, id);
  assert.equal(receipt.gaps.length, span, id);
  for (const i of [0, -1]) assert.deepEqual(parts.at(i).points.at(i), source.parts.at(i).points.at(i), id);
  // The last leg may diverge only after the landing shared with the through route.
  // 取物末段只能从赐福路线共用的落脚点开始分岔。
  const prefix = [parts.slice(0, span).map(p => p.points), receipt.gaps, parts[span].points[0],
    guide.steps.filter(step => step[0] < span)];
  assert.equal(createHash('sha256').update(JSON.stringify(prefix)).digest('hex'), signature, id);
  const spans = parts.map(({points}, i) => {
    assert.equal(points.length, proof.parts[i].anchors.length, id);
    return [passage.floor, points.length, guide.steps.filter(step => step[0] === i).length];
  });
  return {from: origin, parts: spans, crossMap: false, relief: guide.relief, meters};
}
