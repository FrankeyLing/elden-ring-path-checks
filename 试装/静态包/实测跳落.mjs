// A group shares one measured jump. Its individual trails retain their original starting points.
// 每组路线共用一次实测跳跃，每条路线都保留原来的起点。
export const measuredDescents = new Map();

for (const id of [
  'walk-0acde1b2594fe6', 'walk-11f3b5eaa1cf78', 'walk-1b76149e748d5c', 'walk-23a7b256979219',
  'walk-25c143d93604da', 'walk-2dd32efa3e2456', 'walk-2f8cc96020bb0b', 'walk-44c872068c701f',
  'walk-51cdd091ddbc48', 'walk-58a6ab620f319e', 'walk-5c8a9c885717e9', 'walk-64328e0481c276',
  'walk-7220d18a143168', 'walk-743d85b366bafe', 'walk-76e571811f7d46', 'walk-8bd8d3838b68b6',
  'walk-9136bfdb5d0beb', 'walk-9163e52742f3a2', 'walk-947edfdeabda2e', 'walk-bfa53692b51c5f',
  'walk-c1df6118842c69', 'walk-c6beac7ce5682a', 'walk-ceffcc4f85dda0', 'walk-d60bd679f2a919',
  'walk-e3fe39148a0192', 'walk-e77d5f338cb35e',
]) measuredDescents.set(id, {
  origin: 'grace_liurnia_of_the_lakes_main_stillwater_cave',
  tile: 'm31_04_00_00',
  original: [295, 785],
  priorReverse: true,
  edge: 4497,
  opposite: 4686,
  terrain: '30cb181863b29ed420b629435f0eecbc216752aeae4c54e2bb1649bdef2b53d7',
  from: [-7.0224, 217.9061, -83.3336],
  to: [-10.9177, 215.4401, -84.839],
  detail: '在亮线尽头面向西偏南，先看清低约 2.5 米的落脚处。退后约 2 米助跑，向前跳约 4.2 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

for (const id of [
  'walk-12224ca11f1fba', 'walk-1ebe030e0b833d', 'walk-205ddef43c55b1', 'walk-634cb6323b46a3',
  'walk-89f350c4e2ac81', 'walk-b3456b2540ad98', 'walk-ea5398f3af1963', 'walk-ec6323d18f5b02',
]) measuredDescents.set(id, {
  origin: 'grace_ancestral_woods',
  tile: 'm12_02_00_00',
  original: [10074, 11701],
  priorReverse: true,
  edge: 10428,
  opposite: 10432,
  terrain: 'dacf0405c987eef65a8f7cfee4291cc497c7497a2a7ab44be66a42cc260998fc',
  from: [1060.5564, -611.0017, 1466.576],
  to: [1062.3502, -612.6878, 1466.1764],
  detail: '在亮线尽头面向东偏南，先看清低约 1.7 米的落脚处。退后约 2 米助跑，向前跳约 1.8 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

for (const id of [
  'walk-00b4b66288a100', 'walk-017ee845c312e6', 'walk-03436c3cb9fcaf', 'walk-07e732751079b5',
  'walk-08a161e40c9494', 'walk-0a069c6353ded1', 'walk-1ad171d5a162fe', 'walk-21a33718c5abee',
  'walk-24ff13e655a45b', 'walk-2e6128178aff26', 'walk-32c3b8c5a6898d', 'walk-361f4d8b4a49e2',
  'walk-37a0697021b56d', 'walk-40352a17bd65c0', 'walk-40568500f10df7', 'walk-4276f88b992bd9',
  'walk-57578b0f05dd67', 'walk-57c3fc57445e2c', 'walk-670d25fb5ad201', 'walk-6d0633fd908588',
  'walk-6f4b46a154feb9', 'walk-71c5d39bd6732b', 'walk-78031e3f29fc06', 'walk-796917f382e890',
  'walk-7b274a2ff6d0e0', 'walk-8fc3571469e895', 'walk-98fdcdf853a610', 'walk-9f5204b1ac194c',
  'walk-a00b8d40b9834f', 'walk-a375c528ffda82', 'walk-ad100769bc688e', 'walk-ae881707c8bad3',
  'walk-bfc70df2b6183b', 'walk-c92f724abd0c49', 'walk-d634d90f86408e', 'walk-da0f76c806f8b2',
  'walk-dcdc3b7a91261b', 'walk-dfa0e58ea61995', 'walk-e677466685a367', 'walk-ecc57eac690b1e',
  'walk-eda91f818088d1', 'walk-f0ed327f87dcaa', 'walk-f8392ff04f2abc', 'walk-f8c7f938fa6864',
]) measuredDescents.set(id, {
  origin: 'grace_limgrave_main_seaside_ruins',
  tile: 'm60_43_38_00',
  original: [6476, 11499],
  priorReverse: true,
  edge: 49082,
  opposite: 53238,
  terrain: '059241262269d51f88bb5061e760aea1463504f2d87d7869bd2d0ec511000b83',
  from: [11232.33, 67.188, 9735.509],
  to: [11233.5962, 64.655, 9736.024],
  detail: '在亮线尽头面向东偏北，先看清低约 2.5 米的落脚处。退后约 2 米助跑，向前跳约 1.4 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

for (const id of [
  'walk-6e46b3bbac392a', 'walk-84c5fa7d992d76', 'walk-9c4f71e959c822', 'walk-a21fac7a3847b6',
]) measuredDescents.set(id, {
  origin: 'grace_mistwood_outskirts',
  tile: 'm60_44_38_00',
  original: [10856, 5858],
  priorReverse: true,
  edge: 60836,
  opposite: 62719,
  terrain: '18bee71c0b511fc4fc592836663ca8b5b8b673b51d31d7f65731d0ba06d6edb3',
  from: [11416.353, 63.3599, 9765.306],
  to: [11419.02, 60.0211, 9768.05],
  detail: '在亮线尽头面向东北，先看清低约 3.3 米的落脚处。退后约 2 米助跑，向前跳约 3.8 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

for (const id of [
  'walk-00e7cce2dfb958', 'walk-0881f312528bd5', 'walk-b6d5e7dab97856',
]) measuredDescents.set(id, {
  origin: 'grace_limgrave_main_agheel_lake_north',
  tile: 'm60_43_37_00',
  original: [2803, 3710],
  priorReverse: false,
  edge: 39382,
  opposite: 38489,
  terrain: 'ecafcf5e30c120aaa2329887a830287e20ce51e04080dd8e6659398f8116d508',
  from: [11110.611, 74.1845, 9478.634],
  to: [11107.6301, 65.4623, 9478.6225],
  detail: '在亮线尽头面向西，先看清低约 8.7 米的落脚处。退后约 2 米助跑，向前跳约 3.0 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

for (const id of [
  'walk-4b29de51d7fefe', 'walk-f0964c97fffa98',
]) measuredDescents.set(id, {
  origin: 'grace_castle_front',
  tile: 'm61_47_45_00',
  original: [5038, 15587],
  priorReverse: true,
  edge: 69969,
  opposite: 69122,
  terrain: '3ee4f19b8283dc7dc42894669ecd61ebe925b856a78ac9b48332f61b60432775',
  from: [12080.051, 325.2134, 11568.495],
  to: [12076.3759, 324.7995, 11568.5867],
  detail: '在亮线尽头面向西，先看清低约 0.4 米的落脚处。退后约 2 米助跑，向前跳约 3.7 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

// Keep the original roster separate from the remeasured tiles of the second landscape.
// 保留原始名册，另行核对第二种地貌下重测的地块。
export const originalDescents = new Set(measuredDescents.keys());

for (const id of [
  'walk-09960fd4a74897', 'walk-09a1e13a35cc8a', 'walk-3d1c6d08685d16', 'walk-f1ddf22eff0a9f',
]) measuredDescents.set(id, {
  origin: 'grace_mistwood_outskirts',
  tile: 'm60_44_38_10',
  original: [10856, 5858],
  priorReverse: true,
  edge: 60836,
  opposite: 62719,
  terrain: 'af766ea7b9c5808ffaf7948f0e00613b16dfaf5e1936d11967c67aaa0a98e3aa',
  from: [11416.353, 63.3599, 9765.306],
  to: [11419.02, 60.0211, 9768.05],
  detail: '在亮线尽头面向东北，先看清低约 3.3 米的落脚处。退后约 2 米助跑，向前跳约 3.8 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

for (const id of [
  'walk-09d80e87069acf', 'walk-c1bbf535cf1460',
]) measuredDescents.set(id, {
  origin: 'grace_castle_front',
  tile: 'm61_47_45_10',
  original: [5038, 15587],
  priorReverse: true,
  edge: 69969,
  opposite: 69122,
  terrain: '16afc7a92e1ab231495f3347c4d70852917692e9b61abee26200bed85fb372d0',
  from: [12080.051, 325.2134, 11568.495],
  to: [12076.3759, 324.7995, 11568.5867],
  detail: '在亮线尽头面向西，先看清低约 0.4 米的落脚处。退后约 2 米助跑，向前跳约 3.7 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

// Identical landmarks can stand on different terrain. Keep each crossing tied to its own anchors.
// 同一岩沿在两期地形上各有一套站位，逐期绑定，避免跨期接线。
export const mistwoodDescents = new Map();

for (const id of [
  'walk-1bd5a91f9e37a1', 'walk-261a92d4cd57bf', 'walk-313cc7208428db', 'walk-4cf3a34774c70c',
  'walk-6c2f8180d4241e', 'walk-7c796398fc5ac8', 'walk-82773dc2f6bca5', 'walk-8e5d93b58a299d',
  'walk-ac9b0ea6079dfe', 'walk-cb0ece249c9722', 'walk-cebf8bae9bcbeb', 'walk-e84321c3a760e5',
  'walk-eb43eb7edfa3df', 'walk-f6b91529833590', 'walk-fba1b5c8c85ae4',
]) mistwoodDescents.set(id, {
  origin: 'grace_mistwood_outskirts',
  rise: -12.9618,
  tile: 'm60_44_38_10',
  original: [6404, 10394],
  priorReverse: false,
  edge: 62503,
  opposite: 62508,
  terrain: 'af766ea7b9c5808ffaf7948f0e00613b16dfaf5e1936d11967c67aaa0a98e3aa',
  anchors: ['e88b80a7ab30933dd9409de1', '26a6e06c137a7281472d0cf2'],
  from: [11503.8381, 71.9976, 9900.791],
  to: [11504.824, 59.0358, 9895.8306],
  detail: '走到岩沿，面向南找到下方约 13.0 米的岩台。退后约 2 米助跑，向前跳约 5.1 米。',
  cue: '此处只能向下跳。请先确认落点，再从岩沿起跳。',
});

for (const id of [
  'walk-0a1e6e1d5ddee5', 'walk-10e4ed74def130', 'walk-1a31fa43d736e1', 'walk-4691a4d6dd3de3',
  'walk-509817e73be2d5', 'walk-64ab28caceba76', 'walk-6a4006644f4b87', 'walk-80d09c10bb4a54',
  'walk-82622a45ae2fec', 'walk-a650ed4aa930ec', 'walk-c2729df990864f', 'walk-c9efe2d6f586e9',
  'walk-d7e12d1225dcc8', 'walk-f50cec8866d252', 'walk-fbcb36eeaa7483',
]) mistwoodDescents.set(id, {
  origin: 'grace_mistwood_outskirts',
  rise: -12.9618,
  tile: 'm60_44_38_00',
  original: [6404, 10394],
  priorReverse: false,
  edge: 62503,
  opposite: 62508,
  terrain: '18bee71c0b511fc4fc592836663ca8b5b8b673b51d31d7f65731d0ba06d6edb3',
  anchors: ['aa1a208646b93f4b50d0fcec', '7d2d59bb4211d9384df8f4ff'],
  from: [11503.8381, 71.9976, 9900.791],
  to: [11504.824, 59.0358, 9895.8306],
  detail: '走到岩沿，面向南找到下方约 13.0 米的岩台。退后约 2 米助跑，向前跳约 5.1 米。',
  cue: '此处只能向下跳。请先确认落点，再从岩沿起跳。',
});

// Each pickup below the glade uses the same surveyed descent after the old path.
// 地坑下的取物点沿用同一条来路，再从已核对的岩沿向下跳。
export const gladeDescents = new Map();
for (const id of [
  'walk-0d6e33019e3523', 'walk-33dcb719cd3bc9', 'walk-34c56833ce34d3', 'walk-3f947c00c6cc1e',
  'walk-53eafa3b62af7d', 'walk-5b5eb1f6a2e6aa', 'walk-67dee24f286a97', 'walk-73384de49e6e29',
  'walk-8a958019d08ba6', 'walk-a8939bb4412878', 'walk-abf166162a1ec9', 'walk-ae1fbdf64858dd',
  'walk-b1c0798b58ce95', 'walk-c1628e582d8609', 'walk-ebb771d46e4915', 'walk-f576f603545fe0',
]) gladeDescents.set(id, {
  origin: 'grace_limgrave_weeping_peninsula_beside_the_crater_pocked_glade',
  tile: 'm60_45_34_00',
  original: [2384, 4784],
  rise: -10.5688,
  priorReverse: false,
  edge: 23439,
  opposite: 23440,
  terrain: '4e016c48525039ef3fe661d4a3438bdf0fbc2938f16232ed21e1b3421a084af8',
  anchors: ['7f4b07c69584f5bd5a436880', 'f60e3b6ba6d1682ad7970fa0'],
  from: [11649.75, 76.7771, 8714.1743],
  to: [11650.262, 66.2083, 8710.527],
  detail: '走到岩沿，面向南找到下方约 10.6 米的岩台。退后约 2 米助跑，向前跳约 3.7 米。',
  cue: '此处只能向下跳。请先确认落点，再从岩沿起跳。',
});

// Preserve the original bidirectional preview and allow only the surveyed descent.
// 复核旧版的双向预览，实际通行只允许沿测过的岩沿下跳。
export const gelmirDescents = new Map();
for (const id of [
  'walk-016734c1774985', 'walk-0fb92dff8c7dbe', 'walk-15e0a06773d954', 'walk-51c32b89b230a5',
  'walk-5e091bf6d3406c', 'walk-6d1afd77d81a89', 'walk-ae161902705eb8', 'walk-b2fc3143d53f04',
  'walk-b447e9aa80ca2a', 'walk-b723015018355b', 'walk-c7c171893e7cd7', 'walk-ff546cbb1dc4eb',
]) gelmirDescents.set(id, {
  origin: 'grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite',
  tile: 'm60_37_54_00',
  original: [13610, 219],
  rise: -2.6673,
  priorReverse: true,
  edge: 68326,
  opposite: 64431,
  terrain: '3abe3fff3b457cee826e9e5a0f91c3a9f583ea1cdff920841e3362bb8ee504ae',
  anchors: ['14fe7aadba3083186d1cfeb0', '34097310597ef860f5cc2469'],
  from: [9679.5176, 903.7443, 13954.5775],
  to: [9683.5428, 901.077, 13952.8341],
  detail: '沿亮线走到岩沿，面向东偏南，找准下方约 2.7 米的岩台。退后约 2 米助跑，向前跳约 4.4 米。',
  cue: '这处落差只能下跳。跳偏可能坠落，请先看清岩台。助跑和落点已经过地形核对，尚未在游戏中实测。',
});

export const anchoredDescents = new Map([...mistwoodDescents, ...gladeDescents, ...gelmirDescents]);
