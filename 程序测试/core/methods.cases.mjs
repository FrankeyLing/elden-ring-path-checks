import {source as program} from '../../源码.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const {createCatalog, craftPlan, recordId, selectStartingKit} = await import(program('core/dist/catalog/index.js'));
const {createProgress, editProgress, readProgress, undoProgress} = await import(program('core/dist/progress/index.js'));

const snapshot = '7'.repeat(64);
const entry = id => ({id, kind: 'armor', name: id, aliases: [], en: ''});
const reward = itemId => ({itemId, name: itemId, quantity: 1});
const position = {layer: 'M00', point: [1, 2]};
const location = siteId => ({siteId, name: siteId, area: 'field', claimId: 'claim-' + siteId, position,
  access: {routeId: 'guide', origin: 'home', level: 'walk', meters: 10}});
const source = (method, sourceId, items, mode = 'group') => ({
  sourceId, items, method, title: method, action: '前往', finish: '核对', requirements: [],
  sites: [location(sourceId)], taskClaimId: null,
  details: {mode, rewards: items.map(reward), needs: [], flags: [], alternatives: [], repeat: ''},
});
function open(sources, extra = {}) {
  const data = {format: 1, snapshotId: snapshot, rulesVersion: 'test', audience: 'internal',
    graces: [{...entry('home'), kind: 'grace', position, area: 'field'}], withdrawn: {},
    sources, items: ['helm', 'coat', 'ore', 'tool'].map(entry), ...extra};
  return createCatalog(data, snapshot, 'internal');
}

test('a quest links to a distinct reward only when the consequence is disclosed', () => {
  const quest = source('任务', 'choice', ['helm']);
  const other = source('任务', 'other', ['coat']);
  quest.details.related = ['coat'];
  assert.throws(() => open([quest, other]), /related/);
  quest.details.warning = '交付后将无法再选另一件。';
  assert.doesNotThrow(() => open([quest, other]));
  for (const related of [[], ['coat', 'coat'], ['helm'], ['unknown']]) {
    quest.details.related = related;
    assert.throws(() => open([quest, other]), /related/);
  }
});

test('independent drops, shared treasure and a reversible group use the same record key everywhere', () => {
  const items = ['helm', 'coat'];
  const enemy = source('敌人掉落', 'soldier', items, 'item');
  const box = source('固定拾取', 'box', items);
  const catalog = open([enemy, box], {equipmentSets: [{name: '套装', items}]});
  const a = catalog.getBySite('helm', 'soldier'), b = catalog.getBySite('coat', 'soldier');
  assert.notEqual(a.recordId, b.recordId);
  assert.equal(a.target.claimId, b.target.claimId);
  assert.equal(catalog.setFor('helm'), catalog.setFor('coat'));
  const excludeClaims = new Set([a.recordId]);
  assert.equal(catalog.choicePage('coat', {}, 0, 10, {excludeClaims}).total, 2);
  assert.equal(catalog.choicePage('helm', {}, 0, 10, {excludeClaims}).total, 1);
  const shared = catalog.getBySite('helm', 'box').recordId;
  assert.equal(catalog.getBySite('coat', 'box').recordId, shared);
  const blank = createProgress({characterId: 'a', cycleId: 'first', dataVersion: snapshot});
  const accepts = mark => mark.kind === 'claim' && catalog.hasClaim(mark.id);
  const {after} = editProgress(blank, {operationId: 'get', expectedRevision: null,
    changes: [{kind: 'claim', id: shared, value: true}]}, accepts);
  assert.equal(readProgress(after, 'claim', shared), true);
  const undone = undoProgress(after, {operationId: 'undo', expectedRevision: 'get', slot: 'edit'});
  assert.equal(readProgress(undone.after, 'claim', shared), null);
});

test('one opportunity per physical mausoleum even with different destinations, renewable gathering is untracked', () => {
  const tombs = ['helm', 'coat'].map(item => {
    const row = source('复制追忆', item, [item], 'mausoleum');
    row.sites[0].mausoleumId = 'tomb';
    return row;
  });
  const herb = source('采集', 'field', ['ore'], 'renewable');
  herb.details.repeat = '休息后再来';
  const catalog = open([...tombs, herb]);
  assert.deepEqual(catalog.mausoleums(), [{id: 'tomb', items: ['helm', 'coat']}]);
  assert.equal(catalog.choices('ore')[0].recordId, null);
  assert.deepEqual(catalog.claimIds(), []);
  for (const name of ['helm', 'coat'])
    assert.equal(catalog.choicePage(name, {}, 0, 1, {excludeClaims: new Set(['tomb'])}).total, 0);
  const grouped = open([...tombs, source('事件奖励', 'boss', ['helm'])]);
  assert.equal(grouped.choicePage('helm', {}, 0, 1).rows[0].recordId, 'tomb');
  const usedMausoleums = new Set(['tomb']);
  assert.equal(grouped.choicePage('helm', {}, 1, 1, {usedMausoleums}).rows[0].recordId, 'tomb');
  delete tombs[0].sites[0].mausoleumId;
  assert.throws(() => open(tombs), /mausoleum/);
});

test('two forms of the same shared pickup retain an independent extra reward', () => {
  const forms = [source('固定拾取', 'city', ['helm']), source('固定拾取', 'ash', ['helm', 'coat'])];
  for (const row of forms) row.details.rewards[0].sharedId = 'shared:10';
  const catalog = open(forms);
  assert.deepEqual(catalog.choices('helm').map(row => row.recordId), ['shared:10', 'shared:10']);
  assert.notEqual(catalog.choices('coat')[0].recordId, 'shared:10');
});

test('round up craft batches and count only materials and required containers', () => {
  const recipe = source('制作', 'pot', ['helm']);
  recipe.details.rewards[0].quantity = 5;
  recipe.details.needs = [{...reward('ore'), quantity: 2, role: 'material'},
    {...reward('tool'), role: 'tool'}, {...reward('coat'), role: 'container'}];
  const owned = Object.freeze({ore: 2, coat: 2});
  const plan = craftPlan(recipe, 6, owned);
  assert.equal(plan.produced, 10);
  assert.equal(plan.batches, 2);
  assert.deepEqual(plan.materials.map(r => r.missing), [2, 0]);
  assert.equal(craftPlan(recipe, 6).materials[0].missing, 4);
  for (const n of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER]) assert.throws(() => craftPlan(recipe, n));
  assert.throws(() => craftPlan(recipe, 1, {ore: -1}));
});

test('starting arrows share an item identifier but occupy separate slots', () => {
  const starter = source('初始装备', 'bow', ['ore']);
  starter.sites = [];
  starter.taskClaimId = 'bow';
  const slots = ['普通箭', '火箭'].map((name, i) => ({name, itemId: 'ore', quantity: i ? 10 : 20,
    className: '武士', slot: i ? '备用箭袋' : '箭袋'}));
  starter.details.rewards = slots;
  starter.details.initialSlots = slots;
  const catalog = open([starter, source('商店购买', 'shop', ['ore'])], {startingClasses: ['武士']});
  assert.equal(catalog.sources('ore')[0].sourceId, 'shop');
  assert.deepEqual(catalog.startingKit().classes[0].rows.map(r => r.quantity), [20, 10]);
  assert.equal(recordId(starter, 'ore'), 'bow');
  assert.throws(() => open([starter]), /initialSlots/);
});

test('old loadouts use menu keys across reordered classes, repeated weapons and gifts', () => {
  const starter = source('初始装备', 'start', ['helm', 'coat', 'ore']);
  starter.sites = [];
  starter.taskClaimId = 'start';
  const slot = (menu, className, key, name) => ({menu, className, slot: key, ...reward(name)});
  const slots = [slot(2006, '武士', '右手', 'helm'), slot(2001, '剑士', '右手', 'coat'),
    slot(2001, '剑士', '左手', 'coat'), slot(100306, null, '遗物', 'ore')];
  starter.details.initialSlots = slots;
  const read = () => open([starter], {startingClasses: ['剑士', '武士']}).startingKit();
  const kit = read();
  const choice = selectStartingKit(kit, {start: '2006', compare: '2001', gift: '100306'});
  assert.equal(choice.left.name, '武士');
  assert.deepEqual(choice.right.rows.map(r => r.slot), ['右手', '左手']);
  assert.equal(choice.keepsake.itemId, 'ore');
  assert.deepEqual(selectStartingKit(kit, {start: '武士', compare: '剑士', gift: 'ore'}), choice);
  for (const fields of [{gift: '100306'}, {start: '2006', compare: '武士'}, {start: '2006', gift: '100310'}])
    assert.equal(selectStartingKit(kit, fields), null);
  slots[3].menu = 2006;
  assert.throws(read, /Duplicate starting menu/);
  slots[2].menu = 2007;
  assert.throws(read, /Inconsistent starting slots/);
});

test('search, method filters, old locations and tasks point to the exact reward', () => {
  const fire = source('商店购买', 'shop', ['ore']);
  fire.details.rewards[0] = {...reward('ore'), name: '火箭', en: 'Fire Arrow'};
  const pickup = source('固定拾取', 'ground', ['ore']);
  const item = {...entry('ore'), aliases: ['火箭', 'Fire Arrow']};
  const c = open([pickup, fire], {items: [item]});
  const form = c.search('Fire Arrow').rows[0].form;
  assert.equal(form.name, '火箭');
  assert.equal(c.search('火箭', {method: '固定拾取'}).total, 0);
  assert.equal(c.choicePage('ore', {form: form.name}).total, 1);
  assert.equal(c.choicePage('ore').total, 2);
  assert.equal(c.atSite('ore', 'shop').todoId, form.todoId);
  assert.deepEqual(c.todoTarget(form.todoId), {itemId: 'ore', form: '火箭'});
  assert.deepEqual(c.todoTarget('ore'), {itemId: 'ore'});
  assert.equal(c.todoTarget('form:unknown'), undefined);
  const bad = c.resolve({itemId: 'ore', form: form.name, siteId: 'ground'});
  assert.equal(bad.state, 'missing');
  assert.deepEqual(bad.candidates.map(c => c.site.siteId), ['shop']);
});

test('reject missing conversion warnings and a mismatched ingredient source', () => {
  const swap = source('对话奖励', 'tower', ['helm']);
  swap.details.conversion = {inputItemId: 'coat', outputItemId: 'helm', rank: 5};
  swap.details.needs.push({...reward('coat'), role: 'quest', sourceIds: ['church']});
  const church = source('任务奖励', 'church', ['coat']);
  assert.throws(() => open([swap, church]), /conversion/);
  swap.details.warning = '转换会消耗原骨灰。';
  assert.throws(() => open([swap]), /details/);
  assert.equal(open([swap, church]).sources('helm')[0].details.conversion.rank, 5);
});
