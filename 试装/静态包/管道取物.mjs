import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export const roadside = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside';

// A stop after the double door cannot branch directly from the short ladder.
// 双扇门后的取物点必须先过门，不能从短梯旁直接分岔。
const places = new Map([
  ['walk-00422794eb354f', 13],
  ['walk-025bccc4cec602', 4],
  ['walk-0ac9d4ee4b24f1', 7],
  ['walk-15e8f680ce16a4', 4],
  ['walk-1793db598b25f6', 13],
  ['walk-1886b1902dab56', 13],
  ['walk-1b4b0a39587d14', 4],
  ['walk-248ff72989383d', 7],
  ['walk-2718c02780f022', 7],
  ['walk-296036543b3cc9', 14],
  ['walk-2a175e5679a76f', 5],
  ['walk-2a9ecdd3a277f7', 4],
  ['walk-2d9b5caab8a16b', 8],
  ['walk-35bb3be9393b95', 13],
  ['walk-35dad140bae701', 4],
  ['walk-381c1daf65e6a1', 4],
  ['walk-3d0abd29951b34', 7],
  ['walk-3f8740ffda3c79', 13],
  ['walk-422314de5c5fd7', 7],
  ['walk-47d13c6ff78299', 13],
  ['walk-4e052115ea3470', 4],
  ['walk-4f46a13639b526', 13],
  ['walk-5534c295240757', 13],
  ['walk-5a27019ecab369', 4],
  ['walk-6156ea791851ac', 7],
  ['walk-6bd9ad1eed9761', 6],
  ['walk-6cb49a57ae01e7', 7],
  ['walk-7010e32d23e901', 4],
  ['walk-7ae90079540b69', 7],
  ['walk-7e4770a8e5f817', 4],
  ['walk-85c0deb7346a8f', 4],
  ['walk-89f1344d1db0df', 13],
  ['walk-8db17754b5f4a3', 13],
  ['walk-8e762356ef856e', 5],
  ['walk-8e892bab2b1bd2', 8],
  ['walk-9661926f319630', 13],
  ['walk-9b2b38c9c48203', 5],
  ['walk-9e928270ff146b', 7],
  ['walk-9ebff08bbd0cbc', 7],
  ['walk-9f4ea1a2389f1d', 7],
  ['walk-a066cb00b64796', 4],
  ['walk-a100d9f5b91bd0', 4],
  ['walk-a233afea3d4030', 14],
  ['walk-a45233aa9d58ff', 5],
  ['walk-a56dcb5551a39b', 7],
  ['walk-afcf10d5c2b1a9', 6],
  ['walk-aff1125a71d581', 7],
  ['walk-b648f675112e98', 7],
  ['walk-bdb3036b910a1f', 7],
  ['walk-c3c40bd28a5a3e', 7],
  ['walk-c57532862ff259', 7],
  ['walk-ca25fbc7c2514e', 4],
  ['walk-ca539b2a69ecd4', 4],
  ['walk-cfbfe7562f1b80', 6],
  ['walk-d0a75aaf1dd72f', 7],
  ['walk-d1fce27e97c11d', 13],
  ['walk-de1e3ff9c20807', 4],
  ['walk-e007f3e6c738b3', 13],
  ['walk-e4980e0f939a35', 4],
  ['walk-e53755609feedc', 13],
  ['walk-f88524a8ee7b58', 7],
  ['walk-fb4c961e3785d2', 4],
]);

const path = [
  ['stone_steps', [-97.423, -98.6368, -133.472], [-98.373, -103.5537, -134.2821]],
  ['native_transfer', [-108.9191, -102.8435, -91.3558], [-110.4525, -107.8827, -89.8407]],
  ['switch_door', [-136.3384, -108.4246, -48.745], [-137.5504, -108.0581, -50.0786]],
  ['stone_steps', [-109.3937, -98.1632, -59.127], [-107.2282, -98.1501, -56.9514]],
  ['ladder', [-60.5309, -103.4381, -111.0124], [-60.272, -98.5514, -111.9783]],
  ['switch_door', [-56.4982, -98.55, -126.3759], [-55.8262, -98.5495, -128.0594]],
  ['native_transfer', [-51.424, -98.5588, -135.1057], [-50.5096, -107.0981, -135.0337]],
  ['ladder', [-100.5579, -113.467, -201.8251], [-101.265, -98.561, -201.118]],
  ['native_transfer', [-116.741, -98.4079, -198.2514], [-115.9889, -99.592, -201.9781]],
  ['native_transfer', [-101.8501, -89.5156, -248.872], [-100.658, -99.9281, -248.2326]],
  ['native_transfer', [-94.1638, -99.8318, -242.2999], [-95.8138, -98.5489, -240.5139]],
  ['native_transfer', [-99.2042, -98.5598, -219.4228], [-97.7354, -104.6139, -217.8573]],
  ['stone_steps', [-95.343, -104.5399, -215.833], [-93.91, -107.8614, -214.17]],
  ['native_transfer', [-64.1882, -113.1438, -206.255], [-63.4497, -117.9236, -205.9758]],
];

export const pipes = new Map([...places].map(([id, size]) => [id, path.slice(0, size)]));

const eastStops = new Map([
  ['walk-32ffde31c17bbd', 2],
  ['walk-3c158ea89934f5', 2],
  ['walk-49febdf16579c8', 3],
  ['walk-4f9e4b728bc4f1', 2],
  ['walk-54fb5eaf7a3991', 2],
  ['walk-897f6342c9182b', 4],
  ['walk-aefeae355a9086', 2],
  ['walk-cec08ce33e8189', 3],
  ['walk-e4b98c162e2fd3', 3],
]);
const eastPath = [
  ['ladder', [-117.255, -98.55, -167.8809], [-116.5479, -108.5497, -168.588]],
  ['native_transfer', [-109.7816, -108.5665, -179.8122], [-107.7047, -109.6389, -181.9852]],
  ['native_transfer', [-154.1176, -104.5852, -229.4146], [-155.5123, -103.4931, -230.8665]],
  ['native_transfer', [-157.9998, -103.4918, -227.6444], [-156.5138, -103.1852, -226.1037]],
];
export const east = new Map([...eastStops].map(([id, size]) => [id, eastPath.slice(0, size)]));

export function bindPipes(preserved, pickups) {
  return bind(pipes, preserved, pickups) + bind(east, preserved, pickups);
}

function bind(pipes, preserved, pickups) {
  if (![...pipes.keys()].some(id => pickups.has(id))) return 0;
  for (const id of pipes.keys()) {
    const item = pickups.get(id);
    assert(preserved.delete(id) && item?.origin === roadside && !item.rerouted, id);
    item.branch = true;
  }
  return pipes.size;
}

export const outletRoute = 'walk-296036543b3cc9';
const digest = row => createHash('sha256').update(JSON.stringify(row)).digest('hex');

// Strip only the reviewed helpers before comparing the rest of the book to its baseline.
// 只剥离已核准的管道辅助轨迹，其余索引继续和原书逐项比对。
export function checkPipeReturns(rules) {
  const returnVia = {...rules.returnVia}, additions = {};
  const oneWay = new Set(rules.oneWay);
  assert(!Object.hasOwn(returnVia, outletRoute));
  for (const key of Object.keys(returnVia).sort()) {
    const refs = returnVia[key];
    if (!refs.includes(outletRoute)) continue;
    for (const id of [key, ...refs]) {
      assert(oneWay.has(id) && !rules.gates[id] && !rules.thresholds[id] && !rules.terrain[id], id);
    }
    additions[key] = refs;
    delete returnVia[key];
  }
  assert.equal(Object.keys(additions).length, 109);
  assert.equal(digest(additions), 'ac9c388559e13420672f53ae0fb984c04fd53d470467a86642b705542182607a');
  const {[roadside]: group, ...sharedPaths} = rules.sharedPaths;
  assert.equal(group.keys.length, 138);
  assert.equal(digest(group), '0fd4c54eadd7cf8fa4baa17a8f3aff6e2ceb52d864f00f6926c763bbaf8df397');
  return {...rules, returnVia, sharedPaths};
}

export function checkPipeOutlet(walk, proof) {
  assert.equal(walk.id, outletRoute);
  assert(walk.outlet?.trace && walk.outlet.evidence, 'missing pipe outlet');
  const {trace, evidence} = walk.outlet;
  assert.equal(trace.origin, roadside);
  assert.equal(trace.id, outletRoute + '-exit');
  assert.equal(trace.id, evidence.routeId);
  assert.equal(evidence.canDepart, false);
  assert.deepEqual(evidence.links.map(x => x.kind), ['switch_door', 'ladder', 'switch_door']);
  assert(evidence.links.every(link => link.forward && !link.reverse));
  const cues = trace.guide.steps.filter(step => step[7] === '衔接');
  assert.deepEqual(cues.map(step => step[4]), trace.receipt.gaps.map(gap => gap.detail));
  assert.match(cues[0][3], /推开下层管道的门/);
  assert.match(cues[1][4], /向上爬/);
  assert.match(cues[2][3], /从内侧推开双扇门/);
  const pins = [];
  for (const [i, row] of evidence.parts.entries()) {
    for (const [j, anchor] of row.anchors.entries()) if (anchor) pins.push([i, j, anchor]);
  }
  // The drop, climb and grace use their signed anchors even when the two levels overlap.
  // 即便上下层在平面上重合，落点、梯顶和赐福也必须逐个核对原锚点。
  const stop = [[0, 14, 0], [2, 8, 0], [3, 0, trace.parts[3].points.length - 1]];
  assert.deepEqual(pins, stop.map(([i, parent, j]) => [i, j, proof.parts[parent].anchors[0]]));
  for (const [i, parent, j] of stop) {
    assert.equal(evidence.parts[i].floor, proof.parts[parent].floor);
    assert.deepEqual(trace.parts[i].points[j], walk.parts[parent].points[0]);
  }
  assert.deepEqual(trace.parts[1].points.at(-1), walk.parts[7].points.at(-1));
  assert.equal(digest(walk.outlet), 'fee1d11f951d07a71776ba445a3b10a5476e4754d2a5d4b8ab64558ec38b5d4b');
  return {from: roadside, meters: 174, relief: 20, crossMap: false,
    parts: [[8, 3], [64, 5], [31, 3], [12, 3]].map(span => ['m35_00_00_00', ...span])};
}
