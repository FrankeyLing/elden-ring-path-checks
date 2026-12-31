import assert from 'node:assert/strict';

export const loretta = 'flag:15000850';

// These paths share Loretta's entrance with twelve ladders. The destination grace
// appears only after victory, even though the encounter itself is accessible earlier.
// 这些路线与十二条乘梯路线共用罗蕾塔战场的入口。玩家可以进场挑战，但战胜她后才会出现大舞台赐福。
const crossings = [
  ['walk-60c7e0b7a2304c', 16], ['walk-6ad46c095831d6', 15], ['walk-764f03fdeae3ed', 15],
  ['walk-8ff0105e8f8de3', 16], ['walk-9b43eb82f11813', 17], ['walk-b7e33dabfc551b', 15],
  ['walk-ba6b90b6a54bb7', 15], ['walk-bb35da0f49b603', 17], ['walk-c5c04374653466', 18],
  ['walk-cbafb4ccea2b01', 16], ['walk-da4e64c5bdbdb5', 17], ['walk-e5d446defa738b', 16],
  ['walk-f186913ed261b4', 18],
];

export function checkPromenadeEncounter({restrictions: {gates, thresholds, oneWay}}) {
  for (const [id, a] of crossings) {
    assert(!oneWay.includes(id), id);
    assert.deepEqual(gates[id], [loretta], id);
    assert.deepEqual(thresholds[id], [[loretta, a, a + 1], [loretta, a + 1, a]], id);
  }
  const challenge = 'walk-eeb7b91fd3f7e5';
  assert.equal(gates[challenge], undefined, challenge);
  assert.deepEqual(thresholds[challenge], [[loretta, 59, 58]], challenge);
  return crossings.map(([id]) => id);
}
