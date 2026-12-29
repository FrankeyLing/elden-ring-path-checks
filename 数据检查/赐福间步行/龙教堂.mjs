import assert from 'node:assert/strict';
import {readTrack} from '@elden-ring-path/program/journey';

export const lift = 'grace_farum_dragon_temple_lift', roof = 'grace_farum_dragon_temple_rooftop';
const altar = 'grace_dragon_temple_altar', descent = 'grace-6d13a028d1d620';
const seal = 'flag:13000570', fog = 'session:solo-play', required = [seal, fog];

export async function checkDragonTemple({edition, book, trip, fulfilled, readTraces}) {
  assert.equal(book.pairs[lift][roof], descent);
  assert.equal(book.pairs[roof]?.[lift], undefined);
  assert.equal(book.restrictions.returns[descent], undefined);
  assert.deepEqual(book.restrictions.gates[descent], required);
  // A permanent seal and a temporary multiplayer barrier have independent state.
  // 入口封印记入本周目。联机雾墙只在本次行程确认，分别核对两项条件的四种组合。
  const scenarios = readTraces ? [[], [seal], [fog], required].map(keys => new Set(keys)) : [fulfilled];
  for (const flags of scenarios) {
    const missing = required.filter(key => !flags.has(key));
    const walk = missing.length ? trip(lift, roof, 'locked', undefined, flags) : trip(lift, roof, 'available', 334, flags);
    assert.deepEqual(walk.gates, missing.length ? missing : required);
    if (!missing.length) assert.deepEqual(walk.legs.map(leg => leg.id), [descent]);
    trip(roof, lift, 'unlisted', undefined, flags);
  }
  if (!readTraces) return;
  assert.match(book.notices[descent], /结束多人联机.*两把石剑钥匙.*升降机下行.*单向落差.*尚未实走/);
  assert.deepEqual(book.routes[descent], [lift, roof, 334, 91]);
  const {trace, evidence} = await readTrack(edition, descent, lift);
  assert.equal(trace.guide.length, 334);
  assert.equal(trace.guide.relief, 91);
  assert.equal(trace.guide.steps.length, 26);
  assert.equal(trace.guide.labels.at(-1), '龙教堂（屋顶）');
  assert(!evidence.canDepart && evidence.parts.every(p => !p.reverse && p.floor === 'm13_00_00_00'));
  assert(evidence.links.every(l => l.forward && !l.reverse && l.meters === 0));
  assert.deepEqual(evidence.links.map(l => l.kind),
    ['event_lift', ...Array(4).fill('native_transfer'), ...Array(4).fill('stone_steps')]);
  assert.deepEqual(evidence.links.map(l => l.rise),
    [-49, -1.7175, -2.217, -1.4388, -4.2153, .5223, 1.0418, -5.6623, -1.3129]);
  const steps = trace.guide.steps;
  assert.deepEqual(steps.filter(row => row[7] === '衔接').map(row => row[4]), trace.receipt.gaps.map(g => g.detail));
  assert.equal(steps[1][3], '乘升降机下行');
  assert.match(steps[1][4], /拉杆.*停稳.*下行约 49 米/);
  assert.match(steps[21][4], /低约 5\.7 米的斜屋面/);
  assert.match(steps[23][4], /低约 1\.3 米的屋顶/);

  // After the lower corridor the walk uses the same eight spans as the route from the altar.
  // 走出下层走廊后，路线与从祭坛出发的原有路线共用最后八段实线及其衔接动作。
  const existing = book.pairs[altar][roof];
  assert.equal(existing, 'grace-2dec7740edfc10');
  assert.deepEqual(book.restrictions.gates[existing], ['flag:13000850']);
  const prior = await readTrack(edition, existing, altar);
  assert.deepEqual(trace.parts.slice(2), prior.trace.parts.slice(-8));
  assert.deepEqual(evidence.links.slice(1), prior.evidence.links.slice(-8));
}
