import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {digest} from '@elden-ring-path/program/release';

const hash = value => digest(Buffer.from(JSON.stringify(value)));

async function reconcile(rows, count, expected, label) {
  assert.equal(rows.size, count, label);
  const ordered = Object.fromEntries([...rows.keys()].sort().map(key => [key, rows.get(key)]));
  assert.equal(await hash(ordered), expected, label);
}

// Keep the original catalog intact. A single walk may serve multiple rewards at one stance.
// 保留完整目录。同一取物站位上的多件奖励可能共用一条路线。
export async function reviewPickupSites(current, original, review, pickups) {
  const previous = new Map(original.sources.map(source => [source.sourceId, source]));
  const bindings = new Map();
  const sources = current.sources.map(source => {
    const sites = new Map(previous.get(source.sourceId).sites.map(site => [site.siteId, site.access]));
    return {...source, sites: source.sites.map(site => {
      const before = sites.get(site.siteId);
      if (before?.level !== 'recorded' || site.access.level !== 'walk') return site;
      const {routeId, origin} = before;
      const {meters} = site.access;
      assert.match(routeId, /^walk-/);
      assert.equal(site.position.layer, 'M00', routeId);
      assert(Number.isSafeInteger(meters) && meters > 0, routeId);
      assert.deepEqual(site.access, {...before, level: 'walk', meters}, routeId);
      assert(!bindings.has(site.siteId), site.siteId);
      bindings.set(site.siteId, [source.sourceId, routeId, origin, meters]);
      if (pickups.has(routeId)) assert.deepEqual(pickups.get(routeId), {origin, meters}, routeId);
      else pickups.set(routeId, {origin, meters});
      return {...site, access: before};
    })};
  });
  await reconcile(bindings, review.sites, review.bindings, 'pickup sites');
  assert.equal(pickups.size, review.routes, 'pickup routes');
  return {...current, sources};
}

// Bind each new instruction and every junction anchor to the archived route bytes.
// 将新版指引和每个岔口锚点都绑定到原始路线文件。
export async function verifyPickupProofs(pickups, originals, review) {
  const evidence = new Map();
  for (const [key, {origin, proof}] of pickups) {
    const reference = originals.get(key);
    assert.equal(reference?.origin, origin, key);
    assert.equal(proof?.routeId, key, key);
    evidence.set(key, [reference.sha256, proof.digest, await hash(proof)]);
  }
  await reconcile(evidence, review.routes, review.evidence, 'pickup evidence');
}

export function checkPickupLanding(walk, source, {origin, meters, proof}) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(source.origin, origin, id);
  assert(!receipt.crossMap && !source.retrace && !source.returnParts?.length, id);
  assert.equal(parts.length, source.parts.length, id);
  assert.equal(proof.canDepart, true, id);
  assert.equal(parts.length, proof.parts.length, id);
  assert.equal(proof.links.length, parts.length - 1, id);
  assert.equal(receipt.gaps.length, proof.links.length, id);
  assert.equal(source.receipt.gaps.length, proof.links.length, id);
  assert.deepEqual(parts[0].points[0], source.parts[0].points[0], id);
  assert.deepEqual(parts.at(-1).points.at(-1), source.parts.at(-1).points.at(-1), id);
  const spans = proof.parts.map(({floor, anchors, reverse}, i) => {
    // Several dungeons project onto the surface map but retain their own floor identifiers.
    // 地下墓地会显示在地表底图上，其地面仍使用场景自己的编号。
    assert.equal(reverse, true, id);
    assert(anchors.length >= 2 && anchors[0] && anchors.at(-1), id);
    for (const [file] of source.parts[i].faces) {
      assert.equal(floor, file.slice(1, 4) === '60_' ? 'm60' : 'm' + file.slice(1, 12), id);
    }
    return [floor, anchors.length, guide.steps.filter(step => step[0] === i).length];
  });
  let jumps = 0, seams = 0;
  const transfers = guide.steps.filter(step => step.at(-1) === '衔接');
  assert.equal(transfers.length, proof.links.length, id);
  const gaps = receipt.gaps.map(({reason, detail}, i) => {
    const link = proof.links[i];
    assert.equal(reason, source.receipt.gaps[i].reason, id);
    assert.equal(reason, link.kind, id);
    assert(link.forward === true && link.meters === 0 && !Object.hasOwn(link, 'offsetY'), id);
    assert.equal(transfers[i][4], detail, id);
    const start = parts[i].points.at(-1), end = parts[i + 1].points[0];
    const delta = end.map((x, axis) => x - start[axis]);
    assert(Math.abs(delta[1] - link.rise) < .0001, id);
    if (reason === 'map_edge') {
      assert(link.reverse === true && Math.hypot(...delta) < .1, id);
      assert.equal(detail, source.receipt.gaps[i].detail, id);
      seams++;
    } else {
      assert(reason === 'native_transfer' && link.reverse === false && link.rise < 0, id);
      assert.match(detail, /跳/, id);
      jumps++;
    }
    return {reason, detail};
  });
  const rebuilt = parts.some(({points}, i) => !isDeepStrictEqual(points, source.parts[i].points));
  const approved = {from: origin, meters, relief: guide.relief, parts: spans, crossMap: false};
  return {approved, gaps, counts: {rebuilt: Number(rebuilt), jumps, seams}};
}
