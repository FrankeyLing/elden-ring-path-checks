import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';

// Independent measurements cover the entire projected registry, including every original label.
// 独立核验覆盖投影后的整份登记表，也包括每个原有名称。
const approved = {
  'player-guide': '12ae4c6079d2bc0dcbf6347a0fe1499e0d5d02c4249a41e5c49120251244383e',
  catalog: '4178ed91f2f6c02baf47920d2f53262eb7baa636e6bfac07c4d3206dfeca8d08',
};

const measurements = {
  '1.0.0-alpha.29': {
    registry: 'edce1dbd2cf6cecd7d659202d145a5ca5dd2d7e5d8d27c8a7c82af110619c7a5',
    shifts: [24, '93160711cb34750e6015c7cb34dcb33a0e70cbea4bacf6cae2c03cb82c15cc51'],
    traces: [45, 'cb764f492fce943187ae892e85de4347111bab15917b94533ee4e6323e998579'],
    passages: [45, 'f415a7143d28e22ff79372b8736504a6282e376a3ad0facb962069205336f13a'],
  },
  '1.0.0-alpha.30': {
    registry: 'f019175eb683d07278c0247c77706bb8bdefa97c6d0a2f83526a27107c9ce083',
    shifts: [26, '7b22053c26c5d3eff9764d548c00a78cd1bd8fd69f0d1f4e153980b70f68a830'],
    traces: [69, '8633d2529a1f29599d7c84456da70cca7b4b896589d14d522e7bb86d06143bf0'],
    passages: [69, 'da8a5a84de068f4c6f27aee7bdc5181bd0989e7e02637e8908d5fc5ced443d10'],
  },
  '1.0.0-alpha.32': {
    catalog: 'd5cf7abacb6da865548f72b1ad9a1e9dbfc905ac373b46ab7bdb786a36b45b8a',
    registry: 'b06894ae30e45cbd3ab403803fdb5f0be47c0d48ed5158316cb422066648562d',
    shifts: [26, '7b22053c26c5d3eff9764d548c00a78cd1bd8fd69f0d1f4e153980b70f68a830'],
    traces: [106, '08bdba4fab6f6cde5d1362d46199f3b6ca4a33cd3966f5d869350b04780871c4'],
    passages: [106, '426d4b4fcc97f21147d9ef4ae572aab11644a8aa5b2544d1b9941876cb942e90'],
  },
  '1.0.0-alpha.31': {
    catalog: 'd5cf7abacb6da865548f72b1ad9a1e9dbfc905ac373b46ab7bdb786a36b45b8a',
    registry: '8298f6e559eda5c2297f7b353b1c1c5666b42951e4e6c54f590a0d6346be7919',
    shifts: [26, '7b22053c26c5d3eff9764d548c00a78cd1bd8fd69f0d1f4e153980b70f68a830'],
    traces: [81, 'b7ddb6cb295c2faf3b6b91d8cb89e61d440379f8e514a482ac2f933d1db951f8'],
    passages: [81, 'e7adcbec863fbb38e3e775063ea3b887380e5480ca49bd5fc4fca1e00b936b3b'],
  },
};

export async function checkRegistration(edition) {
  const review = measurements[edition.version.programVersion];
  assert(review, 'missing passage review');
  const resources = {...approved, catalog: review.catalog ?? approved.catalog, 'grace-walks': review.registry};
  for (const [name, expected] of Object.entries(resources)) {
    assert.equal(await digest(await edition.resource(name)), expected, name);
  }
  return review;
}

// Restore only the fields checked above so earlier reviews can run against their original coordinates.
// 仅将已独立核验的位置字段还原到原图坐标，便于沿用原有目录审查。
export function originalPositions(current, original, review) {
  const notes = new Map(review.rows.map(({id, name, area, ...note}) => [id, note]));
  const positions = new Map(original.graces.map(row => [row.id, row.position]));
  const sites = new Map(original.sources.flatMap(s => s.sites.map(row => [row.siteId, row.position])));
  const graces = current.graces.map(({note, ...row}) => {
    const saved = notes.get(row.id);
    return {...row, position: positions.get(row.id), ...(saved && {note: saved})};
  });
  const sources = current.sources.map(source => ({...source, sites: source.sites.map(row =>
    ({...row, position: sites.get(row.siteId)}))}));
  return {...current, graces, sources};
}

// Pin the ordered batch of trace digests and support floors. The public checks store no private survey.
// 按编号核对整批轨迹摘要、支撑面和换层动作。公开检测仓只保存核准摘要。
export async function measuredPassages(edition, originals, previous) {
  const review = await checkRegistration(edition);
  const book = await edition.registry('grace-walks');
  const records = [], changes = [], passages = [];
  for (const id of Object.keys(book.routes).sort()) {
    if (originals.has(id) || previous.has(id)) continue;
    const [from, to, meters, relief] = book.routes[id];
    const walk = await edition.route(id, from);
    const proof = await edition.connection(id, from);
    const floors = proof.parts.map(p => p.floor);
    const links = proof.links.map(({kind, rise, offsetY = 0, forward, reverse, meters}) => {
      assert(forward === true && reverse === false && meters === 0, id);
      assert(Math.abs(Math.round(rise * 10000) / 10000 - rise) < 1e-9, id);
      return [kind, String(Math.round(rise * 10000)), offsetY];
    });
    records.push([id, proof.digest, floors, links]);
    const parts = walk.parts.map(({points}, i) =>
      [floors[i], points.length, walk.guide.steps.filter(step => step[0] === i).length]);
    // Infer each translation from the two landings, then compare the batch with the native transforms.
    // 用入口两侧的落脚点推算坐标平移量，再与原始场景变换表逐批核对。
    const offsets = proof.links.map(({kind, offsetY = 0}, index) => {
      if (kind !== 'map_edge' || floors[index] === floors[index + 1]) return null;
      const end = walk.parts[index].points.at(-1), start = walk.parts[index + 1].points[0];
      // Tile seams use a whole-metre grid. Scene transforms can retain millimetres.
      // 地块接缝采用整米网格，场景变换可以精确到毫米。
      const shift = start.map((n, axis) => {
        if (axis === 1) return offsetY;
        const delta = n - end[axis];
        const grid = Math.round(delta);
        return Math.abs(delta - grid) < .1 ? grid : Math.round(delta * 1000) / 1000;
      });
      changes.push([id, index, ...shift]);
      return shift;
    });
    // A fog gate can sit inside one frame. Compare the frame flag and signed displacements
    // with the survey at its original precision before admitting a passage.
    // 雾门两侧可以共用坐标系。按原测量精度核对跨图标志和各轴位移后，才接纳这组通道。
    const crossMap = walk.receipt.crossMap === true;
    const moves = [];
    for (const [i, {kind}] of proof.links.entries()) {
      if (!['ladder', 'encounter_gate', 'switch_door', 'event_lift'].includes(kind)) continue;
      const end = walk.parts[i].points.at(-1), start = walk.parts[i + 1].points[0];
      moves.push([i, ...start.map((n, axis) => Math.round((n - end[axis]) * 10000))]);
    }
    passages.push([id, crossMap, moves]);
    previous.set(id, {from, to, meters, relief, parts, floors, links: proof.links, offsets, crossMap, sha256: proof.digest});
  }
  for (const [key, actual] of [['shifts', changes], ['traces', records], ['passages', passages]]) {
    const [count, hash] = review[key];
    assert.equal(actual.length, count, key);
    assert.equal(await digest(Buffer.from(JSON.stringify(actual))), hash, key);
  }
  return previous;
}
