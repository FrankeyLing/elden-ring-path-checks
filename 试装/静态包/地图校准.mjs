import assert from 'node:assert/strict';
import {digest} from '@elden-ring-path/program/release';
import {hasMixedRoutes} from '../版本.mjs';
import {originalNames} from './地名校准.mjs';

// Independent measurements cover the entire projected registry, including every original label.
// 独立核验覆盖投影后的整份登记表，也包括每个原有名称。
const approved = {
  'player-guide': '12ae4c6079d2bc0dcbf6347a0fe1499e0d5d02c4249a41e5c49120251244383e',
  catalog: '4178ed91f2f6c02baf47920d2f53262eb7baa636e6bfac07c4d3206dfeca8d08',
};

const sills = [{room: 'm30_05_00_00', field: 'm60', shift: [10112, 0, 12416], span: [231, 43, -1339]}];
const towerMeasurements = {
  catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
  registry: '3626588be50314c2a792b798e61bacb78b9f38e7778d83a51b02c6dd009901a7',
  sills: [...sills,
    {room: 'm41_02_00_00', field: 'm61', shift: [11904, 0, 10368], span: [-227, 106, 371]},
    {room: 'm22_00_00_00', field: 'm61', shift: [12672, -435, 9200], span: [-21711, 5173, -9176]},
    {room: 'm21_02_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-4186, -151, -4298]},
    {room: 'm21_02_00_00', field: 'm21_01_00_00', shift: [0, 0, 0], span: [9848, -59, 1737]},
  ],
  jumps: new Set(['grace-ebad5421952932', 'grace-22ec85ca95a142']),
  crags: [['grace-ebad5421952932', 2], ['grace-7d51fac2b4a702', 1], ['grace-98caf4f0554478', 4]],
  pit: ['grace-42bd89eb900728', 1],
  roof: ['grace-31c2820694c092', 2],
  banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
  shifts: [81, 'b438f6fbdd8dfb8eadda22f0ba4eaea431c6f7bc393a7f159eeb6344ed44ab0c'],
  traces: [245, 'e60b010e02e2eeae27a6c39105c2431aebe75fccc3a2b89ef993af0a4e43c22d'],
  passages: [245, '5fd484019939875f18e11ba4fb538e0af0eefa6b33dee246a1820c465af2cfb5'],
};

// The signed offset points out of the keep. The entrance uses its exact inverse.
// 有向位移从城内指向城外，入城时三轴全部取反。
export const keepSill = {room: 'm21_00_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-150, 206, -260]};
// The shaft mouth and the rear exit share a map, but only this entrance crosses the long sill.
// 竖井入口和后门共用地图。只有正门方向要计入洞口两端的间隔。
export const gaelSill = {
  route: 'grace-8e04c02e3cdb83', room: 'm32_07_00_00', field: 'm60',
  shift: [11904, 0, 10112], span: [0, -541, -54000],
};

export const crystalSill = {
  room: 'm32_02_00_00', field: 'm60', shift: [9600, 0, 12160], span: [-50000, -380, -4000],
};

export const beluratSill = {room: 'm20_00_00_00', field: 'm61', shift: [11500.45, 432.72, 11045.03], span: [1697, 0, -1697]};

const keepMeasurements = {
  ...towerMeasurements,
  catalog: 'ed373b57ed62cf5737b48b67cb65b42c1a73caf1e1d5ef3131923414d7c8d4f2',
  registry: 'b7b944bfb6e244eb58c996ac56b78b8c24331abdd5fbc608ff6f0e756054a4b1',
  sills: [...towerMeasurements.sills, keepSill],
  shifts: [83, '31525b21bd2fa1b6f03ec4d4d2c7f6eb4bf45b4aaebdadb4ece265920725ee25'],
  traces: [247, '87abc68043223b54196f2a60c42db64566a71029bd99f88748f5f917482157c9'],
  passages: [247, '78040dcc6243abfb8ba8013240e434c31823181a7443b77c7ff75e07544306ae'],
};

const castleMeasurements = {
  ...keepMeasurements,
  catalog: '3baeade2ee9889f4218629485a556309cb16bffd7f9957316c4fdfe4e4107ce5',
  registry: '04bd632a8d1a8cad46c1e3cd6e24f422c81a355de7f13de4cebd5a24c91d42b6',
  sills: [...keepMeasurements.sills, beluratSill],
  crags: [...keepMeasurements.crags, ['grace-2ce404efa5602e', 1, 2, 3], ['grace-74dd7321e06b30', 0, 1, 2]],
  shifts: [85, '6ac02c0e14ced0eb4b0bec5064db9c7d8b813c2f3eb14c28d88eda0324592a94'],
  traces: [258, '1b9eefdbd56dba655106674c82e478c6da8c1ce8486b15fd41a60ae695f8b713'],
  passages: [258, 'e23200bb06263a6fa6cacae1f27717bec6700c2196ec7258359998e538ea084f'],
};

const battlefieldMeasurements = {
  ...castleMeasurements,
  registry: '65efc702b89014d0aab32e3f345d51b50333276848883aa84c3ca4d2924d6bf3',
  jumps: new Set([...castleMeasurements.jumps, 'grace-727db5c6726f79']),
  crags: [...castleMeasurements.crags, ['grace-727db5c6726f79', 1, 3, 6]],
  traces: [262, '290e20eab9a4c560dfe54d517bac45a504fd6e1a22fd388b5c0503929efb6da5'],
  passages: [262, 'c56eefdbe0346d143e116a9033119ae144bb50030c6d8f2aa69389ea105eb967'],
};

const entranceMeasurements = {
  ...battlefieldMeasurements,
  registry: '6e82f8da980b9e79418a211a340d253dccf0d16965c2ff91bd513ae43c1e05f5',
  jumps: new Set([...battlefieldMeasurements.jumps,
    'grace-6262269c99231a', 'grace-fb9e56b9dc7522', 'grace-77c0908fbb9f73']),
  sills: [...battlefieldMeasurements.sills,
    {room: 'm41_01_00_00', field: 'm61', shift: [12928, 0, 11136], span: [240, 97, 120]},
    {room: 'm43_00_00_00', field: 'm61', shift: [11904, 0, 11392], span: [40, 0, -160]}],
  shifts: [89, 'c8f0ad35a048db50ece605e07c974847ab8b08217f6b583744aae0e84dc222fd'],
  traces: [275, 'b2a182d162fda422521f13b8e6b113281239486a2bf01d717c6d572f2d149277'],
  passages: [275, '3acd752c57d6043b42e85bc77068068a4f2624756338fdfd0194f92b5dc13ec8'],
};

const mineMeasurements = {
  ...entranceMeasurements,
  registry: '05de36c8ae43999b799cf5595f6925f5ef0c03bdf4e8a26f4dbcc194ebed8045',
  sills: [...entranceMeasurements.sills,
    {room: 'm31_06_00_00', field: 'm60', shift: [8832, 0, 11648], span: [-1101, -857, 0]},
    {room: 'm32_05_00_00', field: 'm60', shift: [10624, 0, 13440], span: [-132, -197, 222]},
    {room: 'm32_11_00_00', field: 'm60', shift: [12160, 0, 14208], span: [-61, -55, -267]},
    {room: 'm41_00_00_00', field: 'm61', shift: [11648, 0, 11392], span: [311, 92, 46]}],
  shifts: [97, '52cb1d45b026c54422d3fd5dd64dfd1d8899ff4ed146f45f328410bbc1c5d5d7'],
  traces: [283, '713ecc3502050a84f4f81d9b90a408a47e45fc6ca0ffc59fa569e888269a6c08'],
  passages: [283, 'e1d386aa5b54ce53e590ddb0c32f1466f334ac4ec3fd69206551161d8db130fa'],
};

const rampartMeasurements = {
  ...mineMeasurements,
  registry: 'c173769456c855742a5b3545218f77580332f2a7d089747eba2ba7a620df27a9',
  crags: [...mineMeasurements.crags, ['grace-18813a21979a7f', 8]],
  jumps: new Set([...mineMeasurements.jumps, 'grace-18813a21979a7f', 'grace-a05bf539342577']),
  sills: [...mineMeasurements.sills,
    {room: 'm30_09_00_00', field: 'm60', shift: [9600, 0, 13696], span: [-140, -2, 206]},
    {room: 'm30_10_00_00', field: 'm60', shift: [11648, 0, 13184], span: [263, -1, 72]},
    {room: 'm30_13_00_00', field: 'm60', shift: [11648, 0, 13440], span: [617, -135, 15]},
    {room: 'm30_20_00_00', field: 'm60', shift: [12672, 0, 13952], span: [42, -3, 664]},
    {room: 'm31_05_00_00', field: 'm60', shift: [9600, 0, 10624], span: [-63, -147, -221]},
    {room: 'm31_07_00_00', field: 'm60', shift: [9600, 0, 13696], span: [283, 326, -955]}],
  shifts: [106, 'aeac5607021144f7572debd62182f0389a52ca45432efd409cfc2756e9f07efd'],
  traces: [334, '0b0135da054dd39eabd4add56c9ab1c50409957ed90b4a039855e1abf8caccf5'],
  passages: [334, '82fd84d88fad0c11ba6859e0cd68f8f27bc9e5369c9ef6830102d42c23aee36c'],
};

const manorMeasurements = {
  ...rampartMeasurements,
  guide: '66bb9abcd51b387e33713d8c4a57807cf9f0c06a16ec5ced995926575394ec4a',
  catalog: '48145d14fcf43dbbac961858c3efc98816c486c14a7793181a00236454c55fab',
  registry: 'befcbdd27648ae741bbced1e7bae39cc3084bb3d8a48e4a94e33958e22041759',
  jumps: new Set([...rampartMeasurements.jumps, 'grace-3dd26440e1a362']),
  sills: [...rampartMeasurements.sills,
    {room: 'm16_00_00_00', field: 'm60', shift: [9355.902, 978.952, 13805.859], span: [0, -109, 0]},
    {room: 'm30_08_00_00', field: 'm60', shift: [10368, 0, 13440], span: [266, 140, -43]}],
  shifts: [110, 'cf4ad7247e93249cd35d47df9d6e011fcbf958fdb8d3ca71b1d186df1948c482'],
  traces: [340, '885adc21c9d8774fdda03a72d636093061080d219a9d405d8e6fb5e21350b975'],
  passages: [340, '59fe661fb8de28bd8301c0e2622faa54bae8de9337d0162db460378b2948dc43'],
};

const descentMeasurements = {
  ...manorMeasurements,
  registry: '6cc05c605d665d6877507f0afc059b27e0f5a9493c08e1325d4dab03961f0f98',
  // Only the altar threshold supports return travel. The beams and shaft lead down.
  // 只有祭坛后的门槛可以往返。木梁和井道都只允许向下通行。
  crags: [...manorMeasurements.crags, ['grace-32d6d85f614335', 0]],
  jumps: new Set([...manorMeasurements.jumps, 'grace-32d6d85f614335']),
  traces: [343, '3aba082a0a79b0ee0dc622cd631fa38485db420a476a6f050640b674c04a69c4'],
  passages: [343, '0d37fe222c1d5e425d22f43294c1ac27460da7366a9fee58f7ed1823fde0fc75'],
};

const graveMeasurements = {
  ...descentMeasurements,
  registry: '5eac0c790a30909accd185e17c0cbde6909f1754f7571f5da8dc9d5df7232b29',
  crags: [...descentMeasurements.crags,
    ['grace-0ba474605cce82', 2, 3, 4], ['grace-828623b64b3257', 2], ['grace-3bd19a5779c44b', 2, 3, 5]],
  jumps: new Set([...descentMeasurements.jumps,
    'grace-0ba474605cce82', 'grace-2dec7740edfc10', 'grace-3bd19a5779c44b', 'grace-48ecf920d48e4f',
    'grace-494730aab532fa', 'grace-828623b64b3257', 'grace-c76fdddfd2612e']),
  sills: [...descentMeasurements.sills,
    {room: 'm32_01_00_00', field: 'm60', shift: [10880, 0, 9600], span: [2000, 834, -29000]},
    {room: 'm31_02_00_00', field: 'm60', shift: [10880, 0, 8576], span: [861, 149, 246]},
    {room: 'm32_00_00_00', field: 'm60', shift: [11136, 0, 8576], span: [267, -253, 900]},
    {room: 'm31_17_00_00', field: 'm60', shift: [11136, 0, 10112], span: [41250, 8171, 0]},
    {room: 'm18_00_00_00', field: 'm60', shift: [11027, 16, 9242], span: [-14759, -207, 26595]}],
  shifts: [119, '7b990751c646f58406d1739ef444e951674d5f2d3388caf40c3422aba5d25b82'],
  traces: [363, '121ed760761a9908dc4be537beb414d403f1d59cdc9bd8ba7adce4aac9cb043a'],
  passages: [363, 'f2fc712c7b975edc9cb5f025148c5a423b7b8b5d8adb288dc59a739d74fab012'],
};

const snowfieldMeasurements = {
  ...graveMeasurements,
  registry: 'a485d4933e2ecabd10a29ffd5dfac6dc666c65ce4aefc5e3de28afdd0516e162',
  sills: [...graveMeasurements.sills,
    {room: 'm31_12_00_00', field: 'm60', shift: [12928, 0, 14464], span: [-7596, 7325, -24744]}],
  shifts: [121, '57ca364d0b318a233872a202978a23978137f905a33702a7a86a0a597eb9fbaa'],
  traces: [368, '94036c4ac4daadd425f18f176fbb01d4f25ab03684fb65d03eba4d031d7e7dc3'],
  passages: [368, 'a263337f22e33f334710d2d187effa56b988123ec31894c97e41095a8515a6b8'],
};

const makarMeasurements = {
  ...snowfieldMeasurements,
  registry: 'fe1ace792680611976157222ebfab2bc6ca3c49af2dd9a651d39ff417b4e6e22',
  traces: [369, 'b3cd8516d3327e0a1c8843143938258f59f2444737852c7543069781ada2c175'],
  passages: [369, '29030ee2996d9ec22098b64ce7cc2fc91907439e48b37f910ef41554e641d45e'],
};

const capitalMeasurements = {
  ...makarMeasurements,
  registry: '60242c63d8229e6dbedfc8692c0b80cc48fc02ffa9d7c6e4fbc7c188094b1f7f',
  traces: [373, '545d9ed1ae5dc759bd9679dfea91141937be3ad220b8b2d6d77d36a4fee11746'],
  passages: [373, 'add2770482a3dd8bdc2bb2d7b7cdd116989570ac22bba863488a1c4c466062ad'],
};

const cliffMeasurements = {
  ...capitalMeasurements,
  registry: '54eeec39bfe0442c4dcca74e8f0fad22951f66dbfef2a76182392a50a4709cef',
  jumps: new Set([...capitalMeasurements.jumps, 'grace-0efce11e69aef0']),
  traces: [375, 'bcb10cae967c871dbc42d41f9718d4f2e435a96038c0369c58a5872717ad54fd'],
  passages: [375, 'fae90118dcf99dc1f4ae711f1a9ee2b5bc4917c5615bd82283fd22f71c09e017'],
};

const passageMeasurements = {
  ...cliffMeasurements,
  registry: 'c9025d7b5caef56118c801569cfd909aeb5fe9e9ec156416fbb164ae15c37f28',
};

const storehouseMeasurements = {
  ...passageMeasurements,
  catalog: '703e5c08844b0cd0c06c0627f6805f8931a660482c7d5550ab0f68cb9c3c4063',
  registry: '92a8b3254eabfe8af422643df48cfa1e3631ed096fc21b072a31e17b81692011',
};

const mountainMeasurements = {
  ...storehouseMeasurements,
  registry: '90bed7a9e8ca935e9869be37bc8fbcda522cf52628fad476d14c3edc77021698',
  traces: [376, '86c4941270630e1634a5b8e3ad4c8cd8ce5c8d74327afe0f3467dc6cdf0dfa0a'],
  passages: [376, '90ac445fff7d2738bc96b20b9f028d472fa0b8efff73b50d63e6efe6f1d911bd'],
};

const returnMeasurements = {
  ...mountainMeasurements,
  // The return jump starts on another ledge in the same coordinate frame.
  // 大道下的洞窟进出共用同一坐标系。出洞时起跳点变了，所以单独核对出洞的位移。
  sills: mountainMeasurements.sills.map(s => s.room === 'm31_17_00_00'
    ? {...s, exitSpan: [43750, 8386, -1250]} : s),
  registry: '3a5b24f97b0139ac4a568196ab737a464e4ed9b5107a389b756f46bb5f85619f',
  shifts: [124, '76753757e7fdbcf96231912fab48e42fe3a8f34892b006178e69665892455fa7'],
  traces: [382, '7fd88635e79e37a748213c40c6341319bf74569d5b39e277ad58b366da2cd827'],
  passages: [382, '4f3fe5c17c4c7b339b0008f3fb9cb999d454bd3d3b0484a4a7e01a251a8c4367'],
};

const caveMeasurements = {
  ...returnMeasurements,
  registry: 'cbe69e04273e914193a8c135b94d4cd9d00f34798e7740a632bef72dbe57dfc6',
  shifts: [126, '17ba8f43e73b00501d28a26c495a579e6d38ba5211fa6f8b5917e0f7d5120c31'],
  traces: [384, '3595798cf10430f90b502dc9a2d309790715bb0328bcbe08ca8727bff14dd8f3'],
  passages: [384, '0e698049ac9553178c5a65f205849ccf4f17f80bbc02b876f72de27aa363a27d'],
};

const peakMeasurements = {
  ...caveMeasurements,
  registry: '76b3ff88ee2611ab6acf8a4ca2c8f6c6bf29ca7857a8fd7668c9a55a3fab8560',
  crags: [...caveMeasurements.crags, ['grace-47ea92e25e735d', 0]],
  jumps: new Set([...caveMeasurements.jumps, 'grace-969c9339276453']),
  traces: [388, 'db00ecb96184074fc80e526b6d5a8d6a483f5225035643d637da4262df2e7553'],
  passages: [388, '73c1a854bac6e4b3031ec30627247a9aad2900d0564147e0be059b0dbcb68789'],
};

const academyAndSewerMeasurements = {
  ...peakMeasurements,
  registry: '58152f9b05b483ef5be9956999795a4783654ab4b75b1061795e8a6ae1823aa8',
  crags: [...peakMeasurements.crags, ['grace-9c80130937db58', 2]],
  traces: [390, '7043e4bc4c181be0a75418ad5ae15b925f365af405c1f9b679ec7d9a4f130a4c'],
  passages: [390, '4a48398dbf483ad641824e07981e1b7fb3266ad8c80639c8c857a3cf7b147a5e'],
};

const churchMeasurements = {
  ...academyAndSewerMeasurements,
  registry: '6cd7681bde987a656df0b71a5aaa4f8fe843231989e063fe4ac152e6993fcf1c',
  crags: [...academyAndSewerMeasurements.crags, ['grace-bf0fcc058bf38e', 0, 4]],
  traces: [392, '7c8bbda27b3e44f1f740d14d5446469d36221a75e7d2cbe76a3a88b9656123c1'],
  passages: [392, '3cfd11f083dfdb63b81d85b0851d563db30095aaabfd4f9b20b5203742323dbb'],
};

// The new junctions reuse the surveyed grace tracks, including every floor change.
// 新岔口沿用原有赐福轨迹。每次换层都采用相同的测量记录。
const ellacMeasurements = {
  ...churchMeasurements,
  shifts: [127, '31f9b11d29358e8b9014fa1941cffb96b6aebdb1b6913e16e4a246fc3167f758'],
  catalog: '3e6a491841402249d205b0c073f2ce8adddb6c2d03e2599c70b6a200e61eb9c1',
  registry: 'f99a19c23c455328a04f21779f59736580f1d6453e03a149b91835007eaccda3',
  traces: [403, '305b950a26729e5826b58c23d26bc9c9e2a1fc8db9e55e836cee467412917f59'],
  passages: [403, '0c3b51cfb7876f3d47b9cd4c3187a802e504d84f8618daea10d67ef9fd7f1b87'],
};

const wheelMeasurements = {
  ...ellacMeasurements,
  catalog: '9c1af5116db999f7ae8d0ad8fc9113da5f39cf0af6e9fc9bcfb895b3ea9d3206',
  registry: '32f7ffb688891681763aa2325ce2bd646b4092f32d6c2a2a369e98c404e37eff',
  traces: [404, '4e8559c567f894723b411d79ff5bbd6a75735a828c0808e7f864f56b423139f4'],
  passages: [404, '5bc20bee1825e2c6fc8a5b19f1b27cedae5a08f1d6784004cc2312c2fa6f26ba'],
};
const rauhMeasurements = {
  ...wheelMeasurements,
  jumps: new Set([...wheelMeasurements.jumps, 'grace-b67031dd032c0a', 'grace-aefc08432eeb6a']),
  catalog: 'b7f5146029689516453ce3c9914b4de1f7aee80e1370cf5bfcf57b6e7b548d37',
  registry: '0f9a3426c81bf016aa895a7376d8369a515fd42679af437096c097915d783b70',
  traces: [406, '7e1e11e30f8343d6f7d19e59a80e700980a9f14ab8d92941ae52c9edb4509265'],
  passages: [406, '0f34607f022575174b7aee05b37b5a1b02eca403e19a10046d3590acca45b187'],
};
const viaductMeasurements = {
  ...rauhMeasurements,
  jumps: new Set([...rauhMeasurements.jumps, 'grace-6849066c297629']),
  catalog: '57afebb2849a898c71fb422bc7f41fe78c2382dbe04d750a493593a8dd655eff',
  registry: 'f02f15cfb135a955b0e8db3dbb1d6d5b8f6a0038818bb670954fca1f455e61a4',
  traces: [407, '8e9832d375a8adb5e4715eb3af1fbe3d74a459320d7188b2a9e1ed55593528ac'],
  passages: [407, 'ca2880eb7d2b47b35410c495a68aa65cfc5207cd6b16dbdc1f8c277697ee0929'],
};

const stillwaterMeasurements = {
  ...viaductMeasurements,
  jumps: new Set([...viaductMeasurements.jumps, 'grace-0c1774f7bf6f37', 'grace-b2f1dd5b92d474']),
  catalog: 'ca904c0f96d2e8deb480d8bf33cd116f87e4423121137f296e2f2b2d3c05ef33',
  registry: '67b56c18bee0d254aad1ec963cd8754622dcc4d282c08f8400d26edd0956ba75',
  shifts: [129, '07ba0b883d554132499448e96e65546544526829996c5ab4468aeef9d49a0480'],
  traces: [409, '1b0e98dfc0db14251ea4cd0e047597670635db7f04c27df24f10d583b089cfd9'],
  passages: [409, 'c9a200535e5c7ea4faf030d6729173eee8ab128369d13a8c242b426eff50667f'],
};

const galleryMeasurements = {
  ...stillwaterMeasurements,
  jumps: new Set([...stillwaterMeasurements.jumps, 'grace-f824452adc4a62']),
  catalog: '256aad27efb6e21e3f1697ae9de6f402a283d2cc99e03677edce7abe5f9e559a',
  registry: '0abf28637806e0ffd5dad39aec93187a52161aa3bdb64b735fb778b98f937813',
  traces: [410, '07098314b3e389e1fa12bea6c1d774765666b70243e2a5e36256c29eff01a53d'],
  passages: [410, 'fd65151d59a299dc9c99265004066ff6e51cd9c59979148648bc123bc80bf578'],
};

const ridgeMeasurements = {
  ...galleryMeasurements,
  catalog: '5f6619693e4797b10e8ea964742b5a32c8b41ef22695b9dd542d26b054b19ddc',
  registry: 'c65ba1640ac9200244d14009e70a1e46e08fbf158fea28d19dca18cc97017b1e',
};

const rootMeasurements = {
  ...ridgeMeasurements,
  jumps: new Set([...ridgeMeasurements.jumps, 'grace-a9a48910250f71']),
  traces: [411, '19a3b533f9bc66f91558a8d5baeab5d029126505c6637bd332a92d2595fe35a9'],
  passages: [411, 'a512fc840c4a0523537aa4b5fb578acbe9d62b32eed5e24460c5a43adae864e8'],
  catalog: 'b804668a971e623e9db9af19d002a54d9a6dd7c6c27aba35e1a5bed2807e70cd',
  registry: 'd4f00e1db50342fdc8dcf6dbdf870c844aa5d492cba62746f047c35c60ad87ff',
};

const canopyMeasurements = {
  ...rootMeasurements,
  jumps: new Set([...rootMeasurements.jumps, 'grace-ed0a47a020c148']),
  catalog: 'acc60ec8bb523a7cb45a086c7c61392b82b20f4db774412b093b8e4c782c7580',
  registry: '8d62af11bea43056a3180a8b0c151f74403768824e29c53c9268fc3231e65218',
  traces: [412, 'f13cbb76cf5ef7d4432ffe4f4375fe2cd461c42bddcb4d5c35d7004e073cc3de'],
  passages: [412, '84d24fafd47f03ad5c5aa93970dd891937010b93d28716bcb9bd8a397f8e9776'],
};

const scaduviewMeasurements = {
  ...canopyMeasurements,
  jumps: new Set([...canopyMeasurements.jumps, 'grace-17343cfb80591c', 'grace-4f1686ef0381bf']),
  catalog: 'b7c71e5ee0914d03b722b2106dc249285abbbf2c91e2d81a6e742e1d58b67cbd',
  registry: '3560495a6f6c778cd3b96c51699a8fb7eac9c4a3f460aeba0cc84fe96a6669bc',
  traces: [414, '30383484bbb51a99a3f688070a81ff2b82cb63afddf5cfad233488d7f81630b2'],
  passages: [414, '5a3194838b4e472a40fc71de7165bee851298d63524e2fa245d2d00d50b9635e'],
};

const moatMeasurements = {
  ...scaduviewMeasurements,
  catalog: 'bab42891811eaede542423bb44533ed92f420965c191638bab6d2bf24da0c3bd',
  registry: '8c4b69899a9025586798e2c9d19d64bff2e94e300d6784278b4080b97fba5492',
};

const crystalMeasurements = {
  ...moatMeasurements,
  sills: [...moatMeasurements.sills, crystalSill],
  jumps: new Set([...moatMeasurements.jumps, 'grace-f96d9b042136a3']),
  registry: 'd63390b84f4afe924eb158b1a23e816056e2672af1e78e4b75b2a6447376878d',
  shifts: [131, '526ce7a2026dc532e37d7daae4f72b4f7aeefa0ad7c212fd9fa4b1615de4157b'],
  traces: [417, '6ae8e98e65903de68a3a554b3569a21642fe55626e6cc3f7edc3d9dbc7c67351'],
  passages: [417, 'ce4691cf1c7ab53d0387bc66a5aad3dc2edcc9619dc4933dfacb1672b89bfc3b'],
};

const gaelMeasurements = {
  ...crystalMeasurements,
  sills: [...crystalMeasurements.sills, gaelSill],
  crags: [...crystalMeasurements.crags, [gaelSill.route, 1, 2]],
  jumps: new Set([...crystalMeasurements.jumps, gaelSill.route, 'grace-557c2cc2d3a6a3']),
  registry: '20f7c291c7e9530f462d446ff48ca6b58bbee395d0eb06542fe0e7c14dd3690f',
  shifts: [132, 'c0485c4fc6bf22e4c99c740161cf9cca84e9b89f7831258bb3410553ba4b265c'],
  traces: [419, 'cd033bc3f07fc30ef665653f2e1d21ce83e9ff5169bc4745bacff6aa2fe89c48'],
  passages: [419, '9441113a7965554c87c0499478cff5c2cb923b42de4fc973eb5c28c199a52864'],
};

const mistwoodMeasurements = {
  ...gaelMeasurements,
  catalog: 'a71761f00cf27263b572e216d33e447cf38e1a5bac44debf81cc5338037f1606',
  registry: '0cbea2f3df8b562adf5d1f3d202f459a7137fed138f5f57c9f4ca8c2d3f71a43',
  traces: [419, 'f5ea567d7a6c9807eb7d07199846dd6026508776c4c182d092e7a5a8aa1b9dbb'],
};

const gladeMeasurements = {
  ...mistwoodMeasurements,
  catalog: 'e7bc76f7989c1df2a7ba877af2c57a1a9c8f3e693d01a579fa9cbd36105a22c9',
  registry: 'fa0568861f511666ef6d7698ff9d7ffff77dcfe2a6f1514c88168cca85da8ae8',
  traces: [420, '71ce07465e84329ea14f9d3d38deb701dec2379d409da4f1c6e5959a08327cdf'],
  passages: [420, '94077bf37348ecafeea4f2899aa20641a3d1464c360c1a6e77864c8347c173ed'],
  jumps: new Set([...mistwoodMeasurements.jumps, 'grace-e3d2790bfeb800']),
};

const minorTowerMeasurements = {
  ...gladeMeasurements,
  catalog: 'cc98ce4039c71a548b6286e0b2f16286f2ce3bf51f7389cd4964f01946886ab9',
  registry: '517dfd186b6da076dcaacaf71f7e65f964fd27778aa2c660d31adec0cb0dcddc',
};

const farothMeasurements = {
  ...minorTowerMeasurements,
  catalog: '3eb26893a106963d206e1269a65a80adf233742bfc52901dd05cae69a7332501',
  registry: '0046ffc2e5615f3f70c71d57d432eed53b0ad70111636f06d3f881b73c818527',
  traces: [421, '786e9b3c4c23401b41bbfbc24d2619c55fccbf90f6efb7dde60e93f9ab142a9a'],
  passages: [421, '7bf06b388b3680fb1b5298711b63546ca15b8f21ea3795c72febbf3edef1e101'],
  jumps: new Set([...minorTowerMeasurements.jumps, 'grace-00e9c038271d58']),
};

const bankMeasurements = {
  ...farothMeasurements,
  catalog: '3eb26893a106963d206e1269a65a80adf233742bfc52901dd05cae69a7332501',
  registry: '661d7479663a55b344483e75e734cf3e75175e926605d704ca2e6fac3788a56b',
  traces: [422, 'dffb47c5bc264dfcf1fd2a91c7a3b2a52c5b1b2c62353e21b5f40ff778c280ac'],
  passages: [422, 'a1570c3b7d1fd4a02582e7d1d67ca5cbafee4d9fa64cd1b5324932ae1afdc76c'],
  jumps: new Set([...farothMeasurements.jumps, 'grace-b4a33724111416']),
};

const westernMeasurements = {
  ...bankMeasurements,
  catalog: '49783b5a8dd4ecdff4014d0126d209d51703704c955b421a417164309a52a503',
  registry: '748566720a679b316e7a5fcbc36e6539eee360ac103e4c610d7a4815186c3de6',
  traces: [423, 'd5ff9e7cbd7916155d5095e890784e2ac2962e20442d8ffd1a18a62d14c38e2a'],
  passages: [423, '051f9d7ab8da175181f4e8bb3ed4264097c4eb5f39f5378786cf569050a5423d'],
  jumps: new Set([...bankMeasurements.jumps, 'grace-52dde6705aef97']),
};

const seamMeasurements = {
  ...westernMeasurements,
  catalog: '03bb0ad23383ed35520cb34f74b337b1dbce52af509ec841301314b1269df6d6',
  registry: '82b0d9e0b7d9eb0391276808cedc4416f2dac753f94604a8dbf1dd7e5a8ed9bd',
};

const snowMeasurements = {
  ...seamMeasurements,
  catalog: '712de1fc54d955efe33d59c765cfed4977e21e2d401d4ddf386ed5a1e1644a23',
  registry: 'b9c4fd6dc3489cfa383e473dd45908d25ed59b27ed99025e686c20c1df209607',
};

const charoMeasurements = {
  ...snowMeasurements,
  catalog: '712de1fc54d955efe33d59c765cfed4977e21e2d401d4ddf386ed5a1e1644a23',
  registry: 'ab2f7ad6b1f2ac3e61c87ebbb7df34981f005e3e1e2ba4f047e8ec46d1428bb4',
  traces: [424, '6d00bc080431ff969bf906b7ca8aaa86cf02d67450787437947241fc435a1874'],
  passages: [424, 'ec5334258277dd1b5a5276242b07bc2616359100a49cbe07e43faef15705bc4e'],
  jumps: new Set([...snowMeasurements.jumps, 'grace-f0efdcda27f758']),
};

const ledgeMeasurements = {
  ...charoMeasurements,
  catalog: '095a73e0e2fe1fda87d1321eb20d9291b4d22e35b86179d8153827d804801740',
  registry: '6fbc2e122345e1cf59ce4953198f6b3941a0f40c35cab3fef60c55fa14974591',
};

const measurements = {
  '1.0.0-alpha.134': {
    ...ledgeMeasurements,
    catalog: '095a73e0e2fe1fda87d1321eb20d9291b4d22e35b86179d8153827d804801740',
    registry: 'e0a7b72db0f6d6c3f554a241945260116d0bd63f534433131ad03fd383215003',
    traces: [425, '10573a6ad7054c9908a41f23ee9d740f7e09384d357b3b8d00ba1d26aab378ca'],
    passages: [425, 'da6744750d872d3987bcec64c08ecde7503b8c21f20cbd25b6887d4ecdfc544f'],
    jumps: new Set([...ledgeMeasurements.jumps, 'grace-66132bd47bb5d5']),
  },
  '1.0.0-alpha.133': ledgeMeasurements,
  '1.0.0-alpha.132': charoMeasurements,
  '1.0.0-alpha.131': snowMeasurements,
  '1.0.0-alpha.130': seamMeasurements,
  '1.0.0-alpha.129': westernMeasurements,
  '1.0.0-alpha.128': bankMeasurements,
  '1.0.0-alpha.127': farothMeasurements,
  '1.0.0-alpha.126': minorTowerMeasurements,
  '1.0.0-alpha.125': gladeMeasurements,
  '1.0.0-alpha.124': mistwoodMeasurements,
  '1.0.0-alpha.123': gaelMeasurements,
  '1.0.0-alpha.122': crystalMeasurements,
  '1.0.0-alpha.121': moatMeasurements,
  '1.0.0-alpha.120': scaduviewMeasurements,
  '1.0.0-alpha.119': {
    ...canopyMeasurements,
    jumps: new Set([...canopyMeasurements.jumps, 'grace-17343cfb80591c']),
    catalog: '13c5dd41baa3528415faf201c161580ac0f93dbc48e8e84a5b9e45a3fb723d22',
    registry: '853ebd5e301ac34966042ee200c143c3c4fec1bb4ce97ac6654cf9ada4576956',
    traces: [413, '0a5e5aab5258bd0448a35288566cef2c7deb4bb6db53d73d5668f5377b1de0c5'],
    passages: [413, '1875d1cc701f4376ff09486f2e9d9013f0091c0647d05e709b6d9a28b46515e6'],
  },
  '1.0.0-alpha.118': {
    ...canopyMeasurements,
    catalog: '892793dd7ccab9cd87a672ac6913d915f7e1a02ecd11c04231989a4f0bf15762',
    registry: 'f2227bb2c22ba42f6a4afa4bf08d8f5cd2294bbf5a1fa50d3067284f41174f24',
  },
  '1.0.0-alpha.117': {
    ...canopyMeasurements,
    catalog: '892793dd7ccab9cd87a672ac6913d915f7e1a02ecd11c04231989a4f0bf15762',
    registry: '123611d1b83f3bb1b6a0cae53c563da1ff91ff87c62b0becb6ce805b6254a457',
  },
  '1.0.0-alpha.116': canopyMeasurements,
  '1.0.0-alpha.115': {
    ...rootMeasurements,
    catalog: '74e449293135b17307a2cd0c0bb731b266f818ba1a98c87b9978f77565fbc05e',
    registry: 'f3aab3937fb3f8f9b2716bc150ae619dd1a03d4f29109fbbe37c61b506174443',
  },
  '1.0.0-alpha.114': rootMeasurements,
  '1.0.0-alpha.113': ridgeMeasurements,
  '1.0.0-alpha.112': galleryMeasurements,
  '1.0.0-alpha.111': {
    ...stillwaterMeasurements,
    catalog: '706b8e3989bdc695a9d26f857fad5c10522a7288dca90b5a782f526515994327',
    registry: 'd11ac8ae0d89383f3948ac3bbe13a6dd6b901d61ff7dc7394a3f50cbfe057ef9',
  },
  '1.0.0-alpha.110': stillwaterMeasurements,
  '1.0.0-alpha.109': {
    ...viaductMeasurements,
    catalog: 'b50031fe4a45f80dbb308e9111d232cc0a62185cf2ba0630b6bed1e4a83a8f7c',
    registry: '6da8905b626115a397696d1785ef47bf9d3eabc51d909b6b30e6e29e5389edf1',
  },
  '1.0.0-alpha.108': {
    ...viaductMeasurements,
    catalog: '51b9945ee91f9e15d05d53148457d077831f920e2821ae11e41ef48dbbdc0388',
    registry: '2d8dc1a2c73941b9895e1fc68559f1e98dd771755c7ef30184fba57e6f062a70',
  },
  '1.0.0-alpha.107': viaductMeasurements,
  '1.0.0-alpha.106': {
    ...rauhMeasurements,
    catalog: 'e78563b0843629d941523941142d3f7ccf31915887d7b59888a4014e07a687a2',
    registry: '825680040bf2b670c1b6c65215d4cdb22e5392e35114cc5d45b4669f909ed22c',
  },
  '1.0.0-alpha.105': rauhMeasurements,
  '1.0.0-alpha.104': {
    ...wheelMeasurements,
    jumps: new Set([...wheelMeasurements.jumps, 'grace-b67031dd032c0a']),
    catalog: 'aaa84b0bf4c7206f46cbd63f1bc243f79b6a1b9b2ac0f8be8d5b20ec4183fa92',
    registry: '1b12173e8bbf5c572a3e746cc2d60fe96b4e506c96dac2aaf10f330e4fb0b628',
    traces: [405, '3d6810b37fe2c3f99fe5e8ff44521228ec3fb896fd6a4621cae92c4e2419cce5'],
    passages: [405, '2f5a90718e874ff189ae53f98c0970018390927b64d1cdc6cb5f4a763a5a6e65'],
  },
  '1.0.0-alpha.103': {
    ...wheelMeasurements,
    catalog: '59a53e922abdfb28023eb79fe3b27e87213c223eb1f379d5715631e3f8040e82',
    registry: '145a6a8b9173f8108218c3547afb652eb6d57f61297ed9042373850349ec61ad',
  },
  '1.0.0-alpha.102': wheelMeasurements,
  '1.0.0-alpha.101': {...ellacMeasurements, registry: '5dc5aaef479b1fad6e63caa848c29e7471cb03e96c509447d41c0c5f88ecfc62'},
  '1.0.0-alpha.100': ellacMeasurements,
  '1.0.0-alpha.99': {
    ...churchMeasurements,
    shifts: [127, '31f9b11d29358e8b9014fa1941cffb96b6aebdb1b6913e16e4a246fc3167f758'],
    catalog: '3e6a491841402249d205b0c073f2ce8adddb6c2d03e2599c70b6a200e61eb9c1',
    registry: '041e686ca1e39a381bd687483e0f98e49c2982aebe81e211e6414261256df985',
    traces: [401, '477135381da982cbb404330fbd4a2f7908c95c206ba2ddcc5cd34c0784980852'],
    passages: [401, '1746e2e8651523fe36669829c511065e5589ad6e22528dda3472a21789ef75b6'],
  },
  '1.0.0-alpha.98': {
    ...churchMeasurements,
    shifts: [126, '17ba8f43e73b00501d28a26c495a579e6d38ba5211fa6f8b5917e0f7d5120c31'],
    catalog: 'e9773e9ee2d6529f4063d11a71fe8c6bf924bf6087a00c901a447f2631e5344f',
    registry: '064256547819b4efcfedf198cd36dd7134a0f17e2297679949f291c25942a006',
    traces: [397, '330516af4122f2b72b693d1edc40dc609fc38cd900af62df1c999c3ebea1530f'],
    passages: [397, '7fe9274cea32b669dc4cb6fc9a0e88ed7d69eb3523da84e60faa64291be9926d'],
  },
  '1.0.0-alpha.97': {
    ...churchMeasurements,
    shifts: [126, '17ba8f43e73b00501d28a26c495a579e6d38ba5211fa6f8b5917e0f7d5120c31'],
    catalog: 'c5bd7b530f46b1194204aaf0f231c55bfa3da0543eb1986cf781f4afaa167e93',
    registry: '5f9ba1da77582f8d9c638464deee16561eb1810c4189a0b698c292b51588dfb4',
    traces: [396, '4d4c1945a16da6e97de8d5bc5973ac3bfa19e362b9c9dfa39bede90488aed833'],
    passages: [396, '37142255577c11413842e2fead77d235cc56f0aaa5e290f0c943855a51e32a5e'],
  },
  '1.0.0-alpha.96': {
    ...churchMeasurements,
    catalog: '91aff2a9a8c22cc63851df45667b32b4036bacf2a72a9b4223a540f9ec2d1bf6',
    registry: '67b712d522b309eeb6cb9e59d9952d1f8f794f78ab483dcd16b13f72841bb93f',
    traces: [395, '5d850765c66122c84129c49e18cb641d8b2f86081a14bbd631850e4f12d03714'],
    passages: [395, '4d8e49c12a4b8aac8edd47dfe8a65725a26713f231efc1ac185b55f9834ff1e1'],
  },
  '1.0.0-alpha.95': {
    ...churchMeasurements,
    catalog: 'e0fd7374c47a50f15d905e9f95f738f1228df6cc5630709d13f4c2c7855e18bc',
    registry: '6167a225d37a8093113348f2ce7b63f14b007acdab415a3e1b035bb2620b2766',
    traces: [394, '03eb289357cacf7dd044451116c96acc2a31abbae48dee52ed89f1e98b122701'],
    passages: [394, '7683221b2d7e8d4086d619cd33ef8a3a438f97de7bf1d924bf66b055fd103f71'],
  },
  '1.0.0-alpha.94': {
    ...churchMeasurements,
    catalog: 'a8f2751c4761db4b8c5e0b2fdefedf5713cc571ec6d22a9b5a034124651da3ee',
    registry: '8e7a9f8fb68e923ab3874394f27c511d4f15be66241e7f8016f5ba8dda7bb824',
  },
  '1.0.0-alpha.93': {
    ...churchMeasurements,
    catalog: '9cf7ff42826f7b6036a2dd3c2eac618a29bc911614c50e2c72a953383f3090dc',
    registry: '044e36d21809dea5e174f5dfcaab0e31066101fb4426dbd9113ffc16234e8177',
  },
  '1.0.0-alpha.92': {
    ...churchMeasurements,
    catalog: '5deb02410655886d171533cf8d784fa87a886134046c60d29e36c1cd200c77f7',
    registry: '54a30625ff4f4d97d6c3ab3f08d49365513aaf092f4898074c0831044be6ffbe',
  },
  '1.0.0-alpha.91': {
    ...churchMeasurements,
    catalog: 'c1b21b8e8d335599088faa83630671d9b31b415539e77e14c72f86557f561f81',
    registry: 'e6f5d499a8d1c349d351182da96907587dcd38a30652433fb81f38fdc9d02ba2',
  },
  '1.0.0-alpha.90': {
    ...churchMeasurements,
    registry: 'b1cba6d4312f33f0be99805acc03fd048211cb04e4d6ec4d64eed6344ea436cd',
  },
  '1.0.0-alpha.89': {
    ...churchMeasurements,
    registry: 'd15f54c943440d3c4b679b1d17f9429d1e2af246a131be403f237f6132b9a532',
  },
  '1.0.0-alpha.88': churchMeasurements,
  '1.0.0-alpha.87': {
    ...academyAndSewerMeasurements,
    registry: '090cd41469f4d7ddce448d86511839922bcf63bd3dd1ba265b66e61e6704a688',
    traces: [391, '5951626ddd766c76fba8365b64fa28dc460d12649d3cb4d681782bb9fc3d08cb'],
    passages: [391, '7871c69b3a4b698a0bc9432bb387acc96cfd6a23e600b3c86147da4637d68042'],
  },
  '1.0.0-alpha.86': academyAndSewerMeasurements,
  '1.0.0-alpha.85': peakMeasurements,
  '1.0.0-alpha.84': {
    ...caveMeasurements,
    registry: 'da8aeb0322374a0de996e6d1fe3e000101f76bafa13c92e949546a1fb698fea7',
    traces: [386, 'd4869c2f201f632ceb6f0e419ab85ccd21004e7d8068ccb4868b6511d26313a2'],
    passages: [386, '6fb63bd332103a3f48747e8f4619622a520798faa024ae65c94ac6c6e53a9d37'],
  },
  '1.0.0-alpha.83': {
    ...caveMeasurements,
    registry: '244fc6acd725c133badbdb15ca44856d1b43b5a63b20f8ea61ab6381e62fbc37',
    traces: [385, '1073b91674fcbde3594ce96c19f22b28aa14fc0ba1fcdf61c14dc2e043e0e9ba'],
    passages: [385, '5917f329e1ba3accb4e688c72ee561f62a2cd980145dc9eccc2c3a1624e14dab'],
  },
  '1.0.0-alpha.82': caveMeasurements,
  '1.0.0-alpha.81': caveMeasurements,
  '1.0.0-alpha.80': returnMeasurements,
  '1.0.0-alpha.79': {
    ...mountainMeasurements,
    registry: '20c556703f80c93dca2dd61372d4f4bd19dee2d34ef545de320c861aaf8b783b',
    shifts: [123, '5d5b4c6cd02864fa59065e631949963c40e9911b1d9a4fc60d18f7a048b3b554'],
    traces: [380, '62a939d902b0761ffa638928bd39227f75ccd593a630fa318070bd9a41356109'],
    passages: [380, '801f47ac84d7f2adc0c8a73608c2f26ab4d4ec473ceec5b56c26501d0d7a59c9'],
  },
  '1.0.0-alpha.78': {
    ...mountainMeasurements,
    registry: '92f3b3ab511e28abd79eb489e5bd7086e82b84d850bb1d2e413cb12256fa8b88',
    shifts: [123, '5d5b4c6cd02864fa59065e631949963c40e9911b1d9a4fc60d18f7a048b3b554'],
    traces: [379, '5e10ba374db6842da000d0af2552a11f8237424604a58b0da1858e61876d0e9e'],
    passages: [379, '12c694a31a9676f4dc9281379304d2b62f1e08c1c559d1c22898fb2f6e4ad270'],
  },
  '1.0.0-alpha.77': {
    ...mountainMeasurements,
    registry: '8f7e32a91865d23ab74455e4a5d2197deea675b0e2921fdfb184d86e244ad63a',
    traces: [377, '0392a587f81b6ccd6252a533ef0c224d95760c7e479a5fbc6f158019c78867db'],
    passages: [377, 'e39806428f3a8f36b43321ff38b996e182501af2efff88a249bb952a541872c7'],
  },
  '1.0.0-alpha.76': {
    ...mountainMeasurements,
    registry: '8e112d0061e40e3e14ea133f7fe02a6b4c6385bf595a52a6964f06ff112f836c',
    traces: [377, '0392a587f81b6ccd6252a533ef0c224d95760c7e479a5fbc6f158019c78867db'],
    passages: [377, 'e39806428f3a8f36b43321ff38b996e182501af2efff88a249bb952a541872c7'],
  },
  '1.0.0-alpha.75': {
    ...mountainMeasurements,
    registry: '10a06f68b99b5e1c36c0eb7ea64d8f0f7a64f6dae84850c37caa617e7a9889dc',
  },
  '1.0.0-alpha.74': mountainMeasurements,
  '1.0.0-alpha.73': {
    ...storehouseMeasurements,
    registry: 'd5e9022407e1f76c8547677cbfb183b97b0e5ed23b94b6b9ba02c16b9f4a0edd',
  },
  '1.0.0-alpha.72': storehouseMeasurements,
  '1.0.0-alpha.71': {
    ...passageMeasurements,
    registry: '442e6ece1686360aa26b46c7804ee6bce1b9ce8788308932ed0c41c68ff2079d',
  },
  '1.0.0-alpha.70': passageMeasurements,
  '1.0.0-alpha.69': cliffMeasurements,
  '1.0.0-alpha.68': {
    ...capitalMeasurements,
    registry: '8f717535b47ee24c11117b4123af21f610e6c74e4c4c343522ce5e8a763a1962',
  },
  '1.0.0-alpha.67': capitalMeasurements,
  '1.0.0-alpha.66': makarMeasurements,
  '1.0.0-alpha.65': snowfieldMeasurements,
  '1.0.0-alpha.64': graveMeasurements,
  '1.0.0-alpha.63': descentMeasurements,
  '1.0.0-alpha.62': manorMeasurements,
  '1.0.0-alpha.61': rampartMeasurements,
  '1.0.0-alpha.60': mineMeasurements,
  '1.0.0-alpha.59': entranceMeasurements,
  '1.0.0-alpha.58': {
    ...battlefieldMeasurements,
    registry: 'eb8f2972c7d4d0c6687ac71b4cd27c80e49948757c5f23083f33e4ede1957f29',
  },
  '1.0.0-alpha.57': battlefieldMeasurements,
  '1.0.0-alpha.56': castleMeasurements,
  '1.0.0-alpha.55': keepMeasurements,
  '1.0.0-alpha.54': {
    ...towerMeasurements,
    registry: 'cf5155a8215cca976c9c530b9fd90c8998bc747865b5d670081a0422e01c8b49',
  },
  '1.0.0-alpha.53': towerMeasurements,
  '1.0.0-alpha.52': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: 'c4da616632c208e9c03b5bdb61944b6d3b3df9c7f8a23c45c82a2231bf26859e',
    sills: [...sills,
      {room: 'm41_02_00_00', field: 'm61', shift: [11904, 0, 10368], span: [-227, 106, 371]},
      {room: 'm22_00_00_00', field: 'm61', shift: [12672, -435, 9200], span: [-21711, 5173, -9176]},
      {room: 'm21_02_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-4186, -151, -4298]},
      {room: 'm21_02_00_00', field: 'm21_01_00_00', shift: [0, 0, 0], span: [9848, -59, 1737]},
    ],
    jumps: new Set(['grace-ebad5421952932']),
    crags: [['grace-ebad5421952932', 2], ['grace-7d51fac2b4a702', 1], ['grace-98caf4f0554478', 4]],
    pit: ['grace-42bd89eb900728', 1],
    roof: ['grace-31c2820694c092', 2],
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [81, 'b438f6fbdd8dfb8eadda22f0ba4eaea431c6f7bc393a7f159eeb6344ed44ab0c'],
    traces: [244, '34d45ee781ad9decbd97e5f3e4b97f34bbbd455a75a8f241d7f9324987add527'],
    passages: [244, '010e5a9251f08538ee168144dd861c2c56d7ddc7c2408fa83d5dae9edfe6654b'],
  },
  '1.0.0-alpha.51': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: 'e29f5d48ff0ad7b8b48e7502067a9c7ba24878cd0f32ca8875dff9de31f5504e',
    sills: [...sills,
      {room: 'm41_02_00_00', field: 'm61', shift: [11904, 0, 10368], span: [-227, 106, 371]},
      {room: 'm22_00_00_00', field: 'm61', shift: [12672, -435, 9200], span: [-21711, 5173, -9176]},
      {room: 'm21_02_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-4186, -151, -4298]},
      {room: 'm21_02_00_00', field: 'm21_01_00_00', shift: [0, 0, 0], span: [9848, -59, 1737]},
    ],
    jumps: new Set(['grace-ebad5421952932']),
    crags: [['grace-ebad5421952932', 2], ['grace-7d51fac2b4a702', 1], ['grace-98caf4f0554478', 4]],
    pit: ['grace-42bd89eb900728', 1],
    roof: ['grace-31c2820694c092', 2],
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [81, 'b438f6fbdd8dfb8eadda22f0ba4eaea431c6f7bc393a7f159eeb6344ed44ab0c'],
    traces: [244, '34d45ee781ad9decbd97e5f3e4b97f34bbbd455a75a8f241d7f9324987add527'],
    passages: [244, '010e5a9251f08538ee168144dd861c2c56d7ddc7c2408fa83d5dae9edfe6654b'],
  },
  '1.0.0-alpha.50': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: '7bb3d7b50cab8c808b4c0aa70ce1c761baa0fb2e8bb21908371949e02657236f',
    sills: [...sills,
      {room: 'm41_02_00_00', field: 'm61', shift: [11904, 0, 10368], span: [-227, 106, 371]},
      {room: 'm22_00_00_00', field: 'm61', shift: [12672, -435, 9200], span: [-21711, 5173, -9176]},
      {room: 'm21_02_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-4186, -151, -4298]},
      {room: 'm21_02_00_00', field: 'm21_01_00_00', shift: [0, 0, 0], span: [9848, -59, 1737]},
    ],
    jumps: new Set(['grace-ebad5421952932']),
    crags: [['grace-ebad5421952932', 2], ['grace-7d51fac2b4a702', 1], ['grace-98caf4f0554478', 4]],
    pit: ['grace-42bd89eb900728', 1],
    roof: ['grace-31c2820694c092', 2],
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [81, 'b438f6fbdd8dfb8eadda22f0ba4eaea431c6f7bc393a7f159eeb6344ed44ab0c'],
    traces: [244, '34d45ee781ad9decbd97e5f3e4b97f34bbbd455a75a8f241d7f9324987add527'],
    passages: [244, '010e5a9251f08538ee168144dd861c2c56d7ddc7c2408fa83d5dae9edfe6654b'],
  },
  '1.0.0-alpha.49': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: 'd41e00b7ab8982227eb924c812fa1c57058fb07243b606b28df713105d0ba49b',
    sills: [...sills,
      {room: 'm22_00_00_00', field: 'm61', shift: [12672, -435, 9200], span: [-21711, 5173, -9176]},
      {room: 'm21_02_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-4186, -151, -4298]},
      {room: 'm21_02_00_00', field: 'm21_01_00_00', shift: [0, 0, 0], span: [9848, -59, 1737]},
    ],
    crags: [['grace-7d51fac2b4a702', 1], ['grace-98caf4f0554478', 4]],
    pit: ['grace-42bd89eb900728', 1],
    roof: ['grace-31c2820694c092', 2],
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [79, '50ae18dc3b5d62b8a7092626748ee13020cfee38079cb2e2bf77871f26248052'],
    traces: [239, 'f042f5bf82961a4108aa4224ac23c55910a7777f723ff3f1e1be5477af2e8be9'],
    passages: [239, 'a31eedb320a8b52d66452a2122ec0898909d2b691545bbc57c6576e737f83e59'],
  },
  '1.0.0-alpha.48': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: '2caeaf4224956df643c2d9dad7a618569a6c5f1f3f4b6cb5bb860be4a9607c8d',
    sills: [...sills,
      {room: 'm22_00_00_00', field: 'm61', shift: [12672, -435, 9200], span: [-21711, 5173, -9176]},
      {room: 'm21_02_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-4186, -151, -4298]},
      {room: 'm21_02_00_00', field: 'm21_01_00_00', shift: [0, 0, 0], span: [9848, -59, 1737]},
    ],
    pit: ['grace-42bd89eb900728', 1],
    roof: ['grace-31c2820694c092', 2],
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [79, '50ae18dc3b5d62b8a7092626748ee13020cfee38079cb2e2bf77871f26248052'],
    traces: [233, 'd9b0dcad59800b8ddabf235934c2440dd9abfe59b6ee27995f17dbc91b9f7ac7'],
    passages: [233, 'cbe4f00feaafb45ea98cf00024e88e88f7f7953bbc60e50c3133581d95ada549'],
  },
  '1.0.0-alpha.47': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: '0254fa58fd58272a82ea9a6b58366c0aea2cb83bc60c8641753daab53a91eb1c',
    sills: [...sills,
      {room: 'm22_00_00_00', field: 'm61', shift: [12672, -435, 9200], span: [-21711, 5173, -9176]},
      {room: 'm21_02_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-4186, -151, -4298]},
      {room: 'm21_02_00_00', field: 'm21_01_00_00', shift: [0, 0, 0], span: [9848, -59, 1737]},
    ],
    pit: ['grace-42bd89eb900728', 1],
    roof: ['grace-31c2820694c092', 2],
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [79, '50ae18dc3b5d62b8a7092626748ee13020cfee38079cb2e2bf77871f26248052'],
    traces: [223, '5c94c8e4468c1045ed645aae957617f2f638fdcc96707c2998dd60793f6dcbf2'],
    passages: [223, 'cc14f615341ed288b56deaa14e4b5335400089377c807241d5141baf32b72c1b'],
  },
  '1.0.0-alpha.46': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: 'c5f5551cfd1a6fe70b0fd713a1031b1304efeaec214b5392d16d1e5a9bc996ba',
    sills: [...sills,
      {room: 'm21_02_00_00', field: 'm61', shift: [12466.25, 431, 12007], span: [-4186, -151, -4298]},
      {room: 'm21_02_00_00', field: 'm21_01_00_00', shift: [0, 0, 0], span: [9848, -59, 1737]},
    ],
    roof: ['grace-31c2820694c092', 2],
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [78, '71123dc162add46d30fcfefd9d42638eb3ce1425e0177534036162fd964b8e62'],
    traces: [219, '1d232ace69be2327d257f6b79c906fab5d33e8768a664179111099f8358a0589'],
    passages: [219, '645c6b06e37151c04dd200cea8bcc615805b8f8c5ab90a937256d1fc7502b5a0'],
  },
  '1.0.0-alpha.45': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: '9f0adfee65a4a8ed36d63f2a8da5816803ecf417b7e040f75d079bb5f58e188b',
    sills,
    roof: ['grace-31c2820694c092', 2],
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [74, 'a6e250a05620cd31fe1295b2d6ac4cd69aff05015ec7915ac9cc40143da3be00'],
    traces: [213, '31d5207d2174e82a2834f347f45925638461e0fd27fe79848a7fd95ef3a0e980'],
    passages: [213, '127eca5fb49997f6c9dfd3a01e5a15828af8dcc8148dfc43fab8578adc4ef005'],
  },
  '1.0.0-alpha.44': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: '2486908ad9f6015e1d53e6ee80e6d4ca7dbd0e45e13f5b24c1471b0756774277',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [74, 'a6e250a05620cd31fe1295b2d6ac4cd69aff05015ec7915ac9cc40143da3be00'],
    traces: [207, 'f1df23517aad0452c4a4cab1817b9e7cf82582cfe3bd00e4bb90d5a4e65618e3'],
    passages: [207, '06d0377730431f03e682eab65e58e5abdab4f64d20bd7982e1c72a65d4196d2c'],
  },
  '1.0.0-alpha.43': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: '7c01ba04f1a2f942a02e0033d55b34a065131bf3084f87625e619a261f70c132',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [74, 'a6e250a05620cd31fe1295b2d6ac4cd69aff05015ec7915ac9cc40143da3be00'],
    traces: [201, '0d7b396eb6080081e79f8734deb493ca0b7e0cd49e29a0b51b6109592d88f256'],
    passages: [201, '29f6611ebc80a4420ea56238f8a2e20497ac506d028dc7d70254ea4aa67daab2'],
  },
  '1.0.0-alpha.42': {
    catalog: '89ef23fda2c3fbc2a9539f31fa02d77802f40bd14d01cac0fdeca9ebeba54191',
    registry: 'da001f99fc0c20aca03e7e49b0faadcd014eeab862e574631ef5e2f2251c81bf',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [74, 'a6e250a05620cd31fe1295b2d6ac4cd69aff05015ec7915ac9cc40143da3be00'],
    traces: [199, '279dc8538ee4fe9cb955728b6d0bef5d4791807c78263539f0a2fcbff9b2dc31'],
    passages: [199, '6562b0f7f462e75e700668a39447cb2a9f1f4d6b0017adb8208e1efe658d94f7'],
  },
  '1.0.0-alpha.41': {
    catalog: '5c4d9e827291a90c17498b134897b7df97467ad808c9e599a87d586e8ea48428',
    registry: '3ab7766c7ea272bbf92803245a3caba75d8104185f84a79747d2c56648064b4e',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [73, '4af10efa3f3a6aa9547d0d224e1f90927ff67a659fb8f4d4ec2aa630449f4156'],
    traces: [196, '901016e78978bb68b5249c74a4766ec8c8cfc3aa0f1225ff97140e109c5d418d'],
    passages: [196, '512575f7a2a912609f48d5596e1a0e08a624a4caaa914fce39d63d981f1b8156'],
  },
  '1.0.0-alpha.40': {
    catalog: '1e2d2a47bb2b8857e6d7154276948d2e4d55e87a500479907ac32259c820d228',
    registry: 'e679380fa227a8d21be86fa5025261b7960f53394e75ec8783639e7489fff5a0',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [73, '4af10efa3f3a6aa9547d0d224e1f90927ff67a659fb8f4d4ec2aa630449f4156'],
    traces: [194, '7fde701c1f3ec3af9de5c31632312e81ecad9a5e5558163a5b4a3b3a2c28a673'],
    passages: [194, 'acb9cc3f0a8260d92dc18e69ebc83283ebd9e680c6d13e578c0d757ced48dbe4'],
  },
  '1.0.0-alpha.39': {
    catalog: '1e2d2a47bb2b8857e6d7154276948d2e4d55e87a500479907ac32259c820d228',
    registry: '077a87dcec543148a1ecdf4881066df4defeaa710130cb12b2687d347d0d7d95',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [73, '4af10efa3f3a6aa9547d0d224e1f90927ff67a659fb8f4d4ec2aa630449f4156'],
    traces: [191, 'dda41a1b21304186384774d9f04aca8671575e888e98321d5530fa0d452484ce'],
    passages: [191, '46bb459177a19d1d20c7ecdd982775b5ed10069bbeb386a6603e4bc188e94381'],
  },
  '1.0.0-alpha.38': {
    catalog: '1e2d2a47bb2b8857e6d7154276948d2e4d55e87a500479907ac32259c820d228',
    registry: 'aa4e0e8f897e2494b26e395533c49983506cb4896a7bf80924db598ee2ca11a0',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [73, '4af10efa3f3a6aa9547d0d224e1f90927ff67a659fb8f4d4ec2aa630449f4156'],
    traces: [185, '53e5207779ff015fa89bd1b727b0d00b49a868d4fd2caa94bab226de90bdc877'],
    passages: [185, '21df149a58fc78f4cdb4f68986a96fa6823f75f57c9e456b3ac2e977e3207c58'],
  },
  '1.0.0-alpha.37': {
    catalog: '1e2d2a47bb2b8857e6d7154276948d2e4d55e87a500479907ac32259c820d228',
    registry: '21a5e65bf6511940d76e7c9fd4d0d1121dc15949e61ddd8b1892e31f6cec3220',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [71, 'a8da66d612c2c663b7055ddfa23dd07651ffae5b213b175458718e75b2c747c3'],
    traces: [181, '12c91a8ed8495d579fae2182af797fc5d72387555d18dbc72467b2c1aad5ff45'],
    passages: [181, 'c980bd07ed765d7910590f706721096f07314c556a4c49d439e757654a6b2aa0'],
  },
  '1.0.0-alpha.36': {
    catalog: 'd5cf7abacb6da865548f72b1ad9a1e9dbfc905ac373b46ab7bdb786a36b45b8a',
    registry: '39adfde02231d8cc27ef36f4194e6fbaa6222650be31997c0d3a4462dd9c8582',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [71, 'a8da66d612c2c663b7055ddfa23dd07651ffae5b213b175458718e75b2c747c3'],
    traces: [173, '8cfe9e0f87447910d68dc97868a5b8f2775e2e1d12b5e95b70f9437eda81195a'],
    passages: [173, '8330d71b35e540ff3584c044580275679913fad375c2e81080fa772de4639da6'],
  },
  '1.0.0-alpha.35': {
    catalog: 'd5cf7abacb6da865548f72b1ad9a1e9dbfc905ac373b46ab7bdb786a36b45b8a',
    registry: 'c33487b340b0ee87ef623b844e349106628c74beb86f1caba9ca88526f9005f3',
    sills,
    banks: new Map([['grace-820d1450498874', 1], ['grace-fe9114490246b1', -1]]),
    shifts: [66, '9b8c88a7864ff4ca9aba725c32b05511f6609e5cca4fa10e202ddb8dc16cd3ea'],
    traces: [166, '80d46fc75c68057da59180f407681dea976e025654ba8ef15f17411af7fa23ec'],
    passages: [166, '7bfa5186e035ccb4ccb3a804ef79204c3bfaeb37ce828c169e5f85f1ae7cc5d8'],
  },
  '1.0.0-alpha.34': {
    catalog: 'd5cf7abacb6da865548f72b1ad9a1e9dbfc905ac373b46ab7bdb786a36b45b8a',
    registry: '3a2f2318ad2f9311321a23deed146c4a27b5f7f24764690a264ead975ddb6435',
    sills,
    shifts: [56, '6d6653cacf00e82616abbe6e11c602821f3c9694e64aaf5c6908a94d32a0caec'],
    traces: [152, 'b3cf4e6d8ba7db1aa72093ad4ab831bb6f68063a048c7139227fcd3c7e4c781c'],
    passages: [152, '347dbd4c2ca67df2729a12a99e32a4f6d90d2053dd83c6c806e697a15fd322c0'],
  },
  '1.0.0-alpha.33': {
    catalog: 'd5cf7abacb6da865548f72b1ad9a1e9dbfc905ac373b46ab7bdb786a36b45b8a',
    registry: '925ec779b670ed7bdeb21abdffbf9ca63379eee408abc34683e6f863b6de9eba',
    sills,
    shifts: [34, '711a9bc8467a4453487175235d230b91c406c89c27b6516f636b756745d5ec01'],
    traces: [123, 'd78cde7095adaa65b7eff54142ee6d0fba6b45e64627e6df7a2f009fd19aa1a5'],
    passages: [123, '3432e9933109fcf2e6a3f6c63e33d0f8f7bc6d47336b268a49774d2e735ba830'],
  },
  '1.0.0-alpha.29': {
    registry: 'edce1dbd2cf6cecd7d659202d145a5ca5dd2d7e5d8d27c8a7c82af110619c7a5',
    shifts: [24, '93160711cb34750e6015c7cb34dcb33a0e70cbea4bacf6cae2c03cb82c15cc51'],
    traces: [45, 'cb764f492fce943187ae892e85de4347111bab15917b94533ee4e6323e998579'],
    passages: [45, 'f415a7143d28e22ff79372b8736504a6282e376a3ad0facb962069205336f13a'],
  },
  '1.0.0-alpha.30': {
    registry: 'f019175eb683d07278c0247c77706bb8bdefa97c6d0a2f83526a27107c9ce083',
    shifts: [26, '7b22053c26c5d3eff9764d548c00a78cd1bd8fd69f0d1f4e153980b70f68a830'],
    traces: [69, '8633d2529a1f29599d7c84456da70cca7b4b896589d14d522e7bb86d06143bf0'],
    passages: [69, 'da8a5a84de068f4c6f27aee7bdc5181bd0989e7e02637e8908d5fc5ced443d10'],
  },
  '1.0.0-alpha.32': {
    catalog: 'd5cf7abacb6da865548f72b1ad9a1e9dbfc905ac373b46ab7bdb786a36b45b8a',
    registry: 'b06894ae30e45cbd3ab403803fdb5f0be47c0d48ed5158316cb422066648562d',
    shifts: [26, '7b22053c26c5d3eff9764d548c00a78cd1bd8fd69f0d1f4e153980b70f68a830'],
    traces: [106, '08bdba4fab6f6cde5d1362d46199f3b6ca4a33cd3966f5d869350b04780871c4'],
    passages: [106, '426d4b4fcc97f21147d9ef4ae572aab11644a8aa5b2544d1b9941876cb942e90'],
  },
  '1.0.0-alpha.31': {
    catalog: 'd5cf7abacb6da865548f72b1ad9a1e9dbfc905ac373b46ab7bdb786a36b45b8a',
    registry: '8298f6e559eda5c2297f7b353b1c1c5666b42951e4e6c54f590a0d6346be7919',
    shifts: [26, '7b22053c26c5d3eff9764d548c00a78cd1bd8fd69f0d1f4e153980b70f68a830'],
    traces: [81, 'b7ddb6cb295c2faf3b6b91d8cb89e61d440379f8e514a482ac2f933d1db951f8'],
    passages: [81, 'e7adcbec863fbb38e3e775063ea3b887380e5480ca49bd5fc4fca1e00b936b3b'],
  },
};

export async function checkRegistration(edition) {
  const review = measurements[edition.version.programVersion];
  assert(review, 'missing passage review');
  const resources = {...approved, catalog: review.catalog ?? approved.catalog, 'grace-walks': review.registry};
  if (hasMixedRoutes(edition.version.programVersion, 62)) {
    assert(review.guide && review.catalog, 'Missing grace name measurements');
    resources['player-guide'] = review.guide;
  }
  for (const [name, expected] of Object.entries(resources)) {
    assert.equal(await digest(await edition.resource(name)), expected, name);
  }
  return review;
}

// Check new labels before restoring legacy coordinates and notes for the original catalog review.
// 先核对新名称，再复原旧坐标和目录说明，沿用原有的目录审查。
export function originalPositions(current, original, review, guide) {
  const rows = guide ? originalNames(current.graces, original.graces, guide) : current.graces;
  const notes = new Map(review.rows.map(({id, name, area, ...note}) => [id, note]));
  const positions = new Map(original.graces.map(row => [row.id, row.position]));
  const sites = new Map(original.sources.flatMap(s => s.sites.map(row => [row.siteId, row.position])));
  const graces = rows.map(({note, ...row}) => {
    const saved = notes.get(row.id);
    return {...row, position: positions.get(row.id), ...(saved && {note: saved})};
  });
  const sources = current.sources.map(source => ({...source, sites: source.sites.map(row =>
    ({...row, position: sites.get(row.siteId)}))}));
  return {...current, graces, sources};
}

// An outdoor tile and its parent map share a coordinate system. Retain the full tile in the proof.
// 室外地块与所属大地图共用坐标系。接缝凭证保留完整地块编号。
const frame = tile => tile.replace(/^(m6[01])_\d\d_\d\d_\d\d$/, '$1');

// Pin the ordered batch of trace digests and support floors. The public checks store no private survey.
// 按编号核对整批轨迹摘要、支撑面和换层动作。公开检测仓只保存核准摘要。
export async function measuredPassages(edition, originals, previous) {
  const review = await checkRegistration(edition);
  const book = await edition.registry('grace-walks');
  const records = [], changes = [], passages = [];
  for (const id of Object.keys(book.routes).sort()) {
    if (originals.has(id) || previous.has(id)) continue;
    const [from, to, meters, relief] = book.routes[id];
    const walk = await edition.route(id, from);
    const proof = await edition.connection(id, from);
    const floors = proof.parts.map(p => p.floor);
    const bank = review.banks?.get(id);
    if (bank) {
      assert.deepEqual(floors, ['m12_01_00_00', 'm12_01_00_00'], id);
      assert.equal(proof.links.length, 1, id);
    }
    // A reversible ledge only permits a return across that link, even on a one-way descent.
    // 单向下行路线中，石沿的折返许可只适用于这一步。
    const ledges = [review.roof, review.pit, ...(review.crags ?? [])].find(link => link?.[0] === id)?.slice(1) ?? [];
    const links = proof.links.map(({kind, rise, offsetY = 0, forward, reverse, meters}, i) => {
      const both = Boolean(bank) || ledges.includes(i);
      assert(forward === true && reverse === both && meters === 0, id);
      if (both) assert.equal(kind, 'native_transfer', id);
      assert(Math.abs(Math.round(rise * 10000) / 10000 - rise) < 1e-9, id);
      return [kind, String(Math.round(rise * 10000)), offsetY];
    });
    records.push([id, proof.digest, floors, links]);
    const parts = walk.parts.map(({points}, i) =>
      [floors[i], points.length, walk.guide.steps.filter(step => step[0] === i).length]);
    // Infer each translation from the two landings, then compare the batch with the native transforms.
    // 用入口两侧的落脚点推算坐标平移量，再与原始场景变换表逐批核对。
    const spans = [];
    const offsets = proof.links.map(({kind, offsetY = 0}, index) => {
      const a = frame(floors[index]), b = frame(floors[index + 1]);
      if (a === b || !['map_edge', 'stone_steps'].includes(kind)) return null;
      const end = walk.parts[index].points.at(-1), start = walk.parts[index + 1].points[0];
      // A measured threshold separates the two landings. Pin its signed span in tenths of a millimetre.
      // 门槛两侧的站位有间距。按万分之一米核对每个方向的有符号位移。
      const sill = review.sills?.find(s => (s.route === undefined || s.route === id)
        && ((s.room === a && s.field === b) || (s.room === b && s.field === a)));
      if (sill) {
        const sign = sill.room === a ? 1 : -1;
        const shift = sill.shift.map(value => value === 0 ? 0 : sign * value);
        const span = sign === 1 && sill.exitSpan ? sill.exitSpan : sill.span;
        spans[index] = span.map(value => value === 0 ? 0 : sign * value);
        changes.push([id, index, ...shift]);
        return shift;
      }
      // Tile seams use a whole-metre grid. Scene transforms can retain millimetres.
      // 地块接缝采用整米网格，场景变换可以精确到毫米。
      const shift = start.map((n, axis) => {
        if (axis === 1) return offsetY;
        const delta = n - end[axis];
        const grid = Math.round(delta);
        return Math.abs(delta - grid) < .1 ? grid : Math.round(delta * 1000) / 1000;
      });
      changes.push([id, index, ...shift]);
      return shift;
    });
    // A fog gate can sit inside one frame. Compare the frame flag and signed displacements
    // with the survey at its original precision before admitting a passage.
    // 雾门两侧可以共用坐标系。按原测量精度核对跨图标志和各轴位移后，才接纳这组通道。
    const crossMap = walk.receipt.crossMap === true;
    const moves = [];
    for (const [i, {kind}] of proof.links.entries()) {
      if (!bank && !ledges.includes(i) && !review.jumps?.has(id) && !['ladder', 'encounter_gate', 'switch_door', 'event_lift', 'stone_steps'].includes(kind)) continue;
      const end = walk.parts[i].points.at(-1), start = walk.parts[i + 1].points[0];
      moves.push([i, ...start.map((n, axis) => Math.round((n - end[axis]) * 10000))]);
    }
    passages.push([id, crossMap, moves]);
    previous.set(id, {from, to, meters, relief, parts, floors, links: proof.links, offsets, spans, crossMap, bank, sha256: proof.digest});
  }
  for (const [key, actual] of [['shifts', changes], ['traces', records], ['passages', passages]]) {
    const [count, hash] = review[key];
    assert.equal(actual.length, count, key);
    assert.equal(await digest(Buffer.from(JSON.stringify(actual))), hash, key);
  }
  return previous;
}
