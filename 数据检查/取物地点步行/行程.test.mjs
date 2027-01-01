import assert from 'node:assert/strict';
import {test} from 'node:test';
import {outletRoute, roadside} from '../../试装/静态包/管道取物.mjs';
import {crypt, cryptRoute, mine, mineRoute} from '../../试装/静态包/矿道返程.mjs';
import {checkRoads, orderedTracks, replay} from './行程.mjs';

const graces = new Set(['east', 'west']);
const sites = new Map([...graces].map(origin => [
  'item-' + origin, {access: {origin, level: 'walk', routeId: 'walk-' + origin}},
]));
const book = {
  crater: {}, routes: {bridge: ['east', 'west', 21, 2]},
  restrictions: {gates: {bridge: ['door']}, terrain: {}, returns: {bridge: 24}},
};

function fixture() {
  const roads = [
    {id: 'bridge', from: 'east', to: 'west', cost: 21, conditions: ['door']},
    {id: 'return:bridge', reverseOf: 'bridge', from: 'west', to: 'east', cost: 24, conditions: ['door']},
  ];
  for (const origin of graces) {
    const node = 'turn-' + origin;
    const segment = {routeId: 'walk-' + origin, origin, first: 0, last: 8};
    roads.push({id: segment.routeId + '/0/8', from: origin, to: node, cost: 7, segment});
    roads.push({id: 'arrive:item-' + origin, from: node, to: 'item-' + origin, cost: 0});
  }
  return roads.map(road => ({...road, risk: 0}));
}

function verify(roads, registry = book) {
  const net = {endpoints: () => [...graces, ...sites.keys()].values(), roads: () => roads.values()};
  return checkRoads(net, graces, sites, registry);
}

test('同一扇门的两个方向各有距离，任一方向漏检都会被发现', () => {
  const roads = fixture();
  assert.equal(verify(roads).counts.closed, 2);
  assert.throws(() => verify(roads.slice(1)), /bridge/);
  assert.throws(() => verify(roads.filter(r => r.id !== 'return:bridge')), /bridge/);
  roads[1].conditions = [];
  assert.throws(() => verify(roads), /return:bridge/);
});

test('不同赐福的取物地点共用岔口会绕过桥上的门', () => {
  const roads = fixture();
  const right = roads.find(r => r.segment?.origin === 'west');
  right.to = 'turn-east';
  roads.find(r => r.from === 'turn-west').from = right.to;
  assert.throws(() => verify(roads), /turn-east/);
});

test('从物品站位出发时必须回到原来抵达的岔口', () => {
  const roads = fixture();
  const leaving = {id: 'leave:item-east', from: 'item-east', to: 'turn-east', cost: 0, risk: 0};
  roads.push(leaving);
  verify(roads);
  leaving.to = 'east';
  assert.throws(() => verify(roads), /item-east/);
});

test('岔口须同层，单向落差不计步行米数，也不能反向攀回', async () => {
  const route = async id => ({id, parts: [{points: [[0, 5, 0], [3, 5, 0]]}, {points: [[3, 0, 0]]}]});
  const connection = async routeId => ({
    routeId, canDepart: true, links: [{kind: 'drop', rise: -5, forward: true, reverse: false, meters: 0}],
    parts: [{floor: routeId === 'other' ? 'roof' : 'gallery', anchors: ['start', 'edge'], reverse: true},
      {floor: 'ground', anchors: ['bottom'], reverse: true}],
  });
  const edges = [
    {id: 'lead', from: 'east', to: 'edge', cost: 3, segment: {origin: 'east', routeId: 'a', first: 0, last: 1}},
    {id: 'down', from: 'edge', to: 'bottom', cost: 0, segment: {origin: 'east', routeId: 'b', first: 1, last: 2}},
  ];
  function run(list, meters) {
    const verify = replay({route, connection}, new Map(list.map(edge => [edge.id, edge])), sites);
    return verify(list[0].from, list.at(-1).to, {meters, roads: list.map(edge => ({...edge, kind: 'walk'}))});
  }
  assert.equal((await run(edges, 3)).meters, 3);
  await assert.rejects(run(edges, 8), /meters/);
  const [, drop] = edges;
  await assert.rejects(run([{...drop, from: 'bottom', to: 'edge',
    segment: {...drop.segment, first: 2, last: 1}}], 0), assert.AssertionError);
  drop.segment.routeId = 'other';
  await assert.rejects(run(edges, 3), /edge/);
});

test('取物路线只能沿登记出口顺坡走到指定赐福', () => {
  const segment = {routeId: 'bridge', origin: 'east', first: 4, last: 7, exit: 'west'};
  const road = {id: 'bridge/4/7', cost: 5, risk: 0, conditions: ['door'], from: 'turn-east', to: 'west', segment};
  const outlets = {...book, restrictions: {...book.restrictions, returnVia: {'walk-east': ['bridge']}}};
  const inspect = patch => verify([...fixture(), {...road, ...patch}], outlets);
  assert.equal(inspect({}).counts.closed, 3);
  assert.throws(() => verify([...fixture(), road]), /bridge/);
  for (const patch of [{first: 0}, {first: 9}, {exit: 'east'}, {exit: undefined}])
    assert.throws(() => inspect({segment: {...segment, ...patch}}), /bridge/);
  assert.throws(() => inspect({to: 'east', segment: {...segment, exit: 'east'}}), /bridge/);
  assert.throws(() => inspect({conditions: []}), /bridge/);
  assert.throws(() => inspect({from: 'turn-west'}), /turn-west/);
});

test('普通赐福出口不能冒用管道首点或伪造闭环终点', () => {
  const registry = structuredClone(book);
  registry.restrictions.returnVia = {'walk-east': ['bridge']};
  const segment = {routeId: outletRoute + '-exit', first: 0, last: 114, origin: 'east', exit: 'east'};
  const road = {id: 'fake-pipe', from: 'turn-east', to: 'east', segment, risk: 0, cost: 174};
  assert.throws(() => verify([...fixture(), road], registry), /fake-pipe/);
  registry.restrictions.returnVia['walk-east'].push(segment.routeId);
  assert.throws(() => verify([...fixture(), road], registry), /fake-pipe/);
});

for (const [label, parent, grace, last, meters] of [
  ['管道', outletRoute, roadside, 114, 174],
  ['矿道', mineRoute, mine, 39, 91],
  ['地下墓地', cryptRoute, crypt, 94, 155],
]) {
  test(`${label}回放只从登记的取物路线读取出口，不能另取同名轨迹`, async () => {
    const reads = [];
    const edition = {
      route(id) {
        reads.push(id);
        return {id, parts: [{points: [[0, 0, 0], [1, 0, 0]]}]};
      },
      connection(routeId) {
        return {routeId, canDepart: false, links: [], parts: [{floor: label, reverse: true, anchors: ['a', 'b']}]};
      },
    };
    const segment = {routeId: parent + '-exit', origin: grace, first: 0, last, exit: grace};
    const road = {id: label, from: 'below', to: grace, segment, cost: meters};
    const verify = replay(edition, new Map([[road.id, road]]), sites);
    await assert.rejects(verify('below', grace, {meters: meters, roads: [{...road, kind: 'walk'}]}), /missing outlet/);
    assert.deepEqual(reads, [parent]);
    reads.length = 0;
    edition.routeOrder = keys => {
      assert.deepEqual([...keys], [parent]);
      return [parent];
    };
    const sections = new Map([[parent, [road]], [segment.routeId, [road]]]);
    const iterator = orderedTracks(edition, sections);
    assert.equal((await iterator.next()).value.id, parent);
    await assert.rejects(iterator.next(), /missing outlet/);
    assert.deepEqual(reads, [parent]);
  });
}
