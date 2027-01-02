import assert from 'node:assert/strict';
import {hasMixedRoutes} from '../版本.mjs';
import {cave, longTrips, missing, tripsFor} from '../../数据检查/赐福间步行/龙墓洞窟.mjs';

// A web-only update shares its data pin with the previous player. Only the signed-off
// earlier web files may omit the overview.
// 网页单独更新，数据版本保持不变。只有此前通过验收的那套网页可以不展示总览。
const previous = 'd97edc6fa3b63a19b2eadbb2d28d981ca1f86fff7f4d0ea9963c86de6cc8cfa7';
const original = (version, webDigest) => version === '1.0.0-alpha.32' && webDigest === previous;
const tower = longTrips[2];

const from = longTrips[1].from;
const others = [
  {from, to: 'grace_church_of_plague', names: ['安歇教堂', '腐败病教堂'], outward: [18, 4]},
  {from, to: 'grace_freezing_lake', names: ['安歇教堂', '结冰湖']},
  {from, to: 'grace_castle_sol_rooftop', names: ['安歇教堂', '索尔城（屋顶）'], gate: 'flag:1051570800'},
];

// Each measured action may cross several maps or combine several routes. Count the
// drawn polylines and their vertices separately from the numbered instruction rows.
// 一次步行可能跨图或经过多条路线。单独核对实线条数、路点总数和需要标号的文字行。
const expected = [
  {spans: 15, points: 954, rows: [6, 8]},
  {spans: 11, points: 561, rows: [4, 6, 7]},
  {spans: 27, points: 1516, rows: [4, 6, 7, 13, 15, 16]},
  {spans: 0, points: 0, rows: []},
  {spans: 34, points: 2230, rows: [4, 6, 7, 13]},
  {spans: 6, points: 352, rows: []},
  {spans: 9, points: 546, rows: []},
];

// Test both long approaches and tightly spaced directions on the same overview.
// 同一张总览上既要检查长途入洞的轨迹，也要核对密集出口的标号。
const dense = [
  {from, to: cave.to, names: ['安歇教堂', '龙墓洞窟'], outward: [20, 5],
    drawing: {spans: 37, points: 2257, rows: [4, 6, 7, 13, 22]}},
  {from: 'grace_scadu_altus_main_bonny_gaol', to: 'grace_gravesite_plain_stone_coffin_fissure_garden_of_deep_purple',
    names: ['波尼监牢', '深紫花园'], outward: [4, 19], layer: 'M10',
    drawing: {spans: 5, points: 209, rows: [0, 3, 4, 5, 6, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]}},
];
// The rear door has a detour of its own. The parent journey still draws the selected segment.
// 盖尔坑道后门可以绕行。验收整趟行程时必须连同选定的后门路段一起核对。
const tunnel = {from, to: 'grace_caelid_gael_tunnel', names: ['安歇教堂', '盖尔坑道'], outward: [20, 4],
  drawing: {spans: 38, points: 2114, rows: [4, 6, 7, 13]}};
function additional(version) {
  if (['1.0.0-alpha.32', '1.0.0-alpha.33'].includes(version)) return [];
  return ['1.0.0-alpha.34', '1.0.0-alpha.35'].includes(version) ? dense : [...dense, tunnel];
}

// Two trips to the rampart start at different graces. Match the entire journey.
// 拉妮魔法师塔与安歇教堂都能选王城城墙前方为终点，须用起终点共同查找预期轨迹。
const journey = ({from, to}) => from + '>' + to;

// Both new walks contribute five polylines. Keep the original expectations for earlier bundles.
// 经过大道旁露台的两段步行共增加五条折线。旧发行包仍按原来的轨迹检查。
const bridge = new Map([
  [journey(longTrips[1]), {spans: 16, points: 856, rows: [4, 6]}],
  [journey(tower), {spans: 32, points: 1811, rows: [4, 6, 14, 16, 17]}],
  [journey(others[0]), {spans: 39, points: 2525, rows: [4, 6, 14]}],
  [journey(dense[0]), {spans: 42, points: 2552, rows: [4, 6, 14, 23]}],
  [journey(tunnel), {spans: 43, points: 2409, rows: [4, 6, 14]}],
]);

// Two crossings of the arena and one mountain pass replace numbered directions.
// 两段战场路线和一段山路取代了原来的文字指引，后续编号按地图顺序核对。
const passes = new Map([
  [journey(longTrips[1]), {spans: 19, points: 1007, rows: [4]}],
  [journey(tower), {spans: 35, points: 1962, rows: [4, 14, 16, 17]}],
  [journey(others[0]), {spans: 42, points: 2676, rows: [4, 14]}],
  [journey(dense[0]), {spans: 45, points: 2703, rows: [4, 14, 23]}],
  [journey(tunnel), {spans: 46, points: 2560, rows: [4, 14]}],
  [journey(dense[1]), {spans: 9, points: 238, rows: [0, 3, 4, 5, 6, 8, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]}],
]);

// Three routes through the Shadow Keep replace rows 4–6 on the way to the garden.
// 去深紫花园时，玩家会沿着幽影城的三段新轨迹走过原来编号 4 到 6 的路段。
const keep = {spans: 23, points: 453, rows: [0, 3, 8, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]};

// The river descent replaces two directions. Other long trips keep their spans and add two landings.
// 河谷下行新增两段实测路程。经过山口的旧行程只在原折线上补两个落脚点。
const river = {spans: 40, points: 1047, rows: [0, 3, 8, 11, 13, 16, 17, 18, 19, 20, 21, 22]};

const coast = {spans: 45, points: 1333, rows: [0, 3, 8, 11, 13, 17, 19, 20, 21, 22]};

const garden = {spans: 71, points: 1949, rows: [0, 3, 8, 11, 13, 17]};

// Measured approaches shorten the dashed sections without renumbering them.
// 两端的实线缩短了虚线，原来的行程编号应保持不变。
const surveyed = new Map([
  [journey(longTrips[0]), {spans: 18, points: 1056}],
  [journey(longTrips[1]), {spans: 21, points: 1103}],
  [journey(tower), {spans: 42, points: 2139}],
  [journey(others[0]), {spans: 45, points: 2786}],
  [journey(dense[0]), {spans: 50, points: 2858}],
  [journey(dense[1]), {spans: 82, points: 2250}],
  [journey(tunnel), {spans: 49, points: 2670}],
]);

// Verified vertices added at the arch, study, chasm and tunnel approaches.
// 按大拱门、书斋、裂谷与坑道两端复核过的步点数检查实线。
const extended = new Map([
  [journey(longTrips[0]), 1057], [journey(longTrips[1]), 1119], [journey(tower), 2158],
  [journey(others[0]), 2802], [journey(dense[0]), 2880], [journey(tunnel), 2686],
]);

// Count vertices in travel order. Spiritcaller Cave reuses the same paths on the way
// out, but the return instructions assume the seal has already been broken.
// 按行进顺序核对每条实线的点数。唤灵洞窟往返共用轨迹，但出洞时应提示封印已经解除。
const lake = 'grace_freezing_lake', spiritcaller = 'grace_mountaintops_main_spiritcallers_cave';
const entrances = [
  {from: lake, to: spiritcaller, names: ['结冰湖', '唤灵洞窟'], strokes: [92, 13],
    ends: ['唤灵洞窟外的冰岸', '洞内斜坡中段'], instruction: /朝南进洞，沿斜坡下行约 16 米。.*在洞内斜坡中段接上实线。$/s,
    conditions: [/首次进入.*两把石剑钥匙/, /尚未核实.*联机雾墙/]},
  {from: spiritcaller, to: lake, names: ['唤灵洞窟', '结冰湖'], strokes: [13, 92],
    ends: ['洞内斜坡中段', '唤灵洞窟外的冰岸'], instruction: /小恶魔像旁出洞/, conditions: [/洞口封印已解除/, /尚未核实.*联机雾墙/]},
  {from: 'grace_caelid_sellia_hideaway', to: 'grace_church_of_plague',
    names: ['瑟利亚隐藏洞窟', '腐败病教堂'], strokes: [22, 29], ends: ['洞内斜坡下半段', '大墓碑西南侧的斜坡'],
    instruction: /向西南走出洞口.*在墓碑西南侧接上实线。$/s, conditions: [/幻影墙须已消失.*联机雾墙/, /落脚处尚未核实/]},
  {from: 'grace_limgrave_weeping_peninsula_earthbore_cave', to: 'grace_limgrave_weeping_peninsula_south_of_the_lookout_tower',
    names: ['垂穴洞窟', '监视塔的南方'], strokes: [2, 15], ends: ['中层岩台下的起跳处', '监视塔西北侧的下坡转弯处'],
    instruction: /跳上中层岩台.*跳上入口通道.*在坡底转向东，在监视塔西北侧的下坡转弯处接上实线。$/s,
    conditions: [/联机雾墙/, /两级岩台.*尚未核实/]},
  {from: 'grace_impassable_greatbridge', to: 'grace_chamber_outside_plaza',
    names: ['不破大桥', '广场前房间'], strokes: [53, 6, 12, 3, 17, 55], ends: ['红狮子城西南的蝙蝠崖', '城墙内侧的梯脚'],
    instruction: /助跑.*长梯.*第二架梯子/s, conditions: [/拉塔恩祭典尚未开始.*祭典已经结束且.*侧门已开放/, /助跑越过断口/]},
];

function overviewTrips(version) {
  const cases = [...tripsFor(version), ...others, ...additional(version)];
  // Surveyed ends contribute 31 + 35 vertices to the rampart and 25 + 5 + 68 to the garden.
  // 去城墙的两段实线增加 31 和 35 个点，去花园的三段增加 25、5 和 68 个点。
  const approaches = hasMixedRoutes(version, 52);
  const latest = hasMixedRoutes(version, 44);
  const trips = cases.map((trip, index) => {
    const landings = hasMixedRoutes(version, 46);
    if (approaches && journey(trip) === journey(longTrips[0])) {
      return {...trip, drawing: {...expected[0], spans: 17, points: 1020}, visit: true, tower: false};
    }
    if (trip === dense[1] && hasMixedRoutes(version, 48)) {
      const drawing = approaches ? {...garden, spans: 74, points: 2047} : garden;
      return {...trip, outward: [17, 6], drawing, visit: true, tower: false};
    }
    if (trip === dense[1] && hasMixedRoutes(version, 47)) {
      return {...trip, outward: [13, 10], drawing: coast, visit: true, tower: false};
    }
    if (trip === dense[1] && landings) {
      return {...trip, outward: [11, 12], drawing: river, visit: true, tower: false};
    }
    if (trip === dense[1] && hasMixedRoutes(version, 45)) {
      return {...trip, outward: [9, 14], drawing: keep, visit: true, tower: false};
    }
    const fresh = latest ? passes.get(journey(trip))
      : version === '1.0.0-alpha.43' && bridge.get(journey(trip));
    // The eastern shore and the well add 50 and 8 vertices before their respective turns.
    // 东岸岔路和倒置书斋的井口分别在文字路段前补入 50 和 8 个轨迹点。
    const study = trip.to === tower.to && hasMixedRoutes(version, 51);
    const drawing = study ? {...fresh, spans: 37, points: 2022} : landings && fresh ? {...fresh, points: fresh.points + 2} : fresh || trip.drawing || expected[index];
    const gain = latest && trip.from === from ? 3 : 2;
    const outward = fresh && index >= longTrips.length ? [trip.outward[0] + gain, drawing.rows.length] : trip.outward;
    return {...trip, outward, drawing, visit: Boolean(trip.drawing), tower: trip.to === tower.to};
  });
  if (hasMixedRoutes(version, 54)) {
    trips.push({from: 'grace_limgrave_weeping_peninsula_castle_morne_lift',
      to: 'grace_limgrave_weeping_peninsula_behind_the_castle',
      names: ['摩恩城（升降机前方）', '城堡后方'], outward: [0, 1], turn: true,
      drawing: {spans: 3, points: 42, rows: [0]}});
  }
  if (hasMixedRoutes(version, 71)) {
    for (const trip of entrances) {
      const points = trip.strokes.reduce((sum, n) => sum + n, 0);
      trips.push({...trip, outward: [0, 1], drawing: {spans: trip.strokes.length, points, rows: [0]}});
    }
  }
  if (!hasMixedRoutes(version, 53)) return trips;
  return trips.map(trip => {
    if (hasMixedRoutes(version, 123) && journey(trip) === journey(tunnel))
      return {...trip, outward: [22, 2], drawing: {spans: 53, points: 2690, rows: [4, 14]}};
    if (hasMixedRoutes(version, 129) && trip.to === dense[1].to)
      return {...trip, outward: [20, 2], drawing: {spans: 88, points: hasMixedRoutes(version, 131) ? 2938 : 2934, rows: [3, 16]}};
    if (hasMixedRoutes(version, 122) && trip.to === dense[1].to)
      return {...trip, outward: [20, 2], drawing: {spans: 87, points: 2925, rows: [3, 16]}};
    if (hasMixedRoutes(version, 100) && trip.to === dense[1].to)
      return {...trip, outward: [21, 2], drawing: {spans: 88, points: 2978, rows: [3, 17]}};
    if (hasMixedRoutes(version, 99) && trip.to === dense[1].to)
      return {...trip, outward: [21, 2], drawing: {spans: 97, points: 3014, rows: [3, 17]}};
    // Bonny Gaol now connects directly to the village. Only three written legs remain.
    // 波尼监牢可直接步行到波尼村，全程剩三段文字指引。
    if (hasMixedRoutes(version, 59) && trip.to === dense[1].to)
      return {...trip, outward: [20, 3], drawing: {spans: 85, points: 2696, rows: [3, 13, 17]}};
    // The keep's outbound lift replaces direction 8. Later legs keep their route indices.
    // 幽影城出城升降机取代下标 8 的文字路标，后续路段下标不变。
    if (hasMixedRoutes(version, 56) && trip.to === dense[1].to)
      return {...trip, outward: [19, 4], drawing: {spans: 85, points: 2682, rows: [0, 3, 13, 17]}};
    if (hasMixedRoutes(version, 55) && trip.to === dense[1].to)
      return {...trip, outward: [18, 5], drawing: {spans: 85, points: 2444, rows: [0, 3, 11, 13, 17]}};
    if (hasMixedRoutes(version, 98) && journey(trip) === journey(longTrips[0])) {
      return {...trip, drawing: {spans: 21, points: 1388, rows: [6]}};
    }
    const extra = surveyed.get(journey(trip));
    if (!extra) return trip;
    const points = hasMixedRoutes(version, 56) ? extended.get(journey(trip)) : undefined;
    return {...trip, drawing: {...trip.drawing, ...extra, points: points ?? extra.points}};
  });
}

// The lift has two instructions on the departure layer and no traced or dotted span.
// 出口井升降机的两条文字指引都在出发层，换层处没有实线或虚线。
const upper = 'grace_deep_siofra_well', lower = 'grace_siofra_river_below_the_well';
const empty = {spans: 0, points: 0, rows: []};
const lift = {...empty, rows: [0, 1]};
const shore = missing[1].from, gate = missing[1].to;
const portcullis = 'stormveil:portcullis-open';
const castle = ['flag:10000850', portcullis, 'flag:10000800'];
const approach = {page: 'explore', from: gate, destination: shore};
const references = [
  {from: upper, to: lower, layer: 'M00', other: 'M01', drawing: lift},
  {from: lower, to: upper, layer: 'M01', other: 'M00', drawing: lift},
  {from: 'grace_rauh_ancient_ruins_base', to: 'grace_scadu_altus_highroad_cross', layer: 'M10',
    via: 'grace_scadu_altus_moorth_ruins', drawing: {spans: 1, points: 46, rows: []}},
  {from: 'grace_rauh_ancient_ruins_west', to: 'grace_rauh_viaduct_minor_tower', layer: 'M10', drawing: empty},
  {route: approach, drawing: {spans: 2, points: 89, rows: [1]}},
  {route: {page: 'guide', from: gate, item: 'weapon_estoc', site: 'site-9517e91ce324572d5b0e'},
    drawing: {spans: 3, points: 94, rows: [1]}},
  {route: {page: 'explore', from: shore, destination: gate}, drawing: {spans: 15, points: 283, rows: []}},
];
function referenceTrips(version) {
  if (['1.0.0-alpha.32', '1.0.0-alpha.33', '1.0.0-alpha.34', '1.0.0-alpha.35'].includes(version)) return [];
  if (!hasMixedRoutes(version, 53)) return references;
  // Both the grace and the item share the same two approaches to the broken bridge.
  // 去赐福和去取物时都要画出断桥两侧的实线。
  return references.map(trip => {
    if (hasMixedRoutes(version, 77) && trip.from === 'grace_rauh_ancient_ruins_base') {
      return {...trip, complete: true, ends: ['毒沼南岸的矮石', '毒沼上方的岩台'],
        drawing: {spans: 3, points: 407, rows: [0]}};
    }
    if (hasMixedRoutes(version, 76) && trip.to === 'grace_rauh_viaduct_minor_tower') {
      return {...trip, ends: ['雕像岔路旁的大灵魂气流', '方形井口东南侧的石台'],
        drawing: {spans: 3, points: 167, rows: [1]}};
    }
    if (trip.route?.from !== gate) return trip;
    const {spans, points, rows} = trip.drawing;
    return {...trip, bridgeEnds: true, drawing: {spans: spans + 2, points: points + 173, rows}};
  });
}

export function verifyOverviews(records, version, webDigest) {
  const drawings = [...overviewTrips(version), ...referenceTrips(version)].map(trip => trip.drawing);
  assert.deepEqual(records, original(version, webDigest) ? undefined : drawings);
}

// Observe completed canvas strokes without replacing the player's projection or drawing.
// 只记录画布实际描出的路径，投影与绘图仍由玩家页面完成。
export function observeLines() {
  const counts = new WeakMap();
  const line = Path2D.prototype.lineTo;
  Path2D.prototype.lineTo = function(...args) {
    counts.set(this, (counts.get(this) ?? 1) + 1);
    return line.apply(this, args);
  };
  const context = CanvasRenderingContext2D.prototype;
  const {clearRect, stroke} = context;
  let gold = [], dotted = [], active = [];
  context.clearRect = function(...args) {
    if (this.canvas.matches('.erm-map canvas')) {
      gold = [];
      dotted = [];
      active = [];
    }
    return clearRect.apply(this, args);
  };
  context.stroke = function(...args) {
    const result = stroke.apply(this, args);
    const size = counts.get(args[0]);
    if (size && this.canvas.matches('.erm-map canvas')) {
      if (this.strokeStyle === '#ffe498' && !this.getLineDash().length) gold.push(size);
      if (this.strokeStyle === '#91e4dc' && this.getLineDash().length) dotted.push(size);
      if (this.strokeStyle === '#89f4da' && !this.getLineDash().length) active.push(size);
    }
    return result;
  };
  globalThis.observedPaths = (includeActive = false) => includeActive ? {gold, dotted, active} : {gold, dotted};
}

async function drawing(page, reference, layer = 'M00', dashed = reference.rows.length, strokes) {
  await page.locator('.erm-map[data-plane="' + layer + '"] > img').waitFor();
  if (reference.spans) await page.locator('#map[data-overview="ready"]').waitFor();
  const data = await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const {gold, dotted} = globalThis.observedPaths();
    const pins = [...document.querySelectorAll('.erm-pin[data-kind="directions"]')];
    const rows = pins.map(pin => Number(pin.dataset.id.split(':')[1]));
    return {gold, rows: rows.sort((a, b) => a - b), dotted};
  });
  const {gold, dotted, rows} = data;
  if (strokes) assert.deepEqual(gold, strokes);
  const measured = {spans: gold.length, points: gold.reduce((a, b) => a + b, 0), rows};
  assert.deepEqual(measured, reference);
  assert.deepEqual(dotted, Array(dashed).fill(2), 'Only located text legs on the same layer can have bearings');
  return measured;
}

async function checkReference(page, url, trip) {
  await page.addInitScript(observeLines);
  if (trip.route) return checkCastle(page, url, trip);
  const query = new URLSearchParams({page: 'explore', from: trip.from, destination: trip.to});
  await page.goto(url + '?' + query);
  const block = page.locator('.waypoints[data-overview="ready"]');
  await block.waitFor();
  const start = page.url();
  const links = block.locator('[data-action="travel-walk"]');
  assert.equal(await links.count(), Number(Boolean(trip.via)));
  assert.equal(await block.locator('.directions').count(), trip.drawing.rows.length);
  assert.equal(await page.locator('#page [data-action="destination"]').count(), 0);
  const result = await drawing(page, trip.drawing, trip.layer, trip.other ? 0 : trip.drawing.rows.length);
  if (trip.ends) await checkEnds(page, block, trip.drawing.rows[0], ...trip.ends);
  if (trip.other) {
    // A manual choice must survive even when that layer has no marks.
    // 玩家手动切到没有路标的图层后，页面应保留玩家的选择。
    await page.selectOption('#layerSelect', trip.other);
    await drawing(page, empty, trip.other);
    await page.selectOption('#layerSelect', trip.layer);
    await drawing(page, trip.drawing, trip.layer, 0);
  } else {
    const heading = await block.locator('strong').first().innerText();
    assert.equal(heading, trip.complete ? '沿途走法 · 不用传送' : '途经地点参考');
    if (trip.complete) {
      assert.match(await block.innerText(), /四次二段跳.*尚未在游戏中实测/);
      assert.match(await block.locator('.directions').innerText(), /5\.6 米[\s\S]+5\.8 米[\s\S]+5\.4 米[\s\S]+2\.5 米/);
    }
    assert.equal(await block.locator('li').count(), 3);
    assert.equal(await block.locator('[data-action="waypoint"]:not(.gap-preview, .approach-preview)').count(), 3);
    assert.equal(await block.locator('.gap-preview').count(), trip.drawing.rows.length);
    if (trip.via) {
      assert.match(await block.locator('.passage-summary').innerText(), /1 段可跟线走/);
      assert.equal(await links.getAttribute('data-from'), trip.via);
      assert.equal(await links.getAttribute('data-to'), trip.to);
      await links.click();
      await page.locator('#page [data-action="step"]').first().waitFor();
      const params = new URL(page.url()).searchParams;
      assert.equal(params.get('from'), trip.via);
      assert.equal(params.get('destination'), trip.to);
      await page.goBack();
      await block.waitFor();
      await drawing(page, trip.drawing, trip.layer);
    }
  }
  assert.equal(page.url(), start);
  return result;
}

// Compare each direction's two landmarks in the list and on the map, in walking order.
// 按步行顺序核对列表和地图上每段虚线两端的地标。
async function checkEnds(page, list, leg, before, after) {
  const row = list.locator('li[data-leg="' + leg + '"]');
  const notes = await row.locator('.trail-note').allInnerTexts();
  assert.equal(notes.length, after ? 2 : 1);
  assert.equal(notes[0], '实线到' + before + '。');
  if (after) assert(notes[1].startsWith('从' + after + '沿实线走到'), notes[1]);
  const pin = page.locator('.erm-pin[data-id="directions:' + leg + '"]');
  const label = await pin.getAttribute('aria-label');
  assert(label.includes(before + ' → ' + (after ?? '')), label);
}

// The broken bridge is a one-way descent. The measured castle route keeps its original seals.
// 断桥只能向下通行。穿城的实测路线保留原有封印条件。
async function checkCastle(page, url, {route, drawing: ref, bridgeEnds}) {
  await page.goto(url + '?' + new URLSearchParams(route));
  const panel = page.locator('#page');
  const seal = id => panel.locator('[data-action="seal"][data-id="' + id + '"]');
  const seals = panel.locator('[data-action="seal"]');
  await seals.first().waitFor();
  const names = await seals.evaluateAll(list => list.map(el => el.dataset.id).sort());
  const list = panel.locator('.waypoints');
  const result = await drawing(page, ref);
  if (route.from === shore) {
    assert.deepEqual(names, [...castle, 'flag:10008540'].sort());
    assert.equal(await list.count(), 0);
    return result;
  }
  assert.deepEqual(names, [...castle].sort());
  const links = list.locator('[data-action="travel-walk"]');
  const start = page.url();
  const verify = async () => {
    await list.and(page.locator('[data-overview="ready"]')).waitFor();
    assert(await list.evaluate(node => Boolean(node.compareDocumentPosition(
      document.querySelector('#page [data-action="seal"]')) & Node.DOCUMENT_POSITION_FOLLOWING)));
    assert.deepEqual(await links.evaluateAll(buttons => buttons.map(b => [b.dataset.from, b.dataset.to])), [
      [gate, 'grace_stormhill_shack'], ['grace_lake_facing_cliffs', shore],
    ]);
    assert.match(await list.locator('.directions').innerText(), /断桥.*崖边小路/);
    assert.equal(await panel.locator('[data-action="destination"]').count(), 0);
    await drawing(page, ref);
    if (bridgeEnds) await checkEnds(page, list, 1, '解指老妪所在的断桥尽头', '断桥南侧的上坡转弯处');
  };
  await verify();
  if (route.item) {
    const text = await panel.innerText();
    if (text.includes('全程预览')) {
      assert.match(text, /全程预览.*利耶尼亚湖（湖边）/);
      assert.match(text, /可按上方指引绕行/);
      const chart = panel.locator('.profile-guide .elevation');
      await chart.locator('svg').waitFor();
      assert.match(await chart.innerText(), /关卡前方\s+刺剑/);
      assert.equal(await chart.locator('.profile-break').count(), 1);
    } else assert.match(text, /可先绕行.*利耶尼亚湖（湖边）/);
  }
  await page.locator('.erm-pin[data-id="directions:1"]').click();
  await list.locator('li[data-leg="1"][aria-current="step"]').waitFor();
  await links.nth(route.item ? 1 : 0).click();
  const distance = route.item ? /455 米/ : /395 米/;
  await panel.filter({hasText: distance}).locator('[data-action="step"]').first().waitFor();
  assert.match(await panel.innerText(), distance);
  await page.goBack();
  await verify();
  assert.equal(page.url(), start);
  for (const id of castle) {
    await seal(id).click();
    if (id !== castle.at(-1)) {
      await seal(id).waitFor({state: 'detached'});
      await verify();
    }
  }
  await list.waitFor({state: 'detached'});
  if (route.item) {
    await panel.locator('[data-action="mode"][data-id="walk"][aria-pressed="true"]').waitFor();
    assert.match(await panel.innerText(), /2142 米/);
    await seal(portcullis).filter({hasText: '撤销'}).click();
    await verify();
    await page.reload();
    await verify();
    assert.equal(await seals.count(), 1);
  } else {
    await drawing(page, {spans: 15, points: 290, rows: []});
    await panel.locator('[data-action="destination"]').click();
    await panel.locator('[data-action="step"]').first().waitFor();
    assert.match(await panel.innerText(), /2120 米/);
    await seal(portcullis).filter({hasText: '撤销'}).click();
    await verify();
    await page.reload();
    await verify();
    assert.equal(await seals.count(), 1);
  }
  return result;
}

// Anchor the camera to the surveyed turn, not to the displaced number badge.
// 文字编号会避让相邻地点，所以用实测转角核对放大后的视野。
async function checkTurnZoom(page, block) {
  const badge = page.locator('.erm-pin[data-id="directions:0"]');
  const image = page.locator('.erm-map > img');
  const read = () => image.evaluate(async node => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const {a, e, f} = new DOMMatrix(node.style.transform);
    return {a, e, f};
  });
  const initial = await read();
  await badge.click();
  await block.locator('li[aria-current="step"] .directions').waitFor();
  assert.equal((await read()).a, initial.a, 'reading keeps the overview scale');
  const plus = page.locator('.erm-map button[data-tool="plus"]');
  for (let i = 1; i <= 3; i++) {
    await plus.click();
    const {a} = await read();
    assert(Math.abs(a / initial.a - 1.5 ** i) < 0.001);
    assert(await badge.evaluate(node => {
      const r = node.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === node;
    }), 'the reading panel must leave the turn selectable');
  }
}

async function visitDirections(page, block, rows) {
  const url = page.url();
  for (const [position, index] of rows.entries()) {
    const row = block.locator('li[data-leg="' + index + '"]');
    const pin = page.locator('.erm-pin[data-kind="directions"][data-id="directions:' + index + '"]');
    const number = String(position + 1);
    assert.equal(await row.locator('.directions').getAttribute('data-number'), number);
    assert.equal(await pin.locator('.erm-face').innerText(), number);
    await pin.click();
    await row.and(page.locator('[aria-current="step"]')).waitFor();
    assert.equal(await block.locator('li[aria-current="step"]').count(), 1);
    assert.equal(page.url(), url);
  }
  const locate = block.locator('[data-action="waypoint"]').first();
  await locate.click();
  await page.getByRole('button', {name: '返回行程地图'}).click();
  assert.equal(page.url(), url);
}

// A short leg must fit the phone after confirmation, even inside a cross-region itinerary.
// 玩家在跨区行程中确认封印后，短路段必须在手机上清晰可见。
async function checkUnlockedView(page) {
  const target = longTrips[0].to;
  const section = page.locator('.waypoints [data-action="travel-walk"][data-to="' + target + '"]');
  const image = page.locator('.erm-map > img');
  const zoom = () => image.evaluate(node => new DOMMatrix(getComputedStyle(node).transform).a);
  await section.waitFor();
  const overview = page.url();
  const initial = await zoom();
  await section.click();
  await page.locator('#page [data-action="seal"][data-id="flag:1045520500"]').click();
  await page.locator('#page [data-action="step"]').first().waitFor();
  assert.equal(new URL(page.url()).searchParams.get('destination'), target);
  await page.waitForFunction(scale => {
    const map = document.querySelector('.erm-map > img');
    return map && new DOMMatrix(getComputedStyle(map).transform).a > 2 * scale;
  }, initial);
  await page.goBack();
  await section.waitFor();
  assert.equal(page.url(), overview);
  await page.waitForFunction(scale => {
    const map = document.querySelector('.erm-map > img');
    return map && Math.abs(new DOMMatrix(getComputedStyle(map).transform).a - scale) < .001;
  }, initial);
}

// Check each gap against the destination of that leg, including consecutive gaps.
// 连续缺两段走法时，逐行核对提示中的下一处地点。
async function checkUnverifiedLegs(open, url, version) {
  const page = await open({width: 360, height: 780});
  try {
    if (hasMixedRoutes(version, 89)) await page.addInitScript(observeLines);
    const query = new URLSearchParams({page: 'explore', from: 'grace_church_of_bud',
      destination: 'grace_belurat_theatre_divine_beast'});
    await page.goto(url + '?' + query);
    const block = page.locator('.waypoints');
    assert.equal(await block.locator('strong').first().innerText(), '途经地点参考');
    const gapNames = ['劳弗古遗迹（东方）'];
    if (hasMixedRoutes(version, 76)) {
      assert.match(await block.innerText(), /第一股灵魂气流/);
    } else {
      gapNames.push('高架桥的小塔');
    }
    const summary = await block.locator('.passage-summary').innerText();
    assert.equal(summary.split(' · ').at(-1), gapNames.length + ' 段缺少走法');
    const rows = block.locator('li');
    const preview = hasMixedRoutes(version, 89);
    const selector = preview ? '.unverified' : '.trail-note';
    const notes = rows.locator(selector).filter({hasText: '走法未核实'});
    const warnings = gapNames.map(name => '前往「' + name + '」的走法未核实。');
    if (preview) {
      warnings[0] += '从西方赐福沿实线走约 376 米就到断桥下层。东侧桥面高出约 12 米，无法沿原路跳回去。请在实线尽头停步。';
      await block.locator('.approach-preview').click();
      await page.locator('.erm-pin[data-kind="end"][aria-label="终点 · 断桥下层"]').waitFor();
      await page.waitForFunction(() => {
        const {gold, dotted} = observedPaths();
        return gold.length === 1 && gold[0] === 114 && !dotted.length;
      });
      await block.getByRole('button', {name: '返回行程地图', exact: true}).click();
      await page.waitForFunction(() => observedPaths().dotted.length > 0);
    }
    assert.deepEqual(await notes.allTextContents(), warnings);
    assert.equal(await rows.last().locator(selector).count(), 0);
    assert(await block.locator('[data-action="travel-walk"]').count() > 0);
  } finally {
    await page.close();
  }
}

// Use a fresh profile. The lever and the receipt independently establish the same permanent change.
// 单独开一个空周目。手动确认机关或登记领取护符都能确认标本已升起。
async function checkStorehouse(open, url, detour, gallery) {
  const page = await open({width: 390, height: 844});
  const first = 'grace_shadow_keep_storehouse_first_floor', fourth = 'grace_shadow_keep_storehouse_fourth_floor';
  const item = 'accessory_pearldrake_talisman_3', site = 'site-243f48fb2619951508b1';
  const go = params => page.goto(url + '?' + new URLSearchParams(params));
  const panel = page.locator('#page');
  const lever = panel.locator('[data-action="mechanism"][data-id="flag:21010500"]');
  const receipt = panel.locator('p.trail-note').filter({hasText: '本周目已领取珍珠龙徽护符＋３'});
  const route = panel.locator('.waypoints[data-overview="ready"] .directions');
  const blocked = panel.locator('.passage-condition').filter({hasText: /标本已经升起.*断开/});
  async function raised() {
    if (!detour) {
      await blocked.waitFor();
      assert.equal(await panel.locator('.directions').count(), 0);
      return;
    }
    // The original climb closes. Reach the upper floors via the Church District instead.
    // 标本升起后，须经教区绕到内区，再从七楼下到四楼。
    const walks = panel.locator('.waypoints[data-overview="ready"] [data-action="travel-walk"]');
    await walks.first().waitFor();
    const legs = await walks.evaluateAll(buttons => buttons.map(b => [b.dataset.from, b.dataset.to]));
    const entrance = 'grace_shadow_keep_church_district_entrance';
    const rear = 'grace_shadow_keep_storehouse_back_section', seventh = 'grace_shadow_keep_storehouse_seventh_floor';
    const at = legs.findIndex(([from]) => from === entrance);
    assert(at >= 0);
    assert.deepEqual(legs.slice(at, at + 3), [[entrance, rear], [rear, seventh], [seventh, fourth]]);
    assert.equal(await route.filter({hasText: '十字记号的平台'}).count(), 0);
    assert.equal(await blocked.count(), 0);
  }
  try {
    await go({page: 'explore', from: first, destination: fourth});
    await route.filter({hasText: '十字记号的平台'}).waitFor();
    await page.locator('#swap').click();
    if (gallery) {
      // The descent is independent of the lever. Toggle it from the climb or pickup.
      // 外廊下楼不经过机关。上楼和领取护符时可以登记机关状态。
      async function descent() {
        const walk = panel.locator('[data-action="destination"][data-id="' + first + '"]');
        await walk.waitFor();
        assert.equal(await walk.innerText(), '步行到这里 · 448 米');
        assert.equal(await lever.count(), 0);
        assert.equal(await route.count(), 0);
      }
      await descent();
      await page.locator('#swap').click();
      await route.filter({hasText: '十字记号的平台'}).waitFor();
      await lever.filter({hasText: '确认已升起标本'}).click();
      await raised();
      await page.reload();
      await raised();
      await page.locator('#swap').click();
      await descent();
      await go({page: 'guide', item, site, from: fourth});
      await lever.filter({hasText: '撤销机关记录'}).click();
      await lever.filter({hasText: '确认已升起标本'}).waitFor();
    } else {
      await route.filter({hasText: '沿标本背部走到头部'}).waitFor();
      await lever.filter({hasText: '确认已升起标本'}).click();
      await lever.filter({hasText: '撤销机关记录'}).waitFor();
      assert.doesNotMatch(await panel.innerText(), /须先拉动/);
      await page.locator('#swap').click();
      await raised();
      await page.reload();
      await raised();
      if (detour) await page.locator('#swap').click();
      await lever.filter({hasText: '撤销机关记录'}).click();
      if (detour) {
        await lever.filter({hasText: '确认已升起标本'}).waitFor();
        await page.locator('#swap').click();
      }
      await route.filter({hasText: '十字记号的平台'}).waitFor();

      await go({page: 'guide', item, site, from: fourth});
      await route.filter({hasText: '沿标本背部走到头部'}).waitFor();
    }
    const text = await panel.innerText();
    assert.match(text, /保藏库三楼.*巨人标本的胡须旁/);
    assert.equal(text.match(/须先拉动保藏库六楼的升降机关/g)?.length, 1);
    assert.equal(await lever.count(), 1);
    const award = panel.locator('[data-action="claim"]');
    await award.filter({hasText: '已拿到物品'}).click();
    await receipt.waitFor();
    assert.equal(await lever.count(), 0);
    await go({page: 'guide', fromSite: site, fromItem: item, item: 'item_scadutree_fragment', site: 'site-5be59b00aca4ea572431'});
    await raised();
    if (!detour) await receipt.waitFor();
    assert.equal(await panel.locator('[data-action="mechanism"]').count(), 0);
    await page.goBack();
    await award.filter({hasText: '撤销领取'}).click();
    await lever.filter({hasText: '确认已升起标本'}).waitFor();
    await page.goForward();
    await route.filter({hasText: '十字记号的平台'}).waitFor();
  } finally {
    await page.close();
  }
}

async function checkCanopy(open, url, both) {
  const page = await open({width: 390, height: 844});
  const from = 'grace_deeproot_depths_main_the_nameless_eternal_city';
  const destination = 'grace_deeproot_depths_main_across_the_roots';
  const panel = page.locator('#page');
  const swap = page.locator('#swap');
  const bearing = panel.locator('.waypoints[data-overview="ready"] .directions');
  async function checkWalk(to, meters) {
    const walk = panel.locator('[data-action="destination"][data-id="' + to + '"]');
    await walk.waitFor();
    assert.equal(await walk.innerText(), '步行到这里 · ' + meters + ' 米');
    assert.equal(await bearing.count(), 0);
  }
  try {
    await page.goto(url + '?' + new URLSearchParams({page: 'explore', from, destination}));
    await checkWalk(destination, 305);
    await swap.click();
    if (both) {
      await checkWalk(from, 304);
    } else {
      await bearing.filter({hasText: '向西南跳过约 4 米'}).waitFor();
      assert.match(await panel.innerText(), /要能召唤灵马托雷特，骑马跳过两条树根之间的缺口/);
      assert.equal(await panel.locator('[data-action="destination"][data-id="' + destination + '"]').count(), 0);
    }
    await swap.click();
    await checkWalk(destination, 305);
  } finally {
    await page.close();
  }
}

async function checkProfiles(open, url, version, webDigest) {
  // Editions 148 and 148.1 share the reader with the first surveyed descent.
  // 第 148、148.1 版与首次提供下井轨迹的版本共用同一版读取程序。
  const surveyed = hasMixedRoutes(version, 134) && ![
    '22b82f60c2e15def842229520f6cf9261d8b6a78f82f0e0815430e576c7c1e03',
    '86fcff8e20aba8b9417fa52b9d80c0140f350afc58dafb47f4fcf95a3b1ef914',
  ].includes(webDigest);
  // Check the profile against the landmarks measured in each edition.
  // 各版按已核验的地标检查实线长度与高差。
  const [total, approach, descent] = hasMixedRoutes(version, 120) ? [1063, 112, 24] :
    hasMixedRoutes(version, 119) ? [1063, 112, 31] :
    hasMixedRoutes(version, 118) ? [1029, 78, 31] : [1020, 69, 41];
  const page = await open({width: 390, height: 844});
  const from = 'grace_avenue_balcony';
  const prefix = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_';
  const via = prefix + 'underground_roadside', end = prefix + 'forsaken_depths';
  async function show(start, destination) {
    await page.goto(url + '?' + new URLSearchParams({page: 'explore', from: start, destination}));
    const box = page.locator('.profile-slot .elevation');
    await box.locator('svg').waitFor();
    return box;
  }
  try {
    const box = await show(from, end);
    const slider = box.locator('svg');
    if (surveyed) {
      assert.match(await box.innerText(), /1206 米 · 下降 229 米/);
      assert.equal(await box.locator('.profile-break').count(), 0);
      await page.getByRole('button', {name: '从井沿下井'}).click();
      assert.match(await slider.getAttribute('aria-valuetext'), /龙翼下方的井沿，73 米 · 下降 14 米/);
    } else {
      assert((await box.innerText()).includes(`实线 ${total} 米 · 下降 229 米`));
      assert((await box.innerText()).includes(`文字指引段下降 ${descent} 米，里程未知`));
      assert.equal(await box.locator('.profile-delta').count(), 1);
    }
    await slider.press('Home');
    assert.match(await slider.getAttribute('aria-valuetext'), surveyed ? /大道旁露台，0 米 · 高差 0 米/ : /大道旁露台，高差 0 米/);
    await slider.press('End');
    assert.match(await slider.getAttribute('aria-valuetext'), /下降 229 米/);
    if (surveyed) {
      await page.getByRole('button', {name: '回到全程', exact: true}).click();
    } else {
      const zoom = page.locator('.waypoints .gap-preview');
      await zoom.click();
      await zoom.click();
    }
    assert.equal(await box.count(), 1);
    await page.locator('.waypoints [data-action="travel-walk"]').click();
    await page.waitForURL(u => u.searchParams.get('page') === 'march');
    const segment = page.locator('#page .elevation svg');
    await segment.waitFor();
    await segment.press('End');
    await page.locator('#page .elevation').getByText(/951 米 · 下降 181 米/).waitFor();
    const well = await show(from, via);
    assert((await well.innerText()).includes(surveyed ? '255 米 · 下降 49 米' : `实线 ${approach} 米 · 下降 49 米`));
    const direct = await show(via, end);
    assert.equal(await direct.locator('.profile-break').count(), 0);
    assert.match(await direct.innerText(), /951 米 · 下降 181 米/);
  } finally {
    await page.close();
  }
}

export async function checkOverviews(open, url, version, webDigest) {
  if (hasMixedRoutes(version, 115)) await checkProfiles(open, url, version, webDigest);
  if (hasMixedRoutes(version, 114)) await checkCanopy(open, url, hasMixedRoutes(version, 116));
  if (hasMixedRoutes(version, 72)) await checkStorehouse(open, url, hasMixedRoutes(version, 74), hasMixedRoutes(version, 112));
  if (hasMixedRoutes(version, 69)) await checkUnverifiedLegs(open, url, version);
  const legacy = original(version, webDigest);
  const results = [];
  for (const trip of overviewTrips(version)) {
    if (legacy && !trip.tower) continue;
    const page = await open(trip.layer ? {width: 320, height: 640} : {width: 390, height: 844});
    try {
      if (!legacy) await page.addInitScript(observeLines);
      const query = new URLSearchParams({page: 'explore', from: trip.from, destination: trip.to});
      await page.goto(url + '?' + query);
      if (legacy) {
        await checkUnlockedView(page);
        return;
      }
      const panel = page.locator('#page');
      await panel.locator('.grace-travel').waitFor();
      assert.deepEqual(await panel.locator('.itinerary strong,.itinerary h1').allInnerTexts(), trip.names);
      const block = panel.locator('.waypoints');
      const ref = trip.drawing;
      if (trip.outward) {
        await block.and(page.locator('[data-overview="ready"]')).waitFor();
        const walks = await block.locator('[data-action="travel-walk"]').count();
        const texts = await block.locator('li .directions').allInnerTexts();
        assert.deepEqual([walks, texts.length], trip.outward);
        if (hasMixedRoutes(version, 123) && journey(trip) === journey(tunnel)) {
          // From Stormhill the shaft replaces the detour through the locked rear door.
          // 从风暴山丘前往坑道时，玩家可以经竖井下行，避开上锁的后门。
          const tail = await block.locator('[data-action="travel-walk"]').evaluateAll(items =>
            items.slice(-2).map(({dataset}) => [dataset.from, dataset.to]));
          assert.deepEqual(tail, [
            ['grace_stormhill_shack', 'grace_fort_gael_north'],
            ['grace_fort_gael_north', tunnel.to],
          ]);
        }
        assert(texts.every(text => text.trim().length > 0));
        assert.match(await block.locator('.passage-text').innerText(), /虚线.*方向/);
        if (trip.ends) {
          await checkEnds(page, block, 0, ...trip.ends);
          assert.match(texts[0], trip.instruction);
          const conditions = await block.locator('.passage-condition').allInnerTexts();
          assert.equal(conditions.length, trip.conditions.length);
          trip.conditions.forEach((pattern, i) => assert.match(conditions[i], pattern));
        }
        if (hasMixedRoutes(version, 98) && journey(trip) === journey(longTrips[0])) {
          assert.match(texts[0], /高举迪可达斯符节/);
          const descent = block.locator('li[data-leg="8"] [data-action="travel-walk"]');
          assert.equal(await descent.getAttribute('data-from'), 'grace_altus_highway_junction');
          assert.equal(await descent.getAttribute('data-to'), 'grace_altus_plateau_main_bower_of_bounty');
        }
        const measured = hasMixedRoutes(version, 56);
        if (trip.tower) {
          assert.match(texts.at(-1), /卡利亚颠倒像/);
          if (hasMixedRoutes(version, 53)) {
            await checkEnds(page, block, 4, measured ? '大拱门南侧的碎石坡下方' : '大拱门南侧的碎石坡', '火焰主教驻守的山口');
            await checkEnds(page, block, 14, '升降机上层东北侧的坡脚', null);
            await checkEnds(page, block, 16, '书斋北侧的岔路', '书斋北门内侧');
            await checkEnds(page, block, 17, '倒置书斋的空井口', measured ? '书斋东门外的落脚处' : '书斋东门外的石阶');
          } else if (ref.spans === 37) {
            const notes = await block.locator('.trail-note').allInnerTexts();
            assert.equal(notes.length, 2);
            assert.match(notes[0], /书斋北侧的岔路/);
            assert.match(notes[1], /倒置书斋的空井口/);
          }
        }
        if (hasMixedRoutes(version, 53) && trip.to === dense[1].to) {
          if (hasMixedRoutes(version, 59)) {
            const first = block.locator('li[data-leg="0"] [data-action="travel-walk"]');
            assert.equal(await first.getAttribute('data-from'), 'grace_scadu_altus_main_bonny_gaol');
            assert.equal(await first.getAttribute('data-to'), 'grace_scadu_altus_bonny_village');
          } else await checkEnds(page, block, 0, '波尼监牢洞口内侧', measured ? '波尼监牢洞口外的山路' : '波尼监牢出口东侧的山路');
          if (hasMixedRoutes(version, 55)) {
            const lift = block.locator('li[data-leg="8"] [data-action="travel-walk"]');
            assert.equal(await lift.getAttribute('data-from'), 'grace_shadow_keep_main_gate');
            assert.equal(await lift.getAttribute('data-to'), 'grace_scadu_altus_highroad_cross');
            assert.equal(await block.locator('.passage-condition').filter({hasText: /正门已打开.*升降机已启用/}).count(), 1);
            if (hasMixedRoutes(version, 99)) {
              // The western descent bypasses the two upper stops in Castle Ensis.
              // 从西侧下坡就可以绕过恩希斯城上层的两处赐福。
              const corridor = hasMixedRoutes(version, 122) ?
                ['grace_scadu_altus_highroad_cross', 'grace_scadu_altus_main_scadu_altus_west',
                  'grace_castle_ensis_checkpoint', 'grace_castle_front', 'grace_gravesite_plain_main_ellac_river_cave'] :
                hasMixedRoutes(version, 100) ?
                ['grace_scadu_altus_highroad_cross', 'grace_ensis_moongazing_grounds', 'grace_castle_lord_chamber',
                  'grace_castle_ensis_checkpoint', 'grace_castle_front', 'grace_gravesite_plain_main_ellac_river_cave'] :
                ['grace_scadu_altus_highroad_cross', 'grace_scadu_altus_moorth_ruins',
                'grace_rauh_ancient_ruins_base', 'grace_land_of_the_tower_rauh_base_temple_town_ruins',
                'grace_shadow_realm_rivermouth_cave', 'grace_gravesite_plain_main_ellac_river_cave'];
              for (const [offset, from] of corridor.slice(0, -1).entries()) {
                const walk = block.locator('li[data-leg="' + (9 + offset) + '"] [data-action="travel-walk"]');
                assert.equal(await walk.getAttribute('data-from'), from);
                assert.equal(await walk.getAttribute('data-to'), corridor[offset + 1]);
              }
            } else if (measured) {
              const door = block.locator('li[data-leg="11"] [data-action="travel-walk"]');
              assert.equal(await door.getAttribute('data-from'), 'grace_castle_lord_chamber');
              assert.equal(await door.getAttribute('data-to'), 'grace_castle_ensis_checkpoint');
            } else await checkEnds(page, block, 11, '城主房间东侧的过道口', '恩希斯城门外的岔路');
            await checkEnds(page, block, 3, measured ? '教区大道隧道口外的土坡' : '隧道东南侧的土坡', '教区入口东侧的石阶上端');
            if (!hasMixedRoutes(version, 99)) {
              await checkEnds(page, block, 13, measured ? '水潭西侧的岩坡' : '大螃蟹出没的水潭西岸', '水潭西南侧通往洞窟的岩坡');
            }
            await checkEnds(page, block, ref.rows.at(-1), measured ? '大洞北侧半岛的陡坡上方' : '大洞北侧登上半岛的陡坡下方', '大洞底部最后一跳的落脚处');
          } else {
            await checkEnds(page, block, 8, '幽影城正门升降机上层的门廊', '幽影城正门南侧的上坡尽头');
          }
        }
      } else if (trip.outward === null) {
        if (hasMixedRoutes(version, 62) && trip.to === upper) {
          await panel.locator('.callout').filter({hasText: /两把石剑钥匙.*升降机.*桂奥尔龙墓/}).waitFor();
        } else {
          await panel.locator('.callout.warn').filter({hasText: /尚未收录通往|暂未收录从/}).first().waitFor();
        }
        assert.equal(await panel.locator('.waypoints,[data-action="travel-walk"]').count(), 0);
      } else if (trip.gate) {
        await panel.locator('[data-action="seal"][data-id="' + trip.gate + '"]').waitFor();
      }
      assert.equal(await panel.locator('[data-action="destination"]').count(), Number(!trip.gate && trip.outward === undefined));
      assert.equal(await panel.locator('[data-action="step"]').count(), 0);
      results.push(await drawing(page, ref, trip.layer, ref.rows.length, trip.strokes));
      if (trip.turn) await checkTurnZoom(page, block);
      if (trip.visit) {
        await visitDirections(page, block, ref.rows);
        await drawing(page, ref, trip.layer);
      }
      if (trip.gate) {
        await panel.locator('[data-action="seal"][data-id="' + trip.gate + '"]').click();
        await panel.locator('[data-action="destination"]').waitFor();
        await drawing(page, ref);
      }
      if (trip.tower) {
        await visitDirections(page, block, ref.rows);
        await drawing(page, ref);
        await checkUnlockedView(page);
        await drawing(page, ref);
      }
    } finally {
      await page.close();
    }
  }
  for (const trip of referenceTrips(version)) {
    const page = await open({width: 390, height: 844});
    try {
      results.push(await checkReference(page, url, trip));
    } finally {
      await page.close();
    }
  }
  verifyOverviews(results, version, webDigest);
  return results;
}
