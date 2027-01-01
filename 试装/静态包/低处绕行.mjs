import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {bypasses} from './王城外围跨步.mjs';
import {anchoredDescents, gelmirDescents, gladeDescents, measuredDescents, mistwoodDescents, originalDescents} from './实测跳落.mjs';
import {checkUniqueKeys} from '../../辅助/逐项核对.mjs';

// The approved list is independent of the candidate manifest. A missing or unexpected detour fails the audit.
// 复核名单独立于候选清单，绕行路线有增减就会被检出。
const detours = new Set([
  'walk-0009ec17113713', 'walk-001def3578e833', 'walk-004b0d6c5632bb', 'walk-00c50291b92432',
  'walk-01db4b02ebef76', 'walk-01ed45732866f4', 'walk-02d3ac8e602bd0', 'walk-03ea52db340642',
  'walk-03ff17b4c9d845', 'walk-05179eefa7956f', 'walk-0570baa603b77f', 'walk-0611d57b119c1b',
  'walk-068afeefa89b55', 'walk-06a399374b78e9', 'walk-06a44cb5f21f95', 'walk-0759ee7dde7a92',
  'walk-07f566ab2814e3', 'walk-09da67c102a052', 'walk-09dc4c1f37b695', 'walk-09f2d34f9dbffc',
  'walk-0cebbd5f327ca6', 'walk-0d789aeb3cebe4', 'walk-0ed2456c8ba5f1', 'walk-0fc6ed98ccde52',
  'walk-101f29ab037b21', 'walk-105527a0eb827d', 'walk-11652b2587362c', 'walk-11afd203dffc7d',
  'walk-139373c75cd7d1', 'walk-14fc4510aa386f', 'walk-151f3ca7821c37', 'walk-156795908c68bd',
  'walk-162dbf4245ac1c', 'walk-1681a74c9d0b0f', 'walk-170fda17b26583', 'walk-171ce5a4d6bdd6',
  'walk-173e0e93ed58eb', 'walk-1747feb3339b2b', 'walk-175bfa34445873', 'walk-1786e0a1048f1b',
  'walk-17d7ff5dea573d', 'walk-1808c7777ae9fb', 'walk-197a910d7a712f', 'walk-197f0af24da36a',
  'walk-19ab4e9da02228', 'walk-1a25020f683d74', 'walk-1a49fdaac8e354', 'walk-1a827356cc6700',
  'walk-1aaa4a264f5cf9', 'walk-1abd6dd338b060', 'walk-1c57b0d72f1067', 'walk-1c9e3da4893c93',
  'walk-1cda2ba87b1075', 'walk-1d7b35aa1a6908', 'walk-1e3ebbaf22b91e', 'walk-1e481d72f6059c',
  'walk-1f037933e304e4', 'walk-1f5b70b97b48bb', 'walk-1f74e536f0201e', 'walk-2051d1629ebf9b',
  'walk-20fed49539933d', 'walk-21047bbb8c5545', 'walk-2167693e8d6923', 'walk-21876773da2915',
  'walk-21c0177a45d616', 'walk-224ef6b5a392e6', 'walk-22b1b7caca60c5', 'walk-22ba5bf29da9e2',
  'walk-2396ca4d6046ca', 'walk-2702ed867712dc', 'walk-2779dc932d9059', 'walk-286734391a8020',
  'walk-28b51a61cf77ba', 'walk-28deda0db8f9c0', 'walk-2abaab2f3c9a07', 'walk-2af0faf9e3f74d',
  'walk-2c426ed14d6a54', 'walk-2c61c5766f9e70', 'walk-2cd8382340e187', 'walk-2d3990e8649cee',
  'walk-2d6b1f913d9274', 'walk-2db78aaecfc092', 'walk-2e009010270739', 'walk-2e916c8dde6094',
  'walk-2f82e9df27db00', 'walk-2fb7b24bc43dad', 'walk-32c7eceab01c40', 'walk-3375096e47874c',
  'walk-3399bffdb04b81', 'walk-343677810275b9', 'walk-354bff0edb0d10', 'walk-365c87aee535a8',
  'walk-37260219527d85', 'walk-373f8d3df09e41', 'walk-3796f1c3d2279b', 'walk-38157696011357',
  'walk-390a74b9dbf287', 'walk-3a0665a3a34116', 'walk-3a5f66d8b2e36b', 'walk-3af7591a90d7d1',
  'walk-3b6ade96efe81c', 'walk-3c002ec2f702ff', 'walk-3c7d60651fe1c7', 'walk-3cb3463c1f5e27',
  'walk-3d33e00558ddc3', 'walk-3dd3c991caedcf', 'walk-3e1a74136fa2e8', 'walk-3e4d4d92d1cf51',
  'walk-3e5a3af5f4cd94', 'walk-3e807fb75492d0', 'walk-3ec51da314cf1e', 'walk-3ec9171ca0a643',
  'walk-3fa78a3fdaca3f', 'walk-3fe7478a3fd5c0', 'walk-4078860f6d8c0c', 'walk-414a89b3275a93',
  'walk-4171a26988e442', 'walk-4248f8865cd9c2', 'walk-45078b03fca4ec', 'walk-4551805bcc73fa',
  'walk-45eced595f84a5', 'walk-46120cff2d3604', 'walk-46faa45602d3f7', 'walk-47a79b74522d99',
  'walk-47d8df2ebe4ace', 'walk-48209ea474073b', 'walk-48adcb2b176f24', 'walk-48bf939fc845e7',
  'walk-48fe137ea82f2b', 'walk-4990090b502e0a', 'walk-4a8e405369fc1d', 'walk-4abd4fb5455da9',
  'walk-4b7a334f2f920f', 'walk-4c19df8b7128a2', 'walk-4c4cfefa25ae4a', 'walk-4ca911403ac7e1',
  'walk-4de3543a11d917', 'walk-4e3a83704563da', 'walk-50541a7ecc1102', 'walk-51753b4c0d02aa',
  'walk-51fa5a6e500d3f', 'walk-5248c7f97da3c3', 'walk-52501056944b1e', 'walk-53773842819b84',
  'walk-5389d2afe5a054', 'walk-539d0073329cad', 'walk-53f0e7a712339f', 'walk-54528a01dfa124',
  'walk-55159fa6a644a5', 'walk-5521a574fbb0fe', 'walk-5555f6672dad19', 'walk-569a26bb5f586d',
  'walk-575d1ebfcd559c', 'walk-577d384750d366', 'walk-577eac46736394', 'walk-585c601e69a4bc',
  'walk-58d3e8957924cf', 'walk-5a3d46f1268172', 'walk-5ad5498fee9153', 'walk-5b2fbb62b2b459',
  'walk-5b9e8020a4980f', 'walk-5bd38ae4dc5aa9', 'walk-5ca8b60c3db556', 'walk-5caed49e5ca4c4',
  'walk-5d60bc08fadb7b', 'walk-5fe1c4f71ba0b2', 'walk-600b6e50e0c4e2', 'walk-603bbb42b1d34f',
  'walk-607c08620eb05b', 'walk-611d4ac64751b7', 'walk-61a38a85535b02', 'walk-61d922b35a5439',
  'walk-62eb7afd8e5e05', 'walk-637980a663a4ba', 'walk-6382f3f4aa37ef', 'walk-63ecd6030e08df',
  'walk-63f8af822f173f', 'walk-6432b874e54c7a', 'walk-65690ec885cba2', 'walk-65f1f8a82089eb',
  'walk-6767512b657e16', 'walk-68b0724740df0c', 'walk-69937fcaf9bd81', 'walk-6a0e64686666a6',
  'walk-6a499f8001ad64', 'walk-6a729fc2f339ba', 'walk-6a88584806ae11', 'walk-6ada5c01f0371e',
  'walk-6b17c0a1aa49d0', 'walk-6be8989d7a019d', 'walk-6bea779eb0e242', 'walk-6c071db3b7c035',
  'walk-6d105d4572b804', 'walk-6d50ed92ab91c2', 'walk-6d6a6db9b59dce', 'walk-6dc987c1dd2a37',
  'walk-6e6a3b7c388286', 'walk-6fb26bd3955349', 'walk-707dd7b3c7705f', 'walk-71d6551e7aa25b',
  'walk-7305f5e67e2116', 'walk-73d2f22f7694ce', 'walk-7411a926a9a404', 'walk-74213ad5e503a4',
  'walk-74aadb8a97d2da', 'walk-74af0ad93cf7a9', 'walk-7549912a6c95de', 'walk-75dc07e48ec7b0',
  'walk-7627f96df8a9a6', 'walk-76eb9e23ceebda', 'walk-7840ac4b2c7c70', 'walk-78eb842ff4d7af',
  'walk-79523b043d4ba3', 'walk-7a29395de5885a', 'walk-7b80d120e83e7f', 'walk-7bb4d0b8698347',
  'walk-7ca282c6ef7a32', 'walk-7d70df2c27b8d1', 'walk-7dd2cfed60e199', 'walk-7e1e1a20f64ed4',
  'walk-7e8fa4a60719db', 'walk-7eb10cf168122d', 'walk-7eb17c22b2ec39', 'walk-7ebae2cae245d4',
  'walk-7fd4c7040dae19', 'walk-80c81c1ab1ec01', 'walk-81f162851bbc6a', 'walk-84b5cf39ad6161',
  'walk-84f6a87627b220', 'walk-8504cc35b8df24', 'walk-865b82179f6613', 'walk-8808922374499b',
  'walk-88e4f0f62408a0', 'walk-891f6911003295', 'walk-89421b4e0c23c9', 'walk-89730dcde5b326',
  'walk-89d397ab0d15a0', 'walk-8a48e071323a9f', 'walk-8aabf9fef06609', 'walk-8b0ac3ff6b2c31',
  'walk-8b0b87e40f07b8', 'walk-8c19f94057ed5a', 'walk-8c9849aab898dc', 'walk-8dc91ddb7f2e2a',
  'walk-8e4c4e2768bee3', 'walk-8fcefdf0ef32b6', 'walk-907d5cd97e0a60', 'walk-90e2dacc8b1d65',
  'walk-91b6d7439b4094', 'walk-932bf831598017', 'walk-9375e5b45c0c5b', 'walk-93d15fcd7700b7',
  'walk-93fbf55c946853', 'walk-94369ba038a56e', 'walk-949dfe57e34a6e', 'walk-95450b8391ed4d',
  'walk-959de536d73500', 'walk-95a2d6ffbe326b', 'walk-9645878a3ded6a', 'walk-9727e1a6b2a21c',
  'walk-98d6becca6edca', 'walk-9919e8450dfe89', 'walk-999e218f01e4e6', 'walk-9a26feecb1fc0b',
  'walk-9ba475cb1451fe', 'walk-9c85589a6b13a4', 'walk-9cee176db75f34', 'walk-9e18ea1510c252',
  'walk-9e59812ac32724', 'walk-9f05dd68c389e6', 'walk-9fa0c417f156b3', 'walk-a0e1c152587ad0',
  'walk-a0fa8b6dbeb97f', 'walk-a39f5b85f1a2e5', 'walk-a43e3ce3d30a44', 'walk-a47a456889d4e7',
  'walk-a4d1002ee7b6dc', 'walk-a5b63902fb6927', 'walk-a690a50d0738c4', 'walk-a696644b5efd6d',
  'walk-a6b1e096257d46', 'walk-a6dbe10122ddd8', 'walk-a78326aa71697d', 'walk-a824f7556da62a',
  'walk-a8a61acb6fd745', 'walk-a930aaf2015242', 'walk-aa564e2c1d090b', 'walk-aab3219f8738a5',
  'walk-ab93f397ea2dc3', 'walk-ac33dbc457fb4f', 'walk-ac9b68ec142ace', 'walk-acd2570584ec3c',
  'walk-ad736cf958e8a4', 'walk-ad7b17acaa77d4', 'walk-adba221d4c10e5', 'walk-af14ebb5a10f4c',
  'walk-af3384ad25b704', 'walk-b017473ac19de3', 'walk-b181bf9821d562', 'walk-b1842ec2dff518',
  'walk-b21858ca50064a', 'walk-b2da08c8dff340', 'walk-b39296913a6bae', 'walk-b46bfea1442825',
  'walk-b54a8a9d25feac', 'walk-b68d22bf482a15', 'walk-b693199058e048', 'walk-b6b69c292f8f19',
  'walk-b7022a1046ee09', 'walk-b8476e094a8f28', 'walk-b8929e7b9b6dac', 'walk-b95b36dcff5038',
  'walk-b9f690875ca165', 'walk-bb78eb183a076a', 'walk-bc469e32b26127', 'walk-bde30d6f9bb493',
  'walk-be281c26fa776f', 'walk-beaae77b6e5633', 'walk-bf829a3b2ebae9', 'walk-c049220c18060d',
  'walk-c054814ec0d5cb', 'walk-c1046411b18882', 'walk-c1138a09da8103', 'walk-c13d3686758a76',
  'walk-c1ad4e26d359f0', 'walk-c1c276b43864bf', 'walk-c2ab7c4e3b5b85', 'walk-c62033d4f1a8cc',
  'walk-c7eb46d61d3eca', 'walk-c880b3edd89cd9', 'walk-c8cc971425b1c7', 'walk-c9fafb29168722',
  'walk-ca0a26dd3f6c87', 'walk-cc001eaa57829b', 'walk-cc0b9e8c79a3d2', 'walk-cc84ff001b2702',
  'walk-cf1915fe4b4e92', 'walk-d05368159ee61e', 'walk-d080919d54fef1', 'walk-d1b815bb7c5853',
  'walk-d1ffd1988b5ce3', 'walk-d2336b6224ead2', 'walk-d2951858e781be', 'walk-d31febd6264b2d',
  'walk-d64ba5cfbe2e6a', 'walk-d8d41eaf49753b', 'walk-d909633dc49369', 'walk-d97446349b901e',
  'walk-d98b26e79e743b', 'walk-da2d3e8c2274d8', 'walk-da49157ba0e6d0', 'walk-da6b70bb7976cc',
  'walk-da7f5d74728517', 'walk-dbf849a625f37a', 'walk-dd0ea8e866b1b0', 'walk-dd9c5d17c2db5e',
  'walk-de3f1f38586000', 'walk-dec8fe321ac315', 'walk-df0957109c61fd', 'walk-df12c28587a620',
  'walk-df37b31048308e', 'walk-df74d0086f1076', 'walk-dfee814a2c5be3', 'walk-dfeeb75b46fdaf',
  'walk-e0ba8a2f2a7cf4', 'walk-e1749dee2cd0cd', 'walk-e196b0f23f0dd4', 'walk-e1c319af36358f',
  'walk-e1fb740e45783c', 'walk-e20d07a88d2034', 'walk-e4f59be9dcde07', 'walk-e526f5e3f6ac4a',
  'walk-e5714aaf13ecee', 'walk-e6071686297133', 'walk-e61e241b2f3e37', 'walk-e663e645289d85',
  'walk-e6e46b124194f7', 'walk-e79c1d16f843ef', 'walk-e7dc3b0d7ab576', 'walk-e8e24b0de237a9',
  'walk-e9022c0de141d0', 'walk-e91a0e0a7c6453', 'walk-ea96a74999385b', 'walk-eab0fde12bded6',
  'walk-eb208176b6f9af', 'walk-eb56ba9f835948', 'walk-ebba8818346dff', 'walk-ec1820852771c0',
  'walk-ec7c718f0f6ac2', 'walk-ec9e7c78f50af1', 'walk-eeeb033fd2907b', 'walk-efa8b33690bdc8',
  'walk-efb4d612bc11b7', 'walk-f1497cfc360905', 'walk-f199211342fbe2', 'walk-f30960e4b8c27b',
  'walk-f3d4cee9bcdedd', 'walk-f500100c957842', 'walk-f56e44c4153711', 'walk-f69048bac2d169',
  'walk-f776fae5edd151', 'walk-f8642fa3faaacd', 'walk-f8785799685a6b', 'walk-fa43c7adb75dd6',
  'walk-fac27f481f49fb', 'walk-fc2a1bdf81f5dc', 'walk-fda0615cfa375d', 'walk-fdf122109d32c9',
  'walk-fe4a6e10e14360', 'walk-ff15cd2ab4147f',
]);

// Keep both crossing counts. A lower route may need another landing on the adjoining tile.
// 分别登记绕行前后的跨越次数，部分路线要经过相邻地块上的落点。
const adjoining = new Map([
  ['walk-029332a88d6e0b', [1, 2]],
  ['walk-02ac9e1870a213', [1, 3]],
  ['walk-037dcd24e5b9c4', [1, 2]],
  ['walk-0522d393c55e86', [1, 2]],
  ['walk-062f7787f5c496', [1, 3]],
  ['walk-0b35a38296eb64', [1, 2]],
  ['walk-0d59b8b6b0fd74', [1, 3]],
  ['walk-0d8f817b89ac47', [1, 2]],
  ['walk-0ea020c2e68ac1', [1, 2]],
  ['walk-0eb5f28129328d', [1, 2]],
  ['walk-0ebe975b1a6479', [1, 3]],
  ['walk-0ef17fec0c8b8a', [1, 2]],
  ['walk-0f9b623a055005', [1, 3]],
  ['walk-10179c61a9f4fa', [1, 2]],
  ['walk-107d983ff9dae1', [1, 2]],
  ['walk-1223700a7b0d38', [1, 2]],
  ['walk-151f2e4c0e20b0', [1, 3]],
  ['walk-15e7bea0529f1d', [1, 3]],
  ['walk-16698097b0f291', [1, 2]],
  ['walk-179d5e6fcaf906', [1, 3]],
  ['walk-17dbe172569f76', [1, 3]],
  ['walk-18606ef627a966', [1, 2]],
  ['walk-1865441128e12e', [1, 2]],
  ['walk-1a054220b8f2e4', [1, 2]],
  ['walk-1ab6d1ae0ed9ec', [1, 1]],
  ['walk-1c2e72a9356526', [1, 2]],
  ['walk-1c6ebfbf21ee12', [1, 3]],
  ['walk-1cca171e830022', [1, 1]],
  ['walk-1cd3e4b6d5d6ed', [1, 3]],
  ['walk-1db3a95375c697', [1, 3]],
  ['walk-1f7aeeabe2b7fe', [1, 1]],
  ['walk-209765bfab1280', [1, 2]],
  ['walk-221fcae076c475', [4, 5]],
  ['walk-24b072feafcb0e', [5, 5]],
  ['walk-251ba03382e081', [1, 2]],
  ['walk-254f2e3e5ca6a1', [1, 2]],
  ['walk-257da6b05090de', [1, 2]],
  ['walk-25bf5add9292a4', [1, 2]],
  ['walk-26518b6b64ce23', [1, 2]],
  ['walk-28f22e5ae2da8c', [1, 3]],
  ['walk-29bb27a13f2cac', [1, 2]],
  ['walk-2a493635130d68', [1, 2]],
  ['walk-2b59b4b3937d6e', [1, 3]],
  ['walk-2b628a21de6edf', [1, 2]],
  ['walk-2c8e82b1926a18', [1, 2]],
  ['walk-2c9e97eb32da55', [1, 2]],
  ['walk-2e227821aa522c', [1, 3]],
  ['walk-2f7183b8d04695', [1, 2]],
  ['walk-32d79372ec1a25', [1, 3]],
  ['walk-3363a38dd1eaf7', [1, 2]],
  ['walk-35ade5f3c553ef', [1, 3]],
  ['walk-381df3448abf35', [1, 2]],
  ['walk-3a56c94196a056', [1, 2]],
  ['walk-3aa4f50a69835c', [1, 2]],
  ['walk-3dc4c4dd911d57', [1, 3]],
  ['walk-3fae13e60ee895', [1, 3]],
  ['walk-4053248e052026', [1, 2]],
  ['walk-40fe42d21c354f', [1, 3]],
  ['walk-423a3df0e405bb', [1, 2]],
  ['walk-45e0c9e2c92dca', [1, 2]],
  ['walk-4a0e8f3d978213', [1, 3]],
  ['walk-4a3504c0f6729c', [1, 2]],
  ['walk-4a6560134a4d7c', [1, 3]],
  ['walk-4b20cebfc00a87', [4, 5]],
  ['walk-4b261a81171cd6', [1, 2]],
  ['walk-4b6ae3591ac5f5', [1, 2]],
  ['walk-4d89d67c36ca0f', [1, 2]],
  ['walk-4f15fef87a35b6', [1, 1]],
  ['walk-4f671ed46c5451', [1, 2]],
  ['walk-53d65c88d85232', [1, 3]],
  ['walk-5534244fcc573b', [1, 2]],
  ['walk-58789f638c784b', [1, 3]],
  ['walk-5891859f208fbb', [1, 2]],
  ['walk-5974166d5b0d81', [1, 2]],
  ['walk-59ba205b7d6aff', [1, 1]],
  ['walk-5a43d3477f5d55', [1, 2]],
  ['walk-5ba6b43b925adb', [1, 2]],
  ['walk-5c61ad3c2379cf', [1, 3]],
  ['walk-5cb1ffd4e45b6b', [1, 2]],
  ['walk-5d62cdee2da7a5', [1, 3]],
  ['walk-694457f557ae14', [1, 3]],
  ['walk-699bfaf0bdd893', [1, 3]],
  ['walk-6b487e98dead17', [1, 3]],
  ['walk-6ba07c7b7f1955', [1, 2]],
  ['walk-6bcef228ee9e25', [1, 2]],
  ['walk-6c55f964dab849', [4, 5]],
  ['walk-6dd2d490b848a3', [1, 2]],
  ['walk-6e5696e6afc9d9', [1, 2]],
  ['walk-6e6bff9bfc1482', [1, 2]],
  ['walk-6fabee3515a4b0', [1, 2]],
  ['walk-706cf408608519', [1, 2]],
  ['walk-7191bf528f1a15', [1, 2]],
  ['walk-7317b593397a11', [1, 1]],
  ['walk-74583592ec5aaf', [1, 2]],
  ['walk-74f6d8966e1c80', [1, 2]],
  ['walk-753b6e1b0d8c06', [1, 2]],
  ['walk-797738daf38368', [1, 2]],
  ['walk-7b8dec8bcbcd2f', [1, 1]],
  ['walk-7c13fdd90dde7a', [1, 3]],
  ['walk-7d4f2927da60e2', [1, 3]],
  ['walk-7f0d6aa5b565c3', [1, 3]],
  ['walk-818edd0543e7fe', [1, 2]],
  ['walk-81d3d56518bccb', [1, 2]],
  ['walk-82c7a81d651721', [1, 2]],
  ['walk-84719c60285d68', [1, 3]],
  ['walk-89331d5426e633', [1, 2]],
  ['walk-8a8efe3848d880', [1, 3]],
  ['walk-8ac2dc648fb4cc', [1, 2]],
  ['walk-8c395fdac7bb38', [1, 1]],
  ['walk-8deb1c728631ca', [1, 2]],
  ['walk-8f47d8b546f54e', [1, 2]],
  ['walk-8f9aa37bad6ae8', [1, 2]],
  ['walk-90d18d8488ce7f', [1, 2]],
  ['walk-93678e0a7f0d72', [1, 2]],
  ['walk-94aae635f18ae4', [1, 2]],
  ['walk-9541808cfe1ec9', [1, 3]],
  ['walk-97e3e4d762a293', [1, 2]],
  ['walk-98f232fa58ee8c', [1, 3]],
  ['walk-9ade3a97e3c8bd', [1, 3]],
  ['walk-9b138cb3be0778', [1, 3]],
  ['walk-9dd0151ac6e571', [1, 2]],
  ['walk-9e2a5004e621d6', [1, 2]],
  ['walk-9e385010a3c687', [1, 3]],
  ['walk-a06a1b088f4df4', [1, 2]],
  ['walk-a2adaa48b3f46d', [1, 3]],
  ['walk-a369ee16d0f8cf', [1, 3]],
  ['walk-a395522c24a664', [1, 3]],
  ['walk-a52a95175a7814', [5, 5]],
  ['walk-a6715f54e25241', [1, 3]],
  ['walk-a687ecb84aa775', [1, 2]],
  ['walk-a737b578298ccd', [1, 2]],
  ['walk-a781b2d4e2a31d', [1, 2]],
  ['walk-a9004dd31bc077', [1, 3]],
  ['walk-aa83658df93546', [1, 2]],
  ['walk-aafbb72cc05961', [1, 2]],
  ['walk-abd8ba3cf9f549', [1, 2]],
  ['walk-abf738f40c372d', [1, 3]],
  ['walk-ad4241cf62a31d', [1, 2]],
  ['walk-ad4afcd937aa8a', [1, 2]],
  ['walk-ae35ffec05425d', [1, 2]],
  ['walk-aeaa66b84bbe38', [1, 2]],
  ['walk-b2755abc158f6e', [1, 2]],
  ['walk-b3156fba466b68', [1, 3]],
  ['walk-b465076ee1c468', [1, 2]],
  ['walk-b5f00607ad3e26', [5, 5]],
  ['walk-b6478f0a5e1279', [1, 2]],
  ['walk-b67230d849270c', [1, 2]],
  ['walk-b6a23bb489dd4b', [1, 3]],
  ['walk-b6f9f7e1f1a619', [1, 2]],
  ['walk-b93b5e7fffc7d4', [1, 2]],
  ['walk-bba994250ab7f7', [1, 2]],
  ['walk-bcdff9775b479f', [1, 2]],
  ['walk-bd907aa476238e', [1, 2]],
  ['walk-c0c7cd4e78664d', [5, 5]],
  ['walk-c138e122fdb660', [1, 1]],
  ['walk-c40c23a53cc378', [1, 3]],
  ['walk-c46337b0bf6de8', [1, 3]],
  ['walk-c5d677bbf5aa77', [1, 2]],
  ['walk-c607a3ffb28e87', [1, 2]],
  ['walk-c66f15a133a983', [4, 5]],
  ['walk-c79a8bda140e62', [1, 3]],
  ['walk-c84f89102f0dac', [1, 2]],
  ['walk-ca64920678f143', [1, 2]],
  ['walk-cad9da0d275c34', [1, 2]],
  ['walk-cb08e0848bbdef', [1, 2]],
  ['walk-cb2b77f22c73f7', [1, 2]],
  ['walk-cb3a1a268b9cf3', [1, 2]],
  ['walk-cc811ece63f07a', [1, 2]],
  ['walk-cf47cc45c9d7ee', [1, 2]],
  ['walk-cf59c2c8ab5929', [1, 3]],
  ['walk-cf5de34777cc55', [1, 2]],
  ['walk-d133b77912ca84', [1, 2]],
  ['walk-d1af993464d53c', [1, 3]],
  ['walk-d3bb90b563a154', [1, 2]],
  ['walk-d5cecd48b719ef', [1, 2]],
  ['walk-d6cf4d40f8f032', [1, 3]],
  ['walk-d720607c56143f', [1, 2]],
  ['walk-d89134881a5b8a', [1, 2]],
  ['walk-dd27c3e5ec81f9', [1, 3]],
  ['walk-dd9486aecec329', [1, 2]],
  ['walk-df5705ed279d91', [1, 2]],
  ['walk-e05d8c6c83b5f9', [1, 2]],
  ['walk-e171cbc62ef4a3', [1, 2]],
  ['walk-e1bb58f01ee70f', [1, 2]],
  ['walk-e1fa31115d6cba', [1, 2]],
  ['walk-e5d1fe2d203c76', [1, 2]],
  ['walk-e7d8876f44ba60', [1, 2]],
  ['walk-e8526e02ef4c5e', [1, 2]],
  ['walk-ebed6f7cc2a925', [1, 3]],
  ['walk-ef6163f72a8791', [1, 3]],
  ['walk-f12513926ee3ee', [1, 3]],
  ['walk-f1369488a97672', [1, 1]],
  ['walk-f563bc8dad5034', [1, 1]],
  ['walk-f5eed5261835d7', [1, 3]],
  ['walk-f8582eb7084448', [1, 3]],
  ['walk-f8b862b5ee42c0', [1, 2]],
  ['walk-fb154a77d73518', [1, 3]],
  ['walk-fb38cc656268c7', [1, 3]],
  ['walk-fe62bb4578aae3', [1, 2]],
  ['walk-fe7d6b1cf75a0a', [1, 3]],
]);

// Repeated native crossings follow the same sealed geometry rules.
// 连续跨步沿用同一组已封存的地形规则。
const repeated = new Map([
  ['walk-035a3f24a4e754', [2, 3]],
  ['walk-4ca4536166afd7', [2, 3]],
  ['walk-4f828c6cb2ef2d', [2, 3]],
  ['walk-5b64f5fb9c10d9', [2, 3]],
  ['walk-71bf09b0d47289', [3, 3]],
  ['walk-a8dfe0cee1402f', [3, 3]],
  ['walk-ad7d7ec54e52f0', [2, 3]],
  ['walk-ae7579ff8a0f8d', [3, 3]],
  ['walk-b3c3bbac581437', [2, 3]],
  ['walk-d3a1a302d042c3', [3, 3]],
  ['walk-d3fb576d5ef59e', [3, 3]],
  ['walk-d619350eb3d2bd', [2, 3]],
  ['walk-dc03d7b3a2d57b', [3, 3]],
  ['walk-ebfa579b512d87', [3, 3]],
  ['walk-f5949990d90c12', [2, 3]],
  ['walk-fbb19556f959d8', [3, 3]],
]);
const chains = new Map([...adjoining, ...repeated]);

// These routes share one measured leap and retain their own start and destination.
// 下列路线共用一处实测跳点，各自保留原起点和终点。
const ledgeJumps = new Set([
  'walk-00de6a01486c89', 'walk-011df44a868494', 'walk-028fdcbf2920a0', 'walk-04c8ef2bcec189',
  'walk-082d37f0a6d598', 'walk-0b119a2ea8cbd0', 'walk-0b20e0a613a7ee', 'walk-0b22519c40240c',
  'walk-0b8ac18514b2a9', 'walk-0cc9e7e8688957', 'walk-0cf5f53f508190', 'walk-0d8767d13ff90a',
  'walk-0d9f70446ca8c5', 'walk-0ecaa0d17a1a1c', 'walk-0fcc7798e0f654', 'walk-103d703e29fe15',
  'walk-10ef48e09dd015', 'walk-11a6a4810bcefd', 'walk-129935cce28256', 'walk-13a88be749ea84',
  'walk-1416079b1469e1', 'walk-15384d4ab6e253', 'walk-1789493e802955', 'walk-183c10da5beedb',
  'walk-19378dfe364e91', 'walk-198c9dbc00c631', 'walk-1a4182dc53dbce', 'walk-1a5d23761a7069',
  'walk-1b23bb856d7dc3', 'walk-1b627597803d03', 'walk-1b9c28fc76176f', 'walk-1bfaf7696b407d',
  'walk-1fc13e583c9292', 'walk-20139e16f68e17', 'walk-203b95c434f5bb', 'walk-208100649776ea',
  'walk-21c5c86fa0311f', 'walk-22392493872629', 'walk-224a1147bd6d7c', 'walk-23c764b7660bd1',
  'walk-240bcfdd337d79', 'walk-255cb595fd2899', 'walk-26465bba4c69fa', 'walk-26723d6fcc1d27',
  'walk-26a32f2135be53', 'walk-2735c9939a27de', 'walk-27e44ce8dfa135', 'walk-28635acca3db96',
  'walk-28af8ce57460da', 'walk-2b56fc9675e121', 'walk-2cb01a3615d023', 'walk-2db6e7b9b6e172',
  'walk-2febea2a157c66', 'walk-300f4722f3ed47', 'walk-305e97cb2222f7', 'walk-30f067ef965426',
  'walk-3324832dab2247', 'walk-3370fe9f084f13', 'walk-33f3f1355749c3', 'walk-35ae7a15ae3a8b',
  'walk-36b3beaa463523', 'walk-3822e356212a76', 'walk-38880887bf3d8d', 'walk-3bb32eaab75445',
  'walk-3c0974be69939a', 'walk-3de69ccb27995f', 'walk-3ed3e59aa319ed', 'walk-405741d279a779',
  'walk-420047c68e898a', 'walk-432bdd2d5721bc', 'walk-437ae5bbd21e35', 'walk-43b7df16565245',
  'walk-43bd102507a626', 'walk-469ecb01367b20', 'walk-486c219d37ab5f', 'walk-4a48021fb0e9c7',
  'walk-4bade053d2775a', 'walk-4cf5cad9db3864', 'walk-4d37660b308b9b', 'walk-4d8c204aeb3886',
  'walk-4e7e4546caa5be', 'walk-502f442e78541a', 'walk-503288a511d03a', 'walk-50a46b76bf4c56',
  'walk-5134e0a4766c8d', 'walk-513da6ccff650d', 'walk-5173897e668689', 'walk-518c110990cd15',
  'walk-5261a7963bf8fa', 'walk-52b4ac6c42936f', 'walk-5352e0c423edec', 'walk-54a36197ec8005',
  'walk-55a4c83375b2bf', 'walk-5623891aef19cc', 'walk-56ff5e2dbd0c68', 'walk-5715884f4f4f44',
  'walk-58fc740530bb32', 'walk-5a7ea29ef9d20b', 'walk-5bdbe93a31bddf', 'walk-5cebb507702392',
  'walk-5d3d0b4fff7ff1', 'walk-5d527833c58b66', 'walk-5f2a2d35cfe4dd', 'walk-6236b731272484',
  'walk-62f6584f65df7a', 'walk-62fd2fddbbfc46', 'walk-659c9fb6fb70fc', 'walk-65f85e49fd9bdd',
  'walk-66b35b5a8e3f07', 'walk-673a5f14c34d24', 'walk-6d7815b64c38db', 'walk-6dfcedb494e47f',
  'walk-6e923d3a7d9ae6', 'walk-6f3c7232470ae0', 'walk-6f98d4bbd39abc', 'walk-6fd4f2a7b493f1',
  'walk-7016c5ac965d4e', 'walk-705ca589825612', 'walk-705eb43d43d7f6', 'walk-708117b5e46034',
  'walk-716ff11c6edc1a', 'walk-72c443519af0c0', 'walk-74b0437683591c', 'walk-75111195c60f3c',
  'walk-759a6f4e722155', 'walk-76dce1ee35463d', 'walk-777c77e1db618a', 'walk-7805615e3438ca',
  'walk-7a6ae87dd5c2d0', 'walk-7ac7e6edc798c9', 'walk-7b0a67e35bfe43', 'walk-7bab1a052b5874',
  'walk-7c3d1f00a2a1c9', 'walk-80b1b3c29cbe65', 'walk-8235240a1d0eda', 'walk-8245194650984b',
  'walk-827cfa12076531', 'walk-82925321477dd9', 'walk-83264dc5043f0f', 'walk-8396819e968b45',
  'walk-84596ad021106d', 'walk-84706473381e58', 'walk-848df97e4d0048', 'walk-84f35245b55e9e',
  'walk-85161efd566abd', 'walk-856684df6ea9b9', 'walk-85e54243d6e795', 'walk-86df735f4e8bbb',
  'walk-8798f7f20ac740', 'walk-8a126f14a1d8a8', 'walk-8b53a8e7c0c0c9', 'walk-8b62fec402cfeb',
  'walk-8d3292c73b09b9', 'walk-8d44e38899048f', 'walk-8fe042e1c93e69', 'walk-903107829cbcec',
  'walk-90763021c8682f', 'walk-94dc5f04e426f9', 'walk-9ac810b7c14075', 'walk-9ae13b98c55b7f',
  'walk-9c041326987cf6', 'walk-9c703c6a31ca1b', 'walk-9d3fa1ebdb44ab', 'walk-9da733f282ff69',
  'walk-9df56867aa9043', 'walk-9e43405292b772', 'walk-9e64015cd4a8fd', 'walk-9e6f124453ae9e',
  'walk-a0396c05f2123f', 'walk-a19658c10babad', 'walk-a1ff70f5e101a2', 'walk-a22d917540858d',
  'walk-a24dec764296a1', 'walk-a55b861ba5707c', 'walk-a57262e2910088', 'walk-a580b28c84cac6',
  'walk-a59034780eb003', 'walk-a6c25bfbf23a2a', 'walk-a6cc69ea037b1b', 'walk-a70cba4c965336',
  'walk-a7d27dccd00f10', 'walk-a9497493f92b3c', 'walk-aa2a687fd01956', 'walk-aa5da034fc0f1b',
  'walk-aaf6fd5f559736', 'walk-ab75186783a256', 'walk-ad6a13bbd4f6a4', 'walk-b14bb544b74b4d',
  'walk-b17415071d7690', 'walk-b1752c8a2e2f18', 'walk-b1a59ddc802c65', 'walk-b1c2c29cc14610',
  'walk-b249d555733bce', 'walk-b2a215d08e1dcd', 'walk-b35910762605e5', 'walk-b36dfa835c4dbe',
  'walk-b3a6280f46ca27', 'walk-b3d7262c68b00d', 'walk-b596504d75add3', 'walk-b6de3b86662eb3',
  'walk-b6e70ab7ca7971', 'walk-b7254a66526141', 'walk-b94466000d8564', 'walk-b98fff52ae36e6',
  'walk-b9bdde2ed50fcf', 'walk-bb4cfa1573a476', 'walk-bd7b862d51f31f', 'walk-bdffaf8ac40e13',
  'walk-bec473e27c06ef', 'walk-bf86b5f182a3a4', 'walk-c110972bcd2aa5', 'walk-c1b598cbceab71',
  'walk-c3e87ef1017465', 'walk-c6c1531d04ed25', 'walk-c6f7aaa4f2779e', 'walk-c7c981c3542678',
  'walk-c7db1c7d1b3de7', 'walk-c91dc6a7f96145', 'walk-cb729a6707c69c', 'walk-cbf4e7b51251ff',
  'walk-cc6640b17dfd94', 'walk-cd8d41313b1059', 'walk-cfab5de0fe2fa6', 'walk-d2e6946f0a029a',
  'walk-d5d1882ca3fd2f', 'walk-d68eb00334aa23', 'walk-d7396a3b4b4246', 'walk-d7b3cf3eaf1869',
  'walk-d7d6731ea891d2', 'walk-d8fa07ecac592a', 'walk-d9e7d71478f0c7', 'walk-da4bb3ea8634c3',
  'walk-da800951297a88', 'walk-db2087cafb3bcd', 'walk-db68618a66b443', 'walk-dbc40971095b65',
  'walk-dde0e61260e52b', 'walk-de9c08a096dc15', 'walk-df4584b782835e', 'walk-df7435b417eba5',
  'walk-e06c00c0887d23', 'walk-e29019ebc1b34a', 'walk-e3b0cc360a0b99', 'walk-e3f337e011a66c',
  'walk-e4149b31c8df6c', 'walk-e419b2c3a9eda0', 'walk-e435803ed9fb60', 'walk-e4466750675635',
  'walk-e47a4a9df69fa8', 'walk-e4c4b1203a2f02', 'walk-e77c79ca622045', 'walk-e903a9b9d3f748',
  'walk-e9585e18421af6', 'walk-e9743ea53501fa', 'walk-e9fae7ec1cc70a', 'walk-ea0b2e6f825d31',
  'walk-ea930f168cf80f', 'walk-eb454aebbab409', 'walk-eb52a59851f0d3', 'walk-ecf378ce2ee40d',
  'walk-ed706850e91b51', 'walk-ee72a4c35d9b65', 'walk-ef22ec49074402', 'walk-ef594ef0d89c4c',
  'walk-f01a8d735a068d', 'walk-f1ff4fddffa226', 'walk-f23970e9397a0a', 'walk-f40eb4614d6206',
  'walk-f44823809d7c34', 'walk-f4c967f765714a', 'walk-f67dfd38591c80', 'walk-f77f89f72eac5f',
  'walk-f9a4e872da0dd0', 'walk-f9e4ead8a1d791', 'walk-fa539e05dfb9d8', 'walk-fbc8e2f4c5965c',
  'walk-fd948ab2c4c867', 'walk-fe007827a35c48', 'walk-fea348e902699f', 'walk-ff57de5c7ae6b2',
]);

// Keep each extra ledge tied to its own pickup list and measured footholds.
// 每处新增岩台都须核对对应的取物路线名单及实测落脚点。
const addedLedges = new Map();
for (const id of [
  'walk-1c4acb5f424aa6', 'walk-1d0ea021495459', 'walk-4d7cf85a339ddc', 'walk-519126df73a011',
  'walk-56c168a937983f', 'walk-62a270d178b6db', 'walk-63335e2a060d23', 'walk-6e79dfcf8089a0',
  'walk-73ab0012c3ba5d', 'walk-7450e01e962872', 'walk-80c30c8f2aa27f', 'walk-829fcd73052623',
  'walk-9e6fc078e43f2b', 'walk-a56524d1d9aeee', 'walk-a7e3359d8c9e9a', 'walk-bc6bf88aefc1df',
  'walk-be914d6ef8661b', 'walk-c638e9c44fc766', 'walk-d566c4de91f914', 'walk-dcc385bf8bdb19',
  'walk-dfecdef9b72420', 'walk-e5034e3d034a9a', 'walk-efd779012017db', 'walk-f5eece2a496017',
  'walk-fbc7e5ec0acaad',
]) addedLedges.set(id, {tile: 'm60_39_52_00', from: [10215.96, 786.2807, 13454.2439], to: [10212.364, 774.4207, 13454.2439],
  detail: '在亮线尽头面向西，先确认低处的岩台。向西跳约 3.6 米，落到约 11.9 米下方的岩台上。'});
for (const id of [
  'walk-0087ed1d10bc6e', 'walk-21e69ae61c5e6a', 'walk-3116f2eca84ab2', 'walk-325e345459e8c6',
  'walk-42a158949a35ef', 'walk-4766e206dd6980', 'walk-52411f5c270210', 'walk-5341f5d8acf0b1',
  'walk-636f07c3b7a2e2', 'walk-85ad319535c466', 'walk-8654703be6f012', 'walk-8d701dcb9f3d1d',
  'walk-aaa6a05b5186d1', 'walk-adf7f663e0ce61', 'walk-af2bae925a4c27', 'walk-c8e94c258ac523',
  'walk-c92011e4c22313', 'walk-de8cf0628f1124', 'walk-f1c4c591a20401', 'walk-fbd9a5858f3afb',
]) addedLedges.set(id, {tile: 'm60_49_53_00', from: [12769.418, 1565.3009, 13727.21], to: [12767.7719, 1564.495, 13727.2634],
  detail: '在亮线尽头面向西，向前跳约 1.6 米，落到约 0.8 米下方的缓坡上。'});

const plateauLedges = new Set(addedLedges.keys());
for (const id of [
  'walk-036a0fd8c5056a', 'walk-23c6c27f596496', 'walk-2874d7e04c2590', 'walk-965a1c7448143c',
  'walk-c43029635f848b', 'walk-c8650a28553b76', 'walk-f1919ba078df37',
]) addedLedges.set(id, {tile: 'm60_39_48_00', from: [10069.2613, 464.4852, 12470.403], to: [10068.7506, 456.2973, 12467.9153],
  detail: '在亮线尽头面向南，略向西转。向前跳约 2.5 米，落到约 8.2 米下方的岩台上。'});
const stormhillIds = new Set([
  'walk-01b5860d90013c', 'walk-027293e4f00639', 'walk-0a7565a3641e87', 'walk-0fc7b936a978ab',
  'walk-1230e9d6a6849a', 'walk-1b6687be2cc3d1', 'walk-21975081033dbd', 'walk-2cb3f3078dd67b',
  'walk-2d9e8a33876475', 'walk-32b4e0d1cb15f4', 'walk-3636fe93ec50aa', 'walk-420720e5439395',
  'walk-42fa5402c33bb5', 'walk-4fc175823c56fd', 'walk-5579b9bba1c6e4', 'walk-6724a982eed87f',
  'walk-6768d655bfdb9f', 'walk-698f6ad8022000', 'walk-72909e884cce45', 'walk-785a5ab13edd03',
  'walk-82620ac58ef7db', 'walk-84f1b17a2f614a', 'walk-87696bf1bbbcfa', 'walk-8f732e8358dd62',
  'walk-9ad7f9a01093fb', 'walk-9b17bfda77359c', 'walk-9cc9fe1556dd3c', 'walk-9efdaa27ebd169',
  'walk-ab1a25123048d1', 'walk-ab9aeee98d1c93', 'walk-bd52facf40f31a', 'walk-be935cdd703e17',
  'walk-bfdf09eef3334e', 'walk-c54f75063791c1', 'walk-ca8140558cff32', 'walk-cc3e9d4ae12122',
  'walk-d48ed821064c4e', 'walk-d64cc25074f976', 'walk-d97c6985ac42ae', 'walk-db0dc0306aeadb',
  'walk-e74d559bbe4a1b', 'walk-e8d287704610e9', 'walk-ed25ab52be5412', 'walk-ef4fc0897d8de5',
  'walk-f6124354148743', 'walk-f75642184f8b9c',
]);
for (const id of stormhillIds) addedLedges.set(id, {tile: 'm60_43_39_00', from: [11104.8757, 193.382, 10075.5903], to: [11106.3893, 181.6807, 10077.3593],
  detail: '沿亮线走到岩沿，面向东北。看清落点后向前跳约 2.3 米，落到约 11.7 米下方的岩台上。'});

// Both paths enter the same cave but reach different landings beyond the fork.
// 两条路线都走同一段洞底。最末的岔口分开后，两个落脚点各有一条返程路线。
const charo = new Set(ledgeJumps);
const bankPath = 'walk-2db6e7b9b6e172';
const forkPath = 'walk-f4c967f765714a';
const caveSlopes = new Set([bankPath, forkPath]);
const caveFloor = [
  [12316.326, 96.7439, 10092.9681], [12316.2708, 96.6714, 10093.3778], [12316.2155, 96.5888, 10093.7874],
  [12316.1602, 96.5177, 10094.1971], [12316.105, 96.4268, 10094.6067], [12316.0498, 96.3359, 10095.0164],
  [12315.9945, 96.246, 10095.4261], [12315.9392, 96.1661, 10095.8357], [12315.884, 96.0676, 10096.2454],
  [12315.8287, 95.9735, 10096.6551], [12315.7735, 95.8795, 10097.0647], [12315.7182, 95.7855, 10097.4744],
  [12315.663, 95.6691, 10097.884], [12315.6077, 95.5556, 10098.2937], [12315.5525, 95.4527, 10098.7034],
  [12315.4972, 95.3499, 10099.113], [12315.442, 95.2401, 10099.5227], [12315.3868, 95.0992, 10099.9324],
  [12315.3315, 94.9831, 10100.342], [12315.2762, 94.8716, 10100.7517], [12315.221, 94.7602, 10101.1613],
  [12315.1658, 94.6327, 10101.571], [12315.1105, 94.5028, 10101.9807], [12315.0552, 94.3774, 10102.3903],
  [12315.0, 94.2473, 10102.8], [12314.6613, 94.0729, 10102.9872], [12314.3226, 93.8951, 10103.1743],
  [12313.9839, 93.7186, 10103.3615], [12313.6452, 93.5703, 10103.5487], [12313.3065, 93.4115, 10103.7358],
  [12312.9678, 93.2691, 10103.923],
];

export function checkCharoReturns(restrictions) {
  const {oneWay, returnVia} = restrictions;
  const remaining = {...returnVia};
  assert.equal(charo.size, 280);
  for (const id of charo) {
    const slope = caveSlopes.has(id);
    assert.equal(oneWay.includes(id), !slope, id);
    const path = id === 'walk-21c5c86fa0311f' ? forkPath : bankPath;
    assert.deepEqual(remaining[id], slope ? undefined : [path], id);
    delete remaining[id];
  }
  return {...restrictions, returnVia: remaining};
}

function checkCaveFloor(source, start, end, gap, cue) {
  const {id, origin, receipt} = source;
  assert.equal(origin, 'grace_gravesite_plain_charo_s_hidden_grave_charo_s_hidden_grave', id);
  const {map, edge, opposite, fromFace, toFace} = receipt.gaps[0].transition;
  assert.deepEqual([map, edge, opposite, fromFace, toFace], ['m61_48_39_00', 57649, 57320, 9464, 4753], id);
  assert.deepEqual([start, ...gap.footholds], caveFloor, id);
  assert.deepEqual(end, caveFloor.at(-1), id);
  assert.deepEqual(cue.slice(3, 7), [
    '沿洞底向北下坡', '从洞底往北走约 10 米，前方左转，沿缓坡走到出口。',
    '出洞后向西走到水池，注意死亡仪式鸟。', '如果已经走到山崖上，请回到下方的洞口。',
  ], id);
}

const charoCount = ledgeJumps.size;
for (const id of addedLedges.keys()) ledgeJumps.add(id);

// Only these individual approaches passed both sweeps at their measured landings.
// 下列路线均按登记的起跳点和落脚点复验了两个方向的净空。
const pairedLedges = new Map();
for (const id of [
  'walk-155370b65dfbe9', 'walk-4d848035485e3b', 'walk-5602674b74580f', 'walk-b33361452c8d3c',
]) pairedLedges.set(id, {tile: 'm60_39_48_00',
  from: [10117.9335, 454.5195, 12514.271], to: [10116.6446, 455.32, 12512.087],
  detail: '在亮线尽头面向南偏西，对准前方高约 0.8 米的岩沿，向前跳约 2.5 米。'});
for (const id of [
  'walk-012dd8ffe94c6a', 'walk-0db123bdc2bf6b', 'walk-0fee80d5c819cd', 'walk-1020b8e0cea243',
  'walk-13e6e1a9bf1b9a', 'walk-180848ef813216', 'walk-2557522c7ef447', 'walk-32f8145bb1b72a',
  'walk-6f638a79c6f56d', 'walk-8ec83602d7e284', 'walk-8f06c3df96a7fc', 'walk-8ffadc0f9fda6a',
  'walk-9407735b3a6485', 'walk-9bfd36ec45da3e', 'walk-9cc9f8b6fa3005', 'walk-bddfe9338fa499',
  'walk-ccb327adbb18c6', 'walk-cd03f51b66f7c3', 'walk-ef1012b8afa922', 'walk-f6b01e8e8f3f68',
  'walk-f9209bd8848880',
]) pairedLedges.set(id, {tile: 'm61_48_38_00',
  from: [12448.474, 48.8586, 9772.8495], to: [12450.543, 49.2273, 9771.3406],
  detail: '在亮线尽头面向东南，对准前方高约 0.4 米的岩沿，向前跳约 2.6 米。'});
for (const id of [
  'walk-1521dd8e5f8c54', 'walk-46b4c3988827dc', 'walk-679c17550022fd', 'walk-7be8de3c228685',
  'walk-8274f20c43d907', 'walk-91eaebbbef9fdb', 'walk-c8baf7d8d24395', 'walk-d088f4799cec7c',
  'walk-d170c5a92103ca', 'walk-dfa98e3a6e997b',
]) pairedLedges.set(id, {tile: 'm61_51_45_00',
  from: [13174.7171, 320.6551, 11563.8817], to: [13177.239, 321.3226, 11563.37],
  detail: '在亮线尽头面向东偏南，对准前方高约 0.7 米的岩沿，向前跳约 2.6 米。'});

const earlierJumps = new Set([...ledgeJumps, ...pairedLedges.keys()]);
for (const id of [
  'walk-921ca94746d8d3', 'walk-afa6e91be95178',
]) pairedLedges.set(id, {tile: 'm60_43_34_00',
  from: [11208.2473, 60.8123, 8952.0619], to: [11206.973, 61.61, 8949.8438],
  detail: '在亮线尽头面向南偏西，对准前方高约 0.8 米的岩沿，向前跳约 2.6 米。'});
for (const id of [
  'walk-8ab475105d1cdb', 'walk-cb5aceb0edb852',
]) pairedLedges.set(id, {tile: 'm60_48_39_00',
  from: [12524.498, 93.7425, 10155.4186], to: [12526.5094, 94.1718, 10156.943],
  detail: '在亮线尽头面向东北，对准前方高约 0.4 米的岩沿，向前跳约 2.5 米。'});
for (const id of [
  'walk-46eee3f2f7d020', 'walk-e1a360e32428c7',
]) pairedLedges.set(id, {tile: 'm60_48_39_00',
  from: [12539.2702, 85.4405, 10100.585], to: [12538.3616, 86.0379, 10098.0862],
  detail: '在亮线尽头面向南偏西，对准前方高约 0.6 米的岩沿，向前跳约 2.7 米。'});
for (const id of [
  'walk-53058c96413864',
]) pairedLedges.set(id, {tile: 'm61_48_37_00',
  from: [12387.614, 55.7849, 9605.7852], to: [12385.3531, 56.1278, 9606.966],
  detail: '在亮线尽头面向西偏北，对准前方高约 0.3 米的岩沿，向前跳约 2.6 米。'});

const outboundCount = ledgeJumps.size;
for (const id of pairedLedges.keys()) ledgeJumps.add(id);
// The descent uses a separate rock beside the one-way edge. The two terrain records cannot trade anchors.
// 下行路线经原单向边旁的岩石绕行，两份地形记录的起落点不可互换。
const westStone = {
  origin: 'grace_scadu_altus_main_scadu_altus_west',
  from: [12279.776, 386.3956, 11620.806], middle: [12281.1577, 386.2183687, 11619.95525],
  to: [12281.049, 385.0638, 11618.0108],
  detail: '向东偏南跳约 1.6 米，落到稍低的踏石上。站稳后向南跳约 1.9 米，落到下方约 1.2 米的岩坡。',
  cue: '返程时从岩坡向北跳上踏石，再向西偏北跳回上方岩沿。',
};
const westBypasses = new Map();
for (const id of [
  'walk-57ea45b3a2afe6', 'walk-a55c765c3d4737', 'walk-d0916e5aae4d37',
  'walk-d918138436dd42', 'walk-e13ac0d7c3c64c',
]) westBypasses.set(id, {
  ...westStone, tile: 'm61_47_45_00', terrain: '3ee4f19b8283dc7dc42894669ecd61ebe925b856a78ac9b48332f61b60432775',
  anchors: ['b3205af595be112dbe3b72c6', '83aed83557958bfa7859ee50'],
});
for (const id of [
  'walk-404cf88e84c7cb', 'walk-4ede0b579be7db', 'walk-632a48e5302eb8',
  'walk-fc735e94eeaaf5',
]) westBypasses.set(id, {
  ...westStone, tile: 'm61_47_45_10', terrain: '16afc7a92e1ab231495f3347c4d70852917692e9b61abee26200bed85fb372d0',
  anchors: ['28eebfb30538e0a8e1e76356', '377a8c58d1e4d6c9a0b955f5'],
});

// The old steps and new bypass must belong to the same terrain even where their coordinates coincide.
// 即使坐标重合，原去程与踏石返程也必须取自同一份地形。
const westDescents = new Map([
  ['m61_47_45_00', ['cd5277d18bf11fa4e1ab72bb', '20be5efa6c889a22326d3167']],
  ['m61_47_45_10', ['bf99bd8d03437937be01f7ab', '44e8ef3e63b32563533d7567']],
]);

const westHash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function checkWestReturns(restrictions) {
  const {oneWay, returnVia, sharedPaths} = restrictions;
  const {keys, paths} = sharedPaths[westStone.origin];
  // The two landing groups follow the unchanged western road index.
  // 劳弗古遗迹的两组传送落点排在原有西侧步道之后。
  assert.equal(paths.length, keys.length);
  if (keys.length !== 155) {
    assert.equal(keys.length, 209);
    assert.equal(westHash({keys, paths}), '7d6c22dc5cf6c88dd5a158ea07d8835196f0c2ab101ff13cb1b99113011a38d1', 'west and both landing scenes');
  }
  assert.equal(westHash({keys: keys.slice(0, 155), paths: paths.slice(0, 155)}),
    'f18a528354c9e4147444adddaea8b6e688b374f5ae1b4fbb049d14e8d41c5850', 'west shared walks');
  const remaining = {...returnVia}, turns = [];
  for (const key of keys) {
    for (const rule of ['gates', 'thresholds', 'terrain', 'returns']) assert(!Object.hasOwn(restrictions[rule], key), key);
    const via = remaining[key];
    assert.equal(oneWay.includes(key), Boolean(via), key);
    if (!via) continue;
    assert(!westBypasses.has(key) && via.length === 1 && westBypasses.has(via[0]), key);
    turns.push([key, via]);
    delete remaining[key];
  }
  assert.equal(turns.length, 66);
  assert.equal(westHash(turns), '0e15c51d2b7446fdc0766f15c69c55bca9241f4b62201c0607054352dc1b1b06',
    'west return directions');
  return {...restrictions, returnVia: remaining};
}

export function checkWestJunction(tail, branch) {
  const {routeId: id, parts, links} = tail, bypass = westBypasses.get(branch.routeId);
  assert(bypass && tail.canDepart && branch.canDepart, id);
  assert([1, 2].includes(links.length) && parts.length === links.length + 1, id);
  assert.equal(branch.parts.length, 2, id);
  assert([...parts, ...branch.parts].every(p => p.floor === 'm61' && p.reverse === true), id);
  assert.deepEqual([parts[0].anchors.at(-1), parts[1].anchors[0]], westDescents.get(bypass.tile), id);
  assert.deepEqual([branch.parts[0].anchors.at(-1), branch.parts[1].anchors[0]], bypass.anchors, id);
  assert.deepEqual(links[0], {kind: 'native_transfer', rise: -.9885, forward: true, reverse: false, meters: 0}, id);
  if (links.length === 2) {
    assert.deepEqual(links[1], {kind: 'native_transfer', rise: -.7845, forward: true, reverse: true, meters: 0}, id);
  }
  assert.deepEqual(branch.links, [{kind: 'stone_steps', rise: -1.3318, forward: true, reverse: true, meters: 0}], id);
  // A turn must be possible below the one-way descent. Sharing the grace or upper approach is insufficient.
  // 取物后须在单向落差下方接上回程，同处赐福或共用上方来路都不能算作岔口。
  const path = new Set(branch.parts[1].anchors.filter(Boolean));
  assert(parts.slice(1).some(p => p.anchors.some(a => path.has(a))), id);
}

export function verifyWestJunctions(pickups, restrictions) {
  if (![...westBypasses.keys()].some(id => pickups.get(id)?.detour)) return;
  checkWestReturns(restrictions);
  const helpers = new Set();
  for (const key of restrictions.sharedPaths[westStone.origin].keys) {
    const via = restrictions.returnVia[key];
    if (!via) continue;
    const tail = pickups.get(key), branch = pickups.get(via[0]);
    assert(tail.preserved && branch.detour, key);
    assert.equal(tail.origin, westStone.origin, key);
    assert.equal(branch.origin, westStone.origin, key);
    checkWestJunction(tail.proof, branch.proof);
    helpers.add(via[0]);
  }
  assert.deepEqual(helpers, new Set(westBypasses.keys()));
}

// Older editions kept the original single drop. Each return uses its own measured middle landing.
// 旧版保持原来的单向跳落。每组返程分别核对实测中继落脚点。
const beamLanding = {
  editionKey: 'beamReturns', count: 8, origin: 'grace_ancestral_woods', edge: 10428,
  rise: -1.5906, anchors: ['9df6834ba81cd006e2263e5d', 'dbf4424b80c75ba91e04f5f8'],
  tile: 'm12_02_00_00',
  from: [1059.0246, -610.8723, 1463.786], middle: [1060.0866, -611.2715774, 1462.70765],
  to: [1061.8681, -612.4629, 1462.5176],
  detail: '向东南跳约 1.5 米，落到稍低的石梁上。站稳后向东跳约 1.8 米，落到下方约 1.2 米的石梁上。',
  cue: '返程时从下方石梁向西跳上中间的石梁，再向西北跳回高处。',
};

const caveLanding = {
  editionKey: 'caveLedgeReturns', count: 26, origin: 'grace_liurnia_of_the_lakes_main_stillwater_cave', edge: 4497,
  rise: -1.6411, anchors: ['f83b8142bba078c936d46836', '7cc65f8b6e0712863ed135c0'],
  tile: 'm31_04_00_00',
  from: [-8.0324, 217.4042, -83.742], middle: [-9.5258, 216.8409168, -84.30645],
  to: [-9.1748, 215.7631, -85.613],
  detail: '向西偏南跳约 1.6 米，落到低约半米的岩台。站稳后向南跳约 1.4 米，落到下方约 1.1 米的地面。',
  cue: '返程时向北跳上中间的岩台，再向东偏北跳回上层。',
};

const intermediateLandings = new Map();
for (const landing of [beamLanding, caveLanding]) {
  for (const [id, row] of measuredDescents) {
    if (row.origin === landing.origin && row.edge === landing.edge) {
      assert(!intermediateLandings.has(id), id);
      intermediateLandings.set(id, landing);
    }
  }
}

const rampartOrigin = 'grace_altus_plateau_main_rampartside_path';
const rampartRidge = [
  {
    from: [10752.64, 887.3794, 13526.1012], middle: [10751.2828123, 888.3554195, 13525.3862525],
    to: [10752.64, 888.8477, 13524.6259], rise: 1.4683, title: '踏石登台',
    anchors: ['956f6827d721a644e7dc8832', '45217a00190c64f3954f2322'],
    detail: '向西偏南跳约 1.5 米，踩上高约 1.0 米的踏石。站稳后向东偏南再跳约 1.6 米，落到对面岩台。',
    cue: '返程时先向西偏北跳约 1.6 米回到踏石，再向东偏北跳约 1.5 米回到亮线起点。',
  }, {
    from: [10750.701, 888.2795, 13524.858], middle: [10749.1803385, 887.6106687, 13524.5030112],
    to: [10747.3208, 887.508, 13524.7221], rise: -.7715, title: '沿踏石下行',
    anchors: ['e86e4f2ff4ee2b23856f910b', '8ce6a5b5cfa04d8d60286777'],
    detail: '向西偏南跳约 1.6 米，踩上低约 0.7 米的踏石。站稳后向西再跳约 1.9 米，落到对面岩台。',
    cue: '返程时先向东跳约 1.9 米回到踏石，再向东偏北跳约 1.6 米回到亮线起点。',
  },
];

const stormhillRidge = [
  {
    from: [11023.296, 196.3141, 9988.8348], middle: [11022.6547112, 195.5927515, 9990.0668662],
    to: [11021.4245, 195.0863, 9991.0345], rise: -1.2278, title: '沿踏石下行',
    anchors: ['15821cea7a176073ce0b490f', '73590e49de660e4d3e63c132'],
    detail: '向北偏西跳约 1.4 米，踩上前方的踏石。站稳后向西北再跳约 1.6 米，落到对面岩台。',
    cue: '返程时先向东南跳约 1.6 米回到踏石，再向南偏东跳约 1.4 米回到亮线起点。',
  },
  {
    from: [11076.6786, 179.2298, 10094.8498], middle: [11077.6302322, 179.3371992, 10093.5933137],
    to: [11078.348, 180.4418, 10095.27], rise: 1.212, title: '踏石登台',
    anchors: ['efbf6ddd081cf3c6e8692372', '8bc33898ed6a865e5f5d9fd1'],
    detail: '向东南跳约 1.6 米，踩上前方的踏石。站稳后向北偏东再跳约 1.8 米，落到对面岩台。',
    cue: '返程时先向南偏西跳约 1.8 米回到踏石，再向西北跳约 1.6 米回到亮线起点。',
  },
  {
    from: [11085.7598, 179.8264, 10097.7455], middle: [11086.5183787, 179.9137341, 10099.1259041],
    to: [11086.239, 180.2396, 10100.632], rise: 0.4132, title: '踏石登台',
    anchors: ['7579a71897dd8514037db2f8', '5df935fb0525fccb9f03768d'],
    detail: '向北偏东跳约 1.6 米，踩上前方的踏石。站稳后向北再跳约 1.5 米，落到对面岩台。',
    cue: '返程时先向南跳约 1.5 米回到踏石，再向南偏西跳约 1.6 米回到亮线起点。',
  },
];

const stoneTrails = [
  {
    editionKey: 'rampReturns', origin: rampartOrigin, count: 28, ridge: rampartRidge, ids: detours,
    roster: '55972fcd0f54a09d0473c850040a87af7e5ae56a025e776ae852d11a6d874032',
    approaches: 'ac8af46256892b494dddc1afd7f6c5faf6adcedd071e8217a9fca6a7906100fb',
    rise: -5.8174, cliff: [70732, 66908, 12363, 10102, [20, 52],
      '2fa9e4448db51a72be3345769e48cceeb6b07fb5091499c5ac5780693e1f1f4c'],
  }, {
    editionKey: 'stormhillReturns', origin: 'grace_limgrave_stormhill_warmasters_shack',
    count: 46, ridge: stormhillRidge, ids: stormhillIds,
    roster: '6fef4cab445983fdcbae9cc12cee5dd6cf7c454f1e1eeaf76eefed4f591197ad',
    approaches: 'b148b4738fb1a09834d7c7d015385b52cdc09a2fbd9280bb362e086e0f935b41',
    rise: -11.166, cliff: [58809, 58818, 11098, 10839, [20, 52],
      '3e52477b445ff7e133063a5818c2c65a620b6d4d22e22998c1e9492ef781cba4'],
  },
];

const stoneTrail = id => stoneTrails.find(trail => trail.ids.has(id));
const stamp = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function bindIntermediateReturns(pickups, review) {
  // Pin the original walks as a group. A shared grace alone cannot authorize a return.
  // 按整组原始路线核验返程，防止放行同一赐福下的其他路线。
  for (const {editionKey, origin, ids, count, roster} of stoneTrails) {
    if (review[editionKey] === undefined) continue;
    const keys = [...ids].filter(id => pickups.get(id)?.origin === origin).sort();
    assert.equal(review[editionKey], count);
    assert.equal(keys.length, count);
    assert.equal(stamp(keys), roster);
    for (const id of keys) {
      const row = pickups.get(id);
      assert(row.detour && !row.returnStep && !row.caveSlope, id);
      row.rampReturn = true;
    }
  }
  for (const landing of [beamLanding, caveLanding]) {
    const count = review[landing.editionKey];
    if (count === undefined) continue;
    assert.equal(count, landing.count);
    let bound = 0;
    for (const [id, action] of intermediateLandings) {
      if (action !== landing) continue;
      const row = pickups.get(id);
      assert(row?.detour && row.origin === landing.origin, id);
      row.jumpReturn = true;
      bound++;
    }
    assert.equal(bound, count);
  }
}

const stoneClimbs = new Map();
for (const id of [
  'walk-04b834a983791f', 'walk-0bcaa0f15ef6f9', 'walk-149d12e09a2938', 'walk-175d3babad81dc',
  'walk-1a9e0ccfe70a8f', 'walk-22722bcb2ba768', 'walk-26ed8570bd291c', 'walk-2f5ac60bc994c9',
  'walk-2f9886d3ccf25a', 'walk-358c2be1f13821', 'walk-38d30cfa8dac3d', 'walk-4034f82bbf7a6a',
  'walk-432b7ee6f58a9b', 'walk-444341b50a7d7e', 'walk-44e73906a8e0c1', 'walk-48bbd3699a442c',
  'walk-48fbf74981013f', 'walk-4a5f8a7ce71915', 'walk-4fc1abcda9ce6a', 'walk-528bd6a0908b87',
  'walk-5432ee666bcfda', 'walk-5eddde3ed837ea', 'walk-614803919cc93a', 'walk-621bf4275ad8d8',
  'walk-65bc82de0ecc9d', 'walk-6b8539daeaa7c7', 'walk-6b95437957494e', 'walk-6bdd24acf3bca4',
  'walk-6f1c267f6ecced', 'walk-6fd8623c6502cd', 'walk-7b690d9e0c250c', 'walk-7f19b6c8c5c888',
  'walk-7f2b37f0d2db5e', 'walk-808e3c64f4abb4', 'walk-8b22ec06b0b857', 'walk-9121799dd12fd5',
  'walk-94551045e99610', 'walk-96023dcfdc39b8', 'walk-9823294ce851a0', 'walk-997c319d3d572b',
  'walk-9bd5437397e855', 'walk-9d1d30c4a2a1c0', 'walk-a2940bba1ea098', 'walk-a6f05069a129da',
  'walk-a92334cac18ea0', 'walk-ac4b122478bc38', 'walk-b1532f5934431a', 'walk-b2d067271d26b1',
  'walk-b3cd67bb374b76', 'walk-b8d38bc23f4631', 'walk-c8356a10e6e57f', 'walk-ccfc715b9ace52',
  'walk-d23dbdedc31504', 'walk-d828ab07f02a62', 'walk-da65d57d4a8150', 'walk-dee17aff4b2102',
  'walk-e1043fa6b5ed5e', 'walk-e2e30917cf1cc0', 'walk-e417395f61798d', 'walk-e7853baf136be4',
  'walk-ea48f0b69b2057', 'walk-ef5dc8568337c9', 'walk-f09e2feff96030', 'walk-f2bdd2a725bdf8',
  'walk-f7b32d698a94bf', 'walk-fa99af0723ef8e', 'walk-fbc011d3f0e635', 'walk-fd2779c5eef30f',
  'walk-fde4eda75420d9',
]) stoneClimbs.set(id, {tile: 'm61_48_43_00', origin: 'grace_scadu_altus_moorth_ruins',
  source: [96916, 96397, 13527, 19346, '6d3bf4bd6f3c3a2395f831ab4b33b997a32e52569cbe69b4b6704360b539211b'],
  from: [12505.059, 385.7212, 11206.997], to: [12507.516, 387.6606, 11206.074],
  middle: [12506.285, 386.61257664, 11206.18],
  detail: '在亮线尽头朝东南跳约 1.5 米，站稳在高约 0.9 米的踏石上。再向东跳约 1.2 米，登上高约 1 米的岩台。',
  cue: '登上岩台后沿亮线走。返回时先向西跳回踏石，站稳后再往西北跳到下方的岩坡。'});
for (const id of [
  'walk-2406dd717eded6',
]) stoneClimbs.set(id, {tile: 'm61_48_40_00', origin: 'grace_shadow_realm_gravesite_plain',
  source: [54297, 54294, 2975, 4562, '7e1cc1fa3dfb9cbecb5a7c7134631989b808afe3db794b071193611c53b242be'],
  from: [12373.5714, 229.6129, 10447.1563], to: [12376.046, 229.6997, 10446.435],
  detail: '在亮线尽头面向东偏南，对准前方高约 0.1 米的岩沿，向前跳约 2.6 米。',
  cue: '站稳后沿岩台上的亮线继续走。返程时可以从同一处跳回下方。'});
for (const id of [
  'walk-51827c22114b73',
]) stoneClimbs.set(id, {tile: 'm12_02_00_00', origin: 'grace_siofra_river_bank',
  source: [1540, 1542, 18905, 18767, 'dacf0405c987eef65a8f7cfee4291cc497c7497a2a7ab44be66a42cc260998fc'],
  from: [1009.8878, -835.5508, 1272.523], to: [1007.3679, -834.931, 1272.592],
  detail: '在亮线尽头面向西，对准前方高约 0.6 米的岩沿，向前跳约 2.5 米。',
  cue: '站稳后沿岩台上的亮线继续走。返程时可以从同一处跳回下方。'});
for (const [id, site] of stoneClimbs) pairedLedges.set(id, site);

// The archived edges were paired. The replacement descents have only one legal direction.
// 归档断口带有双向标记，替代它们的实测跳落仅允许下行。
const descents = new Map();
for (const id of [
  'walk-069fe7a6f43e29', 'walk-0ae56c4e2850e5', 'walk-0fca96b776ae63', 'walk-1234c9b5a4e349',
  'walk-1856e921b6cd11', 'walk-1872145abe087b', 'walk-1c1ead5db946d3', 'walk-1c214c8827c3a4',
  'walk-1f39d89095587b', 'walk-23ca1e41c6b7f2', 'walk-23db974e0f251e', 'walk-252fe175003732',
  'walk-33e66914bedaf3', 'walk-36c67f930e345b', 'walk-37792814c4b3b7', 'walk-3a5908e302202c',
  'walk-44686bb1e324d4', 'walk-47a2c7be6ce5f6', 'walk-4f4f7bebd471ea', 'walk-5426cd66d9b5b6',
  'walk-58d4c83734e71f', 'walk-6b55e183fc8b5d', 'walk-7356bad81783ba', 'walk-7c03847c36d51d',
  'walk-7dbae355f6ff43', 'walk-807dc22f01a8ee', 'walk-823992d03e6ebc', 'walk-843b2d0c1e9bf8',
  'walk-8683d24ae396a1', 'walk-870cce5bb7668b', 'walk-880350c4ef4f04', 'walk-8b30370fe3d203',
  'walk-8d11e05dd87643', 'walk-8dd86944771bf4', 'walk-9172c231cb24fc', 'walk-9308026015e386',
  'walk-94abacb4baa439', 'walk-9649a3adaa4455', 'walk-a3a52bc997df31', 'walk-a8cada827a1572',
  'walk-ab4e33ea5a58af', 'walk-b04ec81a63f066', 'walk-b289afea370ba7', 'walk-b5f52d1a1499ab',
  'walk-b8f4170460aa76', 'walk-b97d9cdd46c2fa', 'walk-bb8837c8d6d7de', 'walk-bb969bbaf2eb5b',
  'walk-bcfba08d98ca46', 'walk-bd88a327bd21f2', 'walk-bee02e708137db', 'walk-bfa2fa2f58191e',
  'walk-c3dc80b1133cdf', 'walk-c96e7012498321', 'walk-ccf3b04e9a2e2a', 'walk-cf1ae52ea39f2a',
  'walk-d38474b713f058', 'walk-daf31e6116d817', 'walk-dcafa26ede22cb', 'walk-dd1f35943e3c06',
  'walk-e96c0440474ddb', 'walk-f0d53aa4c23689', 'walk-f731fbe6ac40af',
]) descents.set(id, {
  origin: 'grace_altus_plateau_main_shaded_castle_ramparts', tile: 'm60_39_54_00', original: [5060, 5018],
  from: [10136.1898, 722.2504, 13886.4515], to: [10138.7826, 717.6205, 13883.7355],
  detail: '在城墙南侧面向东南，先看清墙外低约 4.6 米的毒沼。助跑后向前跳约 3.8 米，落到城墙外侧。',
  cue: '此处只能向下跳。落地后会累积中毒量，请沿亮线前进。',
});
for (const id of [
  'walk-04d86907ce8547', 'walk-0f5df5852f7634', 'walk-1dbe43188c40e5', 'walk-240454e71a8e7f',
  'walk-2d0804a43e4d66', 'walk-2f71af0cc449d1', 'walk-40aeb375e2e8f4', 'walk-51cb05d0b25040',
  'walk-57aff6ae284137', 'walk-5b3662ad1673ed', 'walk-5c14460acb8c45', 'walk-758052d6cdd57a',
  'walk-7c3e0afcb892ef', 'walk-8b16d2aa533753', 'walk-8d51ea95131b0b', 'walk-911196373fc89a',
  'walk-b497373d3df2db', 'walk-b51e1850fe3b58', 'walk-b745ccb498a57b', 'walk-c2c8ec7caf9104',
  'walk-c594bf79c817cd', 'walk-c81b3d4c48506d', 'walk-cbbe664dfeaef2', 'walk-d777d9e84b498e',
  'walk-e7546fc3b66e97', 'walk-eb2199dfa41749', 'walk-f5d11ec91084a1',
]) descents.set(id, {
  origin: 'grace_liurnia_of_the_lakes_main_liurnia_highway_north', tile: 'm60_39_41_00', original: [12111, 14986],
  from: [10209.3662, 248.4667, 10748.3145], to: [10210.3191, 246.0989, 10742.9501],
  detail: '在亮线尽头面向南偏东，先看清低约 2.4 米的落脚处。退后约 2 米助跑，从岩沿跳出约 5.4 米。',
  cue: '此处只能向下跳。落地后请沿亮线继续走。',
});

const sluiceOrigin = 'grace_shadow_realm_ruined_forge_starfall_past';
// Bind the first stop beyond the gate and the number of actions to each approved route.
// 每条路线都固定穿门后的首个步点和沿途动作数。
const sluices = new Map([
  ['walk-0da908621ed689', [6, 3]],
  ['walk-0e66d091ba2cda', [5, 2]],
  ['walk-0eca46864b2dba', [5, 2]],
  ['walk-11558dab66c2dc', [6, 3]],
  ['walk-14364c6cc05cbb', [6, 3]],
  ['walk-2ae7f7bc4ad251', [6, 2]],
  ['walk-2b4e27d73277ef', [6, 3]],
  ['walk-304b6654efdd9c', [6, 2]],
  ['walk-35396c970d8a68', [6, 3]],
  ['walk-45d6b72eb90095', [6, 3]],
  ['walk-4c0d11a0160ca3', [6, 3]],
  ['walk-4de0d401a408f3', [6, 2]],
  ['walk-5515080271a985', [5, 2]],
  ['walk-5f6e0ecc742267', [6, 3]],
  ['walk-64a3043d74a273', [6, 3]],
  ['walk-6766f482e08700', [6, 3]],
  ['walk-6f57f2b904562d', [6, 3]],
  ['walk-7ebaec7bea0488', [6, 3]],
  ['walk-9ba01a1ed080c2', [6, 3]],
  ['walk-a593295d9a2260', [6, 3]],
  ['walk-b54700eb2c4155', [6, 2]],
  ['walk-bb2e7f813a7152', [6, 3]],
  ['walk-bd1a18bc4f04b1', [5, 2]],
  ['walk-cff9295ce70f15', [6, 3]],
  ['walk-d7b7122afda62d', [6, 2]],
  ['walk-e46d4d0f9c9bcb', [6, 2]],
  ['walk-ed50f6bf491993', [6, 2]],
  ['walk-efc293968c6f41', [6, 3]],
  ['walk-f1ce7b789d1a66', [6, 3]],
  ['walk-faad013f0b4ee2', [6, 3]],
  ['walk-fec6c3fc1de00f', [5, 2]],
]);

const sluiceEncounters = new Map([
  ['walk-11558dab66c2dc', ['ambushArea', 42020229, 1590]],
  ['walk-14364c6cc05cbb', ['ambushArea', 42020205, 1590]],
  ['walk-35396c970d8a68', ['ambushArea', 42020207, 1590]],
  ['walk-4c0d11a0160ca3', ['ambushArea', 42020206, 1590]],
  ['walk-9ba01a1ed080c2', ['ambushArea', 42020214, 1590]],
  ['walk-a593295d9a2260', ['encounterStand', 42020217, 1591]],
  ['walk-bb2e7f813a7152', ['ambushArea', 42020230, 1590]],
  ['walk-f1ce7b789d1a66', ['ambushArea', 42020215, 1590]],
  ['walk-faad013f0b4ee2', ['ambushArea', 42020216, 1590]],
]);

export function checkSluiceReturns({restrictions}) {
  const {oneWay, gates, thresholds, terrain, returnVia} = restrictions;
  assert.deepEqual(oneWay.filter(id => sluices.has(id)).sort(), [...sluices.keys()].sort());
  for (const id of sluices.keys()) {
    for (const group of [gates, thresholds, terrain, returnVia]) assert(!Object.hasOwn(group, id), id);
  }
  return {...restrictions, oneWay: oneWay.filter(id => !sluices.has(id))};
}

function checkSluiceProof(id, proof, previous) {
  const [cut, count] = sluices.get(id);
  function links(drop) {
    return [['stone_steps', 0], ['native_transfer', drop], ['ladder', 10.0331]].slice(0, count)
      .map(([kind, rise]) => ({kind, rise, reverse: false, forward: true, meters: 0}));
  }
  assert.equal(previous.parts[0].floor, 'm42_02_00_00', id);
  assert.deepEqual(proof.links, links(-4.3938), id);
  assert.deepEqual(previous.links, links(-4.6734), id);
  assert.deepEqual(proof.parts[0], previous.parts[0], id);
  assert.deepEqual(proof.parts.slice(3), previous.parts.slice(3), id);
  // A shorter pre-gate approach cannot join between the lever and the open doorway.
  // 门前的短路不得在拉杆与闸门之间接入。
  assert(proof.parts[1].anchors.every(anchor => anchor === null), id);
  const anchors = proof.parts[2].anchors;
  assert(anchors[cut] && anchors.slice(0, cut).every(anchor => anchor === null), id);
}

function checkSluiceTrack(walk, source, cues) {
  const {id, parts, receipt: {gaps}} = walk;
  const [, count] = sluices.get(id);
  assert.equal(source.origin, sluiceOrigin, id);
  assert.equal(gaps.length, count, id);
  assert.equal(source.receipt.gaps.length, count, id);
  assert.deepEqual(source.receipt.gaps.map(g => g.reason), gaps.map(g => g.reason), id);
  assert.deepEqual(parts[0].points, source.parts[0].points, id);
  assert.deepEqual(gaps[0], {reason: 'stone_steps', detail: source.receipt.gaps[0].detail,
    footholds: [[125.9785, 339.25, -106.8331], [124.5392, 339, -107.26]]}, id);
  assert.deepEqual(parts[0].points.at(-1), [124.5929, 339, -107.6331], id);
  assert.deepEqual(parts[1].points[0], gaps[0].footholds.at(-1), id);
  assert.deepEqual(parts[1].points.at(-1), [114.8352, 339.0438, -109.1906], id);
  assert.deepEqual(parts[2].points[0], [116.3242, 334.65, -108.316], id);
  assert.match(cues[0][5], /拉动拉杆.*石门降到与地面齐平.*西南/, id);
  assert.match(cues[0][6], /再次拉杆会把门升起来/, id);
  assert.match(cues[1][4], /单向.*石门已经降下.*东北.*4\.4 米/, id);
  assert.match(cues[1][5], /1\.7 米.*穿过第一道闸门/, id);
  if (sluiceEncounters.has(id)) {
    const {kind, actor, face, stand} = source.receipt.trigger;
    assert.deepEqual([kind, actor, face], sluiceEncounters.get(id), id);
    assert.deepEqual(parts.at(-1).points.at(-1), stand, id);
    assert.deepEqual(walk.guide.steps.at(-1), source.guide.steps.at(-1), id);
    assert.equal(walk.guide.labels.at(-1), source.guide.labels.at(-1), id);
  } else assert(!source.receipt.trigger, id);
  if (count === 3) {
    assert.equal(gaps[2].reason, 'ladder', id);
    assert.equal(gaps[2].detail, source.receipt.gaps[2].detail, id);
    assert.deepEqual(parts[2].points.at(-1), [200.8748, 334.0036, -133.451], id);
    assert.deepEqual(parts[3].points, source.parts[3].points, id);
    assert.match(cues[2][4], /梯子向上约 10\.03 米/, id);
  }
}

// Check the old edge independently from the new approach. A return never reverses the original drop.
// 原始接缝与新落脚点要分别核对。返程经过新岩台，不能倒放旧路线的单向跳落。
const runways = [
  {
    field: 'rubbleReturns', origin: 'grace_nokron_eternal_city', tile: 'm12_07_00_00',
    priorRise: -.2343, priorReverse: false, priorKind: 'stone_steps', preserved: true,
    edge: [5393, 6172, '233565cb8da92e886fb6355006f73df4ed26f74cfc7f5312395208f5983766d3'],
    rise: -.348, anchors: ['82a46003fbc2045eff5facac', '46a15103ea2f548d33bfb3e1'],
    from: [832.0273, -583.234, 1216.6516], footholds: [[830.9205, -583.582, 1214.1718]],
    detail: '从碎石堆朝南偏西跳约 2.7 米，落到石沿外的平地上。',
    cue: '落脚处比碎石堆低约 0.3 米。如果面前是悬崖，请退回碎石堆，沿亮线找石沿外的平地。',
    keys: [
      'walk-2ed85c0bd7f5dc', 'walk-3acbb482a3a2fe', 'walk-4914c293dc6c48', 'walk-53e82a88472c24',
      'walk-70b7442e60d08e', 'walk-70d0117f329dae', 'walk-863795aef65697', 'walk-e63b97a127edb4',
    ],
  },
  {
    field: 'caveRunways', origin: 'grace_liurnia_of_the_lakes_main_stillwater_cave',
    tile: 'm31_04_00_00', floor: 'm31_04_00_00', priorRise: .0902, priorReverse: true, preserved: true,
    edge: [4574, 4560, 1505, 1496, '30cb181863b29ed420b629435f0eecbc216752aeae4c54e2bb1649bdef2b53d7'],
    rise: -.098, anchors: ['19d4d496a2578b389b2ddf14', 'a3f918d7fa93f11364851349'],
    from: [5.9134, 221.3671, -82.8551],
    footholds: [[5.8934099, 221.4666711, -82.8850747], [6.99185, 221.4882323, -84.61595],
      [9.10385, 221.4325303, -87.94395], [10.2022901, 221.2789538, -89.6748253], [10.0323, 221.2691, -89.5048]],
    detail: '先避开腐败信徒的远程攻击。面朝东南，沿上层岩台助跑约 2 米，在边缘起跳，越过约 3.9 米宽的裂缝。',
    cue: '落到对面的平岩后继续向东南走约 2 米，接回亮线。返程时向西北助跑，跳回原来的岩台。',
    keys: [
      'walk-0001381ce8c494', 'walk-05a01254aae6c3', 'walk-1648ca9969f134', 'walk-1d9ac6410ef80f',
      'walk-332f703577ce70', 'walk-447798befb2401', 'walk-620f4fd79aa0ff', 'walk-680459dad6f0be',
      'walk-69d3860643df93', 'walk-8f97c9ad81b637', 'walk-921d63fe493ef4', 'walk-a9f3d019fda7f5',
      'walk-d0eb36e75f8091', 'walk-dbeb9410ed6b67', 'walk-f00ab042a1f5c7', 'walk-f2a0bbc89f2f86',
      'walk-f5c8aae03bf165', 'walk-f828c012636923', 'walk-fdc43fbdfac377',
    ],
  },
  {
    field: 'roadReturns', origin: 'grace_altus_plateau_mt_gelmir_road_of_iniquity',
    tile: 'm60_36_54_00', floor: 'm60', priorRise: -1.5302, priorReverse: false, preserved: false,
    edge: [56832, 56829, 11713, 6776, '6a1aefc3d244d12ef8300c5045f54b69afc28daf4b169470b9ff94d1f5377d98'],
    rise: -1.2634, anchors: ['3d1148b83f5d7728f4c6e5f2', 'c2265f306c572a6dffee4f3a'],
    from: [9262.7327, 962.7817, 13883.5978],
    footholds: [[9264.5967, 962.7078104, 13884.1456], [9266.276, 961.5183, 13886.2499]],
    detail: '向东偏北跳约 1.9 米，落到前方的平岩上。站稳后向东北跳约 2.7 米，落到下方约 1.2 米的岩坡。',
    cue: '返程时从岩坡向西南跳上平岩，再向西偏南跳回上层。',
    keys: [
      'walk-32865f5f294f75', 'walk-4480664dd38b21', 'walk-7fe24c0fba4c63', 'walk-db4434847c3945',
    ],
  },
];

const runwayById = new Map(runways.flatMap(row => row.keys.map(id => [id, row])));
const encounters = new Map([
  ['walk-0001381ce8c494', '39f7c569ed73803102662238a412a4b81501f762eeb7f3227b23c0797c373832'],
  ['walk-1648ca9969f134', 'fa237052b33c29cef8208f8179c7b147c5881984917ace8ae193692d693d1689'],
  ['walk-a9f3d019fda7f5', 'e2a3f783ee3f53055b3fcbaccdc42117870d7f6ecc8ac44c4122626d567ef194'],
  ['walk-d0eb36e75f8091', '755be6e078a13450f4b89d3303a6e4a783bee912c8561667732c338445ac7ac7'],
  ['walk-f5c8aae03bf165', 'a2968fd5278e3a1dffeaaf03272893e62ce963cc53e263558706138668ff3e9b'],
  ['walk-f828c012636923', '634bca8c6f5883114f9918c7e6f25a6494531232302c43c78cc3ab670eef11ef'],
]);

export function bindRunways(preserved, pickups, review) {
  let count = 0;
  for (const runway of runways) {
    const total = review[runway.field];
    if (total === undefined) continue;
    assert.equal(total, runway.keys.length, runway.field);
    for (const id of runway.keys) {
      const pickup = pickups.get(id);
      assert(pickup?.origin === runway.origin && !pickup.rerouted && !pickup.detour && !pickup.aligned, id);
      // Deduct each replacement once. The original crossing direction is checked independently.
      // 每次改道只扣除一条原轨迹，原跨越方向另行复核。
      assert.equal(preserved.delete(id), runway.preserved, id);
      pickup.jumpReturn = pickup.detour = true;
      count++;
    }
  }
  return count;
}

function checkRunway({id, origin, guide, parts, receipt}, source, cue, runway) {
  assert.equal(origin, runway.origin, id);
  const [prior] = source.receipt.gaps;
  if (runway.priorKind === 'stone_steps') {
    const {map, part, kind, faces, digest} = prior.stones;
    assert.deepEqual([map, part, kind], [runway.tile, 'AEG230_748_1001', 'leap'], id);
    assert.deepEqual([...faces, digest], runway.edge, id);
    assert.deepEqual(prior.end, [831.4551, -583.3477, 1217.0015], id);
    assert.deepEqual(prior.start, [831.2175, -583.582, 1214.5193], id);
    assert(!prior.returnLeap && !source.receipt.walls?.length && !source.receipt.locks?.length, id);
  } else {
    const {map, edge, opposite, fromFace, toFace, flags, digest} = prior.transition;
    assert.equal(map, runway.tile, id);
    assert.deepEqual([edge, opposite, fromFace, toFace, digest], runway.edge, id);
    assert.deepEqual(flags, [20, runway.priorReverse ? 20 : 52], id);
  }
  assert.deepEqual(parts[0].points.at(-1), runway.from, id);
  assert.deepEqual(parts[1].points[0], runway.footholds.at(-1), id);
  assert.deepEqual(receipt.gaps[0], {reason: 'stone_steps', detail: runway.detail, footholds: runway.footholds}, id);
  assert.equal(cue[5], runway.cue, id);
  const {trigger} = source.receipt;
  if (!encounters.has(id)) return assert(!trigger, id);
  assert.equal(trigger?.kind, 'ambushArea', id);
  const signed = JSON.stringify(trigger, Object.keys(trigger).sort());
  assert.equal(createHash('sha256').update(signed).digest('hex'), encounters.get(id), id);
  assert.deepEqual(parts[1].points.at(-1), trigger.stand, id);
  assert.equal(guide.labels.at(-1), source.guide.labels.at(-1), id);
  assert.deepEqual(guide.steps.at(-1), [1, parts[1].points.length - 1, ...source.guide.steps.at(-1).slice(2)], id);
}

// A preview can carry two active flags. Only the measured descents below enter the walk graph.
// 预览可能有两个启用标记。路网只采用下列已核对的单向下落。
const nativeDrops = new Map();
for (const [[origin, tile, edge, opposite, priorRise], steps, ids] of [
  [
    ['grace_gravesite_plain_main_pillar_path_waypoint', 'm61_48_41_00', 101384, 101389, -3.4854],
    [
      [-3.8554, 'da7fecd9824c1e3907b59469', '6be2168e79d7084c17d9acfc', [12310.8265, 400.5153, 10650.0544], [12309.8887, 396.6599, 10651.2476]],
      [-1.8122, 'f4684c0b6f1a8867a4fd23e5', '6461393528bf81b90ee1f26f', [12309.4446, 396.407, 10650.9474], [12307.9912, 394.5948, 10651.2919]],
    ],
    [
      'walk-02674a3707452e', 'walk-0558069af12fe3', 'walk-067e01eea12b44',
      'walk-325b23e90a118f', 'walk-3d4711533781e8', 'walk-48172bf0014ffd',
      'walk-77f8d76a294963', 'walk-7a418f7d00a7cd', 'walk-7ad1ded971af30',
      'walk-9ff96650ced7fc', 'walk-a455190b21bfd9', 'walk-a9a0591a5c5d68',
      'walk-b6c94de668805e', 'walk-bab49c96d0c655', 'walk-c7385ce4b9ef6c',
      'walk-d533ca39da38b4', 'walk-f30633f9f3997b',
    ],
  ],
  [
    ['grace_liurnia_of_the_lakes_bellum_highway_east_raya_lucaria_gate', 'm60_36_48_00', 70535, 69091, -1.5687],
    [
      [-3.792, 'bc12c89dd96d7578a5c931ee', '51d8c451ce72846d0499e89f', [9403.5536, 310.3043, 12292.8815], [9402.4152, 306.5123, 12291.8961]],
    ],
    [
      'walk-1218eb5e134e93',
    ],
  ],
  [
    ['grace_liurnia_of_the_lakes_main_church_of_vows', 'm60_37_47_00', 57102, 51922, -2.1465],
    [
      [-2.5698, '67204453061b1f848ba2a6c9', 'd9f092313717a68fcc8e8234', [9725.4331, 369.6013, 12109.0506], [9726.7102, 367.0315, 12110.4554]],
    ],
    [
      'walk-1335232dedf378', 'walk-141fd2e711ad9a', 'walk-388b788210c4ff',
      'walk-4dc02d94a27170', 'walk-56f3cbb188d494', 'walk-5bf8ee25f8232a',
      'walk-5d38fbd4750716', 'walk-71c9e6641212fc', 'walk-728ea61ff5c94f',
      'walk-8d795220c19a24', 'walk-8e0515fe36c4db', 'walk-b7a028b696829b',
      'walk-c15064ee5e66a7', 'walk-c162a3b1219ec7', 'walk-c2181397e7066c',
      'walk-cf83d5a46037f5', 'walk-fbe4e9a29eb661',
    ],
  ],
  [
    ['grace_liurnia_of_the_lakes_main_mausoleum_compound', 'm60_37_47_00', 55382, 56580, -2.4308],
    [
      [-2.1369, 'e0459a1f07e21c9a385055fa', '52ab2ec34ff4222525161295', [9572.6834, 390.6379, 12214.453], [9573.727, 388.501, 12214.2816]],
    ],
    [
      'walk-203cdbd67cbcd4', 'walk-6daaebb4699078', 'walk-715688a3095dc1',
      'walk-a67a54246d571c',
    ],
  ],
  [
    ['grace_altus_plateau_mt_gelmir_ninth_mt_gelmir_campsite', 'm60_37_54_00', 58900, 65155, -1.3023],
    [
      [-1.0929, '3b06e289b1f774dd25d795d5', 'a1ba20c76ec5e69824c2df9f', [9577.0873, 1016.2159, 14008.3169], [9578.2209, 1015.123, 14009.0855]],
    ],
    [
      'walk-3ce8e6c76967c0', 'walk-4935586baad5fd', 'walk-66a98ac06f08d4',
      'walk-f25778ef88fd55',
    ],
  ],
  [
    ['grace_gravesite_plain_main_ellac_river_downstream', 'm61_47_41_00', 96537, 96545, -3.0505],
    [
      [-3.2515, '29b0bf59c6b9eafcfa49c9ae', '40208530227e2e1d1ed2b538', [12208.9161, 96.0555, 10588.8441], [12209.4834, 92.804, 10587.5244]],
    ],
    [
      'walk-43f054016a1565', 'walk-600066af4d61e6',
    ],
  ],
  [
    ['grace_altus_plateau_main_abandoned_coffin', 'm60_36_51_00', 26962, 26961, -2.074],
    [
      [-3.4218, 'eebe591cb39e71ca3d52c15f', '02e36a1f1a3fdd99c9aec0e2', [9307.0847, 655.9185, 13233.7632], [9305.7383, 652.4967, 13232.289]],
    ],
    [
      'walk-51c5069e3eb3b9',
    ],
  ],
  [
    ['grace_gravesite_plain_foot_of_the_jagged_peak_grand_altar_of_dragon_communion', 'm61_49_39_00', 79967, 79966, -1.7348],
    [
      [-3.1096, '2188590555aaccebaa065b0b', '1340c97b768b5dbdfbf06c0b', [12642.3819, 79.2811, 9996.4862], [12642.6153, 76.1715, 9994.7376]],
    ],
    [
      'walk-5e03acc464ab08', 'walk-c8a30207c1e382',
    ],
  ],
  [
    ['grace_limgrave_main_summonwater_village_outskirts', 'm60_44_38_00', 58741, 58745, -2.5543],
    [
      [-2.3887, 'c8eaea6d2bf2489f4c7672cc', '5eb26732058ca1cb3ac22313', [11358.1359, 115.0582, 9943.9726], [11359.7494, 112.6695, 9944.4764]],
    ],
    [
      'walk-6f1f8395562374',
    ],
  ],
  [
    ['grace_limgrave_main_agheel_lake_south', 'm60_44_35_00', 59903, 61058, -2.1679],
    [
      [-2.9085, 'd4b5ca3c973758078e6e355d', '231ab43c896656165b3d04ad', [11426.5498, 103.7374, 9031.9944], [11428.3854, 100.8289, 9032.3603]],
    ],
    [
      'walk-80aee96afaf54d',
    ],
  ],
  [
    ['grace_altus_plateau_mt_gelmir_ninth_mt_gelmir_campsite', 'm60_37_54_00', 58900, 65155, -1.3023],
    [
      [-1.4141, '610a67f5a4962c79792da99e', '20868369ab889c0b5dffd990', [9577.2805, 1016.6529, 14007.632], [9577.333, 1015.2388, 14005.8658]],
    ],
    [
      'walk-91a98307181220', 'walk-fb47459fe23523',
    ],
  ],
  [
    ['grace_scadu_altus_main_recluses_river_downstream', 'm61_50_45_00', 67724, 67727, -1.6304],
    [
      [-1.4022, '2da27a5bd3bb0ecb63a50a61', '33bb85499cacc15da5f303a0', [13028.1224, 239.4243, 11538.9181], [13026.7881, 238.0221, 11539.1886]],
      [-1.3491, '4e1457518ec4e5fa407d9e08', '7d6b1dc9694bde0a64b441a2', [13026.6388, 237.9321, 11539.7891], [13025.6222, 236.583, 11540.8405]],
    ],
    [
      'walk-b0991c63aa1a7c', 'walk-b1d3407849eba6',
    ],
  ],
  [
    ['grace_liurnia_of_the_lakes_main_converted_tower', 'm60_34_43_00', 39658, 39665, -3.0033],
    [
      [-3.1053, '5a231225f2fa6328827cab2b', 'b719a2a299888bfd38a41a29', [8752.309, 268.966, 11067.7621], [8753.3684, 265.8607, 11068.3822]],
    ],
    [
      'walk-bc91cdeb994580',
    ],
  ],
  [
    ['grace_limgrave_stormhill_limgrave_tower_bridge', 'm34_10_00_00', 103060, 98418, -1.0787],
    [
      [-3.3175, 'b30bfcdbea4050db4f08b5e0', '4c7f07bf95be0668a75655b3', [161.7017, 41.1567, 209.9612], [159.9907, 37.8392, 209.1106]],
    ],
    [
      'walk-ece02919787b9f',
    ],
  ],
]) {
  const landings = steps.map(([rise, from, to, upper, lower]) => ({rise, from, to, upper, lower}));
  for (const id of ids) {
    assert(!nativeDrops.has(id), id);
    nativeDrops.set(id, {origin, tile, edge, opposite, priorRise, landings});
  }
}

function checkNativeDrop(id, proof, previous, {tile, priorRise, landings}) {
  const link = (rise, reverse) => ({kind: 'native_transfer', rise, forward: true, reverse, meters: 0});
  assert.deepEqual(previous.links, [link(priorRise, true)], id);
  assert.deepEqual(proof.links, landings.map(({rise}) => link(rise, false)), id);
  const floor = /^m6[01]_/.test(tile) ? tile.slice(0, 3) : tile;
  assert(proof.parts.every(part => part.floor === floor), id);
  for (const [i, {from, to}] of landings.entries()) {
    assert.deepEqual([proof.parts[i].anchors.at(-1), proof.parts[i + 1].anchors[0]], [from, to], id);
  }
}

function isLedge(id) {
  return runwayById.has(id) || westBypasses.has(id) || stoneClimbs.has(id) || ledgeJumps.has(id) || descents.has(id) ||
    measuredDescents.has(id) || anchoredDescents.has(id);
}

// Match the full cliff roster before allowing a different, reversible seam.
// 先核对原陡坎的整组路线，沿新接缝绕行的步道才允许双向通行。
const seamDetours = new Map();
for (const [roster, site] of [
  [measuredDescents, {
    origin: 'grace_limgrave_main_seaside_ruins', edge: 49082, opposite: 53238,
    original: [6476, 11499], priorRise: -1.626, rise: .015, direction: '北',
    terrain: '059241262269d51f88bb5061e760aea1463504f2d87d7869bd2d0ec511000b83',
    anchors: ['28a6af18f516d59dcaeccb68', '14042f0fcf4fdff4a5bbdf36'],
    left: [11239.2949, 64.6564, 9727.9642], right: [11239.3099, 64.6714, 9728.0022],
  }],
  [nativeDrops, {
    origin: 'grace_liurnia_of_the_lakes_main_church_of_vows', edge: 57102, opposite: 51922,
    original: [5174, 9916], priorRise: -2.1465, rise: .0002, direction: '西',
    terrain: '7436ec5e7ec6db3f7f11697626bfd75c3c5e987db08c46727a49f5e05ddf3005',
    anchors: ['6bdfb8a7b941df366a019ba8', 'b6cb4a3c24f0d11454c453ca'],
    left: [9728.0015, 366.8536, 12108.9103], right: [9727.9884, 366.8538, 12108.909],
  }],
]) {
  for (const [id, row] of roster) {
    if (row.origin !== site.origin || row.edge !== site.edge) continue;
    assert.equal(row.opposite, site.opposite, id);
    assert(!seamDetours.has(id), id);
    seamDetours.set(id, {...site, tile: row.tile});
  }
}

const snowOrigin = 'grace_mountaintops_of_the_giants_ancient_snow_valley_ruins';

export function bindDetours(preserved, pickups, count, slopes = 0, seamCount = 0, snowCount = 0) {
  const older = count === detours.size + adjoining.size;
  const approved = older ? adjoining : chains;
  const roster = count === detours.size ? detours : new Set([...detours, ...approved.keys()]);
  const latest = detours.size + chains.size + ledgeJumps.size + descents.size + measuredDescents.size;
  const ledgeCount = Math.min(count, latest) - detours.size - chains.size;
  if (ledgeCount === ledgeJumps.size + descents.size + measuredDescents.size) {
    for (const id of [...ledgeJumps, ...descents.keys(), ...measuredDescents.keys()]) roster.add(id);
  } else if (ledgeCount === ledgeJumps.size + descents.size + originalDescents.size) {
    for (const id of [...ledgeJumps, ...descents.keys(), ...originalDescents]) roster.add(id);
  } else if (ledgeCount === ledgeJumps.size + descents.size) {
    for (const id of [...ledgeJumps, ...descents.keys()]) roster.add(id);
  } else if (ledgeCount === ledgeJumps.size) {
    for (const id of ledgeJumps) roster.add(id);
  } else if (ledgeCount === earlierJumps.size) {
    for (const id of earlierJumps) roster.add(id);
  } else if (ledgeCount === outboundCount) {
    for (const id of ledgeJumps) if (!pairedLedges.has(id)) roster.add(id);
  } else if (ledgeCount === charoCount || ledgeCount === charoCount + plateauLedges.size) {
    for (const id of ledgeJumps) if (!addedLedges.has(id) && !pairedLedges.has(id)) roster.add(id);
    if (ledgeCount > charoCount) for (const id of plateauLedges) roster.add(id);
  }
  // Each release adds whole surveys. Reject a partial group and any reused route before binding pickups.
  // 每批测量必须整批登记。绑定取物点前，先排除批内缺漏和跨批重复。
  for (const survey of [sluices, stoneClimbs, westBypasses, nativeDrops, mistwoodDescents, gladeDescents, gelmirDescents]) {
    if (roster.size >= count || roster.size < latest) break;
    assert(roster.size + survey.size <= count, 'partial detour survey');
    for (const id of survey.keys()) {
      assert(!roster.has(id), id);
      roster.add(id);
    }
  }
  assert.equal(roster.size, count, 'detour count');
  // Match every original branch before authorizing the common jump across the valley floor.
  // 先逐条核对原断崖分出的取物路线，再启用谷底共用的双向跳点。
  if (snowCount) {
    const ids = [...adjoining.keys()].filter(id => pickups.get(id)?.origin === snowOrigin).sort();
    assert.equal(snowCount, 37, 'snow valley routes');
    assert.equal(ids.length, snowCount);
    assert.equal(stamp(ids), 'fa76e208a99f702de7b5155d576476cf267833481fdacb32c283bb83eb7e78a8');
    for (const id of ids) {
      assert(roster.has(id), id);
      pickups.get(id).snowLeap = true;
    }
  }
  if (seamCount) {
    assert.equal(seamCount, 61, 'seam detour roster');
    assert.equal(seamDetours.size, seamCount);
    for (const [id, {origin}] of seamDetours) {
      assert(roster.has(id) && pickups.get(id)?.origin === origin, id);
      pickups.get(id).seamDetour = true;
    }
  }
  if (slopes) {
    assert.equal(slopes, caveSlopes.size);
    for (const id of caveSlopes) {
      assert(roster.has(id), id);
      pickups.get(id).caveSlope = true;
    }
  }
  for (const id of roster) {
    assert(preserved.delete(id), id);
    const item = pickups.get(id);
    assert(!item.aligned && !item.rerouted, id);
    if (sluices.has(id)) assert.equal(item.origin, sluiceOrigin, id);
    if (nativeDrops.has(id)) assert.equal(item.origin, nativeDrops.get(id).origin, id);
    if (anchoredDescents.has(id)) assert.equal(item.origin, anchoredDescents.get(id).origin, id);
    item.detour = true;
  }
}

// Two surveyed steps can share an origin. Check both stances by walk ID.
// 同一处赐福可能通向两处跨步点，每条路线都须核对各自的起落站位。
const steps = new Map();
for (const [origin, floor, rise, from, to, ids] of [
  ['grace_liurnia_of_the_lakes_main_academy_crystal_cave', 'm31_06_00_00', -0.7563,
    [112.7105, 218.2223, 36.4316], [112.8728, 217.466, 37.8748], [
      'walk-001def3578e833', 'walk-004b0d6c5632bb', 'walk-0d789aeb3cebe4', 'walk-17d7ff5dea573d',
      'walk-1c57b0d72f1067', 'walk-2d3990e8649cee', 'walk-3796f1c3d2279b', 'walk-3a5f66d8b2e36b',
      'walk-3ec51da314cf1e', 'walk-4abd4fb5455da9', 'walk-4c4cfefa25ae4a', 'walk-5389d2afe5a054',
      'walk-585c601e69a4bc', 'walk-7b80d120e83e7f', 'walk-7bb4d0b8698347', 'walk-7ebae2cae245d4',
      'walk-891f6911003295', 'walk-9f05dd68c389e6', 'walk-b1842ec2dff518', 'walk-bc469e32b26127',
      'walk-c880b3edd89cd9', 'walk-c9fafb29168722', 'walk-d31febd6264b2d', 'walk-da49157ba0e6d0',
      'walk-e1c319af36358f', 'walk-e9022c0de141d0', 'walk-ea96a74999385b',
    ]],
  ['grace_scadu_altus_abyssal_woods_church_ruins', 'm61', -0.6085,
    [13442.1418, -522.0689, 10628.1537], [13443.9703, -522.6774, 10628.2348], [
      'walk-1a49fdaac8e354', 'walk-7ca282c6ef7a32',
    ]],
  ['grace_land_of_the_tower_rauh_base_temple_town_ruins', 'm61', -0.795,
    [11939.0992, 309.1388, 11754.0604], [11938.7645, 308.3438, 11755.5802], [
      'walk-1ab10a21b5ae17', 'walk-e1ddc1aa4e8ede',
    ]],
  ['grace_altus_plateau_main_bower_of_bounty', 'm60', -0.3405,
    [10479.4039, 768.4735, 13619.5981], [10478.764, 768.133, 13618.0025], [
      'walk-1cda2ba87b1075', 'walk-22b1b7caca60c5', 'walk-28deda0db8f9c0', 'walk-8e4c4e2768bee3',
    ]],
  ['grace_land_of_the_tower_rauh_base_temple_town_ruins', 'm61', -0.8186,
    [11745.5016, 298.2244, 11891.0882], [11744.2276, 297.4058, 11891.7809], [
      'walk-4c9abe26d63176', 'walk-910411d081f201',
    ]],
]) {
  for (const id of ids) steps.set(id, {origin, floor, rise, from, to});
}

const sameFaceCount = steps.size;
for (const [id, origin] of bypasses) {
  steps.set(id, {origin, floor: 'm60', rise: -.7186, from: [11446.919, 963.9773, 13566.0783],
    to: [11444.626, 963.2587, 13566.2198]});
}

function stepCount(id, returnStep, snowLeap) {
  if (snowLeap) {
    assert.deepEqual(adjoining.get(id), [1, 3], id);
    return [1, 1];
  }
  return returnStep && bypasses.has(id) ? [1, 1] : chains.get(id);
}

export function bindReturnSteps(preserved, pickups, count) {
  assert(count === sameFaceCount || count === steps.size, 'short step count');
  for (const [id, {origin}] of steps) {
    if (count === sameFaceCount && bypasses.has(id)) continue;
    const item = pickups.get(id);
    assert.equal(item?.origin, origin, id);
    assert(!item.aligned && !item.rerouted, id);
    if (!item.detour) assert(preserved.delete(id), id);
    item.returnStep = true;
  }
}

function checkStep(id, proof) {
  const {rise, floor} = steps.get(id);
  assert(proof.parts.every(part => part.floor === floor && part.reverse), id);
  assert.deepEqual(proof.links, [{kind: 'native_transfer', rise, forward: true, reverse: true, meters: 0}], id);
}

export function checkStepLanding(walk, source, proof) {
  const id = walk.id;
  checkStep(id, proof);
  const {origin, from, to} = steps.get(id);
  assert.equal(origin, source.origin, id);
  assert(source.receipt.gaps.every(gap => gap.reason === 'native_transfer'), id);
  assert.equal(walk.parts.length, 2, id);
  assert.deepEqual(walk.parts[0].points.at(-1), from, id);
  assert.deepEqual(walk.parts[1].points[0], to, id);
  assert(Math.abs(from[1] - to[1]) <= 1 && Math.hypot(...to.map((n, j) => n - from[j])) <= 2.5, id);
  assert.match(walk.receipt.gaps[0].detail, /^面向[东南西北]{1,2}，看准下方平台，向前跨到亮线的起点。$/, id);
}

export function checkDetourProof(id, proof, previous, pickup = {}) {
  const {returnStep = false, caveSlope = false, jumpReturn = false, rampReturn = false, seamDetour = false, snowLeap = false} = pickup;
  assert([returnStep, caveSlope, jumpReturn, rampReturn, seamDetour, snowLeap].filter(Boolean).length <= 1, id);
  if (snowLeap) {
    assert.equal(pickup.origin, snowOrigin, id);
    assert.deepEqual(adjoining.get(id), [1, 3], id);
    assert.deepEqual(previous.links, [{kind: 'native_transfer', rise: -8.1892, forward: true, reverse: false, meters: 0}], id);
    assert.deepEqual(proof.links, [{kind: 'stone_steps', rise: -.0117, forward: true, reverse: true, meters: 0}], id);
    assert.deepEqual(proof.parts.map(p => p.floor), ['m60', 'm60'], id);
    assert.deepEqual([proof.parts[0].anchors.at(-1), proof.parts[1].anchors[0]],
      ['54251971d63c62eadba9cf84', '1a4f6368094215486fe813ef'], id);
  }
  if (seamDetour) {
    const seam = seamDetours.get(id);
    assert(seam, id);
    const link = (kind, rise) => ({kind, rise, forward: true, reverse: true, meters: 0});
    assert.deepEqual(previous.links, [link('native_transfer', seam.priorRise)], id);
    assert.deepEqual(proof.links, [link('map_edge', seam.rise)], id);
    assert.deepEqual(proof.parts.map(p => p.floor), ['m60', 'm60'], id);
    assert.deepEqual([proof.parts[0].anchors.at(-1), proof.parts[1].anchors[0]],
      seam.anchors, id);
  }
  if (rampReturn) {
    const trail = stoneTrail(id);
    assert(trail && !returnStep && !caveSlope && !jumpReturn, id);
    assert.deepEqual(previous.links, [{kind: 'native_transfer', rise: trail.rise, forward: true, reverse: false, meters: 0}], id);
    assert.deepEqual(proof.links, trail.ridge.map(({rise}) => ({kind: 'stone_steps', rise, forward: true, reverse: true, meters: 0})), id);
    assert.deepEqual(proof.parts.map(p => p.floor), Array(trail.ridge.length + 1).fill('m60'), id);
    for (const [i, step] of trail.ridge.entries()) {
      assert.deepEqual([proof.parts[i].anchors.at(-1), proof.parts[i + 1].anchors[0]], step.anchors, id);
    }
  }
  if (caveSlope) {
    assert(caveSlopes.has(id) && !returnStep, id);
    assert.deepEqual(proof.links, [{kind: 'stone_steps', rise: -3.4748, forward: true, reverse: true, meters: 0}], id);
  }
  if (jumpReturn) {
    const landing = runwayById.get(id) ?? intermediateLandings.get(id);
    if (runwayById.has(id)) {
      assert.deepEqual(previous.links, [{kind: landing.priorKind ?? 'native_transfer', rise: landing.priorRise,
        forward: true, reverse: landing.priorReverse, meters: 0}], id);
    }
    assert(landing && !caveSlope && !returnStep, id);
    assert.deepEqual(proof.links, [{kind: 'stone_steps', rise: landing.rise, forward: true, reverse: true, meters: 0}], id);
    assert.deepEqual(proof.parts.map(part => part.floor), [landing.floor ?? landing.tile, landing.floor ?? landing.tile], id);
    assert.deepEqual([proof.parts[0].anchors.at(-1), proof.parts[1].anchors[0]],
      landing.anchors, id);
  }
  const forge = sluices.has(id);
  const drop = nativeDrops.get(id);
  assert(detours.has(id) || chains.has(id) || isLedge(id) || forge || drop, id);
  if (drop && !seamDetour) {
    assert(!returnStep && !rampReturn && !caveSlope && !jumpReturn, id);
    checkNativeDrop(id, proof, previous, drop);
  }
  if (forge) {
    assert(!returnStep && !caveSlope, id);
    checkSluiceProof(id, proof, previous);
  }
  if (chains.has(id)) assert.deepEqual([previous.links.length, proof.links.length], stepCount(id, returnStep, snowLeap), id);
  if (isLedge(id) && !rampReturn && !seamDetour) {
    assert.deepEqual([previous.links.length, proof.links.length], [1, 1], id);
    const runway = runwayById.get(id);
    if (runway) assert(jumpReturn, id);
    assert.equal(previous.links[0].reverse, runway?.priorReverse === true || pairedLedges.has(id) ||
      descents.has(id) || measuredDescents.get(id)?.priorReverse === true ||
      anchoredDescents.get(id)?.priorReverse === true, id);
    assert.equal(proof.links[0].reverse, jumpReturn || caveSlope || pairedLedges.has(id) || westBypasses.has(id), id);
    const ledge = anchoredDescents.get(id);
    if (ledge) {
      assert(!returnStep && !rampReturn && !caveSlope && !jumpReturn, id);
      if (gelmirDescents.has(id)) {
        assert.deepEqual(previous.links, [{kind: 'native_transfer', rise: -1.9547, forward: true, reverse: true, meters: 0}], id);
        assert.deepEqual(proof.parts.map(part => part.floor), ['m60', 'm60'], id);
      }
      if (gladeDescents.has(id)) {
        assert.deepEqual(previous.links, [{kind: 'native_transfer', rise: -6.9839, forward: true, reverse: false, meters: 0}], id);
        assert.deepEqual(proof.parts.map(part => part.floor), ['m60', 'm60'], id);
      }
      assert.deepEqual(proof.links, [{kind: 'stone_steps', rise: ledge.rise, forward: true, reverse: false, meters: 0}], id);
      assert.deepEqual([proof.parts[0].anchors.at(-1), proof.parts[1].anchors[0]], ledge.anchors, id);
    }
    const west = westBypasses.get(id);
    if (west) {
      assert(!returnStep && !caveSlope, id);
      assert.deepEqual(previous.links, [{kind: 'native_transfer', rise: -.9885, forward: true, reverse: false, meters: 0}], id);
      assert.deepEqual(proof.links, [{kind: 'stone_steps', rise: -1.3318, forward: true, reverse: true, meters: 0}], id);
      assert.deepEqual(proof.parts.map(p => p.floor), ['m61', 'm61'], id);
      assert.deepEqual([proof.parts[0].anchors.at(-1), proof.parts[1].anchors[0]], west.anchors, id);
    }
  }
  const floor = previous.parts[0].floor;
  for (const record of [previous, proof]) {
    assert.equal(record.routeId, id, id);
    assert.equal(record.canDepart, true, id);
    if (detours.has(id)) assert([1, 2].includes(record.links.length), id);
    assert(record.parts.length === record.links.length + 1, id);
    for (const part of record.parts) {
      assert(part.reverse === true && part.floor === floor && part.anchors.length >= 2, id);
    }
    if (forge) continue;
    for (const link of record.links) {
      const kind = record === proof && (seamDetour || snowLeap || isLedge(id) || rampReturn)
        ? (seamDetour ? 'map_edge' : 'stone_steps') : (runwayById.get(id)?.priorKind ?? 'native_transfer');
      assert(link.kind === kind && link.forward === true && typeof link.reverse === 'boolean', id);
      assert(link.meters === 0 && !Object.hasOwn(link, 'offsetY'), id);
    }
  }
  for (const end of [0, -1]) {
    const anchor = previous.parts.at(end).anchors.at(end);
    assert(anchor && anchor === proof.parts.at(end).anchors.at(end), id);
  }
  if (returnStep) {
    assert(steps.has(id) && (detours.has(id) || bypasses.has(id)), id);
    assert(previous.links.some(link => !link.reverse), id);
    checkStep(id, proof);
  } else {
    assert.equal(proof.links.every(link => link.reverse), seamDetour || snowLeap || rampReturn || jumpReturn || caveSlope || westBypasses.has(id) ||
      (!drop && !descents.has(id) && !measuredDescents.has(id) && !anchoredDescents.has(id) && previous.links.every(link => link.reverse)), id);
  }
}

function checkSeam(walk, source, cue) {
  const {id, origin, receipt, parts} = walk;
  const cliff = seamDetours.get(id);
  assert(cliff && origin === cliff.origin, id);
  assert.deepEqual([receipt.gaps.length, source.receipt.gaps.length], [1, 1], id);
  const {map, digest, fromFace, toFace, edge, opposite, flags} = source.receipt.gaps[0].transition;
  assert.deepEqual([map, digest, fromFace, toFace, edge, opposite, flags],
    [cliff.tile, cliff.terrain, ...cliff.original, cliff.edge, cliff.opposite, [20, 20]], id);
  assert.deepEqual(parts[0].points.at(-1), cliff.left, id);
  assert.deepEqual(parts[1].points[0], cliff.right, id);
  assert.deepEqual(cue.slice(3, 6), ['沿路跨过交界处', `沿路往${cliff.direction}走到两段路面的交界处。请先看清脚下的高差。`,
    '确认前方有落脚处，再沿下一段的标记继续。'], id);
}

export function checkDetour(walk, source, {origin, proof, meters, returnStep, caveSlope, jumpReturn, rampReturn, seamDetour, snowLeap}) {
  if (returnStep) {
    checkStepLanding(walk, source, proof);
    if (bypasses.has(walk.id)) {
      const original = source.receipt.gaps[0].transition;
      assert.deepEqual([original.edge, original.opposite, original.flags], [23072, 22252, [20, 52]], walk.id);
    }
  }
  const {id, guide, receipt, parts} = walk;
  const forge = sluices.has(id);
  const drop = nativeDrops.get(id);
  assert((detours.has(id) || chains.has(id) || isLedge(id) || forge || drop) && id === source.id && id === proof.routeId, id);
  if (drop && !seamDetour) {
    assert.equal(drop.origin, origin, id);
    assert.equal(source.receipt.gaps.length, 1, id);
    const {map, edge, opposite, flags} = source.receipt.gaps[0].transition;
    assert.deepEqual([map, edge, opposite, flags], [drop.tile, drop.edge, drop.opposite, [20, 20]], id);
    assert.equal(receipt.gaps.length, drop.landings.length, id);
    for (const [i, {upper, lower}] of drop.landings.entries()) {
      assert.equal(proof.links[i].reverse, false, id);
      assert.deepEqual(parts[i].points.at(-1), upper, id);
      assert.deepEqual(parts[i + 1].points[0], lower, id);
    }
  }
  if (chains.has(id)) {
    assert.deepEqual([source.receipt.gaps.length, receipt.gaps.length], stepCount(id, returnStep, snowLeap), id);
    assert.deepEqual([source.parts.length, parts.length], stepCount(id, returnStep, snowLeap).map(n => n + 1), id);
  }
  assert(!source.retrace && !source.returnParts?.length && !source.receipt.crossMap, id);
  if (!forge) assert(source.receipt.gaps.every(g => g.reason === (runwayById.get(id)?.priorKind ?? 'native_transfer')), id);
  assert.equal(origin, source.origin, id);
  assert.equal(parts.length, proof.parts.length, id);
  assert.equal(receipt.gaps.length, proof.links.length, id);
  assert.deepEqual(parts[0].points[0], source.parts[0].points[0], id);
  assert.deepEqual(parts.at(-1).points.at(-1), source.parts.at(-1).points.at(-1), id);
  checkUniqueKeys(Object.keys(guide), ['steps', 'labels', 'levels', 'length', 'relief'], id);
  const spans = proof.parts.map(({floor, anchors}, i) => [
    floor, anchors.length, guide.steps.filter(step => step[0] === i).length,
  ]);
  const cues = guide.steps.filter(step => step.at(-1) === '衔接');
  assert.equal(cues.length, proof.links.length, id);
  if (forge) checkSluiceTrack(walk, source, cues);
  if (seamDetour) checkSeam(walk, source, cues[0]);
  const trail = rampReturn && stoneTrail(id);
  if (rampReturn) {
    assert.equal(origin, trail.origin, id);
    assert.equal(receipt.gaps.length, trail.ridge.length, id);
    assert.equal(source.receipt.gaps.length, 1, id);
    const {edge, opposite, fromFace, toFace, flags, digest} = source.receipt.gaps[0].transition;
    assert.deepEqual([edge, opposite, fromFace, toFace, flags, digest], trail.cliff, id);
    assert.equal(stamp(parts.slice(1, -1).map(part => part.points)), trail.approaches, id);
  }
  for (const [i, link] of proof.links.entries()) {
    const gap = receipt.gaps[i];
    const leap = !seamDetour && (isLedge(id) || rampReturn || snowLeap);
    checkUniqueKeys(Object.keys(gap), leap || (forge && i === 0) ? ['reason', 'detail', 'footholds'] : ['reason', 'detail'], id);
    assert.equal(gap.reason, forge || seamDetour ? link.kind : leap ? 'stone_steps' : 'native_transfer', id);
    assert.deepEqual(cues[i].slice(0, 2), [i, parts[i].points.length - 1], id);
    assert.equal(cues[i][4], gap.detail, id);
    const start = parts[i].points.at(-1);
    const [dx, rise, dz] = parts[i + 1].points[0].map((value, axis) => value - start[axis]);
    assert(Math.abs(link.rise - rise) < .0001, id);
    if (seamDetour) {
      assert(link.kind === 'map_edge' && link.reverse && link.forward && Math.hypot(dx, rise, dz) < .1, id);
      continue;
    }
    if (snowLeap) {
      assert.equal(origin, snowOrigin, id);
      const {map, edge, opposite, flags, fromFace, toFace, digest} = source.receipt.gaps[0].transition;
      assert.deepEqual([map, edge, opposite, flags, fromFace, toFace, digest],
        ['m60_50_56_00', 74446, 70328, [20, 52], 17851, 3368,
          'c5a840af2a02535cddf9733cef01f23ccbbbd73b2dde75c9237e73a29ee751f4'], id);
      assert(link.forward && link.reverse && link.kind === 'stone_steps' && link.rise === -.0117, id);
      assert.deepEqual(start, [13057.0879, 1602.0207, 14562.7485], id);
      assert.deepEqual(gap.footholds, [[13054.9083, 1602.009, 14562.6507]], id);
      assert.deepEqual(parts[i + 1].points[0], gap.footholds[0], id);
      assert.deepEqual(cues[i].slice(3, 7), [
        '沿谷底向西短跳', '沿谷底的雪地走到亮线尽头，面向西方，向前短跳约 2.2 米。对面的雪地与脚下几乎齐平。',
        '落稳后再沿亮线走。返程请在同一处向东跳回。走法按地形推算，尚未实走。',
        '如果身旁是陡坎，请先退回谷底的跳跃标记。',
      ], id);
      continue;
    }
    if (forge && i !== 1) continue;
    if (rampReturn) {
      const step = trail.ridge[i];
      assert(link.reverse && link.forward && link.rise === step.rise, id);
      assert.deepEqual(start, step.from, id);
      assert.deepEqual(gap.footholds, [step.middle, step.to], id);
      assert.deepEqual(parts[i + 1].points[0], step.to, id);
      assert.deepEqual(cues[i].slice(3, 6), [step.title, step.detail, step.cue], id);
      continue;
    }
    if (leap) {
      assert.equal(source.receipt.gaps.length, 1, id);
      const runway = runwayById.get(id);
      if (runway) {
        assert(jumpReturn && link.reverse && !returnStep && !caveSlope, id);
        checkRunway(walk, source, cues[i], runway);
        continue;
      }
      if (jumpReturn) assert(intermediateLandings.has(id) && !returnStep && !caveSlope, id);
      const paired = pairedLedges.has(id) || Boolean(jumpReturn);
      const priorReverse = paired || descents.has(id) || measuredDescents.get(id)?.priorReverse ||
        anchoredDescents.get(id)?.priorReverse;
      assert.deepEqual(source.receipt.gaps[0].transition.flags, [20, priorReverse ? 20 : 52], id);
      if (caveSlope) {
        assert(caveSlopes.has(id) && link.reverse && !returnStep, id);
        checkCaveFloor(source, start, parts[i + 1].points[0], gap, cues[i]);
        continue;
      }
      const descent = anchoredDescents.get(id) ?? measuredDescents.get(id) ?? descents.get(id);
      if (descent) {
        assert.equal(origin, descent.origin, id);
        const {fromFace, toFace, edge, opposite, digest} = source.receipt.gaps[0].transition;
        assert.deepEqual([fromFace, toFace], descent.original, id);
        if (measuredDescents.has(id) || anchoredDescents.has(id)) {
          assert.deepEqual([edge, opposite, digest], [descent.edge, descent.opposite, descent.terrain], id);
        }
      }
      const west = westBypasses.get(id);
      const landing = jumpReturn ? intermediateLandings.get(id) : west ?? descent ?? pairedLedges.get(id) ?? addedLedges.get(id);
      assert.equal(link.reverse, paired || Boolean(west), id);
      if (west) {
        const {edge, opposite, fromFace, toFace, digest} = source.receipt.gaps[0].transition;
        assert.equal(origin, west.origin, id);
        assert.deepEqual([edge, opposite, fromFace, toFace, digest], [65968, 65970, 12891, 5647, west.terrain], id);
        assert(!returnStep && !caveSlope && link.rise === -1.3318, id);
      }
      if (stoneClimbs.has(id)) {
        const {edge, opposite, fromFace, toFace, digest} = source.receipt.gaps[0].transition;
        assert.equal(origin, landing.origin, id);
        assert.deepEqual([edge, opposite, fromFace, toFace, digest], landing.source, id);
        if (landing.middle) {
          assert.equal(link.rise, 1.9394, id);
          assert.deepEqual([proof.parts[0].anchors.at(-1), proof.parts[1].anchors[0]],
            ['a498c5b9bf58a060f53a2950', '9e2c5773a15c35fdad7aca23'], id);
        }
      }
      if (paired && !landing.middle) assert(rise > 0 && rise <= 1 && Math.hypot(dx, dz) > 2.5 && Math.hypot(dx, dz) <= 3, id);
      assert.deepEqual(parts[i + 1].points[0], gap.footholds.at(-1), id);
      if (landing) {
        assert.equal(source.receipt.gaps[0].transition.map, landing.tile, id);
        assert.deepEqual(start, landing.from, id);
        assert.deepEqual(gap.footholds, landing.middle ? [landing.middle, landing.to] : [landing.to], id);
        assert.equal(gap.detail, landing.detail, id);
        assert.equal(cues[i][5], landing.cue ?? (paired ? '站稳后沿岩台上的亮线继续走。返程时可以从同一处跳回下方。'
          : '路线只核实了向下跳的走法。落地后沿亮线走。'), id);
      } else {
        assert.equal(source.receipt.gaps[0].transition.map, 'm61_48_39_00', id);
        assert.deepEqual(start, [12307.264, 122.8664, 10095.815], id);
        assert.deepEqual(gap.footholds, [[12305.9607, 116.7023, 10094.6434]], id);
        assert.match(gap.detail, /西南.*6\.2 米.*1\.8 米/, id);
        assert.match(cues[i][5], /只能向下跳/, id);
      }
    } else if (link.reverse) {
      assert(Math.abs(rise) <= 1 && Math.hypot(dx, rise, dz) <= 2.5, id);
    } else {
      assert(rise <= -.4 && rise >= -4.5 && Math.hypot(dx, dz) <= 2, id);
      assert.match(gap.detail, /单向/, id);
    }
  }
  return {from: origin, meters, relief: guide.relief, parts: spans, crossMap: false};
}
