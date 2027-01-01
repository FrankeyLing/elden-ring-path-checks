import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {
  checkPickupOutlets, checkOutletAnchors, checkWheelLanding, checkWheelPickups, checkWheelReturns,
  checkPrefixReturns, checkPrefixPickups,
} from './取物岔口.mjs';
import {priorWalks, reviewApproaches, reviewLandings} from './中层步行.mjs';
import {checkTurnReturns, checkTurnPickups, checkViaductReturns, checkBowerReturns, checkWesternReturns, priorWestRoutes} from './分支接续.mjs';
import {checkDivinityEncounter} from './神之门.mjs';
import {extendApproaches} from './接近路线.mjs';
import {isDeepStrictEqual} from 'node:util';
import {digest} from '@elden-ring-path/program/release';
import {readTrack, trailStop} from '@elden-ring-path/program/journey';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';
import {withBellReview} from './孪生老妪.mjs';
import {withGrantReview} from './共享领取.mjs';
import {beluratSill, crystalSill, gaelSill, keepSill, originalPositions} from './地图校准.mjs';
import {checkTerrain} from './地形轮廓.mjs';
import {checkArcade} from './关卡拱廊.mjs';
import {checkMeasuredFloor} from './实测站位.mjs';
import {reviewPickupSites, verifyPickupProofs, checkPickupLanding, checkPickupChange, checkStopTrace, checkStairTrace} from './取物步行.mjs';
import {checkPipeOutlet, checkPipeReturns, outletRoute} from './管道取物.mjs';
import {ridgeDescent as gelmirRidge, ridgeMovement, checkRidge, checkRidgeApproaches} from './格密尔岩脊.mjs';
import {charoDescent as rhiaDescent, charoMovement, checkCharoDescent} from './卡罗墓地.mjs';
import {checkMineOutlet, checkMineReturns, cryptRoute, mineRoute} from './矿道返程.mjs';
import {checkBranch} from './城墙取物.mjs';
import {checkPromenadeEncounter} from './大舞台.mjs';
import {checkMalikethEncounter} from './黑剑.mjs';
import {checkCharoReturns, checkDetour, checkSluiceReturns, checkWestReturns} from './低处绕行.mjs';
import {checkMoatTrace} from './护城河步道.mjs';
import {checkGroundTrace} from './共用山坡.mjs';
import {checkGraceNotes, checkRewardNames} from './赐福与装备.mjs';
import {graceSchema, groupsScenes, hasFootholds, hasMixedRoutes, hasPassages, hasWaypoints, hasWyndhamSeal, hasRestoredGraces} from '../版本.mjs';
import {checkKeys} from '../../数据检查/首发目录/物品编号.mjs';
import {ashenBridge} from '../../数据检查/赐福间步行/龙墓洞窟.mjs';

// Only pin measurements and digests. A return journey has its own evidence and guide.
// 只登记测量值和摘要。返程使用独立核验的轨迹与指引。
function link(kind, rise, offsetY) {
  return {kind, forward: true, reverse: false, meters: 0, rise, ...(offsetY && {offsetY})};
}

// Each part lists the map, the number of points and the number of instructions.
// 路段依次记录地图、折线点数和指引步数。
const makar = ['grace-f2ac69fc634085', {
  from: 'grace_liurnia_of_the_lakes_ruin_strewn_precipice_magma_wyrm_makar',
  to: 'grace_altus_plateau_main_abandoned_coffin', meters: 122, relief: 10,
  sha256: 'ee3240a69bc1122cd83b1154e85f9728d765fe639b97434836aaf2e6e0694d65',
  parts: [['m39_20_00_00', 15, 3], ['m60_37_51_00', 18, 3]],
  links: [link('paired_lift', 125.0011, 165.6)],
  steps: [[0, 0], [0, 6], [0, 14], [1, 0], [1, 11], [1, 17]],
}];

const gate = 'grace_liurnia_of_the_lakes_main_main_caria_manor_gate';
const lower = 'grace_liurnia_of_the_lakes_main_manor_lower_level';
const upper = 'grace_liurnia_of_the_lakes_main_manor_upper_level';
const basin = 'grace_nokstella_waterfall_basin';
const city = 'grace_nokstella_eternal_city';
const river = 'grace_altus_plateau_mt_gelmir_seethewater_river';
const terminus = 'grace_altus_plateau_mt_gelmir_seethewater_terminus';
const crossings = [
  ['grace-00fea1a956e918', {
    from: gate, to: lower, meters: 285, relief: 34,
    sha256: '60e826c6e59cd6d3a7e2c8e023fa3547d9d6e232f9195ca94eb9c5a4271fd000',
    parts: [['m60_35_49_00', 4, 2], ['m60_35_50_00', 51, 11]], links: [link('map_edge', .0491)],
  }],
  ['grace-250fdfe2677814', {
    from: lower, to: gate, meters: 284, relief: 34,
    sha256: 'a73945388f1b5ad67bd51f9b9dc85863630b2a90c515e29451d8036958b9a27c',
    parts: [['m60_35_50_00', 50, 11], ['m60_35_49_00', 4, 2]], links: [link('map_edge', -.0491)],
  }],
  ['grace-3eb3604dfcde2e', {
    from: lower, to: upper, meters: 271, relief: 10,
    sha256: '6cc1b0bf9178f890c4cdada020c68b04d5e6305ce616a5e191cc750368c3fc46',
    parts: [['m60_35_50_00', 33, 10], ['m60_35_50_00', 8, 3]], links: [link('paired_lift', 47.2796)],
  }],
  ['grace-45c075e6b77edc', {
    from: upper, to: lower, meters: 272, relief: 11,
    sha256: '0972ef63aff1317d93c0d8ccfdf94d5a0a697fed8e7299f546f72d3adf556c68',
    parts: [['m60_35_50_00', 9, 3], ['m60_35_50_00', 28, 8]], links: [link('paired_lift', -47.2796)],
  }],
  ['grace-8b4c0e11e8b0a6', {
    from: basin, to: city, meters: 369, relief: 10,
    sha256: '44144ec5a359d2ae82896beddb782e53d6dc9fcbedb162d07756abf2c55827b7',
    parts: [['m12_01_00_00', 9, 3], ['m12_01_00_00', 51, 13]], links: [link('paired_lift', 112.0678)],
  }],
  ['grace-902ae18b5b8a51', {
    from: terminus, to: river, meters: 1086, relief: 24,
    sha256: 'f086b7dd68ed35e2cea6f4630721f32d882b7e0f98d3fb88454aae5a7221034b',
    parts: [['m60_35_53_00', 15, 6], ['m60_35_54_00', 65, 16], ['m60_37_53_00', 47, 15]],
    links: [link('map_edge', -.0117), link('map_edge', -.0044)],
  }],
  ['grace-9c65a524933dcd', {
    from: river, to: terminus, meters: 1085, relief: 24,
    sha256: 'd25d8f371f1f038baf948b21f9b3a34cb17ea47c753f42b2485354d170987509',
    parts: [['m60_37_52_00', 50, 15], ['m60_37_54_00', 66, 16], ['m60_35_53_00', 13, 5]],
    links: [link('map_edge', .0044), link('map_edge', .0117)],
  }],
  ['grace-b9331bf5ce710f', {
    from: city, to: basin, meters: 370, relief: 10,
    sha256: 'eb0af842f7e1d5fe4314223c2a2a71b51db4c39678c87b26e02e1dd6b2fd88dd',
    parts: [['m12_01_00_00', 56, 13], ['m12_01_00_00', 9, 3]], links: [link('paired_lift', -112.0678)],
  }],
];

const roads = [
  ['grace-0bde1f04f62574', {
    from: 'grace_land_of_the_tower_belurat_tower_settlement_small_private_altar', to: 'grace_belurat_tower_settlement',
    meters: 170, relief: 17, sha256: '2dcde03600dc1b5e2e95284ff9a7a6c737f260b489c3a7936e7eb7aee5bfdcbb',
    parts: [['m20_00_00_00', 29, 7]],
    links: [],
  }],
  ['grace-0be750aa618e13', {
    from: 'grace_belurat_tower_settlement', to: 'grace_land_of_the_tower_belurat_tower_settlement_small_private_altar',
    meters: 170, relief: 17, sha256: 'a610415e2ca410647ccd8bd7d4a7d81fcd353e2a9fe8c2b1053cd1735c1212cc',
    parts: [['m20_00_00_00', 29, 7]],
    links: [],
  }],
  ['grace-12f6c919a82cdf', {
    from: 'grace_castle_front', to: 'grace_shadow_realm_ruined_forge_lava_intake',
    meters: 477, relief: 44, sha256: '3dee0a7670aa1d946edd08ee9e8f9ab77756930e22be3ecd657ff24296db91e4',
    parts: [['m61_47_44_00', 54, 15], ['m42_00_00_00', 4, 2]],
    offset: [-12416, 0, -10880],
    links: [{kind: 'map_edge', forward: true, reverse: false, meters: 0, rise: 0.0005}],
  }],
  ['grace-17e3ea5d19f87f', {
    from: 'grace_mountaintops_of_the_giants_hidden_path_to_the_haligtree', to: 'grace_consecrated_snowfield',
    meters: 159, relief: 18, sha256: 'e71c5ca51c26ad1da35c12be229db945060a4b324e6c090ae622a81fded8d97b',
    parts: [['m30_20_00_00', 5, 2], ['m60_49_54_00', 19, 6]],
    offset: [12672, 0, 13952],
    links: [{kind: 'map_edge', forward: true, reverse: false, meters: 0, rise: -0.0003}],
  }],
  ['grace-51f4d9cfcde02f', {
    from: 'grace_limgrave_main_agheel_lake_north', to: 'grace_limgrave_main_murkwater_coast',
    meters: 298, relief: 10, sha256: 'df41311326c76d6b4fb7007869754e96f661dbbca25a1b07fad18bb6ca15b5c2',
    parts: [['m60_43_37_00', 46, 10], ['m60_43_38_00', 2, 2]],
    horizontal: 3.73, links: [{kind: 'native_transfer', forward: true, reverse: true, meters: 0, rise: -1.0435}],
  }],
  ['grace-7cba27c141f641', {
    from: 'grace_shadow_realm_ruined_forge_lava_intake', to: 'grace_castle_front',
    meters: 477, relief: 44, sha256: '0ca98068bd964a257012d54f8777ac36fe3f50708e1adc5bebeb6c9d2b845908',
    parts: [['m42_00_00_00', 4, 2], ['m61_48_42_00', 50, 15]],
    offset: [12416, 0, 10880],
    links: [{kind: 'map_edge', forward: true, reverse: false, meters: 0, rise: -0.0005}],
  }],
  ['grace-7f5b378f81f723', {
    from: 'grace_castle_sol_main_gate', to: 'grace_mountaintops_of_the_giants_snow_valley_ruins_overlook',
    meters: 727, relief: 81, sha256: '0439de5f63587e3b0ab4bfd8db9fe91b905141d4e308970f15e1adfb6521a7b2',
    parts: [['m60_51_57_00', 85, 24]],
    links: [],
  }],
  ['grace-8404c99ab15849', {
    from: 'grace_mountaintops_of_the_giants_snow_valley_ruins_overlook', to: 'grace_castle_sol_main_gate',
    meters: 728, relief: 81, sha256: '1efcc4da5263d71606d77a421519e82363b7082ca64459cf867c58488414ed09',
    parts: [['m60_51_57_00', 80, 21]],
    links: [],
  }],
  ['grace-92b0842d3af30d', {
    from: 'grace_shadow_keep_storehouse_seventh_floor', to: 'grace_shadow_keep_storehouse_fourth_floor',
    meters: 348, relief: 30, sha256: 'b9f54d8bd08a4c1b710dda3a04c12e47deb53711d849ad09960645f761e05de8',
    parts: [['m21_01_00_00', 60, 17]],
    links: [],
  }],
  ['grace-a6b19e760aec41', {
    from: 'grace_limgrave_main_murkwater_coast', to: 'grace_limgrave_main_agheel_lake_north',
    meters: 298, relief: 10, sha256: '9b9f54ceca1f4b9f48cc810fa5f23b09ac85b562fd0c4424f1ba56f5f2cf0a6a',
    parts: [['m60_43_38_00', 2, 2], ['m60_43_38_00', 46, 11]],
    horizontal: 3.73, links: [{kind: 'native_transfer', forward: true, reverse: true, meters: 0, rise: 1.0435}],
  }],
  ['grace-bea6fd08b9e132', {
    from: 'grace_castle_sol_main_gate', to: 'grace_church_of_eclipse',
    meters: 306, relief: 20, sha256: '5dc9f28d2c526ebaff38db8f2b733a143dc411f4cb2cff4073365c0d034a836a',
    parts: [['m60_51_57_00', 74, 14]],
    links: [],
  }],
  ['grace-ea79ea39982188', {
    from: 'grace_church_of_eclipse', to: 'grace_castle_sol_main_gate',
    meters: 305, relief: 20, sha256: '8d4c9ffe28e670273e59fabadf88def6536b61e2a80858469211f87e3826fd50',
    parts: [['m60_51_57_00', 78, 12]],
    links: [],
  }],
  ['grace-f05f90f3206965', {
    from: 'grace_stormhill_shack', to: 'grace_limgrave_stormhill_castleward_tunnel',
    meters: 305, relief: 56, sha256: '2e57cacd9ab7bf3a223d0a2312bd2258f9db8bce0ab8416d9cfd57e4ab113081',
    parts: [['m60_41_38_00', 27, 10], ['m10_00_00_00', 8, 3]],
    offset: [-10499.383, -273.608, -9829.669],
    links: [{kind: 'map_edge', forward: true, reverse: false, meters: 0, rise: 0.0019, offsetY: -273.608}],
  }],
  ['grace-f31a97459469a8', {
    from: 'grace_limgrave_stormhill_castleward_tunnel', to: 'grace_stormhill_shack',
    meters: 304, relief: 56, sha256: '242c6f054fbd645011e5ab588cfb954fa66f49550a8f121a3473789b9b554274',
    parts: [['m10_00_00_00', 8, 3], ['m60_41_38_00', 28, 11]],
    offset: [10499.383, 273.608, 9829.669],
    links: [{kind: 'map_edge', forward: true, reverse: false, meters: 0, rise: -0.0019, offsetY: 273.608}],
  }],
];

const waypointDigest = '1a8d69eda9986249a198b68b03c9805dad3fc2548ab2c5de652d79b518e5c4c1';
const pickups = {
  sites: 151, routes: 150, rebuilt: 101, jumps: 9, seams: 148,
  bindings: '2ca9bb52517c6b35572b91a9417a0fe3857143d1b04a9bd4a0be40eb4ce82c96',
  evidence: '4636868aeefb22c53c4431160c8008f22fb3f2f3c270873144294455b8ea157d',
};
const ladderPickups = {
  sites: 202, routes: 201, rebuilt: 152, jumps: 9, seams: 148, ladders: 51,
  bindings: 'd468390cb4892586899d34b089ba08e8fc4d62868f250dc2925df090b558aca0',
  evidence: '094d77cf81fc11ff4e3df96886e2de5980a079b7858ea64c242e629d126004ce',
};
const verifiedLadders = {
  sites: 299, routes: 298, rebuilt: 162, jumps: 9, seams: 148, ladders: 148, shadow: 32,
  bindings: 'c20efeb4146b4f35421ec1ca4f6f39c5df8868f88c71c4bd02f6b2a5371dbd05',
  evidence: '0bcdabda20083caf585971fd3f1492f55aed0a15c6601bc0422987e7f0f06581',
};
const towerSurvey = {
  tool: '1.0.0-alpha.52', routes: [makar, ...crossings, ...roads], edges: 130, directions: 152, landmarks: 11,
  approaches: 130, turns: 22,
  fragments: [
    ['walk-2342e0c28a3916', {
      from: 'grace_shadow_realm_fog_rift_catacombs',
      sha256: 'adc38f3a0954686c87d372fb0c14ab9d9cf4947c1dbe79dfa407f7cf9c967c70',
      proof: '58f2f0655f0bdf60e0b48dcfb9c219191b272cd93061edf2343e3e220f5e7608',
    }],
    ['walk-2476c7635475ce', {
      from: 'grace_shadow_keep_scadutree_base',
      sha256: '30d7dfeecfd90f280dba03d18577c4b73f9426ede79688ce88729efffe46e9cb',
      proof: '7afbe69d331539b05f3026270e9b1c570d99489ef01b6bdcf83968be9e5a8b73',
    }],
    ['walk-31472f11d9e067', {
      from: 'grace_liurnia_of_the_lakes_main_study_hall_entrance',
      sha256: '8edbc0f2dd0af527024a2d8485bf45248f3a23bda92db72d74376d8e6192b59b',
      proof: 'f1f07f6426525c25d9bcf10c49eb15ff0883ed7902096163807807e750b1ee10',
    }],
    ['walk-3b046b3cec7305', {
      from: 'grace_caelid_sellia_hideaway',
      sha256: 'e79e87978359e83611443567f5eb0d671a05e706eca5b2b5b30de2205c7b69ad',
      proof: 'da9cab3ac328054876c6d93776839e4ee6291e4f4d88a2cb6f6e66c3d367a55b',
    }],
    ['walk-43bd9bc9d351fa', {
      from: 'grace_shadow_realm_rivermouth_cave',
      sha256: 'baef416a46c8c7b85e3693c2d9bd56c104c4faf4bc2d275b1b79619d421235c5',
      proof: '4e2932bbcbe87103f9512df81a9e718e889bd92d2a05ae142851dd0098628d2b',
    }],
    ['walk-482f5f259a674b', {
      from: 'grace_liurnia_of_the_lakes_main_lakeside_crystal_cave',
      sha256: '09705b5149b24960022210a5ce7559583938da5f3b7b9440527d92d1fa3402e7',
      proof: '56efa1e3c63b1327877fdb7c6a86e8a021cbb0d4b4b867feecdf74c4aedd84b4',
    }],
    ['walk-4b07f31f7be04f', {
      from: 'grace_gravesite_plain_main_dragon_s_pit_terminus',
      sha256: '200faba3b8c24d3c06c2249a4f8565b4ee1c14bb62fb06d5a4df36477cdf7d89',
      proof: '66ccbfa8826dba9a988142f3ae575215ec62445b42d48bb407dd875df0c45489',
    }],
    ['walk-4c2b94238e7bee', {
      from: 'grace_liurnia_of_the_lakes_main_liurnia_tower_bridge',
      sha256: '766416c0a4d6d12d9c46362f78232ba4a0e561c5fef4f0a65f5393fc54f9f11a',
      proof: '246e8a1fc74b86320329866458bc7ae782712596c3e0e4c32c5b01d59ac342a7',
    }],
    ['walk-5e08b96cfe19fe', {
      from: 'grace_scadu_altus_main_darklight_catacombs',
      sha256: 'bce3497da0393ef8b0207c5143c876a6e1e52f6bf3d3296fa6412edfa7e410b4',
      proof: '1b44cdc38adcf92b77a6e8e68841cc5b58bc530de67a804b728f0acb36016c06',
    }],
    ['walk-6b349dc6f76061', {
      from: 'grace_altus_highway_junction',
      sha256: '9721f99c95212ef002236a98c9a99001483c63b5204e5ba9d2f8451f4f354c91',
      proof: '6e590daf266805f66d40b400ed2b068bb7d2eaa1ecd0c334989f0043c4f15406',
    }],
    ['walk-6b9da60c021a11', {
      from: 'grace_scadu_altus_main_bonny_gaol',
      sha256: '89f0b304f0d96b5e96219b434a798721010d100bf90f71fc1728e91a7b06ee98',
      proof: '8752e857ff885b899c381eaf6d55b0aef180ee5ae797a5293dd5a5aaaaaedc33',
    }],
    ['walk-86432e313f2b5a', {
      from: 'grace_shadow_keep_church_district_entrance',
      sha256: '9193c41c087ec9a69dd064f8cf7246c3eac444d259456fc1c7728094b549ba70',
      proof: 'eff7a93f1f9025abb0ddaf05a8a30400ad22d3f4fff72a9757db254987fce424',
    }],
    ['walk-9833811f268c0f', {
      from: 'grace_limgrave_weeping_peninsula_tombsward_cave',
      sha256: '97a4c7578a84da3183b56292a27ebed7a583c3026d86422aac031d72a134acb6',
      proof: 'd1fe0f52c9c43780ae7810b2f779a4834043f51b7053112f01e0e675dfb8c377',
    }],
    ['walk-ade83b54fd8980', {
      from: 'grace_shadow_keep_main_gate',
      sha256: 'cf661660d3c069c7cde9f61e1634b2ebb074682f6a28a6999ff0dcb9e4059092',
      proof: '5f84c1050db3b8a46dae1088b6a8afadb5bcd4ee528f7c9c8deb812962720a88',
    }],
    ['walk-b239c26b402835', {
      from: 'grace_capital_outskirts_sealed_tunnel',
      sha256: '788c80d8044eb514e2a6a85f3b4f75054469d89a9dbe8e193ea3ba26220968eb',
      proof: 'd5523a17c3d387f943f2aa8ac4bb9afd693e3cf537efb48832a2f2a151cfa350',
    }],
    ['walk-b62f0e22aa1edf', {
      from: 'grace_limgrave_weeping_peninsula_earthbore_cave',
      sha256: '5e03f4f0519ebc29a20f3110a9f32523178306ba5287beb8f453faff6b807485',
      proof: '67aed7454d09df76f9ec9e9a8c2f21a58df838162918d9ac2bfba8e3fbe7d57e',
    }],
    ['walk-cd9805216a0650', {
      from: 'grace_shadow_realm_belurat_gaol',
      sha256: 'db44e69d2146357da21ca41b56f6df61280372a89741550fdd0cc72bd73c69ba',
      proof: 'ebdef64f2367856b328511032644c739d6aac29bdb409ff109118c29358ad501',
    }],
    ['walk-db7dc12640e223', {
      from: 'grace_grand_lift_of_rold',
      sha256: 'f41e2ccd870211ff70a1eccc4bbb7ce3d2bb3c7f5c13e6f2d529fd41858e966a',
      proof: '974ba7202a0e87f6a86f3c23d3bcb63c0f87dbc34948676098f3a66d9c42c754',
    }],
    ['walk-de382ad0ee0018', {
      from: 'grace_shadow_keep_church_district_entrance',
      sha256: '10291c22b9891b37ba8861304d861c4b3ccc550db685d779689ede3cc67a206a',
      proof: '932043828dd3d778549cd0d3c8853ffc72170e2317cb86baaee4305231dba8a2',
    }],
    ['walk-e5bfbfcb9b4c15', {
      from: 'grace_caelid_gael_tunnel',
      sha256: 'feae7857ce3488408c180dee7137dca503d28c4f8532e4998a9b40c0486760e2',
      proof: 'c4901541dd97a3c80c300ebcc9ec2e577732d393f9db995fc41948dd3f262c83',
    }],
  ],
  complete: '34c596b34d00ef80fc2b74f5370d5595f1e586d492bf5f02b9355a95f8de141b',
  references: '8c740cd734e4dd89e915469d9aef8d230d18ff378bcba90edbe7440e51ea3b02',
  restrictions: 'b0ed244fb4c80f96f2f8cf9b81d0098c76e85149d72ac8f23bb2720132b23610',
  notices: [74, '333e411329cef8cf468cb9343e29cfe7a84f7846fa111e01601bbe6fb89e738f'],
  pickups: verifiedLadders,
  stationary: {routes: 17, stops: 26, bindings: '8f430062f55a81932c114939d74c55166af3e7172d7a45e7b5f4b36477c72c05'},
};

const slopeSurvey = {
  ...towerSurvey,
  tool: '1.0.0-alpha.53',
  approaches: 135,
  fragments: [
    ...towerSurvey.fragments,
    ['walk-89b8f7f3e024d2', {
      from: 'grace_gravesite_plain_main_dragon_s_pit',
      sha256: 'cfadbc1b7a6bb5a20569962bb4cf77f70646e5b83adb0b93a926e5a215097409',
      proof: 'e52eb8738650c69851205042a743084f6bb0d0a215e233ee78d2616f5a112966',
    }],
    ['walk-a1247e53a88a2c', {
      from: 'grace_shadow_keep_scaduview_hinterland',
      sha256: 'e84d6eb4e04b084124059a39ecca0b7b3595028fc001bb37fe986b13e37271d3',
      proof: '84cefbffd0d1e465bac2f1441fa2cfac44d4679030c43e3767e8137803f2eb74',
    }],
  ],
  complete: '16492c1ef5a0d399c2eb1c16019a990caf7ae2cd72b6c3aaa97b84551f54d56d',
};

const keepSurvey = {
  ...slopeSurvey,
  tool: '1.0.0-alpha.54',
  terrain: '2ceabe418f7d4649f047e9d5e426fc5db5cdd619661381de88126b6af44b3b1f',
  edges: 129, directions: 149, approaches: 133,
  verify: checkShadowPassages,
  fragments: [
    ...slopeSurvey.fragments.filter(([id]) => id !== 'walk-ade83b54fd8980'),
    ['walk-bcac39c2d5ad4a', {
      from: 'grace_gravesite_plain_cerulean_coast_the_fissure',
      sha256: '994873aeed84916f45d5f7f97ec058a4664ecb90b1d07d3d3bdece57adbf9b17',
      proof: 'ef923e57c2fa4e32942c58108645916d89ffe6ab9a5e60aed90a36a27fc0c144',
    }],
    ['walk-106fd14292b1a9', {
      from: 'grace_gravesite_plain_main_ellac_river_cave',
      sha256: 'b9e03960a1c57383bc28ddef99a6d88c99d92cabe6f1b94c3fbaffb61df5a79c',
      proof: '5c61fd3bfcd8afc260064c510539b24e63ce6eb3f2353d40028481b8679f2430',
    }],
  ],
  complete: '6f4b2f4ded9b8a656dfd192f7ee8f9479f5c647970b63a67b8dbe4b6d7c432bb',
  references: '11f65ef8a8f0bc9876b2574e267d25ed775b477b7fb19ef3f275ffc955d87729',
  restrictions: '141107c4e29666bc3bb61a7702594ea9e220772018d38589f18082cdc51b43d4',
  pickups: {
    sites: 381, routes: 380, rebuilt: 244, jumps: 91, seams: 148, ladders: 148, shadow: 114, descents: 82,
    bindings: '3952a6c227e2edf88449a2d0a938348f7fbb17957e67473c416ccfb61d37451c',
    evidence: '68929a126f2c58be0abc4b7b8cb20ea1999ef9e4fa2393686dc393645d403319',
  },
};

const castleSurvey = {
  ...keepSurvey,
  tool: '1.0.0-alpha.55',
  directions: 144, approaches: 127, turns: 20,
  notices: [80, '10e2aeccd6795088a086d2f064b54c7ffa7dbf8b5b806ec05dc361acaaa8ba21'],
  fragments: extendApproaches(keepSurvey.fragments),
  complete: 'f61ab7c436e42cef05e11dc88f27ca421b1a680aed54999b35ac607ca7a945b6',
  restrictions: '32e619d1f87496b082c504df785a95631400948fd0c6d04eab4352742e80f063',
  pickups: {
    sites: 454, routes: 453, rebuilt: 317, rerouted: 12,
    jumps: 91, seams: 209, ladders: 148, shadow: 114, descents: 82,
    bindings: '5cb6c7aa42802b91c9bcccafd29f44e16ca48e757dbed61a2c2e508512ded39c',
    evidence: '2e90fef5bd7060c5d70e179d4b389fd90eca9a2badc8fb8dddac8bd7697c497b',
  },
};

const battlefieldSurvey = {
  ...castleSurvey,
  tool: '1.0.0-alpha.56',
  edges: 128, directions: 145, approaches: 131, turns: 21,
  notices: [84, '3903c294338dafd12dc1b9ee89d78b50cb69f9a6b21ff0843f8155b461c9836a'],
  complete: '2b5f4de5982c226c450e696a63782526aed1b44c9b86db67526f3f5309846ecd',
  references: '5159eadaa4ef2829a44a88370be71fcacc4e0f3e3300afe2e33104f1b351c53a',
  restrictions: '88599a022834f9c1c9a9ce55bc2b026ce671dbdd978ba2ffc3028df900119bc7',
};

// Four independent landing checks replace the approaches retired at the two cave mouths.
// 两处洞口改走整条路线后，撤下旧的接近段，再登记日荫城和两座墓地的落脚点。
const retiredMouths = new Set(['walk-6b9da60c021a11', 'walk-43bd9bc9d351fa', 'walk-f7e5927912ab7f', 'walk-9e9cd58e7e4286']);
const valleySurvey = {
  ...battlefieldSurvey,
  tool: '1.0.0-alpha.58',
  terrain: 'e3afe7e14557d030efd0e88f694f9519b99af252e4fe8191901a023c430e0867',
  edges: 117, directions: 145, approaches: 139, turns: 22, joins: 35,
  notices: [92, '52c467da05dc404a7d600b471c2353d96469c53a69bb6fb11bc333d582dce2ad'],
  complete: '0e8a3958d011f4c40f2a80d386584d23f4335a58e95afb87756b9da67264f7b8',
  references: '2f66f408f48053cf7da4a4fd902eedb1fda164885143e4c1e7dcb5e551856599',
  restrictions: 'fb84b631203afffe2e353ecebb79a5a7d75da7ef16bc6b2e44e9877fec2fe273',
  fragments: [
    ...battlefieldSurvey.fragments.filter(([id]) => !retiredMouths.has(id)),
    ['walk-0d3c57beec6966', {
      from: 'grace_altus_plateau_main_shaded_castle_ramparts',
      sha256: '3b4a3674802f85f6b577c1530f393abb23a2a43b5562336fc6d5e427ac36e15c',
      proof: '836b3707f45988701f582fee83fab142209c8fb30bbd96bddc47df6a1c87f526',
    }],
    ['walk-1f5d0300827a22', {
      from: 'grace_altus_plateau_main_erdtree_gazing_hill',
      sha256: '8d086a65a352272f69d881c7fec285f06e5e9d7434dc9e7a4bdf1e08d990ce53',
      proof: '08c3267784b6000c1289613979da252173a1df95647dc03ab131af35b287971f',
    }],
    ['walk-3aad52ec98fb1f', {
      from: 'grace_altus_plateau_main_gelmir_hero_s_grave',
      sha256: '6412bf58c88e5b33a1af8f874fc0d48cf73d987f14d9fcbc798de7d87ec2415b',
      proof: '69164c6eb0cf31f4c15911483cade2e92977f4d5f45b065f5ae369236184e296',
    }],
    ['walk-6315a5fd769c7a', {
      from: 'grace_caelid_main_minor_erdtree_catacombs',
      sha256: 'bc750e081a3ba1854e178d5d27e2e811ab8124ac744d5ebafe8975376d3ec705',
      proof: 'a36ed60925a67edb1e0f5bd1e2e9c481ad2b4ea448213be7417ac1c46f4bd391',
    }],
  ],
};

const mineSurvey = {
  ...valleySurvey,
  tool: '1.0.0-alpha.59',
  edges: 115, directions: 138, approaches: 137, landmarks: 10,
  notices: [100, 'b371d541d6a2139781383659d64f379233d0592a4a7e58700656e767a7a9d8e5'],
  complete: '52fd9e986be1a1dcc90316ba97bd8098c080c5905f1c89f1133dffee3bb2891e',
  references: '9050ed27b093b518e327c1b0160995a87aaf4d28ad0a556e3fb083284a0f7f56',
  restrictions: 'a31efa717ee6ede72c6cf1be0b8afaab0d4069024cad16f82f944aca3866e88a',
  fragments: valleySurvey.fragments.filter(([id]) => id !== 'walk-cd9805216a0650'),
};

const rampartSurvey = {
  ...mineSurvey,
  tool: '1.0.0-alpha.60',
  edges: 113, directions: 136, approaches: 133,
  notices: [119, '296053dc9182e528681c991d4615e0603d3eca6c0e85078ddc620c2cf5bd502b'],
  complete: '988cff8851a2b15e539572d6bda1234fda710401537310333f8538246761c5b1',
  references: 'f972489b51e4477d7bb76d624a9c6574d60d636b7c38527dc4e1a01ad2adcf55',
  restrictions: 'b25866ddb17be29dafb03d797c1260b0160a23a0cf55603c15483351b7e2dc68',
  fragments: mineSurvey.fragments.filter(([id]) => id !== 'walk-3aad52ec98fb1f'),
};

const manorSurvey = {
  ...rampartSurvey,
  tool: '1.0.0-alpha.61',
  turns: 21,
  edges: 111, directions: 133, approaches: 131, landmarks: 9,
  notices: [122, '2eab880c1f2266d6218017c05862b8775e4c746177beffa481bae74270740f88'],
  complete: 'f073df5b5edd55bd2011d104956ede2b625f5f55243eeb2aea8f1ef24296324b',
  references: 'e7c970c5a40eea301ee7d8069ca4c393ac2960c65f20ec32ac849679dad1d719',
  restrictions: '1390e455bfd0f9607c2743b03499220358e0b6f4658886ecc1e3317831866a16',
  fragments: [
    ...rampartSurvey.fragments.filter(([id]) => id !== 'walk-0d3c57beec6966'),
    ['walk-309d00ecf60f7b', {
      from: 'grace_altus_plateau_main_shaded_castle_ramparts',
      sha256: '93f428bb20b7aa6c045c585389f72b1a63ffa5e0ca6771bf5977328d5703a026',
      proof: '0112d19f68ba2d21ac8c94fe866584259633c0fee2c195507e37b7daeda47093',
    }],
  ],
};

const supersededApproaches = new Set(['walk-1aa2431ce31592', 'walk-86432e313f2b5a', 'walk-8f2ae9e5881194', 'walk-9833811f268c0f']);

const graveSurvey = {
  ...manorSurvey,
  tool: '1.0.0-alpha.63',
  edges: 106, directions: 138, approaches: 149, landmarks: 8,
  joins: 44, turns: 24,
  notices: [144, '98fbbaeee1e61b6a29841707d93b787113e70dfcdd908a0a4b166e049d063ab9'],
  complete: '0c441f86d0b1a365ccd180b52cdfd0f22423e88a9a82840aedbada0a8a2de6cb',
  references: '8bc8a7243a28b5fb005f9fa03d522d1acb942a1c42638ffb5d36a8198beb3298',
  restrictions: '5319e1807cd604e8d038923c573ab873437eaaa0f5108cc215c65265f6489035',
  fragments: [
    ...manorSurvey.fragments.filter(([id]) => !supersededApproaches.has(id)),
    ['walk-19d620c9d3be42', {
      from: 'grace_starscourge_radahn',
      sha256: 'bb3b72250796f0cd6b1c9ad166efd94f7bf54377b661ccacc063e1e98858b5cc',
      proof: 'f1e6eb6836e1894c2b4bfa46e611d5c60f7297a403282c8525654360e2787464',
    }],
    ['walk-6997a0317a5a9d', {
      from: 'grace_caelid_highway_south',
      sha256: '6db7b293bf16a01c9bf7a37dd1ee7e969d4cf1963eadc4a79927f01744665a42',
      proof: '7a10478ff4b5a4281237c0447d49607b00362846760f075f6b6f582a2bd6ba31',
    }],
    ['walk-8c55a8544f4a7f', {
      from: 'grace_caelid_main_war_dead_catacombs',
      sha256: '53095d9fa5cd5ab029555c1033d94f2ea75fe66bf7e93777ff3467a91f809cc2',
      proof: '1526272aa5d61001af9db197cbec78c231da848ad2bbe5e0c46d1681251ea7d2',
    }],
    ['walk-9b04ac95327069', {
      from: 'grace_smoldering_wall',
      sha256: 'c61c52b6bb196c2ba14bb12dab3562ad74880ae267dd8399c90ccc24a08b2b9f',
      proof: '6be141d4d3fe8be9c6fe80cd4089c37e765a2464a7ad8461a0dfa9156cbe1101',
    }],
    ['walk-b2350d222d142d', {
      from: 'grace_gravesite_plain_main_pillar_path_waypoint',
      sha256: 'aab36b426501cb978eb434a9448b63eeb2ed62af6a6a1704ada1d8516f33320e',
      proof: '64587c730fda44dacac381d5b06e5c47ea3470b17bf97e78d2e9b32bc74ec86b',
    }],
    ['walk-b2b02763816db7', {
      from: 'grace_altus_plateau_main_perfumer_s_grotto',
      sha256: '760c97e460b0dd867d79614fdb7ae2773ea5bf480a6a25893071e11ce8f8250d',
      proof: '1ad5efde875920a5f1a81489ccbb53e44e76bd6508590a6d1e5bdea440527a07',
    }],
    ['walk-c880126be897a9', {
      from: 'grace_gravesite_plain_main_dragon_s_pit',
      sha256: '86d1dd9043c1774bc82c3d8658f591e18a5cccebcc916db010abc46f1c7aa2b1',
      proof: '9c3af730c28097b911a551cf08c3babbdda7c96e7a317925a472b547c23c596c',
    }],
    ['walk-d1e26b74ce5e5e', {
      from: 'grace_shadow_keep_church_district_entrance',
      sha256: '62eff6791540860108437fbd4b54377284b9c6e814611f1610af6b7fa47b8b78',
      proof: 'a9c97d2250a39db2d3ccfcad78baefca441f60f79037a652f432ced300960ea3',
    }],
    ['walk-e1aa8987a5dfed', {
      from: 'grace_shadow_keep_sunken_chapel',
      sha256: '5b032c709601e8400863f6a1fd5ecd867a4a0770120c50eb8a022fd04807f313',
      proof: 'e4d292fd9bd5cc28a2b96bb303806f5ab59c92c85aeb71c4461cffeda03ca06e',
    }],
    ['walk-e880c44f61e7c6', {
      from: 'grace_caelid_main_abandoned_cave',
      sha256: '2fcff793c18530bb0242dd806127580d099842678c08343228aaecf1fd821e52',
      proof: 'd8e17811806de262edfe0c5fbc5d55eea35f23ace10f008a46a034599a7dfc3c',
    }],
  ],
};

const snowfieldSurvey = {
  ...graveSurvey,
  tool: '1.0.0-alpha.64',
  notices: [149, '1cf98f82b7cc5b2038f0fec9ee58f437e71d134e6b2ce62c2e6f73a275193e56'],
  restrictions: 'b01eaa3229887ebc7a479500485b2091d87548525c9df117bddf27a48909d6de',
};
const replacedLandings = new Set(['walk-5e08b96cfe19fe', 'walk-c21a1d6b1b0525']);

const makarSurvey = {
  ...snowfieldSurvey,
  tool: '1.0.0-alpha.65',
  directions: 157, approaches: 187, joins: 45, turns: 40,
  notices: [150, 'f05b89f296bbe41890aac5813ff4197ba26ce75778dc9d303eb299c9004688d2'],
  complete: '8baac32404467532ff18f5a4052375e867596c340f92e01a4d4e01c2d6274bb8',
  restrictions: 'f6bdc247698c1dde1bd3634ca3c525ec564ed62a2ddfc81d95b0cc1d330493ef',
  fragments: [
    ...snowfieldSurvey.fragments.filter(([id]) => !replacedLandings.has(id)),
    ['walk-16ff235ef3ddc0', {
      from: 'grace_rauh_viaduct_minor_tower',
      sha256: '7abdac9f795b447b7afd23a386025714931957e5cb3c04b79ae73be5e78c0896',
      proof: '8b4d5518c4d3c9edd9fe3ba2045795f7195477b1127e345da20bc7ada797a901',
    }],
    ['walk-195ac4d8189dc2', {
      from: 'grace_rauh_ancient_ruins_west',
      sha256: 'bbedcf147e28a59599859f67a70b0b9d66b6c89039eeab949e784c8d652b67e8',
      proof: '0c5fa66bdd0e07bfc39ecc20886da58372ca1395f2e5490cce9690fe64c6a37f',
    }],
    ['walk-2974b34055cf1f', {
      from: 'grace_scadu_altus_moorth_ruins',
      sha256: 'b09fd337c177044bb623d241f6d7d11aa424629e35f8703146163076fe8178b9',
      proof: '83cc632a67090a13ebd8a6bf3a68bf2a295dda724e7c447447d8b59d0707724e',
    }],
    ['walk-332c168f3d85cb', {
      from: 'grace_scadu_altus_moorth_ruins',
      sha256: '076dd7dca4779c94988b5a4efbe768f46adae25528f3bd437dea7b07c14fe101',
      proof: 'bd5f623e4f7a2173bb641e3113205d0dde27f7d2dbff8caaa8e3612b09d0d821',
    }],
    ['walk-3e5bc1d11477a2', {
      from: 'grace_land_of_the_tower_rauh_base_ravine_north',
      sha256: 'd67c927f801453e63d56729503719d6fe4c6542b6b8a7e39f7fb85c1648b6e89',
      proof: 'cc4484e3c6c9d5f2229c332a845f399b374ec382ef14fd70df29efc9802864c0',
    }],
    ['walk-40f56030faa95c', {
      from: 'grace_fort_gael_north',
      sha256: 'bb4a04bc2d1f15f0c214b2f6c56185c362b7467de251512cc1e72ca226fa7e61',
      proof: '8cd379baf358230d0bc41cb513f4ac1c9ef5c06584874469146056496cd58dea',
    }],
    ['walk-4887556b1a6bff', {
      from: 'grace_scadu_altus_highroad_cross',
      sha256: '788ed8066c7327082590c10cb033994c34397cc226768d585de8bacc41ae1e05',
      proof: '7ef7af444ff733d81335b8caf96c8d51824c45f0c93979017c2ea019f800fac8',
    }],
    ['walk-4a599773e64971', {
      from: 'grace_rauh_ancient_ruins_west',
      sha256: 'b9f1bde36faed2eebc3c727bb8f55672833355fba0b5b848b9d42a09d9798fc7',
      proof: '720079e67d143c095a9b36aa8c79b8cab1fae8a99b91c2a5537368c37291381d',
    }],
    ['walk-59d65e402b800c', {
      from: 'grace_liurnia_of_the_lakes_main_eastern_liurnia_lake_shore',
      sha256: '01ea573307c246681e68b8f3239c846cc6e05c8b94f0b8f362e637020fcff6ab',
      proof: '6afd92ee000e53a9bd7e4d06da4b70022899364352120be2d893c41f26722242',
    }],
    ['walk-5b126e5aa2329d', {
      from: 'grace_liurnia_of_the_lakes_main_gate_town_north',
      sha256: '34ba674df790423a228bb05ae9402f848a7814d542bb7a6ad8e0a59e004e7766',
      proof: 'efd9c2566569e332b13f2c9dae5d5ac0ca1314566a62251bf508e751eec346b9',
    }],
    ['walk-5d55614975434c', {
      from: 'grace_land_of_the_tower_ancient_ruins_of_rauh_ancient_ruins_grand_stairway',
      sha256: '667677a1369cad9de6c978314ee7508195ecf3f992b76b7cf000637580a903c8',
      proof: '3041b494d14e2296cb0555d65563dd6679da992e5d11af1408c33a25dd3d1840',
    }],
    ['walk-893a13dc5fd691', {
      from: 'grace_castle_front',
      sha256: '84d95ce85157120b1138cba7005faa45470bc6d9594c1326d19655c5be3a54ac',
      proof: 'e1f79ba40b3b52ec36d2113ac484dba637ca5fa83c9c33e571b32112797fa493',
    }],
    ['walk-8b2b36fa98da9b', {
      from: 'grace_scadu_altus_main_darklight_catacombs',
      sha256: '2cd2c569b69604d595be39231148a8e69ac5ceb6a5bf0b28bce043700a23956a',
      proof: '02eeb61f798a69c02aad2a1fbfad5bd9cfb62cc6762441bc2b76247723ebda8b',
    }],
    ['walk-a1e7a4718c8b01', {
      from: 'grace_caelid_swamp_of_aeonia_aeonia_swamp_shore',
      sha256: '6945c2c200ecff719e1c7b064e040ef49c96d7983c940ff4b40231ccb70b57ed',
      proof: '9740ab38120e701513a6118d92a35dcbfcfbb3bf82547f54e996bef2627470e3',
    }],
    ['walk-b2f5ba0ae04431', {
      from: 'grace_astray_from_caelid_highway_north',
      sha256: 'e6ec82ac2ffbedd8e1e637efa515372dd2c4a73ef7517f9760f3590bf3c9ef09',
      proof: 'c8aa02116cb0d2f412acaf2aa6cc7d62a858d37f6ea00d5f14a4c5780f0f8a96',
    }],
    ['walk-b35668b77b96cd', {
      from: 'grace_rauh_ancient_ruins_east',
      sha256: 'beb474c0bce5fc25fff2c89482b4359b38aa844c89d47aa82c5c97c1a12bb7c4',
      proof: 'e2c05810c9bab04a30d424ee6c4d9d43c18bf9a42ab7d06ea2686a39653a9274',
    }],
    ['walk-b5893d87c56c43', {
      from: 'grace_shadow_realm_scorpion_river_catacombs',
      sha256: '7c66a7c350bb435bf8c03c4cba83fc88c1a9b5ca276bc50fa5a0c990957dd5f9',
      proof: '478868e68762b7986f8d9ed8b22200bcb834f607edd59587d09b83ed57c10465',
    }],
    ['walk-c3030a73c5b925', {
      from: 'grace_scadu_altus_main_scaduview_cross',
      sha256: '684e3aa6b8e9ce9f2cca68f710d5a29d6a9afc0b74b29127f87110579855520d',
      proof: 'f0a110c4b75bcfbcf56f79bafdc97560f76cb56394fa6fe97fb44f67203ea88a',
    }],
    ['walk-e08cd324dbf049', {
      from: 'grace_liurnia_of_the_lakes_main_gate_town_bridge',
      sha256: 'cf3cccf5576a68845b459a9c5bcd260ddca6106016fba176b1d77e6a8ded7e2d',
      proof: '37806f56c8f1026ce5d2ef1fdc5380a820ee3293cda47738cb5679add7a3d984',
    }],
    ['walk-e5bfe59f8bbca9', {
      from: 'grace_rauh_ancient_ruins_east',
      sha256: 'd4945f720825c2054f8651c93b219c030a15b9f81e30825c3de67717ab93d0a4',
      proof: 'a0c7dcc8e17e520a6dea86dab75c7b745c587b1a6526ff89de4f8fb965f61ae7',
    }],
    ['walk-e7b9493042909a', {
      from: 'grace_gravesite_plain_foot_of_the_jagged_peak_foot_of_the_jagged_peak',
      sha256: 'eb6a8f1a73c21afa1a13cb0b223ef00c6fee1df09a3b7294c579ffc4dd25d992',
      proof: 'd5d45e81ae4df2d80a3028a82c5b16faa564c7b0a539483a1dd7995f057a0a2f',
    }],
    ['walk-e7ccc358b4717b', {
      from: 'grace_gravesite_plain_jagged_peak_jagged_peak_mountainside',
      sha256: '3f965f8a2f973d873761dfbcc052dc037edf2a6c941ecf3d96bd8c4092f7e5b2',
      proof: '7b244e0a6655683f91a4d16198ab99ee046772982abe51ce8a6d82cd421c203f',
    }],
    ['walk-ed490ccb16d457', {
      from: 'grace_caelid_main_gaol_cave',
      sha256: 'aa42be60d6087afc3446e54f86a0b9b6e6093d34ecd55e97055e3c18ca733447',
      proof: 'f5090e35ce82d46df96ad6fae4a49945e77e32cd9ce2adc7b342dfc5806f3671',
    }],
  ],
};

const capitalSurvey = {
  ...makarSurvey,
  tool: '1.0.0-alpha.66',
  notices: [154, '7bc314f15652f22334b6489375ef75dc5dcd12d790acafa7901ed04a9d58263c'],
  restrictions: '53fccc79367eab2a4831c835b05db06fc08325314bd3640d27cc5ec4db619a56',
};

const terminalSurvey = {
  ...capitalSurvey,
  tool: '1.0.0-alpha.67',
  directions: 163, approaches: 193, turns: 44,
  verify(book) {
    capitalSurvey.verify?.(book);
    checkTerminalBearings(book);
  },
  complete: '170d3afbb1915ca91d1579b8ab5682c926a45917539b07d62cc6b296c2bc95ba',
};

const cliffSurvey = {
  ...terminalSurvey,
  tool: '1.0.0-alpha.68',
  edges: 104, directions: 175, approaches: 213, joins: 50, turns: 49,
  notices: [155, 'f86e44ffe254cc13cf777cd176bdf64e7e5ce86f7f2920204c720b1d9d083d93'],
  restrictions: '4d92c2af8962bed0cb3bff1c596a8c7b193abefe2689f6209583579ece1ddfa1',
  complete: '4cadcb79680550d650904b55681e8bb902020663cd90aa8df59fff492e63df21',
  references: '27e9d0f5bfe80ae465b0083f085888e9de0e25c5ebf90350a65d3445438fc3ae',
  fragments: [
    ...terminalSurvey.fragments,
    ['walk-6f6907fde3f80b', {
      from: 'grace_mountaintops_main_consecrated_snowfield_catacombs',
      sha256: 'ec611bb6770eea825624b728ac18f857515ffb89af3ca913094ff80e91aa2c03',
      proof: '0e61ad12ba09e3e7b8b73b5822fc0300c4aa1dd18de099b65b8e13894d74fade',
    }],
    ['walk-aa776c8a29f583', {
      from: 'grace_scadu_altus_abyssal_woods_divided_falls',
      sha256: '6e8673edc2c352d5f396a9d9a98784fbd0286c6cfefb03360b7b9ed5f3c9a6b7',
      proof: 'ca431395867b28877bf8e5901ca85eb84164f86dac57ad793b0cfee625957375',
    }],
    ['walk-bd676a88fb2399', {
      from: 'grace_rauh_ancient_ruins_base',
      sha256: '24c0fe21f33f23b617656f482e4896c733d609a668e35da32a0b0c2f944cfe02',
      proof: '0bb1980a1c12f2d069d52e7288591c1835c45fd8faeee5e5c27e94012c64fdcf',
    }],
  ],
  verify(book) {
    terminalSurvey.verify(book);
    checkCliffRoutes(book);
  },
};

const passageSurvey = {
  ...cliffSurvey,
  tool: '1.0.0-alpha.69',
  directions: 180, approaches: 223, turns: 52,
  complete: '8e459e91d941fb18133ac142f2e7b7559d14e4af3895982c85dbe27df3843d4e',
  fragments: [
    ...cliffSurvey.fragments,
    ['walk-5bf9b34465d47c', {
      from: 'grace_altus_plateau_mt_gelmir_seethewater_river',
      sha256: 'cccda47079c53a0e85ff83b8146dbc3d65b557db1f36cdb13d701319b3010070',
      proof: '215b11b8e0658a163b216c22257ad13c666fc50fee74953eb427c382de3ecb3c',
    }],
    ['walk-73017f098d6728', {
      from: 'grace_volcano_manor_main_abductor_virgin',
      sha256: 'ddd89d0002ca123f7729fd4c3e4018e50da9c1d18766f0aac7363802fe3b593b',
      proof: '51660d954a75bb8fb706ed7662452c0b39ce9c0eb0893f9fa2add0fb17b9c4d2',
    }],
    ['walk-7b442483fc35a3', {
      from: 'grace_altus_plateau_mt_gelmir_ninth_mt_gelmir_campsite',
      sha256: '57f38bd26b356775c2740101a3d7b2087ce95993b333211c9a570d2137ba2d84',
      proof: '7f5a311d970883d1ba45cd2073704ca654274c2fa230bb44648e2b9674f57d69',
    }],
    ['walk-a10c45ab4623b4', {
      from: 'grace_altus_plateau_mt_gelmir_bridge_of_iniquity',
      sha256: '15a596efc44749cca04394b828b62d7d5d4b44338393a8040d690243092a4cf6',
      proof: 'a0aac98e091b981d0d8bfd81e809358b0c101b2aa35ddb3f70c87512ed14e86d',
    }],
  ],
  verify(book) {
    cliffSurvey.verify(book);
    checkPassageExits(book.waypoints.directions);
  },
};

const caveSurvey = {
  ...passageSurvey,
  tool: '1.0.0-alpha.70',
  directions: 185, approaches: 233, joins: 52,
  complete: '885c272644d17e5afc636727317fae06ec88aece475043a1d6071cfb90af2650',
  fragments: [
    ...passageSurvey.fragments,
    ['walk-1bdd8d6ef3970e', {
      from: 'grace_limgrave_weeping_peninsula_earthbore_cave',
      sha256: '0b9ea04835b55d178c9548e2278e39ee06465aa26db49b4e05a5f313a9e56aa5',
      proof: 'f19ca343baeaf95bf17906e0b4af517dc57e909728b7436915d2e340114072f5',
    }],
    ['walk-54d83b6c07b462', {
      from: 'grace_mountaintops_main_spiritcallers_cave',
      sha256: 'aba656e36c80442bfc772ac8ba4b2f97c2985fcee7962f143193f8505015c48c',
      proof: 'f3bec628f26ffa896f6bff8e1c09abe483195a30635e93c393addd0c45e27f69',
    }],
    ['walk-e587f41178511a', {
      from: 'grace_freezing_lake',
      sha256: '92a36d315be596dc3c41eb825df9ca7ad49de2dc740176847f9861024a86a4e0',
      proof: '127c8aec56811916b9e530609278029c9031cc3a7695aa43f7947e835f81825a',
    }],
  ],
  verify(book) {
    passageSurvey.verify(book);
    checkCaveRoutes(book.waypoints.directions, book.programVersion);
  },
};

const storehouseSurvey = {
  ...caveSurvey,
  tool: '1.0.0-alpha.71',
  directions: 186, approaches: 235, joins: 54,
  complete: '8f25b0e83b11a4d1195dd1f06973e8b3de9fef197f87750488fc8203ca5d9ab8',
  verify(book) {
    caveSurvey.verify(book);
    checkStorehouseSwitch(book.waypoints, book.catalog, book.galleryDescent);
    if (book.galleryDescent) checkGalleryDirection(book);
  },
};

// Each fragment starts at the destination grace and stops before the first transfer.
// 每段实线从目的地赐福起算，止于第一次换层或跨越之前。
const pickupLandings = new Map([
  ['walk-565efaa8f10079', {
    from: 'grace_lake_facing_cliffs',
    sha256: 'add8bd5aa81f779ad708f671bb76297268338ced7ac67649a1601ce783873ad7',
    proof: 'bfdaa026f6adfdb2fc6b8babee146f6760501ab9d82e496131f43a6ab1b544e8',
  }],
  ['walk-b3035fa5744a65', {
    from: 'grace_liurnia_of_the_lakes_ruin_strewn_precipice_ruin_strewn_precipice',
    sha256: 'a9b25640fb535492cb63e375d69bd92aee4001fe42289bcbea7a5e98b481e753',
    proof: 'd44781e4bf6eee2fcf254e71ae78b69311a04ce4513ac6e12c1df9e314b7dd45',
  }],
  ['walk-c674b8b77907f6', {
    from: 'grace_altus_plateau_mt_gelmir_first_mt_gelmir_campsite',
    sha256: '37808bcc92a2b963205d90677ea6f621dfe8582e726e739a705b36a35637686b',
    proof: '1675a90595b49983d46d04794a2d027797b4bbf873ccf2ad1014811d373657d1',
  }],
  ['walk-8cbf40fb74e9ce', {
    from: 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside',
    sha256: '234329105ff06c890a111f24edbc084860080dde20dca69a376152cae79a3745',
    proof: '0aa6a149222b1ce128513d8048318cab6ba63bc482b9aec84feae152d4eeb55a',
  }],
  ['walk-cda5ad692da5bd', {
    from: 'grace_chamber_outside_plaza',
    sha256: 'd7b8f4150bf20859e51c218d9dc8c38ac760f629f97525a273e989dd4cc35f33',
    proof: '93c6323b2725527a73e6abaf7fbb2dcf7e0788bfea875dd4e8dbbb052522fb84',
  }],
]);

const landingSurvey = {
  ...storehouseSurvey,
  tool: '1.0.0-alpha.72',
  joins: 59,
  complete: '61a88243e0d41360f409b58d7f26d924f7e29cc1cf5fe45c63439c036c8cbeab',
  fragments: [...storehouseSurvey.fragments, ...pickupLandings],
  verify(book) {
    storehouseSurvey.verify({...book, gelmirDescent: 'walk-c674b8b77907f6'});
    checkPickupDirections(book.waypoints.directions, hasMixedRoutes(book.programVersion, 119),
      hasMixedRoutes(book.programVersion, 120));
  },
};

const mountainSurvey = {
  ...landingSurvey, tool: '1.0.0-alpha.73',
  directions: 188, approaches: 239, joins: 112,
  complete: '405691c44fffdadc59eb26676415b446b1814e68bd9a079a41eca05f4f311690',
  notices: [156, 'd009b888842f976e772205e2d5504de401fc3e4f346d85f034c886033191626a'],
  fragments: [...landingSurvey.fragments, ['walk-7df4a13fa6c612', {
    from: 'grace_mountaintops_main_giant_conquering_hero_s_grave',
    sha256: '4c32c7c7c6b5df1bf1cf8b2a00fee4b4f9e32f67428f0ecdfb047ffa1c8cd812',
    proof: 'daf22692332be80409d8accf90a2367a178182463bcc291e9f4a26fdca12a2db',
  }]],
  verify(book) {
    landingSurvey.verify({...book, merchantDepartures: true});
    checkMountainBearings(book);
    const store = 'grace_shadow_keep_storehouse_';
    const back = store + 'back_section', seventh = store + 'seventh_floor';
    assert.equal(book.pairs[back]?.[seventh], 'grace-8969daaf2c0572');
    assert.equal(book.pairs[seventh]?.[back], undefined);
  },
};

const arenaSurvey = {
  ...mountainSurvey, tool: '1.0.0-alpha.74',
  directions: 196, approaches: 252, turns: 58,
  complete: '5274eff00fc28ba34917bf8329a1d0026812157ac9d64259cc78ff2f59360802',
  fragments: [...mountainSurvey.fragments,
    ['walk-8eb51664e3eb8e', {
      from: 'grace_caelid_greyoll_s_dragonbarrow_divine_tower_of_caelid_center',
      sha256: 'fe8c6fab74e01eb413dc2553c7bf42959139ab8dd91354d6ba1c9a53b1c73d48',
      proof: '94c706c60b9225e0f3ab10509c775847db543eb8bd50fc8ab05982db0089927e',
    }],
    ['walk-156817a7c3a2dc', {
      from: 'grace_scadu_altus_main_behind_the_fort_of_reprimand',
      sha256: 'ae7737bcac1459851db5dd1236eec075b06e2334920df7ad1194bc6c098259ec',
      proof: '906e15e781cdc1f2f095648adaf76a5575e4950887eaa3454e83b231e37c101b',
    }],
    ['walk-6fb71dd3e4fab6', {
      from: 'grace_scadu_altus_main_recluses_river_upstream',
      sha256: '14b3b50c81b9f3c21aaeca8e422a2e28526d36bdb6590e8945f7b6bd5db0ab5e',
      proof: 'b39fa737b5107f7c302396e112cdec591cd87ad4671428de51212eb1009694b1',
    }],
    ['walk-8095deddd05bf1', {
      from: 'grace_scadu_altus_main_recluses_river_upstream',
      sha256: '887a90378a70cd2cb9fca93c4500908179383237c80f9e07c364668fffb1e056',
      proof: '4e74d9e519aa3a5eed59b8c17be8e949eefd6deaa897e16fa29c6276565fea0f',
    }],
    ['walk-c3b428b2c82970', {
      from: 'grace_scadu_altus_main_recluses_river_downstream',
      sha256: 'ac4c1e226a3c4cc665f7a067f571426545f9203f542e455744c3ee7b979a43ec',
      proof: 'e71f6d3baa3660de6ab39324ede5ecd56f954c4dc2eedf332b93881a8fcfaa70',
    }],
    ['walk-c25a7da0a2c330', {
      from: 'grace_scadu_altus_main_castle_watering_hole',
      sha256: 'c36efeed8d191036aa7f7f7239a3564d4dc018369da16659c46d9b14afd34227',
      proof: '9770bd8c28fa4c574845bc1bf1614579977386961ceb048488e6e3c703470269',
    }],
  ],
};

// The well now uses the same two pickup stops in both directions. Retire only their old substitutes.
// 方井往返共用两段取物轨迹，因此移除原来接到井口两侧的局部轨迹。
const retiredWellTrails = new Set(['walk-16ff235ef3ddc0', 'walk-e5bfe59f8bbca9']);
const descentSurvey = {
  ...arenaSurvey, tool: '1.0.0-alpha.75',
  directions: 198, approaches: 256, turns: 59,
  complete: '448ba8a18f4287ac998922584e36848d9eb91d082015f113a19b7d61e57e03d0',
  restrictions: '305426ad46c8c511dff3f7a0352157ccc24a48e8c3b5ee1d11e49f77c7ffcda0',
  notices: [157, '4b65cdca826e2e107a39b5af1dd9d7fa88c02b6671b2435aea32fc47535a4aae'],
  fragments: [...arenaSurvey.fragments.filter(([id]) => !retiredWellTrails.has(id)), ['walk-2db61f4ea578a4', {
    from: 'grace_caelid_greyoll_s_dragonbarrow_divine_tower_of_caelid_basement',
    sha256: 'b44edf85eb82edaaf492a1f8bb945b8dfb2aa1b9c4b054a33c7cf1033849a58a',
    proof: '4d841bd74acb41d906ff6d199d84606e15454b83d473eae8d26f93b7f5661e7e',
  }]],
  verify(book) {
    arenaSurvey.verify(book);
    checkDescentBearings(book);
  },
};

// Replace the two old bridge fragments only in editions that include the new drop.
// 新版断桥指引接到上下两层桥面，旧版继续使用原来的两段轨迹。
const retiredBridgeTrails = new Set(['walk-195ac4d8189dc2', 'walk-b35668b77b96cd']);
const mountedSurvey = {
  ...descentSurvey, tool: '1.0.0-alpha.76',
  directions: 203, approaches: 266, joins: 117, turns: 66,
  complete: '042f855ab1cef9209ad485437d2a173050fbe821be489058ac33bfbf5275469b',
  fragments: [
    ...descentSurvey.fragments.filter(([id]) => !retiredBridgeTrails.has(id)),
    ['walk-d8abae4436dc6c', {
      from: 'grace_rauh_ancient_ruins_east',
      sha256: '5f222fe7ab078e6713f248ea121bd134da9c34bab3f103b11ff2dc5398f5e1b6',
      proof: '352285532176a07d243e3541e370991b1eac8e46a5c7b6faa63a33b85eb16657',
    }],
    ['walk-4131e1119c6e94', {
      from: 'grace_rauh_ancient_ruins_west',
      sha256: '6837b78622147aa0952d86ad849dbd52ef44802be0e6419e09377a6884bc28e5',
      proof: '086b84c3212a13f9aae56c4d5723f2160125c5b007bf5cf3c7a657385fbb727a',
    }],
    ['walk-67d55dec05458e', {
      from: 'grace_rauh_ancient_ruins_base',
      sha256: '4963e889d8befb4f4f01db5d799a831b727ba379c9c17c3ae3083118e59df750',
      proof: '7f971ad0e257374980d15057f2153274ecbfcb54e9dd912ca804b26c6e615559',
    }],
    ['walk-8acc64227fe054', {
      from: 'grace_scadu_altus_moorth_ruins',
      sha256: 'bcf99c9b079e65188a8d98357023edcf3b6cf5a754c0afdbc861ef0275334298',
      proof: 'f003f1d00956fb9e522715b5cf8d1408ad5884d542e3c0948c87607fa4a174f4',
    }],
  ],
  verify(book) {
    descentSurvey.verify(book);
    checkMountedBearings(book);
  },
};

const riverSurvey = {
  ...mountedSurvey, tool: '1.0.0-alpha.77',
  directions: 207, approaches: 272, joins: 118, turns: 68,
  complete: 'e20542b587ebeec6ccf0547804d9fb960065f912968e5cf7f526aaf2456b7096',
  notices: [159, 'e3972bfb2fdc82a6d93762df890fb7b6ee3662e3a4d829edbeb9fb911be453e1'],
  fragments: [
    ...mountedSurvey.fragments,
    ['walk-6188334625049b', {
      from: 'grace_scadu_altus_abyssal_woods_woodland_trail',
      sha256: '08d5480c966ab7f26fcfb089b3e926515bd62bfe7cffce792e19c87d28961e92',
      proof: 'ffaab64ffc7ede02aa6f405ef2a01d7329f584e2991e972fd7045e9c5098daf7',
    }],
  ],
  verify(book) {
    mountedSurvey.verify(book);
    checkRiverBearings(book);
    const cave = book.pairs.grace_limgrave_main_coastal_cave;
    assert.equal(cave.grace_church_elleh, 'grace-3463d8183ecc55');
    assert.equal(cave.grace_gatefront, 'grace-dc87b370c1f5d4');
  },
};

const ashSurvey = {
  ...riverSurvey, tool: '1.0.0-alpha.78',
  directions: 210, approaches: 276, joins: 119, turns: 70,
  restrictions: '69424cc43d44375105aaa8499d4bd24641ff1ae201c00544e5b777ecd5d224d9',
  complete: '9f33c52bcd15a6100f762ac97a4e2f16f8ea657c6958310c40127edd7ce5852b',
  fragments: [
    ...riverSurvey.fragments,
    ['walk-8ca100dd739470', {
      from: 'grace_leyndell_royal_capital_leyndell_ashen_capital_east_capital_rampart',
      sha256: 'fa2a1135fd6bd3ad10edba0bd667750a54b7eeb7f1d4c43718d07a5c1c607222',
      proof: '5778da315e02f55175870c5902b6025d78ac2c7d0028a0b370adcbd32a574daf',
    }],
  ],
  verify(book) {
    riverSurvey.verify(book);
    checkCapitalBearings(book);
    checkShadowReturns(book);
  },
};

const returnSurvey = {
  ...ashSurvey, tool: '1.0.0-alpha.79',
  directions: 212, approaches: 279, joins: 119, turns: 73,
  complete: '8460c97cff041e035e83f61b5571ce677a0d00b51761d39719fd5427e3bd8fac',
  notices: [160, '73b5e1c0a19b349515fcca2739b395d5fab84310a09140190445477a6e1facbf'],
  verify(book) {
    ashSurvey.verify({...book, forgeReturns: true});
    const {pairs, restrictions: {gates}} = book;
    assert.equal(pairs.grace_ainsel_river_main_ainsel_river_downstream.grace_ainsel_river_main_ainsel_river_sluice_gate,
      'grace-e45411b6c3b527');
    assert.equal(pairs.grace_limgrave_main_highroad_cave.grace_limgrave_main_agheel_lake_north, 'grace-3f9a8a7ab1dac4');
    // The water gate lift bypasses the boss arena. Keep the seal on both arena routes.
    // 从下游乘升降机回水门可以绕开战场。通往战场的两条路线仍须核对封印。
    assert.equal(gates['grace-e45411b6c3b527'], undefined);
    for (const route of ['grace-92692f4071affc', 'grace-7dfbbef7a3f78d']) {
      assert.deepEqual(gates[route], ['flag:12010800'], route);
    }
  },
};

const caveReturnSurvey = {
  ...returnSurvey, tool: '1.0.0-alpha.80',
  directions: 213, approaches: 281,
  complete: '7c646628a4a9c2041f972ebe9ceb7b9448b47f6ac8c6d317cba72cd88efafd28',
  restrictions: 'f342150814b073d6f26b69b65a810af09f8b836c2741dbbdef1baa771a4f4517',
  notices: [162, 'cf300098202bb53fc928e6d600cfe093173d545f6bcfc7709aecdfcf0e2d9972'],
  verify(book) {
    returnSurvey.verify({...book, graveReturn: true});
    checkCaveReturns(book);
  },
};

const rhiaSurvey = {
  ...caveReturnSurvey, tool: '1.0.0-alpha.81',
  edges: 103, directions: 212, approaches: 279, joins: 118, turns: 72,
  complete: '61cd6445e6ac6ed05bfc62ef2bd68c8cc5054101b096670b1f5e87ca337749b1',
  references: 'b8e2b3dbb2d9ab71825a8336830e5aa176b5268914fc949875b79d517a8f9bc9',
  notices: [163, '99d48a51f910034f6727313e47b7cfe87abf9a72aeae81896035bbfc72af6c7b'],
  verify(book) {
    caveReturnSurvey.verify({...book, rhiaReturn: true});
    checkRhiaReturn(book);
  },
};

// Eleven early passages have individual approvals. Preserve their route and transfer measurements.
// 早期逐条登记的通道中有十一条修正了高差。保留原有的距离、步序和换层凭据。
const revisedElevations = new Map([
  ['grace-f2ac69fc634085', [139, '8afd725887bf090634fd69051d69a44a9e647b1c5ce2e49f9d995fa9f08667e2']],
  ['grace-00fea1a956e918', [35, '44965d954210579e130f01aff6edd341a67fa86db4f46a8b717e9f22209d13c3']],
  ['grace-250fdfe2677814', [35, '5f89b8631b2fd21de7f873a6c47ce30667887c6c68de94aeedac8d66de13f9b3']],
  ['grace-3eb3604dfcde2e', [58, '5634ad7770111c77d3b03d5fcd067b2b2214a5db5de8744fd7d392e3e7318f19']],
  ['grace-45c075e6b77edc', [58, '571903d54a796e291346d9f20d78bba6d47a936d27f03d685e5f41aefbcc2e33']],
  ['grace-8b4c0e11e8b0a6', [120, '83ea7415a6acb161309ca3374b1dc7d196c8655dd904ee91913197a9aec50472']],
  ['grace-b9331bf5ce710f', [120, 'ebb757bcf37dd35cc9e6c789f8744d7b0c569dfc9e4b0d39a7a4b3327b99a205']],
  ['grace-51f4d9cfcde02f', [11, '529a8aeaf9cbe75902412b8f80c9c7fef8d51c47e44f9fe8db9130cf29ed2701']],
  ['grace-a6b19e760aec41', [11, '1339432d90e5288c347b7da6f59e96edd52e6901d7a90be410e9daed1faecf89']],
  ['grace-f05f90f3206965', [58, 'c887bce3027db6e115868d18845f3e61ef7e14ada52fb698a11e644097968e62']],
  ['grace-f31a97459469a8', [58, 'b3f581b8b6b27e19d4c4d47a8a584f88bad62a9ece9725e4c60a22c47c4b6a0c']],
]);

const templeSurvey = {
  ...rhiaSurvey, tool: '1.0.0-alpha.82', elevations: 2970,
  routes: rhiaSurvey.routes.map(([id, route]) => {
    if (!revisedElevations.has(id)) return [id, route];
    const [relief, sha256] = revisedElevations.get(id);
    return [id, {...route, relief, sha256}];
  }),
  restrictions: '7549e4299b7684cf2d51ea356f0b7bd142a7efe1a4c29bf16f7d22866fe27ed6',
  notices: [164, '63cb78a765ebf2d16de02c9d91f0c7a01ef5ba23549f341e6e8c9077d0241f71'],
  verify(book) {
    rhiaSurvey.verify(book);
    checkTempleDescent(book);
  },
};

const mountainside = 'grace_gravesite_plain_jagged_peak_jagged_peak_mountainside';
const summit = 'grace_gravesite_plain_jagged_peak_jagged_peak_summit';
const peakSurvey = {
  ...templeSurvey,
  directions: 213, approaches: 281, turns: 73,
  complete: 'bbaa72f2f5ed71ca4d45fa9993415c347cc3a38ec54e2628cdd4300731df1ad3',
  fragments: [
    ...templeSurvey.fragments,
    ['walk-372225838642a2', {
      from: mountainside,
      sha256: 'e0c111444b3eb1a3cd15dd7fc2decb16682c9daa13b45009e2b26e11151c01ab',
      proof: '6bd860ffdf80c89668d30cb447ab249c6a1e11a7682148ae7873252b752846b4',
    }],
    ['walk-dade05eed9cf9c', {
      from: summit,
      sha256: '1a31d06d0133df76bcefd40525beded19f646044b7a003408ae403f052c87771',
      proof: 'b2f77dcbe4aea0a8ebbb3cbfeea1504edddaaf381d1ef7a1aad7b29b7052fe1d',
    }],
  ],
  verify(book) {
    templeSurvey.verify(book);
    checkJaggedAscent(book);
  },
};

const academyAndSewerSurvey = {
  ...peakSurvey, tool: '1.0.0-alpha.84', elevations: 2974,
  notices: [168, 'f9fa74c59bd304a76204e0d60a1bd1c9bbb228e07ffd0d44d2696926fec022d7'],
  verify(book) {
    peakSurvey.verify(book);
    checkAcademyAndSewerReturns(book);
  },
};

const promenadeSurvey = {
  ...academyAndSewerSurvey, tool: '1.0.0-alpha.85', elevations: 2975,
  restrictions: 'b7fdaad76cc95b230617e6c158b8db1c2ca6ac5ddb73a33b80c0eda1babed3a7',
  notices: [169, '436b3e8aa9a94846f3c92d026ec7b5df6a1710a0be582bec96238581d32a84f5'],
  verify(book) {
    academyAndSewerSurvey.verify(book);
    checkHaligtreeLift(book);
  },
};

const churchSurvey = {
  ...promenadeSurvey, tool: '1.0.0-alpha.86', elevations: 2976,
  notices: [170, '662ff6e3b252c5077bc4cba6b08907ad75ddb4017e5aa9e894c7642986a04f4b'],
  fragments: [
    ...promenadeSurvey.fragments,
    ['walk-7a3d5dc88295dd', {
      from: 'grace_leyndell_royal_capital_main_divine_bridge',
      sha256: '25554fa05ba3fff186f6c71cc1f25b349ba91fedc2828f8129d5c3143aee557d',
      proof: 'a84cba7422139b217bc4cc2a902efc9b3f3771efa3d4d4cdb2482c6abdbda087',
      entrance: {part: 0, point: 35, anchor: 'a25b69a71ecbc776a80a262c', meters: 80},
    }],
    ['walk-9a6b7a47bd5391', {
      from: 'grace_leyndell_royal_capital_leyndell_ashen_capital_divine_bridge',
      sha256: 'f19ce959cbd955d926811788151beb59ce170beb4e2282000e700b32cb27d054',
      proof: 'b3371e38ab6411019b3418e963fbb1aace3c248d9077976ae662868bf22df1e4',
      entrance: {part: 0, point: 29, anchor: '595663d05fddf42ad0971cc2', meters: 76},
    }],
  ],
  verify(book) {
    promenadeSurvey.verify(book);
    const from = 'grace_elphael_drainage_channel', to = 'grace_elphael_haligtree_roots';
    const id = 'grace-bf0fcc058bf38e';
    assert.equal(book.pairs[from][to], id);
    assert.deepEqual(book.routes[id], [from, to, 223, 110]);
    assert.equal(book.pairs[to][from], 'grace-3bd19a5779c44b');
    assert.match(book.notices[id], /教堂屋顶.*横梁.*东侧平台.*西北.*升降机下行.*单向落差/);
  },
};

const gaolSurvey = {
  ...churchSurvey, tool: '1.0.0-alpha.87',
  directions: 216, approaches: 287, turns: 79,
  complete: '4c371cb87ee33af1e27761410b516f0f23d4518473738a7c596ebaf12db6c70d',
  verify(book) {
    churchSurvey.verify(book);
    const cave = 'grace_caelid_main_gaol_cave';
    const {directions} = book.waypoints;
    const exits = directions.filter(([from]) => from === cave);
    assert.equal(exits.length, 3);
    for (const [, to, text, requires, {before, after}] of exits) {
      const incoming = directions.find(([start, end]) => start === to && end === cave);
      assert.deepEqual(incoming[4], {before: after, after: before});
      assert.match(text, /向南|朝南/);
      assert.match(text, /窄石沿.*短跳.*尚未在游戏中实测/);
      assert.match(requires.join(''), /两把石剑钥匙.*联机雾墙/);
    }
    const east = 'grace_rauh_ancient_ruins_east', west = 'grace_rauh_ancient_ruins_west';
    assert(!directions.some(([from, to]) => from === west && to === east));
    if (book.rauhDescent) return checkRauhDirection(book);
    const descent = directions.find(([from, to]) => from === east && to === west);
    assert.equal(descent[4].after.anchor, 'e2fa959dc65819c6ff340dcf');
  },
};

// Return trips from the cave reach a lower shelf than the inbound trails.
// 出洞时会落到更低的西岸岩台，因此返程只复用洞内实线。
const abandonedCaveSurvey = {
  ...gaolSurvey, tool: '1.0.0-alpha.88',
  directions: 218, approaches: 291, joins: 120, turns: 81,
  complete: 'b25b15bc068794feca8a62ec2aba23333d2ece7e167535f2ee35b6c4b040baec',
  fragments: [
    ...gaolSurvey.fragments,
    ['walk-a968f5b4a61799', {
      from: 'grace_smoldering_wall',
      sha256: 'f557f138ed4da0223ab3da352a918c0e35168454617a92e6ff81c01eac4f4e98',
      proof: '6d4d4aaadd5c0067fea5995b60977a57056152cc977782603874cb7d14ed477f',
    }],
    ['walk-bc019e472f0931', {
      from: 'grace_caelid_highway_south',
      sha256: '8a5cdab2527bc431c6ff9c9268219fc57215182162306e33e751aac58f8ab6ea',
      proof: '5dbe7b1ebdb6b54324b5a185ac510fc442728be3fb074f64e3074ec5f32f2f18',
    }],
  ],
  verify(book) {
    gaolSurvey.verify(book);
    const cave = 'grace_caelid_main_abandoned_cave';
    const inside = ['walk-e880c44f61e7c6', 0, 4];
    for (const [to, upper, lower] of [
      ['grace_smoldering_wall', ['walk-9b04ac95327069', 0, 62], ['walk-a968f5b4a61799', 0, 86]],
      ['grace_caelid_highway_south', ['walk-6997a0317a5a9d', 0, 257], ['walk-bc019e472f0931', 0, 294]],
    ]) {
      const incoming = checkBearing(book, to, cave, [], /树枝.*东岸洞口.*坡底.*猩红腐败/, upper, inside);
      const exit = checkBearing(book, cave, to, ['如果入口出现联机雾墙，请先结束联机。'],
        /窄石沿.*步行通过低矮处.*跳出洞口.*粗树枝.*西岸岩台.*尚未查明.*尚未在游戏中实测/, inside, lower);
      assert.deepEqual(exit.before, incoming.after);
      assert.equal(exit.after.join, true);
      assert.equal(exit.after.anchor, 'cf150d5c3cf5431d35d10826');
      assert.notEqual(exit.after.anchor, incoming.before.anchor);
    }
  },
};

const liftAndLedgeSurvey = {
  ...abandonedCaveSurvey, tool: '1.0.0-alpha.89',
  directions: 221, approaches: 297,
  complete: '5bd96268994a5a9c39d48fd100d7817517cf62fc81e4f9d73e463a8ad8901b00',
  restrictions: '8d577e3bb20a19a3d1434d34c14f38c7d306c0fd5e3191dcce5510ec25346736',
  pickups: {
    ...abandonedCaveSurvey.pickups,
    sites: 1386, routes: 1353, shadow: 361, underground: 18, preserved: 900,
    bindings: '98d1cc1d535789f56377e75d9e7905213458bfaa5a65091d0386bdae3f366737',
    evidence: 'e949320d30b5797094d3ff486ea238cf19a10e76fbdbfbbd7fafa12ccd0f133e',
  },
  verify(book) {
    abandonedCaveSurvey.verify(book);
    const room = 'grace_scadu_altus_midra_s_manse_second_floor_chamber';
    const library = 'grace_scadu_altus_midra_s_manse_midra_s_library';
    checkBearing(book, room, library, ['须从二楼栏杆旁放下捷径梯。'], /捷径梯.*书架.*长梯/,
      ['walk-4e37ff209f007d', 0, 1], ['walk-32f9e7c9b817c8', 0, 12]);
    checkBearing(book, library, room, ['须已从二楼小房间北侧放下捷径梯。若梯子还收着，就无法从下方攀爬。'],
      /长梯.*大挂画.*捷径梯/, ['walk-32f9e7c9b817c8', 1, 8], ['walk-b6316de4962920', 0, 1]);
    checkBearing(book, 'grace_chamber_outside_plaza', 'grace_impassable_greatbridge', [
      '仅限单人徒步。须在拉塔恩祭典开始前，或祭典结束且城内恢复常态后，确认西北塔门已经打开。',
      '先清掉附近敌人，补满生命和体力，保持轻或中等负重。建议装备长尾猫别针。',
      '第一跳要在空中转向，落点很窄，偏离岩台可能摔死。护符不能防止致命坠落。地图依据地形推算跳法，尚未在游戏中实测。看不清落点就留在墙内。',
    ], /单向跳落.*西北塔门.*断墙.*空中转向.*断口/, ['walk-532053783ca929', 0, 32], ['walk-eaa819f0f4683e', 0, 42]);
  },
};

const arenaExitSurvey = {
  ...liftAndLedgeSurvey, tool: '1.0.0-alpha.90',
  directions: 223, approaches: 301,
  complete: 'f8b4307954646bafc11517e4aae7fdb062a8b250ec89f10c701762a876a3ff39',
  restrictions: 'f6dd0e102736caa14e2a3f9479d7a1dc9bae1b6cbe8665eef23e224da6faef33',
  pickups: {
    ...liftAndLedgeSurvey.pickups,
    sites: 2153, routes: 2117, rebuilt: 413, seams: 305, shadow: 636, underground: 61,
    preserved: 1568, aligned: 96, outbound: 175,
    bindings: '3106faa74be8e297cfb95f37383d31ac57eff33b42bad653b63681ce8f4a6908',
    evidence: '80ec82a11978cf0108076935898c382d7c9160ef14b16e06ea4f969eb56021fe',
  },
  verify(book) {
    liftAndLedgeSurvey.verify(book);
    const {gates, thresholds, returnVia} = book.restrictions;
    // Two Haligtree pickups use a separately verified ladder to bypass their one-way drops.
    // 圣树镇的两处取物点经已核准的梯子绕开单向落差。
    assert.deepEqual(returnVia, {
      'walk-d2ba0562eed4c7': ['walk-dfc0b72abb3c9d'],
      ...(book.ladderReturns && {
        'walk-275231314793f7': ['walk-3959d4cc5125dc'],
        'walk-0c8414947e0bd9': ['walk-3959d4cc5125dc'],
      }),
    });
    for (const [id, flag, end] of [
      ['walk-02db5a258ea989', 'flag:14000850', 1],
      ['walk-01810e825cd807', 'flag:2049480800', 4],
    ]) {
      assert.deepEqual(gates[id], [flag]);
      assert.deepEqual(thresholds[id], [[flag, end, end + 1], [flag, end + 1, end]]);
    }
    checkBearing(book, 'grace_elphael_inner_wall', 'grace_elphael_drainage_channel',
      ['沿途须穿过猩红腐败池，并从树根往下跳两次。请备好能解除猩红腐败的道具或祷告。'],
      /粗树根.*另一条树根.*梯子/, ['walk-7fe830626097f1', 0, 53], ['walk-cb976310aa8e4f', 0, 7]);
    checkBearing(book, 'grace_farum_dragon_temple_rooftop', 'grace_beside_great_bridge',
      ['屋顶和梯子下方有战鹰，穿过古龙所在的圆形石台时要避开落雷。升降机停在上层时，可用下层拉杆召回。'],
      /倒塌石亭.*廊柱.*升降机.*上行/, ['walk-369437903ce804', 6, 14], ['walk-cb378305dbaee8', 0, 10]);
  },
};

const hillsideSurvey = {
  ...arenaExitSurvey, tool: '1.0.0-alpha.91',
  terrain: '868765f9a01931ee8f6f3836ce9a6878b46f4261b9924c39be48816b3bca308d',
  directions: 225, approaches: 305, turns: 82,
  complete: '76a649c138b0ba3f239b15c0727a1811a7a2a18a2efab1c4b72af9ac3ad35c54',
  restrictions: 'e4b4973ac992f9164b0e4464b16af0d2fbe1f294e44d0706cf2d50f5c013a2af',
  pickups: {
    ...arenaExitSurvey.pickups,
    sites: 2612, routes: 2562, shadow: 790, underground: 95, preserved: 2013, caves: 205,
    bindings: 'a7ac02c3d799aa05d79f91b21b50fa0c02a013bcdd15eea9ec005a02e87449e5',
    evidence: '9fb872830cc5d5188990226386553d2b04d816bb28f4a10aac652a84c823696f',
  },
  verify(book) {
    arenaExitSurvey.verify(book);
    checkBearing(book, 'grace_farum_tempest_facing_balcony', 'grace_crumbling_farum_azula_main_dragon_temple',
      ['沿途要从断柱跳下。拱顶附近有弓箭手，请先找掩体避开箭矢。'],
      /朝东跳约 3 米.*朝东跳约 4 米/, ['walk-56dfd581b67a1a', 7, 9], ['walk-013aaffa23cd26', 0, 1]);
    checkBearing(book, 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside',
      'grace_leyndell_royal_capital_main_lower_capital_church',
      ['王城尚未化灰。请先从大道旁露台下井，沿途打开井底铁门和地底大道入口的木门。'],
      /水井.*排水口.*跳约 5 米.*水道.*短梯/, ['walk-8cbf40fb74e9ce', 0, 8], ['walk-1e008c07aea1d1', 0, 4]);
  },
};

const liftReturnSurvey = {
  ...hillsideSurvey, tool: '1.0.0-alpha.92',
  restrictions: 'b1d085449f1279c4d0f85c1f307656fc6266a6479bfae996192b4d5855287db2',
  pickups: {
    ...hillsideSurvey.pickups,
    sites: 3138, routes: 3083, shadow: 924, underground: 99, preserved: 2124,
    detours: 410, returnRides: 312, returnClimbs: 60,
    bindings: '2b4768889cacbbf400382e0fa2153e376e4ab1bffa038f318d450e59aa53d459',
    evidence: 'e26c8d3d72520b07f3bb14c47be4b26df231028563935da2762374cace77ffe6',
  },
};

const prayerRoomSurvey = {
  ...liftReturnSurvey, tool: '1.0.0-alpha.93', elevations: 2978,
  verifyReturns: checkPromenadeLadders,
  restrictions: '079ef0f28aeb25d5b3df08e9d2027f5a71ad7203af6a44e199b4ca332c7a8b99',
  notices: [172, '38f7d6503067c32b4245ded8605a60484e98f87705ad808c2b5353397e6d3bed'],
  pickups: {
    ...liftReturnSurvey.pickups,
    sites: 3343, routes: 3283, shadow: 948, underground: 99, preserved: 2124,
    detours: 610, rerouted: 12, aligned: 96, caves: 205, outbound: 175,
    returnRides: 312, returnClimbs: 344,
    bindings: '65e324057a0fdfbd3b478f7e53c5387c1e6bc0977f0569c0bb075240cf6ed335',
    evidence: '1198fc1eceb8672a04db51e4cb2dd6e8f3e75f7df225006f74f500e9e49dc59b',
  },
  verify(book) {
    liftReturnSurvey.verify({...book, ladderReturns: true});
    checkPrayerRoomPassages(book);
  },
};

const ceruleanSurvey = {
  ...prayerRoomSurvey, tool: '1.0.0-alpha.94', elevations: 2979,
  directions: 224, approaches: 303, joins: 118,
  complete: 'f241034f5a9bde9bcbd16aecfd8982d1552cb095eea8e56850247f62aec0ce84',
  restrictions: '9e296d5a451b70cd96549368fc88dbe750b45e872c4053fa68e4d89157339e0b',
  notices: [173, '0233e754cc15a8b53c29a82fd9e8b992bb898786c32de4223d07753b61479b1f'],
  pickups: {
    ...prayerRoomSurvey.pickups,
    sites: 3739, routes: 3677, shadow: 1232, detours: 1004, outbound: 0,
    returnLeaps: 175, returnThresholds: 30,
    bindings: 'bd710cafd20b01a4a24b303cd0c66a7ea253cee02dbb9c3431821038f355dd08',
    evidence: '55ec614f3ee88282305c547f194743f1c19fb97f58880887271b35fe494cd3fb',
  },
  verify(book) {
    const returnVia = checkZamorReturns(book.restrictions);
    prayerRoomSurvey.verify({...book, restrictions: {...book.restrictions, returnVia}});
    checkCeruleanDirection(book);
  },
};

// All twenty pickups return through one trail below the Zamor Ruins.
// 萨米尔废墟的二十处取物点共用下方的返程小径。
export function checkZamorReturns({returnVia}) {
  const remaining = {...returnVia};
  for (const route of [
    'walk-0087ed1d10bc6e', 'walk-21e69ae61c5e6a', 'walk-3116f2eca84ab2', 'walk-325e345459e8c6',
    'walk-42a158949a35ef', 'walk-4766e206dd6980', 'walk-52411f5c270210', 'walk-5341f5d8acf0b1',
    'walk-636f07c3b7a2e2', 'walk-85ad319535c466', 'walk-8654703be6f012', 'walk-8d701dcb9f3d1d',
    'walk-aaa6a05b5186d1', 'walk-adf7f663e0ce61', 'walk-af2bae925a4c27', 'walk-c8e94c258ac523',
    'walk-c92011e4c22313', 'walk-de8cf0628f1124', 'walk-f1c4c591a20401', 'walk-fbd9a5858f3afb',
  ]) {
    assert.deepEqual(remaining[route], ['walk-0611d57b119c1b'], route);
    delete remaining[route];
  }
  return remaining;
}

const wyndhamSurvey = {
  ...ceruleanSurvey, tool: '1.0.0-alpha.95', elevations: 2980,
  directions: 223, approaches: 301, joins: 116, turns: 80,
  complete: 'f70e51a4c4aa6148fbdfe049b6077861a8b6679ec1d0bb26a11b1acac02090f8',
  restrictions: '2aab99e9d1a6126978e06824f6e6e093d8067c57bd712b4e2b5e8276dfaa7f94',
  notices: [174, 'f09ecd1de0fc4b826fc75228bcd576ef225c26b9cfc6a3cac65ca0bc469dcad5'],
  pickups: {
    ...ceruleanSurvey.pickups,
    sites: 3781, routes: 3719, shadow: 1264, detours: 1046,
    preserved: 2120, rebuilt: 417, jumps: 95,
    returnArenas: 167, returnCoast: 92, returnSteps: 37, returnClimbs: 390,
    bindings: '62f8a4647c07841da4691e48030973f55cc866f963807ecf39fd8a87881e05eb',
    evidence: '37e22f791472e1a29e1d92521d32fe3814db302a3006e97a445bd015b7d8ed85',
  },
  verify(book) {
    // The Shaded Castle pickup returns by a nearby ladder without reversing the drop.
    // 日荫城的取物点可以绕到附近的梯子返回，原来的落差只许下跳。
    const {'walk-89730dcde5b326': ladder, ...returnVia} = book.restrictions.returnVia;
    assert.deepEqual(ladder, ['walk-06744784a9a75b']);
    ceruleanSurvey.verify({...book, restrictions: {...book.restrictions, returnVia}});
    checkWyndhamDirection(book);
  },
};

const bowerSurvey = {
  ...wyndhamSurvey, tool: '1.0.0-alpha.96', elevations: 2981,
  restrictions: 'e855f5a8f981e3e321e4f7f9eff765858bad7ac7e166565c86c62c9db1355060',
  notices: [175, '11952e9971570a3d3f7e0c4e06b24891732852f19163cf983a665f15c60eb33e'],
  pickups: {
    ...wyndhamSurvey.pickups, sites: 4112, routes: 4017, shadow: 1447, underground: 109,
    preserved: 2280, groundApproaches: 138,
    bindings: '9285fe4fe8055cf98add1db0591941404b76150d297b4816d094b31ded9a23a6',
    evidence: '3e97fbe0f8992ee4484d92e9029575b8455b499e9b60ce73a1f9e7363b27fdb7',
  },
  verify(book) {
    wyndhamSurvey.verify(book);
    checkBowerDirection(book);
  },
};

const moorthSurvey = {
  ...bowerSurvey, tool: '1.0.0-alpha.97', elevations: 2985,
  directions: 221, approaches: 297, joins: 114, turns: 75,
  fragments: bowerSurvey.fragments.filter(([id]) => !['walk-f5331ec96d91be', 'walk-5e29117e9966c0'].includes(id)),
  complete: 'cfbb6bbbffc05e38bad770364695cb3589880ff1b7a9defb13ad2523c9a3ec2e',
  restrictions: '44545358d9f40a168ae7e42f316f23446daf1dcef640ec978bb777acb397bde0',
  notices: [179, '98caff90c5272d250de6dade59747f7468986bdd4d9dc3f5426d37ccdd94804f'],
  pickups: {
    ...bowerSurvey.pickups, sites: 4380, routes: 4285, shadow: 1449, underground: 117,
    branches: 91, detours: 1223, returnSteps: 152, caveSlopes: 2,
    bindings: 'f309be1939fb3ce9f032e711779a229fb73932c49d186bfc1b4bb326831b42ba',
    evidence: '597f78d406b75889012f153ecd8b9495097ac089ea7dee50fcb6a0f0450a8f54',
  },
  verify(book) {
    bowerSurvey.verify({...book, restrictions: checkCharoReturns(book.restrictions)});
    checkCliffroadDirection(book);
    checkRivermouthDirection(book);
    checkMoorthDirections(book);
  },
};

const ellacSurvey = {
  ...moorthSurvey, tool: '1.0.0-alpha.98', elevations: 2987,
  edges: 102, directions: 219, approaches: 293, joins: 112, turns: 73,
  fragments: moorthSurvey.fragments.filter(([id]) => !['walk-7b91f3a70a3232', 'walk-106fd14292b1a9'].includes(id)),
  references: '6e015705faad28a5175f8398af7f3fa0f16e363b9b78ba37b926d51ac45a8e23',
  complete: 'df43a1d4039bd313f26f9c9b7ff216efe12de71cc26c4ab9f4a66718f10daa32',
  restrictions: 'aebdcc0b4bfcf63518465ea213025ddaf3e2ec3c654511d3402e3a1ca0711dc1',
  notices: [181, '8791af5d6cbbe6990ddbe185c6b130975239d4838d05687c572b803396256e41'],
  verify(book) {
    moorthSurvey.verify({...book, restrictions: checkEllacOutlet(book)});
    checkShadedDirection(book);
  },
};

const pipeSurvey = {
  ...ellacSurvey, tool: '1.0.0-alpha.99', pipeOutlet: true, outlets: true,
  restrictions: 'a5e1e13a52dfd0cd76e6074f67cfafe8c7f2d9bf3a1f05bf400531f12d9ff916',
  pickups: {...ellacSurvey.pickups, evidence: '66a9bf15920c930c03a292021535b649582cc396fb4d85aca824a17c80a57aff'},
  verify(book) {
    ellacSurvey.verify({...book, restrictions: checkPipeReturns(checkPickupOutlets(book))});
  },
};

const wheelSurvey = {
  ...pipeSurvey, tool: '1.0.0-alpha.100', wheel: true, elevations: 2988,
  edges: 101, directions: 218, approaches: 291, joins: 111, turns: 71,
  references: '0be98199ba7a1eceae617f820c8c6b3a04b74ab32cd5b638f9470f56651370d2',
  notices: [182, '345965483588f94db25dad4e2269057debbcf6dc94a8a8649454bf6d6c8f0833'],
  complete: 'a3b0d82d3342a2fe8e5a78e01306c5cf50d90e448c798455dc8fba4707c4b2ac',
  restrictions: '66140fbfb7a6fe6dd55cd40b7ae4ff84b12bf60a60958ca79d5dc810a96c9122',
  pickups: {
    ...pipeSurvey.pickups, sites: 4403, routes: 4308, preserved: 2303,
    bindings: '4410427a3505912ed9b016f52af14d747101f28523729ebdded61caa79aebc04',
    evidence: '6948fb2e0204c3ac5760a424f99631b91bf205eac62e5f73d1c258e0399e0610',
  },
  verify(book) {
    pipeSurvey.verify({...book, charoDescent: true, restrictions: checkWheelReturns(book)});
  },
};

const prefixSurvey = {
  ...wheelSurvey, tool: '1.0.0-alpha.101', prefixes: true,
  restrictions: '8a6b10b9efcd416164c490439b92d24fa7b956cab08427a3887267ff9534b403',
  pickups: {
    ...wheelSurvey.pickups, sites: 4472, routes: 4377, preserved: 2372, shadow: 1488, underground: 128,
    bindings: 'e50baa3254db328402ad8b1e8fdd28e55fda9ef6da9ddcb9ad6543b0510b41d3',
    evidence: '12c0b2da40c8bd5e10b5e45689de4da363bb31e163e53abe2ed16d58afd6c112',
  },
  verify(book) {
    wheelSurvey.verify({...book, restrictions: checkPrefixReturns(book)});
  },
};

const rootSurvey = {
  ...prefixSurvey, tool: '1.0.0-alpha.102', elevations: 2989,
  edges: 100, directions: 217, approaches: 289, joins: 110,
  references: 'c82db5564a50c4d1bec21c0a0af0c32b5bc43d9a25feeb393e2c93fc0b586b72',
  notices: [183, '5802657f37b22f2e2131a9e62f33ca0828107d83f78cde96399930784f894456'],
  complete: '69040e08771571406dd64c0f67a496473f151c0a9ccc549194c079f7d5a46371',
  restrictions: 'ee96813daf2c20189851fae604d6b94068828fe229f1d3402607672eecfab772',
  pickups: {
    ...prefixSurvey.pickups, sites: 4517, routes: 4422, preserved: 2380, shadow: 1529,
    detours: 1260, returnThresholds: 38,
    bindings: 'b2dac31b2337515f3032f6e6b2d9834a041d3058fa7cfb7449b88f869ad26a58',
    evidence: '41dd917a861b72405eb061b3ae70d41fb0badb46f3aaa9fc03059ebe1cfda98f',
  },
  verify(book) {
    checkRootDirection(book);
    prefixSurvey.verify({...book, restrictions: checkSluiceReturns(book)});
  },
};

const rauhSurvey = {
  ...rootSurvey, tool: '1.0.0-alpha.103', elevations: 2990,
  edges: 99, directions: 216, approaches: 287, turns: 69,
  fragments: rootSurvey.fragments.filter(([id]) => id !== 'walk-d8abae4436dc6c').map(([id, part]) =>
    id === 'walk-4131e1119c6e94' ? [id, {...part, entrance: {
      part: 0, point: 113, anchor: 'e2fa959dc65819c6ff340dcf', meters: 376, landmark: '断桥下层',
    }}] : [id, part]),
  references: 'cfcb97cc0ec4d25ad2f122c771ccac1cff8d88377d204d610b9567b4888b4d51',
  notices: [184, '9e1ae5daaa512e2a75f8d6a2018c6190369147a480d3f60c25c9a7be304e8a4e'],
  complete: '170e4f0c5aa1c1663a69a0765458cb0f7fc5a587f8c93321d5144dc0d31251aa',
  restrictions: '188a7037ed9c4264d7ca0db9aaef725daeae6b58e6c932f6a3112dcf25b39973',
  pickups: {
    ...rootSurvey.pickups, sites: 4554, routes: 4446, preserved: 2404, shadow: 1545, returnRides: 333,
    bindings: 'a354e090c220f79cc00d146c09eeb564fb74c6e511c69340c37c013120ba706b',
    evidence: '2de782eea679139a8cb1f4c52ab5ab024bb67b7c74f1eb47b53541e7f317c0ff',
  },
  verify(book) {
    rootSurvey.verify({...book, rauhDescent: true});
  },
};

const fissureSurvey = {
  ...rauhSurvey, tool: '1.0.0-alpha.104',
  restrictions: '6ee7e9b8022c8a12e8671456daf92b57d3c7293aacef2b3bf2480668d84eaada',
  pickups: {
    ...rauhSurvey.pickups, sites: 4738, routes: 4630, preserved: 2526, shadow: 1609,
    branches: 127, passageTurns: 36, liftStops: 26, movingExits: 37, platformSequences: 85,
    returnRides: 357, returnClimbs: 392,
    bindings: '32a33af326bc8036acffedba26d25f19fe10bbc65896831f11d2ef8b5aaddec9',
    evidence: 'bf559a0dc079128b965024b940d6c2fe94bbcef970e230510ff0d63a58122fda',
  },
  verify(book) {
    rauhSurvey.verify({...book, restrictions: checkTurnReturns(book)});
  },
};

const viaductSurvey = {
  ...fissureSurvey, tool: '1.0.0-alpha.105', elevations: 2991,
  edges: 98, directions: 215, approaches: 285,
  references: '624078012f252ed41342875dc605b34a65dc57286ba3026c6512a73e791a254f',
  notices: [185, 'c8ccfd679621fe46158ceaeb2146e62f10eed0f457d29eaa2fa88749f5b7d4f8'],
  complete: '471b26d836f1ba0e9318855def582c783c5454999548a1712bb460ea90ec5467',
  restrictions: 'eba8b7140deb7e074df06c6248c945ab7f8d41a30452e065004fc11b94fb5b6f',
  pickups: {
    ...fissureSurvey.pickups, sites: 4803, routes: 4694, preserved: 2590, shadow: 1639,
    platformSequences: 120, wellDoors: 29,
    bindings: '835116f8a9f09d2c9a14ed06f9d6774cb00c12d56a79c16b28ff76cfa04af2f6',
    evidence: '1d72503a822271cf8d2d66cfadb401cff463ce43c64c77e0363a4e5ae17e73ec',
  },
  verify(book) {
    fissureSurvey.verify({...book, viaductDescent: true});
  },
};

const windmillSurvey = {
  ...viaductSurvey, tool: '1.0.0-alpha.106',
  restrictions: '242acbd58ee396111ce9a1e065cc73af2d7d0ca8c34aa692709512ba32670a1e',
  pickups: {
    ...viaductSurvey.pickups, sites: 4883, routes: 4748, preserved: 2601, shadow: 1680,
    platformSequences: 172, stairDescents: 41, rebuilt: 419, seams: 307, returnSeams: 2,
    bindings: '4d52efd3c0ba86b6c4333d3afe99b9e1e5b84e0ddc658f0babbafcd88adffffd',
    evidence: 'f19e20ca9683b50ebcca2bf4ee1f06e61d8b3f3c86f94aeecdbc1f43d607643e',
  },
};

const steppingStoneSurvey = {
  ...windmillSurvey, tool: '1.0.0-alpha.107',
  restrictions: '416551c2286415f7f25b3983fce7c44c00d34d65d0dd15f63e325cc259203c9a',
  pickups: {
    ...windmillSurvey.pickups, sites: 5004, routes: 4826, preserved: 2608, shadow: 1750, underground: 129,
    detours: 1331, battlePassages: 7,
    bindings: '7da36b1e00a2389f7f095b613b41e1400e6ac0fb7045a85a0cfef9f1ccdb0338',
    evidence: '28b7e81ffba92b1cd71e7f5d7f11b95176fe3c11526ee3712d8e0bff2c6ed8e4',
  },
};

const stillwaterSurvey = {
  ...steppingStoneSurvey, tool: '1.0.0-alpha.108', elevations: 2993,
  notices: [187, '3663a8613b6864604d91194137c2b3ff569d1a7a4d7ddc9c9f4a1301eda3721a'],
  restrictions: 'f711baf203986331aaefdae0ac811a47013dd1a699e1a5577a96e9c3456696b2',
  pickups: {
    ...steppingStoneSurvey.pickups, sites: 5079, routes: 4901, preserved: 2599, underground: 150,
    detours: 1340, returnClimbs: 440, measuredFloors: 75,
    bindings: '353f35789641e4fa7d0fa4c9b3198548e9b1bba1b355bc4d18df4dd4c71523b1',
    evidence: 'ae24ae6be4ab12d5f8b5dd3b67f060aea19026708d70221a459929527470ab75',
  },
  verify(book) {
    steppingStoneSurvey.verify({...book, restrictions: checkWestReturns(book.restrictions)});
    checkStillwaterDirections(book);
  },
};

const ancestralSurvey = {
  ...stillwaterSurvey, tool: '1.0.0-alpha.109',
  restrictions: '0c298496b30e8790646fad0250029fc5a058dd708ad70b13c227873894f1df18',
  pickups: {
    ...stillwaterSurvey.pickups, sites: 5127, routes: 4949, preserved: 2647, underground: 165, shadow: 1754,
    beamReturns: 8,
    bindings: '14ac1b34a21e27dd1f4ffeba88ae8b8a04f0e76a2ccd900fe4e97b5b8d720095',
    evidence: 'aa84a53dd505a191d718831a331e8464c961ec1fc02b19e559fdd17b8270003c',
  },
};

const gallerySurvey = {
  ...ancestralSurvey, tool: '1.0.0-alpha.110', elevations: 2994,
  directions: 214, approaches: 283, joins: 108,
  notices: [188, '1018f9886cb6493453294ecf3cb468eec272eb9e7916db4bf2b51340550059bc'],
  complete: 'c7731ab5e0c8ac933c0aa2a4378205cf898996bd3e327bd20c8332f851c137a4',
  restrictions: 'b66f0f6730a6af2d3f0531e8110b9c34b93fcd75311529dd47c49680fbce5bc3',
  pickups: {
    ...ancestralSurvey.pickups, sites: 5147, routes: 4969, preserved: 2667,
    caves: 225, caveLedgeReturns: 26,
    bindings: '8c0288a80bc981c2949a27efa834af7da5f0eb7a62f3889557100ca8b6834850',
    evidence: 'a04bbc44d99cc631f11e6c4eb887ac5242f64ee5ef0a64575977ddd02c5627a1',
  },
  verify(book) {
    ancestralSurvey.verify({...book, galleryDescent: true});
  },
};

const ridgeSurvey = {
  ...gallerySurvey, tool: '1.0.0-alpha.111',
  restrictions: '25321e2c15439a0b32a77fe81cea314c7bf320e524916a871df963dc4b21d38d',
  pickups: {
    // Four Road of Iniquity drops now use a return via a rock shelf.
    // 移送罪人之路的四条下落路线已改为经平岩往返，按绕行核验。
    ...gallerySurvey.pickups, sites: 5166, routes: 4988, rebuilt: 415, jumps: 91, detours: 1363,
    rampReturns: 28, stormhillReturns: 46, caveRunways: 19, roadReturns: 4,
    bindings: 'd9c48f4d42e6bddbd3be7690d71eaf6b6370ec7fd5a4bbe42d4e1c22a2fb3c66',
    evidence: '1ae8dc9dd98e3f1c812c38334b0178768e56caa2eee63a9a6ff2d7faa740b5bf',
  },
};

const rootsSurvey = {
  ...ridgeSurvey, tool: '1.0.0-alpha.112', elevations: 2995,
  directions: 213, approaches: 281, joins: 107,
  notices: [189, '800d5ffcfe05e0060827e4641c31f5120aac2ddf42912b7e820b660f0a5142c0'],
  complete: '41bd888cbab77e107c690e686f0fa9c1bc5cfa349884fbe86b492d26e0b9d393',
  restrictions: '251c71b6a594d6ab63bbb8ee8eb34077dc8c6cc1d7b1f128050b5edee95e2e7a',
  pickups: {
    ...ridgeSurvey.pickups, sites: 5236, routes: 5058, shadow: 1777, detours: 1419, arcades: 14,
    bindings: '7a3b245366ec07bfb2e848a1a0fa075609c95ea7d89841d0cd2fa590b4c004cb',
    evidence: '6f862d1f4da18095d37e151c8b392d430542763577f7376113e5de9bea005d01',
  },
  verify(book) {
    ridgeSurvey.verify({...book, rootCrossing: true});
  },
};

const canopySurvey = {
  ...rootsSurvey, tool: '1.0.0-alpha.114', elevations: 2996,
  directions: 212, approaches: 279, joins: 106,
  notices: [190, '2269b264ae24a109bb5b447afebc42c670a6f19ab11e78aa37bab7475e9e74ab'],
  complete: '5cc7cca8140cc330315d41a6b7b21054f5737ee3e45643be3f679bf0072c6879',
  restrictions: '17d8001f4f459b6e5f882c171813ef43d69cfd1a4e1e7bc475dad4a62fc6647c',
  pickups: {
    ...rootsSurvey.pickups, preserved: 2659, detours: 1427, returnRides: 392,
    rubbleReturns: 8, cabinReturns: 35, cathedralExits: 3,
    bindings: '8a5e259a9896c5ca79e4d53b62e4d5dc65de1a4fcedb5fc8feb18760167817f1',
    evidence: '1c33fa725858ec351d63363fc7fae3aff1ec9a2c78da58c53da786bdc45b7451',
  },
  verify(book) {
    rootsSurvey.verify({...book, canopyReturn: true});
  },
};

const chamberSurvey = {
  ...canopySurvey, tool: '1.0.0-alpha.117',
  restrictions: '24847688bfea6df8d64aa600f94cd20476e91b72e9f967789230355333dfb0df',
  complete: '898d128ecf76e66c65f352305cceedc30da2af61f0cb0dcaff46db2fdfcb8824',
  elevations: 2997,
  notices: [191, '7801c530800d068dc6c6f168d5924028cd8f2b0223f8782793e62af2dca5f8a3'],
  pickups: {
    ...canopySurvey.pickups, sites: 5247, routes: 5069, branches: 138, passageTurns: 47,
    bindings: '200c8a9b8eafb6f7a5b294d8a6f0722464f71aa6a3d12558f346732d74c647fc',
    evidence: '61edfee82a23b73c7c8abab75ca4512a6ad9fce3f7c2a66b2e8fcbef1e9b247d',
  },
  verify(book) {
    canopySurvey.verify({...book, chamberReturn: true});
    checkDrainageReturn(book);
  },
};

const scaduviewSurvey = {
  ...chamberSurvey, tool: '1.0.0-alpha.118',
  directions: 211, approaches: 277, joins: 105, turns: 68, elevations: 2998,
  notices: [192, 'ba696041910756014a81762729c5b65bdf89f1c1cba36bb1239ba3e943d4cdc9'],
  complete: '7bb70dcd5e277ac144d6516ae6bf9911fc6c7585327ec997e954fc06e43b2107',
  fragments: [...chamberSurvey.fragments, ['walk-e3a0e83036018c', {
    from: 'grace_avenue_balcony',
    sha256: 'b791f6a7389aaf65bd0a1396830c295cea73e3a8a2f4904d9011fbcc1e520664',
    proof: '9d2f06e02dd5d76cb36d1d910575bdca2a8d86203f28ca4d4e3bcca0d879d7c6',
  }]],
  verify(book) {
    chamberSurvey.verify({...book, ridgeWalk: true});
  },
  restrictions: '1ea1612620f06a5fbb182a0b23ccde8b1bbc3f6be074610e8d88e5c3e69fb861',
  pickups: {
    ...chamberSurvey.pickups, sites: 5262, routes: 5084, shadow: 1792, preserved: 2674,
    bindings: '22e1aef6992359f77c1c051c17665747b2c5eaa9356d3f3dd7946f83310a9d69',
    evidence: '136da4f1a64daa303529cdc6b0bafe850aa65cf9b0eb74153f8bdd4821fa968a',
  },
};

const moatSurvey = {
  ...scaduviewSurvey, tool: '1.0.0-alpha.119',
  restrictions: 'd8833f3924a48edb85807e062d2119e41c1cb8cc1ae5b33a59b026ef575e820d',
  pickups: {
    ...scaduviewSurvey.pickups, sites: 5306, routes: 5128, shadow: 1792, preserved: 2680, moatBranches: 38,
    bindings: '985b7851e5a572b076c3b4529aa2b471e09290a56fc0b1b17f54bf64788ff73b',
    evidence: 'b9ec47fc0e008044ca8cd0ac1584b5ed70c2724769740365eb4cd7ff0f0ce4b8',
  },
};

const crystalSurvey = {
  ...moatSurvey, tool: '1.0.0-alpha.120', elevations: 3001,
  restrictions: 'c53be57e47aee2152e81b009cb95048084bffdc2809f0c70d818242276088195',
  notices: [195, '79457dd6d803567281e229d984573f10bf8fc6c0db5316be042e39f4c924a4dd'],
  verify(book) {
    moatSurvey.verify(book);
    checkCrystalDirections(book);
    checkEnsisDescent(book);
  },
};

const gaelSurvey = {
  ...crystalSurvey, tool: '1.0.0-alpha.121', elevations: 3003,
  edges: 97, directions: 210, approaches: 275, joins: 104,
  fragments: crystalSurvey.fragments.filter(([id]) => !['walk-441ce915e14fa0', 'walk-c544762ef464e3'].includes(id)),
  references: '0db032a75faa867d0bd2952b341f93d373feacd51073de4555f95935cb1a3d2d',
  complete: 'b4d418faa7a9bde67d51e9609e594519114e227712b6b3fc9f328824936f25db',
  restrictions: '512723baa7f375e07890f209f0c5101232bdd32dc3f5e1031029e06bd0800300',
  notices: [197, '808550dbd80d7e941de34bbce11f09f4fd967e46b610f5306685644da6c2dd56'],
  verify(book) {
    crystalSurvey.verify(book);
    checkGaelApproach(book);
  },
};

const mistwoodSurvey = {
  ...gaelSurvey,
  tool: '1.0.0-alpha.122',
  restrictions: '964e0d58f845b5d2d5f894f1a96d301c6d8b4db72e9dc0e1057990d32b7021a5',
  pickups: {
    ...gaelSurvey.pickups, sites: 5336, routes: 5158, detours: 1457,
    bindings: '0b86cf62b61ed9d23f9ad12f2010a095a766485250a91c0ccc6c8879bc3abf55',
    evidence: '620e998dce94fce7b1a3e2be5b3a8d82a72cfbb6a012b517129190c78aa5c53c',
  },
};

const gladeSurvey = {
  ...mistwoodSurvey,
  tool: '1.0.0-alpha.123', elevations: 3004,
  restrictions: '75662a32d2e37c753b1888583beb40494ac7c1feea5eea0d08bf750f135e4219',
  notices: [198, 'b5cb92648c386f9ea8978427efc38fbbbc6b12cf848b98a52e69fccfceb9e66d'],
  verify(book) {
    mistwoodSurvey.verify(book);
    checkGrandStairway(book);
  },
  pickups: {
    ...mistwoodSurvey.pickups, sites: 5352, routes: 5174, detours: 1473,
    bindings: 'fd16c770bbaf4ad5fefef9525d5cc5b87d658911d8ce848a385fb1bec73797fc',
    evidence: '7eedb365844e5220c36db06e965fade53da0aa430ea1a367068cc3961e3ffd02',
  },
};

const minorTowerSurvey = {
  ...gladeSurvey,
  tool: '1.0.0-alpha.124',
  restrictions: 'fe12e3a24c99afa242013e2b4d27b41b9642a87a705229034bb1ef6d7e0b9832',
  verify(book) {
    gladeSurvey.verify({...book, restrictions: checkViaductReturns(book)});
  },
  pickups: {
    ...gladeSurvey.pickups, sites: 5383, routes: 5205, shadow: 1823, branches: 169, passageTurns: 78,
    bindings: '05767b3cc025b4dbfee03fe82205d322ae6d6682852c04625ea627c6016b5cf3',
    evidence: '5a7f20ac0943d923ad7ebe60dddec09119966e5f5c1de380385adf821b7512db',
  },
};

const farothSurvey = {
  ...minorTowerSurvey,
  tool: '1.0.0-alpha.125', elevations: 3005,
  directions: 209, approaches: 273, joins: 102, turns: 67,
  fragments: minorTowerSurvey.fragments.filter(([id]) => !['walk-cd54235b9f1538', 'walk-290332d1c07dd7'].includes(id)),
  restrictions: '0e573590dc2980484e94865fb1c1465df0dc08673cc12889d25148fd513dc124',
  complete: '6cb22e9f2475670b8d57d4fd70d68e6548e9f8024033a9fc651e9886d8ceba14',
  notices: [199, '794b8c5f968391ae01bc7fdd3d57fc2531c9322008fadc9a72029a5eef54d9f8'],
  verify(book) {
    minorTowerSurvey.verify({...book, restrictions: checkBowerReturns(book)});
    checkFarothDescent(book);
  },
  pickups: {
    ...minorTowerSurvey.pickups, sites: 5394, routes: 5216, branches: 180, passageTurns: 89,
    bindings: '58a5451f61af5f675ee02e8da45dad3841e24517d3e25f6a2c61d51db9a15668',
    evidence: '098b4207bb623fda22d7599fdec165118fd110adfb4792ce3f3ef18f2570ffa4',
  },
};

const bankSurvey = {
  ...farothSurvey,
  tool: '1.0.0-alpha.126', elevations: 3006,
  notices: [200, 'bf5483d1e059a703d177841cd64be9065d580dbac1a8f4370c50286bd415fa8f'],
  alternatives: {'grace-b4a33724111416': 'grace-316e0bd53a008a'},
  verify(book) {
    farothSurvey.verify(book);
    checkBankDescent(book);
  },
};

const westernSurvey = {
  ...bankSurvey,
  tool: '1.0.0-alpha.127', elevations: 3007,
  notices: [201, '6376e17e9d6c5934fc986e1b898802efb9219d948e2b84af6347485be129866a'],
  alternatives: {...bankSurvey.alternatives, 'grace-52dde6705aef97': 'grace-f96d9b042136a3'},
  restrictions: 'b7473068205d6fbae16b07500c692aa51a5929b3f7c58d3175033bb20a37c0d4',
  verify(book) {
    checkWesternDescent(book);
    bankSurvey.verify({...book, restrictions: checkWesternReturns({...book, restrictions: priorWestRoutes(book.restrictions)})});
  },
  pickups: {
    ...bankSurvey.pickups, sites: 5396, routes: 5218, branches: 182, shadow: 1825, passageTurns: 91,
    bindings: 'ca6dfc7f0f3997557876450d0e882f415a2d6bc7c15b45d5e7244d9db36979ff',
    evidence: '77bfbb0dac227efc79e17d80714d6a39c07208458a2b112725893d87f4ce9d93',
  },
};

const seamSurvey = {
  ...westernSurvey,
  tool: '1.0.0-alpha.128',
  restrictions: 'f31828342e6f93a56e88b8d2b3b0ded18134fbc9e01e581dfc3c20f7511c9290',
  pickups: {
    ...westernSurvey.pickups, seamDetours: 61,
    bindings: 'd163d52917e573b6fb66b6e365fb361389330f9236081dcad320cfa0547550c5',
    evidence: '9f475ee232c6caa16627bb0faad9c4892e2cf1013098506e1dc6cfd9b6c22a76',
  },
};

const snowSurvey = {
  ...seamSurvey,
  tool: '1.0.0-alpha.129',
  restrictions: 'ca9e96693b07aeff935b81a090af072cb253211e31bc4ef5dc38f0cce9bce09e',
  pickups: {
    ...seamSurvey.pickups, snowLeaps: 37,
    bindings: '8bda28934fa81337b96c783ed27c6477f82ada9e9719994216da981d6dbc1bb1',
    evidence: '7ab72a232495045515ab0283dcaa892663cace7ca82f06be3dc479ce1927fa5c',
  },
};

const charoSurvey = {
  ...snowSurvey,
  tool: '1.0.0-alpha.130', elevations: 3008, mineOutlet: true,
  notices: [202, '5a243c6f6dc6e2775bb5ad4027a4aee3545f58d63039216adeea5b40aa521568'],
  restrictions: '7da7c386f1f85f000eb29d61c6cced48925dcc81eea5f43e77e27da2b54fcd21',
  verify(book) {
    checkCharoDescent(book);
    snowSurvey.verify(book);
  },
  pickups: {
    ...snowSurvey.pickups,
    evidence: '1b7b02e19f82fdb3a0b48f3ca4915cd2f5b4c01b175445546ed86d0d337e75aa',
  },
};

const ledgeSurvey = {
  ...charoSurvey,
  tool: '1.0.0-alpha.131', mineIndex: true,
  restrictions: 'e06108cd4a010e428f5d314c43ee359b0cec3aea865606c6aab2da2af7807a4d',
  pickups: {
    ...charoSurvey.pickups, sites: 5408, routes: 5230, detours: 1485,
    bindings: '91a97623e7b0c265ea5017195d323283dd6130ed6e1dd6ad78d26b0cbff7735e',
    evidence: '05e44c53bab7c22acb0870fd80dd9999483c8dd8a4656646b0a1342a398ae498',
  },
};

const surveys = {
  '1.0.0-alpha.134': {
    ...ledgeSurvey,
    tool: '1.0.0-alpha.132', elevations: 3009, cryptOutlet: true,
    notices: [203, 'c56603aeeb644ba310971f24c5accccc2c7ae363d5e3230a3b899991cad636e5'],
    restrictions: '6df42b2375af21b2e4cf44e2f2a7e02fa354477d174d8e08a5afff3c2fbe6d54',
    verify(book) {
      checkRidge(book);
      ledgeSurvey.verify(book);
    },
    pickups: {
      ...ledgeSurvey.pickups,
      evidence: '8c570d6331fea31357edbde8d814b2afb2f7a9105ccdeade68410e6c90b386a4',
    },
  },
  '1.0.0-alpha.133': ledgeSurvey,
  '1.0.0-alpha.132': charoSurvey,
  '1.0.0-alpha.131': snowSurvey,
  '1.0.0-alpha.130': seamSurvey,
  '1.0.0-alpha.129': westernSurvey,
  '1.0.0-alpha.128': bankSurvey,
  '1.0.0-alpha.127': farothSurvey,
  '1.0.0-alpha.126': minorTowerSurvey,
  '1.0.0-alpha.125': gladeSurvey,
  '1.0.0-alpha.124': mistwoodSurvey,
  '1.0.0-alpha.123': gaelSurvey,
  '1.0.0-alpha.122': crystalSurvey,
  '1.0.0-alpha.121': moatSurvey,
  '1.0.0-alpha.120': scaduviewSurvey,
  '1.0.0-alpha.119': chamberSurvey,
  '1.0.0-alpha.118': {
    ...canopySurvey, tool: '1.0.0-alpha.116',
    restrictions: '4d52fe65d0e12f8e8741b82bd46c5999939ed94549e133b5033b931614d30bda',
    complete: '6a69388709628558a6eee05f47fbf9d41f27ec53de2552a82cd7ddca4a3d189e',
  },
  '1.0.0-alpha.117': {
    ...canopySurvey, tool: '1.0.0-alpha.115',
    restrictions: '4d52fe65d0e12f8e8741b82bd46c5999939ed94549e133b5033b931614d30bda',
  },
  '1.0.0-alpha.116': canopySurvey,
  '1.0.0-alpha.115': {
    ...rootsSurvey, tool: '1.0.0-alpha.113',
    restrictions: 'b8687458990fe2a520c37d137c0673929dbc9cafee495f945a2578715493c36d',
  },
  '1.0.0-alpha.114': rootsSurvey,
  '1.0.0-alpha.113': ridgeSurvey,
  '1.0.0-alpha.112': gallerySurvey,
  '1.0.0-alpha.111': ancestralSurvey,
  '1.0.0-alpha.110': stillwaterSurvey,
  '1.0.0-alpha.109': steppingStoneSurvey,
  '1.0.0-alpha.108': windmillSurvey,
  '1.0.0-alpha.107': viaductSurvey,
  '1.0.0-alpha.106': fissureSurvey,
  '1.0.0-alpha.105': rauhSurvey,
  '1.0.0-alpha.104': rootSurvey,
  '1.0.0-alpha.103': prefixSurvey,
  '1.0.0-alpha.102': wheelSurvey,
  '1.0.0-alpha.101': pipeSurvey,
  '1.0.0-alpha.100': ellacSurvey,
  '1.0.0-alpha.99': moorthSurvey,
  '1.0.0-alpha.98': bowerSurvey,
  '1.0.0-alpha.97': wyndhamSurvey,
  '1.0.0-alpha.96': ceruleanSurvey,
  '1.0.0-alpha.95': prayerRoomSurvey,
  '1.0.0-alpha.94': liftReturnSurvey,
  '1.0.0-alpha.93': hillsideSurvey,
  '1.0.0-alpha.92': arenaExitSurvey,
  '1.0.0-alpha.91': liftAndLedgeSurvey,
  '1.0.0-alpha.90': abandonedCaveSurvey,
  '1.0.0-alpha.89': gaolSurvey,
  '1.0.0-alpha.88': churchSurvey,
  '1.0.0-alpha.87': promenadeSurvey,
  '1.0.0-alpha.86': academyAndSewerSurvey,
  '1.0.0-alpha.85': {
    ...peakSurvey, tool: '1.0.0-alpha.83', elevations: 2972,
    notices: [166, '1cdd04e176479218cfb3dde5e09b69d4afb5003ce27fbef7b2ac7bd681ae20ef'],
    verify(book) {
      peakSurvey.verify(book);
      checkAcademyAscent(book);
      checkSewerDescent(book);
    },
  },
  '1.0.0-alpha.84': templeSurvey,
  '1.0.0-alpha.83': rhiaSurvey,
  '1.0.0-alpha.82': caveReturnSurvey,
  '1.0.0-alpha.81': caveReturnSurvey,
  '1.0.0-alpha.80': returnSurvey,
  '1.0.0-alpha.79': ashSurvey,
  '1.0.0-alpha.78': riverSurvey,
  '1.0.0-alpha.77': mountedSurvey,
  '1.0.0-alpha.76': descentSurvey,
  '1.0.0-alpha.75': arenaSurvey,
  '1.0.0-alpha.74': mountainSurvey,
  '1.0.0-alpha.73': landingSurvey,
  '1.0.0-alpha.72': storehouseSurvey,
  '1.0.0-alpha.71': caveSurvey,
  '1.0.0-alpha.70': passageSurvey,
  '1.0.0-alpha.69': cliffSurvey,
  '1.0.0-alpha.68': terminalSurvey,
  '1.0.0-alpha.67': capitalSurvey,
  '1.0.0-alpha.66': makarSurvey,
  '1.0.0-alpha.65': snowfieldSurvey,
  '1.0.0-alpha.64': graveSurvey,
  '1.0.0-alpha.63': {
    ...manorSurvey,
    tool: '1.0.0-alpha.62',
    notices: [124, '238ca9c7fdf0bc3d5d79428c22417961a061630d4fe669bfadd9346dc04c5a67'],
    restrictions: '20db419b5f780afa993063fddfb1f6ef08f9eb750cbf9154e9bb3a334d2c66f9',
  },
  '1.0.0-alpha.62': manorSurvey,
  '1.0.0-alpha.61': rampartSurvey,
  '1.0.0-alpha.60': mineSurvey,
  '1.0.0-alpha.59': valleySurvey,
  '1.0.0-alpha.58': {
    ...battlefieldSurvey,
    tool: '1.0.0-alpha.57', joins: 35,
    complete: '141660d4a4c997378a9d3847006e4376de4027c6e7d27e090e0bf78b68a5db7a',
  },
  '1.0.0-alpha.57': battlefieldSurvey,
  '1.0.0-alpha.56': castleSurvey,
  '1.0.0-alpha.55': keepSurvey,
  '1.0.0-alpha.54': slopeSurvey,
  '1.0.0-alpha.53': towerSurvey,
  '1.0.0-alpha.52': {
    tool: '1.0.0-alpha.51', routes: [makar, ...crossings, ...roads], edges: 130, directions: 153, landmarks: 11,
    approaches: 35, turns: 22,
    fragments: [['walk-de382ad0ee0018', {
      from: 'grace_shadow_keep_church_district_entrance',
      sha256: '10291c22b9891b37ba8861304d861c4b3ccc550db685d779689ede3cc67a206a',
      proof: '932043828dd3d778549cd0d3c8853ffc72170e2317cb86baaee4305231dba8a2',
    }]],
    complete: 'da9dac5b0432ae6cfeb9a76e402cc1b7df58e207964274cebaf6bdbef3449aea',
    references: '8c740cd734e4dd89e915469d9aef8d230d18ff378bcba90edbe7440e51ea3b02',
    restrictions: 'b0ed244fb4c80f96f2f8cf9b81d0098c76e85149d72ac8f23bb2720132b23610',
    notices: [74, '333e411329cef8cf468cb9343e29cfe7a84f7846fa111e01601bbe6fb89e738f'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: '8f430062f55a81932c114939d74c55166af3e7172d7a45e7b5f4b36477c72c05'},
  },
  '1.0.0-alpha.51': {
    tool: '1.0.0-alpha.50', routes: [makar, ...crossings, ...roads], edges: 130, directions: 153, landmarks: 11,
    approaches: 12,
    complete: '65075880de023f3494389b3e77b520ba26d3f58e83c4052a8fdc2fa3f97108a3',
    references: '8c740cd734e4dd89e915469d9aef8d230d18ff378bcba90edbe7440e51ea3b02',
    restrictions: 'b0ed244fb4c80f96f2f8cf9b81d0098c76e85149d72ac8f23bb2720132b23610',
    notices: [74, '333e411329cef8cf468cb9343e29cfe7a84f7846fa111e01601bbe6fb89e738f'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: '8f430062f55a81932c114939d74c55166af3e7172d7a45e7b5f4b36477c72c05'},
  },
  '1.0.0-alpha.50': {
    tool: '1.0.0-alpha.49', routes: [makar, ...crossings, ...roads], edges: 130, directions: 153, landmarks: 11,
    complete: '9b3195cfc9f5ed1bc73b97e2d444c746d1caa6cd01381d4781894978d45059bf',
    references: '8c740cd734e4dd89e915469d9aef8d230d18ff378bcba90edbe7440e51ea3b02',
    restrictions: 'b0ed244fb4c80f96f2f8cf9b81d0098c76e85149d72ac8f23bb2720132b23610',
    notices: [74, '333e411329cef8cf468cb9343e29cfe7a84f7846fa111e01601bbe6fb89e738f'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: '8f430062f55a81932c114939d74c55166af3e7172d7a45e7b5f4b36477c72c05'},
  },
  '1.0.0-alpha.49': {
    tool: '1.0.0-alpha.48', routes: [makar, ...crossings, ...roads], edges: 130, directions: 158, landmarks: 11,
    complete: '5516cebd6944b5376cf0fea02140fe4649433befeeb6834692374e9433f5f312',
    references: '8c740cd734e4dd89e915469d9aef8d230d18ff378bcba90edbe7440e51ea3b02',
    restrictions: '2a0177605a5355d5ae630dc23f63f3a255f0fcd8ea24c44d94a7484619791aba',
    notices: [70, '495c39ce572c7f724b690c4b3bcb262eda35bc5cca6c84d5a7ee5a10e65472ba'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: '8f430062f55a81932c114939d74c55166af3e7172d7a45e7b5f4b36477c72c05'},
  },
  '1.0.0-alpha.48': {
    tool: '1.0.0-alpha.47', routes: [makar, ...crossings, ...roads], edges: 130, directions: 163, landmarks: 11,
    complete: '7bf8f56d4d9e20171e58579b93d054c123584aff24368c95080386d4fc2e9c86',
    references: '8c740cd734e4dd89e915469d9aef8d230d18ff378bcba90edbe7440e51ea3b02',
    restrictions: 'fb9526c672d758a937f5a61afd3777e343c8c4570f74be370d95d80c69ac3877',
    notices: [70, '495c39ce572c7f724b690c4b3bcb262eda35bc5cca6c84d5a7ee5a10e65472ba'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: '8f430062f55a81932c114939d74c55166af3e7172d7a45e7b5f4b36477c72c05'},
  },
  '1.0.0-alpha.47': {
    tool: '1.0.0-alpha.46', routes: [makar, ...crossings, ...roads], edges: 133, directions: 172, landmarks: 11,
    complete: '86dd5f386dcabe0962c0f05886daeb4b3e1517be903a11d8554caabd47d619b5',
    references: '386e29b01bde6ad767046d5f424170b460929f307e43cb409078e29211ef1285',
    restrictions: '8eb620540843159d58bb24af4bb9b76779b8da15dc3dde3b4f20f64950f67d69',
    notices: [66, 'a3bab0f5be66dd03068234ff12064520922d36d82abc1cbf861f3c8a2deaf29d'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: '8f430062f55a81932c114939d74c55166af3e7172d7a45e7b5f4b36477c72c05'},
  },
  '1.0.0-alpha.46': {
    tool: '1.0.0-alpha.45', routes: [makar, ...crossings, ...roads], edges: 133, directions: 176, landmarks: 11,
    complete: '8b0fb17d06999c6178abd08218fb30fec07974bfaa01d32e040ba07f57d732b9',
    references: '386e29b01bde6ad767046d5f424170b460929f307e43cb409078e29211ef1285',
    restrictions: '98b03248b5c80b0d938266b65abbe191ab83f44ae38a05c0be405a124cbba00a',
    notices: [64, 'a03baa1906c76ed9ea7f8c24893a7972bb88d206343c4d805c8804ae11230b51'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: '8f430062f55a81932c114939d74c55166af3e7172d7a45e7b5f4b36477c72c05'},
  },
  '1.0.0-alpha.45': {
    tool: '1.0.0-alpha.44', routes: [makar, ...crossings, ...roads], edges: 135, directions: 182, landmarks: 11,
    complete: 'ed4ace93757a9a27d8c58b03eb10655a52f4c758e77441237eeeb27a3155fe78',
    references: 'cba6da3fd5b17e43092ac31bcfb4671e54ad4e761ea275c988f79910da7abb40',
    restrictions: '8744cb91bb2e9eb2008d1704efb5edf6295b36efa42a85e263af9fe645f5c3f5',
    notices: [58, '93fe3d1319219454ce0c3c12619a796fdc0f63952fe76e565b18de86ad9a4388'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.44': {
    tool: '1.0.0-alpha.43', routes: [makar, ...crossings, ...roads], edges: 135, directions: 188, landmarks: 11,
    complete: '0491dd2ce3a2342a664a7b34dee6a552246aa561a48bbce81444513d7b1dbd92',
    references: 'cba6da3fd5b17e43092ac31bcfb4671e54ad4e761ea275c988f79910da7abb40',
    restrictions: '0ab00373e2e148fe14c82bf30d1e5ebbf82719e044ee5bc44614e220f50aba11',
    notices: [54, '6d80f66d1a73dbd69bf3c75652563970930268524d796416d3d43423e0aa3eff'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.43': {
    tool: '1.0.0-alpha.42', routes: [makar, ...crossings, ...roads], edges: 136, directions: 194, landmarks: 11,
    complete: 'ed65df0359134b5c9317e42b372af9f5aed540bc03528d286abcefd893cdaf26',
    references: '5d58ecf327a742ea5b7079fe752769b7a3423ac727345e2f034877ab87f04a71',
    restrictions: '6071dfaf3e9b69c738d3acda53008787177f9bf037819cbd94a811e6ae80a9d6',
    notices: [50, 'abcadb9558522e9417f38015c994667f5f696f0299e0cfabd74197e1c29f4bd8'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.42': {
    tool: '1.0.0-alpha.41', routes: [makar, ...crossings, ...roads], edges: 136, directions: 196, landmarks: 11,
    complete: '8519ebdf8bec6a61a02bc370ca975c5c12547c479c0ccd3d501748c985bae1b4',
    references: '5d58ecf327a742ea5b7079fe752769b7a3423ac727345e2f034877ab87f04a71',
    restrictions: 'a48287239313c891d3dcb672c7a78b9b89f7c1531a50d038989035579ebc6bd2',
    notices: [48, 'faf527c4bf21e5f6678b471fb6665383487ac610d0abcf32e6cf2ed591f64b00'],
    pickups: verifiedLadders,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.41': {
    tool: '1.0.0-alpha.40', routes: [makar, ...crossings, ...roads], edges: 138, directions: 196, landmarks: 11,
    complete: 'c4bbc16ea5b2e3af67c123b74da877ceb98cd4b623a4b48dde6791df0fe2992d',
    references: '7b293c713cffeb255d7c2fa5f64bffd6aee973bb0b46e82bf2279f4292ac0eba',
    restrictions: 'b3324333795813274ec457141b20fa6281cc0ebce042275ca8a9adfdc6511a6a',
    notices: [48, 'faf527c4bf21e5f6678b471fb6665383487ac610d0abcf32e6cf2ed591f64b00'],
    pickups: ladderPickups,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.40': {
    tool: '1.0.0-alpha.39', routes: [makar, ...crossings, ...roads], edges: 138, directions: 196, landmarks: 11,
    complete: 'c4bbc16ea5b2e3af67c123b74da877ceb98cd4b623a4b48dde6791df0fe2992d',
    references: '7b293c713cffeb255d7c2fa5f64bffd6aee973bb0b46e82bf2279f4292ac0eba',
    restrictions: '2baaf421d3836cf6fbcf52e24cb757ed560f75af735d1a9926bfe36694345792',
    notices: [48, 'faf527c4bf21e5f6678b471fb6665383487ac610d0abcf32e6cf2ed591f64b00'],
    pickups,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.39': {
    tool: '1.0.0-alpha.38', routes: [makar, ...crossings, ...roads], edges: 139, directions: 197, landmarks: 11,
    complete: '7e54bfa371025fe6626900f34ade0c7b8f6fb1b837f2a8dc05fac51de41938bf',
    references: '8c177f43ae5b23d63b1d3a9802972f57cce16a22e96b027bbad198900d9c1cd0',
    restrictions: '2baaf421d3836cf6fbcf52e24cb757ed560f75af735d1a9926bfe36694345792',
    notices: [47, '03e2c01974feb305bed704229abc64fe6485c03efd25ee226aed97b0866b8269'],
    pickups,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.38': {
    tool: '1.0.0-alpha.37', routes: [makar, ...crossings, ...roads], edges: 139, directions: 197, landmarks: 11,
    complete: '7e54bfa371025fe6626900f34ade0c7b8f6fb1b837f2a8dc05fac51de41938bf',
    references: '8c177f43ae5b23d63b1d3a9802972f57cce16a22e96b027bbad198900d9c1cd0',
    restrictions: '0b31f4082dddca79fe59f172e88b219570d3a844cbd73ac8a74ba34f972b6141',
    notices: [47, '03e2c01974feb305bed704229abc64fe6485c03efd25ee226aed97b0866b8269'],
    pickups,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.37': {
    tool: '1.0.0-alpha.36', routes: [makar, ...crossings, ...roads], edges: 139, directions: 207,
    complete: '3ba820c715123746ab50855ef8c26224d0c1455d1589ac79662e8b3681a00203',
    references: '8c177f43ae5b23d63b1d3a9802972f57cce16a22e96b027bbad198900d9c1cd0',
    restrictions: '0b31f4082dddca79fe59f172e88b219570d3a844cbd73ac8a74ba34f972b6141',
    notices: [46, 'ac2a6108bb4ed3e145d5849f1d08a99f80443b3c5f3ad01d0438426cd2d02129'],
    pickups,
    stationary: {routes: 17, stops: 26, bindings: 'f64114c92d0b1ead41b6d826fd394ec4741ec4985a73ec75186676e3371746e4'},
  },
  '1.0.0-alpha.36': {
    tool: '1.0.0-alpha.35', routes: [makar, ...crossings, ...roads], edges: 139, directions: 210,
    complete: 'cc91af1ac4d1338952d60709f4510dac9ce82156baad7fdf072336e5d61deca9',
    references: '8c177f43ae5b23d63b1d3a9802972f57cce16a22e96b027bbad198900d9c1cd0',
    restrictions: '957537dc6bc5c47ca383308f1b527bec8277fc54105669f7ddf65342057c3d36',
    notices: [46, 'ac2a6108bb4ed3e145d5849f1d08a99f80443b3c5f3ad01d0438426cd2d02129'],
    pickups,
  },
  '1.0.0-alpha.35': {
    tool: '1.0.0-alpha.34', routes: [makar, ...crossings, ...roads], edges: 142, directions: 212,
    complete: '32f5b386814813e507e7d535e768ca4d82940584aa3edde2db5cf65ace16fbc9',
    references: '022a5bdec63be38bc785f227be0fab33198966d5dbfde67bc44ccc93f9ead4ab',
    restrictions: 'a71ac1b3cdd9235665d9edc6d2be97dfdff37b54c490793aca671ce7bf7add2c',
    notices: [41, 'e7ef4d25294bae646026ea85ba892bce12254a60991f0acd231057c8b45d0cfc'],
    pickups,
  },
  '1.0.0-alpha.34': {
    tool: '1.0.0-alpha.33', routes: [makar, ...crossings, ...roads], edges: 145, directions: 215,
    complete: '2bac7f3fec93043993631afb3c24e5f5c8a27fd6302fb02b08ce0e8cc77c3252',
    references: 'a7cfb88da1def38bb803f593630739fb352befe109eb0a178c8eccdf5590e3d8',
    restrictions: '6159edd9c35ff23e22c9b5d1b2dc8b892228407aa89ed61967cb6144cc143ffa',
    notices: [29, 'efda805ea83049b30bf1a99aceb68e97c44e648179a6a4bed36fd05597eaa1ae'],
    pickups,
  },
  '1.0.0-alpha.33': {
    tool: '1.0.0-alpha.32', routes: [makar, ...crossings, ...roads], edges: 150, directions: 178,
    complete: '64427721e795a906b965da624868a0edae1b0161bc52783d3876ccae72be7674',
    references: '71fcc12e232d2cb8c4b355a8681439eadd8c62918767f5e0b39a27a097ee2567',
    restrictions: 'c9bc5f7d20b0a93983330ff4611dbb1fc456e786f541bc1fcc237f05adf79ae7',
    notices: [6, '53f3209c97fc6d451ac09f024754e7111df41bba24e0c6fa226989945949d3e1'],
    pickups,
  },
  '1.0.0-alpha.32': {
    tool: '1.0.0-alpha.31', routes: [makar, ...crossings, ...roads], edges: 165, directions: 128,
    complete: 'ee58773c9cac36f5d2d3ccc908b4db65756c76101dad2c1c3c9bde7ea734c8cb',
    references: '98598cf0ac9aea78fb34f44f5928c3f9ab2d397ec43eb8750c694391f566b97e',
    restrictions: '1c954bc6c702ffd14b890b9d28a2517ffb7bd710bf1050fa2d623e71243c27ee',
    pickups,
  },
  '1.0.0-alpha.31': {
    tool: '1.0.0-alpha.30', routes: [makar, ...crossings, ...roads], edges: 177, directions: 116,
    complete: '6c701afe8bad6eaeaee76e421955017ef20c3bc7a78fdea65799811de0cb4724',
    references: 'ed3728a321df8da5b64fda8220735b10269bc76d7772daeddbd8fa0c2d30f2b6',
    restrictions: 'a4f913c0e4fd649544046b951b60fd4a94f4164fe6fa60362d262edb89527dfb',
    pickups,
  },
  '1.0.0-alpha.30': {
    tool: '1.0.0-alpha.29', routes: [makar, ...crossings, ...roads], edges: 179, directions: 117,
    complete: 'addccf550ebde075d8a47e44a22b1cb7068c2957a986eaf4eefa281352aab59e',
    references: '85bdeece545a8bf8e557b3ea60d660c82c89baa6db9b322a6c147700a9060cc2',
    restrictions: 'a705ec2269069b6538d4202ab83aa47ea737af200da651bd7db4ee888980e52d',
  },
  '1.0.0-alpha.29': {
    tool: '1.0.0-alpha.28', routes: [makar, ...crossings, ...roads], edges: 183, directions: 123,
    complete: '57f37bc98351b1c036a6de5b20eaa2cf8c0a2f0b5272d12e622957545e16a7d2',
    references: '2e0db030c8a27232256b51be5f8cb2f29771efed2339942cf9ab6ff9364a9c83',
    restrictions: '81bc2dc9417edc38d2de3f88bf14a01dd1178fbc4ff7bdb21662c6913a22ff6c',
  },
  '1.0.0-alpha.28': {
    tool: '1.0.0-alpha.27', routes: [makar, ...crossings, ...roads], edges: 198, directions: 134,
    complete: '8133cc24a5eeacd38c94686abb005b64997e55868a3184eac0d2e516788589f7',
    references: '1ec115c05ffa8b4a819b0ee206b1689c06a7b64db3b312df5807b29f7ef11f2c',
    restrictions: 'ca1738759ecc2dbfb94224ae544725e09da9d5f9db076e890645b2a7ab5df3b9',
  },
  '1.0.0-alpha.26': {
    tool: '1.0.0-alpha.25', routes: [makar], edges: 207, directions: 139,
    complete: '340fc7a4d8dcc2e69d0fa4aa2256484a64b6fefb7636b0fd2d5e9be6304b88d8',
    references: waypointDigest,
  },
  '1.0.0-alpha.27': {
    tool: '1.0.0-alpha.26', routes: [makar, ...crossings], edges: 203, directions: 134,
    complete: 'ccddb8881e781c0119910d34e0c1db13b8fd6e2bdcb6e73644ba1b5593410543',
    references: 'a06df6fefb144f552e68989b2d4fc83b5b8e31c521958da6d4646f686047a623',
  },
};

export function approvedApproaches({programVersion}) {
  return new Map(structuredClone(surveys[programVersion]?.fragments ?? []));
}

export function approvedPassages({programVersion, toolVersion}) {
  if (!hasPassages(programVersion)) return new Map();
  const approval = surveys[programVersion];
  assert(approval && approval.tool === toolVersion, 'passage survey edition');
  return new Map(structuredClone(approval.routes));
}

// Compare only declared omissions, rejecting both missing instructions and accidental private fields.
// 每层都只允许删去约定的字段，漏掉指引或夹带内部资料都会报错。
function fields(value, source, unchanged, label, nested = []) {
  const keys = unchanged.filter(key => Object.hasOwn(source, key));
  checkUniqueKeys(Object.keys(value), [...keys, ...nested], label);
  for (const key of keys) assert(isDeepStrictEqual(value[key], source[key]), label + '.' + key);
}

function parallel(values, expected, label, check) {
  assert(Array.isArray(values) && Array.isArray(expected), label);
  assert.equal(values.length, expected.length, label);
  values.forEach((row, i) => check(row, expected[i], label + '[' + i + ']', i));
}

// The full edition supplies independent pairs of map pixels and measured positions.
// 完整包提供站位坐标和底图像素，用这些原始配对反查各段的投影。
export async function traceEvidence(baseline, edition) {
  const {toolVersion} = edition.version;
  if (toolVersion !== '1.0.0-alpha.22' && !hasWyndhamSeal(toolVersion)) return {toolVersion};
  const {sites} = await baseline.registry('player-sources');
  const groups = new Map();
  for (const site of Object.values(sites)) {
    if (!site.map || !site.pixel || !site.position) continue;
    if (!groups.has(site.map)) groups.set(site.map, []);
    groups.get(site.map).push(site);
  }
  return {toolVersion, programVersion: edition.version.programVersion, frames: groups};
}

function checkFrame(frame, tile, evidence, label) {
  checkUniqueKeys(Object.keys(frame), ['layer', 'point'], label);
  const [x, y] = frame.point;
  assert.equal(frame.point.length, 2, label);
  const grid = /^m(60|61)(?:_\d\d_\d\d_\d\d)?$/.exec(tile);
  if (grid) {
    assert.equal(frame.layer, grid[1] === '60' ? 'M00' : 'M10', label);
    assert.deepEqual(frame.point, [-7168, 16640], label);
    return;
  }
  const known = evidence.get(tile);
  assert(known?.length, label);
  for (const {pixel, position, panel} of known) {
    assert.equal(frame.layer, panel, label);
    assert(Math.hypot(x + position[0] - pixel[0], y - position[2] - pixel[1]) < .003, label);
  }
}

// The release reader checks the digest. Verify both landings against the full map independently.
// 发布包读取器负责核对摘要，再用完整地图独立核查起点和终点。
function checkLanding(part, point, grace, label) {
  const [layer, u, v] = grace[3];
  const [x, y] = part.frame.point;
  assert.equal(part.frame.layer, layer, label);
  assert(Math.hypot(u - x - point[0], v - y + point[2]) <= .3, label);
}

// Align each drawn point with the first floor. Riding a lift changes elevation but adds no walking distance.
// 各段实线路点都要换算到起点的高度基准。升降机的落差计入高差，乘梯时的步行距离为零。
export function checkWalkRelief({id, parts, guide, receipt}, links, registered) {
  assert(parts.length > 0 && parts.length === links.length + 1 && receipt.gaps.length === links.length, id);
  let low = Infinity, high = -Infinity, shift = 0;
  for (const [i, {points}] of parts.entries()) {
    assert(points.length > 0, id);
    if (i) {
      const {kind, forward, offsetY = 0, rise} = links[i - 1];
      assert(forward === true && kind === receipt.gaps[i - 1].reason, id);
      assert(Number.isFinite(offsetY) && Number.isFinite(rise), id);
      assert(Math.abs(points[0][1] - parts[i - 1].points.at(-1)[1] - offsetY - rise) < .0001, id);
      shift += offsetY;
    }
    for (const [, y] of points) {
      assert(Number.isFinite(y), id);
      low = Math.min(low, y - shift);
      high = Math.max(high, y - shift);
    }
  }
  assert.equal(Math.round(high - low), registered, id);
  assert.equal(guide.relief, registered, id);
}

function spanMeters(points) {
  let length = 0;
  for (let j = 1; j < points.length; j++) {
    length += Math.hypot(...points[j].map((n, axis) => n - points[j - 1][axis]));
  }
  return Math.round(length);
}

function checkSpans(walk, approval, frames, movement, wholeRoute = false) {
  const {id, origin, parts, guide, receipt} = walk;
  assert.equal(origin, approval.from, id);
  const crossing = approval.crossMap ?? (approval.parts.length > 1);
  assert.equal(receipt.crossMap, crossing ? true : undefined, id);
  assert.equal(receipt.gaps.length + 1, parts.length, id);
  if (approval.steps) assert.deepEqual(guide.steps.map(step => step.slice(0, 2)), approval.steps, id);
  assert.equal(guide.labels.length, guide.steps.length, id);
  let meters = 0, relief = 0, marker = 0;
  parallel(parts, approval.parts, id, (part, [tile, count, instructions], label, i) => {
    checkUniqueKeys(Object.keys(part), crossing ? ['frame', 'points'] : ['points'], label);
    if (crossing) checkFrame(part.frame, tile, frames, label);
    const {points} = part;
    assert.equal(points.length, count, label);
    assert(points.every(p => p.length === 3 && p.every(Number.isFinite)), label);
    // Each span rounds independently. Neither lift motion nor the gap between tiles is a walk.
    // 每段步行独立取整。乘梯与地块交界处的间隔都不计入步行距离。
    meters += spanMeters(points);
    const heights = points.map(point => point[1]);
    relief = Math.max(relief, Math.max(...heights) - Math.min(...heights));
    let previous = -1;
    for (const step of guide.steps.slice(marker, marker + instructions)) {
      const [index, at] = step;
      assert(index === i && Number.isInteger(at) && at > previous && at < count, label);
      if (previous === -1) assert.equal(at, 0, label);
      assert.equal(step.at(-1) === '衔接', i < parts.length - 1 && at === count - 1, label);
      previous = at;
    }
    assert.equal(previous, count - 1, label);
    marker += instructions;
  });
  assert.equal(marker, guide.steps.length, id);
  assert.equal(meters, approval.meters, id);
  assert.equal(guide.length, meters, id);
  // Local segments share a vertical datum even when a tile seam splits their instructions.
  // 同一场景内的分段共用高度基准，跨越地块接缝时也按整条路线计算高差。
  if (!crossing || movement?.continuousRelief) {
    // Subtract the surveyed map offsets to express every landing in the origin's vertical frame.
    // 把各段高度换算到起点的坐标系。每次过门只扣除复核表中两张地图的基准差。
    let offsetY = 0;
    const heights = parts.flatMap((part, i) => {
      if (i && movement?.continuousRelief) offsetY += movement.steps[i - 1][4]?.[1] ?? 0;
      return part.points.map(point => point[1] - offsetY);
    });
    relief = Math.max(...heights) - Math.min(...heights);
  }
  // Reproduce the earlier measurement independently so the review can identify every correction.
  // 沿用旧版算法独立复算原高差，逐条核对修订范围。
  if (wholeRoute) {
    checkWalkRelief(walk, approval.links, approval.relief);
    return Math.round(relief);
  }
  assert.equal(Math.round(relief), approval.relief, id);
  assert.equal(guide.relief, approval.relief, id);
}

// Quantization puts these measured seams just above 10 cm. Pin the direction and all three axes.
// 取整后，这些接缝略宽于 10 厘米。逐一核对方向和三轴位移。
const surveyedSeams = new Map([
  ['grace-8cf92a10e93a93', [48, 567, 999]],
  ['grace-f03fca504db062', [-48, -567, -999]],
  ['grace-17fb477586b9fa', [998, 178, 65]],
  ['grace-3a6742738fa4ab', [-998, -178, -65]],
]);

// Both controls use the tower frame, even when the approach starts on the outdoor map.
// 即使玩家从室外进入圆厅，两根召梯拉杆也都使用塔内坐标。
const towerLevers = new Map([
  [34141512, [450.3851, -81.5, -198.4473]],
  [34141511, [435.8819, 30.5, -198.0409]],
]);

function towerControl(ascend) {
  const recall = towerLevers.get(ascend ? 34141512 : 34141511);
  return ascend ? {kind: 'towerLift', recall} : {kind: 'towerLift', recall, ascend: false};
}

function checkTowerProjection(current, original, tiles, toolVersion, label) {
  // Earlier editions only served the ascent. A new recording must state the direction explicitly.
  // 早期版本仅收录上行。新版原件必须写明方向。
  const legacy = /^1\.0\.0-alpha\.(?:2[2-9]|3\d|4[01])$/.test(toolVersion);
  const ascend = legacy && !Object.hasOwn(original, 'ascend') ? true : original.ascend;
  assert.equal(typeof ascend, 'boolean', label);
  if (legacy) assert(ascend, label);
  const approach = ['m60_47_51_00', 'm34_14_00_00'];
  assert.deepEqual(tiles, ascend ? approach : approach.reverse(), label);
  checkUniqueKeys(original.levers.map(row => row.entity), towerLevers.keys(), label);
  for (const {entity, point} of original.levers) assert.deepEqual(point, towerLevers.get(entity), label);
  assert.deepEqual(current, towerControl(ascend), label);
}

const bridgeUp = 'grace-07fb9b42146e01', bridgeDown = 'grace-7ebd6971690435';

// The upper lever unlocks only after the first ascent from the manor.
// 玩家从城寨乘梯上行一次后，才能在神授桥拉杆呼梯。
export function checkDivineBridgePassages(book) {
  const manor = 'grace_leyndell_royal_capital_main_fortified_manor_first_floor';
  const bridge = 'grace_leyndell_royal_capital_main_divine_bridge';
  checkGuardedPassage(book, manor, bridge, bridgeUp, ['leyndell:pre-ash'],
    /王城化灰前.*大厅.*双扇门.*下层.*第一次上行前.*无法呼梯/);
  checkGuardedPassage(book, bridge, manor, bridgeDown, ['flag:11000546', 'flag:11000600', 'leyndell:pre-ash'],
    /王城化灰前.*大厅.*双扇门.*乘升降台.*归还塔.*无法呼梯/);
}

// The east bridge joins two lifts. Directions refer to the departure side of each ride.
// 王城东桥的两端各有一部升降机。每次召梯都要核对玩家所在的楼层。
function checkBridgeLift(gap, tower, up, action, cue, exit, label) {
  assert.equal(cue, gap.detail, label);
  if (tower) {
    assert.deepEqual(gap.mechanism, towerControl(up), label);
    assert.equal(action, up ? '乘升降机上行约 112 米' : '乘升降机下行约 112 米', label);
    assert.match(exit, up ? /上层.*西北.*王城/ : /下层.*台阶.*禁域/, label);
  } else {
    assert.deepEqual(gap.mechanism, {kind: 'royalLift'}, label);
    assert.equal(action, up ? '乘升降机上行约 39 米' : '乘升降机下行约 39 米', label);
    assert.match(exit, up ? /到顶.*向东短跳.*长桥/ : /到底.*向西.*双扇门.*露台/, label);
  }
}

// Check the landing and the player's approach separately at each end of a lift.
// 按行进方向分别核对候梯位置、登梯提示和出梯落点。
const platform = /升降机.*平台.*拉杆/;
function keepCrossing(entering) {
  const signed = values => values.map(n => entering ? -n : n);
  const gate = ['map_edge', signed(keepSill.span), /两侧地面.*幽影城正门/,
    entering ? /门外推开.*门内地面显示完整/ : /城外地面显示完整.*已打开的正门/, signed(keepSill.shift)];
  const lift = ['event_lift', signed([27385, -1500043, -103568]), platform,
    entering ? /西北短跳约 1\.3 米.*中央踏板/ : /西南.*中央踏板/];
  const {room, field} = keepSill;
  return entering
    ? {floors: [field, room, room], steps: [gate, lift], lifts: {1: ['乘升降机上行约 150 米', /上层.*东北.*井口/]}}
    : {floors: [room, room, field], steps: [lift, gate], lifts: {0: ['乘升降机下行约 150 米', /下层.*东南短跳约 1\.3 米.*井沿/]}};
}

// Only the three steps outside Belurat allow reversal. The gate has a separate action in each direction.
// 塔之镇只有门外的三处台阶允许折返，进出正门时要分别核对开门动作。
function beluratCrossing(entering) {
  const {field, room, span, shift} = beluratSill;
  const signed = values => values.map(n => entering && n !== 0 ? -n : n);
  const door = entering ? /西北.*大门正中.*推开双扇门.*走进/ : /确认大门已经打开.*走出门.*长阶上方/;
  const gate = ['map_edge', signed(span), door, door, signed(shift)];
  const stairs = [[-13818, 9120, -15022], [15244, -10290, 14169], [15188, 9314, 13934]].map(signed).map(delta => {
    const cue = delta[1] > 0 ? /站稳.*跳上约 1 米高的台阶/ : /下方约 1 米.*平台.*跳下/;
    return ['native_transfer', delta, cue, cue];
  });
  return entering
    ? {floors: [field, field, field, field, room], belurat: true, reversible: [0, 1, 2], steps: [...stairs.reverse(), gate]}
    : {floors: [room, field, field, field, field], belurat: true, reversible: [1, 2, 3], steps: [gate, ...stairs]};
}

function ensisLift(up) {
  const call = up ? /下层.*井口西侧.*拉杆/ : /上层.*井口西侧.*拉杆/;
  const exit = up ? /上层.*停稳.*北侧出口短跳/ : /下层.*停稳.*南侧出口短跳/;
  return {floor: 'm61', ensis: true,
    steps: [['event_lift', up ? [7007, 330000, 80094] : [-7007, -330000, -80094], /升降机.*4 米.*平台.*拉杆/, call]],
    lifts: {0: [up ? '乘升降机上行约 33 米' : '乘升降机下行约 33 米', exit]}};
}

// Map and guide both point through the same threshold, in the current direction.
// 地图和步骤提示都要按本次行进方向穿过同一道门槛。
function plazaThreshold(sign, cue) {
  const span = [6245, 533, 14415].map(n => n * sign);
  return {floor: 'm60', steps: [['encounter_gate', span, cue, cue]]};
}

const tunnel = 'grace-727db5c6726f79', promenade = 'grace-8d486782b5cedb';
const groundJoin = /两块地面.*通行/;

function entranceLift(index, up) {
  const landing = up ? /停稳.*上层.*井口外.*拉杆无法操作.*另一端开启/ : /停稳.*下层.*井口外.*拉杆无法操作.*另一端开启/;
  return {[index]: ['乘坐升降机', landing]};
}

// Match each action to the signed displacement between its two landings, in tenths of a millimetre.
// 按万分之一米核对每个动作的起点到落点的有向位移。
// Both approaches use one surveyed doorway and the same two intermediate footholds.
// 两条雪原来路共用洞口接缝与洞内两处中间落脚点。
const forlorn = {
  floors: ['m60', 'm31_12_00_00', 'm31_12_00_00'], sill: 0, continuousRelief: true,
  steps: [
    ['stone_steps', [7596, -7325, 24744], /白雾消散.*往北下行.*安身洞窟/, null, [-12928, 0, -14464]],
    ['stone_steps', [1540, -19771, 39198], /往北分级下行.*下降约 2 米.*平地/],
  ],
};
// Both routes leave by the west beach. The two jumps land on different steps.
// 两条返程都从西部海滩出洞。玩家先跳到中间石阶，站稳后才能跳上坡顶。
const beachExit = {
  floors: ['m31_15_00_00', 'm31_15_00_00', 'm60'],
  steps: [
    ['stone_steps', [-9103, 20366, -32085], /南偏东.*1\.3 米.*南偏西原地起跳.*1\.5 米.*中间石阶.*站稳.*西南跳约 1 米.*坡顶/],
    ['map_edge', [-244, 15, -488], /朝南偏西走出洞口.*西部海滩/, null, [10624, 0, 9344]],
  ],
};
const rhiaId = 'grace-0295ad94e541f4';
const rhia = 'grace_gravesite_plain_cerulean_coast_finger_ruins_of_rhia';
const coastCross = 'grace_gravesite_plain_cerulean_coast_cerulean_coast_cross';
// Both approaches meet at the broken corridor. Check the same eight landings through to the roof.
// 两条路线在走廊断口汇合，从这里到屋顶共用八处落脚点。
const templeRoofSteps = [
  ['native_transfer', [27545, -17175, -17906], /弧形石道.*向东南跳约 3\.3 米/],
  ['native_transfer', [31682, -22170, 4803], /朝东跳约 3\.2 米.*石道/],
  ['native_transfer', [4108, -14388, 19929], /向北跳约 2 米.*碎石台/],
  ['native_transfer', [14005, -42153, -9870], /东南.*长台.*1\.7 米落下/],
  ['stone_steps', [4514, 5223, 8496], /东北跳约 1 米.*门槛/],
  ['stone_steps', [38092, 10418, -416], /石龙.*向东助跑跳约 3\.8 米.*斜台/],
  ['stone_steps', [18490, -56623, -24130], /东南跳约 3 米.*低约 5\.7 米的斜屋面/],
  ['stone_steps', [15160, -13129, -17710], /东南侧低约 1\.3 米的屋顶.*跳约 2\.3 米/],
];
const templeDescent = 'grace-6d13a028d1d620';
const academyAscent = 'grace-47ea92e25e735d';
const sewerDescent = 'grace-969c9339276453';
const academyReturn = 'grace-9c80130937db58';
const sewerReturn = 'grace-fc2ff4404555e1';
const haligtreeLift = 'grace-4b67dd93f95474';
const toPrayerRoom = 'grace-1f9814d6a947cf';
const toPromenade = 'grace-5c990878357744';
const ceruleanWest = 'grace-521f408fd74104';
const wyndhamAscent = 'grace-44d2d15772da0d';
const bowerDescent = 'grace-606ceafffe5b70';
const cliffroadDescent = 'grace-cc62a8230aa907';
const riverbankDescent = 'grace-c863b6ef81493f';
const moorthNorth = 'grace-789d72492d0cc8', moorthSouth = 'grace-633fbca9870f2e';
const moorthStations = [
  [12687.2438, 384.6295, 11148.9143], [12689.3, 385.2705, 11153], [12689.3, 386.47719, 11160.25],
  [12689.3, 386.94046, 11163.45], [12689.3, 388.91744, 11176], [12685.1246, 390.7974, 11182.3806],
];
// The lower bank shares junctions with pickup paths. No junction can reverse the initial drop.
// 取物路线在下层河岸与前往洞窟的路线交汇。任何岔口都不能逆向跳回上层。
const ellac = 'grace-9383645e57b2ff';
const ellacStart = 'grace_castle_front', ellacEnd = 'grace_gravesite_plain_main_ellac_river_cave';

export function checkEllacOutlet({routes, pairs, notices, waypoints, restrictions}) {
  assert.deepEqual(routes[ellac], [ellacStart, ellacEnd, 1174, 137]);
  assert.equal(pairs[ellacStart]?.[ellacEnd], ellac);
  assert.equal(pairs[ellacEnd]?.[ellacStart], undefined);
  for (const list of [waypoints.edges, waypoints.directions])
    assert(!list.some(([a, b]) => a === ellacStart && b === ellacEnd || a === ellacEnd && b === ellacStart));
  assert.match(notices[ellac], /跳下约 11 米.*无法原路跳回.*八次跳跃.*尚未实走/);
  for (const group of ['returns', 'gates', 'terrain', 'thresholds']) assert(!restrictions[group]?.[ellac]);
  const remaining = {...restrictions.returnVia}, ids = [];
  for (const [id, paths] of Object.entries(remaining)) {
    if (!paths.includes(ellac)) continue;
    assert.deepEqual(paths, [ellac], id);
    assert(restrictions.oneWay.includes(id), id);
    ids.push(id);
    delete remaining[id];
  }
  assert.equal(ids.length, 82);
  assert.equal(createHash('sha256').update(JSON.stringify(ids.sort())).digest('hex'),
    '2baa4e075a9a717c5895b12dad6fd74bc9f9b6296542f04310c680909f396a13', ellac);
  return {...restrictions, returnVia: remaining};
}

export function checkEllacSteps(walk) {
  const {id, guide, receipt, parts} = walk;
  assert.equal(id, ellac);
  const steps = checkTransferSteps(walk, 1174, 51, [22, 38, 40, 42, 44]);
  assert.equal(guide.relief, 137);
  assert.deepEqual(parts[0].points.at(-1), [12479.1455, 220.6565, 11120.3723]);
  assert.deepEqual(parts[1].points[0], [12481.302, 209.6599, 11120.283]);
  assert.match(steps[0][6], /无法原路跳回/);
  for (const [i, step] of steps.entries()) assert.match(step[4], movements.get(ellac).steps[i][2]);
  assert.deepEqual(receipt.gaps.slice(1).map(g => g.footholds), [
    [[12317.4296, 173.8081, 11160.578], [12315.7189, 174.3614, 11163.3036]],
    [[12308.985, 177.4614, 11155.6]],
    [[12304.4723, 178.3219, 11145.597], [12299.8683, 176.8413, 11145.357], [12294.212, 173.9816, 11144.475]],
    [[12294.8394, 172.0309, 11143.2772], [12291.5141, 169.874, 11142.1833]],
  ]);
  assert.equal(guide.steps.at(-1)[3], '抵达「艾拉克河洞窟」');
}

const shadedReturn = 'grace-e1230084145947';
const charoDescent = 'grace-8995290d8aae1c';
const rootCrossing = 'grace-b67031dd032c0a';
const viaductDescent = 'grace-6849066c297629';
const rauhDescent = 'grace-aefc08432eeb6a';
// Both exits use four jumps and two steps, then cross different outdoor seams.
// 两条路线都经过四次跳跃和两段短步，出洞后会经过不同的地块边界。
const stillwaterCave = 'grace_liurnia_of_the_lakes_main_stillwater_cave';
const stillwaterExits = new Map([
  ['grace-0c1774f7bf6f37', {
    to: 'grace_liurnia_of_the_lakes_main_laskyar_ruins', entry: 'grace-bf920dda0a850f',
    meters: 632, relief: 11, count: 23, seam: [-125, 0, 992], heading: /往西走.*交界处/,
  }],
  ['grace-b2f1dd5b92d474', {
    to: 'grace_liurnia_of_the_lakes_main_liurnia_highway_south', entry: 'grace-e2cf17f79b6717',
    meters: 665, relief: 71, count: 27, seam: [455, -34, 377], heading: /往北走.*交界处/,
  }],
]);

// The outer gallery bypasses the specimen in both positions.
// 不论标本是否已经升起，下楼都可以绕行外廊。
const galleryWalk = 'grace-f824452adc4a62';
const galleryFrom = 'grace_shadow_keep_storehouse_fourth_floor';
const galleryTo = 'grace_shadow_keep_storehouse_first_floor';
const canopyWalk = 'grace-a9a48910250f71';
const canopyReturn = 'grace-ed0a47a020c148';
const drainageReturn = 'grace-17343cfb80591c';
const ridgeDescent = 'grace-4f1686ef0381bf';
const ensisDescent = 'grace-f96d9b042136a3';
const westernDescent = 'grace-52dde6705aef97';
const crystalEntry = 'grace-a619a21a02629e';
const crystalExit = 'grace-6d095cb9a2a75a';
const crystalLake = 'grace_liurnia_of_the_lakes_main_east_gate_bridge_trestle';
const crystalMine = 'grace_liurnia_of_the_lakes_main_raya_lucaria_crystal_tunnel';

// The threshold changes frames. Its two jumps share the same boundary but use different takeoffs.
// 洞口两侧的地图坐标不同。去程和返程都经过这处边界，但要在不同的位置起跳。
function crystalCrossing(enter) {
  const {field, room, shift, span} = crystalSill;
  const signed = values => values.map(n => enter && n ? -n : n);
  const bank = enter ? /东北.*6 米.*向东.*9 米/ : /向西.*9 米.*西南.*6 米/;
  const gap = enter ? /联机雾墙.*向东走约 2 米.*向东跳约 3\.5 米/ : /联机雾墙.*向东挪半步.*向西跳约 3\.6 米/;
  const call = enter ? /升降机.*6 米.*拉杆/ : /升降机.*3 米.*拉杆/;
  const board = enter ? /停稳.*向东跳约 3\.5 米.*平台中央/ : /停稳.*向西跳约 2\.2 米.*平台中央/;
  const steps = [
    ['stone_steps', signed([-114000, -8203, -60010]), bank, bank],
    ['stone_steps', signed(span), gap, gap, signed(shift)],
    ['event_lift', signed([-88000, 360469, 0]), call, board],
  ];
  const ride = enter ? ['乘升降机下到矿道', /下降约 36 米.*向东跳约 2\.2 米/]
    : ['乘升降机返回上层', /上升约 36 米.*向西跳约 3\.5 米/];
  return {
    floors: enter ? [field, field, room, room] : [room, room, field, field],
    sill: 1, lifts: {[enter ? 2 : 0]: ride}, steps: enter ? steps : steps.reverse(),
    continuousRelief: true, verifyGuide: checkCrystalSteps,
  };
}

const forestReturn = 'grace-557c2cc2d3a6a3';
const grandStairway = 'grace-e3d2790bfeb800';
const farothDescent = 'grace-00e9c038271d58';
const bankDescent = 'grace-b4a33724111416';
const movements = new Map([
  [gelmirRidge, ridgeMovement],
  [rhiaDescent, charoMovement],
  [bankDescent, {
    floor: 'm60', continuousRelief: true, verifyGuide: checkBankSteps,
    steps: [['stone_steps', [109769, -263193, -16432],
      /下马.*东南跳约 3\.7 米.*下方约 8\.6 米.*东偏北跳约 3\.7 米.*低约 10\.5 米.*朝东跳约 4\.5 米.*下方约 7\.3 米/]],
  }],
  [farothDescent, {
    floor: 'm60', continuousRelief: true, verifyGuide: checkFarothSteps,
    steps: [['stone_steps', [-23071, -193513, -51284],
      /先下马.*气流东侧.*朝西南跳约 4\.1 米.*低约 11\.8 米.*窄斜石.*停稳后原地转向南偏东.*跳约 3 米.*低约 7\.5 米.*岩坡/]],
  }],
  [grandStairway, {
    floor: 'm61', singleLanding: true, continuousRelief: true, verifyGuide: checkGrandJumps,
    steps: [
      ['stone_steps', [-18540, -61407, 24280], /向西北跳约 3 米.*低约 6 米.*石台/],
      ['stone_steps', [-36200, -113703, 20870], /西偏北.*窄台.*跳约 4 米.*低约 11 米/],
      ['stone_steps', [-13840, 11458, 6750], /西偏北.*先原地起跳.*升起后再向前推.*约 1\.5 米.*高约 1\.1 米.*石沿/],
    ],
  }],
  [forestReturn, {
    floor: 'm12_03_00_00', singleLanding: true, verifyGuide: checkForestSteps,
    steps: [
      ['stone_steps', [20630, -97625, 59960], /北偏东.*跳约 6\.3 米.*低约 9\.8 米.*粗树根/],
      ['stone_steps', [16050, 11090, 3640], /向东跳约 1\.6 米.*高约 1\.1 米.*坡道/],
      ['stone_steps', [-5160, 11402, -14030], /南偏西跳约 1\.5 米.*高约 1\.1 米.*短树根/],
      ['stone_steps', [-10180, 8097, -25700], /南偏西跳约 2\.8 米.*高约 0\.8 米.*粗树根/],
      ['stone_steps', [14340, -19536, -8320], /东南跳约 1\.7 米.*低约 2 米.*坡道/],
    ],
  }],
  [westernDescent, {
    floor: 'm61', continuousRelief: true, verifyGuide: checkWesternSteps,
    steps: [
      ['stone_steps', [-3221, -48648, -15341], /南偏西跳约 1\.6 米.*4\.9 米.*浅滩/],
      ['stone_steps', [-11342, -90787, -23383], /南偏西跳约 2\.6 米.*9\.1 米.*城墙顶/],
      ['stone_steps', [-80900, -85677, 26700], /矮.*东南.*西北.*城垛.*斜屋顶/],
      ['stone_steps', [43888, -130175, 15199], /东偏北跳约 4\.6 米.*13 米.*平地/],
    ],
  }],
  [ensisDescent, {
    floor: 'm61', verifyGuide: checkEnsisSteps,
    steps: [
      ['stone_steps', [-3221, -48648, -15341], /南偏西跳约 1\.6 米.*4\.9 米.*浅滩/],
      ['stone_steps', [-18560, -87421, -48781], /南偏西跳约 5\.2 米.*8\.7 米.*长方平台/],
      ['stone_steps', [54289, -100326, -45084], /东南跳约 7\.1 米.*10 米.*下层地面/],
    ],
  }],
  [gaelSill.route, {
    floors: [gaelSill.field, ...Array(8).fill(gaelSill.room)],
    sill: 0, continuousRelief: true, reversible: [1, 2], verifyGuide: checkGaelShaft,
    steps: [
      ['map_edge', [0, 541, 54000], /下马.*向北走约 5 米/, /等坑道出现/, [-11904, 0, -10112]],
      ['native_transfer', [181, -9180, 10696], /两块地面之间/, /向北走下一级.*约 1 米低/],
      ['native_transfer', [2562, -6792, 10280], /两块地面之间/, /朝北略偏东.*窄道/],
      ['stone_steps', [0, -19540, 24000], /先往下走一步.*再下一级.*每级约低 1 米/],
      ['stone_steps', [-43300, -82534, 20700], /清掉两名守兵.*西北.*低约 8 米.*近 5 米/],
      ['native_transfer', [14558, -33921, -236], /向下的单向衔接/, /向东.*3\.4 米.*落到上面/],
      ['stone_steps', [-21395, -129116, -68983], /南偏西.*7\.2 米.*12\.9 米/],
      ['stone_steps', [7832, -106144, 13050], /东北.*1\.5 米.*10\.6 米/],
    ],
  }],
  [crystalEntry, crystalCrossing(true)],
  [crystalExit, crystalCrossing(false)],
  [ridgeDescent, {
    floor: 'm61', verifyGuide: checkRidgeSteps,
    steps: [['stone_steps', [165020, -297851, -1620], /第一跳朝东偏北.*第二根石柱.*斜坡/]],
  }],
  [drainageReturn, {
    floor: 'm15_00_00_00', singleLanding: true, verifyGuide: checkDrainageSteps,
    steps: [
      ['ladder', [256, 49967, -9997], /梯底.*攀爬提示.*向上约 5 米/],
      ['stone_steps', [-41670, -62446, 880], /正西.*树根.*跳约 4\.2 米.*低约 6\.2 米/],
    ],
  }],
  [canopyReturn, {
    floor: 'm12_03_00_00', verifyGuide: checkCanopyReturn,
    steps: [['stone_steps', [-37720, -6465, -41190], /西南.*低约 0\.8 米.*4\.4 米.*站稳.*朝南.*1\.5 米.*南侧粗根/]],
  }],
  [canopyWalk, {
    floor: 'm12_03_00_00', verifyGuide: checkCanopySteps,
    steps: [['stone_steps', [12152, -5158, 54773], /东北跳约 1\.7 米.*南侧两条粗根交叠处站稳.*正北.*4\.2 米.*北侧粗根/]],
  }],
  [galleryWalk, {
    floor: 'm21_01_00_00', singleLanding: true, verifyGuide: checkGallerySteps,
    steps: [['stone_steps', [15595, -80146, 17449], /矮障碍.*半米.*北偏东起跳.*向右收.*东北方约 2\.3 米.*低约 8 米.*三楼回廊/]],
  }],
  ...Array.from(stillwaterExits, ([id, {seam, heading}]) => [id, {
    floors: ['m31_04_00_00', 'm31_04_00_00', 'm60_39_40_00', 'm60'],
    continuousRelief: true, sill: 1, verifyGuide: checkStillwaterSteps,
    steps: [
      ['stone_steps', [-54570, 29324, 60850], /北偏西跳约 2\.6 米.*西北跳约 1\.3 米.*北偏西跳约 2\.3 米/],
      ['map_edge', [-757, 204, 6], /往西北走到洞口.*石拱/, null, [10112, 0, 10368]],
      ['map_edge', seam, heading],
    ],
  }]),
  [viaductDescent, {
    floor: 'm61', continuousRelief: true, verifyGuide: checkViaductSteps,
    steps: [
      ['native_transfer', [-8688, -131780, -25865], /南偏西.*2\.7 米.*13\.2 米/],
      ['native_transfer', [-14810, -107533, -2265], /西偏南.*1\.5 米.*10\.8 米/],
      ['native_transfer', [-9333, -66198, -814], /向西.*0\.9 米.*6\.6 米/],
      ['native_transfer', [-15256, -73158, 14724], /西北.*2\.1 米.*7\.3 米/],
      ['native_transfer', [-15901, -132335, 14414], /西北.*2\.1 米.*13\.2 米/],
      ['stone_steps', [-22010, -133595, 70930], /北偏西.*6\.8 米.*13\.2 米.*斜石面.*站稳.*0\.7 米/],
    ],
  }],
  [rauhDescent, {
    floor: 'm61', continuousRelief: true, verifyGuide: checkRauhSteps,
    steps: [
      ['native_transfer', [-21030, -122868, 18150], /断桥右侧.*西北跳约 2\.8 米.*低约 12 米.*石桥/],
    ],
  }],
  [rootCrossing, {
    floor: 'm12_03_00_00', singleLanding: true, verifyGuide: checkRootSteps,
    steps: [
      ['stone_steps', [-6870, 10624, -11650], /西南.*1\.4 米.*高约 1\.1 米.*树根/],
      ['stone_steps', [-17340, -61377, -17510], /树根西端.*西南.*2\.5 米.*低约 6\.1 米.*树根/],
    ],
  }],
  [charoDescent, {
    floor: 'm61', continuousRelief: true, singleLanding: true, verifyGuide: checkCharoSteps,
    steps: [
      ['stone_steps', [-5339, -31843, -35691], /向南稍偏西.*3\.6 米.*3\.2 米.*浅滩/],
      ['map_edge', [-959, -831, -260], /沿路往南.*交界处.*高差/],
      ['stone_steps', [-12092, -57137, -30801], /向南偏西.*3\.3 米.*5\.7 米.*河岸/],
    ],
  }],
  [shadedReturn, {
    floor: 'm60', continuousRelief: true, singleLanding: true, verifyGuide: checkShadedSteps,
    steps: [
      ['stone_steps', [35959, -46464, -17012], /东南.*4 米.*低约 4\.6 米.*岩面/],
      ['stone_steps', [-8605, 12198, -12798], /西南.*1\.5 米.*高约 1\.2 米.*石坎/],
    ],
  }],
  [ellac, {floor: 'm61', continuousRelief: true, verifyGuide: checkEllacSteps, steps: [
    ['native_transfer', [21565, -109966, -893], /岩沿面向东.*11 米.*退两米助跑.*东跳出约 2 米/],
    ['stone_steps', [-30601, 18442, 10746], /毒花.*西南.*助跑.*2\.1 米.*西北.*3\.2 米/],
    ['stone_steps', [-4972, 9831, -12340], /南方.*助跑.*1\.3 米.*高约 1\.0 米/],
    ['stone_steps', [-114847, -51922, -34680], /西南.*助跑.*2\.6 米.*向西.*4\.6 米.*向西.*5\.7 米/],
    ['stone_steps', [-29019, -41402, -21757], /南方.*助跑.*1\.2 米.*向西.*3\.5 米/],
  ]}],
  [moorthNorth, {
    floor: 'm61', continuousRelief: true, verifyGuide: checkMoorthSteps,
    steps: [['stone_steps', [-21192, 61679, 334663], /南口.*东北.*5 米.*东侧向北走约 7 米.*向北跳约 3\.2 米/]],
  }],
  [moorthSouth, {
    floor: 'm61', continuousRelief: true, verifyGuide: checkMoorthSteps,
    steps: [['stone_steps', [21192, -61679, -334663], /北口.*东南.*8 米.*东侧向南走约 13 米.*向南跳约 3\.2 米/]],
  }],
  [riverbankDescent, {
    floors: [...Array(15).fill('m61'), 'm43_00_00_00'],
    continuousRelief: true, singleLanding: true, verifyGuide: checkRivermouthDescent,
    steps: [
      ['stone_steps', [58607, -89170, -34084], /面向东南方，跳到约 6\.8 米外、低约 8\.9 米的岩台。/],
      ['stone_steps', [54618, -102970, 60349], /面向东北方，跳到约 8\.1 米外、低约 10\.3 米的岩台。/],
      ['stone_steps', [-31448, -125991, -15202], /面向西南方，跳到约 3\.5 米外、低约 12\.6 米的岩台。/],
      ['stone_steps', [43340, -47823, 36800], /面向东北方，跳到约 5\.7 米外、低约 4\.8 米的岩台。/],
      ['stone_steps', [50300, -110435, 69950], /面向东北方，跳到约 8\.6 米外、低约 11\.0 米的岩台。/],
      ['stone_steps', [-48055, -36477, -25500], /面向西南方，跳到约 5\.4 米外、低约 3\.6 米的岩台。/],
      ['stone_steps', [-25063, -65561, -66385], /面向南方，跳到约 7\.1 米外、低约 6\.6 米的岩台。/],
      ['stone_steps', [-51731, -96331, -52144], /面向西南方，跳到约 7\.3 米外、低约 9\.6 米的岩台。/],
      ['stone_steps', [-40194, -80572, -50646], /面向西南方，跳到约 6\.5 米外、低约 8\.1 米的岩台。/],
      ['stone_steps', [-9065, -128903, 47808], /面向北方，跳到约 4\.9 米外、低约 12\.9 米的岩台。/],
      ['stone_steps', [22705, -108176, 29927], /面向东北方，跳到约 3\.8 米外、低约 10\.8 米的岩台。/],
      ['stone_steps', [11040, -45554, 15867], /面向东北方，跳到约 1\.9 米外、低约 4\.6 米的岩台。/],
      ['stone_steps', [61220, -94090, 1623], /面向东方，跳到约 6\.1 米外、低约 9\.4 米的岩台。/],
      ['stone_steps', [35188, -128328, -45380], /面向东南方，跳到约 5\.7 米外、低约 12\.8 米的河岸。/],
      ['map_edge', [-40, 0, 160], /沿河岸从洞口走进河尾洞窟。/, null, [-11904, 0, -11392]],
    ],
  }],
  [cliffroadDescent, {
    floor: 'm61', continuousRelief: true, verifyGuide: checkCliffroadSteps,
    steps: [
      ['stone_steps', [-34150, -110454, 68579], /北偏西.*7\.7 米.*低约 11 米.*岩台/],
      ['stone_steps', [-16409, 12423, -799], /向西跳约 1\.6 米.*高约 1\.2 米.*岩台/],
      ['stone_steps', [-73710, -130345, 50983], /西北.*下方约 13 米.*岩台.*9 米/],
      ['stone_steps', [-24810, -96507, 74881], /北偏西.*7\.9 米.*低约 9\.7 米.*岩台/],
      ['stone_steps', [60281, -64894, 449], /正东.*6 米.*低约 6\.5 米.*坡脚/],
    ],
  }],
  [bowerDescent, {
    floor: 'm60', continuousRelief: true, verifyGuide: checkBowerSteps,
    steps: [
      ['stone_steps', [-53735, -115733, -19052], /西偏南.*5\.7 米.*低约 11\.6 米.*岩地/],
      ['stone_steps', [9373, -10371, 26846], /北偏东.*2\.8 米.*低约 1 米.*石台/],
      ['stone_steps', [23397, -128293, 35838], /东北.*下方约 12\.8 米.*岩台.*4\.3 米/],
      ['stone_steps', [43120, -31817, -31048], /东南.*5\.3 米.*低约 3\.2 米.*坡脚/],
    ],
  }],
  [wyndhamAscent, {
    floor: 'm60', continuousRelief: true, verifyGuide: checkWyndhamSteps,
    steps: [
      ['stone_steps', [10893, -11894, 15153], /东北.*1\.9 米.*低约 1\.2 米.*岩面/],
      ['stone_steps', [-10910, 12269, 19489], /北偏西.*2\.2 米.*高约 1\.2 米.*窄岩脊/],
      ['stone_steps', [-21313, 2064, 32047], /西北.*3\.8 米.*高约 0\.2 米.*平石/],
      ['stone_steps', [-3567, 11801, 16625], /北偏西.*1\.7 米.*高约 1\.2 米.*石阶/],
      ['stone_steps', [-493, 5946, 20296], /向北短跳约 2 米.*高约 0\.6 米.*石面/],
      ['stone_steps', [-27621, 6900, -20901], /西南.*3\.5 米.*高约 0\.7 米.*岩台/],
      ['stone_steps', [-25777, -1954, -22485], /西南.*3\.4 米.*低约 0\.2 米.*山道/],
    ],
  }],
  [ceruleanWest, {
    floor: 'm61', continuousRelief: true, verifyGuide: checkCeruleanSteps,
    steps: [
      ['stone_steps', [-15493, 9002, -19682], /西南.*2\.5 米.*高约 0\.9 米.*岩脊/],
      ['stone_steps', [-10024, -43740, -1143], /面向西.*4\.4 米.*短跳约 1 米/],
      ['stone_steps', [-24984, -17391, 171], /朝西短跳.*2\.5 米.*低约 1\.7 米/],
    ],
  }],
  [toPrayerRoom, {
    floor: 'm15_00_00_00', verifyGuide: checkPrayerRoomSteps,
    lifts: {1: ['乘升降机下行', /下层.*往北走出升降机/]},
    steps: [
      ['ladder', [-7210, -494481, 6930], /梯顶.*攀爬提示.*向下约 49\.45 米/],
      ['event_lift', [-47249, -1104853, 109799], /升降机离这里约 6 米.*平台不在本层.*拉动旁边的拉杆/],
    ],
  }],
  [toPromenade, {
    floor: 'm15_00_00_00', verifyGuide: checkPrayerRoomSteps,
    lifts: {0: ['乘升降机上行', /上层.*南侧离开升降机/]},
    steps: [
      ['event_lift', [47249, 1104853, -109799], /升降机离这里约 7 米.*平台不在本层.*拉动旁边的拉杆/],
      ['ladder', [7210, 494481, -6930], /梯底.*攀爬提示.*向上约 49\.45 米/],
    ],
  }],
  ['grace-bf0fcc058bf38e', {
    floor: 'm15_00_00_00', reversible: [0, 4], singleLanding: true,
    lifts: {9: ['乘升降机下行', /停稳后从西偏南一侧离开.*往西走/, /教堂地面往西南走.*升降机上站/]},
    steps: [
      ['native_transfer', [5523, -21255, 38491], /朝北.*4 米.*洞口低约 2 米.*跳到树枝/],
      ['native_transfer', [5310, -43804, 7793], /树枝北端.*东北.*4 米.*落到石梁/],
      ['native_transfer', [-6360, -35687, 20139], /朝北稍偏西.*树枝.*石梁低约 3\.6 米/],
      ['stone_steps', [-34375, -30561, -12283], /西稍偏南跳约 3\.7 米.*低约 3 米.*斜面/],
      ['native_transfer', [25235, -22441, 21104], /东北.*屋面低约 2 米.*跳上屋顶/],
      ['stone_steps', [20614, -97960, 27804], /洞口朝东北.*横梁.*低约 10 米.*落地就停/],
      ['stone_steps', [-34084, -57635, 8860], /朝西稍偏北.*宝箱旁的高台低约 6 米.*腐败眷属/],
      ['stone_steps', [42072, -44946, 13201], /东南角.*朝东稍偏北.*跳约 4\.4 米.*低约 4\.5 米/],
      ['stone_steps', [-30564, -57997, 29919], /朝西北跳约 4\.3 米.*低约 5\.8 米.*教堂地面/],
      ['event_lift', [-89500, -615038, -41498], /井口西北侧的拉杆召梯.*停稳.*下行约 62 米/],
    ],
  }],
  [haligtreeLift, {
    floor: 'm15_00_00_00', verifyGuide: checkHaligtreeLiftSteps,
    lifts: {0: ['乘捷径升降机上行', /停稳后.*西侧离开.*往北走/, /首次启用.*下层登上平台/]},
    steps: [
      ['event_lift', [-69609, 660409, 7387], /平台不在下层.*井口北侧的拉杆.*平台中央.*上行约 66 米/],
    ],
  }],
  [academyReturn, {
    floor: 'm14_00_00_00', reversible: [2], verifyGuide: checkAcademyReturnSteps,
    lifts: [
      ['乘大水车下到北侧墓地', /下降约 80 米.*向北跳上岩台.*向东绕到水车另一侧/, /错过墓地岩台.*谷底.*翻转/, 'wheel'],
      ['换乘东侧上行踏板', /东侧岩沿.*向东跳上岸.*向北走/, /中层岩沿.*校舍外.*西侧的下行踏板/, 'wheel'],
    ],
    steps: [
      ['event_lift', [-34085, -798688, 95416], /下行踏板.*向北跳.*西北角.*墓碑/],
      ['event_lift', [30287, 415158, -25331], /上行踏板.*向南跳.*上升约 42 米.*靠东/],
      ['native_transfer', [-13287, 3579, -737], /朝西跳约 1\.3 米.*高约半米.*小径/],
    ],
  }],
  [sewerReturn, {
    floor: 'm35_00_00_00', verifyGuide: checkSewerReturnSteps,
    lifts: {0: ['乘升降机上行', /停稳.*西南离开竖井.*活壶房间/, /底层赐福.*确认平台位置/]},
    steps: [
      ['event_lift', [-43676, 1402929, -93065], /平台在上层.*拉杆呼梯.*平台中央.*上行约 140 米/],
      ['ladder', [7071, 100095, -7071], /梯子爬升约 10 米.*梯顶站稳/],
      ['ladder', [-7071, 149060, 7071], /贴墙的长梯.*向上爬约 15 米.*小恶魔/],
    ],
  }],
  [academyAscent, {
    floor: 'm14_00_00_00', reversible: [0], verifyGuide: checkAcademySteps,
    lifts: {1: ['乘大水车上行', /踏板与南侧岩台齐平.*西南跳.*校舍/, /错过.*踏板翻转前跳离/, 'wheel']},
    steps: [
      ['native_transfer', [13287, -3579, 737], /朝东跨到.*1\.3 米.*小径/],
      ['event_lift', [-84435, 313038, -84053], /上行踏板.*向西跳.*上升约 31 米.*西南角/],
    ],
  }],
  [sewerDescent, {
    floor: 'm35_00_00_00', singleLanding: true, verifyGuide: checkSewerSteps,
    lifts: {15: ['乘升降机下行', /停稳.*东北出井/, /活壶.*长梯.*上层/]},
    steps: [
      ['stone_steps', [-9500, -49169, -8101], /地栅.*东北边.*西南.*五米.*落下/],
      ['native_transfer', [-15334, -50392, 15151], /破口.*西北.*五米.*管壁.*跳约两米/],
      ['switch_door', [-12120, 3665, -13336], /老鼠通道.*单扇门.*西南推门/],
      ['stone_steps', [21655, 131, 21756], /圆洞.*东北跳.*管壁.*三米/],
      ['ladder', [2589, 48867, -9659], /短梯.*攀爬提示.*向上爬约五米/],
      ['switch_door', [6720, 5, -16835], /短梯.*朝南推开双扇门/],
      ['native_transfer', [9144, -85393, 720], /双扇门.*朝东落下约八米半/],
      ['ladder', [-7071, 149060, 7071], /长梯.*向上爬约十五米.*小恶魔/],
      ['native_transfer', [7521, -11841, -37267], /南偏东.*3\.8 米.*低约 1\.2 米.*管顶.*助跑/],
      ['native_transfer', [11921, -104125, 6394], /东北.*横管.*下落约 10 米/],
      ['native_transfer', [-16500, 12829, 17860], /西北跳.*石砌走道.*拱门/],
      ['native_transfer', [14688, -60541, 15655], /木台.*东北.*大管道.*落下约 6 米/],
      ['stone_steps', [14330, -33215, 16630], /东北跳过.*凸缘.*洞中央.*低约 3\.5 米/],
      ['native_transfer', [7385, -47798, 2792], /朝东.*破口底部.*落差约五米/],
      ['ladder', [-7071, -100095, 7071], /梯顶.*攀爬提示.*下行约 10 米/],
      ['event_lift', [43676, -1402929, 93065], /拉杆呼梯.*停稳.*中央.*下行约 140 米/],
    ],
  }],
  [templeDescent, {
    floor: 'm13_00_00_00', singleLanding: true, verifyGuide: checkTempleSteps,
    lifts: {0: ['乘升降机下行', /下层.*向东走出井口.*北面/, /井口外等候/]},
    steps: [
      ['event_lift', [-27079, -490000, -18006], /平台不在上层.*井口旁的拉杆.*停稳.*中央.*下行约 49 米/],
      ...templeRoofSteps,
    ],
  }],
  [rhiaId, {
    floor: 'm61', continuousRelief: true, verifyGuide: checkRhiaSteps, steps: [
      ['stone_steps', [-29474, 8006, 7881], /西偏北.*跳约 3 米.*高约 0\.8 米.*低岩台/],
      ['stone_steps', [-2582, 10824, -10822], /南偏西.*跳约 1 米.*高约 1 米.*岩沿/],
      ['stone_steps', [-108288, 34171, 4388], /西上坡约 6 米.*凸石.*右转.*西北走约 5 米/],
    ],
  }],
  ['grace-94cabe8eefedbe', {
    floors: ['m60', ...Array(5).fill('m31_15_00_00')], sill: 0, encounter: 'coastalFog',
    continuousRelief: true, verifyGuide: checkIslandReturn, steps: [
      ['map_edge', [160, -122, -692], /海岛北侧.*进洞.*向下走/, null, [-10624, 0, -9344]],
      ['stone_steps', [9252, -21982, 44435], /北偏西轻跳.*低约 1\.5 米.*站稳.*东北轻跳.*低约 0\.7 米/],
      ['encounter_gate', [8248, -261, 13718], /两名亚人首领均已击败.*后门.*东北进入大厅/],
      ['encounter_gate', [3704, 1410, 19654], /大厅北侧.*穿出.*两级石阶下/],
      ['stone_steps', [13425, 22157, 30266], /原地起跳后向北移约 1 米.*小平台.*站稳.*东北跳约 2 米.*上层岩道/],
    ],
  }],
  ['grace-b169304db833e3', {
    floors: ['m31_12_00_00', 'm31_12_00_00', 'm60'], sill: 1,
    continuousRelief: true, verifyGuide: checkForlornExit, steps: [
      ['stone_steps', [-12277, 20755, -39385], /西南跳约 2\.6 米.*西侧凸出.*站稳.*南偏东跳约 2 米.*上层通道/],
      ['stone_steps', [-7596, 7325, -24744], /封印已经解除.*南偏西上行约 3 米.*雪地/, null, [12928, 0, 14464]],
    ],
  }],
  ['grace-3463d8183ecc55', beachExit],
  ['grace-dc87b370c1f5d4', beachExit],
  ['grace-4131fd612d7094', {floor: 'm18_00_00_00', singleLanding: true, steps: [
    ['stone_steps', [-32400, -58463, 16200], /西北.*5\.8 米的岩台.*3\.6 米/],
    ['stone_steps', [-9000, -102539, 30600], /北偏西.*10\.3 米的石地.*3\.2 米/],
  ]}],
  ['grace-82a0dac2768420', {floor: 'm18_00_00_00', singleLanding: true, steps: [
    ['stone_steps', [-8000, 7913, 8000], /西北跳.*1\.1 米.*0\.8 米的岩石/],
    ['stone_steps', [12800, 10406, 6400], /东北.*1\.4 米.*1 米的通道/],
    ['stone_steps', [-14400, -66607, -34200], /西南.*6\.7 米的石地.*3\.7 米/],
  ]}],
  ['grace-ed75c00aeebb94', forlorn],
  ['grace-a222aa96b4ab60', forlorn],
  // A field seam may change tile names without changing the height datum.
  // 野外接缝两侧的地块名可能不同，计算整条路线高差时只扣除实测的坐标偏移。
  ['grace-b4e567047b1812', {floors: ['m60', 'm18_00_00_00', 'm18_00_00_00'], continuousRelief: true, lifts: entranceLift(1, false), steps: [
    ['stone_steps', [14759, 207, -26595], /石门.*向东南短跳约 3 米/, undefined, [-11027, -16, -9242]],
    ['event_lift', [68570, -584048, -57808], /升降机.*平台.*拉杆/, /平台不在本层.*拉杆/],
  ]}],
  ['grace-6172c361fa8049', {floors: ['m18_00_00_00', 'm18_00_00_00', 'm60'], continuousRelief: true, lifts: entranceLift(0, true), steps: [
    ['event_lift', [-68570, 584048, 57808], /升降机.*平台.*拉杆/, /平台不在本层.*拉杆/],
    ['stone_steps', [-14759, -207, 26595], /石门.*向西北短跳约 3 米/, undefined, [11027, 16, 9242]],
  ]}],
  ['grace-bd3b55530cbdb8', {floors: ['m60', 'm32_00_00_00', 'm32_00_00_00'], continuousRelief: true, lifts: entranceLift(1, false), steps: [
    ['map_edge', [-267, 253, -900], /进入摩恩坑道/, undefined, [-11136, 0, -8576]],
    ['event_lift', [61664, -360719, -89443], /升降机.*平台.*拉杆/, /平台不在本层.*拉杆/],
  ]}],
  ['grace-c293dc6a352c3e', {floors: ['m32_00_00_00', 'm32_00_00_00', 'm60_43_33_00', 'm60'], continuousRelief: true, lifts: entranceLift(0, true), steps: [
    ['event_lift', [-61664, 360719, 89443], /升降机.*平台.*拉杆/, /平台不在本层.*拉杆/],
    ['map_edge', [267, -253, 900], /走出摩恩坑道/, undefined, [11136, 0, 8576]],
    ['map_edge', [0, 0, 0], /沿亮线继续走/],
  ]}],
  ['grace-48ecf920d48e4f', {floors: ['m60', 'm60', 'm31_02_00_00'], continuousRelief: true, steps: [
    ['native_transfer', [18394, -81236, 19886], /单向下落约 8\.1 米/],
    ['map_edge', [-861, -149, -246], /进入灵庙原野洞窟/, undefined, [-10880, 0, -8576]],
  ]}],
  ['grace-c76fdddfd2612e', {floors: ['m31_02_00_00', 'm60_42_33_00', 'm60', 'm60'], continuousRelief: true, steps: [
    ['map_edge', [861, 149, 246], /走出灵庙原野洞窟/, undefined, [10880, 0, 8576]],
    ['native_transfer', [18007, -52119, 6788], /单向下落约 5\.2 米/],
    ['map_edge', [0, 0, 0], /沿亮线继续走/],
  ]}],
  ['grace-3f9a8a7ab1dac4', {floors: ['m31_17_00_00', 'm31_17_00_00', 'm60', 'm60'],
    continuousRelief: true, singleLanding: true, verifyGuide: checkHighroadExit, steps: [
      ['stone_steps', [11375, 12104, -6750], /东南原地起跳.*身体升起.*1\.3 米.*上层石面/],
      ['map_edge', [43750, 8386, -1250], /东略偏南.*跳约 2\.2 米.*门槛外的石坡.*向东再走约 2\.2 米/, undefined, [11136, 0, 10112]],
      ['stone_steps', [34000, 2552, -8000], /石台边缘.*东略偏南跳约 3\.5 米.*对岸/],
    ]}],
  ['grace-c709e3780f7a54', {floors: ['m60', 'm60', 'm31_17_00_00', 'm31_17_00_00'], continuousRelief: true, steps: [
    ['stone_steps', [-34000, -2552, 8000], /河岸.*西略偏北跳约 3\.5 米/],
    ['map_edge', [-41250, -8171, 0], /向西走进洞口.*门槛/, undefined, [-11136, 0, -10112]],
    ['stone_steps', [-12375, -10676, -1625], /台阶边缘.*向西迈出/],
  ]}],
  ['grace-87c3b75f7a4fa5', {floors: ['m60', 'm60', 'm32_01_00_00', 'm32_01_00_00'], continuousRelief: true, lifts: entranceLift(2, false), steps: [
    ['map_edge', [-5405, -5, 7768], /浅水区往西北/],
    ['map_edge', [-2000, -834, 29000], /坑道口往北走进通道/, undefined, [-10880, 0, -9600]],
    ['event_lift', [-101519, -360629, 37706], /升降机.*平台.*拉杆/, /平台不在本层.*拉杆/],
  ]}],
  ['grace-28770a9921c371', {floors: ['m32_01_00_00', 'm32_01_00_00', 'm60', 'm60'], continuousRelief: true, lifts: entranceLift(0, true), steps: [
    ['event_lift', [101519, 360629, -37706], /升降机.*平台.*拉杆/, /平台不在本层.*拉杆/],
    ['map_edge', [2000, 834, -29000], /向南走出坑道/, undefined, [10880, 0, 9600]],
    ['map_edge', [-10468, 0, -3373], /浅水区向西南/],
  ]}],
  ['grace-2b7ac195880a84', {floor: 'm60', continuousRelief: true, steps: [
    ['stone_steps', [0, -129704, 36000], /崖边向北跳/],
    ['stone_steps', [28000, -95004, -32000], /第一块大墓碑向东南跳/],
    ['stone_steps', [-8000, -99093, 35000], /小墓碑向北跳/],
    ['stone_steps', [20000, -99970, -35000], /北侧大墓碑向东南跳/],
    ['stone_steps', [-26462, -88836, 24455], /东南小墓碑向西北跳/],
    ['stone_steps', [-30000, -157897, 15000], /西北大墓碑向西北跳/],
  ]}],
  ['grace-343190af295670', {floor: 'm60', continuousRelief: true, lifts: entranceLift(0, true), steps: [
    ['event_lift', [63313, 179066, 22816], /升降机.*平台.*拉杆/, /平台不在本层.*拉杆/],
    ['stone_steps', [17000, 16, 7000], /上层拉杆.*东北向前跳/],
  ]}],
  ['grace-ab59dca6afdfa0', {floor: 'm60', continuousRelief: true, lifts: entranceLift(1, false), steps: [
    ['stone_steps', [-17000, -16, -7000], /楼梯底部.*西南跳/],
    ['event_lift', [-63313, -179066, -22816], /升降机.*平台.*拉杆/, /平台不在本层.*拉杆/],
  ]}],
  ['grace-0ba474605cce82', {floor: 'm10_00_00_00', reversible: [2, 3, 4], continuousRelief: true, steps: [
    ['map_edge', [-322, -9, -240], /穿过正门南侧的窄门/],
    ['stone_steps', [-21301, 9223, 426], /坡顶朝西.*向前跳/],
    ['native_transfer', [9168, -8830, -15490], /两块地面之间.*检查脚下/],
    ['native_transfer', [-2544, 9840, -13379], /两块地面之间.*检查脚下/],
    ['native_transfer', [-6900, 14881, -12464], /两块地面之间.*检查脚下/],
    ['stone_steps', [-26000, -59778, -27000], /向西南看.*向前跳/],
  ]}],
  // Check each descent in its surveyed direction, including the independent lift action.
  // 逐一核对每处跳落的方向，并单独检查升降机动作。
  ['grace-494730aab532fa', {floor: 'm12_03_00_00', singleLanding: true, steps: [
    ['stone_steps', [1802, -94706, -32152], /向南俯视.*石台.*跳出约 3 米/],
    ['native_transfer', [19935, -48462, 379], /向东跳出约 2 米.*树根中央/],
    ['native_transfer', [5054, -58598, 15922], /向北稍偏东跳出约 2 米.*树根/],
    ['native_transfer', [-18712, -46560, -13663], /朝西南跳出约 2 米.*短根/],
    ['stone_steps', [-40363, -59098, -8275], /向西偏南.*助跑跳出约 4 米.*粗根/],
    ['stone_steps', [-9868, -56711, -18814], /往南稍偏西跳出约 2 米.*石台/],
    ['native_transfer', [6297, -55274, -14915], /向南稍偏东跳出约 2 米.*树根/],
    ['stone_steps', [17321, -29944, -34922], /向东南助跑跳出约 4 米.*树根/],
    ['stone_steps', [17981, -78143, -31537], /往东南跳出约 4 米.*第一块石台/],
    ['stone_steps', [-38530, -56736, -50756], /西南.*第二块石台.*助跑.*6\.4 米/],
    ['native_transfer', [-18308, -93088, 1326], /朝西跳出约 2 米.*树根/],
    ['stone_steps', [18730, -55659, 6750], /东稍偏北跳出约 2 米.*粗根中央/],
    ['stone_steps', [6820, -111579, -38700], /低约 11\.2 米.*南稍偏东跳约 3\.9 米/],
    ['stone_steps', [-6670, -18299, 8750], /西北跳约 1\.1 米.*低约 1\.8 米的坡道/],
  ]}],
  ['grace-0e249de80982f8', {floor: 'm13_00_00_00', singleLanding: true, lifts: {3: ['乘升降机上行', /上层.*西南/, /井口外/]}, steps: [
    ['stone_steps', [-16204, -37011, 1450], /窗沿.*向西小跳约 1\.6 米/],
    ['stone_steps', [-6347, -13088, 10726], /西北侧的碎石台.*小跳约 1\.2 米/],
    ['stone_steps', [2960, -14478, 16254], /向北偏东跳约 1\.7 米.*走廊入口/],
    ['event_lift', [27079, 490000, 18006], /井口旁的拉杆.*升降机上行约 49 米/],
  ]}],
  ['grace-2dec7740edfc10', {floor: 'm13_00_00_00', singleLanding: true, steps: [
    ['stone_steps', [-16204, -37011, 1450], /窗沿.*向西小跳约 1\.6 米/],
    ['stone_steps', [-6347, -13088, 10726], /西北侧的碎石台.*小跳约 1\.2 米/],
    ['stone_steps', [2960, -14478, 16254], /向北偏东跳约 1\.7 米.*走廊入口/],
    ...templeRoofSteps,
  ]}],
  ['grace-5b98d2d871902d', {floor: 'm12_02_00_00', singleLanding: true, steps: [
    ['stone_steps', [-22675, -71358, -38544], /斜屋顶.*西南助跑跳约 4\.5 米/],
    ['stone_steps', [-11945, -34812, -17281], /低约 3\.5 米的窄石沿.*西南跳约 2 米/],
    ['stone_steps', [-24730, -49934, 13655], /西北.*长阳台.*跳约 2\.8 米/],
    ['stone_steps', [-19300, -30398, -6386], /朝西偏南跳约 2 米.*石台/],
    ['stone_steps', [-21479, -32379, -41505], /圆顶.*助跑.*南偏西跳约 4\.7 米/],
    ['stone_steps', [-17476, -62044, -51193], /南偏西.*助跑.*横跨约 5\.4 米/],
    ['stone_steps', [13420, -4136, -14910], /朝东南跳约 2 米.*石沿/],
    ['stone_steps', [8790, -40143, -6040], /向东南跳约 1\.1 米.*小平台/],
    ['stone_steps', [12700, -15051, -5170], /东南跳约 1\.4 米.*低约 1\.5 米的长台/],
    ['stone_steps', [11610, 299, -6900], /东南跳约 1\.4 米.*同样高的石台/],
    ['stone_steps', [17010, -74922, -8040], /东偏南.*7\.5 米的石沿.*跳约 1\.9 米/],
    ['stone_steps', [13240, -94300, -7400], /东南.*9\.4 米的街道.*跳约 1\.5 米/],
  ]}],
  // The ledge below the bridge road only permits a short jump before turning east.
  // 木桥山路下的窄岩台只能容下短跳，站稳后才能向东偏北跳到岩坡。
  ['grace-0a23e785105a6f', {floor: 'm60', continuousRelief: true, steps: [
    ['stone_steps', [51966, -134643, 2134], /东南.*短跳约 1\.7 米.*2\.1 米的窄岩台.*站稳后转向东偏北.*4\.4 米.*11\.4 米的岩坡/],
  ]}],
  // The rock shelf breaks the cliff into two separate jumps west of Windmill Village.
  // 风车村西侧的悬崖有一层岩台，玩家要分两次跳到崖下。
  ['grace-a2c2c02f23261a', {floor: 'm60', continuousRelief: true, steps: [
    ['stone_steps', [-40601, -225917, -67205], /南稍偏西.*2 米助跑.*4\.6 米.*9\.7 米的岩台.*站稳后转向西南.*3\.9 米.*12\.9 米的草坡/],
  ]}],
  // Descend from the inner gate, climb the courtyard ladder and jump via both rock shelves.
  // 从内门下梯，爬上内院长梯，经两层岩台跳到城墙内侧。
  ['grace-98da79042cea22', {floor: 'm60', continuousRelief: true, steps: [
    ['ladder', [10508, -74743, 14], /梯顶.*攀爬提示.*向下约 7\.47 米/],
    ['ladder', [9063, 119867, -4226], /梯底.*攀爬提示.*向上约 11\.99 米/],
    ['stone_steps', [51761, -214761, -66676], /南稍偏东.*两米助跑.*4\.0 米.*1\.7 米.*第一层岩台.*站稳.*南偏东.*3\.3 米.*6\.7 米.*第二层岩台.*向东.*4\.1 米.*13\.1 米.*石地/],
  ]}],
  // Fixed ladders alternate with one-way jumps from the outer wall and the damaged parapet.
  // 从城墙到内门，玩家依次经过三架固定梯子，途中有两处只能向下跳的缺口。
  ['grace-3dd26440e1a362', {floor: 'm60', continuousRelief: true, steps: [
    ['ladder', [-7072, -59634, -7072], /梯顶.*攀爬提示.*向下约 5\.96 米/, /梯顶.*攀爬提示.*向下约 5\.96 米/],
    ['native_transfer', [20085, -15184, -10662], /东南.*助跑约两米.*跳约两米/, /东南.*助跑约两米.*跳约两米/],
    ['ladder', [4226, 158820, 9063], /梯底.*攀爬提示.*向上约 15\.88 米/, /梯底.*攀爬提示.*向上约 15\.88 米/],
    ['native_transfer', [9498, -88148, 40282], /断墙.*北偏东.*助跑约两米.*跳约四米/, /断墙.*北偏东.*助跑约两米.*跳约四米/],
    ['ladder', [-10508, 74743, -14], /梯底.*攀爬提示.*向上约 7\.47 米/, /梯底.*攀爬提示.*向上约 7\.47 米/],
  ]}],
  // The mountain road crosses a tile seam before the threshold of the manor.
  // 从移送罪人之路进官邸时先经过山道接缝，再跨过正门门槛。
  ['grace-9c49d6f7ac5441', {floors: ['m60', 'm60', 'm16_00_00_00'], continuousRelief: true, steps: [
    ['map_edge', [-79, -108, -1], /山道向西走.*转向北上坡/, /山道向西走.*转向北上坡/],
    ['map_edge', [0, 109, 0], /台阶向东南走.*已经开启的官邸正门/, /台阶向东南走.*已经开启的官邸正门/, [-9355.902, -978.952, -13805.859]],
  ]}],
  ['grace-c5ff430b03dda8', {floors: ['m16_00_00_00', 'm60', 'm60'], continuousRelief: true, steps: [
    ['map_edge', [0, -109, 0], /出门后向北走.*山道往西北上坡/, /出门后向北走.*山道往西北上坡/, [9355.902, 978.952, 13805.859]],
    ['map_edge', [79, 108, 1], /山道转向南.*向东下坡.*移送罪人之路/, /山道转向南.*向东下坡.*移送罪人之路/],
  ]}],
  // The altar, three beams and two stages of the descent have separate bearings.
  // 分别核对祭坛、三处木梁和井道两次下落的方向。
  ['grace-32d6d85f614335', {floor: 'm35_00_00_00', reversible: [0], continuousRelief: true, steps: [
    ['native_transfer', [25380, -6946, 7188], /宝箱右侧.*敲击祭坛.*祭坛降下.*暗道下楼/],
    ['stone_steps', [15488, -10761, -22235], /斜木梁.*东南.*跌入深井/],
    ['stone_steps', [-14217, -92381, 13483], /第二根木梁.*西南.*西北.*横梁.*短跳/],
    ['stone_steps', [10323, -7372, -14825], /东南.*木梁中心.*下行/],
    ['stone_steps', [21036, -399885, 71799], /北偏东.*第一具石棺.*西北、东南、西北.*第四具石棺.*蹲下.*东北.*低拱门.*朝东.*石廊/],
    ['stone_steps', [30583, -339258, 2190], /面朝东.*短跳.*石板.*松开方向.*石板塌陷.*井底/],
  ]}],
  // The descent into the prison visits every intermediate shelf in order.
  // 下到地底拷问所时，逐一核对中间岩台的落点及顺序。
  ['grace-302197a04d1c68', {floor: 'm16_00_00_00', steps: [
    ['encounter_gate', [-6200, 127, 4964], /击败神皮贵族.*雾墙消失.*教堂西侧/],
    ['stone_steps', [-27500, -174741, 11000], /补满生命.*西偏北.*17[.]5 米.*岩台.*受伤/],
    ['stone_steps', [-26000, -43710, 14500], /西北.*4[.]4 米.*3 米/],
    ['stone_steps', [-29500, -44497, 5500], /西偏北.*3 米.*4[.]5 米/],
    ['stone_steps', [12500, -60564, 40000], /结束多人联机.*雾墙消失.*北偏东.*通道.*4[.]2 米/],
    ['stone_steps', [29500, -27155, -500], /往东跳.*2[.]7 米/],
    ['stone_steps', [59980, -221241, 16679], /5[.]8 米.*岩台.*跳约 1[.]7 米.*补满生命.*北偏东.*16[.]2 米.*受伤/],
    ['stone_steps', [45460, 7285, -59433], /东南.*熔岩.*3[.]8 米.*3[.]7 米/],
    ['stone_steps', [58500, -216957, 4000], /东北.*5[.]9 米.*东偏北.*8[.]9 米.*朝南.*6[.]9 米/],
    ['stone_steps', [6000, -118046, 32000], /北偏东.*11[.]8 米.*3[.]3 米/],
    ['stone_steps', [9800, -82193, 8000], /朝东北.*1[.]3 米.*8[.]2 米.*石廊/],
  ]}],
  // Leaving the church requires the balcony door to have been opened from inside the hall.
  // 从教堂返回迎宾厅时，露台门必须已从厅内推开。
  ['grace-f733719751cc5d', {floor: 'm16_00_00_00', guestCage: true, steps: [
    ['encounter_gate', [-17645, -652, 12657], /击败神皮贵族.*雾墙消失.*教堂正门出去/],
    ['event_lift', [-25944, -380160, -11190], /升降笼停稳.*踩下踏板.*下降约 38 米.*另一侧走出/],
    ['ladder', [-3817, 103767, 9243], /梯底.*攀爬提示.*梯子向上约 10[.]38 米/],
  ]}],
  // The Guest Hall ladder and cage descend and ascend respectively before the cleared church.
  // 从迎宾厅沿长梯下到熔岩边，再乘升降笼上行，经已解除封锁的正门进入教堂。
  ['grace-17dbe7f600e98d', {floor: 'm16_00_00_00', guestCage: true, steps: [
    ['ladder', [3817, -103767, -9243], /梯顶.*攀爬提示.*梯子向下约 10[.]38 米/, /露台.*攀爬提示.*梯子向下约 10 米/],
    ['event_lift', [25944, 380160, 11190], /双笼升降机.*上升约 38 米.*另一侧走出/],
    ['encounter_gate', [17645, 652, -12657], /击败神皮贵族.*雾墙消失.*教堂正门/],
  ]}],
  // Measure the academy lift in the frame of the landing the player leaves.
  // 学院正门升降机跨越两张地图，按出发层的坐标系核对位移。
  ['grace-63f44e44ad10a7', {floors: ['m60', 'm14_00_00_00'],
    lifts: {0: ['乘学院正门升降机到上层', /上层.*井口外/]},
    steps: [['event_lift', [-122343, 390032, -79762], /约 7 米.*拉杆/, null, [-8975.942, -310.577, -11842.278]]]}],
  ['grace-d02c3a33626260', {floors: ['m14_00_00_00', 'm60'],
    lifts: {0: ['乘学院正门升降机到下层', /下层.*井口外/]},
    steps: [['event_lift', [122343, -390032, 79762], /约 7 米.*拉杆/, null, [8975.942, 310.577, 11842.278]]]}],
  ['grace-e81c74045dbe6b', {floor: 'm14_00_00_00', steps: [
    ['map_edge', [-73, 0, -55], /西南.*交界处/],
    ['encounter_gate', [20122, 354, 1855], /红狼.*战场入口/],
  ]}],
  ['grace-01c1c72df0fda6', {floor: 'm14_00_00_00', steps: [
    ['encounter_gate', [-20122, -354, -1855], /红狼.*战场入口/],
    ['map_edge', [73, 0, 55], /东北.*交界处/],
  ]}],
  ['grace-f2fbfedd2fb5d4', {floor: 'm14_00_00_00',
    lifts: {1: ['乘大书库升降机到上层', /上层.*井口外/]}, steps: [
      ['encounter_gate', [6336, 50, 21169], /红狼.*战场边界/],
      ['event_lift', [-65955, 240000, 67865], /约 5 米.*拉杆/],
      ['encounter_gate', [-25545, -36, 9715], /大书库.*大门/],
    ]}],
  ['grace-8de99d321d4613', {floor: 'm14_00_00_00',
    lifts: {1: ['乘大书库升降机到下层', /下层.*井口外/]}, steps: [
      ['encounter_gate', [25545, 36, -9715], /大书库.*门槛/],
      ['event_lift', [65955, -240000, -67865], /约 6 米.*拉杆/],
      ['encounter_gate', [-6336, -50, -21169], /红狼.*战场边界/],
    ]}],
  ['grace-63aa66b6b81838', {floor: 'm10_00_00_00',
    lifts: {1: ['乘城墙塔升降机到上层', /上层.*井口外/]}, steps: [
      ['map_edge', [-512, -50, -495], /西南.*交界处/],
      ['event_lift', [-119476, 310350, -18855], /约 6 米.*拉杆/],
    ]}],
  ['grace-77f76efbb4e931', {floor: 'm10_00_00_00',
    lifts: {0: ['乘城墙塔升降机到下层', /停稳.*下层.*井口外/]}, steps: [
      ['event_lift', [119476, -310350, 18855], /下层解锁.*拉杆召回平台/, /拉杆.*首次使用.*从下层启动/],
      ['map_edge', [512, 50, 495], /东北.*交界处/],
    ]}],
  // Only the final ledge by the shack can be crossed both ways.
  // 湖旁结晶洞窟内有五次单向下落，只有破屋旁的最后一道岩沿可以往返。
  ['grace-18813a21979a7f', {floors: [...Array(8).fill('m31_05_00_00'), 'm60', 'm60'], reversible: [8], steps: [
    ['native_transfer', [3969, -127100, 7666], /向下的单向衔接.*安全落点/, /向下约 12\.7 米.*岩台/],
    ['native_transfer', [9206, -116448, 703], /向下的单向衔接.*安全落点/, /向下约 11\.6 米.*岩台/],
    ['native_transfer', [19989, -75430, 22405], /向下的单向衔接.*安全落点/, /向下约 7\.5 米.*岩台/],
    ['native_transfer', [-16510, -104561, -22680], /向下的单向衔接.*安全落点/, /向下约 10\.5 米.*岩台/],
    ['native_transfer', [-17534, -93782, -11364], /向下的单向衔接.*安全落点/, /向下约 9\.4 米.*岩台/],
    ['encounter_gate', [-530, -268, -3589], /猎犬骑士.*战场入口/, /击败猎犬骑士.*两侧的雾门/],
    ['encounter_gate', [-1828, -78, -5369], /猎犬骑士.*战场边界/, /击败猎犬骑士.*两侧的雾门/],
    ['map_edge', [-63, -147, -221], /走出湖旁结晶洞窟/, null, [9600, 0, 10624]],
    ['native_transfer', [12288, -7103, 4616], /两块地面之间的衔接处/, /朝东跨过岩沿.*0\.7 米.*小径/],
  ]}],
  // The Sainted Hero's Grave has a call lever at each landing. The boarding instructions follow the exit cue.
  // 尊贵者的英雄墓地上下层各有一根拉杆。出梯提示的下一栏写明登梯和落脚的方向。
  ['grace-438b75a17710e8', {floors: ['m60', 'm30_08_00_00', 'm30_08_00_00'],
    lifts: {1: ['乘升降机下到墓室', /停稳.*下层.*井口外.*拉杆无法操作.*另一端开启/,
      /东侧.*向西短跳上板.*中央踏板.*下行停稳后向南短跳到固定地面.*东南找拉杆/]},
    steps: [
      ['map_edge', [-266, -140, 43], /门外推开双扇墓门.*迈过石门槛.*走进尊贵者的英雄墓地/, /门外推开双扇墓门.*走进尊贵者的英雄墓地/, [-10368, 0, -13440]],
      ['event_lift', [-19872, -773332, -76378], /^升降机离这里约 5 米。平台不在本层时，请先拉动旁边的拉杆。$/, platform],
    ]}],
  ['grace-0b9cfa6ad0f113', {floors: ['m30_08_00_00', 'm30_08_00_00', 'm60'],
    lifts: {0: ['乘升降机上到墓门', /停稳.*上层.*井口外.*拉杆无法操作.*另一端开启/,
      /南侧.*向北短跳上板.*中央踏板.*上行停稳后向东短跳到固定地面.*往北找拉杆/]},
    steps: [
      ['event_lift', [19872, 773332, 76378], /^升降机离这里约 6 米。平台不在本层时，请先拉动旁边的拉杆。$/, platform],
      ['map_edge', [266, 140, -43], /已开启的墓门.*迈过石门槛.*走出尊贵者的英雄墓地/, /已开启的墓门.*走出尊贵者的英雄墓地/, [10368, 0, 13440]],
    ]}],
  // The two Auriza entrances meet the valley in different map frames.
  // 亚雷萨两座墓地的入口各有一套坐标，出入谷地时须分别换算。
  ['grace-2fb7fde994e8d3', {floors: ['m30_13_00_00', 'm60', 'm30_10_00_00', 'm30_10_00_00'],
    lifts: {2: ['乘升降机下到墓室', /停稳.*下层.*井口外/]}, steps: [
      ['map_edge', [617, -135, 15], /亚雷萨副墓地.*已开启的墓门/, null, [11648, 0, 13440]],
      ['map_edge', [-263, 1, -72], /门外推开.*亚雷萨英雄墓地/, null, [-11648, 0, -13184]],
      ['event_lift', [69140, -1124004, -104240], /约 5 米.*拉杆/],
    ]}],
  ['grace-d38f8732361193', {floors: ['m30_10_00_00', 'm30_10_00_00', 'm60', 'm30_13_00_00'],
    lifts: {0: ['乘升降机上到墓门', /停稳.*上层.*井口外/]}, steps: [
      ['event_lift', [-69140, 1124004, 104240], /约 8 米.*拉杆/],
      ['map_edge', [263, -1, 72], /亚雷萨英雄墓地.*已开启的墓门/, null, [11648, 0, 13184]],
      ['map_edge', [-617, 135, -15], /门外推开.*亚雷萨副墓地/, null, [-11648, 0, -13440]],
    ]}],
  ['grace-ab9d6b79453d0c', {floors: ['m60', 'm30_09_00_00', 'm30_09_00_00'],
    lifts: {1: ['乘升降机下到墓室', /下层.*井口外/]}, steps: [
      ['map_edge', [140, 2, -206], /推开墓门/, null, [-9600, 0, -13696]],
      ['event_lift', [-25894, -1281064, 6657], /约 6 米.*拉杆/],
    ]}],
  ['grace-fc0be459fe93a6', {floors: ['m30_09_00_00', 'm30_09_00_00', 'm60'],
    lifts: {0: ['乘升降机上到入口', /上层.*井口外/]}, steps: [
      ['event_lift', [25894, 1281064, -6657], /约 7 米.*拉杆/],
      ['map_edge', [-140, -2, 206], /往西.*墓门/, null, [9600, 0, 13696]],
    ]}],
  // The shaft is a one-way drop. The last threshold uses the victory flag for both abductors.
  // 陷坑只能向下通过，战场入口须核对两台掳人少女人偶的共同胜利标记。
  ['grace-a05bf539342577', {floor: 'm16_00_00_00', steps: [
    ['native_transfer', [-11508, -43839, -31477], /南偏西.*低约四米四.*斜坡/],
    ['stone_steps', [21434, -140712, 3961], /地板会塌陷.*直落.*洞口西侧/],
    ['stone_steps', [175236, -4114, -132060], /转向东南.*短跳约两米/],
    ['encounter_gate', [3500, -552, -23400], /击败两台掳人少女人偶.*雾墙消失.*石门/],
  ]}],
  // Subtract the chapel origin before measuring the threshold in the basin frame.
  // 先扣除教堂场景的原点偏移，再按浅水区坐标核对门槛两端。
  ['grace-25f5074b715623', {floors: ['m21_00_00_00', 'm61'], steps: [
    ['encounter_gate', [11853, -2345, 30262], /台阶下方.*走出教堂/, /三次幽影树的化身.*雾墙消失/, [12466.25, 431, 12007]],
  ]}],
  ['grace-ca49b071e8892d', {floors: ['m61', 'm21_00_00_00'], steps: [
    ['encounter_gate', [-11853, 2345, -30262], /雾墙消失.*浅水区.*南偏西.*教堂北门/,
      /连续打倒三次幽影树的化身.*雾墙消失.*穿过教堂北门/, [-12466.25, -431, -12007]],
  ]}],
  ['grace-b36198d0513e4b', keepCrossing(true)],
  ['grace-c446e7e681dd93', keepCrossing(false)],
  ['grace-74dd7321e06b30', beluratCrossing(true)],
  ['grace-2ce404efa5602e', beluratCrossing(false)],
  ['grace-3ca49406d9db1a', ensisLift(true)],
  ['grace-3862f1d7e83d6e', ensisLift(false)],
  // The first jump descends to the ridge. The second clears a higher roof from that ridge.
  // 第一次跳向低处的屋脊，第二次从屋脊助跑跳上较高的屋顶。
  ['grace-22ec85ca95a142', {floor: 'm20_00_00_00', steps: [
    ['ladder', [-9062, 59991, 4226], /梯底.*攀爬提示.*向上约 6 米/, /梯底.*攀爬提示.*向上约 6 米/],
    ['native_transfer', [15594, -13471, -5360], /东略偏南.*跳约 1\.6 米.*低约 1\.4 米.*瓦顶/, /东略偏南.*低约 1\.4 米/],
    ['native_transfer', [21682, 11981, -10936], /东南助跑.*跳约 2\.4 米.*高约 1\.2 米.*屋顶/, /东南助跑.*高约 1\.2 米/],
  ]}],
  // The return crosses both roof gaps before descending the ladder.
  // 返程先从屋顶跳下到屋脊，再跳上屋檐，最后从梯顶下行。
  ['grace-0efce11e69aef0', {floor: 'm20_00_00_00', steps: [
    ['native_transfer', [-21682, -11981, 10936], /西北跳约 2\.4 米.*低约 1\.2 米.*瓦顶/, /西北.*低约 1\.2 米/],
    ['native_transfer', [-15594, 13471, 5360], /西偏北助跑.*1\.6 米.*高约 1\.35 米.*屋檐/, /西偏北助跑.*高约 1\.35 米/],
    ['ladder', [9062, -59991, -4226], /梯顶.*攀爬提示.*向下约 6 米/, /梯顶.*攀爬提示.*向下约 6 米/],
  ]}],
  ['grace-a0e8fbf2d69a24', {floor: 'm20_01_00_00', steps: [
    ['stone_steps', [-9507, -181, -12703], /东偏南.*转身向西/, /4\.7 米.*5\.5 米/],
  ]}],
  ['grace-b0610f320069ef', {floor: 'm20_01_00_00', steps: [
    ['stone_steps', [9507, 181, 12703], /往东.*转身向西偏北/, /5\.5 米.*4\.7 米/],
  ]}],
  ['grace-8bf0925fc8b6bf', {floors: ['m41_02_00_00', 'm61', 'm61'], steps: [
    ['map_edge', [-227, 106, 371], /沿洞道/, /地面.*沿洞道/, [11904, 0, 10368]],
    ['stone_steps', [33582, 34748, -109549], /东南.*向南上坡/, /右转.*10 米/],
  ]}],
  ['grace-9e5890232613c4', {floors: ['m61', 'm61', 'm41_02_00_00'], steps: [
    ['stone_steps', [-33582, -34748, 109549], /往北.*左转/, /沿缓坡.*出口/],
    ['map_edge', [227, -106, -371], /沿洞道/, /地面.*沿洞道/, [-11904, 0, -10368]],
  ]}],
  ['grace-ebad5421952932', {floor: 'm60', reversible: [2], steps: [
    ['native_transfer', [33722, -30554, -10311], /东偏南.*岩台/, /退后.*起跳/],
    ['native_transfer', [40435, -8701, -20787], /东南偏东.*宽岩台/, /退后.*起跳/],
    ['native_transfer', [-19086, 9244, -20596], /西南.*岩沿/, /退后.*起跳/],
  ]}],
  ['grace-3fa8b899f3b1cf', {floor: 'm21_00_00_00', steps: [
    ['stone_steps', [14000, -1395, 24248], /台阶.*东北.*双扇门/],
    ['event_lift', [28000, -2400000, 48498], platform, /东北.*短跳.*踏板/],
  ], lifts: {1: ['乘升降机下行约 240 米', /下层.*东北.*短跳/]} }],
  ['grace-7493b3530d23cb', {floor: 'm21_00_00_00', steps: [
    ['event_lift', [-28000, 2400000, -48498], platform, /西南.*短跳.*踏板/],
    ['stone_steps', [-14000, 1395, -24248], /门口.*西南.*台阶/],
  ], lifts: {0: ['乘升降机上行约 240 米', /上层.*西南.*短跳/]} }],
  ['grace-514e0dd487cf99', {floors: ['m21_01_00_00', 'm21_00_00_00', 'm21_00_00_00'], steps: [
    ['event_lift', [52254, -2360346, -89616], platform, /东北.*拉杆.*东南.*踏板/],
    ['event_lift', [64230, -115000, -4752], platform, /东北.*拉杆.*东南.*跳.*踏板/],
  ], lifts: [
    ['乘升降机回到教区', /下行约 236 米.*向南出梯/],
    ['乘升降机下行约 12 米', /下层.*东北.*神像/],
  ]}],
  ['grace-aee871e64c7833', {floors: ['m21_00_00_00', 'm21_00_00_00', 'm21_01_00_00'], steps: [
    ['event_lift', [-64230, 115000, 4752], platform, /东南.*拉杆.*西南.*踏板/],
    ['event_lift', [-52254, 2360346, 89616], platform, /西北.*拉杆.*向北.*踏板/],
  ], lifts: [
    ['乘升降机上行约 12 米', /上层.*西北.*环廊.*跳/],
    ['乘升降机前往保藏库', /上行约 236 米.*西北出梯.*保藏库/],
  ]}],
  ['grace-7d51fac2b4a702', {floor: 'm39_20_00_00', reversible: [1], steps: [
    ['event_lift', [92125, -349166, 51875], platform, /向东看.*拉杆/],
    ['native_transfer', [14200, -3051, -950], /岩台.*朝东.*木板.*跳回梯顶/],
    ['ladder', [1592, -95051, 10562], /梯顶.*向下约 9\.51 米/],
    ['ladder', [-5942, -138892, 10440], /梯顶.*向下约 13\.89 米/],
    ['ladder', [9768, -93443, -2145], /梯顶.*向下约 9\.34 米/],
    ['event_lift', [7866, -221264, -103000], platform, /向南看.*拉杆/],
  ], lifts: {0: ['乘对岸升降机下行', /下层.*东北/], 5: ['乘断崖升降机下行', /下层.*东南/]} }],
  ['grace-98caf4f0554478', {floor: 'm39_20_00_00', reversible: [4], steps: [
    ['event_lift', [-7866, 221264, 103000], platform, /向西北看.*拉杆/],
    ['ladder', [-9768, 93443, 2145], /梯底.*向上约 9\.34 米/],
    ['ladder', [5942, 138892, -10440], /梯底.*向上约 13\.89 米/],
    ['ladder', [-1592, 95051, -10562], /梯底.*向上约 9\.51 米/],
    ['native_transfer', [-14200, 3051, 950], /梯顶.*木板.*朝西.*岩台.*跳/],
    ['event_lift', [-92125, 349166, -51875], platform, /向西南看.*拉杆/],
  ], lifts: {0: ['乘断崖升降机上行', /上层.*往北/], 5: ['乘对岸升降机上行', /上层.*往西/]} }],
  ['grace-4ad54e46ae2389', {floor: 'm21_00_00_00', steps: [
    ['stone_steps', [6400, -17800, 22400], /北偏东.*岩面.*站稳.*往北/],
  ]}],
  ['grace-6cdad7eb98bfdc', {floor: 'm10_00_00_00', steps: [
    ['map_edge', [-249, -1, -521], /庭院西侧.*门洞.*赐福/],
  ]}],
  ['grace-6dd0de1bf8eae1', {floor: 'm22_00_00_00', steps: [
    ['stone_steps', [16743, -13016, 39090], /北偏东.*四米三.*石台/],
    ['stone_steps', [26757, -2986, -31385], /东南.*4\.1 米.*石棺/],
    ['stone_steps', [22003, -2880, 21909], /东北.*3\.1 米.*窄台/],
    ['stone_steps', [5939, 8643, -7075], /东南.*短跳.*85 厘米/],
    ['stone_steps', [8656, 10264, 1543], /东略偏北.*原地起跳/],
    ['stone_steps', [13613, -14318, -8489], /东南.*1\.6 米.*石面/],
  ]}],
  ['grace-6f64b07e397971', {floor: 'm10_00_00_00', steps: [
    ['map_edge', [249, 1, 521], /门洞.*庭院东南角/],
  ]}],
  ['grace-73ac17329dcb8c', {floor: 'm22_00_00_00', steps: [
    ['stone_steps', [4012, -7926, 7667], /十字记号.*墓守鸟.*东北/],
    ['native_transfer', [3469, -9922, 13019], /向下.*单向.*落点/],
    ['native_transfer', [-28963, -57158, 14460], /落差.*停下.*落点/],
    ['native_transfer', [-11501, -11732, 18217], /向下.*单向.*落点/],
    ['stone_steps', [-8619, 6450, 26070], /光束.*北偏西.*起跳/],
    ['stone_steps', [-4200, -65729, 18600], /石棺.*北略偏西.*光束/],
    ['native_transfer', [-8481, -14589, 21321], /向下.*单向.*落点/],
    ['stone_steps', [-10132, 10071, 22805], /西北.*碎石.*东北/],
    ['stone_steps', [15414, -85333, -5883], /石棺东北边.*东南.*斜台/],
    ['stone_steps', [-1173, -5665, 10139], /朝北跨过.*一米.*缺口/],
    ['stone_steps', [-7872, -79400, 53882], /北略偏西.*5\.4 米.*岩台/],
  ]}],
  ['grace-8de5e8035dcc01', {floor: 'm22_00_00_00', steps: [
    ['stone_steps', [37170, -47215, -1630], /向东看.*3\.7 米.*石棺/],
    ['stone_steps', [6373, 4653, -32216], /南偏东.*3\.3 米.*半米/],
    ['stone_steps', [-32703, -11863, -25069], /西偏南.*4\.1 米.*1\.2 米/],
    ['stone_steps', [25696, -419041, 1512], /东边.*助跑.*向东短跳/],
  ]}],
  ['grace-d6ac14cdbc04f3', {floor: 'm10_00_00_00', steps: [
    ['map_edge', [-249, -1, -521], /庭院西侧.*门洞.*赐福/],
  ]}],
  ['grace-d9e3a564457c0b', {floor: 'm10_00_00_00', steps: [
    ['map_edge', [249, 1, 521], /门洞.*庭院北侧/],
  ]}],
  ['grace-e0398101157364', {floor: 'm22_00_00_00', steps: [
    ['stone_steps', [-11475, -5165962, -38797], /牛头前缘.*南偏西.*跳出/],
  ]}],
  ['grace-e58a10b2322f20', {floor: 'm21_00_00_00', steps: [
    ['stone_steps', [-14400, 18776, -24800], /南方.*向前跳.*岩面.*西南/],
  ]}],
  ['grace-1f4a7cadf31cd6', {floor: 'm61', steps: [
    ['map_edge', [8427, -1153, 11082], /草地.*东北.*一两步/],
  ]}],
  ['grace-e03ca8b042fb32', {floor: 'm61', steps: [
    ['map_edge', [-8427, 1153, -11082], /草地.*西南.*一两步/],
  ]}],
  ['grace-efc855478987ab', {floors: ['m61', 'm22_00_00_00', 'm22_00_00_00'], steps: [
    ['map_edge', [21711, -5173, 9176], /东偏北.*助跑.*越过洞口/, null, [-12672, 435, -9200]],
    ['stone_steps', [46440, -57602, -10981], /东偏南.*石台.*退后/],
  ]}],
  ['grace-42bd89eb900728', {floor: 'm43_01_00_00', reversible: [1], steps: [
    ['stone_steps', [3343, -5709, 5923], /东北.*石沿.*半米/],
    ['native_transfer', [20990, -14007, -8308], /两块地面/, /东略偏南.*跃到.*斜坡/],
    ['stone_steps', [464, 409, -3298], /南方.*石阶/],
    ['stone_steps', [0, -17, -4320], /读祭坛.*留言.*南/],
    ['stone_steps', [0, -1980767, -29000], /大坑中央.*北沿向南.*松开/],
    ['encounter_gate', [-3500, -1832, -19940], /战场入口.*雾墙/],
  ]}],
  ['grace-deaee356cc493c', {floors: [...Array(9).fill('m61'), 'm61_48_39_00', 'm61'], steps: [
    ['stone_steps', [-756, -33459, -20010], /南.*2 米.*3\.3 米.*原地起跳/],
    ['stone_steps', [22732, -121684, -26946], /补满生命.*东南.*3\.5 米.*12\.2 米.*助跑/],
    ['stone_steps', [18290, -40709, -28156], /东南偏南.*3\.4 米.*4\.1 米.*助跑/],
    ['stone_steps', [-2817, -70055, -33888], /向南.*3\.4 米.*7\.0 米.*助跑/],
    ['stone_steps', [33154, -87017, -11184], /东偏南.*3\.5 米.*8\.7 米.*助跑/],
    ['stone_steps', [-3976, -27045, -33821], /向南.*3\.4 米.*2\.7 米.*助跑/],
    ['stone_steps', [20351, -56360, 14832], /东北.*2\.5 米.*5\.6 米.*助跑/],
    ['stone_steps', [-18009, -129014, -57611], /补满生命.*南偏西.*6\.0 米.*12\.9 米.*助跑/],
    ['stone_steps', [0, 9, 0], /西南.*草坡.*石块/],
    ['stone_steps', [0, 197, 0], /草坡.*向南.*赐福/],
  ]}],
  ['grace-6890eb60b06b29', {floors: ['m21_02_00_00', 'm21_01_00_00', 'm21_01_00_00'], rampart: 120, steps: [
    ['map_edge', [9848, -59, 1737], /通道直走约 1 米/],
    ['event_lift', [98481, 1200116, 17365], /平台.*拉杆/, /下层.*北侧.*拉杆.*停稳.*朝东.*短跳.*踏板/],
  ]}],
  ['grace-dce23bfc9d9269', {floors: ['m21_01_00_00', 'm21_01_00_00', 'm21_02_00_00'], rampart: 120, steps: [
    ['event_lift', [-98481, -1200116, -17365], /平台.*拉杆/, /上层.*西北侧.*拉杆.*停稳.*踏板/],
    ['map_edge', [-9848, 59, -1737], /通道直走约 1 米/],
  ]}],
  ['grace-d05328e614c2fe', {floors: ['m21_02_00_00', 'm21_02_00_00', 'm21_02_00_00', 'm61'], rampart: 60, steps: [
    ['stone_steps', [-50121, 1400, -9447], /右侧的小门.*打开小门.*门洞中央/],
    ['event_lift', [-80944, 600546, -83091], /平台.*拉杆/, /下层.*西北侧.*拉杆.*停稳.*西南.*短跳.*踏板/],
    ['map_edge', [-4186, -151, -4298], /西南.*小塔/, /西南.*小塔/, [12466.25, 431, 12007]],
  ]}],
  ['grace-06631c533e5fc7', {floors: ['m61', 'm21_02_00_00', 'm21_02_00_00', 'm21_02_00_00'], rampart: 60, steps: [
    ['map_edge', [4186, 151, 4298], /东北.*门洞/, /东北.*门洞/, [-12466.25, -431, -12007]],
    ['event_lift', [80944, -600546, 83091], /平台.*拉杆/, /上层.*东南侧.*拉杆.*停稳.*东北.*短跳.*踏板/],
    ['stone_steps', [50121, -1400, 9447], /左侧已打开的小门.*门洞中央/],
  ]}],
  ['grace-68fe3e44c9ad4f', {floor: 'm61', steps: [
    ['stone_steps', [15529, -29839, -19434], /瀑布.*东南.*2\.5 米.*低约 3 米.*凸岩/],
    ['stone_steps', [24691, -158787, -34207], /补满生命.*石柱.*4\.2 米.*低约 16 米.*受伤.*尚未实测/],
    ['stone_steps', [-24076, -94960, -3020], /柱顶.*向西.*2\.4 米.*9\.6 米.*浅滩/],
    ['stone_steps', [29088, -133198, -15287], /东偏南.*3\.3 米.*13\.3 米.*补满生命/],
    ['stone_steps', [24125, -118898, -20343], /补满生命.*东南.*12 米.*助跑.*3\.2 米/],
  ]}],
  ['grace-17e0010eb23ec1', {floors: ['m21_00_00_00', 'm21_01_00_00'], plaza: true, steps: [
    ['event_lift', [76000, 799886, 131636], /升降机.*平台.*拉杆/, /下层.*东南侧.*拉杆.*停稳.*踏板/],
  ]}],
  ['grace-a60181b8a99469', {floors: ['m21_01_00_00', 'm21_00_00_00'], plaza: true, steps: [
    ['event_lift', [-76000, -799886, -131636], /升降机.*平台.*拉杆/, /上层.*东南侧.*拉杆.*停稳.*踏板/],
  ]}],
  ['grace-8969daaf2c0572', {floor: 'm21_01_00_00', steps: [
    ['ladder', [5000, 390318, 8660], /梯底.*向上约 39\.03 米/],
    ['stone_steps', [-14748, -100368, 49158], /北偏西约 17 度.*下方约 10 米.*六楼平台.*后退约 2 米.*助跑.*起跳.*5\.1 米/],
  ]}],
  ['grace-50c6dec9920a5a', {floor: 'm21_01_00_00', steps: [
    ['ladder', [5000, 390318, 8660], /梯底.*向上约 39\.03 米/],
    ['stone_steps', [25947, -535, -24887], /东南.*墙洞.*助跑.*3\.6 米.*木台/],
  ]}],
  ['grace-48da6ffcb3cf90', {floor: 'm21_01_00_00', steps: [
    ['stone_steps', [-25947, 535, 24887], /西北.*墙洞.*助跑.*右转.*3\.6 米.*书架/],
    ['ladder', [-5000, -390318, -8660], /梯顶.*向下约 39\.03 米/],
  ]}],
  ['grace-62c03bf7013f3c', {floor: 'm21_01_00_00', steps: [
    ['stone_steps', [8628, -111326, 51046], /北偏东.*助跑.*5\.2 米.*低约 11 米/],
  ]}],
  ['grace-31c2820694c092', {floors: [...Array(9).fill('m21_00_00_00'), 'm21_01_00_00'], church: true, reversible: [2], steps: [
    ['stone_steps', [-36590, -71067, 21320], /断桥.*西北.*斜屋顶.*7\.1 米.*4\.2 米.*助跑/],
    ['stone_steps', [-47300, 13300, 15200], /西偏北.*残垣.*5 米.*1\.3 米.*助跑/],
    ['native_transfer', [17484, -2882, 31687], /衔接处/, /残垣.*东北.*平台.*3\.6 米.*助跑起跳/],
    ['stone_steps', [-35720, -9868, 16407], /西偏北.*4 米.*屋顶.*助跑/],
    ['stone_steps', [-2815, 2143, -23436], /20 厘米.*南略偏西.*2\.4 米/],
    ['stone_steps', [-25500, 74261, -423000], /跳约 5\.8 米.*斜石梁.*18 米.*左跳约 1\.5 米/],
    ['stone_steps', [7241, -30453, -46767], /南偏东.*3 米.*助跑.*4\.7 米/],
    ['stone_steps', [-7508, -84965, 41209], /北偏西.*8\.5 米.*石廊.*4\.2 米/],
    ['event_lift', [-52254, 2360346, 89616], /北侧井口.*左侧.*拉杆.*停稳.*踏板/],
  ]}],
  ['grace-27a10f60c08d94', {floor: 'm61', steps: [
    ['encounter_gate', [-2208, 0, -20538], /蕾菈娜.*战场边界/, /击败.*蕾菈娜.*短跳/],
  ]}],
  ['grace-bb3979615bc02d', {floor: 'm61', steps: [
    ['encounter_gate', [2208, 0, 20538], /蕾菈娜.*战场边界/, /击败.*蕾菈娜.*短跳/],
  ]}],
  ['grace-6efcba60745019', {floor: 'm61', steps: [
    ['encounter_gate', [-1266, 0, 5009], /蕾菈娜.*战场入口/, /穿过.*蕾菈娜.*门内/],
  ]}],
  ['grace-8b398cb64d2c89', {floor: 'm61', steps: [
    ['encounter_gate', [1266, 0, -5009], /蕾菈娜.*战场入口/, /蕾菈娜.*回到门外/],
  ]}],
  // The survey spans include the run-up. The player cue gives the airborne distance.
  // 复核位移包括起跳前的移动，玩家提示单独列出跳过断口的距离。
  ['grace-bc3ba36c7db44c', {floor: 'm60', steps: [
    ['stone_steps', [50091, -2666, 40978], /下马.*东南.*东北.*助跑.*起跳.*4\.4 米/],
    ['stone_steps', [29998, -6881, 20637], /东北.*低约 0\.7 米.*助跑.*起跳.*3\.6 米/],
  ]}],
  ['grace-4b1638bcd29607', {floor: 'm60', steps: [
    ['stone_steps', [-28138, 7113, -20517], /下马.*西南.*高约 0\.7 米.*助跑.*跳过约 3\.5 米/],
    ['stone_steps', [-41218, -1444, -17698], /南偏西.*0\.75 米.*西偏南.*助跑.*起跳.*4 米/],
  ]}],
  ['grace-1a0ed1abcaaef2', {floors: ['m60', 'm34_14_00_00', 'm11_00_00_00'], tower: 0,
    shift: [-11664.679, -1085.5, -13319.436], steps: [
      ['event_lift', [-53925, 1119799, 89024], /下层东侧.*拉杆.*停稳.*踏板/],
      ['event_lift', [-220000, -398119, 0], /上层.*井口北侧.*拉杆.*向西短跳.*拉动/],
    ]}],
  ['grace-e2c4e7dd1cc733', {floors: ['m11_00_00_00', 'm34_14_00_00', 'm60'], tower: 1,
    shift: [11664.679, 1085.5, 13319.436], steps: [
      ['event_lift', [220000, 398119, 0], /下层.*井口南侧.*拉杆.*操作提示.*拉动/],
      ['event_lift', [53925, -1119799, -89024], /上层西侧.*拉杆.*停稳.*踏板/],
    ]}],
  ['grace-3fcfa9d8593b75', {floors: ['m12_07_00_00', 'm12_07_00_00', 'm12_07_00_00', 'm12_02_00_00', 'm12_02_00_00'], steps: [
    ['native_transfer', [14871, -17908, -2293], /两块地面.*检查脚下/, /东略偏南.*一米半.*一米八.*落下/],
    ['native_transfer', [7631, -31831, -4930], /向下.*单向.*落点/, /东南.*三米.*一米.*落下/],
    ['map_edge', [404, -113, -718], /往南.*交界处/, /向南.*东南.*拱门/],
    ['encounter_gate', [18701, -221, -11328], /击败仿身泪滴.*西北侧.*东南/],
  ]}],
  ['grace-d47dbe8bbb6bc3', {floor: 'm15_00_00_00', steps: [
    ['ladder', [3190, -148401, 9478], /梯顶.*向下约 14\.84 米/, /北偏东.*向下爬约 15 米/],
    ['ladder', [-6820, 92074, 7314], /梯底.*向上约 9\.21 米/, /西北.*向上爬约 9 米/],
    ['map_edge', [-554, 0, 426], /原处.*走一步/],
  ]}],
  ['grace-b7f4d7aa5f7144', {floor: 'm15_00_00_00', steps: [
    ['map_edge', [554, 0, -426], /原处.*走一步/],
    ['ladder', [6820, -92074, -7314], /梯顶.*向下约 9\.21 米/, /东南.*向下爬约 9 米/],
    ['ladder', [-3190, 148401, -9478], /梯底.*向上约 14\.84 米/, /南偏西.*向上爬约 15 米/],
  ]}],
  ['grace-88fc42c297429f', {floor: 'm11_00_00_00', steps: [
    ['ladder', [-5000, -30421, 8660], /梯顶.*攀爬提示.*梯子向下.*3\.04 米/],
    ['paired_lift', [57956, 85307, 15529], /升降机上行.*9 米.*停稳/],
  ]}],
  ['grace-1b2f29d7b9c660', {floor: 'm11_00_00_00', steps: [
    ['paired_lift', [-57956, -85307, -15529], /升降机下行.*9 米.*停稳/],
    ['ladder', [5000, 30421, -8660], /梯底.*攀爬提示.*梯子向上.*3\.04 米/],
  ]}],
  ['grace-02b321b85029a4', {floor: 'm61', steps: [
    ['event_lift', [114316, -200084, 66000], /升降机.*7 米.*拉杆/],
  ]}],
  ['grace-413b50a10ded78', {floor: 'm61', steps: [
    ['event_lift', [-114316, 200084, -66000], /升降机.*7 米.*拉杆/],
  ]}],
  ['grace-cef8baec19c68b', {floor: 'm61', steps: [
    ['native_transfer', [19604, -20324, -9994], /东偏南.*斜屋面.*2\.2 米.*短跳/],
    ['stone_steps', [37640, -144607, 26555], /补满生命.*东北.*4\.6 米.*14\.5 米.*受伤/],
    ['stone_steps', [-41140, -76632, -36056], /西南.*石台.*5\.5 米.*7\.7 米.*跳.*岩檐/],
    ['native_transfer', [-2341, -41379, -30227], /转向南.*向前跳.*3 米.*4 米/],
    ['native_transfer', [11375, -93376, 21889], /东北.*2\.5 米.*9\.3 米.*向前跳/],
    ['stone_steps', [-17863, -113582, 12265], /西北.*补满生命.*2\.2 米.*11\.4 米.*短跳/],
    ['ladder', [3654, 344561, -9775], /攀爬提示.*梯子向上.*34\.46 米/],
  ]}],
  ['grace-716a7444e997be', {floor: 'm11_00_00_00', steps: [
    ['paired_lift', [66077, 181169, -491], /兵舍升降机上行.*18 米.*停稳/],
  ]}],
  ['grace-b2be8083b8c871', {floor: 'm11_00_00_00', steps: [
    ['paired_lift', [-66077, -181169, 491], /兵舍升降机下行.*18 米.*停稳/],
  ]}],
  ['grace-0ad26dac9f9b27', plazaThreshold(1, /没有雾墙.*往北穿过广场南门/)],
  ['grace-a9b96315f9efb1', plazaThreshold(-1, /没有雾墙.*往南穿过广场南门/)],
  // Haligtree drops have a surveyed landing in the outbound direction only.
  // 圣树的两处跳落只核实了去程落点。
  ['grace-828623b64b3257', {floor: 'm15_00_00_00', continuousRelief: true, singleLanding: true, reversible: [2], steps: [
    ['ladder', [9482, 210336, 3178], /梯底.*攀爬提示.*向上约 21\.03 米/],
    ['stone_steps', [-16983, -44492, 28455], /西北跳约 3\.3 米.*低约 4\.4 米.*树枝/],
    ['native_transfer', [-10537, -13723, 516], /西侧.*1\.1 米.*低约 1\.4 米/],
  ]}],
  ['grace-3bd19a5779c44b', {
    floor: 'm15_00_00_00', continuousRelief: true, singleLanding: true, reversible: [2, 3, 5],
    lifts: {0: ['乘升降机到教堂后方', /上层.*东北/, /下层拉杆.*停稳.*踏板/]},
    steps: [
      ['event_lift', [89500, 615038, 41498], /圣树底层.*升降机.*教堂后方.*拉杆/],
      ['ladder', [5706, 325670, -8212], /梯底.*攀爬提示.*向上约 32\.57 米/],
      ['native_transfer', [19957, -5151, -43462], /助跑.*东南.*4\.8 米.*低约 0\.5 米/],
      ['native_transfer', [2964, 8355, -20448], /南跳约 2\.1 米.*高约 0\.8 米/],
      ['stone_steps', [770, -33138, -36211], /南跳约 3\.6 米.*低约 3\.3 米.*树枝/],
      ['native_transfer', [-187, 13519, -17113], /南跳约 1\.7 米.*高约 1\.4 米.*通道口/],
    ],
  }],
  [promenade, {floor: 'm15_00_00_00', singleLanding: true, steps: [
    ['stone_steps', [-6749, -4098, -5338], /西南.*轻跳.*四十厘米/],
    ['stone_steps', [28140, -129207, -39469], /东南.*短梯.*4\.85 米.*12\.9 米.*未经实机验证.*助跑.*向东南跳/],
    ['ladder', [6262, 59830, -7797], /梯底.*攀爬提示.*向上约 5\.98 米/],
    ['ladder', [9963, -82776, -1617], /梯顶.*攀爬提示.*向下约 8\.28 米/],
  ]}],
  [tunnel, {floor: 'm34_12_00_00', singleLanding: true, reversible: [1, 3, 6], steps: [
    ['paired_lift', [-7721, -361598, 1561], /确认平台已到.*乘到下层/, /宝箱.*平台停稳.*踏板.*下层/],
    ['native_transfer', [-4854, -4893, -16268], groundJoin, /向南.*树根.*石沿/],
    ['stone_steps', [0, -12399, -8400], /向南.*树根.*下方约 1\.2 米.*岩面/],
    ['native_transfer', [-4402, -19907, -36606], groundJoin, /向南.*遗体.*黄金卢恩/],
    ['native_transfer', [-9768, -55063, 19648], /西北.*2\.2 米.*低约 5\.5 米.*跳/],
    ['stone_steps', [27219, -82523, -22302], /木板南沿.*东南.*3\.5 米.*落差约 8\.3 米/],
    ['native_transfer', [-1757, -6715, -12717], /第五道幻影墙.*北沿.*粗树根.*朝南短跳/],
    ['stone_steps', [33523, -70965, -8401], /东略偏南.*石台.*3\.5 米.*落差约 7\.1 米/],
    ['native_transfer', [-8690, -102272, -1642], /向西.*树根.*落差约 10\.2 米/],
    ['native_transfer', [-17811, -72076, 12681], /西北.*西壁岩台.*短跳.*落差约 7\.2 米/],
    ['native_transfer', [11272, -78197, -12063], /井底.*东南短跳.*低约 7\.8 米.*监视石/],
  ]}],
  ['grace-c007c06c10f185', {floor: 'm60', steps: [
    ['encounter_gate', [18598, -455, -15402], /诺克斯剑士与诺克斯修士.*战场.*雾门/],
  ]}],
  ['grace-d14e64d0ad3f6f', {floor: 'm60', steps: [
    ['encounter_gate', [-18598, 455, 15402], /诺克斯剑士与诺克斯修士.*战场.*雾门/],
  ]}],
  // The two approaches to each cave share the same last ledge. Key that drop by its floor.
  // 进入同一洞窟的两条路线共用最后一道石沿，按所在场景复核这处落差。
  ['m31_15_00_00', {steps: [['stone_steps', [12492, -19549, 37363], /北偏东.*半米.*迈下/]]}],
  ['m31_04_00_00', {steps: [['stone_steps', [37796, -22563, -36780], /东南.*石沿.*向下迈.*半米/]]}],
  // The return drops into the riverbed downstream, then rides the same lift up.
  // 从下游返回水门要先跳到河床，再乘原来的升降机上行。
  ['grace-e45411b6c3b527', {floor: 'm12_01_00_00', verifyGuide: checkAinselReturn, steps: [
    ['native_transfer', [43088, -43477, -39447], /5\.8 米外.*低约 4\.3 米.*河床.*东南退后约 2 米.*助跑.*起跳/],
    ['paired_lift', [-594, 300549, 199], /升降机上行.*30 米.*停稳/],
  ]}],
  ['grace-c223b8cb042c05', {floor: 'm12_01_00_00', steps: [
    ['paired_lift', [594, -300549, -199], /升降机下行.*30 米.*停稳/],
    ['stone_steps', [-21655, -87540, -41702], /南偏西.*4\.7 米.*8\.8 米.*助跑.*起跳/],
  ]}],
  ['grace-7d267deee6ca91', {floor: 'm61', steps: [
    ['native_transfer', [-3141, -91929, 65881], /北稍偏西.*6\.6 米.*下层岩台.*助跑.*起跳/],
  ]}],
  ['grace-37f35cb52f6ea3', {floor: 'm12_02_00_00', steps: [
    ['native_transfer', [37705, -64277, 38128], /东北.*岩台.*助跑.*起跳/],
  ]}],
  ['grace-92692f4071affc', {floor: 'm12_01_00_00', steps: [
    ['native_transfer', [43088, -43477, -39447], /河床.*东南.*助跑.*起跳/],
  ]}],
  ['grace-dc3f4aaacd0705', {floor: 'm12_02_00_00', steps: [
    ['stone_steps', [152000, -11727, 67200], /洞壁.*山崖/],
    ['stone_steps', [157302, -132930, -33685], /跳.*石梁.*梁脊.*跳.*外沿/],
  ]}],
]);

// The cave exit climbs two ledges after the arena. Check the landings in travel order.
// 海岸洞窟的出口要在战场后连上两级岩阶。按通行顺序核对各段落脚点。
const coastId = 'grace-21f89d5e72007a';
const coast = [
  ['native_transfer', [-7961, -10581, -14011], /西南.*跳.*小平台/],
  ['stone_steps', [-2409, -10161, -12538], /朝南.*跳.*平地/],
  ['encounter_gate', [-3704, -1410, -19654], /大厅.*雾墙.*穿过/],
  ['encounter_gate', [-8248, 261, -13718], /两名亚人首领.*击败.*战场.*门洞/],
  ['stone_steps', [-9252, 21982, -44435], /右前方.*跳.*站稳.*左前方.*跳.*第二级/],
];

// The first anchor marks the landing. The second starts the next action at the same position.
// 玩家在第一个标记处落脚，再从原地的第二个标记开始下一步动作。
function stationarySteps({parts, guide}, index, id) {
  const {points} = parts[index];
  assert.equal(points.length, 2, id);
  assert.deepEqual(points[0], points[1], id);
  const steps = guide.steps.filter(step => step[0] === index);
  assert.deepEqual(steps.map(step => step[1]), [0, 1], id);
  return steps;
}

export function checkCoastalStops({parts, guide}) {
  assert.equal(guide.length, 469, coastId);
  for (const [i, title, cue, onward] of [
    [1, '在小平台上站稳', /站稳.*朝南.*平地/, /朝南.*跳.*平地/],
    [2, '在门洞前站稳', /原地.*南侧.*大厅/, /南侧入口.*大厅/],
  ]) {
    const [stop, next] = stationarySteps({parts, guide}, i, coastId);
    assert.equal(stop[3], title, coastId);
    assert.match(stop[4], cue, coastId);
    assert.doesNotMatch(stop.slice(3).join(''), /向北|沿亮线|走约|前进/, coastId);
    assert.equal(next.at(-1), '衔接', coastId);
    assert.match(next[4], onward, coastId);
  }
}

// A level sill can round to negative zero after subtracting the scene origin.
// 等高门槛扣除场景原点后可能舍入为负零，两侧都按零高差核对。
function displacement(from, to, shift = [0, 0, 0]) {
  return to.map((n, axis) => Math.round((n - from[axis] - shift[axis]) * 10000) + 0);
}

// Two short shuffles round to zero metres. They still move the player to the next takeoff.
// 竖井内有两处挪步取整后为零米，玩家仍要移动到下一处起跳点。
export function checkTunnelStops({guide, parts}) {
  const walls = guide.steps.filter(step => step.at(-1) === '隐藏墙');
  const expected = [[0, 6, '西'], [0, 37, '西南'], [2, 1, '南'], [4, 0, '南'], [6, 21, '东南']];
  parallel(walls, expected, tunnel, (step, [part, point, bearing], label) => {
    assert.deepEqual(step.slice(0, 2), [part, point], label);
    assert(step[4].startsWith('面朝' + bearing + '。') && step[4].includes('敲一下墙面'), label);
  });
  for (const [i, delta, cue] of [[7, [-193, 536, 1624], /稍向北挪动/], [8, [-2293, 729, 4347], /向西北挪动约半米/]]) {
    const {points} = parts[i];
    assert.equal(points.length, 2, tunnel);
    assert.deepEqual(displacement(points[0], points[1]), delta, tunnel);
    assert.match(guide.steps.find(step => step[0] === i && step[1] === 0)[4], cue, tunnel);
  }
}

export function checkPassageStep(id, index, link, detail, end, start) {
  const movement = movements.get(id);
  const steps = id === coastId ? coast : movement.steps;
  const [kind, delta, cue] = steps[index];
  const shift = movement?.tower === index ? movement.shift : steps[index][4] ?? [0, 0, 0];
  assert.equal(link.kind, kind, id);
  const reversible = movement?.reversible?.includes(index) ?? false;
  if (reversible) assert.equal(kind, 'native_transfer', id);
  assert(link.forward === true && link.reverse === reversible && link.meters === 0, id);
  assert(link.rise === delta[1] / 10000, id);
  assert.equal(link.offsetY ?? 0, shift[1], id);
  assert.deepEqual(displacement(end, start, shift), delta, id);
  assert.match(detail, cue, id);
  assert.doesNotMatch(detail, /灵马|托雷特|骑马|二段跳/, id);
}

// Both banks have a separate surveyed approach. A reversible jump never reverses an entire walk.
// 石岸两边各有独立核验的助跑路线。跳跃能往返时，整条路线仍按原方向检查。
export function checkBank(sign, link, detail, end, start) {
  assert(sign === 1 || sign === -1);
  assert(link.kind === 'native_transfer' && link.forward && link.reverse && link.meters === 0);
  assert.equal(link.rise, -1.0067 * sign);
  const delta = start.map((n, axis) => Math.round((n - end[axis]) * 10000 * sign));
  assert.deepEqual(delta, [22956, -10067, 102]);
  assert.match(detail, sign === 1 ? /东.*助跑.*跳.*湖/ : /西.*跑.*跳.*石岸/);
  assert.doesNotMatch(detail, /灵马|托雷特|骑马|二段跳/);
}

// A return may cross the same doorway yet use different ledges on either side of it.
// 返程穿过同一处门槛时，玩家可能要在不同的岩台上起跳或落脚。
function checkTransferSteps({id, guide, receipt}, length, count, transfers) {
  assert.deepEqual([guide.length, guide.steps.length], [length, count], id);
  const indices = guide.steps.flatMap((step, i) => step.at(-1) === '衔接' ? [i] : []);
  assert.deepEqual(indices, transfers, id);
  const rows = indices.map(i => guide.steps[i]);
  assert.deepEqual(rows.map(step => step[4]), receipt.gaps.map(gap => gap.detail), id);
  return rows;
}

function checkRockStep({id, parts, receipt}, index, middle) {
  assert.deepEqual(receipt.gaps[index].footholds, [middle, parts[index + 1].points[0]], id);
}

export function checkIslandReturn(walk) {
  const {id} = walk;
  const [door, down, enter, leave, climb] = checkTransferSteps(walk, 483, 28, [6, 11, 14, 18, 20]);
  assert.match(door[6], /联机雾墙.*结束多人联机/, id);
  checkRockStep(walk, 1, [-5.975, -23.1238, -179.4]);
  assert.match(down[6], /洞顶较低.*分两次.*撞到洞顶/, id);
  assert.match(enter[6], /返回点.*不要确认传送/, id);
  assert.match(leave[6], /雾墙.*两名亚人首领均已击败/, id);
  const [stop, next] = stationarySteps(walk, 4, id);
  assert.match(stop[4], /石阶下方站稳.*面朝北方/, id);
  assert.equal(next, climb, id);
  checkRockStep(walk, 4, [19.816, -27.3284, -74.5451]);
  assert.match(climb[6], /第二跳.*小平台靠战场的一侧起跳/, id);
}

export function checkForlornExit(walk) {
  const {id} = walk;
  const [jump, door] = checkTransferSteps(walk, 478, 20, [2, 4]);
  checkRockStep(walk, 0, [-49.61, 1249.9502768862626, 54.915]);
  assert.match(jump[6], /第一跳落地后.*站稳.*再转向洞口/, id);
  assert.match(door[6], /联机雾墙.*结束多人联机/, id);
}

// The second landing is a turn in place. The next transfer follows a bend around the rock.
// 第二跳落地后要原地转身，再沿岩石右侧的折线绕行。
export function checkRhiaSteps(walk) {
  const {id, parts, receipt: {gaps}} = walk;
  const [first, second, turn] = checkTransferSteps(walk, 901, 40, [24, 26, 28]);
  assert.match(first[5], /站稳.*西南走约 2 米/, id);
  assert.match(second[6], /正西面.*石壁更高.*南端再跳/, id);
  const [stop, next] = stationarySteps(walk, 2, id);
  assert.match(stop[4], /原地向右转.*面朝西/, id);
  assert.equal(next, turn, id);
  assert.match(turn[5], /向西再走约 2 米.*左转往南.*接上.*十字记号/, id);
  for (const i of [0, 1]) assert.deepEqual(gaps[i].footholds, [parts[i + 1].points[0]], id);
  assert.deepEqual(gaps[2].footholds, [
    [12451.77, 37.1116, 9656.78], [12446, 38.4615, 9656.99], [12442, 40.6187, 9659.5],
    [12440.2, 41.2191, 9659.6], [12440.2, 40.7195, 9657.45], parts[3].points[0],
  ], id);
  const heights = parts.flatMap(part => part.points.map(point => point[1]));
  assert.deepEqual([Math.min(...heights), Math.max(...heights)], [-0.3004, 61.075], id);
}

// The west paddle descends past the church. Change to the east paddle at the lower cemetery.
// 西侧踏板会降到教堂下方，须在下层墓地换乘东侧踏板。
export function checkAcademyReturnSteps(walk) {
  const {id, guide} = walk;
  const [, , ledge] = checkTransferSteps(walk, 402, 20, [3, 7, 16]);
  assert.equal(guide.relief, 84, id);
  assert.match(guide.steps[2][5], /水车西侧.*面朝北.*下行/, id);
  assert.match(guide.steps[6][5], /下层墓地东端.*面朝南.*上行/, id);
  assert.match(ledge[5], /向西上坡.*向北进入教堂/, id);
}

// Both doors lie on continuous ground. Verify the approach side in the walking instructions.
// 两道门都在连续地面上，须从步行说明中核对推门方向。
export function checkSewerReturnSteps(walk) {
  const {id, guide} = walk;
  const [, first, second] = checkTransferSteps(walk, 238, 14, [1, 3, 10]);
  assert.equal(guide.relief, 181, id);
  assert.match(first[5], /东南侧的排水管/, id);
  assert.match(guide.steps[5][3], /破口下方/, id);
  assert.match(guide.steps[6][4], /面朝东南.*管道这一侧推开铁门/, id);
  assert.match(second[5], /木台.*木板道.*双扇门/, id);
  assert.match(guide.steps[11][4], /西北走.*内侧推开双扇门/, id);
}

export function checkHaligtreeLiftSteps(walk) {
  const {id, guide} = walk;
  checkTransferSteps(walk, 197, 9, [5]);
  assert.equal(guide.relief, 72, id);
  assert.match(guide.steps[2][5], /入侵结束.*雾墙消失/, id);
  assert.match(guide.steps[6][4], /先往北.*再向西.*转向西北/, id);
}

// The recorded gaps locate the mechanisms. Each guide gives the approach and exit for its direction.
// 接缝记录标出机关位置。两份指引分别说明从哪侧登梯和离开。
// Preserve the separate return trail. The high lip has no approved reverse jump.
// 返程保留独立路标，西侧岩脊没有经过核验的反向跳跃。
export function checkCeruleanDirection({routes, pairs, notices, waypoints}) {
  const east = 'grace_gravesite_plain_cerulean_coast_cerulean_coast', west = east + '_west';
  assert.deepEqual(routes[ceruleanWest], [east, west, 583, 47]);
  assert.equal(pairs[east]?.[west], ceruleanWest);
  assert.equal(pairs[west]?.[east], undefined);
  assert.match(notices[ceruleanWest], /下马短跳三次.*4\.4 米.*联机雾墙.*尚未实走/);
  assert(!waypoints.directions.some(([a, b]) => a === east && b === west));
  const back = waypoints.directions.filter(([a, b]) => a === west && b === east);
  assert.equal(back.length, 1);
  const {before, after} = back[0][4];
  assert.deepEqual([before.routeId, after.routeId], ['walk-3a769a51fd2194', 'walk-0cc7f332172e09']);
  for (const mark of [before, after]) assert.deepEqual([mark.part, mark.point, mark.join], [0, 15, true]);
}

// The surveyed descent follows its own ledges, separate from the seven uphill jumps.
// 下坡另有核实过的落脚处，不可逆用上坡的七次跳跃。
export function checkWyndhamDirection({routes, pairs, notices, waypoints}) {
  const hill = 'grace_altus_plateau_main_erdtree_gazing_hill', descent = 'grace-ebad5421952932';
  assert.deepEqual(routes[wyndhamAscent], [hill, river, 500, 37]);
  assert.deepEqual(routes[descent], [river, hill, 501, 37]);
  assert.equal(pairs[hill]?.[river], wyndhamAscent);
  assert.equal(pairs[river]?.[hill], descent);
  assert.match(notices[wyndhamAscent], /下马.*七次.*威达姆废墟.*站稳.*尚未实走/);
  assert(!waypoints.directions.some(([a, b]) => a === hill && b === river));
}

export function checkWyndhamSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, wyndhamAscent);
  const jumps = checkTransferSteps(walk, 500, 32, [7, 9, 11, 13, 15, 17, 19]);
  assert.equal(guide.relief, 37, id);
  assert.deepEqual(guide.steps.map(row => row.slice(0, 2)), [
    [0, 0], [0, 13], [0, 24], [0, 49], [0, 73], [0, 78], [0, 87], [0, 90],
    [1, 0], [1, 3], [2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [4, 2], [5, 0], [5, 1], [6, 0], [6, 1],
    [7, 0], [7, 12], [7, 20], [7, 27], [7, 31], [7, 40], [7, 45], [7, 49], [7, 75], [7, 85], [7, 90], [7, 110],
  ], id);
  for (const [i, row] of jumps.entries()) {
    assert.equal(receipt.gaps[i].reason, 'stone_steps', id);
    assert.deepEqual(receipt.gaps[i].footholds, [parts[i + 1].points[0]], id);
    assert.match(row[4], movements.get(id).steps[i][2], id);
  }
  assert.match(guide.steps[8][4], /东北.*10 米.*召唤像西北侧/, id);
  assert.match(guide.steps[16][4], /东南.*0\.2 米.*转身/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「沸滚河」', id);
}

// The ascent follows its own route. The narrow landing below the cliff permits descent only.
// 上山路线单独登记。崖下的窄岩台只允许下跳。
export function checkBowerDirection({routes, pairs, notices, waypoints}) {
  const junction = 'grace_altus_highway_junction', forest = 'grace_altus_plateau_main_bower_of_bounty';
  const ascent = 'grace-033a2e38d80bc9';
  assert.deepEqual(routes[bowerDescent], [junction, forest, 848, 42]);
  assert.deepEqual(routes[ascent], [forest, junction, 663, 47]);
  assert.equal(pairs[junction]?.[forest], bowerDescent);
  assert.equal(pairs[forest]?.[junction], ascent);
  assert.match(notices[bowerDescent], /下马.*四次.*丰饶森林.*第三次.*窄岩台.*尚未实走/);
  assert(!waypoints.directions.some(([a, b]) => a === junction && b === forest));
}

export function checkBowerSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, bowerDescent);
  const jumps = checkTransferSteps(walk, 848, 38, [15, 22, 26, 28]);
  assert.equal(guide.relief, 42, id);
  assert.deepEqual(guide.steps.map(row => row.slice(0, 2)), [
    [0, 0], [0, 15], [0, 22], [0, 29], [0, 41], [0, 59], [0, 61], [0, 81],
    [0, 87], [0, 101], [0, 110], [0, 113], [0, 120], [0, 133], [0, 139], [0, 154],
    [1, 0], [1, 8], [1, 13], [1, 24], [1, 29], [1, 38], [1, 58],
    [2, 0], [2, 13], [2, 19], [2, 23], [3, 0], [3, 1],
    [4, 0], [4, 9], [4, 24], [4, 48], [4, 59], [4, 67], [4, 75], [4, 84], [4, 88],
  ], id);
  for (const [i, row] of jumps.entries()) {
    assert.equal(receipt.gaps[i].reason, 'stone_steps', id);
    assert.deepEqual(receipt.gaps[i].footholds, [parts[i + 1].points[0]], id);
    assert.match(row[4], movements.get(id).steps[i][2], id);
  }
  assert.match(guide.steps[27][4], /站稳.*东南.*0\.1 米/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「丰饶森林」', id);
}

// Reverse travel uses the existing trail near Main Gate Cross. The drops cannot be climbed in reverse.
// 返程沿用正门十字记号附近的山路。下崖时经过的落差无法原路攀回。
export function checkCliffroadDirection({routes, pairs, notices, waypoints}) {
  const cliff = 'grace_shadow_realm_cliffroad_terminus', plain = 'grace_shadow_realm_gravesite_plain';
  const gate = 'grace_shadow_realm_main_gate_cross';
  assert.deepEqual(routes[cliffroadDescent], [cliff, plain, 768, 78]);
  assert.equal(pairs[cliff]?.[plain], cliffroadDescent);
  assert.notEqual(pairs[plain]?.[cliff], cliffroadDescent);
  assert.match(notices[cliffroadDescent], /下马.*五次.*墓地平原.*第三跳.*13 米.*原路跳回.*尚未实走/);
  for (const [from, to] of [[cliff, gate], [gate, cliff]]) {
    assert(waypoints.directions.some(([a, b, text, flags]) => a === from && b === to && text && !flags.length));
  }
}

// The cave entrance already connects to Ellac River Cave in both directions.
// 河尾洞窟和艾拉克河洞窟之间已有双向通道。
export function checkRivermouthDirection({routes, pairs, notices, restrictions}) {
  const town = 'grace_land_of_the_tower_rauh_base_temple_town_ruins';
  const cave = 'grace_shadow_realm_rivermouth_cave', river = 'grace_gravesite_plain_main_ellac_river_cave';
  assert.deepEqual(routes[riverbankDescent], [town, cave, 468, 131]);
  assert.equal(pairs[town]?.[cave], riverbankDescent);
  assert.notEqual(pairs[cave]?.[town], riverbankDescent);
  assert.equal(pairs[cave]?.[river], 'grace-081882e33e83c9');
  assert.equal(pairs[river]?.[cave], 'grace-5e9373fff815b8');
  assert.match(notices[riverbankDescent], /下马.*14 次.*河岸.*原路跳回.*尚未实走.*联机.*雾墙/);
  for (const key of [riverbankDescent, pairs[cave][river]]) assert(!Object.hasOwn(restrictions.gates, key));
}

// Both mouths have signed directions. Only the middle 3.2 metres require a jump.
// 两个洞口分别登记通行方向，只有中间的 3.2 米需要跳跃。
export function checkMoorthDirections({routes, pairs, notices, waypoints, restrictions}) {
  const south = 'grace_scadu_altus_main_moorth_highway_south', ruins = 'grace_scadu_altus_moorth_ruins';
  for (const [id, from, to] of [[moorthNorth, south, ruins], [moorthSouth, ruins, south]]) {
    assert.deepEqual(routes[id], [from, to, 423, 43]);
    assert.equal(pairs[from]?.[to], id);
    assert(!waypoints.directions.some(([a, b]) => a === from && b === to));
    assert(!Object.hasOwn(restrictions.gates, id));
    assert.match(notices[id], /穆斯大道隧道.*3\.2 米.*跳跃.*灵火龙.*士兵.*尚未实走/);
  }
}

export function checkMoorthSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  const north = id === moorthNorth;
  assert(north || id === moorthSouth);
  const [step] = checkTransferSteps(walk, 423, 17, [north ? 2 : 13]);
  assert.equal(guide.relief, 43);
  const stations = north ? moorthStations : moorthStations.toReversed();
  const [gap] = receipt.gaps;
  assert.equal(gap.reason, 'stone_steps', id);
  assert.deepEqual(parts[0].points.at(-1), stations[0], id);
  assert.deepEqual(gap.footholds, stations.slice(1), id);
  assert.deepEqual(parts[1].points[0], stations.at(-1), id);
  assert.match(step[4], movements.get(id).steps[0][2], id);
  assert.match(step[5], north ? /向北走约 13 米.*西北走约 8 米.*北口/ : /向南走约 7 米.*西南走约 5 米.*南口/, id);
  assert.equal(guide.steps.at(-1)[3], north ? '抵达「穆斯废墟」' : '抵达「穆斯大道（南方）」', id);
}

export function checkRivermouthDescent(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, riverbankDescent);
  const steps = checkTransferSteps(walk, 468, 45, [12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 42]);
  assert.equal(guide.relief, 131, id);
  assert.deepEqual(guide.steps.map(row => row.slice(0, 2)), [
    [0, 0], [0, 6], [0, 13], [0, 24], [0, 32], [0, 43], [0, 64],
    [0, 78], [0, 91], [0, 99], [0, 107], [0, 116], [0, 122], [1, 0],
    [1, 3], [2, 0], [2, 1], [3, 0], [3, 1], [4, 0], [4, 1],
    [5, 0], [5, 1], [6, 0], [6, 1], [7, 0], [7, 1], [8, 0],
    [8, 1], [9, 0], [9, 2], [10, 0], [10, 1], [11, 0], [11, 1],
    [12, 0], [12, 1], [13, 0], [13, 1], [14, 0], [14, 25], [14, 32],
    [14, 67], [15, 0], [15, 26],
  ], id);
  for (const [i, row] of steps.entries()) {
    assert.match(row[4], movements.get(id).steps[i][2], id);
    if (i === 14) {
      assert.equal(receipt.gaps[i].reason, 'map_edge', id);
      assert.match(row[6], /联机.*雾墙.*结束多人联机/, id);
      continue;
    }
    assert.equal(receipt.gaps[i].reason, 'stone_steps', id);
    assert.deepEqual(receipt.gaps[i].footholds, [parts[i + 1].points[0]], id);
  }
  assert.equal(guide.steps.at(-1)[3], '抵达「河尾洞窟」', id);
}

export function checkCliffroadSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, cliffroadDescent);
  const jumps = checkTransferSteps(walk, 768, 37, [12, 15, 18, 20, 22]);
  assert.equal(guide.relief, 78, id);
  assert.deepEqual(guide.steps.map(row => row.slice(0, 2)), [
    [0, 0], [0, 6], [0, 12], [0, 19], [0, 26], [0, 34], [0, 36], [0, 45],
    [0, 51], [0, 63], [0, 78], [0, 100], [0, 110], [1, 0], [1, 14], [1, 23],
    [2, 0], [2, 21], [2, 29], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 17],
    [5, 29], [5, 43], [5, 49], [5, 58], [5, 61], [5, 68], [5, 76], [5, 85],
    [5, 88], [5, 93], [5, 100], [5, 103],
  ], id);
  for (const [i, row] of jumps.entries()) {
    assert.equal(receipt.gaps[i].reason, 'stone_steps', id);
    assert.deepEqual(receipt.gaps[i].footholds, [parts[i + 1].points[0]], id);
    assert.match(row[4], movements.get(id).steps[i][2], id);
  }
  assert.match(guide.steps[19][4], /向东挪约 0\.1 米/, id);
  assert.match(guide.steps[21][4], /向北挪约 0\.1 米/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「墓地平原」', id);
}

// The wall drop is one-way. Keep both measured ends on the written inbound approach.
// 城墙缺口只允许向外跳落。入城方向沿用两端实线和中间的文字提示。
export function checkGaelApproach({routes, pairs, restrictions, waypoints, notices}) {
  const id = gaelSill.route, from = 'grace_fort_gael_north', to = 'grace_caelid_gael_tunnel';
  assert.deepEqual(routes[id], [from, to, 352, 45]);
  assert.equal(pairs[from][to], id);
  assert(!pairs[to]?.[from]);
  assert.deepEqual(restrictions.gates[id], ['session:solo-play']);
  assert(!Object.hasOwn(restrictions.returns, id));
  assert.match(notices[id], /联机雾墙.*无法原路返回.*尚未实走/);
  assert.equal(waypoints.directions.filter(([a, b]) => a === 'grace_rotview_balcony' && b === to).length, 1);
  const rear = 'grace_limgrave_rear_gael_tunnel_entrance';
  for (const [a, b] of [[to, rear], [rear, to]]) {
    assert(restrictions.gates[pairs[a][b]].includes('flag:32070560'));
  }
}

function checkGaelShaft({id, receipt, guide, parts}) {
  assert.deepEqual([guide.length, guide.relief, guide.steps.length], [352, 45, 27], id);
  const steps = movements.get(id).steps;
  const actions = guide.steps.filter(row => row.at(-1) === '衔接');
  assert.equal(actions.length, steps.length, id);
  for (const [i, row] of actions.entries()) {
    const [kind, , detail, cue] = steps[i], gap = receipt.gaps[i];
    assert.deepEqual(row.slice(0, 2), [i, parts[i].points.length - 1], id);
    assert.equal(kind, gap.reason, id);
    assert.match(row[4], cue ?? detail, id);
    if (!cue) assert.equal(row[4], gap.detail, id);
    if (kind === 'stone_steps') {
      const intermediate = i === 3 ? [[62.3, 147.54, 63.8]] : [];
      assert.deepEqual(gap.footholds, [...intermediate, parts[i + 1].points[0]], id);
    }
  }
  assert.match(actions[0][6], /联机.*雾墙/, id);
  assert.match(actions[5][5], /向东.*起跳标记/, id);
  assert.match(guide.steps[23][4], /东偏南.*2 米/, id);
  assert.match(guide.steps[25][4], /向西.*1 米.*向北.*4 米/, id);
  assert.match(guide.steps.at(-1)[3], /抵达「盖尔坑道」/, id);
}

export function checkCrystalDirections({routes, pairs, restrictions, waypoints, notices}) {
  for (const [from, to, id] of [[crystalLake, crystalMine, crystalEntry], [crystalMine, crystalLake, crystalExit]]) {
    assert.deepEqual(routes[id], [from, to, 489, 37], id);
    assert.equal(pairs[from][to], id);
    assert.deepEqual(restrictions.gates[id], ['session:crystal-north', 'session:solo-play'], id);
    assert(!Object.hasOwn(restrictions.returns, id), id);
    assert.match(notices[id], /灵庙走到北边.*湖岸畅通.*联机雾墙.*升降机停在本层.*尚未实走/, id);
  }
  for (const stop of ['raya_lucaria_crystal_tunnel_surface_entrance',
    'grace_liurnia_of_the_lakes_main_gate_town_north', 'grace_liurnia_of_the_lakes_main_eastern_liurnia_lake_shore']) {
    for (const [from, to] of [[crystalMine, stop], [stop, crystalMine]]) {
      const rows = waypoints.directions.filter(([a, b]) => a === from && b === to);
      assert.equal(rows.length, 1);
      assert(rows[0][2].length > 0);
    }
  }
}

export function checkCrystalSteps({id, parts, guide, receipt}) {
  const enter = id === crystalEntry;
  assert(enter || id === crystalExit, id);
  assert.deepEqual([guide.length, guide.relief, guide.steps.length], [489, 37, 22]);
  const actions = guide.steps.flatMap((step, i) => step.at(-1) === '衔接' ? [i] : []);
  assert.deepEqual(actions, enter ? [12, 14, 18] : [2, 6, 8]);
  const bank = enter ? 0 : 2;
  const ledge = [
    [9474, 242.253, 12179.999], [9477.5, 242.3614, 12184.8], [9478.4, 242.3302, 12186.1],
    [9479.5, 242.396, 12186.82], [9480.5, 242.5427, 12187.1], [9481.2, 242.737, 12187.2],
    [9482.5, 243.1142, 12186.7], [9484, 243.09, 12186.4], [9485.4, 243.0733, 12186],
  ];
  assert.deepEqual([parts[bank].points.at(-1), ...receipt.gaps[bank].footholds], enter ? ledge : ledge.reverse());
  assert(!Object.hasOwn(receipt.gaps[1], 'footholds'));
  assert.deepEqual(parts[1].points.at(-1), enter ? [9485.6, 243.0993, 12185.8] : [-109.4, 243.1373, 26.2]);
  assert.deepEqual(parts[2].points[0], enter ? [-109.4, 243.1373, 26.2] : [9485.6, 243.0993, 12185.8]);
  assert(guide.steps.some(row => /灵庙走到北边.*湖岸畅通/.test(row[5])));
  const lift = guide.steps[actions[2 - bank]];
  assert.match(lift[6], /平台不在本层.*拉杆呼梯/);
  assert.equal(receipt.gaps[2 - bank].mechanism.kind, 'lift');
  assert.equal(guide.steps[actions[1]][4], receipt.gaps[1].detail);
  assert.match(guide.steps[actions[1]][5], enter ? /往西退半步.*矿道/ : /向西走约 2 米.*崖脚/);
}

export function checkShadedDirection({routes, pairs, notices, waypoints}) {
  const wall = 'grace_altus_plateau_main_shaded_castle_ramparts';
  const hill = 'grace_altus_plateau_main_erdtree_gazing_hill';
  assert.deepEqual(routes[shadedReturn], [wall, hill, 989, 43]);
  assert.equal(pairs[wall]?.[hill], shadedReturn);
  assert.equal(pairs[hill]?.[wall], undefined);
  assert.match(notices[shadedReturn], /下马.*毒沼.*中毒.*召唤战.*原世界.*原路跳回.*尚未实走/);
  assert(!waypoints.directions.some(([a, b]) => a === wall && b === hill));
  const incoming = waypoints.directions.filter(([a, b]) => a === hill && b === wall);
  assert.equal(incoming.length, 1);
  const [, , , , {before, after}] = incoming[0];
  assert.equal(before.routeId, 'walk-1f5d0300827a22');
  assert.equal(after.routeId, 'walk-309d00ecf60f7b');
}

export function checkShadedSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, shadedReturn);
  const steps = checkTransferSteps(walk, 989, 43, [2, 11]);
  assert.equal(guide.relief, 43, id);
  assert.deepEqual(guide.steps.map(row => row.slice(0, 2)), [
    [0, 0], [0, 5], [0, 11], [1, 0], [1, 17], [1, 27], [1, 33], [1, 38], [1, 44],
    [1, 54], [1, 63], [1, 70], [2, 0], [2, 13], [2, 16], [2, 22], [2, 31],
    [2, 40], [2, 53], [2, 61], [2, 75], [2, 85], [2, 93], [2, 100], [2, 102],
    [2, 126], [2, 141], [2, 150], [2, 158], [2, 166], [2, 180], [2, 183], [2, 190],
    [2, 197], [2, 206], [2, 212], [2, 226], [2, 237], [2, 247], [2, 256],
    [2, 258], [2, 265], [2, 267],
  ], id);
  for (const [i, row] of steps.entries()) {
    assert.equal(receipt.gaps[i].reason, 'stone_steps', id);
    assert.deepEqual(receipt.gaps[i].footholds, [parts[i + 1].points[0]], id);
    assert.match(row[4], movements.get(id).steps[i][2], id);
  }
  assert.match(guide.steps[1][5], /下马/, id);
  assert.match(guide.steps[3][4], /毒沼.*中毒/, id);
  assert.match(guide.steps[17][5], /召唤战.*原世界/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「近黄金树的山丘」', id);
}

// Both directions cross the multiplayer walls. Only the descent is a walking route.
// 两个方向都经过联机雾墙。只有下坡方向能全程步行。
export function checkCharoDirection(book) {
  const {routes, pairs, notices, waypoints, restrictions} = book;
  const altar = 'grace_gravesite_plain_foot_of_the_jagged_peak_grand_altar_of_dragon_communion';
  const grave = 'grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave';
  assert.deepEqual(routes[charoDescent], [altar, grave, 778, 26]);
  assert.equal(pairs[altar]?.[grave], charoDescent);
  assert.deepEqual(restrictions.gates[charoDescent], ['session:solo-play']);
  assert(!Object.hasOwn(restrictions.returns, charoDescent));
  assert.match(notices[charoDescent], /结束多人联机.*龙翼北侧.*浅滩.*两次跳落.*下马.*无法原路跳回.*尚未实走/);
  assert(!waypoints.edges.some(([a, b]) => a === grave && b === altar || a === altar && b === grave));
  assert(!waypoints.directions.some(([a, b]) => a === altar && b === grave));
  const {before, after} = checkBearing(book, grave, altar,
    ['请先结束多人联机，等河岸的雾墙消失再走。', '返程须骑灵马托雷特二段跳，不计入步行路线。翼面的落脚处按地形推算，尚未实走。'],
    /河岸.*向北.*1\.5 米.*翼面下方.*50 米.*窄台.*朝东.*灵马.*向东二段跳.*2 米.*翼面.*转向南/,
    ['walk-2d7a4da22f02f0', 0, 76], ['walk-4c424a3f7b0976', 0, 26]);
  assert.equal(before.join, undefined);
  assert.equal(after.join, true);
}

// The descent joins the church path. It never authorizes climbing back or skipping the western lift.
// 下行路线接至教堂前的步道。两处落差禁止逆行，西侧升降机的限制单独保留。
export function checkGrandStairway(book) {
  const {pairs, routes, waypoints, notices, restrictions} = book;
  const stair = 'grace_land_of_the_tower_ancient_ruins_of_rauh_ancient_ruins_grand_stairway';
  const church = 'grace_church_of_bud_main_entrance', west = 'grace_rauh_ancient_ruins_west';
  assert.equal(pairs[stair]?.[church], grandStairway);
  assert.deepEqual(routes[grandStairway], [stair, church, 504, 35]);
  assert.equal(pairs[church]?.[stair], undefined);
  assert.equal(pairs[church]?.[west], 'grace-02b321b85029a4');
  assert.equal(pairs[west]?.[church], 'grace-413b50a10ded78');
  assert.match(notices[grandStairway], /前两跳.*无法原路跳回.*先原地起跳.*向前推.*坠落.*尚未实走/);
  for (const field of ['gates', 'returns', 'returnVia', 'thresholds', 'terrain']) {
    assert(!Object.hasOwn(restrictions[field], grandStairway), grandStairway);
  }
  assert(!Object.hasOwn(book.crater, grandStairway), grandStairway);
  const lift = waypoints.directions.filter(([from, to]) => from === west && to === stair);
  assert.equal(lift.length, 1);
  assert.match(lift[0][2], /格栅.*请勿直接跳下/);
  assert.deepEqual(lift[0][3], ['等升降机到站并停稳后再登梯。若拉杆无效，须先从另一端启用升降机。']);
  for (const rows of [waypoints.edges, waypoints.directions]) {
    assert(!rows.some(([a, b]) => (a === stair && b === church) || (a === church && b === stair)));
  }
}

export function checkGrandJumps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, grandStairway);
  const jumps = checkTransferSteps(walk, 504, 22, [3, 6, 8]);
  assert.equal(guide.relief, 35, id);
  assert.deepEqual(parts.map(part => part.points.length), [10, 11, 3, 60], id);
  const anchors = [
    [[11512.9, 621.7811, 11720.219], [11511.046, 615.6404, 11722.647], /朝西北.*向西.*石台/],
    [[11468.812, 613.4776, 11735.079], [11465.192, 602.1073, 11737.166], /窄台.*向西北/],
    [[11456.387, 603.0459, 11749.803], [11455.003, 604.1917, 11750.478], /向北走/],
  ];
  for (const [i, [takeoff, landing, cue]] of anchors.entries()) {
    const [kind, , detail] = movements.get(id).steps[i];
    assert.deepEqual(jumps[i].slice(0, 2), [i, parts[i].points.length - 1], id);
    assert.deepEqual(parts[i].points.at(-1), takeoff, id);
    assert.deepEqual(parts[i + 1].points[0], landing, id);
    assert.equal(receipt.gaps[i].reason, kind, id);
    assert.deepEqual(receipt.gaps[i].footholds, [landing], id);
    assert.match(jumps[i][4], detail, id);
    assert.match(jumps[i][5], cue, id);
    assert.match(jumps[i][4], /跳偏可能坠落/, id);
    if (i < 2) assert.match(jumps[i][4], /无法原路跳回.*助跑距离和起跳时机尚未实测/, id);
    else {
      assert.match(jumps[i][4], /过早前推.*撞到石沿.*起跳和前推时机尚未实测/, id);
      assert.doesNotMatch(jumps[i][4], /原路跳回|原路返回|不可逆|无法回头/, id);
    }
  }
  assert.equal(guide.steps.at(-1)[3], '抵达「花蕾教堂（正门口）」', id);
}

// Require an independent landing between the two drops, away from the launch area.
// 两次下跳之间必须在气流起跳范围外的斜石上停稳。
export function checkFarothDescent(book) {
  const {routes, pairs, notices, restrictions, waypoints} = book;
  const fort = 'grace_fort_faroth', church = 'grace_church_of_plague';
  assert.equal(pairs[fort]?.[church], farothDescent);
  assert.deepEqual(routes[farothDescent], [fort, church, 460, 96]);
  assert.equal(pairs[church]?.[fort], undefined);
  assert.match(notices[farothDescent], /先下马.*气流东侧分两次跳下.*每次落稳.*徒步没有气流减伤.*跳偏可能摔死.*无法原路返回.*尚未实走/);
  for (const field of ['gates', 'returns', 'returnVia', 'thresholds', 'terrain']) {
    assert(!Object.hasOwn(restrictions[field], farothDescent), farothDescent);
  }
  assert(!Object.hasOwn(book.crater, farothDescent));
  for (const rows of [waypoints.edges, waypoints.directions]) {
    assert(!rows.some(([a, b]) => (a === fort && b === church) || (a === church && b === fort)));
  }
}

// Only the path through the town requires the seal to be open.
// 经镇内通行须解开封印。关卡西侧的三次下跳可以绕开封印。
export function checkBankDescent({routes, pairs, notices, restrictions, alternatives, crater}) {
  const church = 'grace_church_of_plague', bank = 'grace_southern_aeonia_swamp_bank';
  const town = 'grace-316e0bd53a008a';
  assert.equal(pairs[church]?.[bank], town);
  assert.equal(alternatives[bankDescent], town);
  assert.deepEqual(routes[town], [church, bank, 1110, 83]);
  assert.deepEqual(restrictions.gates[town], ['flag:1050390201']);
  assert.deepEqual(routes[bankDescent], [church, bank, 666, 73]);
  assert.match(notices[bankDescent], /两处石台分三次跳下.*跳偏可能摔死.*无法原路返回.*尚未实走/);
  for (const field of ['gates', 'returns', 'returnVia', 'thresholds', 'terrain']) {
    assert(!Object.hasOwn(restrictions[field], bankDescent), field);
  }
  assert(!Object.hasOwn(crater, bankDescent));
}

export function checkBankSteps(walk) {
  const {id, origin, guide, parts, receipt} = walk;
  assert.equal(id, bankDescent);
  assert.equal(origin, 'grace_church_of_plague');
  assert.equal(guide.relief, 73, id);
  const [step] = checkTransferSteps(walk, 666, 23, [15]);
  assert.deepEqual(parts.map(part => part.points.length), [83, 54], id);
  assert.deepEqual(guide.labels.slice(15, 17), ['关卡西侧崖沿', '崖下岩坡'], id);
  assert.deepEqual(parts[0].points.at(-1), [12750.6373, 124.6747, 9788.8096], id);
  assert.deepEqual(parts[1].points[0], [12761.6142, 98.3554, 9787.1664], id);
  assert.deepEqual(receipt.gaps[0].footholds, [
    [12753.4291, 116.1198, 9786.4168], [12757.1275, 105.6115, 9787.0134], parts[1].points[0],
  ], id);
  assert.deepEqual(step.slice(0, 2), [0, 82], id);
  assert.match(step[3], /两处石台分三次跳下/, id);
  assert.equal(step[4], receipt.gaps[0].detail);
  assert.match(step[4], movements.get(id).steps[0][2], id);
  assert.match(step[5], /每次落稳.*跳偏可能摔死.*无法原路返回/, id);
  assert.match(step[6], /看不清就退回拱门.*不能直接跳到坡底/, id);
}

export function checkFarothSteps(walk) {
  const {id, origin, guide, parts} = walk;
  assert.equal(id, farothDescent);
  assert.equal(origin, 'grace_fort_faroth');
  assert.equal(guide.relief, 96, id);
  const [step] = checkTransferSteps(walk, 460, 19, [8]);
  assert.deepEqual(parts.map(part => part.points.length), [44, 34], id);
  assert.deepEqual(guide.labels.slice(8, 10), ['气流东侧崖沿', '崖下岩坡'], id);
  assert.deepEqual(parts[0].points.at(-1), [12963.4917, 229.7996, 10200.3349], id);
  assert.deepEqual(parts[1].points[0], [12961.1846, 210.4483, 10195.2065], id);
  checkRockStep(walk, 0, [12960.072, 217.9561, 10197.981]);
  assert.deepEqual(step.slice(0, 2), [0, 43], id);
  assert.match(step[3], /气流东侧.*分两次跳下/, id);
  assert.match(step[4], movements.get(id).steps[0][2], id);
  assert.match(step[5], /每次.*落稳.*徒步没有气流减伤.*跳偏可能摔死.*无法原路返回.*助跑距离和起跳时机尚未实测/, id);
  assert.match(step[6], /看不清.*停在崖沿.*不能直接跳到崖底/, id);
}

// The fall warning must remain visible on the jump card even when the guide starts mid-route.
// 玩家从半途进入引导时，也应在起跳步骤看到坠落提醒。
export function checkForestWarnings(first, third) {
  assert.match(first, /斜根末端.*北偏东.*粗树根.*跳偏可能坠落.*无法原路跳回/);
  assert.match(third, /坡道南沿.*南偏西.*短树根.*跳偏可能坠落/);
  assert.doesNotMatch(third, /原路跳回|原路返回|不可逆|无法回头/);
  for (const hint of [first, third]) assert.match(hint, /助跑距离和起跳时机尚未实测/);
}

export function checkForestSteps(walk, approval, programVersion) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, forestReturn);
  const jumps = checkTransferSteps(walk, 551, 27, [11, 14, 17, 19, 22]);
  if (hasMixedRoutes(programVersion, 124)) checkForestWarnings(jumps[0][4], jumps[2][4]);
  assert.equal(guide.relief, 33, id);
  assert.deepEqual(parts.map(part => part.points.length), [67, 10, 7, 3, 8, 15], id);
  const anchors = [
    [[-364.882, 77.3882, -594.959], [-362.819, 67.6257, -588.963], /粗根.*向东/],
    [[-290.032, 81.3358, -581.933], [-288.427, 82.4448, -581.569], /坡道.*东南/],
    [[-247.39, 97.6231, -605.689], [-247.906, 98.7633, -607.092], /短根.*向西/],
    [[-254.306, 97.9483, -606.181], [-255.324, 98.758, -608.751], /粗根.*向东.*右回转/],
    [[-258.336, 93.1256, -638.084], [-256.902, 91.172, -638.916], /东北.*大瀑布顶端/],
  ];
  for (const [i, [takeoff, landing, cue]] of anchors.entries()) {
    const [kind, , detail] = movements.get(id).steps[i];
    assert.deepEqual(jumps[i].slice(0, 2), [i, parts[i].points.length - 1], id);
    assert.deepEqual(parts[i].points.at(-1), takeoff, id);
    assert.deepEqual(parts[i + 1].points[0], landing, id);
    assert.equal(receipt.gaps[i].reason, kind, id);
    assert.deepEqual(receipt.gaps[i].footholds, [landing], id);
    assert.match(jumps[i][4], detail, id);
    assert.match(jumps[i][5], cue, id);
  }
  assert.equal(guide.steps.at(-1)[3], '抵达「大瀑布顶端」', id);
}

// The eastbound walk follows the northern roots. The drop on the western bank stays one way.
// 玩家向东返回时绕经北侧的树根。西岸原有的跳落段只允许向下跳。
export function checkRootDirection(book) {
  const {routes, pairs, notices, waypoints, restrictions} = book;
  const east = 'grace_deeproot_depths_main_great_waterfall_crest';
  const west = 'grace_deeproot_depths';
  assert.deepEqual(routes[rootCrossing], [east, west, 493, 34]);
  assert.equal(pairs[east]?.[west], rootCrossing);
  assert(!Object.hasOwn(restrictions.gates, rootCrossing));
  assert(!Object.hasOwn(restrictions.returns, rootCrossing));
  assert.match(notices[rootCrossing], /东岸.*跳上树根.*西端.*低约 6 米.*无法原路跳回.*尚未实走/);
  assert(!waypoints.edges.some(([a, b]) => a === east && b === west));
  assert(!waypoints.directions.some(([a, b]) => a === east && b === west));
  if (hasMixedRoutes(book.programVersion, 123)) {
    assert.equal(pairs[west]?.[east], forestReturn);
    assert.deepEqual(routes[forestReturn], [west, east, 551, 33]);
    for (const id of [rootCrossing, forestReturn]) {
      for (const field of ['gates', 'returns', 'returnVia', 'thresholds', 'terrain']) {
        assert(!Object.hasOwn(restrictions[field], id), id);
      }
      assert(!Object.hasOwn(book.crater, id), id);
    }
    assert.match(notices[forestReturn], /北偏东.*低约 10 米.*北侧树根.*余下四跳.*坠落.*无法原路跳回.*尚未实走/);
    for (const rows of [waypoints.edges, waypoints.directions]) {
      assert(!rows.some(([a, b]) => a === west && b === east));
    }
    return;
  }
  assert(waypoints.edges.some(([a, b]) => a === west && b === east));
  const {before, after} = checkBearing(book, west, east, [], /西岸.*往东.*落脚点.*树根过水.*东岸.*坡道转角.*大瀑布顶端/,
    ['walk-c544762ef464e3', 0, 55], ['walk-441ce915e14fa0', 0, 24]);
  assert.equal(before.join, true);
  assert.equal(after.join, undefined);
}

export function checkRootSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, rootCrossing);
  const steps = checkTransferSteps(walk, 493, 19, [5, 9]);
  assert.equal(guide.relief, 34, id);
  assert.deepEqual(guide.steps.map(step => step.slice(0, 2)), [
    [0, 0], [0, 2], [0, 7], [0, 17], [0, 18], [0, 20],
    [1, 0], [1, 13], [1, 18], [1, 20], [2, 0], [2, 7], [2, 13], [2, 19],
    [2, 23], [2, 25], [2, 28], [2, 31], [2, 35],
  ], id);
  for (const [i, row] of steps.entries()) {
    const [kind, , cue] = movements.get(id).steps[i];
    assert.equal(receipt.gaps[i].reason, kind, id);
    assert.deepEqual(receipt.gaps[i].footholds, [parts[i + 1].points[0]], id);
    assert.match(row[4], cue, id);
  }
  assert.equal(guide.steps.at(-1)[3], '抵达「深根底层」', id);
}

// The original ledge permits the descent only. The return keeps its unresolved edge.
// 断桥的原生连接只允许下落，保留未核实的返程。
export function checkRauhDirection({routes, pairs, notices, waypoints, restrictions}) {
  const east = 'grace_rauh_ancient_ruins_east', west = 'grace_rauh_ancient_ruins_west';
  assert.deepEqual(routes[rauhDescent], [east, west, 533, 23]);
  assert.equal(pairs[east]?.[west], rauhDescent);
  assert(!pairs[west]?.[east]);
  assert(!Object.hasOwn(restrictions.gates, rauhDescent));
  assert(!Object.hasOwn(restrictions.returns, rauhDescent));
  assert.match(notices[rauhDescent], /断桥右侧.*西北.*低约 12 米.*无法原路跳回.*尚未实走/);
  assert(!waypoints.edges.some(([a, b]) => a === east && b === west));
  assert(waypoints.edges.some(([a, b]) => a === west && b === east));
  assert(!waypoints.directions.some(([a, b]) => a === east && b === west || a === west && b === east));
}

// Keep the mounted return and its door checks after adding the one-way descent.
// 步行下行后，原骑马返程仍须检查两道石门。
export function checkViaductDirection({routes, pairs, notices, restrictions, waypoints}) {
  const tower = 'grace_rauh_viaduct_minor_tower', east = 'grace_rauh_ancient_ruins_east';
  assert.deepEqual(routes[viaductDescent], [tower, east, 861, 75]);
  assert.equal(pairs[tower]?.[east], viaductDescent);
  assert(!pairs[east]?.[tower]);
  assert(!Object.hasOwn(restrictions.gates, viaductDescent));
  assert(!Object.hasOwn(restrictions.returns, viaductDescent));
  assert.match(notices[viaductDescent], /斜石面.*错过落点可能致命.*无法原路跳回.*尚未实走/);
  assert(!waypoints.directions.some(([a, b]) => a === tower && b === east));
  assert(!waypoints.edges.some(([a, b]) => a === tower && b === east));
  assert(waypoints.edges.some(([a, b]) => a === east && b === tower));
}

// The full drop is lethal in one jump. Check every landing in order.
// 直接跳下整段悬崖会摔死，所以要按顺序核对每个落点。
export function checkRidgeSteps(walk) {
  const {id, origin, guide, parts, receipt} = walk;
  assert.equal(id, ridgeDescent);
  assert.equal(origin, 'grace_scadu_altus_main_scaduview_cross');
  assert.equal(guide.relief, 111, id);
  const [step] = checkTransferSteps(walk, 667, 24, [10]);
  assert.deepEqual(guide.labels.slice(10, 12), ['东侧崖沿', '崖下斜坡'], id);
  assert.equal(step[3], '沿两根石柱分三次跳下东崖', id);
  assert.match(step[4], /东偏北.*5\.7 米.*6\.6 米.*正东稍偏南.*5\.9 米.*12 米.*东偏南.*5\.2 米.*11\.2 米/, id);
  assert.match(step[5], /完全停稳/, id);
  assert.match(step[6], /直接跳到崖底.*摔死/, id);
  assert.match(guide.steps[11][6], /无法原路跳回.*打破封印石堆.*灵马/, id);
  assert.deepEqual(parts[0].points.at(-1), [12780.265, 420.1872, 11277.822], id);
  assert.deepEqual(receipt.gaps[0].footholds, [
    [12785.81, 413.5688, 11279.04], [12791.7, 401.5752, 11278.7], [12796.767, 390.4021, 11277.66],
  ], id);
  assert.deepEqual(parts[1].points[0], receipt.gaps[0].footholds.at(-1), id);
}

// Keep the platform walk between the last two drops. A direct fall misses the landing.
// 最后两次跳落之间要沿平台步行。直接往下跳会错过落点。
export function checkEnsisSteps(walk) {
  const {id, origin, guide, parts, receipt} = walk;
  assert.equal(id, ensisDescent);
  assert.equal(origin, 'grace_scadu_altus_main_scadu_altus_west');
  assert.equal(guide.relief, 45, id);
  const indices = [4, 11, 13];
  const jumps = checkTransferSteps(walk, 486, 20, indices);
  const anchors = [
    [[12261.69, 390.0763, 11622.61], [12261.3679, 385.2115, 11621.0759], /朝东绕过岩石.*沿浅滩南下/],
    [[12312.884, 387.4906, 11443.077], [12311.028, 378.7485, 11438.1989], /站稳.*沿平台向南走约 10 米/],
    [[12309.773, 378.7814, 11429.954], [12315.2019, 368.7488, 11425.4456], /向西走.*已经打开的门.*西北侧的检查站/],
  ];
  for (const [i, [start, end, cue]] of anchors.entries()) {
    const n = '第' + (i + 1);
    assert.deepEqual(guide.labels.slice(indices[i], indices[i] + 2), [n + '跳', n + '处落点'], id);
    assert.match(jumps[i][5], cue, id);
    assert.match(jumps[i][6], /摔死.*无法原路跳回/, id);
    assert.deepEqual(parts[i].points.at(-1), start, id);
    assert.deepEqual(receipt.gaps[i].footholds, [end], id);
    assert.deepEqual(parts[i + 1].points[0], end, id);
  }
  assert.equal(guide.steps.at(-1)[3], '抵达「恩希斯城检查站」', id);
}

// The western walk leaves the parapet via three intermediate footholds and the sloping roof.
// 西墙路线先借三处踏脚点登上城垛，再从城垛跳到斜屋顶。
export function checkWesternSteps(walk) {
  const {id, origin, guide, parts, receipt} = walk;
  assert.equal(id, westernDescent);
  assert.equal(origin, 'grace_scadu_altus_main_scadu_altus_west');
  assert.equal(guide.relief, 52, id);
  const steps = checkTransferSteps(walk, 469, 20, [4, 10, 13, 16]);
  const jumps = [
    [[12261.69, 390.0763, 11622.61], [12261.3679, 385.2115, 11621.0759]],
    [[12260.283, 385.0718, 11452.4224], [12259.1488, 375.9931, 11450.0841]],
    [[12235.42, 376.0298, 11439.93], [12234.11, 377.2168, 11439.51],
      [12234.87, 377.8602, 11438.1], [12233.38, 378.2149, 11439.2], [12227.33, 367.4621, 11442.6]],
    [[12206.585, 365.5345, 11439.194], [12210.9738, 352.517, 11440.7139]],
  ];
  for (const [i, [start, ...landings]] of jumps.entries()) {
    assert.deepEqual(parts[i].points.at(-1), start, id);
    assert.deepEqual(receipt.gaps[i].footholds, landings, id);
    assert.deepEqual(parts[i + 1].points[0], landings.at(-1), id);
  }
  assert.match(steps[2][6], /打碎.*赐福休息/, id);
  assert.match(steps[3][5], /检查站.*不穿过铁门/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「恩希斯城检查站」', id);
}

export function checkWesternDescent(book) {
  checkEnsisDescent(book);
  const {alternatives, routes, notices, restrictions} = book;
  const id = westernDescent;
  assert.equal(alternatives?.[id], ensisDescent, id);
  assert.deepEqual(routes[id], [...routes[ensisDescent].slice(0, 2), 469, 52], id);
  assert.match(notices[id], /杂物堆.*赐福休息.*13 米.*绕过铁门.*无法原路跳回.*尚未实走/, id);
  for (const key of ['returns', 'returnVia', 'terrain', 'thresholds', 'gates'])
    assert.equal(restrictions[key][id], undefined, id);
}

// The last leg passes through the checkpoint gate, even when approached from above.
// 即使从上方跳进城内，最后一段也要经过检查站旁的门。
export function checkEnsisDescent({pairs, routes, notices, restrictions, waypoints}) {
  const id = ensisDescent;
  const from = 'grace_scadu_altus_main_scadu_altus_west', to = 'grace_castle_ensis_checkpoint';
  assert.equal(pairs[from]?.[to], id);
  assert.equal(pairs[to]?.[from], undefined, id);
  assert.deepEqual(routes[id], [from, to, 486, 45], id);
  assert.deepEqual(restrictions.gates[id], ['flag:2047448500'], id);
  assert.match(notices[id], /打开恩希斯城检查站旁的门.*三次单向下跳.*跳偏可能摔死.*尚未实走/, id);
  for (const key of ['returns', 'returnVia', 'terrain', 'thresholds']) assert.equal(restrictions[key][id], undefined, id);
  for (const rows of [waypoints.edges, waypoints.directions]) {
    assert(!rows.some(([a, b]) => (a === from && b === to) || (a === to && b === from)), id);
  }
}

export function checkDrainageSteps(walk) {
  const {id, origin, guide, parts, receipt} = walk;
  assert.equal(id, drainageReturn);
  assert.equal(origin, 'grace_elphael_drainage_channel');
  assert.equal(guide.relief, 44, id);
  const [ladder, jump] = checkTransferSteps(walk, 326, 14, [2, 5]);
  assert.match(guide.steps[0][5], /猩红腐败池.*解除猩红腐败/, id);
  assert.deepEqual(guide.labels.slice(2, 4), ['梯底', '梯顶'], id);
  assert.deepEqual(guide.labels.slice(5, 7), ['树根西沿', '腐败池东岸'], id);
  assert.equal(ladder[3], '沿梯子上行', id);
  assert.match(ladder[4], movements.get(id).steps[0][2], id);
  assert.equal(jump[3], '从树根跳回腐败池东岸', id);
  assert.match(jump[4], movements.get(id).steps[1][2], id);
  assert.match(jump[5], /西北.*碎石.*猩红腐败池/, id);
  assert.match(guide.steps[6][6], /无法跳回原树根.*猩红腐败/, id);
  assert.deepEqual(parts[0].points.at(-1), [82.3224, 178.0033, 489.9139], id);
  assert.deepEqual(parts[1].points[0], [82.348, 183, 488.9142], id);
  assert.deepEqual(parts[1].points.at(-1), [55.335, 195.4429, 512.845], id);
  assert.deepEqual(parts[2].points[0], [51.168, 189.1983, 512.933], id);
  assert.deepEqual(receipt.gaps[1].footholds, [parts[2].points[0]], id);
}

// The internal walk never crosses Loretta's arena. Keep both entrance directions gated.
// 这段步道在圣树城内部，不经过罗蕾塔战场。两个方向经过战场时仍须核对战斗进度。
export function checkDrainageReturn(book) {
  const {pairs, routes, notices, restrictions, waypoints} = book;
  const a = 'grace_elphael_drainage_channel', b = 'grace_elphael_inner_wall';
  assert.equal(pairs[a]?.[b], drainageReturn);
  assert.deepEqual(routes[drainageReturn], [a, b, 326, 44]);
  assert.match(notices[drainageReturn], /短梯.*向西跳约 4\.2 米.*低约 6\.2 米.*坠落.*解除猩红腐败.*尚未实走/);
  for (const name of ['gates', 'returns', 'terrain', 'thresholds']) {
    assert(!Object.hasOwn(restrictions[name], drainageReturn), name);
  }
  for (const id of [toPrayerRoom, toPromenade, 'grace-73553e2c99868f', 'grace-aae702f138af12']) {
    assert.deepEqual(restrictions.gates[id], ['flag:15000850'], id);
  }
  assert.equal(pairs[b]?.[a], undefined);
  assert(!waypoints.edges.some(([from, to]) => (a === from && b === to) || (b === from && a === to)));
  assert(!waypoints.directions.some(([from, to]) => a === from && b === to));
  const back = waypoints.directions.filter(([from, to]) => b === from && a === to);
  assert.equal(back.length, 1);
  assert.match(back[0][2], /西南跳.*朝东跳.*梯子下爬约 5 米/);
  assert.match(back[0][3].join(' '), /猩红腐败池.*往下跳两次/);
}

export function checkCanopyReturn(walk) {
  const {id, origin, parts, guide} = walk;
  assert.equal(id, canopyReturn);
  assert.equal(origin, 'grace_deeproot_depths_main_across_the_roots');
  assert.equal(guide.relief, 58, id);
  const [jump] = checkTransferSteps(walk, 304, 12, [3]);
  assert.deepEqual(guide.labels.slice(3, 5), ['北侧粗根', '南侧粗根'], id);
  assert.match(guide.steps[2][5], /石像鬼.*西南.*斜向下/, id);
  assert.equal(jump[3], '从北侧粗根跳向西南的低处', id);
  assert.match(jump[4], movements.get(id).steps[0][2], id);
  assert.match(jump[5], /西南.*西北下坡.*石像鬼/, id);
  assert.match(jump[6], /低处.*正南.*坠落/, id);
  assert.doesNotMatch(jump.join(' '), /灵马|骑马|二段跳/, id);
  assert.deepEqual(parts[0].points.at(-1), [-530.468, 128.497, -368.899], id);
  assert.deepEqual(parts[1].points[0], [-534.24, 127.8505, -373.018], id);
  checkRockStep(walk, 0, [-533.994, 127.6714, -371.565]);
}

export function checkCanopySteps(walk) {
  const {id, origin, parts, guide} = walk;
  assert.equal(id, canopyWalk);
  assert.equal(origin, 'grace_deeproot_depths_main_the_nameless_eternal_city');
  assert.equal(guide.relief, 58, id);
  const [jump] = checkTransferSteps(walk, 305, 14, [8]);
  assert.deepEqual(guide.labels.slice(8, 10), ['南侧粗根', '北侧粗根'], id);
  assert.match(guide.steps[7][5], /石像鬼.*转向东北.*交叠/, id);
  assert.equal(jump[3], '从南侧粗根跳到北侧粗根', id);
  assert.match(jump[4], movements.get(id).steps[0][2], id);
  assert.match(jump[5], /宽处.*东北上坡.*石像鬼/, id);
  assert.match(jump[6], /交叠处.*坠落/, id);
  assert.doesNotMatch(jump.join(' '), /灵马|骑马|二段跳/, id);
  assert.deepEqual(parts[0].points.at(-1), [-531.6832, 129.0128, -374.3763], id);
  assert.deepEqual(parts[1].points[0], [-530.468, 128.497, -368.899], id);
  checkRockStep(walk, 0, [-530.554, 128.8553, -373.113]);
}

export function checkGalleryDirection({pairs, routes, restrictions, notices, waypoints}) {
  assert.equal(pairs[galleryFrom]?.[galleryTo], galleryWalk);
  assert.deepEqual(routes[galleryWalk], [galleryFrom, galleryTo, 448, 40]);
  assert(!pairs[galleryTo]?.[galleryFrom], galleryWalk);
  assert(!waypoints.edges.some(([a, b]) => a === galleryFrom && b === galleryTo));
  assert(!Object.hasOwn(restrictions.gates, galleryWalk));
  assert(!Object.hasOwn(restrictions.returns, galleryWalk));
  assert.match(notices[galleryWalk], /北偏东.*向右收.*8 米.*无法原路跳回.*致命.*绕开了巨人标本.*尚未实走/);
}

export function checkGallerySteps(walk) {
  const {id, origin, parts, receipt, guide} = walk;
  assert.equal(id, galleryWalk);
  assert.equal(origin, galleryFrom);
  assert.equal(guide.relief, 40, id);
  const [leap] = checkTransferSteps(walk, 448, 19, [9]);
  assert.match(guide.steps[8][5], /11 米.*矮障碍.*向西折回约 4 米.*亮线尽头/, id);
  assert.equal(leap[3], '从外廊跳到三楼回廊', id);
  assert.match(leap[4], movements.get(id).steps[0][2], id);
  assert.match(leap[5], /弧形回廊.*站稳.*向北.*绕开了巨人标本/, id);
  assert.match(leap[6], /退回外廊.*错过落点可能致命/, id);
  assert.match(guide.steps[10][4], /站稳.*向北走约 36 米/, id);
  assert.match(guide.steps.at(-1)[3], /保藏库（一楼）/, id);
  assert.deepEqual(parts[0].points.slice(-5), [
    [217.9421, 298.0958, 255.7794], [220.427, 298.0953, 258.4408], [218.439, 298.0713, 258.5524],
    [218.5052, 298.0475, 258.6071], [216.416, 298.0312, 258.1235],
  ], id);
  assert.deepEqual(parts[1].points.slice(0, 2), [[217.9755, 290.0166, 259.8684], [217.9202, 290, 260.628]], id);
  assert.deepEqual(receipt.gaps[0].footholds, [parts[1].points[0]], id);
}

export function checkStillwaterDirections({pairs, routes, notices, restrictions}) {
  for (const [id, {to, entry, meters, relief}] of stillwaterExits) {
    assert.equal(pairs[stillwaterCave]?.[to], id);
    assert.equal(pairs[to]?.[stillwaterCave], entry);
    assert.deepEqual(routes[id], [stillwaterCave, to, meters, relief]);
    assert.deepEqual(routes[entry].slice(0, 2), [to, stillwaterCave]);
    assert(!Object.hasOwn(restrictions.gates, id));
    assert(!Object.hasOwn(restrictions.returns, id));
    assert.match(notices[id], /跳四次.*站稳.*岩壁.*尚未实走.*联机.*雾墙/);
  }
}

export function checkStillwaterSteps(walk) {
  const {id, origin, guide, parts, receipt} = walk;
  const {meters, count, relief} = stillwaterExits.get(id);
  const [climb, door] = checkTransferSteps(walk, meters, count, [1, 3, 11]);
  assert.equal(origin, stillwaterCave, id);
  assert.equal(guide.relief, relief, id);
  assert.equal(climb[3], '分四次跳上洞口石沿', id);
  assert.match(climb[4], movements.get(id).steps[0][2], id);
  assert.match(climb[5], /往西跳约 2\.3 米.*向南略偏.*往北收回.*向北偏西挪一步.*向北走/, id);
  assert.match(climb[6], /岩壁.*无法站稳.*退回洞内/, id);
  assert.match(door[5], /联机.*雾墙.*结束多人联机/, id);
  assert.deepEqual(parts[0].points.at(-1), [26.249, 230.9493, -50.679], id);
  assert.deepEqual(parts[1].points[0], [20.792, 233.8817, -44.594], id);
  assert.deepEqual(receipt.gaps[0].footholds, [
    [24.935, 231.46238541110344, -48.385000000000005], [23.945, 231.6482112034267, -47.575],
    [23.18, 232.51847656075103, -45.415], [20.919999999999998, 233.7460657850219, -45.5],
    [20.83, 233.80818797696514, -45.215], parts[1].points[0],
  ], id);
}

export function checkViaductSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, viaductDescent);
  const steps = checkTransferSteps(walk, 861, 37, [2, 4, 6, 15, 17, 19]);
  assert.equal(guide.relief, 75, id);
  for (const [i, row] of steps.entries()) {
    const [kind, , cue] = movements.get(id).steps[i];
    assert.equal(receipt.gaps[i].reason, kind, id);
    assert.match(row[4], cue, id);
  }
  assert.deepEqual(parts[5].points.at(-1), [11785.981, 574.7606, 12198.754], id);
  checkRockStep(walk, 5, [11783.976, 561.59303, 12205.222]);
  assert.deepEqual(parts[6].points[0], [11783.78, 561.4011, 12205.847], id);
  assert.match(steps[5][6], /无法看清.*上层.*致命/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「劳弗古遗迹（东方）」', id);
}

export function checkRauhSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, rauhDescent);
  const [step] = checkTransferSteps(walk, 533, 19, [5]);
  assert.equal(guide.relief, 23, id);
  assert.deepEqual(guide.steps.map(row => row.slice(0, 2)), [
    [0, 0], [0, 2], [0, 7], [0, 11], [0, 14], [0, 16],
    [1, 0], [1, 3], [1, 8], [1, 13], [1, 19], [1, 23], [1, 26],
    [1, 29], [1, 31], [1, 34], [1, 35], [1, 43], [1, 45],
  ], id);
  assert.deepEqual(parts[0].points.at(-1), [11706.615, 556.5998, 11999.531], id);
  assert.deepEqual(parts[1].points[0], [11704.512, 544.313, 12001.346], id);
  assert.equal(receipt.gaps[0].reason, 'native_transfer', id);
  assert.match(step[4], movements.get(id).steps[0][2], id);
  assert.match(step[5], /西南.*下层石桥/, id);
  assert.match(step[6], /看不清.*上层.*原路退回/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「劳弗古遗迹（西方）」', id);
}

function checkCharoSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, charoDescent);
  const steps = checkTransferSteps(walk, 778, 32, [7, 10, 14]);
  assert.equal(guide.relief, 26, id);
  assert.deepEqual(guide.steps.map(row => row.slice(0, 2)), [
    [0, 0], [0, 10], [0, 14], [0, 26], [0, 28], [0, 38], [0, 50], [0, 54],
    [1, 0], [1, 5], [1, 6], [2, 0], [2, 8], [2, 21], [2, 30], [3, 0],
    [3, 7], [3, 11], [3, 20], [3, 31], [3, 45], [3, 50], [3, 56], [3, 64],
    [3, 76], [3, 79], [3, 92], [3, 110], [3, 131], [3, 138], [3, 147], [3, 162],
  ], id);
  for (const [i, row] of steps.entries()) {
    const [kind, , cue] = movements.get(id).steps[i];
    assert.equal(receipt.gaps[i].reason, kind, id);
    assert.deepEqual(receipt.gaps[i].footholds, i === 1 ? undefined : [parts[i + 1].points[0]], id);
    assert.match(row[4], cue, id);
  }
  assert.match(guide.steps[0][5], /结束多人联机.*两次跳落.*下马/, id);
  assert.match(guide.steps[17][5], /联机雾墙.*结束多人联机.*雾墙消失/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「卡罗隐藏墓地」', id);
}

export function checkCeruleanSteps(walk) {
  const {id, parts, receipt, guide} = walk;
  assert.equal(id, ceruleanWest);
  const steps = checkTransferSteps(walk, 583, 24, [8, 10, 13]);
  assert.equal(guide.relief, 47, id);
  assert.deepEqual(guide.steps.map(row => row.slice(0, 2)), [
    [0, 0], [0, 4], [0, 5], [0, 8], [0, 13], [0, 14], [0, 17], [0, 22], [0, 25],
    [1, 0], [1, 1], [2, 0], [2, 5], [2, 9],
    [3, 0], [3, 3], [3, 5], [3, 8], [3, 13], [3, 20], [3, 23], [3, 28], [3, 29], [3, 32],
  ], id);
  for (const [i, row] of steps.entries()) {
    assert.equal(receipt.gaps[i].reason, 'stone_steps', id);
    assert.deepEqual(receipt.gaps[i].footholds, [parts[i + 1].points[0]], id);
    assert.match(row[4], movements.get(id).steps[i][2], id);
  }
  assert.match(guide.steps[0][4], /先向西走约 6 米.*左转下坡/, id);
  assert.match(guide.steps[9][4], /站稳.*西北.*2 米.*岩脊西沿/, id);
  assert.equal(guide.steps.at(-1)[3], '抵达「青蓝海岸西边」', id);
}

export function checkPrayerRoomSteps({id, guide}) {
  const down = id === toPrayerRoom;
  assert(down || id === toPromenade, id);
  const {steps} = guide;
  assert.deepEqual([guide.length, guide.relief, steps.length], [down ? 221 : 220, 185, 13], id);
  assert.deepEqual(steps.map(step => step.slice(0, 2)), down
    ? [[0, 0], [0, 2], [0, 8], [0, 10], [0, 11], [0, 16], [1, 0], [1, 1], [1, 4], [2, 0], [2, 6], [2, 11], [2, 15]]
    : [[0, 0], [0, 3], [0, 8], [0, 14], [1, 0], [1, 2], [1, 4], [2, 0], [2, 5], [2, 7], [2, 9], [2, 14], [2, 16]], id);
  const transfers = steps.flatMap((row, i) => row.at(-1) === '衔接' ? [i] : []);
  assert.deepEqual(transfers, down ? [5, 8] : [3, 6], id);
  const ladder = steps[down ? 5 : 6], lift = steps[down ? 8 : 3];
  assert.match(ladder[4], down ? /攀爬提示.*下行约 49 米/ : /长梯往上爬约 49 米/, id);
  assert.match(ladder[5], down ? /梯脚.*西南/ : /塔顶.*往东上坡/, id);
  assert.match(ladder[6], down ? /未出现攀爬提示.*塔顶/ : /未出现攀爬提示.*梯脚/, id);
  assert.match(lift[4], down ? /停稳.*南侧登梯.*中央踏板下降约 110 米/ : /拉杆召回.*停稳.*往南登梯.*中央踏板上行约 110 米/, id);
  assert.match(lift[6], down ? /井口东南侧找拉杆/ : /井口西北侧找拉杆.*停稳再登梯/, id);
  for (const index of down ? [1, 9] : [2, 10]) assert.match(steps[index][5], /联机雾墙.*入侵结束/, id);
  assert.equal(steps.at(-1)[3], down ? '抵达「祈祷室」' : '抵达「圣树城大舞台」', id);
}

export function checkAcademySteps(walk) {
  const [path] = checkTransferSteps(walk, 309, 17, [2, 13]);
  assert.equal(walk.guide.relief, 54, walk.id);
  assert.match(path[5], /东北下坡.*墓地/, walk.id);
}

export function checkSewerSteps(walk) {
  const {id, guide, receipt} = walk;
  const steps = checkTransferSteps(walk, 951, 61, [2, 6, 10, 15, 20, 22, 24, 35, 38, 42, 44, 47, 49, 53, 56, 58]);
  assert.equal(guide.relief, 190, id);
  for (const i of [2, 5]) assert.equal(receipt.gaps[i].mechanism?.kind, 'sewerDoor', id);
  assert.match(steps[2][6], /另一侧推不开.*地栅缺口/, id);
  assert.match(steps[5][6], /铁栅门.*短梯.*向南找双扇门/, id);
  // The jump and the uphill turn on the pipe have different headings.
  // 从木台起跳和落上管道后爬坡的方向不同。
  assert.match(steps[8][3], /木台.*南偏东.*管顶/, id);
  assert.match(steps[8][5], /管顶向西南上坡.*转向东南/, id);
}

export function checkTempleSteps(walk) {
  const {id, guide} = walk;
  checkTransferSteps(walk, 334, 26, [1, 7, 9, 11, 13, 15, 19, 21, 23]);
  assert.equal(guide.relief, 91, id);
  assert.match(guide.steps[0][4], /龙教堂（升降机前）.*东北走约 10 米.*井前停下/, id);
  assert.match(guide.steps[0][5], /结束多人联机.*下层.*封印已经解除/, id);
  assert.match(guide.steps[0][6], /从祭坛一侧.*两把石剑钥匙解除/, id);
  assert.match(guide.steps[2][4], /下站.*向北穿过门洞.*东北/, id);
}

export function checkHighroadExit({id, guide, receipt}, approval) {
  assert.equal(guide.length, 754, id);
  assert.equal(guide.steps.length, 31, id);
  assert.deepEqual(approval.spans[1], [43750, 8386, -1250], id);
  const steps = guide.steps;
  for (const [i, gap] of receipt.gaps.entries()) assert.equal(steps[2 + i * 2][4], gap.detail, id);
  assert.equal(steps[2][5], '站稳后向东走半米，到门槛前停下。', id);
  assert.match(steps[2][6], /洞顶很低.*碰头或滑落.*实线尽头.*石阶/, id);
  assert.deepEqual(steps[3].slice(3, 6), ['走到洞口门槛', '从洞内石阶上方向东走约半米，在门槛前停下。', '对准门槛外的石坡。'], id);
  assert.equal(steps[4][6], '如果联机雾墙没有通行提示，请先结束多人联机。', id);
  assert.equal(steps[6][5], '落稳后沿实线向南走约 2 米，再转向东南。', id);
}

export function checkAinselReturn({id, guide, receipt}) {
  assert.equal(guide.length, 292, id);
  assert.equal(guide.steps.length, 16, id);
  const jump = guide.steps[1], lift = guide.steps[12];
  assert.equal(jump[4], receipt.gaps[0].detail, id);
  assert.match(jump[5], /只能向下跳.*沿河床向东.*水门升降机/, id);
  assert.equal(lift[3], '乘升降机上行约 30 米', id);
  assert.match(lift[4], /平台不在下层.*井口西侧的拉杆召梯.*平台停稳.*踏上中央踏板/, id);
  assert.match(lift[5], /到达上层后.*沿下一段亮线离开平台/, id);
  assert.match(lift[6], /上层召梯.*井口东侧的拉杆/, id);
}

export function checkPassageTrace(walk, approval, {frames, graces, toolVersion, programVersion}) {
  const movement = movements.get(walk.id);
  const previous = checkSpans(walk, approval, frames, movement, hasMixedRoutes(programVersion, 84));
  const {id, parts, receipt} = walk;
  const crossing = approval.crossMap ?? (approval.parts.length > 1);
  // A continuous walk uses the same source frame for both endpoints.
  // 连续步行段的起终点共用原始坐标系，独立用物品锚点校准。
  let single;
  if (!crossing) {
    const tile = approval.parts[0][0];
    const sample = frames.get(tile)?.[0];
    if (/^m6[01](?:_|$)/.test(tile)) {
      single = {frame: {layer: tile.startsWith('m60') ? 'M00' : 'M10', point: [-7168, 16640]}};
    } else {
      assert(sample, id);
      const {position, pixel, panel} = sample;
      single = {frame: {layer: panel, point: [pixel[0] - position[0], pixel[1] + position[2]]}};
    }
    checkFrame(single.frame, tile, frames, id);
  }
  checkLanding(single ?? parts[0], parts[0].points[0], graces[approval.from], id);
  checkLanding(single ?? parts.at(-1), parts.at(-1).points.at(-1), graces[approval.to], id);
  if (id === coastId) checkCoastalStops(walk);
  if (id === tunnel) checkTunnelStops(walk);
  if (movement) {
    assert.equal(receipt.gaps.length, movement.steps.length, id);
    movement.verifyGuide?.(walk, approval, programVersion);
    if (movement.floors) assert.deepEqual(approval.floors, movement.floors, id);
    else assert(approval.floors.every(f => f === movement.floor), id);
  }
  parallel(receipt.gaps, approval.links, id, (gap, link, label, i) => {
    assert.equal(gap.reason, link.kind, label);
    const end = parts[i].points.at(-1), start = parts[i + 1].points[0];
    assert(Math.abs(start[1] - end[1] - (link.offsetY ?? 0) - link.rise) < .0001, label);
    // The survey pins every coordinate through the route digest. Also check where the overlay rejoins the ground.
    // 复核表用整条路线的摘要锁定每个坐标。这里再核对落脚点与下一段地面的衔接。
    // A jump through a doorway can change frames. Never draw a line between unrelated coordinates.
    // 越过门槛时可能切换坐标系。此时只标出两侧的落脚点，不能直接连线。
    const shifted = approval.offsets?.[i]?.some(value => value !== 0);
    if (movement?.sill === i) {
      assert.deepEqual(approval.offsets[i], movement.steps[i][4], label);
      assert.notDeepEqual(parts[i].frame, parts[i + 1].frame, label);
    }
    if (hasFootholds(toolVersion) && gap.reason === 'stone_steps' && !shifted) {
      assert.deepEqual(parts[i].frame, parts[i + 1].frame, label);
      assert.deepEqual(gap.footholds.at(-1), start, label);
      if (id === 'grace-302197a04d1c68') {
        const ledges = {
          6: [[100.5, -52.79, -169.75], [102.2, -52.9, -169.65]],
          7: [[106.75, -68.97, -177]],
          8: [[124.05, -75.7036, -180.8], [127.15, -84.6347, -179.3]],
        };
        assert.deepEqual(gap.footholds, [...(ledges[i] ?? []), start], label);
      }
      if (id === 'grace-32d6d85f614335') {
        const footholds = {
          4: [[128.45, -336.7935, -77.8158], [125.8987, -351.8121, -73.8828],
            [128.0192, -361.8728, -77.2486], [126.1246, -367.3685, -74.291],
            [127.8414, -367.63, -72.162], [128.0971, -367.568, -72.2725]],
          5: [[119.3343, -383.547, -79.191]],
        };
        assert.deepEqual(gap.footholds, [...(footholds[i] ?? []), start], label);
      }
      if (id === 'grace-98da79042cea22') {
        assert.deepEqual(gap.footholds, [
          [10128.8677, 734.0789, 13943.6711], [10129.49, 727.353, 13940.44], start,
        ], label);
      }
      if (movement === forlorn) {
        assert.deepEqual(gap.footholds, [[-49, 1251.20416, 52.9], [-48.7, 1249.28712, 55.4], start], label);
      }
      if (movement === beachExit) {
        assert.deepEqual(gap.footholds, [[52.5829, -5.6194, -29.9934], [52.0528, -4.549, -31.4499], start], label);
      }
      if (movement?.singleLanding) assert.equal(gap.footholds.length, 1, label);
    } else assert(!Object.hasOwn(gap, 'footholds'), label);
    const offset = approval.offsets?.[i] ?? approval.offset;
    if (movement) {
      if (id === 'grace-302197a04d1c68') {
        const step = walk.guide.steps.find(s => s[0] === i && s.at(-1) === '衔接');
        assert.equal(step[4], gap.detail, label);
      }
      if (id === 'grace-32d6d85f614335') {
        const step = walk.guide.steps.find(s => s[0] === i && s.at(-1) === '衔接');
        assert.equal(step[4], gap.detail, label);
        if (i === 5) assert.match(step[6], /石板已经塌陷.*井沿停下/, label);
      }
      if (id === 'grace-98da79042cea22') {
        const step = walk.guide.steps.find(s => s[0] === i && s.at(-1) === '衔接');
        assert.equal(step[4], gap.detail, label);
        if (i === 2) {
          assert.match(step[5], /两层岩台.*直落地面会坠亡/, label);
          assert.match(step[6], /看不到两层岩台.*停在城垛/, label);
        }
      }
      if (id === 'grace-0a23e785105a6f') {
        assert.deepEqual(gap.footholds, [[10354.5021, 803.5928, 13854.2739], start], label);
        const step = walk.guide.steps.find(s => s[0] === i && s.at(-1) === '衔接');
        assert.equal(step[4], gap.detail, label);
        assert.doesNotMatch(step[4], /助跑|冲刺/, label);
        assert.match(step[5], /分两次跳下.*无法沿原路爬回/, label);
        assert.match(step[6], /看不清.*窄岩台.*停在崖边/, label);
        assert(walk.guide.steps.some(s => s[0] === 0 && /联机雾墙.*单人状态/.test(s[5])), label);
      }
      if (id === 'grace-a2c2c02f23261a') {
        assert.deepEqual(gap.footholds, [[10314.5291, 844.0451, 14048.111], start], label);
        const step = walk.guide.steps.find(s => s[0] === i && s.at(-1) === '衔接');
        assert.equal(step[4], gap.detail, label);
        assert.match(step[5], /22\.6 米.*直接跳下会坠亡/, label);
        assert.match(step[6], /看不清中间的岩台.*停在崖顶/, label);
        assert(walk.guide.steps.some(s => s[0] === 1 && /联机雾墙.*结束多人联机/.test(s[5])), label);
      }
      const hint = movement.steps[i][3];
      if (hint || movement.singleLanding || movement === forlorn || movement === beachExit) {
        const transfer = walk.guide.steps.find(step => step[0] === i && step.at(-1) === '衔接');
        if (hint) assert.match(transfer[4], hint, label);
        else assert.equal(transfer[4], gap.detail, label);
        if (movement === beachExit && i === 0) {
          assert.match(transfer[3], /分两次跳/, label);
          assert.match(transfer[6], /滑回坡底.*回到亮线尽头.*中间石阶/, label);
        }
        if (id === tunnel && i === 0) {
          assert.match(transfer[5], /下层出口朝南.*树根/, label);
          assert.match(transfer[6], /没有平台.*拉动拉杆/, label);
        }
        if (movement.belurat) {
          assert.equal(transfer[4], gap.detail, label);
          if (link.kind === 'map_edge') {
            const entering = link.offsetY < 0;
            assert.equal(transfer[3], entering ? '推开塔之镇正门' : '走出塔之镇', label);
            assert.match(transfer[5], entering ? /穿过门洞.*上楼/ : /出门.*长阶下行/, label);
          } else assert.equal(transfer[3], link.rise > 0 ? '跳上台阶' : '跳下台阶', label);
        }
      }
      if (link.kind === 'encounter_gate') {
        // Nokron records the gate event separately from the victory flag used by the planner.
        // 诺克隆的雾门事件编号与规划器核验的胜利旗标不同。
        if (id === 'grace-3fcfa9d8593b75') assert.deepEqual(gap.mechanism, {kind: 'nokronFog', flag: 12022855}, label);
        else if (id === 'grace-42bd89eb900728') assert.deepEqual(gap.mechanism, {kind: 'dragonPitFog'}, label);
        else if (id === 'grace-25f5074b715623' || id === 'grace-ca49b071e8892d') {
          assert.deepEqual(gap.mechanism, {kind: 'sanctumGate'}, label);
        }
        else assert.equal(gap.mechanism?.kind, movement.encounter ?? 'gate', label);
      }
      if (id === 'grace-88fc42c297429f' || id === 'grace-1b2f29d7b9c660') {
        const [, , , action, cue, exit] = walk.guide.steps.find(step => step[0] === i && step.at(-1) === '衔接');
        const up = link.rise > 0;
        if (link.kind === 'ladder') {
          assert.match(cue, up ? /梯脚.*东南.*攀爬提示.*向上爬约 3 米/ : /梯顶.*西北.*攀爬提示.*向下爬约 3 米/, label);
        } else {
          assert.equal(action, up ? '乘升降机上行约 9 米' : '乘升降机下行约 9 米', label);
          assert.match(cue, up ? /南侧.*拉杆.*停稳.*踏板/ : /北侧.*拉杆.*停稳.*踏板/, label);
          assert.match(exit, up ? /上层.*东偏北/ : /下层.*西偏南/, label);
        }
      }
      if (link.kind === 'event_lift') {
        // The survey describes the call lever. The player step specifies which landing to leave.
        // 接缝记录给出召梯位置，行程步骤写明上下行方向和离开平台的方向。
        const transfer = walk.guide.steps.filter(step => step[0] === i && step.at(-1) === '衔接');
        assert.equal(transfer.length, 1, label);
        const [, , , action, cue, exit] = transfer[0];
        if (movement.guestCage) {
          assert.equal(i, 1, label);
          assert.equal(gap.mechanism?.kind, 'guestCage', label);
          const up = link.rise > 0;
          assert.equal(action, up ? '乘上行的升降笼去教堂' : '乘双笼升降机下行', label);
          assert.equal(cue, gap.detail, label);
          assert.match(exit, up ? /上层.*石阶.*教堂/ : /沿石阶下行.*长梯.*熔岩会持续造成伤害/, label);
          if (!up) {
            const door = walk.guide.steps.find(step => step[0] === 3);
            assert.match(door[4], /沿露台.*已经打开的门进入迎宾厅/, label);
          }
        } else if (movement.lifts) {
          const [title, landing, boarding, kind = 'lift'] = movement.lifts[i];
          assert.equal(gap.mechanism?.kind, kind, label);
          assert.equal(action, title, label);
          assert.match(exit, landing, label);
          if (boarding) {
            assert.equal(cue, gap.detail, label);
            assert.match(transfer[0][6], boarding, label);
          }
          if (movement.ensis) {
            assert.match(cue, /平台停稳.*向前短跳.*中央踏板/, label);
            const {steps, labels} = walk.guide;
            assert.match(steps[0][4], /确认.*检查站.*铁闸.*教堂.*门已经打开/, label);
            const expected = ['检查站铁闸', '教堂侧门', '升降机下层', '升降机上层'];
            assert.deepEqual(labels.filter(name => expected.includes(name)), link.rise > 0 ? expected : expected.reverse(), label);
            const iron = steps[labels.indexOf('检查站铁闸')];
            assert.match(iron[6], link.rise > 0 ? /窄巷.*地洞.*护城河.*梯子.*机关/ : /门旁房间.*机关/, label);
          }
        } else if (movement.rampart) {
          assert.equal(gap.mechanism?.kind, 'lift', label);
          const up = link.rise > 0;
          assert.equal(action, `乘升降机${up ? '上' : '下'}行约 ${movement.rampart} 米`, label);
          if (movement.rampart === 60) assert.match(exit, up ? /上层.*西南.*短跳/ : /下层.*东北.*短跳/, label);
          else assert.match(exit, up ? /上层.*东侧.*大厅/ : /下层.*面向西.*短跳/, label);
        } else if (movement.plaza) {
          assert.equal(gap.mechanism?.kind, 'lift', label);
          assert.equal(action, link.rise > 0 ? '乘升降机上行约 80 米' : '乘升降机下行约 80 米', label);
          assert.match(exit, link.rise > 0 ? /上层.*东北/ : /下层.*西南/, label);
        } else if (movement.church) {
          assert.equal(gap.mechanism?.kind, 'lift', label);
          assert.equal(action, '乘升降机前往保藏库', label);
          assert.equal(cue, gap.detail, label);
          assert.match(exit, /到顶.*西偏北.*上层.*保藏库/, label);
        } else if (movement.tower !== undefined) {
          checkBridgeLift(gap, movement.tower === i, link.rise > 0, action, cue, exit, label);
        } else {
          assert.equal(gap.mechanism?.kind, 'lift', label);
          assert.equal(action, link.rise > 0 ? '乘升降机上行约 20 米' : '乘升降机下行约 20 米', label);
          assert.match(cue, /西北侧.*拉杆.*停稳.*踏板/, label);
          assert.match(exit, link.rise > 0 ? /上层.*西南/ : /下层.*东北/, label);
        }
      }
      return checkPassageStep(id, i, link, gap.detail, end, start);
    }
    if (approval.bank) return checkBank(approval.bank, link, gap.detail, end, start);
    const floor = approval.floors?.[i];
    if (id === coastId && i < coast.length) {
      assert.equal(floor, 'm31_15_00_00', label);
      assert.equal(approval.floors[i + 1], floor, label);
      if (link.kind === 'encounter_gate') assert.equal(gap.mechanism?.kind, 'coastalFog', label);
      return checkPassageStep(id, i, link, gap.detail, end, start);
    }
    if (link.kind === 'stone_steps' && movements.has(floor)) {
      assert.equal(approval.floors[i + 1], floor, label);
      return checkPassageStep(floor, 0, link, gap.detail, end, start);
    }
    if (link.kind === 'native_transfer') {
      const span = Math.hypot(start[0] - end[0], start[2] - end[2]);
      if (approval.horizontal !== undefined) assert(Math.abs(span - approval.horizontal) <= .005, label);
      else {
        assert(link.rise !== 0 && !link.reverse && span > 0, label);
        // The Azur approach includes one measured upward hop.
        // 亚兹勒的接近路线含一处实测向上跳跃。
        if (link.rise > 0) {
          assert.equal(id, 'grace-6262269c99231a', label);
          assert.equal(link.rise, 0.8006, label);
          assert(Math.abs(span - 2.3273) < .001, label);
        }
      }
      assert.match(gap.detail, /跳/, label);
    } else if (link.kind === 'ladder') {
      assert.match(gap.detail, link.rise > 0 ? /梯子向上/ : /梯子向下/, label);
      assert(Math.abs(link.rise) > 0 && Math.abs(Math.hypot(start[0] - end[0], start[2] - end[2]) - 1) < .0001, label);
    } else if (link.kind === 'event_lift') {
      // The Dynasty platform has opposite waiting ledges. Its signed movement is pinned in the survey.
      // 王朝升降台的等候点分处两侧。复核表已逐轴核对有方向的位移。
      const span = Math.hypot(start[0] - end[0], start[2] - end[2]);
      if (gap.mechanism?.kind === 'medallionLift') {
        assert.match(gap.detail, /高举符节.*洛德符节/, label);
        assert.equal(link.rise, link.rise > 0 ? 498.1297 : -498.2416, label);
        assert(span < .3, label);
      } else if (gap.mechanism?.kind === 'towerPlatform') {
        assert.match(gap.detail, /踏板.*平台.*开关/, label);
        // Check each platform against its own surveyed pressure plates.
        // 按本塔实测的踏板位置核对两层的间距和高差。
        if (floor === 'm34_12_00_00') {
          assert.equal(approval.floors[i + 1], floor, label);
          assert.equal(Math.abs(link.rise), 288.9057, label);
          assert(Math.abs(span - 18.7043) < .001, label);
        } else if (floor === 'm34_14_00_00') {
          assert.equal(approval.floors[i + 1], floor, label);
          assert.equal(Math.abs(link.rise), 288.8151, label);
          assert(Math.abs(span - 18.7043) < .001, label);
        } else {
          assert.equal(Math.abs(link.rise), 288.8092, label);
          assert(Math.abs(span - 18.421) < .001, label);
        }
      } else if (gap.mechanism?.kind === 'towerLift') {
        // The East Altus tower lift crosses two map frames.
        // 东亚坛神授塔升降机跨两张地图，按登记的高差和基准差核对。
        assert.match(gap.detail, /拉杆.*踏板/, label);
        assert.equal(Math.abs(link.rise), 111.9799, label);
        assert.equal(Math.abs(link.offsetY), 1085.5, label);
      } else if (gap.mechanism?.kind === 'divineBridge') {
        // Each direction has its own boarding point and instructions for the same platform.
        // 同一座升降台上下行共用两处落脚点。按方向核对登梯位置、站位和离梯提示。
        const down = id === bridgeDown;
        assert(down || id === bridgeUp, label);
        assert.deepEqual(approval.floors, ['m11_00_00_00', 'm11_00_00_00'], label);
        assert.deepEqual(approval.links, [
          {kind: 'event_lift', forward: true, reverse: false, meters: 0, rise: down ? -55.7662 : 55.7662},
        ], label);
        assert.deepEqual(down ? [start, end] : [end, start],
          [[-353.0462, -34.0077, -252.3971], [-372.0988, 21.7585, -263.3971]], label);
        assert(Math.abs(span - 22) < .0001, label);
        const [, , , title, cue, exit, recall] = walk.guide.steps.find(step => step.at(-1) === '衔接');
        assert.equal(cue, gap.detail, label);
        assert.equal(title, down ? '搭升降机回城寨一楼' : '搭升降机去神授桥', label);
        if (down) {
          assert.match(cue, /东北.*停稳.*跳上去.*左侧.*拉杆背后.*西南.*扳动拉杆.*降到底.*东北.*下层石廊/, label);
          assert.match(exit, /城寨大厅.*两道门/, label);
          assert.match(recall, /上层.*呼梯.*无法使用.*城寨一楼.*上来/, label);
        } else {
          assert.match(cue, /西南.*停稳.*跳上去.*扳动拉杆.*升到顶.*西南.*上层石廊/, label);
          assert.match(exit, /上层石廊.*上坡.*神授桥/, label);
          assert.match(recall, /拉杆.*下层/, label);
        }
      } else if (gap.mechanism?.kind === 'lift' && ['m11_05_00_00', 'm35_00_00_00'].includes(floor)) {
        // Both directions stop in front of the levers. No walking line crosses the shaft.
        // 上下行都在拉杆前停步，步行线不穿越井筒。
        const ash = floor === 'm11_05_00_00';
        assert.equal(approval.floors[i + 1], floor, label);
        const distance = link.rise > 0 ? 4 : (ash ? 7 : 5);
        assert.equal(gap.detail, '升降机离这里约 ' + distance + ' 米。平台不在本层时，请先拉动旁边的拉杆。', label);
        assert.equal(Math.abs(link.rise), ash ? 22.487 : 25.1341, label);
        assert(Math.abs(span - (ash ? 10.7864 : 9.1143)) < .0001, label);
      } else if (gap.mechanism?.kind === 'lift' && ['m32_05_00_00', 'm32_11_00_00'].includes(floor)) {
        // Both mines use separate call levers at the upper and lower landings.
        // 两座坑道分别核对上下层拉杆之间的落差和水平距离。
        const altus = floor === 'm32_05_00_00';
        assert.equal(approval.floors[i + 1], floor, label);
        assert.equal(gap.detail, '升降机离这里约 ' + (link.rise > 0 ? 5 : 6) + ' 米。平台不在本层时，请先拉动旁边的拉杆。', label);
        assert.equal(Math.abs(link.rise), altus ? 36.1541 : 36.1383, label);
        assert(Math.abs(span - (altus ? 10.8295 : 10.8528)) < .0001, label);
      } else if (gap.mechanism?.kind === 'lift') {
        // The shaded castle lift uses a lever and a central pressure plate.
        // 日荫城升降机由井口拉杆呼梯、平台中央机关启动。
        assert.match(gap.detail, /拉杆.*机关/, label);
        assert.equal(Math.abs(link.rise), 20.0236, label);
        assert(Math.abs(span - 8.4122) < .005, label);
      } else {
        assert.equal(gap.mechanism?.kind, 'dynasty', label);
        assert.match(gap.detail, /拉杆.*踏板/, label);
        assert.equal(Math.abs(link.rise), 52.2408, label);
        assert(Math.abs(span - 19.09) < .005, label);
      }
    } else if (link.kind === 'encounter_gate' || link.kind === 'switch_door') {
      const span = Math.hypot(start[0] - end[0], start[2] - end[2]);
      const mechanism = gap.mechanism?.kind;
      if (mechanism === 'questSeal') {
        assert.equal(link.kind, 'switch_door', label);
        assert.match(gap.detail, /菈妮魔法师塔.*封印.*解除/, label);
        assert(Math.abs(span - .0852) < .001, label);
        return;
      }
      assert.match(gap.detail, link.kind === 'switch_door' ? /门/ : /战场|雾墙/, label);
      if (mechanism === 'doubleDoor') {
        assert.equal(link.kind, 'switch_door', label);
        if (floor === 'm34_12_00_00') {
          assert.equal(approval.floors[i + 1], floor, label);
          assert.equal(gap.mechanism.flag, 34128540, label);
          assert.match(gap.detail, /西亚坛神授塔.*双扇石门/, label);
        } else if (floor === 'm34_14_00_00') {
          assert.equal(approval.floors[i + 1], floor, label);
          assert.equal(gap.mechanism.flag, 34148570, label);
          assert.match(gap.detail, /东亚坛神授塔.*双扇石门/, label);
        } else {
          assert.equal(gap.mechanism.flag, 34118540, label);
          assert.match(gap.detail, /利耶尼亚神授塔.*双扇石门/, label);
        }
        assert(Math.abs(span - 7.5) < .001, label);
      } else if (link.kind === 'encounter_gate' && receipt.gaps.some(g => g.mechanism?.kind === 'dynasty')) {
        assert.match(gap.detail, /蒙格/, label);
        assert(Math.abs(span - 2.05) < .005, label);
      } else if (link.kind === 'encounter_gate' && mechanism === 'gate' && span > 2) {
        // The batch digest pins each movement. Check the wide arch and arena independently.
        // 每段位移已经过整批摘要核对。此处分别复核宽门洞与战场边界。
        if (gap.detail.includes('城主大厅')) {
          assert.match(gap.detail, /雾墙已消失/, label);
          assert(Math.abs(span - 3.0167) < .001, label);
        } else if (gap.detail.includes('贝勒')) {
          assert.match(gap.detail, /贝勒.*雾墙已消失/, label);
          assert(Math.abs(span - Math.hypot(1.1732, 1.7385)) < .0001, label);
        } else if (gap.detail.includes('罗蕾塔')) assert(Math.abs(span - 2.0968) < .001, label);
        else {
          assert.match(gap.detail, /穿过没有雾墙的门洞/, label);
          assert(Math.abs(span - 2.0351) < .001, label);
        }
      } else assert(span <= 2, label);
    } else if (offset) {
      const [x, y, z] = offset;
      assert.equal(y, link.offsetY ?? 0, label);
      const span = approval.spans?.[i];
      if (span) {
        const delta = start.map((n, axis) => Math.round((n - end[axis] - offset[axis]) * 10000));
        assert.deepEqual(delta, span, label);
      } else assert(Math.hypot(start[0] - end[0] - x, start[2] - end[2] - z) < .1, label);
    } else if (!link.offsetY) {
      const limit = link.kind === 'map_edge' ? .1 : .3;
      if (link.kind === 'map_edge' && Math.hypot(start[0] - end[0], start[2] - end[2]) >= limit) {
        const delta = start.map((n, axis) => Math.round((n - end[axis]) * 10000));
        const seam = surveyedSeams.get(id);
        if (seam) {
          assert.match(gap.detail, /交界处/, label);
          assert.deepEqual(delta, seam, label);
        } else {
          assert(approval.floors && gap.detail.includes('坡'), label);
          assert.deepEqual(delta, gap.detail.includes('上坡') ? [312, 58, 952] : [-312, -58, -952], label);
        }
        return;
      }
      assert(Math.hypot(start[0] - end[0], start[2] - end[2]) < limit, label);
    }
  });
  return previous;
}

// The original walks and crater alternatives have a single span. They need no transfer evidence.
// 原始路线和陨石坑替代路线都只有一段实线，直接按路点复算高差。
export function reliefReview(book, programVersion) {
  const pending = new Map(Object.entries(book.routes).map(([id, route]) => [id, route[3]]));
  for (const [base, [id, , relief]] of Object.entries(book.crater)) {
    assert(pending.has(base) && !pending.has(id), id);
    pending.set(id, relief);
  }
  const changes = [];
  const routes = pending.size, variants = Object.keys(book.crater).length;
  function add(walk, previous) {
    const {id} = walk;
    if (!pending.has(id)) return;
    const registered = pending.get(id);
    pending.delete(id);
    if (previous === undefined) checkWalkRelief(walk, [], registered);
    else {
      assert.equal(walk.guide.relief, registered, id);
      if (id !== templeDescent && previous !== registered) changes.push([id, previous, registered]);
    }
  }
  async function verify() {
    assert.equal(pending.size, 0, 'Missing elevation: ' + pending.keys().next().value);
    const expected = surveys[programVersion]?.elevations ?? templeSurvey.elevations;
    assert.deepEqual([routes, variants, changes.length], [expected, 73, 175], 'walk elevations');
    assert.equal(await digest(Buffer.from(JSON.stringify(changes.sort()))),
      'bf83b0fd0a4c33a9dbd548a31e5533ffdae8c13c46e2637d67fbf57ee64bb0c2', 'revised elevations');
    return {routes, variants, corrected: changes.length};
  }
  return {add, verify};
}

// In the full reference, map instructions 26 and 27 bind the two actors to the same flag.
// 完整资料中，地图初始化指令 26 和 27 将雕像与雾门绑定到同一标记。
function catacombGaps(gaps) {
  const statue = gaps[2].mechanism, fog = gaps[3].mechanism;
  assert.deepEqual([statue.entity, statue.stage, statue.kind, statue.stoneswordKeys],
    [30071570, 'statue', 'wyndhamStatue', 1]);
  assert.deepEqual([fog.entity, fog.stage, fog.kind, fog.stoneswordKeys],
    [30071573, 'seal', 'wyndhamSeal', undefined]);
  for (const actor of [statue, fog]) {
    assert.equal(actor.events, '2bb4ce1602386096611920c2b407cac09e08d39b75ab5681e2cf5666ea2f9fa6');
    if (Object.hasOwn(actor, 'flag')) assert.equal(actor.flag, 30070570);
  }
  return gaps.map((gap, i) => i === 2 || i === 3 ?
    {...gap, mechanism: {...gap.mechanism, flag: 30070570}} : gap);
}

// The signed comparison covers the text. Independently check which step could change and recalculate the distance.
// 摘要覆盖全部文字。这里再核对可改动的步骤，并从原始坐标重算里程。
function recordedGuide(value, source, review, frames) {
  const {id, parts, guide} = source;
  const steps = guide.steps.slice();
  let count = 0;
  const spans = parts.map(({points}, i) => {
    if (points.length === 2 && isDeepStrictEqual(points[0], points[1])) {
      const [before, next] = stationarySteps(source, i, id);
      const [after] = stationarySteps(value, i, id);
      const index = steps.indexOf(before);
      assert.equal(steps[index + 1], next, id);
      assert.equal(before.length, 7, id);
      assert.deepEqual(after.slice(0, 3), before.slice(0, 3), id);
      assert.equal(after.length, 7, id);
      assert(after.slice(3).every(word => typeof word === 'string' && word.trim()), id);
      assert.match(after[3], /站稳|停稳/, id);
      steps[index] = after;
      count++;
    }
    return [null, points.length, guide.steps.filter(step => step[0] === i).length];
  });
  assert.equal(count, review.stops, id);
  assert.equal(guide.length, review.meters + count, id);
  checkSpans(value, {from: review.origin, meters: review.meters, relief: guide.relief, parts: spans, crossMap: false}, frames);
  return {...guide, length: review.meters, steps};
}

// The last measured step can already be on the next ground segment. Match the whole overlap.
// 测量记录有时会包含下一段地面的起步。重合部分必须与地面轨迹逐点一致。
function checkFootholds(gap, original, before, after, label) {
  assert.equal(gap.reason, 'stone_steps', label);
  assert.deepEqual(before.frame, after.frame, label);
  const {departure, legs} = original.stones;
  assert.deepEqual(departure, before.points.at(-1), label);
  assert(Array.isArray(legs) && legs.length, label);
  const points = legs.map(({point}) => point);
  const landing = points.findIndex(point => isDeepStrictEqual(point, after.points[0]));
  assert(landing >= 0, label);
  assert.deepEqual(points.slice(landing), after.points.slice(0, points.length - landing), label);
  assert.deepEqual(gap.footholds, points.slice(0, landing + 1), label);
  for (const [i, point] of points.entries()) {
    assert(Array.isArray(point) && point.length === 3 && point.every(Number.isFinite), label);
    assert.notDeepEqual(point, i ? points[i - 1] : departure, label);
  }
}

// Keep every archived point except the first step at the two surveyed departures.
// 谒见之路的两条取物路线只校准第一步，其余各点仍须与原始记录逐一相符。
const audienceDepartures = new Set(['walk-93996d9478d55f', 'walk-c16baf6cc96732']);

function departure(part, source, version) {
  if (!hasMixedRoutes(version, 80) || !audienceDepartures.has(source.id)) return part;
  assert.equal(source.origin, 'grace_volcano_manor_main_audience_pathway');
  assert.deepEqual(part.points[0], [97.72, -432.90863, -11.753], source.id);
  return {...part, points: [[97.94, -432.90968, -11.753], ...part.points.slice(1)]};
}

// The first ledge spans twenty centimetres. Preserve both landings and the next downward step.
// 第一处岩台上的路线只有二十厘米，须保留两端的站位和下一级岩台的方向。
function ledgeGuide(source, pickup) {
  const {id, parts} = source;
  assert.equal(source.origin, 'grace_altus_plateau_main_perfumer_s_grotto', id);
  assert.deepEqual(parts[3].points, [[19.1861, 820.2198, 79.544], [19.1236, 820.198, 79.7321]], id);
  const length = parts.reduce((sum, part) => sum + spanMeters(part.points), 0);
  assert(length === pickup.meters && source.guide.length === length + 1, id);
  const steps = source.guide.steps.slice();
  const index = steps.findIndex(s => s[0] === 3 && s[1] === 0);
  assert(index > 0 && steps[index][4] === '从新起点出发，沿亮线走约 1 米。', id);
  assert.equal(steps[index - 1][3], '朝北下到第一处岩台', id);
  assert.equal(steps[index + 1][3], '下到北侧第二处岩台', id);
  steps[index] = [...steps[index]];
  steps[index][4] = '在第一处岩台上向北挪约 20 厘米，站稳后再下到第二处岩台。';
  return {...source.guide, length, steps};
}

export function checkTrace(value, source, {frames, toolVersion, programVersion} = {}, pickup) {
  const key = source.id;
  assert(source.guide.steps.length && !source.receipt.approachOnly, key);
  // The reviewed bytes and proof have already been matched to this exact source file.
  // 这条路线的新版文件和接续凭据已经与对应的原件逐项核对。
  if (pickup?.arcade) {
    fields(value, source, ['version', 'id', 'origin'], key, ['schema', 'parts', 'guide', 'receipt', 'retrace']);
    checkSpans(value, checkArcade(value, source, pickup), frames);
    return {arcades: 1};
  }
  if (pickup?.measuredFloor) {
    fields(value, source, ['schema', 'version', 'id', 'origin'], key, ['parts', 'guide', 'receipt']);
    fields(value.receipt, source.receipt, ['start', 'end'], key + '.receipt', ['gaps']);
    checkSpans(value, checkMeasuredFloor(value, source, pickup), frames);
    return {measuredFloors: 1};
  }
  if (pickup?.moat) {
    fields(value, source, ['schema', 'version', 'id'], key, ['origin', 'parts', 'guide', 'receipt']);
    checkSpans(value, checkMoatTrace(value, source, pickup), frames, undefined, true);
    return {moatBranches: 1};
  }
  if (pickup?.priorOrigin) {
    // A single uninterrupted walk replaces the old sequence of drops.
    // 原先连续落下的分段路线改为一段连续地面，按对应的两种格式分别核对。
    assert.equal(source.schema, 2, key);
    assert.equal(value.schema, 1, key);
    fields(value, source, ['version', 'id'], key, ['schema', 'origin', 'parts', 'guide', 'receipt', 'retrace']);
    checkSpans(value, checkGroundTrace(value, source, pickup), frames);
    return {groundApproaches: 1};
  }
  if (pickup?.branch) {
    const nested = ['parts', 'guide', 'receipt'];
    if (key === outletRoute && surveys[programVersion]?.pipeOutlet) {
      checkSpans(value.outlet.trace, checkPipeOutlet(value, pickup.proof), frames);
      nested.push('outlet');
    }
    fields(value, source, ['schema', 'version', 'id', 'origin'], key, nested);
    fields(value.receipt, source.receipt, ['start', 'end'], key + '.receipt', ['gaps']);
    checkSpans(value, checkBranch(value, source, pickup), frames);
    return {branches: 1};
  }
  if (pickup?.liftStop || pickup?.stairDescent) {
    fields(value, source, ['schema', 'version', 'id', 'origin'], key, ['parts', 'guide', 'receipt']);
    fields(value.receipt, source.receipt, ['start', 'end'], key + '.receipt', ['gaps']);
    const inspect = pickup.stairDescent ? checkStairTrace : checkStopTrace;
    checkSpans(value, inspect(value, source, pickup), frames);
    return pickup.stairDescent ? {stairDescents: 1} : {liftStops: 1};
  }
  if (pickup?.detour) {
    fields(value, source, ['schema', 'version', 'id', 'origin'], key, ['parts', 'guide', 'receipt']);
    fields(value.receipt, source.receipt, ['start', 'end'], key + '.receipt', ['gaps']);
    checkSpans(value, checkDetour(value, source, pickup), frames);
    return {detours: 1};
  }
  if (pickup?.shortLedge) source = {...source, guide: ledgeGuide(source, pickup)};
  if (pickup?.preserved) assert.equal(source.guide.length, pickup.meters, key);
  const landing = pickup && !pickup.stops && !pickup.preserved && checkPickupLanding(value, source, pickup);
  if (landing) checkSpans(value, landing.approved, frames);
  const parts = source.returnParts?.length ? ['parts', 'returnParts'] : ['parts'];
  const nested = [...parts, 'guide', 'receipt'];
  const exitSurvey = surveys[programVersion];
  if ((key === mineRoute && exitSurvey?.mineOutlet) || (key === cryptRoute && exitSurvey?.cryptOutlet)) {
    const approved = checkMineOutlet(value, pickup.proof, exitSurvey.cryptOutlet);
    checkSpans(value.outlet.trace, approved, frames);
    nested.push('outlet');
  }
  if (source.retrace) nested.push('retrace');
  fields(value, source, ['schema', 'version', 'id', 'origin'], key, nested);
  for (const name of parts) {
    const cross = frames && source.receipt.crossMap && name === 'parts';
    parallel(value[name], source[name], key + '.' + name, (a, b, label, i) => {
      if (landing) checkUniqueKeys(Object.keys(a), ['points'], label);
      else {
        const expected = name === 'parts' && i === 0 ? departure(b, source, programVersion) : b;
        fields(a, expected, ['points'], label, cross ? ['frame'] : []);
      }
      if (cross) checkFrame(a.frame, source.receipt.partMaps[i], frames, label);
    });
  }
  const guideKeys = ['steps', 'labels', 'levels', 'length', 'relief'];
  if (landing) checkUniqueKeys(Object.keys(value.guide), guideKeys, key + '.guide');
  else {
    const expected = pickup?.stops ? recordedGuide(value, source, pickup, frames) : source.guide;
    fields(value.guide, expected, guideKeys, key + '.guide');
  }
  if (source.retrace && !pickup?.rerouted) fields(value.retrace, source.retrace, ['steps', 'labels', 'length'], key + '.retrace');

  const receipt = source.receipt;
  const stop = receipt.bridgeStop;
  fields(value.receipt, receipt, ['start', 'end', 'crossMap'], key + '.receipt', stop ? ['gaps', 'bridgeStop'] : ['gaps']);
  if (stop) fields(value.receipt.bridgeStop, stop, ['grace'], key + '.bridgeStop');
  const gaps = landing?.gaps ?? (hasWyndhamSeal(toolVersion) && key === 'walk-60c5cd005a7a20' ?
    catacombGaps(receipt.gaps) : receipt.gaps ?? []);
  parallel(value.receipt.gaps, gaps, key + '.gaps', (a, b, label, i) => {
    const expected = b.mechanism ? ['mechanism'] : [];
    if (hasFootholds(toolVersion) && b.stones && !b.frameOffset?.some(Boolean) &&
        isDeepStrictEqual(value.parts[i].frame, value.parts[i + 1].frame)) {
      expected.push('footholds');
      checkFootholds(a, b, value.parts[i], value.parts[i + 1], label);
    }
    fields(a, b, ['reason', 'detail'], label, expected);
    if (!b.mechanism) return;
    if (frames && b.mechanism.kind === 'towerLift') {
      return checkTowerProjection(a.mechanism, b.mechanism, receipt.partMaps.slice(i, i + 2), toolVersion, label);
    }
    fields(a.mechanism, b.mechanism, ['kind', 'flag', 'stoneswordKeys'], label + '.mechanism');
  });
  return pickup?.preserved ? {preserved: 1} : landing?.counts;
}

function requireRoute(routes, id, origin) {
  assert(id && origin, 'Missing route or origin');
  if (routes.has(id)) assert.equal(routes.get(id), origin, id);
  routes.set(id, origin);
}

// Alternate walks must name the original walk for this exact direction.
// 同向备选步道必须指向这对起终点原先登记的步道。
function checkAlternatives({pairs, routes, alternatives}) {
  for (const [id, primary] of Object.entries(alternatives ?? {})) {
    assert(Object.hasOwn(routes, id) && Object.hasOwn(routes, primary), id);
    const [from, to] = routes[id];
    assert.notEqual(id, primary, id);
    assert.equal(pairs[from]?.[to], primary, id);
    assert.deepEqual(routes[primary].slice(0, 2), [from, to], id);
  }
}

export function checkGraces(routes, book) {
  const directed = new Set();
  for (const [origin, stops] of Object.entries(book.pairs)) {
    for (const [end, id] of Object.entries(stops)) {
      assert(!directed.has(id), id);
      assert.deepEqual(book.routes[id].slice(0, 2), [origin, end], id);
      requireRoute(routes, id, origin);
      directed.add(id);
    }
  }
  checkAlternatives(book);
  for (const id of Object.keys(book.alternatives ?? {})) {
    assert(!directed.has(id), id);
    requireRoute(routes, id, book.routes[id][0]);
    directed.add(id);
  }
  checkUniqueKeys(directed, Object.keys(book.routes), 'grace walk');
  // The crater switches the whole walk. It never supplies an independent reverse or junction proof.
  // 陨石坑出现时需要整段换路。变体没有独立的返程或中途接续证据。
  const variants = new Set();
  for (const [normal, [id]] of Object.entries(book.crater)) {
    assert(directed.has(normal) && !routes.has(id), id);
    requireRoute(routes, id, routes.get(normal));
    variants.add(id);
  }
  return variants;
}

function checkSources(current, old, catalog, routes, filtered) {
  fields(current, old, ['snapshotId', 'rulesVersion'], 'player-sources', ['sources', 'sites', 'sameAction']);
  const sources = new Map(catalog.sources.map(s => [s.sourceId, s]));
  const sites = new Set();
  assert.equal(sources.size, catalog.sources.length, 'Duplicate catalog source');
  checkUniqueKeys(Object.keys(current.sources), sources.keys(), 'source');
  for (const [id, source] of sources) {
    const before = old.sources[id];
    const now = current.sources[id];
    // Preserve old save ambiguity without disclosing the omitted location identifiers.
    // 旧存档须保留地点歧义，公开包只标记缺项，不暴露被排除的地点编号。
    const accepted = new Set(source.sites.map(site => site.siteId));
    const kept = filtered ? before.sites.filter(site => accepted.has(site)) : before.sites;
    const expected = kept.length === before.sites.length ? {sites: kept} : {sites: kept, incomplete: true};
    fields(now, expected, Object.keys(expected), id, ['rewards']);
    const rewards = before.rewards.filter(row => source.items.includes(row.item));
    parallel(now.rewards, rewards, id + '.rewards', (a, b, label) => fields(a, b, ['item'], label));
    assert.deepEqual(new Set(now.rewards.map(row => row.item)), new Set(source.items), id);
    for (const site of source.sites) {
      const name = site.siteId;
      if (!sites.has(name)) fields(current.sites[name], old.sites[name], ['panel'], name);
      sites.add(name);
      const {routeId, origin, level} = site.access;
      if (routeId) requireRoute(routes, routeId, origin);
      else assert.equal(level, 'here', name);
    }
  }
  checkUniqueKeys(Object.keys(current.sites), sites, 'site');
  const aliases = new Set();
  for (const [item, oldMap] of Object.entries(old.sameAction)) {
    const keys = Object.keys(oldMap).filter(k => sources.get(oldMap[k])?.items.includes(item));
    if (!keys.length) continue;
    fields(current.sameAction[item], oldMap, keys, item);
    aliases.add(item);
  }
  checkUniqueKeys(Object.keys(current.sameAction), aliases, 'alias');
  return {sources: sources.size, sites: sites.size, aliases: aliases.size};
}

// Compare against the full edition before adding inter-grace links to the route set.
// 在加入赐福之间的路线之前，先按完整包核对每个领取点的出发条件。
async function checkDeparture(current, baseline, routes, sources) {
  const index = await baseline.registry('walk-index');
  const expected = Object.keys(index.notices).filter(id => routes.has(id));
  fields(current.notices, index.notices, expected, 'departure');
  const keys = ['notices'];
  if (current.equipment === undefined && current.siteRequirements === undefined) return keys;
  const ground = Object.entries(sources.sites).filter(([, s]) => s.role === 'destination' &&
    s.map === 'm61_54_39_00' && /^c5590_90(?:2[1-9]|3[0-4])$/.test(s.part));
  checkUniqueKeys(Object.keys(current.siteRequirements), ground.map(([id]) => id), 'ground actors');
  for (const [id] of ground) assert.match(current.siteRequirements[id], /瑟涅桑克斯.*击败.*休息/u);
  const rows = Object.keys(current.equipment).sort().map(id => {
    assert(routes.has(id), id);
    const held = index.doorKeys[id] ?? [];
    const entries = current.equipment[id];
    assert.deepEqual(entries.filter(e => !e.hint).map(e => e.itemId), held, id);
    return [id, entries.map(e => {
      const hold = held.includes(e.itemId);
      checkUniqueKeys(Object.keys(e), hold ? ['itemId', 'quantity'] : ['itemId', 'quantity', 'hint'], id);
      if (!hold) assert(typeof e.hint === 'string' && e.hint.trim(), id);
      return [e.itemId, e.quantity];
    })];
  });
  // The original navigation module produced this list of route, equipment and quantity triples.
  // 摘要取自旧版导航模块逐条给出的路线、装备和数量，检查器不重写门禁规则。
  assert.equal(await digest(Buffer.from(JSON.stringify(rows))),
    'f44b81a71706c7f6906aa3d0e73965211942544c9d88ee2021e3995efdf7f7c2', 'equipment');
  return [...keys, 'siteRequirements', 'equipment'];
}

async function checkBookmarks(pack, baseline, routes, sources) {
  const {guides} = await baseline.registry('featured');
  const retained = [];
  for (const [resource, group] of [['player-guide', 'guides'], ['player-trails', 'items']]) {
    const current = await pack.registry(resource);
    const old = await baseline.registry(resource);
    const keep = ['snapshotId', 'rulesVersion'];
    const extra = [group];
    if (group === 'guides') {
      keep.push('denied');
      if (hasRestoredGraces(pack.version.programVersion)) extra.push('assets', 'graces');
      else keep.push('assets', 'graces');
      if (hasWaypoints(pack.version.programVersion)) {
        extra.push('travelPolicy');
        const forbidden = old.travelPolicy.graces.filter(id => !old.graces[id][3] || id === ashenBridge);
        assert.deepEqual(current.travelPolicy, {...old.travelPolicy, scope: 'mapped-graces',
          noDeparture: forbidden, noArrival: forbidden});
      } else keep.push('travelPolicy');
    }
    const {toolVersion} = pack.version;
    if (group === 'guides' && (['1.0.0-alpha.18', '1.0.0-alpha.19', '1.0.0-alpha.22'].includes(toolVersion) || hasWyndhamSeal(toolVersion))) {
      extra.push(...await checkDeparture(current, baseline, routes, sources));
      if (pack.version.toolVersion !== '1.0.0-alpha.18') assert(extra.includes('equipment'), 'missing equipment');
    }
    fields(current, old, keep, resource, extra);
    for (const [id, row] of Object.entries(current[group])) {
      fields(row, old[group][id], ['endpoint', 'entity', 'node', 'origin', 'relation'], id);
      retained.push(id);
    }
  }
  checkUniqueKeys(retained, Object.keys(guides), 'featured');
  return retained.length;
}

// Read only explicit references to the original text, never the candidate warning.
// 按复核表逐项读取完整包里的原文，避免用待验包的警告文字反推预期。
function originalText(source, field) {
  const label = source.sourceId + ' ' + field;
  assert.equal(typeof field, 'string', label);
  if (field === 'action') return source.action;
  const match = /^(flags|requirements)\[(0|[1-9]\d*)\]$/.exec(field);
  assert(match, label);
  const list = match[1] === 'flags' ? source.details.flags : source.requirements;
  assert(Array.isArray(list) && Number(match[2]) < list.length, label);
  return list[match[2]];
}

function checkConsequences(current, old, review) {
  assert(review && review.schema === 'quest-consequences@1', 'Consequence schema');
  checkUniqueKeys(Object.keys(review), ['schema', 'sourceSha256', 'entries'], 'consequence table');
  assert.match(review.sourceSha256, /^[a-f0-9]{64}$/);
  assert.equal(review.sourceSha256, old.inputs['player-sources'], 'Consequence sources');
  assert(review.entries && typeof review.entries === 'object' && !Array.isArray(review.entries), 'Consequence entries');
  const pending = new Map(Object.entries(review.entries));
  assert.equal(pending.size, 47, 'Reviewed source count');
  const items = new Set(old.items.map(row => row.id));
  parallel(current.sources, old.sources, 'catalog.sources', (now, before) => {
    const id = before.sourceId;
    if (!pending.has(id)) return assert(isDeepStrictEqual(now, before), id);
    assert(!Object.hasOwn(before.details, 'conversion'), id + ' conversion must stay unchanged');
    const row = pending.get(id);
    pending.delete(id);
    assert(row && typeof row === 'object', id);
    checkUniqueKeys(Object.keys(row), ['fields', 'related'], id);
    assert(Array.isArray(row.fields) && row.fields.length && Array.isArray(row.related), id);
    assert.equal(new Set(row.fields).size, row.fields.length, id + ' repeated field');
    assert.equal(new Set(row.related).size, row.related.length, id + ' repeated item');
    assert(row.related.every(item => items.has(item)), id + ' unknown item');
    const text = row.fields.map(field => originalText(before, field));
    assert(text.every(line => typeof line === 'string' && line.trim()), id + ' empty warning');
    fields(now, before, Object.keys(before).filter(key => key !== 'details'), id, ['details']);
    const changes = row.related.length ? ['warning', 'related'] : ['warning'];
    fields(now.details, before.details, Object.keys(before.details).filter(key => key !== 'warning'),
      id + '.details', changes);
    assert.equal(now.details.warning, text.join('\n'), id + '.warning');
    if (row.related.length) assert.deepEqual(now.details.related, row.related, id + '.related');
  });
  assert.equal(pending.size, 0, 'Unknown reviewed source: ' + pending.keys().next().value);
}

// The category table is an independent, pinned input. Classifying by item name here could hide a bad assignment.
// 类别表独立锁定。若检查器自行按物品名分类，就可能漏掉类别错配。
export function checkCategories(current, old, table, consequences) {
  const {binding, byItem} = table;
  assert.equal(table.schema, 'catalog-categories@1');
  assert.equal(binding.schema, 'catalog-category-inputs@1');
  assert.equal(binding.snapshotId, old.snapshotId, 'Category snapshot');
  assert.equal(binding.rulesVersion, old.rulesVersion, 'Category rules');
  assert.equal(binding.inputs['player-sources'], old.inputs['player-sources'], 'Category sources');
  checkUniqueKeys(Object.keys(byItem), old.items.map(row => row.id), 'category row');
  const nested = ['items'];
  if (consequences !== undefined) {
    checkConsequences(current, old, consequences);
    nested.push('sources');
  }
  fields(current, old, Object.keys(old).filter(key => !nested.includes(key)), 'catalog', nested);
  const counts = {accessory: 0, spirit_ash: 0, sorcery: 0, incantation: 0};
  parallel(current.items, old.items, 'catalog.items', (item, before) => {
    const category = byItem[before.id];
    fields(item, before, Object.keys(before), before.id, category === null ? [] : ['category']);
    if (category === null) return;
    assert(typeof category === 'string' && Object.hasOwn(counts, category), before.id);
    assert.equal(item.category, category, before.id);
    counts[category]++;
  });
  return counts;
}

export function withPassages(book, passages, alternatives) {
  if (!passages.size && !alternatives) return book;
  for (const id of Object.keys(alternatives ?? {})) assert(passages.has(id), id);
  const pairs = {...book.pairs}, routes = {...book.routes};
  for (const [id, {from, to, meters, relief}] of passages) {
    assert(!Object.hasOwn(routes, id), id);
    routes[id] = [from, to, meters, relief];
    if (Object.hasOwn(alternatives ?? {}, id)) continue;
    assert(!Object.hasOwn(pairs[from] ?? {}, to), id);
    pairs[from] = {...pairs[from], [to]: id};
  }
  const expected = {...book, pairs, routes, ...(alternatives && {alternatives})};
  checkAlternatives(expected);
  return expected;
}

// Match every new warning to a reviewed route before comparing the original notices.
// 逐项校验新增警告所属的实测路线，原有警告继续与完整包逐字比对。
export async function checkNotices(current, original, passages, review) {
  const additions = Object.entries(current).filter(([id]) => !Object.hasOwn(original, id));
  for (const [id] of additions) assert(passages.has(id), id);
  const extra = Object.fromEntries(additions);
  assert.deepEqual([additions.length, await digest(Buffer.from(JSON.stringify(extra)))], review, 'passage notices');
  return {...original, ...extra};
}

// Any simple path may take these two successive bearings, even between different sets of open gates.
// 门禁变化可能改变选路，因此把所有不原路掉头的相邻方向一起检查。
// A single written step costs less than two. Only skip the intermediate stop
// when the direct instruction preserves both ends and all conditions in order.
// 直达指引须保留两端落脚点，并按途经顺序列全通行条件。机关可能改变走法时须逐段核验。
function alwaysDirect(first, second, visible, switches) {
  const [a, b, , requirements, entry] = first;
  const [, c, , onward, exit] = second;
  // The detour planner excludes all conditional directions. Never skip a mixed pair.
  // 绕行时规划器会剔除附带条件的指引。若两段中只有一段带条件，就保留逐段检查。
  if (!entry?.before || !exit?.after || entry.after || exit.before ||
      entry.before.throughText || exit.after.throughText ||
      !Array.isArray(requirements) || !Array.isArray(onward) ||
      Boolean(requirements.length) !== Boolean(onward.length)) return false;
  const combined = [...new Set([...requirements, ...onward])];
  if (switches.some(rule => [...rule.before, ...rule.after].some(([from, to]) =>
    (from === a && (to === b || to === c)) || (from === b && to === c)))) return false;
  return visible.some(([from, to, , conditions, trails]) => from === a && to === c &&
    isDeepStrictEqual(conditions, combined) &&
    isDeepStrictEqual(trails, {before: entry.before, after: exit.after}));
}

export function checkTurns(directions, graces, switches = []) {
  const plane = id => graces[id]?.[3]?.[0];
  const visible = directions.filter(([a, b]) => plane(a) && plane(a) === plane(b));
  let turns = 0;
  for (const first of visible) {
    const [a, b, , , entry] = first;
    for (const second of visible) {
      const [from, c, , , exit] = second;
      if (from !== b || c === a || alwaysDirect(first, second, visible, switches)) continue;
      // A terminal-only trail is omitted when the grace is an intermediate stop.
      // 途中经过赐福时，起终点专用的实线会被省去。
      assert([entry?.after, exit?.before].some(trail => trail && !trail.throughText),
        'Adjacent bearings: ' + [a, b, c].join(' → '));
      turns++;
    }
  }
  return turns;
}

// Check actual destinations, independently of the order of the reference table.
// 按起终点核对走法，避免把表中行号误当成固定编号。
export function checkShadowPassages({pairs, restrictions, waypoints}) {
  const gate = 'grace_shadow_keep_main_gate', road = 'grace_scadu_altus_highroad_cross';
  assert.equal(pairs[road]?.[gate], 'grace-b36198d0513e4b');
  assert.equal(pairs[gate]?.[road], 'grace-c446e7e681dd93');
  assert.equal(restrictions.gates[pairs[road][gate]], undefined);
  assert.deepEqual(restrictions.gates[pairs[gate][road]], ['shadow-keep:main-gate-open']);
  const directions = [
    ['grace_castle_front', 'grace_gravesite_plain_main_ellac_river_cave', /无法原路跳回/],
    ['grace_scadu_altus_main_recluses_river_downstream', 'grace_scadu_altus_main_darklight_catacombs', /墓碑.*河岸.*升降机/],
    ['grace_gravesite_plain_main_dragon_s_pit_terminus', 'grace_gravesite_plain_foot_of_the_jagged_peak_foot_of_the_jagged_peak',
      /灵魂气流.*吊桥/, /灵马.*气流/],
    ['grace_gravesite_plain_cerulean_coast_cerulean_coast_cross', 'grace_gravesite_plain_cerulean_coast_the_fissure',
      /东南跳.*坑底/, /只能逐层向下跳/],
  ];
  for (const [from, to, cue, requirement] of directions) {
    if (from === ellacStart && to === ellacEnd && pairs[from]?.[to] === ellac) {
      assert(!waypoints.directions.some(([a, b]) => a === from && b === to));
      continue;
    }
    const row = waypoints.directions.find(([a, b]) => a === from && b === to);
    assert(row?.[4]?.before && row[4].after, to);
    assert.match(row[2], cue, to);
    if (requirement) assert.match(row[3].join(' '), requirement, to);
    assert(!pairs[to]?.[from], to);
    for (const list of [waypoints.edges, waypoints.directions]) {
      assert(!list.some(([a, b]) => a === to && b === from), 'Unsupported return: ' + to);
    }
  }
}

export function checkCastlePassages({pairs, restrictions, waypoints}) {
  const cross = 'grace_shadow_realm_main_gate_cross', town = 'grace_belurat_tower_settlement';
  const post = 'grace_castle_ensis_checkpoint', chamber = 'grace_castle_lord_chamber';
  const doors = ['flag:2047448500', 'flag:2047448540'];
  for (const [from, to, id, required] of [
    [cross, town, 'grace-74dd7321e06b30', undefined],
    [town, cross, 'grace-2ce404efa5602e', ['flag:20000542']],
    [post, chamber, 'grace-3ca49406d9db1a', doors],
    [chamber, post, 'grace-3862f1d7e83d6e', doors],
  ]) {
    assert.equal(pairs[from]?.[to], id, id);
    assert.deepEqual(restrictions.gates[id], required, id);
    assert(!waypoints.directions.some(([a, b]) => a === from && b === to), id);
  }
}

function checkGuardedPassage({pairs, restrictions, notices, waypoints}, from, to, id, gates, warning) {
  assert.equal(pairs[from]?.[to], id, id);
  assert.deepEqual(restrictions.gates[id], gates, id);
  assert.equal(restrictions.returns[id], undefined, id);
  for (const list of [waypoints.directions, waypoints.edges]) {
    assert(!list.some(([a, b]) => a === from && b === to), id);
  }
  assert.match(notices[id], warning, id);
}

// The two caves now have distinct return routes. Keep the entrance restrictions on both directions.
// 两座洞窟分别登记了返程。来回都须满足各自洞口的条件。
export function checkCaveReturns(book) {
  for (const [from, to, id, inward, gates, warning] of [
    ['grace_limgrave_main_church_of_dragon_communion', 'grace_limgrave_main_coastal_cave',
      'grace-94cabe8eefedbe', coastId, ['flag:31150800'], /击败两名亚人首领.*不要使用.*返回点.*尚未实走.*联机.*雾墙/],
    ['grace_mountaintops_main_cave_of_forlorn', 'grace_inner_consecrated_snowfield',
      'grace-b169304db833e3', 'grace-ed75c00aeebb94', ['flag:1050560570', 'session:solo-play'],
      /两把石剑钥匙.*解除.*封印.*结束多人联机.*尚未实走/],
  ]) {
    checkGuardedPassage(book, from, to, id, gates, warning);
    assert.equal(book.pairs[to]?.[from], inward, id);
    assert.deepEqual(book.restrictions.gates[inward], gates, inward);
    assert.equal(book.restrictions.returns[inward], undefined, inward);
  }
}

// Only the written link retires. Both approach tracks still lead to pickups.
// 新实线替换旧文字路标后，两条取物路线各自保留原起点和距离。
export function checkRhiaReturn(book) {
  checkGuardedPassage(book, rhia, coastCross, rhiaId, undefined, /连续两次跳上岩台.*落地.*先站稳.*尚未实走/);
  const inward = 'grace-a66cc8430dc676';
  assert.equal(book.pairs[coastCross]?.[rhia], inward, inward);
  assert.equal(book.restrictions.gates[inward], undefined, inward);
  assert.equal(book.restrictions.returns[inward], undefined, inward);
  const sites = book.catalog.sources.flatMap(source => source.sites);
  for (const [siteId, routeId, origin, meters, level] of [
    ['site-463d42bbcdb3ba5f78b6', 'walk-291e5ac3901375', rhia, 1105, 'recorded'],
    ['site-8a395217f2d9bfe2cbde', 'walk-86039c8637b7a4', coastCross, 247, 'walk'],
  ]) {
    const access = sites.find(site => site.siteId === siteId)?.access;
    assert.deepEqual(access, {level, origin, routeId, meters}, siteId);
    assert(!book.waypoints.directions.some(([, , , , trail]) =>
      trail?.before?.routeId === routeId || trail?.after?.routeId === routeId), routeId);
  }
}

function checkOneWayPassage(book, from, to, id, gates, warning) {
  checkGuardedPassage(book, from, to, id, gates, warning);
  assert(!book.pairs[to]?.[from], id);
  for (const rows of [book.waypoints.edges, book.waypoints.directions]) {
    assert(!rows.some(([a, b]) => a === to && b === from), id);
  }
}

export function checkTempleDescent(book) {
  const from = 'grace_farum_dragon_temple_lift', to = 'grace_farum_dragon_temple_rooftop';
  checkOneWayPassage(book, from, to, templeDescent, ['flag:13000570', 'session:solo-play'],
    /结束多人联机.*两把石剑钥匙解除.*升降机下行.*弧形石道.*单向落差.*无法原路跳回.*尚未实走/);
}

const church = 'grace_church_of_cuckoo', classroom = 'grace_schoolhouse_classroom';
const district = 'grace_leyndell_royal_capital_subterranean_shunning_grounds_';
const roadside = district + 'underground_roadside', depths = district + 'forsaken_depths';
const sewerWarning = /地栅缺口.*绕过铁栅门.*单向落差.*长梯.*活壶.*升降机下行.*尚未实走/;

export function checkAcademyAscent(book) {
  checkOneWayPassage(book, church, classroom, academyAscent, undefined,
    /墓地.*过桥.*右侧小径.*大水车东侧.*踏板.*仅收录上行.*尚未实走/);
}

export function checkSewerDescent(book) {
  checkOneWayPassage(book, roadside, depths, sewerDescent, undefined, sewerWarning);
}

// A separate return path must not grant permission to reverse either outward trace.
// 两条返程各有独立轨迹，原去程都不得直接倒走。
export function checkAcademyAndSewerReturns(book) {
  checkGuardedPassage(book, church, classroom, academyAscent, undefined,
    /墓地.*过桥.*右侧小径.*大水车东侧.*踏板.*返程.*水车西侧.*下行踏板.*下层墓地换乘.*尚未实走/);
  assert.doesNotMatch(book.notices[academyAscent], /仅收录上行/, academyAscent);
  checkGuardedPassage(book, classroom, church, academyReturn, undefined,
    /水车西侧.*下行踏板.*下层墓地.*换乘东侧上行踏板.*中层岩沿.*返回教堂.*尚未实走/);
  checkGuardedPassage(book, roadside, depths, sewerDescent, undefined, sewerWarning);
  checkGuardedPassage(book, depths, roadside, sewerReturn, undefined,
    /升降机.*活壶房间.*破口下方.*管道铁门.*长梯.*木台内侧推开双扇门.*地底大道旁.*尚未实走/);
}

// The lift returns to Town, bypassing the one-way drop from the Plaza.
// 升降机通往圣树镇，返程绕开了广场一侧的单向落差。
export function checkHaligtreeLift(book) {
  const stage = 'grace_haligtree_promenade', town = 'grace_haligtree_town';
  checkGuardedPassage(book, stage, town, haligtreeLift, ['flag:15000850'],
    /击败.*罗蕾塔.*雾墙.*入侵结束.*捷径升降机.*下层.*圣树镇.*尚未实走/);
  assert(!book.pairs[town]?.[stage], haligtreeLift);
}

// The two exits lead to different ladders. Keep each gate crossing with the signed climb that follows it.
// 战场的两个出口各有一座梯子。每组取物路线都要核对门口和梯子的实际高度、方向。
const promenadeLadders = [
  {edge: 2, rise: -49.4481, routes: ['walk-1d15334f6330ef', 'walk-bb6b4c456f1e8b']},
  {edge: 15, rise: 8.2776, routes: [
    'walk-000d0faa9bff2b', 'walk-1bc79031bc9f16', 'walk-50a3cdbc637d9c', 'walk-53608ac3514962',
    'walk-6741c7d5917bfc', 'walk-6b9ea67f15e54d', 'walk-7eb768360b46bd', 'walk-d076c684b68e5a',
    'walk-e3badb173da58d', 'walk-e9a5133d468013', 'walk-fe3305fdd8a134', 'walk-ff598494416d1e',
  ]},
];

export function checkPromenadeLadders(pickups) {
  for (const {rise, routes} of promenadeLadders) {
    for (const id of routes) {
      const pickup = pickups.get(id);
      assert.equal(pickup?.origin, 'grace_haligtree_promenade', id);
      assert(pickup.returnClimb && pickup.proof.canDepart, id);
      assert.deepEqual(pickup.proof.parts.map(part => part.floor), ['m15_00_00_00', 'm15_00_00_00'], id);
      assert.deepEqual(pickup.proof.links, [{kind: 'ladder', forward: true, reverse: true, rise, meters: 0}], id);
    }
  }
}

export function checkPrayerRoomPassages(book) {
  const stage = 'grace_haligtree_promenade', room = 'grace_elphael_prayer_room';
  const flag = 'flag:15000850';
  const {gates, thresholds} = book.restrictions;
  for (const [from, to, id, length, warning] of [
    [stage, room, toPrayerRoom, 221, /击败.*罗蕾塔.*北侧.*长梯爬下.*乘升降机下楼后过桥.*雾墙.*入侵结束.*尚未实走/],
    [room, stage, toPromenade, 220, /击败.*罗蕾塔.*过桥进塔.*乘升降机上楼.*长梯爬到塔顶.*雾墙.*入侵结束.*尚未实走/],
  ]) {
    checkGuardedPassage(book, from, to, id, [flag], warning);
    assert.deepEqual(book.routes[id], [from, to, length, 185], id);
    assert.equal(thresholds[id], undefined, id);
  }

  // A return crosses the same door in reverse and requires the same victory.
  // 取物后从同一道门返回时，路线也须核对罗蕾塔的战斗进度。
  for (const {edge, routes} of promenadeLadders) {
    for (const id of routes) {
      assert(!book.restrictions.oneWay.includes(id), id);
      assert.deepEqual(gates[id], [flag], id);
      assert.deepEqual(thresholds[id], [[flag, edge, edge + 1], [flag, edge + 1, edge]], id);
    }
  }
}

// The festival blocks the same doorway independently of the two bosses.
// 即使已经击败两位首领，祭典开场也会单独封住这道门。
export function checkRedmanePassages(book) {
  const room = 'grace_chamber_outside_plaza', plaza = 'grace_redmane_castle_plaza';
  for (const [from, to, id] of [
    [room, plaza, 'grace-0ad26dac9f9b27'],
    [plaza, room, 'grace-a9b96315f9efb1'],
  ]) {
    checkGuardedPassage(book, from, to, id, ['flag:1051360800', 'redmane:plaza-entry-clear'],
      /混种战士.*熔炉骑士.*祭典.*广场南门.*雾墙/);
  }
}

export function checkAltusEncounters(book) {
  const inner = 'grace_altus_plateau_main_shaded_castle_inner_gate';
  const hall = 'grace_altus_plateau_main_castellan_s_hall';
  const lands = 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands';
  const tower = 'grace_mountaintops_of_the_giants_forbidden_lands_divine_tower_of_east_altus_gate';
  const briar = 'flag:1039540800', twins = 'flag:34140850';
  const castleNotice = /艾隆梅尔.*城主大厅.*雾墙/;
  const bridgeNotice = /联机.*雾墙.*穿过雾墙/;
  const {gates, thresholds} = book.restrictions;
  for (const [from, to, id, flag, warning] of [
    [inner, hall, 'grace-634e155893c5ab', briar, castleNotice],
    [hall, inner, 'grace-0669eae8a5f0ca', briar, castleNotice],
    [lands, tower, 'grace-3e837c8d16645c', twins, bridgeNotice],
    [tower, lands, 'grace-d6f4bb90d74b57', twins, bridgeNotice],
  ]) {
    checkGuardedPassage(book, from, to, id, [flag], warning);
    assert.equal(thresholds[id], undefined, id);
  }

  // Only steps inside the twins' arena require victory on a partial pickup walk.
  // 中途转向取物时，只有走过恶兆孪生子战场内的步行段才需要击败首领。
  for (const [id, first, last] of [
    ['walk-2281114cbdcdfa', 26, 35], ['walk-2421ca8cfb3224', 26, 32],
    ['walk-32805d983bcebb', 25, 32], ['walk-406e6f4b5d4f6c', 29, 36],
    ['walk-41cbca53b10651', 27, 35], ['walk-4758f4ae80bb2c', 26, 35],
    ['walk-502f14438d7c99', 29, 36], ['walk-a4d42a0d0b8d96', 29, 36],
    ['walk-affe53b04fbe3f', 26, 35], ['walk-d56367eacee076', 26, 33],
  ]) {
    const steps = [];
    for (let i = first; i < last; i++) steps.push([twins, i, i + 1], [twins, i + 1, i]);
    assert.deepEqual(gates[id], [twins], id);
    assert.deepEqual(thresholds[id], steps, id);
  }
}

export function checkArenaDescents(book) {
  const {pairs, waypoints} = book;
  for (const [from, to, id, flag, warning] of [
    ['grace_capital_outskirts_sealed_tunnel', 'grace_divine_tower_west_altus_gate', tunnel,
      'flag:34120800', /石肤黑王.*五道幻影墙.*10\.2 米.*雾墙/],
    ['grace_haligtree_town_plaza', 'grace_haligtree_promenade', promenade,
      'flag:15000850', /罗蕾塔.*12\.9 米.*助跑.*东南.*4\.85 米.*未经实机验证/],
  ]) {
    checkGuardedPassage(book, from, to, id, [flag], warning);
    assert(!pairs[to]?.[from], id);
    for (const list of [waypoints.directions, waypoints.edges]) {
      assert(!list.some(([a, b]) => a === to && b === from), id);
    }
  }
}

// Each bearing stops at a measured endpoint. Drops have no reverse bearing.
// 每段文字路标都衔接到实测点，单向落差不登记返程。
function checkTerminalBearings({pairs, waypoints, merchantDepartures = false}) {
  const lookup = (a, b) => waypoints.directions.find(([from, to]) => from === a && to === b);
  const peninsula = 'grace_limgrave_weeping_peninsula_';
  const dragonbarrow = 'grace_caelid_greyoll_s_dragonbarrow_';
  for (const [from, to, routeId, part, point, bothWays] of [
    [peninsula + 'fourth_church_of_marika', peninsula + 'isolated_merchants_shack', 'walk-f3bab8774ad9db', 0, 29, true],
    [dragonbarrow + 'dragonbarrow_west', dragonbarrow + 'isolated_merchant_shack', 'walk-a22eb0f78b1396', 0, 44, true],
    [peninsula + 'beside_the_rampart_gaol', peninsula + 'morne_moangrave', 'walk-bb4936858cff85', 2, 4, false],
    ['grace_scadu_altus_main_darklight_catacombs', 'grace_scadu_altus_abyssal_woods_forsaken_graveyard',
      'walk-037c5ae302a6fb', 12, 10, false],
  ]) {
    const entry = lookup(from, to);
    const reverse = lookup(to, from);
    assert(!pairs[from]?.[to] && !pairs[to]?.[from], routeId);
    assert.deepEqual(Object.keys(entry[4]), ['before'], to);
    const end = entry[4].before;
    assert.deepEqual([end.routeId, end.part, end.point], [routeId, part, point]);
    if (bothWays) checkMerchantReturn(end, reverse?.[4], merchantDepartures);
    else {
      assert(entry[3].some(text => text.includes('单向落差')), to);
      assert(!reverse, from);
    }
  }
}

// The two shack approaches share a landing in both directions. Only departures can join a pickup.
// 两处破屋的往返路线共用落脚点。取物后出发时才可以从岔口接上实线。
export function checkMerchantReturn(end, reverse, merchantDepartures) {
  const {join, ...landing} = end;
  assert.equal(join, merchantDepartures ? true : undefined, end.routeId);
  assert.deepEqual(reverse, {after: landing}, end.routeId);
}

// A guided crossing must preserve the gap, travel requirements and both measured sides.
// 逐向核对文字段、通行条件和两端的实线，防止跨过裂谷或雾墙生成步行捷径。
function checkBearing({pairs, waypoints}, from, to, conditions, cue, approach, landing) {
  assert(!pairs[from]?.[to], to);
  const rows = waypoints.directions.filter(([a, b]) => a === from && b === to);
  assert.equal(rows.length, 1, to);
  const [, , text, warnings, trails] = rows[0];
  assert.deepEqual(warnings, conditions, to);
  assert.match(text, cue, to);
  const stop = trail => trail && [trail.routeId, trail.part, trail.point];
  assert.deepEqual(stop(trails?.before), approach, from);
  assert.deepEqual(stop(trails?.after), landing, to);
  return trails;
}

function checkOneWayBearing(book, from, to, requirement, cue, approach, landing) {
  const {pairs, waypoints: {edges, directions}} = book;
  assert(!pairs[to]?.[from], to);
  assert(!directions.some(([a, b]) => a === to && b === from), to);
  assert(!edges.some(([a, b]) => a === to && b === from || a === from && b === to), to);
  const conditions = Array.isArray(requirement) ? requirement : [requirement];
  return checkBearing(book, from, to, conditions, cue, approach, landing);
}

export function checkJaggedAscent(book) {
  checkOneWayBearing(book, mountainside, summit, '从中段到山顶须骑乘灵马托雷特，依次借三股灵魂气流登山。',
    /第一股灵魂气流.*南偏西.*上层岩道.*第二股气流.*龙尸.*向东.*第三股气流.*东南.*岩沿内侧/,
    ['walk-372225838642a2', 0, 115], ['walk-dade05eed9cf9c', 0, 27]);
}

export function checkMountainBearings(book) {
  const post = 'grace_giants_gravepost', grave = 'grace_mountaintops_main_giant_conquering_hero_s_grave';
  const enter = book.graveReturn ? checkBearing : checkOneWayBearing;
  const inward = enter(book, post, grave,
    ['能召唤灵马托雷特并使用二段跳。'], /单向落差.*裂谷东岸.*西岸.*灵马.*二段跳.*推开大门.*联机雾墙.*升降机下行.*向西走/,
    ['walk-027e86bc40e26d', 3, 13], ['walk-7df4a13fa6c612', 0, 7]);
  // The return uses a higher shelf to rejoin the trail above the one-way drop.
  // 回程从北侧雪坡绕到单向落差上方，接回巨人墓碑的实线。
  if (book.graveReturn) {
    assert(!book.waypoints.edges.some(([a, b]) => a === post && b === grave || a === grave && b === post), grave);
    const outward = checkBearing(book, grave, post,
      ['墓门已打开，升降机已启用。须能召唤灵马托雷特并使用二段跳。落点按地形推算，尚未实走。'],
      /升降机上行.*穿过墓门.*联机雾墙.*裂谷西岸.*灵马二段跳到东岸.*东偏北.*两米.*东偏南.*二段跳.*三米.*稍低的雪坡.*西北绕行.*一米/,
      ['walk-7df4a13fa6c612', 0, 7], ['walk-027e86bc40e26d', 0, 55]);
    assert.deepEqual(outward.before, inward.after, grave);
    assert.equal(outward.after.landmark, '雪坡西北侧的岩台', post);
  }
  const foot = 'grace_foot_of_forge', pot = 'grace_forge_of_giants';
  const giant = 'grace_mountaintops_of_the_giants_flame_peak_fire_giant';
  const gate = ['已击败火焰巨人，战场入口的雾墙已解除。'];
  const chain = ['walk-df8b7339c5e80d', 0, 36], rim = ['walk-b58fd2f77c53bb', 0, 34];
  const climb = book.forgeReturns ? checkBearing : checkOneWayBearing;
  const up = climb(book, foot, pot, gate, /北侧锁链.*南偏东.*跳上.*东南侧.*火焰巨人.*东北.*锁链.*左转.*往北/, chain, rim);
  if (!book.forgeReturns) return;

  // Check the descent independently. Both return trips share the drop to the chain and the arena gate.
  // 大锅返程须逐级落到锁链上。两条返程共用这段走法，都要核对战场雾墙的解除条件。
  const {directions, edges} = book.waypoints;
  assert(!edges.some(([a, b]) => a === pot || b === pot), pot);
  const short = checkBearing(book, pot, giant, gate,
    /大锅西侧.*西南.*两处落脚点.*逐级落到锁链上.*西南下行.*雪坡.*火焰巨人赐福.*地形推算.*尚未实走/, rim);
  const ascent = checkBearing(book, giant, pot, gate, /东北.*锁链.*左转.*西侧锅沿往北/, undefined, rim);
  const down = checkBearing(book, pot, foot, gate, /西北.*北侧通向锁链的门.*北偏西跳回.*一米.*链环中央/, rim, chain);
  assert.deepEqual(short, {before: up.after});
  assert.deepEqual(ascent, {after: up.after});
  assert.deepEqual(down, {before: up.after, after: up.before});
  const descent = to => directions.find(([a, b]) => a === pot && b === to)[2];
  assert(descent(foot).startsWith(descent(giant)), foot);
}

// The return through the well requires two open doors. Neither collapsing beam allows a return.
// 从方井返回小塔前，玩家须先打开两道石门。神授塔的两处裂梁塌落后都无法原路返回。
export function checkDescentBearings(book) {
  const tower = 'grace_rauh_viaduct_minor_tower', ruins = 'grace_rauh_ancient_ruins_east';
  const ledge = ['walk-a9b93e7a563031', 1, 31], statue = ['walk-0cbae0108cb9fd', 0, 61];
  const mount = '要能在遗迹内召唤灵马托雷特并使用灵魂气流。';
  if (book.viaductDescent) checkViaductDirection(book);
  else checkBearing(book, tower, ruins, [mount],
    /推开第一道石门.*推开.*第二道石门.*方形井口.*灵马.*灵魂气流.*落到下层.*雕像.*左转/, ledge, statue);
  checkBearing(book, ruins, tower, [mount, '请先从高架桥的小塔一侧打开遗迹里的两道双扇石门。'],
    /雕像.*东南.*灵马.*第一股灵魂气流.*起跳.*方形井口.*东南.*石台.*两道已打开的石门/, statue, ledge);
  const caelid = 'grace_caelid_greyoll_s_dragonbarrow_divine_tower_of_caelid_';
  checkOneWayBearing(book, caelid + 'center', caelid + 'basement',
    '跳向裂梁前请先确认梁还在原位。两处裂梁都会坍塌，落下后无法原路返回。',
    /第一根裂梁.*第一座升降笼上行.*卢恩弯弧.*窄沿.*第二根裂梁.*第二座升降笼.*斜跳进笼.*踏板下行.*东北斜跳.*地底赐福/,
    ['walk-f48b86fe046aa8', 10, 16], ['walk-2db61f4ea578a4', 0, 6]);
}

// The return uses the same survey anchors, but the action and its prerequisites can change.
// 往返两次应在同一地点离开或接回实线。每个方向都要单独核对动作和条件。
export function checkMountedBearings(book) {
  const crossing = (from, to, start, end, forward, reverse) => {
    const out = checkBearing(book, from, to, ...forward, start, end);
    const back = checkBearing(book, to, from, ...reverse, end, start);
    assert.deepEqual(back.before, out.after, to);
    assert.deepEqual(back.after, out.before, from);
    return [out.before.join, out.after.join];
  };
  const city = 'grace_deeproot_depths_main_the_nameless_eternal_city';
  const roots = 'grace_deeproot_depths_main_across_the_roots';
  const ride = ['要能召唤灵马托雷特，骑马跳过两条树根之间的缺口。'];
  const south = ['walk-826451d374546e', 0, 35], north = ['walk-23e0eec44f4176', 0, 11];
  const mounted = [ride, /灵马.*西南.*4 米.*南侧粗根.*西偏南.*3 米.*无名永恒之城/];
  // The return lands on a lower root to the southwest, away from the northbound takeoff.
  // 返程要跳到西南侧较低的树根上，落点与去程起跳点不同。
  if (book.canopyReturn) assert(book.rootCrossing);
  if (book.rootCrossing) {
    const {pairs, routes, notices, restrictions, waypoints} = book;
    assert.equal(pairs[city]?.[roots], canopyWalk);
    assert.deepEqual(routes[canopyWalk], [city, roots, 305, 58]);
    assert(!waypoints.directions.some(([a, b]) => a === city && b === roots));
    assert(!waypoints.edges.some(([a, b]) => a === city && b === roots || a === roots && b === city));
    assert(!Object.hasOwn(restrictions.gates, canopyWalk));
    assert(!Object.hasOwn(restrictions.returns, canopyWalk));
    if (book.canopyReturn) {
      assert.equal(pairs[roots]?.[city], canopyReturn);
      assert.deepEqual(routes[canopyReturn], [roots, city, 304, 58]);
      assert(!waypoints.directions.some(([a, b]) => a === roots && b === city));
      assert(!Object.hasOwn(restrictions.gates, canopyReturn));
      assert(!Object.hasOwn(restrictions.returns, canopyReturn));
      assert.match(notices[canopyWalk], /东北跳约 1\.7 米.*交叠处.*正北.*4\.2 米.*喷火.*坠落.*返程.*西南.*较低.*尚未实走/);
      assert.match(notices[canopyReturn], /西南跳约 4\.4 米.*低约 0\.8 米.*朝南跳约 1\.5 米.*喷火.*坠落.*尚未实走/);
      assert.doesNotMatch(notices[canopyWalk] + notices[canopyReturn], /灵马|骑马|二段跳/);
    } else {
      assert.match(notices[canopyWalk], /东北跳约 1\.7 米.*交叠处.*正北.*4\.2 米.*喷火.*坠落.*返程.*骑马.*尚未实走/);
      const back = checkBearing(book, roots, city, ...mounted, north, south);
      assert.deepEqual([back.before.join, back.after.join], [undefined, true]);
    }
  } else {
    assert.deepEqual(crossing(city, roots, south, north,
      [ride, /南侧粗根.*东偏北.*3 米.*东北.*骑灵马.*4 米.*北侧树根.*下马/], mounted), [true, undefined]);
  }

  const peak = 'grace_gravesite_plain_foot_of_the_jagged_peak_';
  const altar = peak + 'grand_altar_of_dragon_communion';
  const grave = 'grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave';
  assert.deepEqual(crossing(peak + 'foot_of_the_jagged_peak', altar,
    ['walk-335e9865e8add2', 0, 70], ['walk-e11992144dae17', 0, 66],
    [['须骑乘灵马托雷特。下落位置按地形推算，尚未实走。看不清灵魂气流时请勿跳下。'],
      /吊桥.*灵魂气流.*灵马.*气流中心跳下.*不要下马.*石拱门.*飞龙浅水区.*南侧岔路/],
    [['须能骑乘灵马托雷特，并能使用吊桥下方的灵魂气流。'], /飞龙浅水区.*吊桥下方.*灵魂气流.*灵马.*跃上东侧高地/]),
  [true, true]);
  if (book.charoDescent) return checkCharoDirection(book);
  assert.deepEqual(crossing(grave, altar,
    ['walk-2d7a4da22f02f0', 0, 76], ['walk-4c424a3f7b0976', 0, 26],
    [['须能骑乘灵马托雷特并使用二段跳。翼面的落脚处按地形推算，尚未实走。'],
      /河岸.*向北.*1\.5 米.*翼面下方.*50 米.*窄台.*朝东.*灵马.*向东二段跳.*2 米.*翼面.*转向南/],
    [[], /翼面西侧.*逐段下去.*往西.*河岸.*死亡仪式鸟/]), [undefined, true]);

  // The drop and the four mounted jumps are separate directions. Never reverse a drop.
  // 从穆斯废墟往北是单向跳落。返程须骑灵马从侧面分四次登上岩台。
  const lower = 'grace_rauh_ancient_ruins_base', moorth = 'grace_scadu_altus_moorth_ruins';
  assert.equal(book.pairs[moorth]?.[lower], 'grace-7d267deee6ca91');
  checkBearing(book, lower, moorth,
    ['请先结束多人联机，带上灵马哨笛和解毒物品。这里须骑灵马连续完成四次二段跳。起跳时机尚未在游戏中实测。'],
    /矮石.*东北.*5\.6 米.*高石顶.*转向南.*5\.8 米.*坡沿.*南稍偏东.*5\.4 米.*石壁脚下.*西南.*2\.5 米.*岩台.*跌回毒沼.*重新起跳/,
    ['walk-67d55dec05458e', 0, 144], ['walk-8acc64227fe054', 0, 215]);
  const east = 'grace_rauh_ancient_ruins_east', west = 'grace_rauh_ancient_ruins_west';
  if (book.rauhDescent) return checkRauhDirection(book);
  checkBearing(book, east, west, [], /上层桥面.*西南.*4 米.*右下方.*12 米.*右侧落到下层.*西南.*实线/,
    ['walk-d8abae4436dc6c', 0, 54], ['walk-4131e1119c6e94', 0, 113]);
  assert(!book.pairs[west]?.[east]);
  assert(!book.waypoints.directions.some(([a, b]) => a === west && b === east));
}

// The forest has a return to the graveyard. The preceding catacomb descent is one-way.
// 玩家能沿林中兽径返回荒废墓地，但驱暗地下墓地内有单向落差。
export function checkRiverBearings(book) {
  const woods = 'grace_scadu_altus_abyssal_woods_';
  const grave = woods + 'forsaken_graveyard', trail = woods + 'woodland_trail';
  const darklight = 'grace_scadu_altus_main_darklight_catacombs';
  const drop = '途中有单向落差。击败「拷问老者」约里后才能启用赐福。';
  const gate = '须先解除战场南门的雾墙。谷底森林内无法骑乘灵马。';
  const arena = ['walk-037c5ae302a6fb', 12, 10], slope = ['walk-6188334625049b', 0, 58];
  const enter = checkOneWayBearing(book, darklight, grave, drop, /击败「拷问老者」约里.*西南找赐福/, arena);
  const out = checkBearing(book, grave, trail, [gate], /击败「拷问老者」约里.*南门.*南偏西.*长坡下行/, undefined, slope);
  const back = checkBearing(book, trail, grave, [gate], /击败「拷问老者」约里.*北上坡.*东北.*战场南门.*荒废墓地/, slope);
  assert.deepEqual(back.before, out.after);
  const direct = checkOneWayBearing(book, darklight, trail, [drop, gate],
    /击败「拷问老者」约里.*荒废墓地.*战场南门.*南偏西.*长坡下行.*林中兽径/, arena, slope);
  assert.deepEqual(direct, {before: enter.before, after: out.after});

  const scorpion = 'grace_shadow_realm_scorpion_river_catacombs', north = 'grace_land_of_the_tower_rauh_base_ravine_north';
  const exit = checkBearing(book, scorpion, north, ['墓门已开启，入口升降机已启用。若入口出现联机雾墙，请先结束联机。'],
    /向西走约 1\.4 米.*向西短跳约 2\.1 米.*南侧的石台.*拉杆.*向北短跳上梯.*上升约 35 米.*向北短跳到上站.*西北上行约 26 米.*落脚点尚未核实/,
    ['walk-b5893d87c56c43', 0, 5], ['walk-3e5bc1d11477a2', 0, 189]);
  const entry = book.waypoints.directions.find(([a, b]) => a === north && b === scorpion)?.[4];
  assert.deepEqual(entry, {before: exit.after, after: exit.before});
  assert.equal(exit.after.join, true);
}

// The two East Capital Ramparts share a name but have different lift access and grace IDs.
// 两个时期的王城东边城墙同名。检查器按赐福编号核对各自的入口和乘梯条件。
export function checkCapitalBearings({pairs, restrictions, waypoints}) {
  const ramp = 'grace_altus_plateau_capital_outskirts_capital_rampart';
  const old = 'grace_east_capital_rampart';
  const east = 'grace_leyndell_royal_capital_leyndell_ashen_capital_east_capital_rampart';
  const {ash} = waypoints;
  assert(ash.before.includes(old) && ash.after.includes(east));
  assert(!ash.before.some(id => ash.after.includes(id)));
  for (const [from, to, id] of [[ramp, old, 'grace-4eeeb297980a41'], [old, ramp, 'grace-dccede4ab636a7']]) {
    assert.equal(pairs[from][to], id);
    assert.deepEqual(restrictions.gates[id], ['flag:1045520500'], id);
  }
  for (const rows of [waypoints.edges, waypoints.directions]) {
    assert(!rows.some(([a, b]) => (a === ramp && b === east) || (b === ramp && a === east)));
  }
  const phases = {pairs, waypoints: ash};
  assert.equal(ash.directions.length, 2);
  const checks = ['已击败“黑剑”玛利喀斯，王城已化灰。', '请在单人模式下确认城墙入口的封印和雾墙已解除。'];
  const turn = ['walk-8ca100dd739470', 0, 69];
  const enter = checkBearing(phases, ramp, east, checks,
    /沿桥往西南.*门内台阶.*下层.*西侧拉杆.*停稳.*上行约 57 米.*东南.*右转的拐角/, undefined, turn);
  const leave = checkBearing(phases, east, ramp, checks,
    /拐角向西.*转向西北.*上层.*东侧拉杆.*停稳.*下行约 57 米.*西北下台阶.*沿桥向东北/, turn);
  assert.deepEqual(enter, {after: leave.before});
  assert.deepEqual(leave, {before: enter.after});
  assert.equal(enter.after.anchor, 'a1fba66fd0de4d01d314e060');
}

// Five pickups start outside the capital. Their last floor determines the required phase.
// 五处物品的取物路线都从禁域出发，经过两部升降机后才进入灰城。
export async function checkAshPickups(edition, arrivals, catalog) {
  const origin = 'grace_mountaintops_of_the_giants_forbidden_lands_forbidden_lands';
  const pickups = [
    ['walk-1d0114fcc05f54', 'site-5b3b85f7849aec318c16', 'item_exalted_flesh', 539],
    ['walk-5fdf241a1d6c70', 'site-84e049b7b80201896e48', 'item_soporific_grease', 618],
    ['walk-791479bcdf593d', 'site-e753cda35f514585565a', 'accessory_erdtree_s_favor_2', 748],
    ['walk-aaee4099729318', 'site-1a0a6cb4b24cbb497322', 'item_nascent_butterfly', 532],
    ['walk-e3fcfb98678d63', 'site-4d9262d77cb43c3f3289', 'item_somber_smithing_stone_6', 610],
  ];
  assert.deepEqual(arrivals, pickups.map(([id]) => id));
  const sites = new Map();
  for (const {items, sites: rows} of catalog.sources) {
    for (const {siteId, access, eligibleItems = items} of rows) {
      if (!arrivals.includes(access.routeId)) continue;
      assert(!sites.has(siteId), siteId);
      sites.set(siteId, {access, eligibleItems});
    }
  }
  assert.equal(sites.size, pickups.length);
  for (const [routeId, siteId, item, meters] of pickups) {
    assert.deepEqual(sites.get(siteId), {access: {routeId, origin, level: 'recorded', meters}, eligibleItems: [item]}, siteId);
    const {trace, evidence} = await readTrack(edition, routeId, origin);
    assert(evidence.canDepart && evidence.parts.every(p => p.reverse), routeId);
    assert.equal(trace.guide.length, meters, routeId);
    assert.deepEqual(trace.receipt.gaps.map(gap => gap.reason), ['event_lift', 'event_lift'], routeId);
    assert.deepEqual(evidence.parts.map(p => p.floor), ['m60', 'm34_14_00_00', 'm11_05_00_00'], routeId);
    assert.deepEqual(evidence.links, [link('event_lift', 111.9799, -1085.5), link('event_lift', -39.8119)], routeId);
  }
}

// Only the descent changes. Climbing still requires Torrent and an unsealed spiritspring.
// 新步道只能下山。上山时仍须解封灵魂气流并骑上灵马。
export function checkShadowReturns(book) {
  const {pairs, restrictions, waypoints} = book;
  const tree = 'grace_shadow_keep_scadutree_base', chapel = 'grace_shadow_keep_tree_worship_sanctum';
  for (const [from, to, id] of [[tree, chapel, 'grace-ca49b071e8892d'], [chapel, tree, 'grace-25f5074b715623']]) {
    assert.equal(pairs[from][to], id);
    assert.deepEqual(restrictions.gates[id], ['flag:2050480800'], id);
    assert.equal(restrictions.returns[id], undefined, id);
    assert(!waypoints.directions.some(([a, b]) => a === from && b === to), id);
  }
  const moorth = 'grace_scadu_altus_moorth_ruins', cross = 'grace_scadu_altus_main_scaduview_cross';
  const low = ['walk-2974b34055cf1f', 0, 92], crest = 'walk-c3030a73c5b925';
  const climb = checkBearing({pairs, waypoints}, moorth, cross,
    ['须能骑乘灵马，并已打破封印灵魂气流的石堆。'], /向东绕上岩台.*往南打破石堆.*骑灵马.*南侧高地/, low, [crest, 0, 103]);
  if (book.ridgeWalk) {
    assert.equal(climb.before.join, true);
    assert.equal(climb.before.anchor, 'a2042f57431ac5d512d00902');
    assert.equal(climb.after.anchor, '32de4104c6d60fbf8d0f5e18');
    assert.equal(pairs[cross]?.[moorth], ridgeDescent);
    assert.deepEqual(book.routes[ridgeDescent], [cross, moorth, 667, 111]);
    assert.match(book.notices[ridgeDescent], /东侧山脊下马.*两根石柱分三次.*跳偏可能摔死.*尚未实走.*灵魂气流/);
    for (const key of ['gates', 'returns', 'terrain', 'thresholds']) {
      assert(!Object.hasOwn(restrictions[key], ridgeDescent), key);
    }
    assert(!waypoints.edges.some(([a, b]) => (a === cross && b === moorth) || (b === cross && a === moorth)));
    assert(!waypoints.directions.some(([a, b]) => a === cross && b === moorth));
    return;
  }
  const drop = checkBearing({pairs, waypoints}, cross, moorth,
    ['须已打破崖下的封印石堆，并能骑乘灵马托雷特。跳落位置按地形推算，尚未实走。看不清灵魂气流时请勿跳下。'],
    /西北约两米到崖边.*面朝北.*灵魂气流.*骑灵马朝正北.*向前跳.*气流东南侧.*不要下马.*西北走约六米/, [crest, 0, 101], low);
  assert.deepEqual(drop.after, climb.before);
  assert.equal(drop.after.join, true);
  assert.notEqual(drop.before.anchor, climb.after.anchor);
}

// Check the approach and the landing in travel order. Only the landing gets a new junction.
// 按通行顺序核对指引前后的轨迹。新增的取物交点只能落在指引结束后接回的实线上。
export function checkPickupDirections(directions, lowWall = false, wellRim = false) {
  function check(from, approach, landing, text) {
    const [id, point] = landing;
    const to = pickupLandings.get(id).from;
    const row = directions.find(([a, b]) => a === from && b === to);
    assert(row?.[4]?.before && row[4].after, id);
    const {before, after} = row[4];
    assert.deepEqual([before.routeId, before.part, before.point], approach, from);
    assert.equal(after.join, true, to);
    if (lowWall && from === 'grace_avenue_balcony') assert(after.prefix, 'Roadside ladder');
    const landingStop = after.prefix ?? after;
    assert.deepEqual([landingStop.routeId, landingStop.part, landingStop.point], [id, 0, point], to);
    if (after.prefix && id === 'walk-8cbf40fb74e9ce') {
      if (wellRim) {
        assert(lowWall);
        assert.deepEqual(before, {
          routeId: 'walk-e3a0e83036018c', part: 1, point: 1, anchor: '63cdf4b54653e094808af1c8',
          landmark: '龙翼下方的井沿', join: true, prefix: {
            routeId: 'walk-76fdb3a40aa94c', part: 0, point: 14, anchor: 'ecd0307344a2cc31756bece0',
            landmark: '罗德尔骑士附近的矮墙前',
          },
        });
        assert.match(row[2], /^避开罗德尔骑士.*跳过矮墙.*屋顶.*水井东南侧.*井的西南侧.*挪半步.*东北跳上井沿/);
      } else if (lowWall) {
        assert.deepEqual(before, {
          routeId: 'walk-76fdb3a40aa94c', part: 0, point: 14, anchor: 'ecd0307344a2cc31756bece0',
          landmark: '罗德尔骑士附近的矮墙前', join: true,
        });
        assert.match(row[2], /^在实线尽头避开罗德尔骑士.*西北.*矮墙前.*跳上墙边的凸起.*向西.*跳过矮墙.*低约 2\.6 米的屋顶/);
        assert.match(row[2], /从屋顶往西稍偏北跳约 5 米.*水井东南侧.*向西短跳.*西北.*井的西南侧.*东北跳上井沿/);
      } else {
        assert.equal(before.anchor, 'e2b2c1a50a793371699ea52c');
      }
      assert.deepEqual(after, {
        routeId: 'walk-2fc7cfac4f607b', part: 1, point: 1, anchor: '01e884384525a001476a5393',
        landmark: '地底大道入口木门内侧', join: true, prefix: {
          routeId: id, part: 0, point: 8, anchor: '901d63147b949b44c44ae905', landmark: '地底大道入口的梯脚',
        },
      });
      assert.deepEqual(row[3], ['王城尚未化灰。首次进入时，须从井底一侧依次推开两道门。']);
      assert.match(row[2], /第一架梯子下井约 9\.4 米.*井底的铁门.*第二架梯子下约 10\.1 米.*推开木门.*接上实线.*第三架长梯下约 10 米/);
    } else if (after.prefix) {
      assert.equal(id, 'walk-b3035fa5744a65');
      assert.deepEqual(after, {
        routeId: 'walk-27d630353f18dc', part: 2, point: 1, anchor: 'd746bcbcc26a668b76f5e727',
        landmark: '矿工右侧的梯子下方', join: true, prefix: {
          routeId: id, part: 0, point: 62, anchor: '7ff9d9105f32f6215dee2b80', landmark: '矿道升降机上层出口',
        },
      });
      assert.equal(before.anchor, 'ae1fc4703e2f351b7d80949e');
      assert.deepEqual(row[3], []);
      assert.match(row[2], /第三架梯子.*联机雾墙.*矿工右侧的梯子下方接上实线.*爬上梯子/);
    }
    assert.match(row[2], text, id);
  }
  check('grace_stormhill_shack', ['walk-c662dbe437e6e6', 0, 51], ['walk-565efaa8f10079', 120],
    /断桥尽头.*逐级落到崖边小路.*西南上坡.*向东上坡.*转向南.*罗亚果实.*绕开狼群/);
  check('grace_liurnia_of_the_lakes_main_ravine_veiled_village', ['walk-9256d487a5d63b', 2, 2], ['walk-b3035fa5744a65', 62],
    /第三架梯子.*有毒雾陷阱.*乘升降机上楼.*上层出口.*木阶.*往西穿过坑道/);
  check('grace_altus_plateau_mt_gelmir_ninth_mt_gelmir_campsite', ['walk-05e809cf314125', 1, 8], ['walk-c674b8b77907f6', 43],
    /下爬约 45 米.*商人营地.*第三架梯子.*天然石桥.*桥北端.*较低的岩阶.*南端接回实线/);
  check('grace_avenue_balcony', wellRim ? ['walk-e3a0e83036018c', 1, 1]
    : ['walk-76fdb3a40aa94c', 0, lowWall ? 14 : 8], ['walk-8cbf40fb74e9ce', 8],
    /龙翼下方的水井.*井底的铁门.*推开木门.*长梯.*恶兆之子.*往东北走/);
  check('grace_impassable_greatbridge', ['walk-6cad73b151920a', 4, 16], ['walk-cda5ad692da5bd', 54],
    /蝙蝠.*窄台.*助跑约 4 米.*岩坡.*墓地.*长梯.*第二架梯子下到院内/);
}

// The Pearldrake Talisman +3 pickup confirms the lever for the current journey.
// 本周目领取珍珠龙徽护符＋３后，巨人标本已经升起，原来上四楼的走法就会失效。
export function checkStorehouseSwitch({directions, switches}, catalog, gallery = false) {
  const store = 'grace_shadow_keep_storehouse_';
  const first = store + 'first_floor', fourth = store + 'fourth_floor', seventh = store + 'seventh_floor';
  const chamber = 'grace_shadow_keep_specimen_storehouse_dark_chamber_entrance';
  assert.deepEqual(switches, [{
    flag: 'flag:21010500', claim: 'src-131a63b54a85895557ed:site-243f48fb2619951508b1',
    before: [[first, fourth]], after: gallery ? [[seventh, chamber]] : [[fourth, first], [seventh, chamber]],
  }], 'Storehouse lever');
  function leg(from, to, condition, movement) {
    const row = directions.find(([a, b]) => a === from && b === to);
    assert(row?.[4]?.before && row[4].after, to);
    assert.equal(row[3].length, 1, to);
    assert.match(row[3][0], condition, to);
    assert.match(row[2], movement, to);
    return row[4];
  }
  const up = leg(first, fourth, /机关尚未拉动/, /双脚.*头部.*十字记号/);
  const down = gallery ? null : leg(fourth, first, /先拉动.*六楼.*机关/, /四楼.*双脚.*跳下.*头部.*三楼.*珍珠龙徽护符＋３/);
  const exit = leg(seventh, chamber, /六楼.*机关.*升起标本/, /七楼.*六楼.*拉杆.*横梁.*西侧出口.*暗室门前/);
  const stop = trail => [trail.routeId, trail.part, trail.point];
  assert.deepEqual(stop(up.after), ['walk-6c92573f9eaa8f', 0, 2]);
  assert.deepEqual(stop(up.before), ['walk-ed236f9b81d3c3', 0, 34]);
  assert(up.before.join && up.after.join);
  if (gallery) {
    assert(!directions.some(([a, b]) => a === fourth && b === first), 'Duplicate gallery descent');
  } else {
    assert.deepEqual(up.before, down.after);
    assert.deepEqual(up.after, down.before);
  }
  const pickups = catalog.sources.filter(source => source.items.includes('accessory_pearldrake_talisman_3'));
  assert.equal(pickups.length, 1, 'Pearldrake Talisman +3');
  assert.deepEqual(pickups[0].sites.map(({claimId, name, access}) => [claimId, name, access.origin, access.routeId]),
    [[switches[0].claim, '保藏库三楼 · 巨人标本的胡须旁', first, up.before.routeId]], 'Storehouse pickup route');
  assert.deepEqual(stop(exit.before), ['walk-7d2c15ee1ed06a', 0, 14]);
  assert.deepEqual(stop(exit.after), ['walk-cb498371d07cc6', 0, 13]);
}

// Restore only the reviewed label for the comparison against the original catalog.
// 核对新地名后，只把该处的名称复原，再与原始目录逐项比较。
function originalStorehouseLabel(catalog) {
  const index = catalog.sources.findIndex(row => row.sourceId === 'src-131a63b54a85895557ed');
  const source = catalog.sources[index];
  assert.equal(source?.sites[0].siteId, 'site-243f48fb2619951508b1');
  const site = {...source.sites[0], name: '「保藏库（七楼）」东侧'};
  return {...catalog, sources: catalog.sources.with(index, {...source, sites: source.sites.with(0, site)})};
}

// Only replace the two reviewed sentences. Every other byte must match the archived guide.
// 只替换已核准的机关条件和拾取提示，其余内容必须与存档逐字节一致。
export function revisedStorehouseGuide(bytes) {
  const text = Buffer.from(bytes).toString('utf8');
  const pickup = JSON.parse(text).guides['walk-2b323a86b6'];
  assert.equal(pickup.entity, 'accessory_pearldrake_talisman_3');
  assert.equal(pickup.routeId, 'walk-ed236f9b81d3c3');
  const {guide} = pickup;
  assert.equal(guide.gate, '先确认已经使用拉杆移动保藏库雕像。');
  assert.equal(guide.summary, '终点在保藏库栏杆旁的雕像。' + guide.gate);
  const revised = {...guide,
    gate: '须先拉动保藏库六楼的升降机关，让巨人标本的头部转到三楼走廊旁。',
    summary: '从三楼走廊西侧的拐角向南走约 4 米，在巨人标本的胡须上拾取护符。',
  };
  const original = JSON.stringify(pickup);
  assert(text.includes(original));
  return Buffer.from(text.replace(original, JSON.stringify({...pickup, guide: revised})));
}

// Verify each side independently, including passages without an approved return.
// 分别核对两端的实线，防止把单向指引误用在返程。
function checkCaveRoutes(directions, programVersion) {
  const lake = 'grace_freezing_lake';
  const cave = 'grace_mountaintops_main_spiritcallers_cave';
  const bridge = 'grace_impassable_greatbridge';
  const plaza = 'grace_chamber_outside_plaza';
  const coast = 'grace_limgrave_weeping_peninsula_';
  const find = (a, b) => directions.find(([from, to]) => from === a && to === b);
  const leg = (a, b) => {
    const [, , text, warnings, trails] = find(a, b);
    assert(trails.before && trails.after);
    return {text, conditions: warnings.join('')};
  };
  assert.match(leg(lake, cave).conditions, /两把石剑钥匙/);
  assert.match(leg(cave, lake).conditions, /洞口封印已解除/);
  const climb = leg(bridge, plaza);
  assert.match(climb.text, /断口.*助跑/);
  assert.match(climb.conditions, /拉塔恩祭典.*侧门/);
  if (hasMixedRoutes(programVersion, 91)) {
    const descent = leg(plaza, bridge);
    assert.match(descent.conditions, /西北塔门.*摔死/);
    assert.notEqual(descent.text, climb.text);
  } else assert.equal(find(plaza, bridge), undefined);
  assert.match(leg('grace_caelid_sellia_hideaway', 'grace_church_of_plague').conditions, /幻影墙/);
  assert.match(leg(coast + 'earthbore_cave', coast + 'south_of_the_lookout_tower').text, /跳上中层岩台.*跳上入口通道/);
}

// Verify the actual approach at the junction before checking the direction text.
// 先核对岔路的接线位置，再检查文字中的坡向。
function checkPassageExits(directions) {
  const camp = 'grace_altus_plateau_mt_gelmir_';
  const exit = (a, b) => directions.find(([from, to]) => from === a && to === b);
  const [, , climb, warnings, steps] = exit(camp + 'ninth_mt_gelmir_campsite', camp + 'road_of_iniquity');
  assert.equal(steps.after.routeId, 'walk-1ae14da4b88f8c');
  assert.deepEqual([steps.after.part, steps.after.point], [1, 47]);
  assert.match(climb, /往西北.*上坡.*转向南下坡/);
  assert.match(warnings.join(''), /无法原路跳回/);
  const [, , ride, gates] = exit('grace_mountaintops_of_the_giants_hidden_path_to_the_haligtree', 'grace_grand_lift_of_rold');
  assert.match(ride, /高举秘密符节.*下层.*22 米/);
  assert.match(gates.join(''), /左右两半.*双扇门已打开/);
  const [, , sewer, access] = exit('grace_avenue_balcony', 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside');
  const extended = exit('grace_avenue_balcony', 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside')[4]?.after?.prefix;
  assert.match(sewer, extended ? /第一架梯子下井.*铁门.*第二架梯子.*木门.*第三架长梯/ : /顺梯下井.*铁门.*木门.*顺长梯/);
  assert.match(access.join(''), /王城尚未化灰.*井底一侧/);
}

// Check direction-specific landings separately from the legacy place-name graph.
// 区分地名参考和实际通行方向，逐项核对正反走法的落脚点。
function checkCliffRoutes({pairs, restrictions, waypoints: {edges, directions},
  gelmirDescent = 'walk-d6ac6e134dcb20', rhiaReturn = false}) {
  const bearing = (a, b) => directions.find(([from, to]) => from === a && to === b);
  const stop = trail => [trail.routeId, trail.part, trail.point];
  const town = 'grace_land_of_the_tower_belurat_tower_settlement_';
  const stage = town + 'stagefront', altar = town + 'small_private_altar';
  for (const [from, to, id] of [
    [stage, altar, 'grace-0efce11e69aef0'],
    [altar, stage, 'grace-22ec85ca95a142'],
  ]) {
    assert.equal(pairs[from]?.[to], id, id);
    assert.equal(restrictions.gates[id], undefined, id);
    assert(!bearing(from, to), id);
  }

  const cliff = 'grace_stormveil_cliffside', gate = 'grace_stormveil_main_gate';
  assert(!pairs[cliff]?.[gate] && !bearing(cliff, gate), cliff);
  assert(!edges.some(([a, b]) => a === cliff && b === gate), cliff);
  const cellar = bearing(cliff, 'grace_stormveil_rampart_tower');
  assert.match(cellar[2], /暗室.*生锈钥匙.*开门.*长梯.*木道/);
  assert.match(cellar[3].join(''), /生锈钥匙.*酒窖/);
  assert.deepEqual(stop(cellar[4].before), ['walk-1eb8e66f66c011', 2, 25]);
  assert.deepEqual(stop(cellar[4].after), ['walk-7ce1d98d7e4404', 0, 24]);

  // The bridge approach changes on the descent. Only the upper landing is shared.
  // 从高处返回石桥时会绕到桥南侧，因此只有长梯顶端的落脚点相同。
  const camp = 'grace_altus_plateau_mt_gelmir_';
  const first = camp + 'first_mt_gelmir_campsite', ninth = camp + 'ninth_mt_gelmir_campsite';
  const up = bearing(first, ninth)[4], down = bearing(ninth, first)[4];
  assert.deepEqual(stop(up.before), ['walk-d6ac6e134dcb20', 1, 11]);
  assert.deepEqual(stop(down.after), [gelmirDescent, 0, 43]);
  assert.deepEqual(up.after, down.before);

  const bridge = camp + 'bridge_of_iniquity', bower = 'grace_altus_plateau_main_bower_of_bounty';
  const descent = 'grace-0a23e785105a6f';
  assert.equal(pairs[bridge]?.[bower], descent);
  assert.deepEqual(restrictions.gates[descent], ['session:solo-play']);
  assert(!pairs[bower]?.[bridge] && !bearing(bower, bridge) && !bearing(bridge, bower), descent);

  if (!rhiaReturn) {
    const ledge = bearing(rhia, coastCross);
    assert.match(ledge[2], /朝南跳上.*低岩沿.*往西上坡/);
    assert.deepEqual(stop(ledge[4].before), ['walk-291e5ac3901375', 0, 74]);
    assert.deepEqual(stop(ledge[4].after), ['walk-86039c8637b7a4', 0, 30]);
    assert.equal(ledge[4].after.join, true);
  }

  for (const [from, to, requirement] of [
    ['grace_crumbling_beast_grave', 'grace_crumbling_beast_grave_depths', /只能下跳/],
    ['grace_scadu_altus_abyssal_woods_divided_falls', 'grace_scadu_altus_midra_s_manse_manse_hall', /单向落差.*无法骑乘/],
  ]) {
    const entry = bearing(from, to);
    assert.match(entry[3].join(''), requirement, to);
    assert(entry[4].before && entry[4].after, to);
    assert(!bearing(to, from) && !pairs[to]?.[from], to);
  }
}

// The mine extends a surveyed landing. Check every point before reusing its junctions.
// 矿道入口沿原有实测路线延伸，复用岔口前须逐点核对原路。
async function checkMineLanding(edition, restrictions, stop, track, origin) {
  const {prefix} = stop;
  assert.equal(prefix.routeId, 'walk-b3035fa5744a65');
  assert.equal(stop.routeId, 'walk-27d630353f18dc');
  assert.equal(track.evidence.digest, 'e4ebf95039a0f446440f46410c3fd8b1dc437c1e88edff1b1d5ed088566e99c3');
  const original = await readTrack(edition, prefix.routeId, origin);
  const upper = trailStop(original, prefix, true);
  const lower = trailStop(track, stop, true);
  assert.equal(upper, original.stops.at(-1));
  assert.equal(track.stops.indexOf(lower), 92);
  assert.equal(Math.round((lower.distance - upper.distance) * 1000), 72233);
  assert.deepEqual(original.evidence.parts, [track.evidence.parts[0]]);
  assert.deepEqual(original.trace.parts[0].points, track.trace.parts[0].points);
  assert(!original.trace.parts[0].frame && !track.trace.receipt.crossMap);
  assert(track.trace.parts.every(part => !part.frame));
  assert(track.evidence.parts.every(part => part.reverse && part.floor === 'm39_20_00_00'));
  assert.deepEqual(track.evidence.links, [
    {kind: 'paired_lift', forward: true, reverse: true, rise: -116.0837, meters: 0},
    {kind: 'ladder', forward: true, reverse: true, rise: -7.7202, meters: 0},
  ]);
  for (const id of [prefix.routeId, stop.routeId]) {
    assert(!restrictions.oneWay.includes(id));
    for (const key of ['gates', 'thresholds', 'terrain', 'returns', 'returnVia'])
      assert.equal(restrictions[key]?.[id], undefined, id);
  }
}

// Keep the roof crossing outside the solid span and stop at the last surveyed street anchor.
// 屋顶跨越保留文字指引，实线停在街面最后一处经过复核的落脚点。
function checkLowWall(track, stop) {
  const end = trailStop(track, stop, false);
  const start = track.stops[8];
  assert.equal(track.evidence.digest, '03a75a34bc0da5057a01d8ba59c31718d716d92d59871394488b4eadea45005b');
  assert.equal(track.evidence.parts[0].floor, 'm11_00_00_00');
  assert.deepEqual(track.evidence.links, []);
  assert.deepEqual(start.position, [-206.6116, -57.5005, -171.6988]);
  assert.equal(end, track.stops[14]);
  assert.deepEqual(end.position, [-232.4425, -57.5063, -159.6855]);
  assert.equal(Math.round((end.distance - start.distance) * 1000), 34022);
}

// Review the action and the approach independently. An equal height alone cannot identify a fork.
// 分别复核跨越和此前的街道。岔口必须同时匹配地面锚点和三维坐标。
async function checkWellRim(edition, restrictions, stop, track, origin) {
  const {prefix} = stop;
  const street = await readTrack(edition, prefix.routeId, origin);
  checkLowWall(street, prefix);
  const {trace, evidence, stops} = track;
  const rim = trailStop(track, stop, false);
  assert.equal(rim, stops.at(-1));
  assert.equal(evidence.digest, 'b791f6a7389aaf65bd0a1396830c295cea73e3a8a2f4904d9011fbcc1e520664');
  assert.equal(evidence.canDepart, false);
  assert.throws(() => trailStop(track, stop, true));
  assert.deepEqual(evidence.links, [
    {kind: 'stone_steps', forward: true, reverse: false, rise: -6.5924, meters: 0},
  ]);
  assert.equal(evidence.parts.length, 2);
  assert(evidence.parts.every(part => part.floor === 'm11_00_00_00' && part.reverse));
  assert(!trace.receipt.crossMap && trace.parts.every(part => !part.frame));
  assert.deepEqual(stops.slice(0, 15), street.stops.slice(0, 15));
  assert.deepEqual(stops[15].position, [-232.6926, -57.4962, -159.3994]);
  assert.equal(Math.round((stops[15].distance - stops[14].distance) * 1000), 380);
  const [jump] = trace.receipt.gaps;
  assert.equal(trace.receipt.gaps.length, 1);
  assert.equal(jump.reason, 'stone_steps');
  assert.deepEqual(jump.footholds, [
    [-234.5236, -57.422, -157.3045], [-236.6797, -56.74, -156.0791],
    [-239.2903, -59.323, -156.536], [-244.4883, -65, -155.5143],
    [-247.0615, -65, -155.4534], [-249.5738, -65, -152.8194],
    [-249.3438, -65, -152.5294], [-247.8368, -64.0886, -150.6502],
  ]);
  assert.deepEqual(trace.parts[1].points, [jump.footholds.at(-1), jump.footholds.at(-1)]);
  assert.equal(stops.at(-2).key, rim.key);
  assert.equal(stops[15].distance, rim.distance);
  const actions = trace.guide.steps.filter(step => step[7]);
  assert.equal(actions.length, 1);
  assert.deepEqual(actions[0].slice(0, 3), [0, 15, 0]);
  assert.equal(actions[0][7], '衔接');
  assert.equal(actions[0][4], jump.detail);
  assert.match(actions[0][5], /挪半步.*东北跳上井沿/);
  for (const id of [prefix.routeId, stop.routeId]) {
    assert(!restrictions.oneWay.includes(id));
    for (const key of ['gates', 'thresholds', 'terrain', 'returns', 'returnVia'])
      assert.equal(restrictions[key]?.[id], undefined, id);
  }
}

// The wooden door is outside the measured span. Reverse only the last ladder and its approach.
// 实线止于木门内侧，反向使用的只有末段长梯和实测地面。
async function checkRoadsideLanding(edition, restrictions, stop, track, origin) {
  const {prefix} = stop;
  assert.equal(prefix.routeId, 'walk-8cbf40fb74e9ce');
  assert.equal(stop.routeId, 'walk-2fc7cfac4f607b');
  const original = await readTrack(edition, prefix.routeId, origin);
  const low = trailStop(original, prefix, true);
  const high = trailStop(track, stop, true);
  assert.equal(low, original.stops.at(-1));
  assert.equal(high, track.stops[10]);
  assert.equal(track.evidence.digest, 'e7f7278505365beaf62fb580867edfc7d5bf3cb780f9b4e4e4d6c7c0751baa09');
  assert.deepEqual(original.evidence.parts, [track.evidence.parts[0]]);
  assert.deepEqual(original.trace.parts[0].points, track.trace.parts[0].points);
  assert.equal(Math.round((high.distance - low.distance) * 1000), 8535);
  assert.deepEqual(low.position, [-151.6689, -98.551, -186.6159]);
  assert.deepEqual(track.trace.parts[1].points[0], [-152.376, -88.5412, -187.323]);
  assert.deepEqual(high.position, [-160.5155, -88.4311, -189.8898]);
  assert.deepEqual(track.evidence.links, [
    {kind: 'ladder', forward: true, reverse: true, rise: 10.0098, meters: 0},
  ]);
  assert(track.evidence.parts.every(part => part.reverse && part.floor === 'm35_00_00_00'));
  assert(!track.trace.receipt.crossMap && track.trace.parts.every(part => !part.frame));
  for (const id of [prefix.routeId, stop.routeId]) {
    assert(!restrictions.oneWay.includes(id));
    for (const key of ['gates', 'thresholds', 'terrain', 'returns', 'returnVia'])
      assert.equal(restrictions[key]?.[id], undefined, id);
  }
}

async function checkWalkBook({edition, passages, fragments}, baseline, catalog) {
  const {restrictions, waypoints, ...walks} = await edition.registry('grace-walks');
  const survey = surveys[edition.version.programVersion];
  if (hasMixedRoutes(edition.version.programVersion, 134)) await checkRidgeApproaches(edition, catalog, restrictions);
  const expected = withPassages(await baseline.registry('grace-walks'), passages, survey?.alternatives);
  const earlier = priorWalks(survey?.mineOutlet ? checkMineReturns(restrictions, survey.mineIndex, survey.cryptOutlet) : restrictions,
    hasMixedRoutes(edition.version.programVersion, 127));
  survey?.verify?.({...walks, restrictions: earlier, waypoints, catalog, programVersion: edition.version.programVersion});
  if (hasMixedRoutes(edition.version.programVersion, 56)) checkCastlePassages({pairs: walks.pairs, restrictions, waypoints});
  if (hasMixedRoutes(edition.version.programVersion, 57)) {
    const book = {...walks, restrictions, waypoints};
    checkRedmanePassages(book);
    checkArenaDescents(book);
    if (hasMixedRoutes(edition.version.programVersion, 59)) checkAltusEncounters(book);
    if (hasMixedRoutes(edition.version.programVersion, 98)) checkDivinityEncounter(book);
    if (hasMixedRoutes(edition.version.programVersion, 99)) checkPromenadeEncounter(book);
    if (hasMixedRoutes(edition.version.programVersion, 100)) checkMalikethEncounter(book);
    if (hasMixedRoutes(edition.version.programVersion, 76)) checkDivineBridgePassages(book);
  }
  if (survey?.notices) expected.notices = await checkNotices(walks.notices, expected.notices, passages, survey.notices);
  assert(isDeepStrictEqual(walks, expected), 'grace-walks');
  const required = hasWaypoints(edition.version.programVersion);
  assert.equal(waypoints !== undefined, required, 'waypoint edition');
  if (required || restrictions !== undefined) {
    assert(restrictions, 'missing walk restrictions');
    assert.equal(await digest(Buffer.from(JSON.stringify(restrictions))),
      survey?.restrictions ?? 'a389bc96fc6b61c871f24b768bf4c37976ffd477af6a6717d119e4620844f03a', 'walk restrictions');
  }
  if (!required) return expected;
  // Check the reviewed subset against the original direction and conditions, independent of the packer.
  // 根据原始路网逐项核实方向和通行条件，独立检查选入玩家包的参考路段。
  let original = waypoints;
  if (survey) {
    assert.equal(await digest(Buffer.from(JSON.stringify(waypoints))), survey.complete, 'passage directions');
    const {edges, nodes, ash} = waypoints;
    const phased = hasMixedRoutes(edition.version.programVersion, 79);
    assert.equal(ash !== undefined, phased, 'capital phases');
    // Include phase-specific bearings in all anchor, turn and duplicate checks.
    // 灰城指引也要逐条核对实线两端、转角和重复登记。
    const directions = phased ? [...waypoints.directions, ...ash.directions] : waypoints.directions;
    if (phased) await checkAshPickups(edition, ash.arrivals, catalog || await edition.registry('catalog'));
    const used = new Set(edges.flat());
    original = {edges, nodes: Object.fromEntries(Object.entries(nodes).filter(([id]) => used.has(id)))};
    assert.equal(Object.keys(nodes).length - Object.keys(original.nodes).length, survey.landmarks ?? 14, 'new landmarks');
    assert.equal(edges.length, survey.edges, 'reference edges');
    assert.equal(directions.length, survey.directions, 'reference directions');
    // Resolve both ends against public route files. The exit is walked in reverse.
    // 从成品路线逐端回读实线，核对接回终点的路段是否允许反向通行。
    const unused = new Set(fragments.keys());
    let approaches = 0, joins = 0;
    for (const [from, to, , , trails] of directions) {
      for (const [side, stop] of Object.entries(trails ?? {})) {
        assert(side === 'before' || side === 'after');
        const reverse = side === 'after';
        const track = await readTrack(edition, stop.routeId, reverse ? to : from);
        assert(trailStop(track, stop, reverse).distance > 0, stop.landmark);
        if (!reverse && stop.routeId === 'walk-76fdb3a40aa94c' && hasMixedRoutes(edition.version.programVersion, 119))
          checkLowWall(track, stop);
        if (Object.hasOwn(stop, 'prefix')) {
          assert(stop.join === true && !stop.throughText);
          if (!reverse) {
            assert(hasMixedRoutes(edition.version.programVersion, 120));
            assert.equal(from, 'grace_avenue_balcony');
            assert.equal(to, 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside');
            await checkWellRim(edition, restrictions, stop, track, from);
          } else if (from === 'grace_avenue_balcony') {
            assert(hasMixedRoutes(edition.version.programVersion, 118));
            assert.equal(to, 'grace_leyndell_royal_capital_subterranean_shunning_grounds_underground_roadside');
            await checkRoadsideLanding(edition, restrictions, stop, track, to);
            // The old landing also starts the route to the Lower Capital Church.
            // 旧梯脚同时供前往王城底层教堂的路线使用。
            assert(fragments.has(stop.prefix.routeId));
          } else {
            assert.equal(from, 'grace_liurnia_of_the_lakes_main_ravine_veiled_village');
            assert.equal(to, 'grace_liurnia_of_the_lakes_ruin_strewn_precipice_ruin_strewn_precipice');
            await checkMineLanding(edition, restrictions, stop, track, to);
            assert(unused.delete(stop.prefix.routeId), stop.prefix.routeId);
          }
          joins++;
        } else if (stop.join !== undefined) {
          assert.equal(stop.join, true);
          assert(!stop.throughText && !stop.part && track.evidence.canDepart, stop.landmark);
          assert.equal(track.evidence.parts.length, 1);
          assert(track.evidence.parts[0].reverse && !track.trace.parts[0].frame, stop.landmark);
          joins++;
        }
        unused.delete(stop.routeId);
        approaches++;
      }
    }
    if (survey.turns !== undefined) {
      const {graces} = await edition.registry('player-guide');
      assert.equal(checkTurns(directions, graces, waypoints.switches), survey.turns, 'surveyed turns');
    }
    // A preview ends at a portal or the foot of a drop. It cannot supply a walking direction.
    // 预览在传送门或跳落点下方结束。两处都不能提供穿越障碍的步行路线。
    for (const [routeId, {from, entrance}] of fragments) {
      if (!entrance) continue;
      assert(unused.delete(routeId), routeId);
      const track = await readTrack(edition, routeId, from);
      const {meters, landmark = '神授桥传送门', ...anchor} = entrance;
      const stop = {routeId, ...anchor, landmark};
      assert.equal(Math.round(trailStop(track, stop, false).distance), meters, routeId);
      assert.equal(track.trace.parts[0].points.length, anchor.point + 1, routeId);
    }
    assert.equal(unused.size, 0, 'orphan approach');
    assert.equal(joins, survey.joins ?? 0, 'pickup junctions');
    assert.equal(approaches, survey.approaches ?? 0, 'measured approaches');
    for (const [from, to] of [...edges, ...directions]) {
      assert(!Object.hasOwn(expected.pairs[from] ?? {}, to), 'duplicate reference: ' + from + ' → ' + to);
    }
  }
  assert.equal(await digest(Buffer.from(JSON.stringify(original))),
    survey?.references ?? waypointDigest, 'reviewed waypoints');
  const {edges} = await baseline.registry('player-search');
  const open = new Set(edges.filter(([, , gates]) => !gates.length).map(([from, to]) => JSON.stringify([from, to])));
  for (const pair of waypoints.edges) assert(open.has(JSON.stringify(pair)), pair.join(' → '));
  return expected;
}

// Bind each distance correction to the original site, its recorded status and both route files.
// 每处里程修订都要核对原地点、登记等级和修改前后的路线文件。
async function reviewRecordedStops(current, original, candidate, baseline, review, stops) {
  const previous = new Map(original.sources.flatMap(row => row.sites.map(site => [site.siteId, site.access])));
  const bindings = [];
  let total = 0;
  const sources = current.sources.map(row => ({...row, sites: row.sites.map(site => {
    const before = previous.get(site.siteId);
    const {level, routeId, origin, meters} = site.access;
    if (level !== 'recorded' || before?.meters === meters) return site;
    assert.equal(before?.level, 'recorded', site.siteId);
    assert.deepEqual(site.access, {...before, meters}, routeId);
    const count = before.meters - meters;
    assert(Number.isSafeInteger(count) && count > 0 && !stops.has(routeId), routeId);
    const hashes = [baseline, candidate].map(pack => pack.entries.get(routeId).sha256);
    bindings.push([routeId, [row.sourceId, site.siteId, origin, before.meters, meters, ...hashes]]);
    stops.set(routeId, {origin, meters, stops: count});
    total += count;
    return {...site, access: before};
  })}));
  assert.equal(stops.size, review.routes, 'recorded routes');
  assert.equal(total, review.stops, 'stationary positions');
  const ordered = Object.fromEntries(bindings.sort(([a], [b]) => a < b ? -1 : 1));
  assert.equal(await digest(Buffer.from(JSON.stringify(ordered))), review.bindings, 'recorded stops');
  return {...current, sources};
}

export async function checkProjection(candidate, baseline, table, review, consequences, grants, graceNotes, rewardNames) {
  if (consequences !== undefined) assert(table && review, 'Consequences require category and bell reviews');
  const {edition, manifest} = candidate;
  const annotated = Boolean(graceSchema(manifest.programVersion));
  assert.equal(Boolean(grants), annotated || manifest.programVersion === '1.0.0-alpha.18', 'Unexpected or missing --shared-grants');
  assert.equal(Boolean(graceNotes), annotated, 'Unexpected or missing --grace-notes');
  assert.equal(Boolean(rewardNames), annotated, 'Unexpected or missing --reward-names');
  if (grants) assert(consequences, 'Shared grants require the quest review');
  const old = baseline.edition;
  assert.equal(manifest.projection, 'player');
  assert.equal(baseline.manifest.projection, undefined);
  const changed = ['resources', 'statistics', 'programVersion', 'toolVersion', 'projection'];
  // Published shortcuts are verified against their original tracks in adjacentReview.
  // 取物支路检查会逐条对照原轨迹，核实清单中公布的赐福近路。
  if (hasMixedRoutes(manifest.programVersion, 103)) {
    assert(Array.isArray(manifest.transit) && manifest.transit.length);
    changed.push('transit');
  }
  const same = Object.keys(baseline.manifest).filter(key => !changed.includes(key));
  assert.equal(baseline.manifest.audience, 'internal');
  fields(manifest, {...baseline.manifest, audience: edition.audience}, same, 'manifest', changed);
  const keys = Object.keys(baseline.manifest.resources).filter(key => !['player-search', 'walk-index'].includes(key));
  const annotations = {};
  const survey = surveys[manifest.programVersion];
  if (hasMixedRoutes(manifest.programVersion, 55)) {
    const terrain = await checkTerrain(candidate, survey.terrain);
    keys.push(...terrain.keys);
    annotations.terrain = terrain.counts;
  }
  checkUniqueKeys(Object.keys(manifest.resources), keys, 'resource');
  let current = table && await edition.registry('catalog');
  const graces = await checkWalkBook(candidate, old, current);
  if (hasMixedRoutes(manifest.programVersion, 72)) current = originalStorehouseLabel(current);
  for (const key of keys) {
    if (key === 'catalog' && table) continue;
    if (['catalog', 'featured'].includes(key) || key.startsWith('maps/')) {
      const archived = await old.resource(key);
      const expected = key === 'featured' && hasMixedRoutes(manifest.programVersion, 72)
        ? revisedStorehouseGuide(archived) : archived;
      assert.equal(Buffer.compare(await edition.resource(key), expected), 0, key);
    }
  }
  const catalog = await old.registry('catalog');
  const sources = await old.registry('player-sources');
  const approved = review ? await withBellReview(catalog, sources, review, grants?.evidenceSha256) : catalog;
  const {catalog: expected, counts: sharedGrants} = grants
    ? withGrantReview(approved, sources, grants) : {catalog: approved};
  const scenes = groupsScenes(manifest.programVersion);
  if (grants) assert.deepEqual(sharedGrants, scenes
    ? {sources: 317, claims: 303, aliases: 332, split: 3, previousClaims: 335, sequences: 6}
    : {sources: 33, claims: 28, aliases: 35, split: 3, previousClaims: 38, sequences: 6}, 'Shared grant coverage');
  if (hasMixedRoutes(manifest.programVersion, 117))
    current = await reviewApproaches(edition, current,
      hasMixedRoutes(manifest.programVersion, 119), hasMixedRoutes(manifest.programVersion, 120),
      hasMixedRoutes(manifest.programVersion, 121), hasMixedRoutes(manifest.programVersion, 124),
      hasMixedRoutes(manifest.programVersion, 125), hasMixedRoutes(manifest.programVersion, 126),
      hasMixedRoutes(manifest.programVersion, 127));
  if (hasMixedRoutes(manifest.programVersion, 115))
    current = await reviewLandings(edition, current, hasMixedRoutes(manifest.programVersion, 116),
      hasMixedRoutes(manifest.programVersion, 127));
  const stops = new Map();
  const stationary = survey?.stationary;
  if (stationary) {
    current = await reviewRecordedStops(current, expected, candidate, baseline, stationary, stops);
    annotations.stationary = {routes: stationary.routes, stops: stationary.stops};
  }
  const pickups = survey?.pickups;
  if (pickups) {
    current = await reviewPickupSites(current, expected, pickups, candidate.pickups);
    const {routes, sites, rebuilt, jumps, seams, ladders} = pickups;
    annotations.pickups = {routes, sites, rebuilt, jumps, seams, ...(ladders && {ladders}),
      ...(pickups.descents && {descents: pickups.descents}),
      ...(pickups.branches && {branches: pickups.branches}),
      ...(pickups.liftStops && {liftStops: pickups.liftStops}),
      ...(pickups.stairDescents && {stairDescents: pickups.stairDescents}),
      ...(pickups.detours && {detours: pickups.detours}),
      ...(pickups.arcades && {arcades: pickups.arcades}),
      ...(pickups.measuredFloors && {measuredFloors: pickups.measuredFloors}),
      ...(pickups.groundApproaches && {groundApproaches: pickups.groundApproaches}),
      ...(pickups.moatBranches && {moatBranches: pickups.moatBranches}),
      ...(pickups.preserved && {preserved: pickups.preserved})};
  }
  if (edition.audience === 'public') {
    assert.equal(current.audience, 'public');
    assert(!Object.hasOwn(current, 'inputs') && !Object.hasOwn(current, 'evidence'), 'private catalog evidence');
    current = {...current, audience: expected.audience, inputs: expected.inputs, evidence: expected.evidence};
  }
  if (annotated) {
    if (hasRestoredGraces(manifest.programVersion)) {
      const guide = hasMixedRoutes(manifest.programVersion, 62) ? await edition.registry('player-guide') : undefined;
      current = originalPositions(current, expected, graceNotes, guide);
    }
    const notes = checkGraceNotes(current, expected, graceNotes, manifest.programVersion);
    const names = checkRewardNames(current, expected, sources, rewardNames);
    const mapped = graceNotes.schema === 'grace-notes@2';
    const coverage = mapped ? {layers: 200, seeAlso: 165, landmarks: 23, mapped: 22} :
      {layers: 197, seeAlso: 48, landmarks: 9};
    assert.deepEqual(notes.counts, {unplaced: 200, ...coverage}, 'Grace notes');
    assert.equal(graceNotes.rows.filter(row => row.seeAlsoArea).length, mapped ? 63 : 0, 'Grace districts');
    assert.deepEqual(names.counts, {menus: 90, alternateNames: 62, corrections: 1}, 'Reward names');
    current = {...current, graces: notes.graces, sources: names.sources};
    annotations.graceNotes = notes.counts;
    annotations.rewardNames = names.counts;
  }
  if (scenes) {
    const groups = new Map();
    const checked = current.sources.map(source => {
      const sites = source.sites.map(({sameSpot, ...site}) => {
        const raw = sources.sites[site.siteId];
        assert.equal(sameSpot, raw.sameSpot, site.siteId);
        if (sameSpot) {
          const maps = groups.get(sameSpot) ?? new Set();
          maps.add(raw.map);
          groups.set(sameSpot, maps);
        }
        return site;
      });
      return {...source, sites};
    });
    current = {...current, sources: checked};
    assert.equal(groups.size, 3804);
    assert([...groups.values()].every(maps => maps.size === 2));
    annotations.sceneGroups = groups.size;
  }
  const categories = table ? checkCategories(current, expected, table, consequences) : undefined;
  const reviewed = consequences && Object.values(consequences.entries);
  const launchItems = await checkKeys(catalog.items.map(row => row.id));
  const routes = new Map();
  const counts = checkSources(await edition.registry('player-sources'), sources, catalog, routes,
    hasRestoredGraces(manifest.programVersion));
  const bookmarks = await checkBookmarks(edition, old, routes, sources);
  const variants = checkGraces(routes, graces);
  // Reserve the surveyed fragments for direction text and entrance previews.
  // 独立实测的局部路线只供文字指引和入口预览使用。
  for (const [key, {from}] of candidate.fragments) {
    assert(!routes.has(key) && !baseline.entries.has(key), key);
    routes.set(key, from);
  }
  checkUniqueKeys(candidate.entries.keys(), routes.keys(), 'selected route');
  // Source and bookmark checks enumerate the original departures. Only a reviewed pickup may move.
  // 来源和收藏检查登记的是原出发点。只有通过改道复核的取物路线才允许更换出发点。
  for (const [key, origin] of routes) {
    const pickup = candidate.pickups.get(key);
    if (pickup?.priorOrigin) assert.equal(pickup.priorOrigin, origin, key);
    assert.equal(candidate.entries.get(key).origin, pickup?.priorOrigin ? pickup.origin : origin, key);
    if (candidate.passages.has(key) || candidate.fragments.has(key)) assert(!baseline.entries.has(key), key);
    else assert.equal(baseline.entries.get(key)?.origin, origin, key);
  }
  const connections = await checkConnections(candidate, baseline, variants);
  // Recorded stops keep their old junctions. Include them only after the unchanged proofs have passed.
  // 原地站位沿用旧的接续凭据。逐项核对凭据后，再登记需要复核里程的路线。
  for (const [id, record] of stops) {
    assert(!candidate.pickups.has(id), id);
    candidate.pickups.set(id, record);
  }
  return {launchItems, categories, sharedGrants, ...annotations, ...(reviewed && {consequences: reviewed.length,
    relatedItems: reviewed.reduce((sum, row) => sum + row.related.length, 0)}),
    selected: routes.size, omitted: baseline.entries.size + candidate.passages.size + candidate.fragments.size - routes.size,
    ...(candidate.fragments.size && {approaches: [...candidate.fragments.keys()]}),
    ...(candidate.passages.size && {added: [...candidate.passages.keys()]}),
    bookmarks, graces: Object.keys(graces.routes).length, variants: variants.size, connections, ...counts};
}

export async function checkConnections(candidate, baseline, variants) {
  const survey = surveys[candidate.manifest.programVersion];
  const review = survey?.pickups;
  const crossings = survey?.prefixes ? new Map() : undefined;
  const covered = new Set();
  for (const key of Object.keys(candidate.manifest.resources)) {
    if (!key.startsWith('connections/')) continue;
    const current = JSON.parse(Buffer.from(await candidate.edition.resource(key)));
    const old = JSON.parse(Buffer.from(await baseline.edition.resource(key)));
    for (const id of Object.keys(old)) assert(!variants.has(id), 'Unexpected proof on variant: ' + id);
    for (const [id, proof] of Object.entries(current)) {
      assert(!variants.has(id), 'Unexpected proof on variant: ' + id);
      assert(!covered.has(id) && proof.routeId === id, id);
      assert.equal(proof.digest, candidate.entries.get(id)?.sha256, id);
      assert.equal(key.slice(-2), candidate.entries.get(id).prefix, id);
      const approval = candidate.passages?.get(id);
      const segment = candidate.fragments?.get(id);
      if (segment) {
        assert(!Object.hasOwn(old, id), id);
        assert.equal(await digest(Buffer.from(JSON.stringify(proof))), segment.proof, id);
      } else if (approval) {
        assert(!Object.hasOwn(old, id), id);
        // Measured passages pin exact floors. Only legacy tile references use the shared outdoor frame.
        // 实测通道按核准的支撑面逐段核对。旧表里的野外地块沿用统一坐标系。
        const parts = approval.parts.map(([tile, count], index) => ({
          floor: approval.floors?.[index] ?? (/^m6[01](?:_|$)/.test(tile) ? tile.slice(0, 3) : tile),
          reverse: false, anchors: Array(count).fill(null),
        }));
        if (survey?.outlets) checkOutletAnchors(id, proof, parts, crossings, review?.passageTurns);
        if (survey?.wheel) checkWheelLanding(id, proof, parts);
        if (id === ellac) {
          const anchors = proof.parts[1].anchors;
          assert.equal(anchors.length, parts[1].anchors.length);
          assert.equal(await digest(Buffer.from(JSON.stringify(anchors))),
            '593306f6545d98d3aaf7ef60f986048a8340d5a35b5b7022c3c0cf7a6aad9675', id);
          parts[1].anchors = anchors;
        }
        assert.deepEqual(proof, {routeId: id, digest: approval.sha256, canDepart: false, parts, links: approval.links}, id);
      } else {
        assert(Object.hasOwn(old, id), id);
        assert.equal(old[id].digest, baseline.entries.get(id)?.sha256, id);
        const pickup = candidate.pickups?.get(id);
        if (pickup) pickup.proof = proof;
        if (!pickup || pickup.preserved || pickup.detour || pickup.liftStop || pickup.stairDescent || pickup.arcade || pickup.measuredFloor || pickup.priorOrigin) {
          checkPickupChange(id, proof, old[id], pickup, review?.caves);
        }
      }
      covered.add(id);
    }
  }
  checkUniqueKeys([...covered, ...variants], candidate.entries.keys(), 'connection');
  if (review) {
    const rules = review.returnArenas || review.groundApproaches
      ? (await candidate.edition.registry('grace-walks')).restrictions : undefined;
    const earlier = priorWalks(survey?.mineOutlet ? checkMineReturns(rules, survey.mineIndex, survey.cryptOutlet) : rules,
      hasMixedRoutes(candidate.edition.version.programVersion, 127));
    await verifyPickupProofs(candidate.pickups, baseline.entries, review, earlier);
    if (survey?.wheel) checkWheelPickups(candidate.pickups, rules);
    if (crossings) checkPrefixPickups(candidate.pickups, rules, crossings);
    if (review.passageTurns) checkTurnPickups(candidate.pickups, rules, crossings, review.passageTurns);
  }
  survey?.verifyReturns?.(candidate.pickups);
  return covered.size;
}
