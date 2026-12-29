import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {
  acceptJourney, acceptSection, createJourneyQuery, encodeShare, readSection, restoreShare,
} = await import(program('core/dist/journey/index.js'));
const {createProgress, editProgress, encodeProgress, readProgress} = await import(program('core/dist/progress/index.js'));

// Synthetic directed sections test the handoff only. They do not certify game geometry or distances.
// 以下有方向的路段只用于接口测试，不能据此认定游戏中的几何形状和距离。
const version = {manifest: 'f'.repeat(64), snapshotId: '8'.repeat(64), rulesVersion: 'test',
  programVersion: '1', toolVersion: '1'};
const point = (nodeId, layer = 'surface') => ({nodeId, layer});
const site = name => ({itemId: name, siteId: 'site-' + name, claimId: 'award-' + name, sourceId: 'source-' + name});
const sword = site('st-trina');
const drop = site('drop');
const seed = site('golden-seed');
const ruins = point('grace_caelem_ruins');
const seal = point('imp-statue');
const vault = point('cellar', 'below');
const chest = point('chest', 'below');
const edge = point('ledge');
const landing = point('landing', 'below');
const departure = point('grace_departure');
const fort = point('grace_fort');
const pickup = point('south-of-shack');
const targets = [[sword, ruins, chest], [drop, edge, landing], [seed, fort, pickup]];
const sections = new Map();
function section(routeId, sectionId, from, to, walkingMeters, extra = {}) {
  sections.set(routeId + '/' + sectionId, {from, to, walkingMeters, kind: 'walk',
    action: 'continue', landmark: to.nodeId, warnings: [], conditions: [], ...extra});
  return {routeId, sectionId, direction: 'forward'};
}
const statue = section('seal', 'statue', ruins, seal, 8);
const stairs = section('seal', 'stairs', seal, vault, 11, {
  kind: 'transition', conditions: ['stone-key'], action: 'unseal', warnings: ['mist'],
});
const swordChest = section('seal', 'chest', vault, chest, 4, {action: 'open'});
const fall = section('walk-drop', 'ledge', edge, landing, 3, {kind: 'transition', warnings: ['one-way']});
const road = section('walk-seed', 'road', departure, fort, 50);
const warp = section('warp', 'flight', departure, fort, 0, {kind: 'travel', conditions: ['both-graces']});
const last = section('walk-seed', 'approach', fort, pickup, 5, {action: 'collect'});
const catalog = {
  version, audience: 'public',
  destination(target) {
    const match = targets.find(([t]) => Object.keys(t).every(key => target[key] === t[key]));
    return match && {localOrigin: match[1].nodeId, endpoint: match[2]};
  },
  section: ref => ref.direction === 'forward' ? sections.get(ref.routeId + '/' + ref.sectionId) : undefined,
};
const query = (target, origin = null) => createJourneyQuery({target, origin, version, sequence: 7,
  revision: 'private-revision', preference: 'balanced'});
const ready = {reachable: true, claimable: true, reasons: []};
const available = (target, refs, assessment = ready) => ({target, state: 'available', refs, assessment});
function receive(request, answers, source = catalog) {
  return acceptJourney(request, structuredClone({query: request, journeyId: 'example', answers}), source);
}

test('local seal guide permits direct section preview and keeps progress independent of the gate', () => {
  const request = query(sword);
  const input = {local: available(sword, [statue, stairs, swordChest],
    {reachable: null, claimable: null, reasons: ['check-stone-key']})};
  const journey = receive(request, input);
  assert.deepEqual(Object.keys(journey.answers), ['local']);
  assert.equal(journey.answers.local.complete, true);
  assert.equal(journey.answers.local.reachable, null);
  assert.equal(journey.answers.local.path.origin, ruins.nodeId);
  const localLink = encodeShare(journey, 'local', catalog);
  const expired = {...catalog, version: {...version, manifest: 'b'.repeat(64)}};
  assert.deepEqual(restoreShare(localLink, expired, assert.fail),
    {state: 'unavailable', target: sword, requestedOrigin: undefined});
  assert.equal(journey.answers.local.path.walkingMeters, 23);
  assert.equal(readSection(journey, 'local', 2).section.action, 'open');
  const {ticket, section} = readSection(journey, 'local', 1);
  assert.deepEqual(section.warnings, ['mist']);
  assert.deepEqual(section.conditions, ['stone-key']);
  assert.equal(section.to.layer, 'below');
  assert.equal(section.action, 'unseal');
  acceptSection(ticket, structuredClone(ticket));
  for (const key of ['index', 'journeyId', 'mode', 'refs']) {
    const stale = structuredClone(ticket);
    if (key === 'refs') stale.refs.reverse();
    else stale[key] = key === 'index' ? 0 : 'old';
    assert.throws(() => acceptSection(ticket, stale), {code: 'stale'});
  }
  assert.throws(() => readSection(journey, 'local', 3), /section.index/);
  assert.throws(() => receive(request, {local: {...input.local, assessment: undefined}}), /assessment/);
  const newer = receive({...request, sequence: 8, revision: 'gate-open'},
    {local: available(sword, [statue, stairs, swordChest])});
  assert.equal(newer.answers.local.reachable, true);
  assert.deepEqual(newer.answers.local.reasons, []);
  assert.deepEqual(journey.answers.local.reasons, ['check-stone-key']);
});

test('one-way drop rejects reverse references and unverified layer joins', () => {
  const request = query(drop);
  const local = refs => receive(request, {local: available(drop, refs)});
  assert.deepEqual(readSection(local([fall]), 'local', 0).section.warnings, ['one-way']);
  assert.throws(() => local([{...fall, direction: 'reverse'}]), /direction/);
  for (const [change, field] of [
    [{kind: 'walk'}, /layer/], [{walkingMeters: -1}, /walkingMeters/],
    [{walkingMeters: Infinity}, /walkingMeters/], [{action: ''}, /action/],
    [{landmark: ''}, /landmark/], [{to: point('landing', 'surface')}, /endpoint/],
    [{warnings: undefined}, /warnings/],
  ]) {
    const source = {...catalog, section: ref => ({...catalog.section(ref), ...change})};
    assert.throws(() => receive(request, {local: available(drop, [fall])}, source), field);
  }
  const reverse = query(drop, landing.nodeId);
  const blocked = {state: 'blocked', target: drop, reason: 'one-way', at: landing.nodeId,
    alternativeOrigin: edge.nodeId};
  const answers = receive(reverse, {walk: blocked, travel: {...blocked, reason: 'travel-forbidden'}}).answers;
  assert.equal(answers.walk.reachable, false);
  assert.equal(answers.walk.at, landing.nodeId);
  assert.equal(answers.walk.alternativeOrigin, edge.nodeId);
});

const seedQuery = query(seed, departure.nodeId);
const walk = available(seed, [road, last]);
const travel = available(seed, [warp, last]);
const plans = {walk, travel};

test('both plans must end at one selected seed and travel must contain a real transfer', () => {
  const result = receive(seedQuery, plans);
  assert.equal(result.answers.walk.path.walkingMeters, 55);
  assert.equal(result.answers.travel.path.walkingMeters, 5);
  assert.equal(result.answers.walk.path.transfers, 0);
  assert.equal(result.answers.travel.path.transfers, 1);
  assert.throws(() => receive(seedQuery, {walk}), /answers/);
  for (const key of Object.keys(seed)) {
    const wrong = {...travel, target: {...seed, [key]: 'elsewhere'}};
    assert.throws(() => receive(seedQuery, {walk, travel: wrong}), {code: 'target'});
  }
  assert.throws(() => receive(seedQuery, {walk, travel: walk}), /transfers/);
  assert.throws(() => receive(seedQuery, {walk, travel: available(seed, [warp])}), {code: 'target'});
  assert.throws(() => receive(seedQuery, {walk, travel: available(seed, [warp, road])}), /junction/);
  const self = {...catalog, section: ref => ref.routeId === 'warp'
    ? {...catalog.section(ref), to: departure} : catalog.section(ref)};
  assert.throws(() => receive(seedQuery, plans, self), /travel/);
  assert.equal(result.answers.travel.path.sections.at(-1).to.nodeId, pickup.nodeId);
});

test('budget and read failures remain retryable, and arrival does not certify the reward', () => {
  for (const state of ['budget', 'retry', 'incomplete', 'blocked']) {
    const answers = receive(seedQuery, {
      walk: {...walk, assessment: {...ready, claimable: false, reasons: ['locked-reward']}},
      travel: {state, target: seed, reason: 'example-' + state},
    }).answers;
    assert.equal(answers.walk.reachable, true);
    assert.equal(answers.walk.claimable, false);
    assert.equal(answers.travel.state, state);
    assert.equal(answers.travel.reachable, state === 'blocked' ? false : null);
    assert.equal(answers.travel.complete, state === 'incomplete' ? false : null);
  }
  assert.throws(() => receive(seedQuery, {walk, travel: {target: seed, state: 'budget'}}), /reason/);
});

test('queued answers and late section reads cannot replace an active selection', () => {
  const response = {query: seedQuery, journeyId: 'before', answers: plans};
  for (const key of ['sequence', 'origin', 'preference', 'revision', ...Object.keys(version)]) {
    const next = structuredClone(seedQuery);
    if (key in version) next.version[key] = ['snapshotId', 'manifest'].includes(key) ? 'd'.repeat(64) : 'other';
    else next[key] = key === 'sequence' ? 8 : 'different';
    assert.throws(() => acceptJourney(next, response, catalog), {code: 'stale'});
    const previous = readSection(receive(seedQuery, plans), 'travel', 1).ticket;
    assert.throws(() => acceptSection({...previous, query: next}, previous), {code: 'stale'});
  }
  assert.throws(() => acceptJourney(query(sword), response, catalog), {code: 'stale'});
  assert.throws(() => acceptJourney({...seedQuery, target: sword}, response, catalog), {code: 'target'});
  assert.throws(() => createJourneyQuery({...seedQuery, sequence: -1}), /sequence/);
  assert.throws(() => createJourneyQuery({...seedQuery, target: {...seed, sourceId: undefined}}), /sourceId/);
});

test('sharing restores the original seed route without writing to either profile', () => {
  const blank = createProgress({characterId: 'friend', cycleId: 'private', dataVersion: version.snapshotId});
  const lit = editProgress(blank, {expectedRevision: null, operationId: 'private-choice',
    changes: [departure, fort].map(p => ({kind: 'grace', id: p.nodeId, value: true}))}, () => true).after;
  const cancelled = editProgress(lit, {expectedRevision: lit.revision, operationId: 'private-cancellation',
    changes: [{kind: 'grace', id: fort.nodeId, value: false}]}, () => true).after;
  const profiles = [blank, lit, cancelled];
  const snapshots = profiles.map(encodeProgress);
  const link = encodeShare(receive(seedQuery, plans), 'travel', catalog);
  assert.deepEqual(JSON.parse(link), {format: 'journey-share@1', manifest: version.manifest, target: seed,
    origin: departure.nodeId, mode: 'travel', refs: [warp, last]});
  for (const [profile, state] of [[blank, 'preview'], [cancelled, 'preview'], [lit, 'ready']]) {
    const restored = restoreShare(link, catalog, (path, target) => {
      assert.deepEqual(target, seed);
      assert.deepEqual(path.sections.map(s => s.ref), [warp, last]);
      const reachable = readProgress(profile, 'grace', path.sections[0].to.nodeId);
      return reachable ? ready : {reachable, claimable: null, reasons: ['destination-grace']};
    });
    assert.equal(restored.state, state);
    assert.equal(restored.assessment.reachable, readProgress(profile, 'grace', fort.nodeId));
    assert.deepEqual(restored.original.sections.at(-1).to, pickup);
  }
  assert.deepEqual(profiles.map(encodeProgress), snapshots);
});

test('only public, intact and ordered references may restore a share', () => {
  const plan = receive(seedQuery, plans);
  const link = encodeShare(plan, 'travel', catalog);
  const denied = {...catalog, audience: 'internal'};
  assert.throws(() => encodeShare(plan, 'travel', denied), {code: 'restricted'});
  assert.throws(() => restoreShare(link, denied, assert.fail), {code: 'restricted'});
  const newer = {...catalog, version: {...version, manifest: 'b'.repeat(64)}, section: assert.fail};
  assert.deepEqual(restoreShare(link, newer, assert.fail),
    {state: 'unavailable', target: seed, requestedOrigin: departure.nodeId});
  const withdrawn = {...catalog, destination: () => undefined, section: assert.fail};
  assert.deepEqual(restoreShare(link, withdrawn, assert.fail),
    {state: 'choose-target', requested: seed, requestedOrigin: departure.nodeId});
  const mismatched = {...catalog, section: (ref, target) => target.siteId === seed.siteId ? undefined : catalog.section(ref)};
  assert.throws(() => restoreShare(link, mismatched, assert.fail), {code: 'invalid'});
  for (const change of [
    p => { p.revision = 'private'; }, p => { p.target.characterId = 'private'; },
    p => { p.refs[0].graces = ['private']; }, p => p.refs.reverse(),
    p => { p.refs[0].direction = 'reverse'; }, p => { p.refs[0].routeId = 'unknown'; },
    p => { p.manifest = ''; }, p => { p.mode = 'walk'; }, p => { p.origin = fort.nodeId; },
  ]) {
    const tampered = JSON.parse(link);
    change(tampered);
    assert.throws(() => restoreShare(JSON.stringify(tampered), catalog, assert.fail), {code: 'invalid'});
  }
  assert.throws(() => restoreShare('{', catalog, assert.fail), /share/);
});
