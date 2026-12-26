import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openEdition} from '@elden-ring-path/program/release';
import {createJourneyQuery, acceptJourney} from '@elden-ring-path/program/journey';
import {programVersion} from './程序包.mjs';

const encode = value => Buffer.from(JSON.stringify(value));
const pin = bytes => ({size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')});

// Keep fixture issuance independent of the reader. All scenarios then enter through openEdition.
// 样例独立计算文件摘要，各场景统一通过正式读取器打开版本。
export function fixture(payload, changes = {}) {
  const snapshotId = pin(encode(payload)).sha256;
  const identity = {snapshotId, programVersion, toolVersion: 'checks-1', rulesVersion: 'example-1'};
  const body = encode({...identity, payload});
  const catalog = pin(body);
  const document = {formatVersion: 1, minReaderVersion: 1, audience: 'public', ...identity,
    resources: {examples: catalog}, ...changes};
  const bytes = encode(document);
  const expected = {manifest: pin(bytes), programVersion, audience: 'public'};
  const objects = new Map([['manifest.json', bytes], ['objects/' + catalog.sha256 + '.bin', body]]);
  const calls = [];
  const read = async path => {
    calls.push(path);
    assert(objects.has(path), path);
    return objects.get(path);
  };
  return {open: () => openEdition(read, expected), expected, objects, calls};
}

export function target(item, place) {
  return {itemId: item, siteId: place, sourceId: place + '-source', claimId: place + '-claim'};
}

export function point(nodeId, layer = 'surface') {
  return {nodeId, layer};
}

export function section(id, from, to, walkingMeters, details = {}) {
  return {ref: {routeId: 'example', sectionId: id, direction: 'forward'}, from, to, walkingMeters,
    kind: 'walk', landmark: to.nodeId, action: 'walk', conditions: [], warnings: [], ...details};
}

const ready = {reachable: true, claimable: true, reasons: []};
export const available = (target, sections, assessment = ready) =>
  ({state: 'available', target, refs: sections.map(row => row.ref), assessment});

export async function scene(target, sections, endpoint, origin = null) {
  const edition = await fixture({target, sections, endpoint}).open();
  const {payload} = await edition.registry('examples');
  const {version} = edition;
  const catalog = {
    version, audience: 'public',
    destination: item => {
      assert.deepEqual(item, payload.target);
      return {localOrigin: payload.sections[0].from.nodeId, endpoint: payload.endpoint};
    },
    section: ref => payload.sections.find(row =>
      Object.entries(row.ref).every(([key, value]) => ref[key] === value)),
  };
  const query = createJourneyQuery({version, target, origin, sequence: 4,
    revision: 'private-cycle-edit', preference: 'balanced'});
  const accept = (answers, supplied = query) =>
    acceptJourney(query, {query: supplied, journeyId: 'sample', answers}, catalog);
  return {query, accept, catalog};
}
