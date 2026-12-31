import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

// Each landing fixes the prefix, the supporting floor and the exact routes that can turn here.
// 每处落脚点分别核对原路前段、承托地面和允许在此转向的取物路线。
const passages = new Map([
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
export const turnSignature = id => passages.get(id)?.anchors;
export function bindTurns(preserved, pickups, count) {
  if (!count) return 0;
  assert.equal(branches.size, count, 'pickup turns');
  for (const [key, {passage}] of branches) {
    const row = pickups.get(key);
    assert(preserved.delete(key) && row?.origin === passage.origin && !row.rerouted, key);
    row.branch = true;
  }
  return branches.size;
}

export function checkTurnReturns({routes, pairs, restrictions}) {
  const returnVia = {...restrictions.returnVia};
  for (const [id, {origin, exit}] of passages) {
    assert.deepEqual(routes[id].slice(0, 2), [origin, exit], id);
    assert.equal(pairs[origin]?.[exit], id, id);
  }
  for (const key of [...branches.keys(), ...passages.keys()]) {
    assert(!restrictions.terrain[key] && !restrictions.thresholds[key] && !restrictions.gates[key]
      && !restrictions.returns[key], key);
  }
  for (const [key, {id}] of branches) {
    assert.deepEqual(returnVia[key], [id], key);
    delete returnVia[key];
  }
  const picks = restrictions.oneWay.filter(isTurn);
  assert.deepEqual(picks.sort(), [...branches.keys()].sort(), 'one-way turns');
  return {...restrictions, oneWay: restrictions.oneWay.filter(key => !isTurn(key)), returnVia};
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
  assert.equal(proof.parts[span].anchors[0], anchor, key);
  assert.equal(proof.links.length, span, key);
  assert(proof.links.every(link => !link.reverse && ['native_transfer', 'stone_steps'].includes(link.kind)), key);
}

export function checkTurnPickups(pickups, rules, crossings) {
  for (const [key, {id, passage, span, anchor}] of branches) {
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
