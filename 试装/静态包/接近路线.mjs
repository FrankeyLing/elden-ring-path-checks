// Keep the measured ends of each direction separate from the route generator.
// 按方向保存两端的测量值，独立于路线生成器。
const retired = new Set([
  'walk-2476c7635475ce',
  'walk-4b07f31f7be04f',
  'walk-4c2b94238e7bee',
  'walk-6b349dc6f76061',
  'walk-89b8f7f3e024d2',
  'walk-a1247e53a88a2c',
  'walk-b239c26b402835',
]);

const additions = [
  ['walk-03344c154e1662', {
    from: 'grace_shadow_keep_scaduview_hinterland',
    sha256: '9828d6e9085f5b750d083ee4d7d4a08f2ef6a5c2f300acb143643ed8762e8deb',
    proof: 'a828b0e705f8d562edfd54cc84e76ee9b4ba5378adceda6a156e74b995b33724',
  }],
  ['walk-0ec0428d06f69c', {
    from: 'grace_whiteridge_road',
    sha256: '82f0105e0b6a9c7e08b920ad880640698046f9817dd78c538da8a19ded637973',
    proof: 'ff3c458b2ad04f96080d324073106b26b3575cf321a462412cb25824fac5e8f3',
  }],
  ['walk-1aa2431ce31592', {
    from: 'grace_shadow_keep_sunken_chapel',
    sha256: '5b3ee1d4382349e8cc8b70912110b18a3d3d830cbb54b2b4a4752e4f6768c820',
    proof: '452e2a459d7c562dd58513cc746900e052c216a4071b1d3e5970a030b8d99f56',
  }],
  ['walk-253fc552c4cb08', {
    from: 'grace_capital_outskirts_sealed_tunnel',
    sha256: '7aa52edf6c575557f19ff461c7ba1bd2477f32b90df160d034c87ba71ba4ba9c',
    proof: '2d263a503e1cf08ccfcc47f9be16d4e22664cc2763cdc62de1b571ae98da2f5d',
  }],
  ['walk-290332d1c07dd7', {
    from: 'grace_church_of_plague',
    sha256: '93c5b663a3b1d7abb222051752de53220a09641aa334592c185ba2367aeeb045',
    proof: '6b03f445d2b23fe5a52b4825e00d79cc67a5a71fc955688d7ba31cca45ae9f6d',
  }],
  ['walk-332bc35225f0e4', {
    from: 'grace_gravesite_plain_main_dragon_s_pit_terminus',
    sha256: '56b92737ba491a42919297eaeec76bbdd429a5d35da4021bb7fb38af0d78fc43',
    proof: '1d83b4b026e05041120b1624962b38d0bae23bdecd33d43601f4e11fb0ded681',
  }],
  ['walk-335e9865e8add2', {
    from: 'grace_gravesite_plain_foot_of_the_jagged_peak_foot_of_the_jagged_peak',
    sha256: '1649ad00991c9fedb36d3bb10593c4d55c180213c6254c02585686b984202038',
    proof: '436982e6ce3c93f6e6c741cf93a8a4ee0fdd7f7aeb1880d039c0bcdbf2c15439',
  }],
  ['walk-441ce915e14fa0', {
    from: 'grace_deeproot_depths_main_great_waterfall_crest',
    sha256: 'b07cd89873e10dfc73fbc940211b5a425084677ef286474ff52766d94d36d3dd',
    proof: '116a795a7b223f48e88ddbbe0c780f6c2e502b31db1d8af785a96a12ea4b169b',
  }],
  ['walk-4c424a3f7b0976', {
    from: 'grace_gravesite_plain_foot_of_the_jagged_peak_grand_altar_of_dragon_communion',
    sha256: 'a96a3e1df29c1153859efe1ef1343b30eb4310a5e8e25a3cc5c121e1a680b6b9',
    proof: '7f70cc276417475da95272274711c4793fca2f0d1cbcd52308706dbaf55cd234',
  }],
  ['walk-5865b00423a021', {
    from: 'grace_liurnia_of_the_lakes_main_liurnia_tower_bridge',
    sha256: '798bf16172ad8d55e5e78ed9e274bbda07ed2df0337c846708b73647f97700b1',
    proof: 'e7bbf286106cdc45b7aea094ffef3cc256a3f2dbb342273ff5379f0421c6e3bf',
  }],
  ['walk-5e29117e9966c0', {
    from: 'grace_scadu_altus_moorth_ruins',
    sha256: '64084f635fd58b83ee7b1feec4fac1ca202d74029c355d00f1de1c6cbf8129fd',
    proof: '3f0a6d280ed6349dd78d772df9a7428fa6da154c4e766a7284330348027ab50c',
  }],
  ['walk-74cab32cef0ae2', {
    from: 'grace_scadu_altus_church_district_highroad',
    sha256: '8c4087813ecc0ec06d6ccc59db8625357e2f78c46e57a3c938a636f178e15241',
    proof: '5a5b23a88db26981795653fa24ded6c0b1e67d20b91411426b329e4c9c3d8027',
  }],
  ['walk-79a890418d69de', {
    from: 'grace_caelid_greyoll_s_dragonbarrow_dragonbarrow_west',
    sha256: '530fc85a96dd341555478f7e26847c546b7cf72a03f60e9fd739ca1336d1b7f3',
    proof: '468d5ea3f82d3639befd6d7249b4a7edfa273fabba134454921656a5e0d2fd21',
  }],
  ['walk-7b91f3a70a3232', {
    from: 'grace_castle_front',
    sha256: '6aefd232ef58ed17bba7e48f37a08d232e47f8b2b4fb5953bd22fe636b3381e2',
    proof: '90555a1b87635befdde2252515971fcdcc2896d3171fc8198d5970c9a7b4ba5f',
  }],
  ['walk-8a5d1e72fa02e5', {
    from: 'grace_mountaintops_of_the_giants_ancient_snow_valley_ruins',
    sha256: 'e0cedd73baf50c8cd5875d1382df447a2d4b692a9c595864a0cd9623990fa715',
    proof: '417f42f1cd0268f8834a83eafb834feaadf51ac6c53926a01a0ff1084badba68',
  }],
  ['walk-8f2ae9e5881194', {
    from: 'grace_gravesite_plain_main_dragon_s_pit',
    sha256: 'c521958e3c82c3ad40195e23b2ac127dab305b2c76c79218c679750e156b4f0a',
    proof: 'c12a16136cafe5052d5b1bde0737395a98ec9fd28ea873916825054c43d7cdd5',
  }],
  ['walk-990e6e1ddb0936', {
    from: 'grace_gravesite_plain_main_pillar_path_waypoint',
    sha256: 'a639db0b4b05ddfd58328d7b4515a98902735aca86629281152cf5548d9d38be',
    proof: '224a29db17b5e661d260e12a29076f1ba471aea00154240627d41a552ca7161a',
  }],
  ['walk-9dc1f247690435', {
    from: 'grace_altus_highway_junction',
    sha256: '85f32e5918d15359cdd476126e1d1045a8651b544fe6d4bd2c6ddc3d204e68be',
    proof: '2944fe6199d351749dcecdb3df879e467f232f3b51524e01ee6ed1e2c84e8cd9',
  }],
  ['walk-9e9cd58e7e4286', {
    from: 'grace_scadu_altus_bonny_village',
    sha256: 'c4eb194a758770b96bd5435fa63b5c53424d609c04104b6c45ed4b9b9386e6f2',
    proof: '84556d82e63f481afe307df0851d8516a4f9fa0352100dae38ab1289c502a9a2',
  }],
  ['walk-a3e229509ae338', {
    from: 'grace_liurnia_of_the_lakes_main_scenic_isle',
    sha256: '12f14dce5f8dd1987fd0f31a2664064b50caec4cb695d432724ae49dfde2bb8b',
    proof: '6c0c8ee07ff22442e0504344b95100b1a02290dce0973dfbc653dd64cd875ab6',
  }],
  ['walk-c21a1d6b1b0525', {
    from: 'grace_scadu_altus_moorth_ruins',
    sha256: '81c5bf42973fbb66cf75766b3905f8d965800b1faee4c51d5f3d33df2fed5673',
    proof: '65b5b5d7e97dbde281634c1a105e5a3d92c0c91c8405ded066d32274e998b955',
  }],
  ['walk-c4989c5fbfa3a1', {
    from: 'grace_church_of_plague',
    sha256: '7432e8dc640778d8ce0228f7ebcdbce62e8e38f81fb22dac876859d6034655b1',
    proof: '422849a9211272a068f7d863477410e0aebed72b64eea6574e401deba5832489',
  }],
  ['walk-c544762ef464e3', {
    from: 'grace_deeproot_depths',
    sha256: '190d6985bac2464381b219ed232e05ca1bf5571a246f162aefef88780c72ef60',
    proof: '0ae286f569ac6efd4c54af8378a8498076db7c23904585cd8ddfd0c58e05fbea',
  }],
  ['walk-c681350de7c4c1', {
    from: 'grace_mountaintops_of_the_giants_hidden_path_to_the_haligtree',
    sha256: 'b6d30f5fe589f4a593b45ceb101b8557412517f801c36866fb42b1702ec2c54f',
    proof: '9dd07fa84f0a473269c898bd2ceda0d5021ee24e3792c0a04059a99b1fa6ee99',
  }],
  ['walk-cd54235b9f1538', {
    from: 'grace_fort_faroth',
    sha256: '1b2e16d75082c034d8a240cb5f4668b922a0f8e44db5e36a9cfd38174d42a870',
    proof: 'a012274a87bd18b8778f8e3dff790da2f44cfbf0340a32696b6722b323c945ce',
  }],
  ['walk-deaf7a570c0d4a', {
    from: 'grace_limgrave_weeping_peninsula_south_of_the_lookout_tower',
    sha256: '7c21f61dc0b1d97962e01ec178d7256e493e4993d90e63868784017303d7382c',
    proof: '4c7e92ee611b6b2a779b412566813b4d7b14aab46cfb5bd5fc2035fdd9ebd0ba',
  }],
  ['walk-f5331ec96d91be', {
    from: 'grace_scadu_altus_main_moorth_highway_south',
    sha256: '0815ff4006eecd588bef3b025215fcac9d581e63eb8ed1e17cc3e2d3eafe3d63',
    proof: 'a2cb9a041d2855d77686aafe47019e50c02496c637ddee4919ca493ab8788417',
  }],
  ['walk-f7e5927912ab7f', {
    from: 'grace_gravesite_plain_main_ellac_river_cave',
    sha256: '6fafe81ff86b5eb762d697a4524501517c69f3581d2220a326f5b696c56f6072',
    proof: 'c9fa4de6a89f5df92743e446e594c2f019be38f4b8516c9b4f96b87e1295361e',
  }],
];

export function extendApproaches(previous) {
  return [...previous.filter(([id]) => !retired.has(id)), ...additions];
}
