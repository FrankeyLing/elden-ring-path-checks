import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {longTrips, missing as reported} from '../赐福间步行/龙墓洞窟.mjs';
import {writeFile} from 'node:fs/promises';
import {openFootpaths} from '@elden-ring-path/program/journey';
import {openTrial} from '../../辅助/试装.mjs';
import {coverage, lostConnections, walkingRates} from './闭包.mjs';
import {divinity} from '../../试装/静态包/神之门.mjs';
import {blade, inspectArena, promenade} from './大舞台.mjs';
import {checkpoint, garden, inspectDoor} from './检查站铁门.mjs';
import {inspectPassages} from './战场与客房.mjs';
import {checkApproachChanges} from './接续岔路.mjs';
import {hasMixedRoutes} from '../../试装/版本.mjs';
import {checkRoads, replay} from './行程.mjs';

const {values, positionals} = parseArgs({allowPositionals: true, options: {
  open: {type: 'string', multiple: true, default: []}, terrain: {type: 'string'},
}});
const [pack, sha256, output, ...prior] = positionals;
const fulfilled = new Set(values.open);
const world = values.terrain;
assert(world === undefined || world === 'intact' || world === 'crater', 'Expected intact or crater');
assert(prior.length === 0 || prior.length === 2, 'Pass both PREVIOUS_PACK and PREVIOUS_SHA256');
assert(pack && output && /^[0-9a-f]{64}$/.test(sha256), 'Expected PACK MANIFEST_SHA256 REPORT');
const edition = await openTrial(pack, sha256, {audience: 'public'});
const previous = prior.length && await openTrial(prior[0], prior[1], {audience: 'public', previousPlayer: true});
assert.equal(edition.version.manifest, sha256);
const catalog = await edition.registry('catalog');
const book = await edition.registry('grace-walks');
const known = new Set(Object.values(book.restrictions.gates).flat());
for (const key of fulfilled) assert(known.has(key), 'Unknown gate: ' + key);
const selector = previous && [
  ['1.0.0-alpha.41', '1.0.0-alpha.42', checkpoint],
  ['1.0.0-alpha.49', '1.0.0-alpha.50', garden],
  ['1.0.0-alpha.97', '1.0.0-alpha.98', divinity],
  ['1.0.0-alpha.98', '1.0.0-alpha.99', promenade],
  ['1.0.0-alpha.99', '1.0.0-alpha.100', blade],
].find(([a, b]) => previous.version.programVersion === a && edition.version.programVersion === b)?.[2];
const arena = selector?.gate ? selector : undefined;
const correctionFlag = arena?.gate ?? selector;
const closedArena = (arena || correctionFlag === divinity) && !fulfilled.has(correctionFlag);
if (previous && !closedArena && hasMixedRoutes(edition.version.programVersion, 62)) {
  await checkApproachChanges(previous, edition, world, fulfilled);
}
const planes = ['M00', 'M01', 'M10'];
const mapped = catalog.graces.filter(g => g.position);
const sites = catalog.sources.flatMap(s => s.sites);
assert.equal(new Set(sites.map(s => s.siteId)).size, sites.length);
assert.deepEqual(new Set([...mapped, ...sites].map(x => x.position.layer)), new Set(planes));

function samples(layer, net, graph, graces, places, surveys) {
  const cases = new Map();
  function add(from, to, test) {
    if (from === to) return;
    const key = from + '/' + to;
    if (!cases.has(key) || cases.get(key).test === 'stratified') cases.set(key, {from, to, test});
  }
  if (layer === 'M00') {
    for (const {from, to} of [...reported, ...longTrips]) {
      assert(graces.has(from) && graces.has(to));
      add(from, to, 'reported');
      add(to, from, 'return');
    }
  }
  // Replay both directions with the actual planner, including sites away from the largest group.
  // 每组都让正式规划器实算往返，较小的区域和独立地点也会参与复核。
  for (const {references} of surveys) {
    for (let i = 1; i < references.length; i++) {
      add(references[i - 1], references[i], 'reference');
      add(references[i], references[i - 1], 'reference');
    }
  }
  for (const level of ['recorded', 'local', 'here', 'intact', 'crater', 'gate']) {
    const site = [...places.values()].find(({access: a}) => {
      if (level === 'intact' || level === 'crater') {
        return a.level === 'walk' && book.restrictions.terrain[a.routeId] === level;
      }
      if (level === 'gate') return a.level === 'walk' && !book.restrictions.terrain[a.routeId] &&
        book.restrictions.gates[a.routeId];
      return a.level === level;
    });
    if (site) {
      add(site.access.origin, site.siteId, level);
      add(site.siteId, site.access.origin, level);
    }
  }

  // Sample both directions and every kind of destination, including unreachable ones.
  // 抽查两个方向、两类终点，并保留无法到达的样本。
  const types = [[...graces], [...net.endpoints()].filter(id => places.has(id))];
  const grouped = Map.groupBy(types[1], id => places.get(id).access.origin);
  for (const {from, to, conditions} of net.roads()) {
    if (conditions?.some(id => !fulfilled.has(id)) || !grouped.has(from) || !grouped.has(to)) continue;
    const source = grouped.get(from).find(id => graph.descendants(graph.group.get(id)).has(graph.group.get(from)));
    const after = graph.descendants(graph.group.get(to));
    const target = grouped.get(to).find(id => after.has(graph.group.get(id)));
    if (source && target) {
      add(source, target, 'passage');
      break;
    }
  }
  const seed = parseInt(sha256.slice(0, 8), 16);
  for (const starts of types) {
    for (let i = 0; i < Math.min(4, starts.length); i++) {
      const from = starts[(seed + Math.floor(i * starts.length / 4)) % starts.length];
      const reached = graph.descendants(graph.group.get(from));
      for (const targets of types) {
        for (const available of [true, false]) {
          const to = targets.find(id => id !== from && reached.has(graph.group.get(id)) === available);
          if (to) add(from, to, 'stratified');
        }
      }
      if (!places.has(from)) continue;
      const origin = places.get(from).access.origin;
      const neighbour = grouped.get(origin).find(id => id !== from &&
        reached.has(graph.group.get(id)) && net.walk(from, id, fulfilled).roads?.every(e => e.to !== origin));
      if (neighbour) add(from, neighbour, 'junction');
    }
  }
  return [...cases.values()].sort((a, b) => a.from.localeCompare(b.from));
}

async function inspect(layer) {
  const graces = new Set(mapped.filter(g => g.position.layer === layer).map(g => g.id));
  const places = new Map(sites.filter(s => s.position.layer === layer).map(s => [s.siteId, s]));
  const net = await openFootpaths(edition, layer, world);
  const {roads, counts} = checkRoads(net, graces, places, book, world, hasMixedRoutes(edition.version.programVersion, 127));
  const {graph, totals, surveys, summary, componentsWithEndpoints} = coverage(net, graces, places, fulfilled);
  const check = replay(edition, roads, places, fulfilled);
  const results = [];
  for (const sample of samples(layer, net, graph, graces, places, surveys)) {
    const {from, to} = sample;
    const source = graph.group.get(from), target = graph.group.get(to);
    const missing = source === undefined || target === undefined;
    const expected = missing ? 'missing' : graph.descendants(source).has(target) ? 'available' : 'blocked';
    const result = net.walk(from, to, fulfilled);
    assert.equal(result.state, expected, from + ' → ' + to);
    const travel = result.state === 'available' ? await check(from, to, result) : {};
    if (sample.test === 'passage') assert(travel.switches > 0, from + ' → ' + to);
    results.push({...sample, state: result.state, ...travel});
  }
  const excluded = [...places.values()].filter(s => s.access.level === 'recorded').length;
  const terrain = graces.size + places.size - counts.endpoints - excluded;
  let comparison, correction;
  if (previous) {
    const passages = [
      ['1.0.0-alpha.55', '1.0.0-alpha.56'],
      ['1.0.0-alpha.56', '1.0.0-alpha.57'],
    ].some(([a, b]) => previous.version.programVersion === a && edition.version.programVersion === b);
    if (layer === 'M00' && passages) {
      const {sameRule, ...controls} = await inspectPassages(previous, edition, net, graph, fulfilled, book, places, world);
      comparison = sameRule;
      correction = controls;
    } else if (layer === 'M00' && arena && closedArena) {
      const {sameRule, ...controls} = await inspectArena({
        previous, edition, net, graph, fulfilled, book, places, world,
      }, arena);
      comparison = sameRule;
      correction = controls;
    } else if (layer === 'M10' && correctionFlag && !arena && !fulfilled.has(correctionFlag)) {
      const {sameRule, ...controls} = await inspectDoor({
        previous, edition, net, graph, fulfilled, book, places, world, flag: correctionFlag,
      });
      comparison = sameRule;
      correction = controls;
    } else {
      comparison = lostConnections(await openFootpaths(previous, layer, world), net, graph, fulfilled);
    }
  }
  return {graces: graces.size, sites: places.size, recorded: excluded, terrain, ...counts, comparison, correction,
    components: graph.components, componentsWithEndpoints, surveys, totals, summary, rates: walkingRates([summary]), samples: results};
}

const report = {version: edition.version, terrain: world ?? 'default', fulfilled: [...fulfilled].sort(), sites: sites.length,
  mappedGraces: mapped.length, unlocatedGraces: catalog.graces.filter(g => !g.position).map(g => g.id), layers: {}};
for (const layer of planes) {
  report.layers[layer] = await inspect(layer);
  console.log(layer, report.layers[layer].rates);
}
report.rates = walkingRates(planes.map(layer => report.layers[layer].summary));
console.log(report.rates);
if (previous) report.previous = previous.version;
await writeFile(output, JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
if (previous) for (const [layer, {comparison, correction}] of Object.entries(report.layers)) {
  for (const check of correction ? [comparison, correction.reopened] : [comparison]) {
    assert.equal(check.removed.length + check.pairs, 0, layer + ': inspect lost connections in ' + output);
  }
}
