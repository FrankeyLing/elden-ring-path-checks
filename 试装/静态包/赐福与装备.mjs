import assert from 'node:assert/strict';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';

export function graceSchema(version) {
  if (version === '1.0.0-alpha.21') return 'grace-notes@2';
  if (version === '1.0.0-alpha.19' || version === '1.0.0-alpha.20') return 'grace-notes@1';
}

// Remove only verified additions. The existing projection check compares every remaining field.
// 只剥离已核实的新增内容，余下字段继续由原有的全量对照逐项核验。
export function checkGraceNotes(current, old, review, version) {
  checkUniqueKeys(Object.keys(review), ['schema', 'guideSha256', 'rows'], 'grace notes');
  assert.equal(review.schema, graceSchema(version), 'Grace notes version');
  assert.equal(review.guideSha256, old.inputs['player-guide'], 'Grace guide');
  const original = new Map(old.graces.map(g => [g.id, g]));
  const unplaced = old.graces.filter(g => g.position === null).map(g => g.id);
  const mapped = review.rows.filter(row => row.kind === 'mapped').map(row => row.id);
  assert.equal(mapped.length > 0, review.schema === 'grace-notes@2', 'Mapped grace coverage');
  checkUniqueKeys(review.rows.map(r => r.id), [...unplaced, ...mapped], 'reviewed graces');
  checkUniqueKeys(current.graces.map(g => g.id), original.keys(), 'catalog graces');
  const pending = new Map(review.rows.map(r => [r.id, r]));
  const counts = {unplaced: unplaced.length, layers: 0, seeAlso: 0, landmarks: 0};
  if (mapped.length) counts.mapped = mapped.length;
  const graces = current.graces.map(grace => {
    const {note, ...base} = grace;
    if (!pending.has(grace.id)) {
      assert(!Object.hasOwn(grace, 'note'), grace.id);
      return grace;
    }
    const {id, name, area, ...expected} = pending.get(grace.id);
    pending.delete(id);
    assert.deepEqual(base, original.get(id), id);
    assert.equal(base.name, name, id);
    assert.equal(base.area, area, id);
    assert.deepEqual(note, expected, id);
    if (Object.hasOwn(note, 'landmark')) assert(typeof note.landmark === 'string' && note.landmark.trim(), id);
    if (note.kind === 'mapped') {
      checkUniqueKeys(Object.keys(note), ['kind', 'layer', 'landmark'], id);
      assert(base.position && base.position.layer === note.layer, id);
      return base;
    }
    assert.equal(base.position, null, id);
    assert(['catalog', 'postBattle', 'declared'].includes(note.kind), id);
    assert([null, 'M00', 'M01', 'M10'].includes(note.layer), id);
    if (note.layer) counts.layers++;
    const fields = ['kind', 'layer'];
    if (note.seeAlso !== undefined) {
      const other = original.get(note.seeAlso);
      assert(other?.position && other.position.layer === note.layer && other.name === name, id);
      if (review.schema === 'grace-notes@2') assert(!Object.hasOwn(note, 'landmark'), id);
      // A regional catalog entry may point to the same grace under a smaller district.
      // 大区目录可能按小区收录同一处赐福，复核表必须写明目标小区。
      if (other.area !== area) {
        assert(review.schema === 'grace-notes@2' && note.kind === 'catalog', id);
        assert(typeof note.seeAlsoArea === 'string' && note.seeAlsoArea.trim(), id);
        assert.equal(note.seeAlsoArea, other.area, id);
        fields.push('seeAlsoArea');
      }
      counts.seeAlso++;
      fields.push('seeAlso');
    }
    if (note.landmark !== undefined) {
      counts.landmarks++;
      fields.push('landmark');
    }
    checkUniqueKeys(Object.keys(note), fields, id);
    return base;
  });
  assert.equal(pending.size, 0, 'Unverified grace');
  return {graces, counts};
}

function checkCorrection(review, old, raw) {
  checkUniqueKeys(Object.keys(review), ['schema', 'sourceSha256', 'evidence', 'corrections'], 'reward names');
  assert.equal(review.schema, 'reward-names@1');
  assert.equal(review.sourceSha256, old.inputs['player-sources'], 'Reward sources');
  assert.deepEqual(review.evidence, {
    names: 'f37a3a1ebc3d425fc74af9b85f73577557f2097f45ca82f137ef8decd46cd787',
    lot: '959681a1c55617137dce91a1a8a342e1f435d5fb6da07b9ef13e785ee561d365',
    lotId: 112903,
  }, 'Bernahl drop evidence');
  const sourceId = 'src-c54e51df88dfe12977bd', itemId = 'armor_beast_champion_armor';
  const {name, en, aliases} = raw.items[itemId];
  assert.deepEqual(aliases, ['聚兽铠甲（轻装）', 'Beast Champion Armor (Altered)']);
  assert.deepEqual(review.corrections, [{sourceId, itemId, param: 721100, before: {name, en},
    after: {name: aliases[0], en: aliases[1]}}], 'Bernahl armor');
  return review.corrections[0];
}

function originalLabel(text, original, correction) {
  const {before, after} = correction;
  const [left, right, ...extra] = original.split(before.name);
  assert(right !== undefined && !extra.length, 'Expected one armor label');
  assert.equal(text, left + after.name + right, 'Unexpected grant wording');
  return original;
}

// The same item can occur twice within a source. Compare the ordered reward rows, including duplicates.
// 同一来源可能两次列出同一物品。按原始顺序核对每一行奖励，保留重复项。
export function checkRewardNames(current, old, raw, review) {
  const correction = checkCorrection(review, old, raw);
  const counts = {menus: 0, alternateNames: 0, corrections: 0};
  const sources = current.sources.map(source => {
    const id = source.sourceId;
    const original = raw.sources[id];
    const accepted = original.rewards.filter(r => source.items.includes(r.item));
    const {details} = source;
    assert.equal(details.rewards.length, accepted.length, id);
    const rewards = details.rewards.map(({en, ...row}, i) => {
      const grant = accepted[i];
      assert.equal(row.itemId, grant.item, id);
      if (id === correction.sourceId && row.itemId === correction.itemId) {
        assert.equal(grant.param, correction.param, id);
        assert.deepEqual({name: grant.name, en: grant.en}, correction.before, id);
        assert.deepEqual({name: row.name, en}, correction.after, id);
        counts.corrections++;
        return {...row, name: grant.name, finish: originalLabel(row.finish, grant.finish, correction)};
      }
      const distinct = grant.name && grant.name !== raw.items[grant.item].name;
      if (distinct && grant.en) counts.alternateNames++;
      assert.equal(en, distinct && grant.en ? grant.en : undefined, id + ' reward translation');
      return row;
    });
    const checked = {...source, details: {...details, rewards}};
    if (id === correction.sourceId) {
      for (const field of ['action', 'finish']) {
        checked[field] = originalLabel(source[field], original[field], correction);
      }
    }
    if (original.initialSlots) {
      assert.equal(details.initialSlots.length, original.initialSlots.length, id);
      checked.details.initialSlots = details.initialSlots.map(({menu, ...slot}, i) => {
        const [expected, , , param, quantity] = original.initialSlots[i];
        assert.equal(menu, expected, id + ' start menu');
        assert.equal(quantity, slot.quantity, id);
        assert(accepted.some(r => r.param === param && r.item === slot.itemId), id);
        counts.menus++;
        return slot;
      });
    }
    return checked;
  });
  assert.equal(counts.corrections, 1, 'Corrected armor count');
  return {sources, counts};
}
