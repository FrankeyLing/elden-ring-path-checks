import {source} from '../../源码.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';

const {createCatalog} = await import(source('core/dist/catalog/index.js'));
const {graceNetwork, readTrack} = await import(source('core/dist/journey/index.js'));
const {digest, openEdition} = await import(source('core/dist/release/index.js'));
const {createConnections} = await import(source('player/platform/connections.js'));

assert.equal(process.argv.length, 3, 'Pass the assembled edition directory');
const folder = resolve(process.argv[2]);
const read = path => readFile(join(folder, path));
const manifest = await read('manifest.json');
const {programVersion, audience, resources, projection} = JSON.parse(manifest);
const edition = await openEdition(read, {programVersion, audience,
  manifest: {size: manifest.length, sha256: await digest(manifest)}});
const data = await edition.registry('catalog');
const catalog = createCatalog(data, edition.version.snapshotId, edition.audience);
const pickups = new Map(data.sources.flatMap(source => source.sites.map(site => [site.siteId, site.access])));
const guide = await edition.registry('player-guide');
const graph = graceNetwork(await edition.registry('grace-walks'), edition.version, Object.keys(guide.graces), guide.travelPolicy);
const connections = (reader, rows = pickups) => createConnections(reader, catalog, rows, graph);
const shield = 'site-21193476b30879473988';
const fire = {itemId: 'spell_the_flame_of_frenzy', siteId: 'site-062f670605a773c622e9'};
const input = {siteId: shield, todo: [fire.itemId], budget: 10, limit: 8};
const only = {...input, only: fire};

async function inventory() {
  const graces = await edition.registry('grace-walks');
  const remaining = new Set(Object.keys(graces.routes));
  if (projection === 'player') {
    for (const access of pickups.values()) if (access.routeId) remaining.add(access.routeId);
    // Include both approaches to a written direction, even when neither ends at a pickup.
    // 文字路标两端的步行段也有独立的接续证据，即使途中没有取物地点。
    for (const [, , , , approaches] of graces.waypoints.directions) {
      for (const side of [approaches?.before, approaches?.after]) {
        if (side) remaining.add(side.routeId);
      }
    }
  } else {
    const walks = await edition.registry('walk-index');
    for (const routes of [walks.routes, walks.partialRoutes]) for (const id of Object.keys(routes)) remaining.add(id);
  }
  const expected = remaining.size;
  const buckets = Object.keys(resources).filter(key => key.startsWith('connections/'));
  const table = async name => JSON.parse(new TextDecoder().decode(await edition.resource(name)));
  for (const name of buckets) {
    const proofs = await table(name);
    const locations = await table(name.replace('connections/', 'routes/'));
    for (const [id, proof] of Object.entries(proofs)) {
      assert(remaining.delete(id), id);
      assert.equal(proof.routeId, id);
      assert.equal(proof.digest, locations[id].sha256);
    }
  }
  assert.equal(remaining.size, 0);
  assert.equal(expected, projection === 'player' ? 47_357 : 47_075);
  for (const [id, meters] of [['grace-12f78e6290782e', 202], ['grace-ac55197f4085b2', 203]]) {
    const track = await readTrack(edition, id, graces.routes[id][0]);
    assert.equal(Math.round(track.length), meters);
  }
  const largest = Math.max(...buckets.map(name => resources[name].unpacked));
  console.log({expected, buckets: buckets.length, largest});
}

async function village() {
  const query = connections(edition);
  const start = performance.now();
  const first = await query(input);
  const firstMs = Math.round(performance.now() - start);
  assert.equal(first.state, 'more');
  assert.equal(first.checked, input.budget);
  const [flame, mushroom] = first.rows;
  assert.equal(flame.siteId, fire.siteId);
  assert.equal(flame.junction.marker, 3);
  assert.deepEqual([flame.meters, flame.backtrack, flame.saved, mushroom.meters].map(Math.round), [211, 64, 54, 23]);
  assert.equal(mushroom.siteId, 'site-a339c970d05b293c4f04');
  const glass = first.rows.filter(row => row.target.itemId === 'item_glass_shard');
  assert(new Set(glass.map(row => row.place)).size >= 2);
  let page = first, rounds = 1;
  while (page.state === 'more') {
    const before = page.checked;
    page = await query({...input, cursor: page.cursor});
    assert(page.checked > before, 'The cursor did not advance');
    rounds++;
  }
  assert.equal(page.state, 'ready');
  assert.equal(page.checked, page.total);
  assert.equal(page.rows[0].siteId, fire.siteId);
  assert.equal(page.rows[1].siteId, mushroom.siteId);
  assert.equal(rounds, Math.ceil(page.total / input.budget));
  console.log({firstMs, total: page.total, rounds, fullMs: Math.round(performance.now() - start)});

  const claims = [flame.recordId];
  const reviewed = await query({...only, claims});
  assert.equal(reviewed.total, 1);
  const [row] = reviewed.rows;
  assert.deepEqual(row.projectionAnchor, [11324.586, 84.2913, 8650.498]);
  assert.deepEqual(row.parts.map(p => [p.point, p.endPoint]), [[16, 7], [6, 21]]);
  assert.deepEqual(row.parts[0].points.at(-1), row.parts[1].points[0]);
  assert.deepEqual(row.parts[0].cues.map(cue => cue.point), [16, 10]);
  assert(row.parts[1].cues.length && row.parts[1].cues.every(cue => cue.point >= 6));
  const filtered = await query({...input, claims});
  assert(!filtered.rows.some(candidate => candidate.siteId === fire.siteId));
  const fresh = await query({...input, fromGrace: true, budget: 1, cursor: filtered.cursor});
  assert.equal(fresh.checked, 1);
  assert.equal(fresh.rows[0].backtrack, 0);
  assert.equal(Math.round(fresh.rows[0].meters), 173);
  assert.equal(fresh.rows[0].saved, undefined);
}

async function constraints() {
  const query = connections(edition);
  const trina = {itemId: 'weapon_sword_of_st_trina', siteId: 'site-24b1ad210cc0d6442499'};
  const grave = {siteId: 'site-0249d004025ba588144a', todo: [trina.itemId, fire.itemId], budget: 100};
  const blocked = await query(grave);
  const empty = await query({...grave, todo: []});
  assert.equal(empty.rows.length, 4);
  assert.deepEqual(empty.fallback, []);
  const restart = await query({...grave, siteId: 'site-b61de7cb2181b7f117d1', todo: []});
  assert.equal(restart.state, 'empty');
  assert.equal(restart.fallback.length, 1);
  const [first] = restart.fallback;
  assert(first.local && first.origin.id === restart.origin.id);
  assert.equal(first.name, '人骨碎片');
  assert.deepEqual(blocked.obstruction.point.map(Math.round), [2410, 2986]);
  assert.equal(blocked.obstruction.label, '单向落点');
  assert.deepEqual(blocked.fallback.map(row => [row.target.itemId, row.meters]), [[fire.itemId, 173], [trina.itemId, 272]]);
  assert.equal((await query({...grave, fromGrace: true})).obstruction, undefined);
  const ruins = {...input, fromGrace: true, origin: pickups.get(trina.siteId).origin, only: trina};
  const pending = await query(ruins);
  assert.equal(pending.state, 'empty');
  assert.equal(pending.fallback[0].siteId, trina.siteId);
  const unlocked = await query({...ruins, mechanisms: ['flag:1047400570', 'flag:1047408540']});
  assert.equal(unlocked.state, 'ready');
  assert(unlocked.rows[0].parts.some(p => p.action));
  const directions = unlocked.rows[0].parts.flatMap(p => [p.action, ...p.cues.map(c => c.title + c.hint)]);
  assert.equal(directions.filter(s => s?.includes('雕像封印已打开')).length, 1);
  assert(!directions.some(s => s?.includes('石剑钥匙')));
  const cross = {itemId: 'item_melted_mushroom', siteId: 'site-6683d7138ce1740864b9'};
  const below = {...input, fromGrace: true, origin: pickups.get(cross.siteId).origin, only: cross};
  if (graph.requirements(pickups.get(cross.siteId).routeId).terrain) {
    assert.equal((await query(below)).rows.length, 0);
    assert.equal((await query({...below, world: 'intact'})).rows.length, 0);
  }
  const underground = await query({...below, world: 'crater'});
  assert.equal(underground.rows[0].projectionAnchor, null);

  // A changed direction or a shifted floor must invalidate this turn immediately.
  // 一旦方向或楼层变化，原先可用的岔口必须立即失效。
  for (const change of [p => { p.reverse = false; }, p => { p.floor = 'other'; }]) {
    const block = connections({...edition, async connection(...args) {
      const proof = structuredClone(await edition.connection(...args));
      if (proof.routeId === pickups.get(shield).routeId) change(proof.parts[0]);
      return proof;
    }});
    const result = await block(only);
    assert.equal(result.state, 'empty');
    assert.equal(result.fallback[0].siteId, fire.siteId);
  }
}

async function interruption() {
  let miss = true;
  const reads = [];
  const query = connections({...edition, async route(id, ...args) {
    reads.push(id);
    if (id === pickups.get(fire.siteId).routeId && miss) {
      miss = false;
      throw new Error('Route download interrupted');
    }
    return edition.route(id, ...args);
  }});
  const pending = await query(only);
  assert.equal(pending.state, 'retry');
  assert.equal(pending.checked, 0);
  assert.deepEqual(pending.fallback, []);
  const completed = await query({...only, cursor: pending.cursor});
  assert.equal(completed.state, 'ready');
  assert.deepEqual(reads, [shield, fire.siteId, fire.siteId].map(id => pickups.get(id).routeId));

  const controller = new AbortController();
  const stale = query(only, controller.signal);
  controller.abort();
  await assert.rejects(stale, {name: 'AbortError'});
  const previous = query(only);
  const replacement = query({...only, fromGrace: true});
  await assert.rejects(previous, {name: 'AbortError'});
  assert.equal((await replacement).rows[0].backtrack, 0);
}

async function stages() {
  // Limit the local queue to the departure. The other stages must come from the fallback search.
  // 当地队列只保留出发点，其他阶段必须由换赐福的查询给出。
  const find = connections(edition, new Map([[shield, pickups.get(shield)]]));
  const arrow = 'weapon_arrow';
  const forms = new Map(catalog.forms(arrow).map(form => [form.name, form.todoId]));
  const basic = forms.get('箭矢');
  const fireArrow = forms.get('火箭');
  assert(basic && fireArrow);
  for (const todo of [[arrow, basic, fireArrow], [fireArrow, basic, arrow]]) {
    const {fallback} = await find({...input, todo});
    assert.deepEqual(fallback.map(row => row.name), ['箭矢', '火箭']);
    assert.equal(fallback[0].siteId, 'site-db568c3bd384e9e80922');
    assert.notEqual(fallback[1].siteId, fallback[0].siteId);
  }
  for (const {id, sequence} of data.items) {
    if (!sequence) continue;
    const [first, second] = catalog.choices(id);
    assert.equal(first.target.sourceId, sequence[0].source);
    const request = {...input, todo: [id], fromGrace: true};
    const pending = async claims => {
      const result = await find({...request, claims});
      assert.notEqual(result.state, 'retry');
      return [...result.rows, ...result.fallback].filter(row => row.target.itemId === id).map(row => row.siteId);
    };
    assert.deepEqual(await pending([]), [first.site.siteId], id);
    assert.deepEqual(await pending([first.recordId]), [second.site.siteId], id);
    assert.deepEqual(await pending([first.recordId, second.recordId]), [], id);
  }
}

async function ledgeReturns() {
  const query = connections(edition);
  for (const [siteId, meters] of [
    ['site-45754919228ac18d3abc', 234.353], ['site-d1ad3b1e65f933a04255', 235.389],
    ['site-48204c14ffbe5840aa7a', 232.194], ['site-e1c5d8af56db7ffde2c9', 232.650],
  ]) {
    const {obstruction} = await query({siteId, budget: 1});
    const {detour} = obstruction;
    assert(Math.abs(detour.meters - meters) < .001);
    assert.deepEqual([detour.first, detour.last], [9, 19]);
    assert.deepEqual(detour.parts.map(p => [p.part, p.reverse]), [[5, true], [2, false], [3, false], [4, false]]);
    assert.deepEqual(detour.parts[0].points.at(-1), detour.parts[1].points[0]);
    assert.deepEqual(detour.steps.filter(cue => cue.drop).map(cue => cue.drop.id), ['drop:10']);
    assert.equal(detour.steps[1].drop.label, '第 10 步，向下约 4.3 米');
    assert.match(detour.steps[1].title, /单向门/);
    assert.match(detour.steps.at(-1).title, /二层拉杆/);
    assert.equal(detour.steps.length, 11);
    assert.equal((await query({siteId, budget: 1, fromGrace: true})).obstruction, undefined);
  }
  const {obstruction} = await query({siteId: 'site-0249d004025ba588144a', budget: 1});
  assert.equal(obstruction.label, '单向落点');
  assert.equal(obstruction.detour, undefined);
}


// A reversible jump in the source guide does not authorize a distance comparison through the grace.
// 即使原攻略的跨步记为可逆，也不能借未经核实的前段估算绕回赐福的路程。
async function localFloor() {
  const siteId = 'site-cc139d84476239f5c440', other = 'site-9ef798d19f4a28b67867';
  const start = pickups.get(siteId), end = pickups.get(other);
  if (start?.approach !== 'unverified') return;
  assert.equal(end.approach, 'unverified');
  assert.equal(start.landing, end.landing);
  const itemId = catalog.itemsAt(other)[0];
  const {target} = catalog.getBySite(itemId, other);
  const result = await connections(edition)({siteId, only: target});
  assert.equal(result.rows.length, 1);
  assert.equal(result.obstruction, undefined);
  const [row] = result.rows;
  assert.equal(row.siteId, other);
  assert.equal(row.saved, undefined);
  assert(row.parts.length >= 2);
  for (const part of row.parts) {
    const track = await readTrack(edition, part.routeId, start.origin);
    assert.equal(part.part, track.trace.parts.length - 1);
  }
}

await inventory();
await localFloor();
await ledgeReturns();
await stages();
await village();
await constraints();
await interruption();
console.log('Verified pickup continuations');
