import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {digest} from '@elden-ring-path/program/release';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';

const bells = [8951, 8955];
const lineup = 101810;

async function readReview(root, hash) {
  async function file(name, expected) {
    const bytes = await readFile(join(root, name));
    assert.equal(await digest(bytes), expected, name);
    return bytes;
  }
  const summary = JSON.parse(await file('summary.json', hash));
  for (const name of ['allowed.json', 'structural.json']) await file(name, summary.reports[name]);
  const items = JSON.parse(await file('items.json', summary.reports['items.json']));
  const lines = await file('sources.jsonl', summary.reports['sources.jsonl']);
  const sources = lines.toString('utf8').trimEnd().split(/\r?\n/u).map(line => JSON.parse(line));
  return {hash, summary, items, sources};
}

function one(rows, predicate, label) {
  const hits = rows.filter(predicate);
  assert.equal(hits.length, 1, label);
  return hits[0];
}

// The old, pinned ledger supplies the seller, shelf and both possible rewards.
// 从旧版已锁定的账本取得商人、货架与两颗可选铃珠，逐项核对原始奖励。
function originalOffer(book) {
  const [id, row] = one(Object.entries(book.sources), ([, r]) => r.bellEvidence?.row === lineup, 'Husks shelf');
  assert.deepEqual(row.bellEvidence.anyBell, bells);
  assert.equal(row.kind, '商店购买');
  assert.equal(row.rewards.length, 1);
  assert.equal(row.needs.length, bells.length);
  row.needs.forEach(({item, role, quantity}, i) => {
    assert.equal(role, undefined);
    assert.equal(quantity, 1);
    const rewards = book.items[item].sources.flatMap(key => book.sources[key].rewards.filter(r => r.item === item));
    assert.deepEqual(new Set(rewards.map(r => r.param)), new Set([bells[i]]), item);
  });
  return {id, row, item: row.rewards[0].item, needs: row.needs.map(n => ({...n, role: 'oneOf'}))};
}

export function expectedCatalog(old, book, before, after) {
  assert.equal(before.hash, old.evidence.audit);
  assert.notEqual(after.hash, before.hash);
  assert.equal(before.summary.inputs['player-sources'], old.inputs['player-sources']);
  assert.equal(before.summary.reports['structural.json'], old.evidence.selection);
  assert.equal(before.summary.snapshotId, old.snapshotId);
  assert.equal(before.summary.rulesVersion, old.rulesVersion);
  const reports = {...before.summary.reports};
  for (const name of ['items.json', 'sources.jsonl']) reports[name] = after.summary.reports[name];
  assert.deepEqual(after.summary, {...before.summary, reports}, 'Unexpected changes in the evidence summary');

  const {id, row, item, needs} = originalOffer(book);
  // The new source report adds a needs column. All rows except this one must match the original book.
  // 新来源表增加了前置条件列，其他来源的前置条件必须与原账本完全一致。
  checkUniqueKeys(before.sources.map(s => s.sourceId), Object.keys(book.sources), 'evidence source');
  assert.equal(before.sources.length, after.sources.length);
  before.sources.forEach((source, i) => {
    const key = source.sourceId;
    const expected = key === id ? needs : book.sources[key].needs;
    assert(isDeepStrictEqual(after.sources[i], {...source, needs: expected}), key);
  });

  const offer = one(before.items[item].methods, m => m.sourceId === id, 'Husks proof');
  assert.deepEqual(offer.needs, row.needs, id);
  assert(offer.proofs.some(key => key.startsWith('purchase-row' + lineup + '-')), id);
  const methods = before.items[item].methods.map(m => m === offer ? {...m, needs} : m);
  const expectedItems = {...before.items, [item]: {...before.items[item], methods}};
  assert(isDeepStrictEqual(after.items, expectedItems), 'Unexpected changes in item proofs');

  const card = one(old.sources, s => s.sourceId === id, 'Husks catalog entry');
  assert.deepEqual(card.items, [item], id);
  assert.deepEqual(card.details.needs, row.needs.map(({item, name, quantity}) =>
    ({itemId: item, name, quantity, role: 'required'})), id);
  const replacement = {...card, details: {...card.details,
    needs: card.details.needs.map(n => ({...n, role: 'oneOf'}))}};
  return {...old, evidence: {...old.evidence, audit: after.hash},
    sources: old.sources.map(s => s === card ? replacement : s)};
}

export async function withBellReview(old, book, {before, after, hash}, rawHash) {
  const original = await readReview(before, old.evidence.audit);
  const reviewed = await readReview(after, hash);
  if (rawHash !== undefined) assert.equal(rawHash, reviewed.summary.inputs.raw, 'Shared grant evidence');
  return expectedCatalog(old, book, original, reviewed);
}
