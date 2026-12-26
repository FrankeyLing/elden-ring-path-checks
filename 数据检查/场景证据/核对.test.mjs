import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyScenes} from './核对.mjs';

const snapshot = 'a'.repeat(64);
const proof = 'b'.repeat(64);
const digest = 'c'.repeat(64);

// This imaginary stairway exercises a measured landing, a switch and a single reward.
// 虚构的台阶包含实测落脚点、开关和一件奖励，公开测试无需游戏资料。
function example() {
  const entry = {site: 'ledge', source: 'basket', map: 'demo', part: 'brick', lot: 15, event: null, items: ['pear']};
  const start = [1, 0, 0], end = [0, 1, 0];
  const receipt = {
    interaction: {sites: ['ledge'], mapId: 'demo', part: 'brick', lot: 15, end, support: {survey: proof}},
    gaps: [
      {reason: 'stone_steps', start, end, stones: {
        departure: end, legs: [{point: start}], stair: 'up', digest: proof}},
      {reason: 'switch_door', mechanism: {measurement: proof}},
    ],
  };
  const book = {sites: {ledge: {map: 'demo', role: 'destination', position: end, part: 'brick'}},
    sources: {basket: {sites: ['ledge'], rewards: [{item: 'pear'}]}}};
  const walks = {routes: {path: ['bridge']}, partialRoutes: {}, sites: {ledge: 'path'}, partialSites: {}};
  const edition = {
    version: {snapshotId: snapshot},
    registry: name => ({'walk-index': walks, 'player-sources': book})[name],
    route: async () => ({receipt}),
    connection: async () => ({digest}),
  };
  const input = {schema: 'survey-replay@1', snapshot,
    scenes: [{id: 'floor', field: 'survey', proof}, {id: 'rise', field: 'stair', proof},
      {id: 'gate', field: 'measurement', proof}],
    walks: [{id: 'path', origin: 'bridge', digest, grant: entry,
      checks: [{scene: 'floor', points: [[-1, 'survey']]}, {scene: 'rise', points: [[0, 'up']]},
        {scene: 'gate', points: [[1, 'measurement']]}]}]};
  return {edition, input, receipt, book, walks};
}

test('replay an artificial survey without private files', async () => {
  const {edition, input} = example();
  assert.deepEqual(await verifyScenes(edition, input), {scenes: 3, routes: 1, bindings: 1, steps: 3});
});

for (const [reason, change] of [
  ['replaced route at unchanged count', x => { x.input.walks[0].id = 'other'; }],
  ['repeated scene', x => { x.input.scenes[0].id = 'gate'; }],
  ['omitted survey', x => x.input.walks[0].checks.pop()],
  ['invented raw data field', x => { x.input.walks[0].privateFile = 'original'; }],
  ['different snapshot', x => { x.input.snapshot = digest; }],
  ['wrong route digest', x => { x.input.walks[0].digest = snapshot; }],
  ['survey moved into a caption', x => {
    delete x.receipt.interaction.support.survey;
    x.receipt.interaction.caption = proof;
  }],
  ['unexpected step order', x => x.receipt.gaps.reverse()],
  ['missing mechanism', x => { delete x.receipt.gaps[1].mechanism; }],
  ['swapped directions', x => { x.receipt.gaps[0].stones.departure = [1, 0, 0]; }],
  ['renamed action', x => { x.receipt.gaps[0].stones.stair = 'down'; }],
  ['wrong object', x => { x.receipt.interaction.part = 'floor'; }],
  ['replaced reward at unchanged count', x => { x.book.sources.basket.rewards[0].item = 'plum'; }],
  ['wrong site binding', x => { x.walks.sites.ledge = 'other'; }],
  ['same site in two indexes', x => { x.walks.partialSites.ledge = 'path'; }],
  ['ambiguous source', x => { x.book.sources.shelf = x.book.sources.basket; }],
  ['false landing', x => { x.book.sites.ledge.position = [0, 2, 0]; }],
]) {
  test('reject ' + reason, async () => {
    const scene = example();
    change(scene);
    await assert.rejects(verifyScenes(scene.edition, scene.input), assert.AssertionError);
  });
}
