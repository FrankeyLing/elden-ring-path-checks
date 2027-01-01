import assert from 'node:assert/strict';

export const charoDescent = 'grace-f0efdcda27f758';
const origin = 'grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave';
const end = 'grace_gravesite_plain_cerulean_coast_finger_ruins_of_rhia';

export const charoMovement = {
  floor: 'm61', continuousRelief: true, verifyGuide: checkCharoSteps,
  steps: [
    ['stone_steps', [-25800, -129103, -76480], /下马.*南偏西跳约 8\.1 米.*低约 12\.9 米.*岩台/],
    ['stone_steps', [31045, -108696, -49239], /岩台东端.*东南跳约 5\.8 米.*低约 10\.9 米.*斜坡/],
  ],
};

export function checkCharoDescent({routes, pairs, restrictions, notices, crater, alternatives}) {
  const id = charoDescent;
  assert.deepEqual(routes[id], [origin, end, 961, 94]);
  assert.equal(pairs[origin]?.[end], id);
  assert.notEqual(pairs[end]?.[origin], id);
  assert.match(notices[id], /下马.*岩台.*向东.*第二个起跳点.*跳偏可能摔死.*无法原路返回.*尚未实走/);
  for (const field of ['gates', 'returns', 'returnVia', 'thresholds', 'terrain', 'sharedPaths']) {
    assert(!Object.hasOwn(restrictions[field], id), field);
  }
  assert(!restrictions.oneWay.includes(id));
  assert(!Object.hasOwn(crater, id) && !Object.hasOwn(alternatives, id));
}

export function checkCharoSteps({id, origin: start, guide, parts, receipt}) {
  assert.equal(id, charoDescent);
  assert.equal(start, origin);
  assert.deepEqual([guide.length, guide.relief, guide.steps.length], [961, 94, 35]);
  assert.deepEqual(parts.map(part => part.points.length), [42, 2, 69]);
  assert.deepEqual(guide.labels.slice(9, 13), ['墓地南侧崖沿', '崖壁中段的岩台', '岩台东端', '崖脚斜坡']);
  assert.deepEqual(guide.steps.flatMap((step, i) => step.at(-1) === '衔接' ? [i] : []), [9, 11]);
  // The landing and the next takeoff span a walk along the shelf. Keep both ends in the guide.
  // 第一次落地后要沿岩台走到第二个起跳点，指引须分别保留两处标记。
  const jumps = [
    [[12446.05, 77.9878, 9810.91], [12443.47, 65.0775, 9803.262]],
    [[12452.47, 60.1243, 9804.284], [12455.5745, 49.2547, 9799.3601]],
  ];
  assert.equal(receipt.gaps.length, jumps.length);
  for (const [i, [takeoff, landing]] of jumps.entries()) {
    const gap = receipt.gaps[i], step = guide.steps[9 + i * 2];
    assert.deepEqual(step.slice(0, 2), [i, parts[i].points.length - 1]);
    assert.deepEqual(parts[i].points.at(-1), takeoff);
    assert.deepEqual(gap.footholds, [landing]);
    assert.deepEqual(parts[i + 1].points[0], landing);
    assert.equal(gap.reason, 'stone_steps');
    assert.equal(step[4], gap.detail);
    assert.match(step[4], charoMovement.steps[i][2]);
    assert.match(step[6], /跳偏可能摔死.*无法原路返回/);
  }
  const shelf = guide.steps[10];
  assert.deepEqual(shelf.slice(0, 2), [1, 0]);
  assert.match(shelf[4], /向东走约 10 米.*下降约 5 米/);
  assert.match(shelf[5], /岩台东端.*东南/);
  assert.deepEqual(guide.steps[12].slice(0, 2), [2, 0]);
  assert.equal(guide.steps.at(-1)[3], '抵达利亚指头遗迹');
}
