import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {
  commitProgress, createProgress, decodeProgress, editGraces, editProgress, encodeProgress,
  maxProgressBytes, mergeProgress, migrateLegacy, planMerge, previewImport, previewUndo, readProgress, undoProgress,
} = await import(program('core/dist/progress/index.js'));

const profile = {characterId: 'Millicent', cycleId: 'first', dataVersion: 'edition-2'};
const initial = createProgress(profile);
const accepts = ({kind, id}, version) =>
  version === profile.dataVersion && id !== 'withdrawn' && (kind !== 'mechanism' || id === 'gate');
const copy = progress => decodeProgress(encodeProgress(progress), profile.dataVersion, accepts);
const stamp = (progress, operationId) => ({expectedRevision: progress.revision, operationId});
const mark = (kind, id, value) => ({kind, id, value});
const edit = (p, op, ...changes) => editProgress(p, {...stamp(p, op), changes}, accepts);
const undo = (p, op, slot) => undoProgress(p, {...stamp(p, op), slot});
const lit = mark('grace', 'smoldering-church', true);
const seed = mark('claim', 'south-of-shack', true);
const gate = mark('mechanism', 'gate', true);
const sword = id => mark('journey', 'st-trina', id);
const needle = id => mark('journey', 'frozen-needle', id);
test('A batch choice expires on a new revision of either side', () => {
  const disk = edit(initial, 'saved', lit).after;
  const dropped = edit(edit(initial, 'draft', lit).after, 'off', {...lit, value: false}).after;
  const draft = edit(dropped, 'also', seed).after;
  const pending = planMerge(disk, draft, 'preview');
  assert.equal(pending.summary.conflicts, 1);
  assert.equal(pending.transaction, null);
  assert.equal(planMerge(edit(disk, 'add', gate).after, draft, 'save', {review: pending.summary, choice: 'local'}).transaction, null);
  assert.equal(planMerge(disk, edit(draft, 'edit', gate).after, 'save', {review: pending.summary, choice: 'incoming'}).transaction, null);
  for (const choice of ['incoming', 'local']) {
    const {after} = planMerge(disk, draft, 'save', {review: pending.summary, choice}).transaction;
    const stored = copy(after);
    assert.equal(readProgress(stored, lit.kind, lit.id), choice === 'local');
    assert.equal(readProgress(stored, seed.kind, seed.id), true);
    assert.equal(planMerge(stored, draft, 'retry').transaction.changes.length, 0);
  }
  assert.equal(planMerge(disk, edit(initial, 'new', seed).after, 'auto').transaction.changes.length, 1);
});

test('A reconciled tab keeps the import receipt and remembers a history-only choice', () => {
  const file = edit(initial, 'seed', seed).after;
  const disk = planMerge(initial, file, 'import').transaction.after;
  const draft = edit(initial, 'door', gate).after;
  const merge = (local, incoming) => copy(planMerge(local, incoming, 'save', {source: 'draft'}).transaction.after);
  assert.equal(merge(initial, draft).undo.import, undefined);
  const joined = merge(disk, draft);
  assert.deepEqual(joined.undo.import, disk.undo.import);
  const restored = copy(undo(joined, 'revert', 'import').after);
  assert.equal(readProgress(restored, 'mechanism', gate.id), true);
  assert.equal(readProgress(restored, 'claim', seed.id), null);

  const closed = edit(disk, 'closed', {...gate, value: false}).after;
  const review = planMerge(closed, draft, 'preview', {source: 'draft'}).summary;
  const {transaction} = planMerge(closed, draft, 'record', {source: 'draft', review, choice: 'local'});
  assert.deepEqual(transaction.changes, []);
  assert.notEqual(transaction.before, transaction.after);
  const saved = copy(transaction.after);
  assert.equal(readProgress(saved, 'mechanism', gate.id), false);
  assert.deepEqual(saved.undo.import, disk.undo.import);
  assert.deepEqual(previewImport(saved, draft).differences, []);
});

const base = edit(edit(initial, 'lit', lit).after, 'started', sword('entry'), needle('entry')).after;
const phone = edit(edit(base, 'cancel', {...lit, value: false}).after, 'phone',
  gate, sword('imp-statue'), needle('royal-revenant')).after;
const desktop = edit(base, 'desktop', seed, sword('cellar-door'), needle('illusory-floor')).after;

test('export, reload and export again preserve the exact bytes of every receipt', () => {
  const joined = mergeProgress(desktop, phone, {...stamp(desktop, 'merge'), choice: 'local'}).after;
  const restored = undo(joined, 'undo', 'import').after;
  for (const state of [initial, base, phone, desktop, joined, restored]) {
    assert.equal(encodeProgress(copy(state)), encodeProgress(state));
  }
});

test('one conflict decision covers both journeys and leaves independent facts intact', () => {
  const preview = previewImport(desktop, copy(phone));
  assert.equal(preview.conflicts, 2);
  assert.deepEqual(preview.groups, {graces: 1, mechanisms: 1, claims: 0, journeys: 2});
  assert.deepEqual(preview.differences.filter(d => d.conflict).map(d => d.ancestor), ['started', 'started']);
  assert.throws(() => mergeProgress(desktop, phone, stamp(desktop, 'no-choice')), {code: 'choice'});
  for (const choice of ['local', 'incoming']) {
    const merged = copy(mergeProgress(desktop, phone, {...stamp(desktop, 'merge'), choice}).after);
    assert.equal(readProgress(merged, 'journey', 'st-trina'), choice === 'local' ? 'cellar-door' : 'imp-statue');
    assert.equal(readProgress(merged, 'journey', 'frozen-needle'), choice === 'local' ? 'illusory-floor' : 'royal-revenant');
    assert.equal(readProgress(merged, 'grace', lit.id), false);
    assert.equal(readProgress(merged, 'claim', seed.id), true);
    assert.equal(readProgress(merged, 'mechanism', gate.id), true);
    assert.equal(previewUndo(merged, 'import').conflicts, 2);
    for (const old of [phone, desktop, base]) {
      assert.equal(mergeProgress(merged, old, stamp(merged, 'retry')).after, merged);
    }
  }
  assert.deepEqual(copy(desktop), desktop);
  assert.equal(readProgress(desktop, 'mechanism', gate.id), null);
});

test('later edits survive an import undo even when edited back to the same value', () => {
  const merged = mergeProgress(desktop, phone, {...stamp(desktop, 'merge'), choice: 'incoming'}).after;
  const away = edit(merged, 'away', sword('return')).after;
  const back = edit(away, 'back', sword('imp-statue')).after;
  const preview = previewUndo(copy(back), 'import');
  assert.deepEqual(preview.protectedEdits, [sword('imp-statue')]);
  assert.equal(preview.restore.length, 3);
  const reverted = copy(undo(back, 'restore', 'import').after);
  assert.equal(readProgress(reverted, 'journey', 'st-trina'), 'imp-statue');
  assert.equal(readProgress(reverted, 'journey', 'frozen-needle'), 'illusory-floor');
  assert.equal(readProgress(reverted, 'mechanism', gate.id), null);
  assert.equal(readProgress(reverted, 'grace', lit.id), true);
  assert.equal(readProgress(reverted, 'claim', seed.id), true);
  assert.equal(previewImport(reverted, phone).differences.length, 0);
  assert.equal(previewUndo(reverted, 'import').receipt, undefined);
  assert.throws(() => undoProgress(back, {...stamp(merged, 'stale'), slot: 'import'}), {code: 'stale'});
  assert.throws(() => mergeProgress(away, phone, stamp(merged, 'stale')), {code: 'stale'});
});

test('parallel branches with equal results converge and opposed independent roots require a choice', () => {
  const left = edit(initial, 'left', seed).after;
  const right = edit(initial, 'right', seed).after;
  const opposite = edit(initial, 'other', {...seed, value: false}).after;
  assert.equal(previewImport(left, right).conflicts, 0);
  assert.equal(previewImport(left, opposite).conflicts, 1);
  const a = mergeProgress(left, right, stamp(left, 'first')).after;
  const b = mergeProgress(right, left, stamp(right, 'second')).after;
  const joined = copy(mergeProgress(a, b, stamp(a, 'joined')).after);
  assert.equal(previewImport(joined, b).differences.length, 0);
  assert.equal(readProgress(joined, 'claim', seed.id), true);
});

test('bulk edits capture all 610 identifiers, preserve three states and ignore later filtering', () => {
  const ids = Array.from({length: 610}, (_, i) => 'church-' + i);
  const start = edit(initial, 'prior', mark('grace', ids[0], true), mark('grace', ids[1], false)).after;
  for (const mode of ['select', 'clear', 'invert']) {
    const snapshot = ids.slice();
    const batch = editGraces(start, {...stamp(start, mode), ids: snapshot, mode}, accepts);
    snapshot.length = 0;
    assert.equal(batch.changes.length, mode === 'invert' ? 610 : 609);
    for (const id of ids) {
      const expected = mode === 'invert' ? id !== ids[0] : mode === 'select';
      assert.equal(readProgress(batch.after, 'grace', id), expected);
    }
    const after = copy(undo(copy(batch.after), 'undo', 'graces').after);
    ids.forEach(id => assert.equal(readProgress(after, 'grace', id), readProgress(start, 'grace', id)));
  }
  assert.equal(readProgress(undo(start, 'undo', 'graces').after, 'grace', ids[1]), null);
});

test('one claim per award, separate locations, separate set members and no implicit progression', () => {
  const pending = edit(initial, 'collect', seed, seed, mark('claim', 'west-of-fort', true),
    mark('claim', 'armor-head', true), mark('todo', 'armor-boots', true));
  assert.equal(pending.changes.length, 4);
  const saved = copy(pending.after);
  assert.equal(edit(saved, 'repeat', seed).after, saved);
  assert.equal(readProgress(saved, 'claim', 'armor-boots'), null);
  assert.equal(readProgress(saved, 'journey', 'st-trina'), null);
  const corrected = undo(saved, 'retract', 'edit').after;
  assert.equal(readProgress(corrected, 'claim', seed.id), null);
  for (const kind of ['origin', 'inventory', 'craft', 'view', 'share', 'step'])
    assert.throws(() => edit(initial, 'bad', mark(kind, 'entrance', true)), {code: 'invalid'});
  assert.throws(() => edit(initial, 'bad', mark('mechanism', 'lift', true)), {code: 'invalid'});
  assert.throws(() => edit(initial, 'bad', {...seed, value: null}), {code: 'invalid'});
  assert.throws(() => edit(saved, 'collect', gate), {code: 'invalid'});
  assert.throws(() => edit(initial, 'bad', seed, {...seed, value: false}), {code: 'invalid'});
  assert.throws(() => edit(initial, 'bad', lit, seed), {code: 'invalid'});
  for (const scope of [{characterId: 'other'}, {cycleId: 'second'}]) {
    const foreign = createProgress({...profile, ...scope});
    assert.throws(() => previewImport(foreign, saved), {code: 'separate'});
    assert.equal(readProgress(foreign, 'claim', seed.id), null);
  }
});

function storage() {
  let state = initial;
  return async (revision, next) => {
    if (state.revision === revision) state = copy(next);
    return state;
  };
}

test('two tabs cannot double-claim a reward or spend the same mausoleum twice', async () => {
  const persist = storage();
  const first = edit(initial, 'first', seed);
  const same = edit(initial, 'same', seed);
  assert.equal((await commitProgress(first, persist)).status, 'saved');
  assert.equal((await commitProgress(same, persist)).status, 'duplicate');
  assert.equal((await commitProgress(edit(initial, 'late', gate), persist)).status, 'stale');
  const altar = id => mark('mausoleum', 'weeping', id);
  const one = edit(first.after, 'one', altar('godrick'));
  const two = edit(first.after, 'two', altar('rennala'));
  await commitProgress(one, persist);
  const result = await commitProgress(two, persist);
  assert.equal(result.status, 'occupied');
  assert.equal(result.id, 'weeping');
  assert.equal(result.value, 'godrick');
  assert.throws(() => edit(result.saved, 'retry', altar('rennala')), {code: 'occupied'});
  const correction = editProgress(result.saved, {...stamp(result.saved, 'correct'),
    changes: [altar('rennala')], correctMausoleum: true}, accepts);
  assert.equal((await commitProgress(correction, persist)).status, 'saved');
});

test('failed saves keep both snapshots, export the pending operation and replay without a second edit', async () => {
  const pending = mergeProgress(desktop, phone, {...stamp(desktop, 'merge'), choice: 'incoming'});
  for (const operation of [pending, undo(pending.after, 'restore', 'import')]) {
    for (const phase of ['read', 'write', 'commit', 'acknowledge']) {
      let disk = encodeProgress(operation.before);
      const persist = async (revision, next) => {
        if (phase === 'read') throw Error(phase);
        assert.equal(JSON.parse(disk).revision, revision);
        if (phase === 'write') throw Error(phase);
        const bytes = encodeProgress(next);
        if (phase === 'commit') throw Error(phase);
        disk = bytes;
        throw Error(phase);
      };
      const failure = await commitProgress(operation, persist);
      assert.equal(failure.status, 'unsaved');
      assert.equal(failure.saved, operation.before);
      assert.deepEqual(copy(failure.pending.after), operation.after);
      assert.equal(disk, encodeProgress(phase === 'acknowledge' ? operation.after : operation.before));
      const retried = await commitProgress(failure.pending, async (revision, next) =>
        JSON.parse(disk).revision === revision ? copy(next) : decodeProgress(disk, profile.dataVersion, accepts));
      assert.equal(retried.status, 'saved');
      assert.deepEqual(retried.saved, operation.after);
    }
  }
});

test('malformed imports and unsafe version mappings fail before any local change', () => {
  const original = encodeProgress(desktop);
  assert.throws(() => decodeProgress('{', profile.dataVersion, accepts), {code: 'invalid'});
  assert.throws(() => decodeProgress('x'.repeat(maxProgressBytes + 1), profile.dataVersion, accepts), /byte limit/);
  const collision = edit(initial, 'desktop', {...seed, value: false}).after;
  assert.throws(() => previewImport(desktop, collision), {code: 'invalid'});
  const merged = mergeProgress(desktop, phone, {...stamp(desktop, 'merge'), choice: 'local'}).after;
  for (const breakFile of [
    f => { delete f.cycleId; },
    f => { f.format = 'player-progress@2'; },
    f => { f.newField = true; },
    f => f.records.push(f.records[0]),
    f => { f.records[0].history[0].parents = ['missing']; },
    f => { f.records[0].history[0].value = 'not-a-flag'; },
    f => { f.records[0].history.push(f.records[0].history[0]); },
    f => { f.records[0].id = 'withdrawn'; },
    f => { f.undo.import.entries[0].after = 'unknown'; },
    f => { f.undo.import.choice = 'incoming'; },
  ]) {
    const broken = JSON.parse(encodeProgress(merged));
    breakFile(broken);
    assert.throws(() => decodeProgress(JSON.stringify(broken), profile.dataVersion, accepts));
  }
  const old = JSON.parse(original);
  old.dataVersion = 'old';
  const file = JSON.stringify(old);
  assert.throws(() => decodeProgress(file, profile.dataVersion, accepts), {code: 'incompatible'});
  assert.throws(() => decodeProgress(file, profile.dataVersion, accepts, () => null), {code: 'invalid'});
  const mapped = decodeProgress(file, profile.dataVersion, accepts, m =>
    m.kind === 'journey' && m.value === 'cellar-door' ? {...m, value: 'cellar-threshold'} : m);
  assert.equal(readProgress(mapped, 'journey', 'st-trina'), 'cellar-threshold');
  assert.equal(encodeProgress(desktop), original);
});

test('legacy recovery uses explicit undo, rejects ambiguous locations and never treats origin as a lit grace', () => {
  const position = {layer: 'M00', direction: 'down'};
  const step = JSON.stringify([[1, 2, 3], 'open']);
  const marker = {...position, mark: step, destination: {...position, journeyId: 'st-trina', landmarkId: 'gate'}};
  const helm = {kind: 'claim', id: 'helm'};
  const reward = {kind: 'claim', id: seed.id};
  const route = {members: new Map([['helm', helm], ['seed', reward]]), markers: [marker]};
  const mapping = {
    version: 'old',
    rewards: key => {
      if (key.includes(':unmapped')) return [];
      if (key.includes(':altar:')) return [{kind: 'mausoleum', id: 'weeping', remembranceId: 'godrick'}];
      if (key.startsWith('grace:')) return [{kind: 'grace', id: lit.id}];
      return [reward];
    },
    journey: id => id === 'sword' ? route : {...route, markers: [marker, marker]},
  };
  const walk = {ver: 'old:3:rule:node', mark: step, origin: 'start', facts: ['lift'], owned: ['helm'],
    step: 27, round: 1, completed: true};
  const raw = JSON.stringify({format: 'player-recovery@1', version: 'old', records: [
    ['obtained:old:seed:west', true], ['obtained:old:seed:pickup:12:34', false],
    ['obtained:old:altar:west', true], ['obtained:old:unmapped', true],
    ['journey-v1:sword', walk], ['journey-v1:ambiguous', walk], ['grace:old:church', true],
  ]});
  const {transaction, review} = migrateLegacy(initial, raw, stamp(initial, 'migrate'), mapping, accepts);
  const saved = copy(transaction.after);
  assert.equal(readProgress(saved, 'claim', seed.id), false);
  assert.equal(readProgress(saved, 'claim', 'helm'), true);
  assert.equal(readProgress(saved, 'mausoleum', 'weeping'), 'godrick');
  assert.equal(readProgress(saved, 'grace', lit.id), true);
  assert.equal(readProgress(saved, 'grace', 'start'), null);
  assert.equal(readProgress(saved, 'mechanism', 'lift'), null);
  assert.equal(readProgress(saved, 'journey', 'st-trina'), 'gate');
  assert.deepEqual(review.map(row => row.key), ['obtained:old:unmapped', 'journey-v1:ambiguous']);
  assert.deepEqual(review[1].value, walk);
  assert.equal(migrateLegacy(saved, raw, stamp(saved, 'again'), mapping, accepts).alreadyMigrated, true);
  const mismatch = {...marker, direction: 'up'};
  const wrong = {...mapping, journey: () => ({...route, markers: [mismatch]})};
  const retry = migrateLegacy(initial, raw, stamp(initial, 'other'), wrong, accepts);
  assert.equal(readProgress(retry.transaction.after, 'journey', 'st-trina'), null);
});
