import {source as program} from '../../源码.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {bindClaims} = await import(program('player/platform/cycle.js'));
const {createProgress, decodeProgress, editProgress, encodeProgress, mergeProgress, readProgress,
  undoProgress} = await import(program('core/dist/progress/index.js'));

test('one receipt covers two historical sites while a bundled record stays pending', () => {
  const previous = new Map([['east', ['west']], ['both', ['book', 'flower']]]);
  const accepts = row => row.kind === 'claim';
  let state = createProgress({characterId: 'tarnished', cycleId: 'first', dataVersion: 'frozen'});
  const stamp = operationId => ({expectedRevision: state.revision, operationId});
  const save = (op, changes) => {
    state = editProgress(state, {...stamp(op), changes}, accepts).after;
  };
  const awards = bindClaims(previous, id => readProgress(state, 'claim', id));
  save('original', ['east', 'both'].map(id => ({id, kind: 'claim', value: true})));
  const file = encodeProgress(state);
  assert.equal(awards.value('west'), true);
  assert.equal(awards.value('flower'), null);
  assert.equal(awards.current('both'), null);
  assert.deepEqual(awards.pending(), ['both']);
  assert.throws(() => awards.edits('both', true));
  save('second', [{id: 'west', kind: 'claim', value: true}]);
  save('remove', awards.edits('west', false));
  assert.equal(awards.value('east'), false);
  assert.equal(awards.value('west'), false);
  const incoming = decodeProgress(file, 'frozen', accepts);
  const repeat = mergeProgress(state, incoming, stamp('stale'));
  assert.deepEqual(repeat.changes, []);
  state = undoProgress(state, {...stamp('restore'), slot: 'edit'}).after;
  assert.equal(awards.value('west'), true);
  save('book', awards.edits('book', true));
  save('checked', awards.edits('both', false));
  state = decodeProgress(encodeProgress(state), 'frozen', accepts);
  assert.equal(awards.value('book'), true);
  assert.equal(awards.value('flower'), null);
  assert.deepEqual(awards.pending(), []);
});
