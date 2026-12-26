import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fixture} from '../../辅助/样例.mjs';

const encode = value => Buffer.from(JSON.stringify(value));
const hash = value => createHash('sha256').update(value).digest('hex');
const spot = x => ({layer: 'M00', point: [x, 120]});
const named = (id, name, kind) => ({id, name, en: '', aliases: [], kind});
const start = 'grace_paper', end = 'grace_ink';

export const target = {itemId: 'paper_star', siteId: 'ink_box', sourceId: 'paper_fold', claimId: 'one_star'};
export const graces = [start, end];

function road(id, origin, from, to, title) {
  const steps = [[0, 0, 0, title, '沿虚线向右走。'], [0, 1, 0, '抵达终点', '在标记处停下。']];
  return {id, origin, parts: [{points: [[from, 0, 0], [to, 0, 0]]}], receipt: {gaps: []},
    guide: {levels: ['纸面'], labels: ['出发', '到达'], steps}};
}

// The entire fictional edition lives in memory. It has no input path for game data.
// 这个虚构版本全部保存在内存中，样例没有读取游戏资料的路径参数。
export function example(map) {
  const area = '纸上小镇';
  const catalog = {format: 1, audience: 'public', withdrawn: {old_box: target.sourceId},
    items: [named(target.itemId, '折纸星', 'item')],
    graces: [start, end].map((id, i) => ({...named(id, i ? '墨池' : '白纸桥', 'grace'), area, position: spot(i ? 300 : 60)})),
    sources: [{sourceId: target.sourceId, items: [target.itemId], method: '拾取', title: '收集折纸星',
      action: '打开蓝盒', finish: '确认星形图案', requirements: ['带一把纸伞'], taskClaimId: null,
      details: {mode: 'group', needs: [], rewards: [{itemId: target.itemId, name: '折纸星', quantity: 1}],
        repeat: '', flags: [], warning: '路面有湿墨。', alternatives: []},
      sites: [{siteId: target.siteId, claimId: target.claimId, position: spot(350), area, name: '蓝色纸盒',
        access: {routeId: 'walk-box', origin: end, level: 'walk', meters: 50}}]}]};
  const traces = [road('grace-bridge', start, 60, 300, '沿白纸桥走到墨池'), road('walk-box', end, 300, 350, '沿池边走到纸盒')];
  const payload = {catalog, traces, map: hash(map)};
  const seed = fixture(payload);
  const {snapshotId, rulesVersion} = JSON.parse(seed.objects.get('manifest.json'));
  const version = {snapshotId, rulesVersion};
  const resources = {}, objects = new Map();
  function store(body) {
    const sha256 = hash(body);
    objects.set('objects/' + sha256 + '.bin', body);
    return {sha256, size: body.length};
  }
  function register(name, value) {
    resources[name] = store(encode({...version, ...value}));
  }
  register('catalog', catalog);
  register('player-guide', {
    assets: {M00: ['/assets/maps/paper.webp', 480, 240]},
    graces: {[start]: [], [end]: []}, guides: {},
    travelPolicy: {...version, rule: 'paper-travel', graces, noDeparture: [], noArrival: []},
  });
  resources['maps/paper.webp'] = store(map);
  register('featured', {guides: {}, order: []});
  register('grace-walks', {schema: 1, pairs: {[start]: {[end]: 'grace-bridge'}}, crater: {},
    routes: {'grace-bridge': [start, end, 240, 0]}});
  const buckets = new Map();
  for (const trace of traces) {
    const raw = encode({...trace, version: snapshotId});
    const name = 'routes/' + hash(trace.id).slice(0, 2);
    const rows = buckets.get(name) ?? {};
    rows[trace.id] = {origin: trace.origin, offset: 0, size: raw.length, unpacked: raw.length,
      sha256: hash(raw), pack: store(gzipSync(raw))};
    buckets.set(name, rows);
  }
  for (const [key, rows] of buckets) resources[key] = store(encode(rows));
  const issued = fixture(payload, {resources});
  objects.set('manifest.json', issued.objects.get('manifest.json'));
  return {objects, pin: issued.expected};
}
