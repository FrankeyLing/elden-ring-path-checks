// Keep capital bypasses separate from the original same-face step surveys.
// 王城外围的 115 条绕行路线更换了地形面，要与原地形面上的跨步分开核对。
export const bypasses = new Map();
for (const [origin, names] of [
  ['grace_altus_plateau_capital_outskirts_capital_rampart', [
    'walk-037dcd24e5b9c4', 'walk-0d8f817b89ac47', 'walk-1223700a7b0d38', 'walk-16698097b0f291',
    'walk-1865441128e12e', 'walk-1c2e72a9356526', 'walk-251ba03382e081', 'walk-29bb27a13f2cac',
    'walk-381df3448abf35', 'walk-3aa4f50a69835c', 'walk-4d89d67c36ca0f', 'walk-6ba07c7b7f1955',
    'walk-6bcef228ee9e25', 'walk-6dd2d490b848a3', 'walk-74f6d8966e1c80', 'walk-81d3d56518bccb',
    'walk-8ac2dc648fb4cc', 'walk-8f47d8b546f54e', 'walk-8f9aa37bad6ae8', 'walk-9e2a5004e621d6',
    'walk-a06a1b088f4df4', 'walk-a687ecb84aa775', 'walk-aa83658df93546', 'walk-abd8ba3cf9f549',
    'walk-ad4afcd937aa8a', 'walk-b2755abc158f6e', 'walk-bba994250ab7f7', 'walk-bd907aa476238e',
    'walk-c84f89102f0dac', 'walk-ca64920678f143', 'walk-cad9da0d275c34', 'walk-cb2b77f22c73f7',
    'walk-cc811ece63f07a', 'walk-d133b77912ca84', 'walk-d3bb90b563a154', 'walk-d720607c56143f',
    'walk-df5705ed279d91', 'walk-e5d1fe2d203c76',
  ]],
  ['grace_outer_wall_battleground', [
    'walk-029332a88d6e0b', 'walk-0522d393c55e86', 'walk-0b35a38296eb64', 'walk-0ea020c2e68ac1',
    'walk-0eb5f28129328d', 'walk-0ef17fec0c8b8a', 'walk-10179c61a9f4fa', 'walk-107d983ff9dae1',
    'walk-18606ef627a966', 'walk-1a054220b8f2e4', 'walk-209765bfab1280', 'walk-254f2e3e5ca6a1',
    'walk-257da6b05090de', 'walk-25bf5add9292a4', 'walk-26518b6b64ce23', 'walk-2a493635130d68',
    'walk-2b628a21de6edf', 'walk-2c9e97eb32da55', 'walk-2f7183b8d04695', 'walk-3363a38dd1eaf7',
    'walk-3a56c94196a056', 'walk-4053248e052026', 'walk-423a3df0e405bb', 'walk-45e0c9e2c92dca',
    'walk-4a3504c0f6729c', 'walk-4b261a81171cd6', 'walk-4b6ae3591ac5f5', 'walk-4f671ed46c5451',
    'walk-5534244fcc573b', 'walk-5891859f208fbb', 'walk-5974166d5b0d81', 'walk-5a43d3477f5d55',
    'walk-5ba6b43b925adb', 'walk-5cb1ffd4e45b6b', 'walk-6e5696e6afc9d9', 'walk-6e6bff9bfc1482',
    'walk-706cf408608519', 'walk-7191bf528f1a15', 'walk-74583592ec5aaf', 'walk-753b6e1b0d8c06',
    'walk-797738daf38368', 'walk-818edd0543e7fe', 'walk-82c7a81d651721', 'walk-89331d5426e633',
    'walk-8deb1c728631ca', 'walk-90d18d8488ce7f', 'walk-93678e0a7f0d72', 'walk-94aae635f18ae4',
    'walk-97e3e4d762a293', 'walk-a737b578298ccd', 'walk-a781b2d4e2a31d', 'walk-aafbb72cc05961',
    'walk-ad4241cf62a31d', 'walk-ae35ffec05425d', 'walk-aeaa66b84bbe38', 'walk-b465076ee1c468',
    'walk-b6478f0a5e1279', 'walk-b67230d849270c', 'walk-b93b5e7fffc7d4', 'walk-bcdff9775b479f',
    'walk-c5d677bbf5aa77', 'walk-c607a3ffb28e87', 'walk-cb08e0848bbdef', 'walk-cb3a1a268b9cf3',
    'walk-cf47cc45c9d7ee', 'walk-cf5de34777cc55', 'walk-d5cecd48b719ef', 'walk-d89134881a5b8a',
    'walk-dd9486aecec329', 'walk-e05d8c6c83b5f9', 'walk-e171cbc62ef4a3', 'walk-e1bb58f01ee70f',
    'walk-e1fa31115d6cba', 'walk-e7d8876f44ba60', 'walk-e8526e02ef4c5e', 'walk-f8b862b5ee42c0',
    'walk-fe62bb4578aae3',
  ]],
]) {
  for (const id of names) bypasses.set(id, origin);
}
