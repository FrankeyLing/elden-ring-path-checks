import assert from 'node:assert/strict';
import test from 'node:test';
import {checkPromenadeEncounter, loretta} from '../../试装/静态包/大舞台.mjs';
import {checkArenaLosses, correctedArena, promenade} from './大舞台.mjs';

const groups = [
  ['6ad46c095831d6', '764f03fdeae3ed', 'b7e33dabfc551b', 'ba6b90b6a54bb7'],
  ['60c7e0b7a2304c', '8ff0105e8f8de3', 'cbafb4ccea2b01', 'e5d446defa738b'],
  ['9b43eb82f11813', 'bb35da0f49b603', 'da4e64c5bdbdb5'],
  ['c5c04374653466', 'f186913ed261b4'],
];
const challenge = 'walk-eeb7b91fd3f7e5';
const stage = 'grace_haligtree_promenade';
const entry = 'walk-b7e33dabfc551b';

function sample(returning) {
  const gates = {}, thresholds = {[challenge]: [[loretta, 59, 58]]};
  for (const [i, names] of groups.entries()) {
    for (const name of names) {
      const id = 'walk-' + name;
      gates[id] = [loretta];
      thresholds[id] = [[loretta, i + 15, i + 16]];
      if (returning) thresholds[id].push([loretta, i + 16, i + 15]);
    }
  }
  return {restrictions: {gates, thresholds, oneWay: []}};
}

test('大舞台的旧版对照只补返程，保留进场挑战和其他路线原有的条件', () => {
  const original = sample(false), current = sample(true);
  current.restrictions.gates.other = ['flag:1'];
  const {ids, revision} = correctedArena(original, current, promenade);
  assert.equal(ids.length, 13);
  assert.deepEqual(revision, sample(true));
  assert.deepEqual(original, sample(false));
  assert.throws(() => correctedArena(current, current, promenade));
  original.restrictions.thresholds[entry][0][1]++;
  assert.throws(() => correctedArena(original, current, promenade));
});

test('十三条取物路逐条拒绝漏检、错位、单行和改动挑战入口', () => {
  for (const id of checkPromenadeEncounter(sample(true))) {
    for (const tamper of [
      r => r.thresholds[id].pop(), r => r.thresholds[id][1][1]++, r => r.gates[id].pop(),
      r => r.oneWay.push(id),
    ]) {
      const book = sample(true);
      tamper(book.restrictions);
      assert.throws(() => checkPromenadeEncounter(book));
    }
  }
  const book = sample(true);
  book.restrictions.gates[challenge] = [loretta];
  assert.throws(() => checkPromenadeEncounter(book));
});

test('只有原来的二十五处通过同一道门返回舞台才符合修正范围', async () => {
  const origins = [
    'ce3da998010b2605e7bb', '970cfa4d62fbe3686556', 'ddd91d907d3ed09f369a', 'ffd49b25056fe32fdf05',
    'c0aff304860fd90d4630', '259cb901053ab768fd54', '6aa9c5423ee60363ca57', '9b3acbcfe3100a93e9f3',
    '135fe4e353e8a9bb8457', '34f3ce00bfb4b468f3c5', '19f20200a67115863d6b', 'fdeec8f48a16ecb77f4f',
    '1071a41651b09eb60ace', '0389412ae75b6799e503', '342b5d20e6c0e287fdfe', '8f8d157cc10e65e46469',
    '34dbec0eb2e1cd6d5d33', '99c3fa4a0a621de061c8', 'b5c1db71f6186a140281', '290375958e096b5131d9',
    '15bebc5ccfcf5bf2c13e', 'd9983f49cb61e9de28e0', 'c806b87bcb2ad850c6c7', '336c093513d688dbab3e',
    '5fa5032abcdf7158bc25',
  ].map(id => 'site-' + id);
  const segment = {routeId: entry, first: 17, last: 15};
  const before = {roads: () => [{id: 'segment', segment}]};
  const loss = {origins, ends: [stage], count: 25, cut: {road: 'segment'}};
  const change = {removed: [], pairs: 25, losses: [loss]};
  const check = () => checkArenaLosses(before, change, sample(true).restrictions.thresholds, [entry], promenade);
  await check();
  segment.last = 16;
  await assert.rejects(check);
  segment.last = 15;
  loss.ends[0] = 'other';
  await assert.rejects(check);
  loss.ends[0] = stage;
  origins[0] = 'other';
  await assert.rejects(check);
});
