import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const {createCatalog} = await import(program('core/dist/catalog/index.js'));
const {graceNetwork, planPickup, journeyCatalog, loadPath, readLeg, gateFor, gateIds, encodeShare, restoreShare} = await import(program('core/dist/journey/index.js'));

test('return instructions warn before the hidden wall and leave the original guide intact', async () => {
  const trace = {id: 'road', receipt: {}, parts: [{points: [0, 1, 2, 3, 4, 5]}],
    guide: {steps: [[0, 2, 0, '墙面', '向前', '', '', '隐藏墙']]},
    retrace: {steps: [0, 1, 3, 5].map(i => [0, i, 0, '回程', '返回', '', ''])}};
  const before = structuredClone(trace);
  const back = await readLeg({route: async () => trace}, trace.id, 'gate', 'town', true);
  const marked = back.guide.steps.filter(step => step[7] === '隐藏墙');
  assert.deepEqual(marked.map(s => s[1]), [1]);
  assert.match(marked[0][4], /敲一下墙面/);
  assert.deepEqual(trace, before);
});

test('each permanent seal charges the right key once and leaves its own door independent', () => {
  const gate = (kind, flag, stoneswordKeys) => gateFor({mechanism: {kind, flag, stoneswordKeys}});
  assert.equal(new Set(gateIds()).size, gateIds().length);
  const first = gate('stonesword_seal', 18000570, 2);
  assert.equal(first.keys, 2);
  assert.equal(first.key.itemId, 'item_stonesword_key');
  assert.equal(gate('stonesword_seal', 18000570), undefined);
  assert.notEqual(gate('stonesword_seal', 16000565, 2).id, first.id);
  assert.throws(() => gate('stonesword_seal', 30080565, 2));
  assert.notEqual(gate('summonwaterDoor', 1045398550).id, gate('summonwaterStatue', 1045390570, 1).id);
  assert.throws(() => gate('summonwaterDoor', 1045390570));
  const portal = gate('rauh_seal', 2047440610);
  assert.equal(portal.keys, 1);
  assert.equal(portal.key.itemId, 'item_imbued_sword_key');
  assert.throws(() => gate('rauh_seal', 2047440610, 1));
  const tomb = gate('wyndhamStatue', 30070570, 1);
  assert.equal(tomb.id, 'flag:30070570');
  assert.equal(tomb.keys, 1);
  assert.equal(tomb.key.itemId, 'item_stonesword_key');
  assert.equal(gate('wyndhamSeal', 30070570), undefined);
  assert.equal(gate('wyndhamStatue', undefined, 1), undefined);
  assert.equal(gate('wyndhamSeal'), undefined);
  assert.throws(() => gate('wyndhamStatue', 1038520570, 1));
  assert.throws(() => gate('wyndhamStatue', 30070570, 2));
});

const version = {manifest: 'a'.repeat(64), snapshotId: 'b'.repeat(64), programVersion: '1', toolVersion: '2', rulesVersion: 'first'};
const edition = {version, audience: 'public'};
const position = {point: [50, 20], layer: 'M00'};
const target = {itemId: 'sword', sourceId: 'reward', siteId: 'chest', claimId: 'one'};
const name = (id, kind) => ({id, kind, name: id, aliases: [], en: id});
const ids = ['start', 'ruins'];
const places = createCatalog({...version, format: 1, audience: edition.audience, withdrawn: {},
  items: [name('sword', 'weapon')], graces: ids.map(id => ({...name(id, 'grace'), position, area: 'river'})),
  sources: [{sourceId: 'reward', items: ['sword'], method: '拾取', title: '宝箱', action: '打开宝箱', finish: '查看物品',
    requirements: [], taskClaimId: null, sites: [{...target, area: 'river', name: 'chest', position,
      access: {routeId: 'cellar', meters: 272, level: 'recorded', origin: 'ruins'}}]}]}, version.snapshotId, 'public');
const graph = graceNetwork({...version, schema: 1, pairs: {start: {ruins: 'road'}}, crater: {},
  routes: {road: ['start', 'ruins', 2754, 0]}}, version, ids,
  {...version, rule: 'allowed', graces: ids, noDeparture: [], noArrival: []});
const facts = {lit: new Set(ids), fulfilled: new Set(['allowed']), keys: 0, version: 'first'};
const query = {version, target, preference: 'balanced', origin: 'start', revision: null, sequence: 5};
const plan = (q = query, f = facts) => planPickup(q, edition, places, graph, {facts: f, budget: 500});

test('the comparison keeps the exact site, a local preview has no approach, and a share restores it', () => {
  const choice = plan();
  assert.equal(choice.answers.walk.path.walkingMeters, 3026);
  assert.equal(choice.answers.travel.path.walkingMeters, 272);
  for (const answer of Object.values(choice.answers)) {
    assert.equal(answer.path.sections.at(-1).to.nodeId, 'chest');
    assert.equal(answer.reachable, null);
  }
  assert.equal(plan({...query, origin: null}).answers.local.path.sections.length, 1);
  assert.equal(plan(query, {...facts, lit: new Set(['start'])}).answers.travel.reason, 'unlit-arrival');
  assert.throws(() => plan({...query, target: {...target, claimId: 'wrong'}}));
  const lookup = journeyCatalog(edition, places, graph);
  const share = encodeShare(choice, 'travel', lookup);
  const restored = restoreShare(share, lookup, () => ({reachable: false, claimable: null, reasons: ['dark']}));
  assert.equal(restored.state, 'preview');
  assert.equal(restored.original.sections[0].to.nodeId, 'ruins');
});

test('a different crater state or a closed seal disqualifies both approaches to the same pickup', () => {
  const flag = 'flag:1050390201';
  const gated = graceNetwork({...version, schema: 1, pairs: {start: {ruins: 'road'}}, crater: {},
    routes: {road: ['start', 'ruins', 12, 0]}, restrictions: {terrain: {cellar: 'crater'}, gates: {cellar: [flag]}}},
    version, ids, {...version, rule: 'allowed', graces: ids, noDeparture: [], noArrival: []});
  const evaluate = (world, opened) => planPickup(query, edition, places, gated,
    {facts: {...facts, fulfilled: new Set(opened ? [flag, 'allowed'] : ['allowed'])}, budget: 500, world}).answers;
  for (const mode of ['walk', 'travel']) {
    assert.equal(evaluate('crater', false)[mode].reason, 'seal');
    assert.equal(evaluate('intact', true)[mode].reason, 'terrain');
    assert.equal(evaluate('crater', true)[mode].state, 'available');
  }
});

test('parallel walks retain their own seals, direction and saved route identity', () => {
  const flag = 'flag:1050390201';
  const book = {...version, schema: 1, crater: {}, pairs: {start: {ruins: 'gate'}},
    routes: {gate: ['start', 'ruins', 140, 30], cliff: ['start', 'ruins', 175, 40]},
    alternatives: {cliff: 'gate'}, restrictions: {terrain: {}, gates: {gate: [flag]}}};
  const open = patch => graceNetwork({...book, ...patch}, version, ids, null);
  const graph = open();
  const walk = (...flags) => graph.inspect('start', 'ruins', 100, undefined, new Set(flags));
  assert.deepEqual(walk().legs.map(edge => edge.id), ['cliff']);
  assert.deepEqual(walk(flag).legs.map(edge => edge.id), ['gate']);
  assert.equal(graph.direct('start', 'ruins').edge.id, 'gate');
  assert.equal(graph.direct('start', 'ruins', undefined, 'cliff').edge.id, 'cliff');
  assert.equal(graph.direct('ruins', 'start', undefined, 'cliff'), undefined);
  assert.equal(graph.inspect('ruins', 'start', 100, undefined, new Set([flag])).state, 'blocked');
  for (const alternatives of [{}, {cliff: 'cliff'}, {missing: 'gate'}, {cliff: 'missing'}, {gate: 'gate'}])
    assert.throws(() => open({alternatives}));
  assert.throws(() => open({routes: {...book.routes, cliff: ['ruins', 'start', 175, 40]}}));
});

test('the Shadow Keep exit stays gated independently of the plaza battle', () => {
  const gate = 'shadow-keep:main-gate-open', plaza = 'flag:21000850';
  const network = graceNetwork({...version, schema: 1, crater: {},
    pairs: {start: {ruins: 'enter'}, ruins: {start: 'exit'}},
    routes: {enter: ['start', 'ruins', 642, 46], exit: ['ruins', 'start', 642, 46]},
    restrictions: {terrain: {}, gates: {exit: [gate]}}}, version, ids, null);
  const progress = new Set([plaza]);
  const leave = () => network.inspect('ruins', 'start', 100, undefined, progress);
  assert.equal(network.inspect('start', 'ruins', 100, undefined, progress).state, 'available');
  assert.deepEqual(leave(), {state: 'locked', gates: [gate]});
  progress.add(gate);
  assert.equal(leave().state, 'available');
  progress.delete(gate);
  assert.deepEqual(leave(), {state: 'locked', gates: [gate]});
});

test('a cleared battlefield leaves the one-sided cathedral door independent', () => {
  const boss = 'flag:10000800', door = 'flag:10008540';
  const network = graceNetwork({...version, schema: 1, crater: {},
    pairs: {start: {ruins: 'enter'}, ruins: {start: 'exit'}},
    routes: {enter: ['start', 'ruins', 15, 0], exit: ['ruins', 'start', 16, 0]},
    restrictions: {terrain: {}, gates: {enter: [boss, door], exit: [boss]}}},
    version, ids, null);
  const cleared = new Set([boss]);
  assert.deepEqual(network.inspect('start', 'ruins', 100, undefined, cleared), {state: 'locked', gates: [door]});
  assert.equal(network.inspect('ruins', 'start', 100, undefined, cleared).state, 'available');
  assert.equal(network.inspect('start', 'ruins', 100, undefined, new Set([door, boss])).state, 'available');
  assert.deepEqual(network.inspect('start', 'ruins', 100, undefined, new Set([door])).gates, [boss]);
});

test('a verified return retains its step labels and uses the stored outward resource', async () => {
  const book = {...version, schema: 1, pairs: {ruins: {start: 'out'}}, crater: {},
    routes: {out: ['ruins', 'start', 15, 0]}, restrictions: {gates: {}, terrain: {}, returns: {out: 15}}};
  const network = graceNetwork(book, version, ids, null);
  assert.equal(network.direct('start', 'ruins').edge.reverseOf, 'out');
  assert(network.destinations('start').has('ruins'));
  const altered = graceNetwork({...book, crater: {out: ['variant', 12, 1]}}, version, ids, null);
  assert.equal(altered.direct('start', 'ruins', 'crater').state, 'terrain');
  assert.equal(altered.direct('start', 'ruins', 'intact').edge.cost, 15);
  assert.equal(altered.inspect('start', 'ruins', 100, 'crater').state, 'blocked');
  const {path} = planPickup(query, edition, places, network, {facts, budget: 100}).answers.walk;
  assert.equal(path.walkingMeters, 287);
  assert.deepEqual(path.sections[0].ref, {routeId: 'out', sectionId: 'approach', direction: 'reverse'});
  const from = [5, 4, 3], to = [20, 4, 3];
  const route = async (id, origin) => {
    assert.equal(origin, 'ruins');
    return {id, guide: {steps: [['outward']], levels: ['hill']}, retrace: {steps: [['home']]},
      receipt: {}, parts: [{points: [from, to]}]};
  };
  const [back] = await loadPath(path, {route});
  assert.deepEqual(back.trace.parts[0].points, [to, from]);
  assert.deepEqual(back.trace.guide, {steps: [['home']], levels: ['hill']});
  const lookup = journeyCatalog(edition, places, network);
  const link = encodeShare(planPickup(query, edition, places, network, {facts, budget: 100}), 'walk', lookup);
  assert.equal(restoreShare(link, lookup, () => ({reachable: true, claimable: null, reasons: ['review seal']}))
    .original.sections[0].ref.direction, 'reverse');
  assert.equal(lookup.section({...path.sections[0].ref, direction: 'forward', routeId: 'return:out'}, target), undefined);
  assert.throws(() => graceNetwork({...book, restrictions: {...book.restrictions, returns: {bad: 1}}}, version, ids, null));
});

test('break the trace on travel and reject a 0.11 metre step between adjoining walks', async () => {
  const choice = plan();
  const trace = (id, x) => ({id, guide: {steps: [[]]}, receipt: {}, parts: [{points: [[x, 1, 1], [1, 1, 1]]}]});
  const reader = {route: async id => trace(id, 1.11)};
  await assert.rejects(loadPath(choice.answers.walk.path, reader), /junction/);
  assert.equal((await loadPath(choice.answers.travel.path, reader))[0].trace, null);
  assert.equal((await loadPath(choice.answers.walk.path, {route: async id => trace(id, 1.08)})).length, 2);
  assert.equal(gateFor({mechanism: {kind: 'lift'}}), undefined);
  assert.throws(() => gateFor({mechanism: {kind: 'forsakenImp', flag: 2}}));
});

test('an original portal guide survives sharing but cannot be replayed as a grace walk', () => {
  const local = {...places, getBySite(...args) {
    const row = places.getBySite(...args);
    return {...row, site: {...row.site, access: {...row.site.access, level: 'local', landing: 'f'.repeat(24)}}};
  }};
  const choice = planPickup(query, edition, local, graph, {facts, budget: 500});
  assert.equal(choice.answers.walk.state, 'incomplete');
  assert.equal(choice.answers.walk.reason, 'waygate');
  const guide = planPickup({...query, origin: null}, edition, local, graph, {facts, budget: 500});
  const answer = guide.answers.local;
  assert.equal(answer.path.sections[0].kind, 'transition');
  assert.equal(answer.reachable, null);
  assert.equal(answer.claimable, null);
  const lookup = journeyCatalog(edition, local, graph);
  const share = encodeShare(guide, 'local', lookup);
  const payload = JSON.parse(share);
  assert.equal(payload.origin, 'ruins');
  assert.equal(payload.refs[0].routeId, 'cellar');
  assert.throws(() => restoreShare(JSON.stringify({...payload, mode: 'walk'}), lookup, () => null), /waygate/);
});

test('an unknown approach stays in the guide and share preview / 前段未核实的路线只供查看攻略和分享预览', async () => {
  const {openShare} = await import(program('player/platform/sharing.js'));
  const local = {...places, getBySite(...args) {
    const row = places.getBySite(...args);
    const access = {...row.site.access, level: 'local', landing: 'f'.repeat(24), approach: 'unverified'};
    return {...row, site: {...row.site, access}};
  }};
  const choice = planPickup(query, edition, local, graph, {facts, budget: 500});
  assert.equal(choice.answers.walk.state, 'incomplete');
  assert.equal(choice.answers.walk.reason, 'missing-approach');
  const guide = planPickup({...query, origin: null}, edition, local, graph, {facts, budget: 500});
  assert.equal(guide.answers.local.reachable, null);
  assert.equal(guide.answers.local.claimable, null);
  const lookup = journeyCatalog(edition, local, graph);
  const text = encodeShare(guide, 'local', lookup);
  const restored = openShare(text, lookup, graph, facts);
  assert.equal(restored.state, 'preview');
  assert.equal(restored.assessment.reachable, null);
  assert(restored.assessment.reasons.some(reason => reason.includes('尚未核实')));
  const payload = {...JSON.parse(text), mode: 'walk'};
  assert.throws(() => restoreShare(JSON.stringify(payload), lookup, () => null), /missing-approach/);
});
