import assert from 'node:assert/strict';

export const divinity = 'flag:20010800';

export function checkDivinityEncounter({restrictions: {gates, thresholds}}) {
  const entrance = 'walk-095c4b69aaea97', flag = divinity;
  // The charm gesture can be earned during the fight. Only the return crosses a sealed door.
  // 玩家能在战斗中取得魅惑动作，只有原路回到楼梯平台时才检查雾门。
  assert.equal(gates[entrance], undefined, entrance);
  assert.deepEqual(thresholds[entrance], [[flag, 4, 3]], entrance);
  const rewards = [
    ['walk-22975dce4cd0cb', 5], ['walk-5f898c9e1b5e31', 4],
    ['walk-ab22e65b757f87', 3], ['walk-dee24d2f0a8b3e', 5],
  ];
  const locked = rewards.map(([id]) => id);
  const guarded = records => Object.keys(records).filter(id => records[id].flat().includes(flag)).sort();
  assert.deepEqual(guarded(gates), locked);
  assert.deepEqual(guarded(thresholds), [entrance, ...locked]);
  for (const [route, end] of rewards) {
    const steps = [];
    for (let i = 0; i < end; i++) steps.push([flag, i, i + 1], [flag, i + 1, i]);
    assert.deepEqual(gates[route], [flag], route);
    assert.deepEqual(thresholds[route], steps, route);
  }
  return [entrance, ...locked];
}
