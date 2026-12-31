import assert from 'node:assert/strict';

export const maliketh = 'flag:13000800';

export function checkMalikethEncounter({restrictions: {gates, thresholds, oneWay}}) {
  const crossings = [['walk-7779e1435c4728', 8], ['walk-ca9608fb3e8111', 9]];
  for (const [id, a] of crossings) {
    assert(!oneWay.includes(id), id);
    assert.deepEqual(gates[id], [maliketh], id);
    assert.deepEqual(thresholds[id], [[maliketh, a, a + 1], [maliketh, a + 1, a]], id);
  }
  // The bridge approach still permits entering the encounter before the grace appears.
  // 玩家可以在黑剑赐福出现前沿大桥进场挑战。
  const challenge = 'walk-0341ca1bae9775';
  assert.equal(gates[challenge], undefined, challenge);
  assert.deepEqual(thresholds[challenge], [[maliketh, 30, 29]], challenge);
  return crossings.map(([id]) => id);
}
