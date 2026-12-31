import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isTurn, turnSignature} from './分支接续.mjs';

// Each row binds the existing entry conditions, signed ground stops, and the exact pickup list.
// 每条记录依次核对原通道的通行条件、实测地面步点和能在此转向的取物路线清单。
const approved = new Map([
  ['grace-2dec7740edfc10', [['flag:13000850'], '6f032185d6dff673d973d1a8419f3014ca59e4fbbabdb56b5fcdfaba6fe336c7', 'ec7623b5ce3f812cc29e630e379052b5a8874ca579d09a9886c6935a49763624']],
  ['grace-31c2820694c092', [[], 'c321d7874b6f23bf345b5effc8baba21daec34a2d32ce7b5c0be9b2de0d7073b', '98974a0708faedea4d86f536da643466004a2e308359f81449055d1c880bbd7f']],
  ['grace-3dd26440e1a362', [[], '14fc0e6f7c6a922747d9db6610c184ef066503ceb30804ee85c1ff405d4e1422', '262965e482c82cf59dbfc8889cf0b6b1769245b07560f6f54997d5368ed29987']],
  ['grace-3fcfa9d8593b75', [['flag:12020850'], '6c354dada7322a2673859bfeff1232d4e191ad7118f8bf1263698713c87ebdcb', 'e672cbb5231f40731b5b4bef6e7560c6d37e13514941911ce2d77d96ecfa90c6']],
  ['grace-42bd89eb900728', [['flag:43010800'], '26dcccb3494a91b871f15dde16bee7a15d9455c7d8951b181eefbeebf42b1d62', '1b7c8c0cf406e190474902e5a68696fcc19f8fd95a38779c699def437c92d3de']],
  ['grace-5b98d2d871902d', [[], 'df279afea6fa3402d11da6ca861d709f772c41233136bd2f64a7d7ee1eaa58e3', 'bc6cbd6bd8e4f86ad9b6eba8e657384586bd50f2e0c56bb0f170dc91b833ba47']],
  ['grace-606ceafffe5b70', [[], '6825b3afaf6a01fc4aca9cac8192254f620f6ebc87edbfb43c8761871efd121d', '30c86ced9d282a969e1aa23b82a93f4ebcb3a7b7b912065afa781111feafd99c']],
  ['grace-6dd0de1bf8eae1', [[], '861ba90ee696590e988068584bdd5c42bff75726b6057f84223935cc1dcf7521', '125b50368bfde67148f4d1aed048094e07e06d22392384f58a63d404173143bd']],
  ['grace-73ac17329dcb8c', [[], '4b3cb880ff26bbe92a423aa07be11a4011a421f43f798aef10a3cb00f9255a58', '302f6bc9231ec619542412768bd1986d2c1905e172b12b9c49aa2ad812d5e168']],
  ['grace-87c3b75f7a4fa5', [[], '18360ad8664f2d05ffe937f82c844e450f39ddfc72e559836fc15eada8a2909f', 'f8e47bd0271ae4eece0ac2dbda805e514a8ca6d3acee0f233409aa9e1b072819']],
  ['grace-88fc42c297429f', [['flag:1045520500'], '51a39d386628842e6e166f6633c51c5f572771b0e37fc1795df761bb45b00175', '53c86dc446186043a2b867ee3add960c282f1896a76ea132ce75c77c114aefad']],
  ['grace-8d486782b5cedb', [['flag:15000850'], '54d9679ef561b5756fd49f0b3ba932f0b309743c1357d265a3dc70910716668f', 'd461815d7df35c9979d065c43b3e8a960aedac02ab86e2bbe6a1864edb1052db']],
  ['grace-8de5e8035dcc01', [[], '0d089bf033f545045b6e23c512cc05bee5331d9054bb12a93cf4be5ddae28358', '74c2d8d58402bcf6741ecc559e0dd8ead52a186c589d37f06e0676c245c02c2d']],
  ['grace-92692f4071affc', [['flag:12010800'], '5a15af9dafd7243dfc6ce75ee9dda191628741cc1edf7027db23c4c6778ed350', '9677b6c2673d26bf8ebc47b07476aa40f322437e045126f909e18bd721e7a0f4']],
  ['grace-e1230084145947', [[], '2c80ef728bd32ffb19c09c83f4fce00d3dfed6b8471cc8134d4987a52e327c47', 'd89a4de5b71370478afedd01613f438f8d04e42c207968f222b4357d965e0eef']],
  ['grace-f03fca504db062', [[], 'f63aa423d56a6d129be7883092ac2e0a52c71abf37c4daf178e3b8d47c7e65cd', 'fbec589ba36deddd88931d8b89ca03a78dc9c1ab348a50d6e7c706109d39539e']],
]);

const signature = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function checkPickupOutlets({routes, pairs, restrictions}) {
  const remaining = {...restrictions.returnVia};
  const oneWay = new Set(restrictions.oneWay);
  const direct = new Set();
  for (const [id, [gates, , turns]] of approved) {
    const [origin, destination] = routes[id];
    assert.equal(pairs[origin]?.[destination], id);
    assert.deepEqual(restrictions.gates[id] ?? [], gates, id);
    const keys = [];
    for (const [key, refs] of Object.entries(remaining)) {
      if (!refs.includes(id)) continue;
      assert.deepEqual(refs, [id], key);
      assert(oneWay.has(key), key);
      direct.add(key);
      keys.push(key);
      delete remaining[key];
    }
    assert.equal(signature(keys.sort()), turns, id);
  }
  assert.equal(direct.size, 173);
  // Only a single reversible tail may intervene. Verify its identity as well as the start.
  // 借路时只允许经过一条可折返的末段，因此要同时核对取物路线与所借支路。
  const helpers = [];
  for (const [key, refs] of Object.entries(remaining)) {
    if (!refs.some(id => direct.has(id))) continue;
    assert(oneWay.has(key) && refs.length === 1, key);
    helpers.push([key, refs[0]]);
    delete remaining[key];
  }
  assert.equal(helpers.length, 36);
  assert.equal(signature(helpers.sort()), 'd9c5a96c966d44d677918c5c3f21b4c80b7928bf94928d5e05f33a81b85335d4');
  return {...restrictions, returnVia: remaining};
}

export function checkOutletAnchors(id, proof, parts, crossings, turns) {
  const turn = turns && turnSignature(id, turns);
  const prefix = crossings && prefixes.get(id);
  const entry = prefix ?? approved.get(id);
  if (!entry && !turn) return;
  const spans = [];
  for (const [part, {anchors}] of proof.parts.entries()) {
    assert.equal(anchors.length, parts[part].anchors.length, id);
    if (anchors.some(Boolean)) spans.push({anchors, part});
  }
  assert.equal(signature(spans), turn || entry[1], id);
  if (prefix || turn) crossings.set(id, proof);
  for (const {part, anchors} of spans) parts[part].anchors = anchors;
}

const classroom = 'grace_schoolhouse_classroom';
const church = 'grace_church_of_cuckoo';
const wheel = 'grace-9c80130937db58';
const cemetery = 'd74fb9b6afa06ee2ccb97af6';

// The two rides use opposite sides of the wheel and meet at a single rock ledge.
// 上下行踏板位于大水车的两侧，两段路线只在墓地岩台的同一个步点相接。
export function checkWheelLanding(id, proof, parts) {
  if (id !== wheel) return;
  const anchors = [cemetery, ...Array(12).fill(null)];
  assert.equal(parts[1].floor, 'm14_00_00_00', id);
  assert.equal(parts[1].anchors.length, anchors.length, id);
  assert.deepEqual(proof.parts[1].anchors, anchors, id);
  parts[1].anchors = anchors;
}

function wheelRoutes(rules) {
  const keys = Object.keys(rules.returnVia).filter(key => rules.returnVia[key].includes(wheel));
  assert.equal(keys.length, 23, wheel);
  assert.equal(signature(keys.sort()), '916a457a34d519d0fd0621265715429c9aae3cb7fd2d3a252dc6c2b79d0816c7', wheel);
  return new Set(keys);
}

export function checkWheelReturns({routes, pairs, restrictions}) {
  assert.deepEqual(routes[wheel], [classroom, church, 402, 84], wheel);
  assert.equal(pairs[classroom]?.[church], wheel);
  const keys = wheelRoutes(restrictions);
  const returnVia = {...restrictions.returnVia};
  for (const key of [wheel, ...keys]) {
    assert(!restrictions.gates[key] && !restrictions.thresholds[key] && !restrictions.terrain[key], key);
    if (key === wheel) continue;
    assert.deepEqual(returnVia[key], [wheel], key);
    delete returnVia[key];
  }
  assert.deepEqual(restrictions.oneWay.filter(key => keys.has(key)).sort(), [...keys], wheel);
  const oneWay = restrictions.oneWay.filter(key => !keys.has(key));
  return {...restrictions, oneWay, returnVia};
}

export function checkWheelPickups(pickups, rules) {
  for (const id of wheelRoutes(rules)) {
    const {origin, preserved, proof} = pickups.get(id);
    assert(origin === classroom && preserved && proof.parts.length === 2, id);
    assert(proof.parts.every(part => part.floor === 'm14_00_00_00' && part.reverse), id);
    assert.equal(proof.parts[1].anchors[0], cemetery, id);
    assert.deepEqual(proof.links, [
      {kind: 'event_lift', forward: true, reverse: false, meters: 0, rise: -79.8688},
    ], id);
  }
}

// Keep the prior roof and cave junctions under their own checks.
// 教区屋顶和龙洞原有的岔口须沿用各自的核验清单。
const earlier = new Set([
  'walk-1531c7e72f6967', 'walk-1e46dd0bfc6f6b', 'walk-628bec27f4475b',
  'walk-716e2e9088ccb0', 'walk-8a8aaa094f1f0a', 'walk-a8c71d5e7a3a68',
  'walk-c0e9b73a7224b8', 'walk-ddcc3b1cd170df', 'walk-ddeef486758c87',
  'walk-deb03bfa44d366', 'walk-e075b29682adee', 'walk-e52278c7c8bbb0',
  'walk-e53b9878eb7d92',
]);
const prefixes = new Map([
  ['grace-31c2820694c092', ['grace_shadow_keep_church_district_entrance',
    '1d3ba5969a7ed58ce42c0826e4c83fc7d393e5dabb2a81595dcd755e12f3bee7',
    '326b95746aaab307145907c4260116d75b9c0769b7b0842cf3640612a6fd5436']],
  ['grace-42bd89eb900728', ['grace_gravesite_plain_main_dragon_s_pit',
    '40885240cc75ea66c4171769a8cb3913b6b88b6395321eeb75e72cd893f36e62',
    'fe3f4d11a317afa630db924c3311beb4b857fcd0bfab93f53d8e51c8525279d5']],
  ['grace-494730aab532fa', ['grace_deeproot_depths_main_root_facing_cliffs',
    '2a7fccb783bc9d0ef8644de896fb4865cf1cc746ef19e24be719da6d244aecb4',
    '17bee499ced3504350732b688ad5adfbe62e83407252aa6f8ad6110dfdb64397']],
  ['grace-68fe3e44c9ad4f', ['grace_gravesite_plain_main_ellac_river_cave',
    '8c89d9788e43c9c1fcd68685d8814d380605620e8d0bb2ebc7eec43927103a23',
    '67414e8eaecfa679d891c3cba20cf72efb1b4c652afcd2fa952cc2ebd6423b53']],
  ['grace-a05bf539342577', ['grace_volcano_manor_main_subterranean_inquisition_chamber',
    'cfc8331577de760e172878b2e1d0d07082cc9076711cb3c4d188d8ecce7052af',
    '4b3ab7931a0a40348ab850979f763775eebca215ef6434a02c4af69a7baf2b04']],
  ['grace-bf0fcc058bf38e', ['grace_elphael_drainage_channel',
    '7eb09c9b02423ba047c61f88f423b66cc563b3d666031aab5a782e67282f749f',
    '1d90e6c457c52eb918e213dbe5da708e0828a5df337146c5d9ca9a2864e298cd']],
]);

function prefixRoutes({returnVia}) {
  const selected = Object.entries(returnVia).filter(([key, refs]) =>
    !earlier.has(key) && !isTurn(key) && refs.some(id => prefixes.has(id)));
  const groups = Map.groupBy(selected, ([, refs]) => refs[0]);
  assert.equal(groups.size, prefixes.size, 'shared approaches');
  for (const [id, [, , digest]] of prefixes) {
    const keys = groups.get(id)?.map(([key, refs]) => {
      assert.deepEqual(refs, [id], key);
      return key;
    });
    assert(keys && signature(keys.sort()) === digest, id);
  }
  return selected;
}

export function checkPrefixReturns({routes, pairs, restrictions}) {
  const returnVia = {...restrictions.returnVia};
  const keys = new Set();
  for (const [key] of prefixRoutes(restrictions)) {
    keys.add(key);
    delete returnVia[key];
  }
  for (const [id, [origin]] of prefixes) {
    assert.equal(routes[id][0], origin, id);
    assert.equal(pairs[origin]?.[routes[id][1]], id, id);
  }
  const battles = new Map([
    ['grace-a05bf539342577', ['flag:16000860']],
    ['grace-42bd89eb900728', ['flag:43010800']],
  ]);
  for (const id of [...keys, ...prefixes.keys()]) {
    assert.deepEqual(restrictions.gates[id], battles.get(id), id);
    assert(!restrictions.terrain[id] && !restrictions.thresholds[id], id);
  }
  assert.deepEqual(restrictions.oneWay.filter(key => keys.has(key)).sort(), [...keys].sort());
  const oneWay = restrictions.oneWay.filter(key => !keys.has(key));
  return {...restrictions, oneWay, returnVia};
}

export function checkPrefixPickups(pickups, rules, crossings) {
  for (const [key, [id]] of prefixRoutes(rules)) {
    const {origin, preserved, proof} = pickups.get(key);
    const ref = crossings.get(id);
    assert(ref && preserved && origin === prefixes.get(id)[0], key);
    const n = proof.links.length, landing = ref.parts[n];
    assert(landing?.anchors[0] && proof.links.some(link => !link.reverse), key);
    assert.deepEqual(proof.links, ref.links.slice(0, n), key);
    assert.equal(proof.parts[n].floor, landing.floor, key);
    assert.equal(proof.parts[n].anchors[0], landing.anchors[0], key);
  }
}
