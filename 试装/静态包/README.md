# 玩家目录的任务后果复核

## 盖尔坑道正门

检查器会依次核对洞口两侧的站位、守兵身后的木台和井壁上的岩台。进入坑道后，玩家可以沿前两处石沿折返，但跳入竖井后就无法原路返回。正门和后门共用同一张坑道地图，所以只对正门下行路线核对洞口两端约 5.4 米的间隔。从盖尔要塞北方出发到井底的步行距离为 352 米，高差为 45 米。最后两跳分别下降约 12.9 米和 10.6 米。

临时确认联机雾墙消失后，玩家才能沿这条路线下井。如果正门有雾墙，检查器会核对已开后门的绕行路线。两处都无法通过时，页面会保留腐败旁露台附近的分段指引。

## 雷亚卢卡利亚结晶坑道

从东门桥的桥柱往返结晶坑道时，检查器会逐点核对湖岸的 8 处落脚点和洞口两侧的坐标。进洞时向东跳约 3.5 米，出洞时要先向东挪半步再向西跳约 3.6 米。玩家在井口须等平台停稳后再跳上升降机。每程的步行距离为 489 米，升降机的行程只计入沿途高差。

玩家每次出发前须确认漫步灵庙已向北走开，并且洞口的联机雾墙已经消失。如果缺少任意一项确认，页面会保留分段走法，并提示玩家核对通行条件。

## 王城水井

从大道旁露台走到龙翼下方的井沿时，玩家会沿实线越过矮墙和屋顶。检查器会核对起跳前的街道、七次跳跃以及最后一跳前移向井边的落脚点。如果岔路越过原有街道的最后一个共用锚点，或规划器允许玩家从井沿原路跳回，验收就会失败。文字指引须依次写明下井的两架梯子和两道门，并保留王城尚未化灰的条件。

## 大教堂正门

玛努斯·美特大教堂的正门可从赐福一侧推开。检查器会核对三条取物路线经过门外和门内的顺序、两侧的地面锚点和原始步行凭据。检查器会逐条比对共用岔路索引，确认只有从堂内跨出正门的那一步要求本周目的开门记录。如果路线交换了锚点、跳过出门检查或要求先开门才能进门，验收就会失败。

## 劳弗古遗迹下层的同址场景

下层水域的 27 处取物点各有两份场景记录。检查器会逐对核对物品出处和位置，然后按场景分别核对落地锚点、轨迹和岔路索引。如果某段步道跨过传送门，或者借用了另一个场景的岔路，验收就会失败。统计玩家可到达的地点时，同一位置的两份记录只计一次。

## 宁姆格福的单向跳落

地坑旁的 16 条取物路线共用一段已核实的来路。检查器会先沿原步道往返，逐一比对共用路段的 17 个坐标和地面锚点。如果原步道变成单向或新增了通行条件，检查器就会拒绝沿用这段路。玩家从岩沿跳下约 10.6 米后可以沿下层步道往返，所以检查器会逐条核对下层岔口，并拦截原路跳回崖顶的行程。

亚基尔湖北方和习战者的破屋共有 6 条向下跳的取物路线。检查器会核对每条路线的起跳位置、方向、落脚点和提示，再从下层逐段回放返程。如果路线能沿原路跳回崖顶，验收就会失败。

从雾林边缘出发的 30 条路线都要跳到低约 13 米的岩台上。两期地形资料中各有 15 条路线。因为岩沿的位置相同，检查器会按每条路线所属的地形逐一核对起跳点和落脚点编号。检查器也会回放下层步道的往返路线，并拒绝从岩台向上跳回赐福的走法。

[中层步行检查](中层步行.mjs)会核对 126 处赐福附近的 346 组步道。部分物品可以在同一位置取得，所以这 2,022 处取物地点共用 1,905 个站位。玩家只能在已核实的步道上规划行程。

## 瑟利亚隐藏洞窟的下层通道

瑟利亚隐藏洞窟的 40 处取物地点分布在 11 组步道上。玩家在同一组内可以往返。攻略里提到的两面幻影墙都在通往这些步道的路上。检查器会核对两面墙各自的入口和出口，确认玩家从最后一处落脚点出发时不会穿过任何一面墙。如果行程需要从赐福走到下层，就会超出这批步道的范围。

## 贝瑞特监牢的楼梯

检查器会逐条核对贝瑞特监牢下层 15 处取物点的楼梯、落脚位置和提示。玩家只有确认第一处楼梯完好后才能从上层出发。验收会拒绝从断口反向上楼的路线，也会确认玩家能在下层双向步行。

检查器会核对 262 组局部步道的地面锚点、取物出处和岔路编号，并按两个方向重放每条路线的最后一段。每组至少要有两处不同的落脚位置。只要混入其他场景的岔路或未经登记的门禁，验收就会失败。

## 地形轮廓与赐福位置

如果地形索引包含入口预览，检查器会逐一核对场景名和入口两端的坐标、高度与地块范围。重复登记的入口会导致检查失败。

从程序版本 `1.0.0-alpha.55` 起，完整回读必须通过地形核验。检查器先按独立留存的内容摘要核对 `terrain/index`，再用程序的资源读取器打开索引中列出的每一份地形文件。索引缺项、文件损坏、解压后的摘要不符或包内多出无来源的地形文件都会使验收失败。

本版 832 个场景共用 788 份地形文件。检查器只解压每份文件一次，然后逐个场景核对地图原点、地形范围、每隔 12 米划分的高度层、多边形闭合情况和等高线。检查器会逐条核对室外和地底的等高线高度，并检查每层采样网格的坐标、尺寸、编码和高度范围。地形索引必须包含玩家地图上全部 419 处有坐标的赐福。检查器会按裁切后的底图复算赐福位置，再检查坐标和高度是否落在对应场景内。回读结果中的 `projection.terrain` 记录索引摘要及三项数量。

## 赐福间步行

从留水洞窟出洞后，玩家可以步行前往拉斯卡废墟或利耶尼亚大道（南方）。检查器会核对四次跳跃、两段沿岩壁行走的落脚点、洞口两侧的地面坐标和出洞后的转向。入洞方向须保留各自的下落轨迹。

留水洞窟的 53 条取物路线中有 26 条经过同一处岩台，另有 19 条需要助跑跳过裂缝。检查器会逐点核对助跑位置、起跳点和落地位置，并验证其中 6 处蝙蝠伏击区的触发条件、站位和提示。移送罪人之路的 105 条取物路线中有 4 条经过断崖西侧的平岩。检查器会核对平岩两侧的跳跃方向，并逐条检查这两组路线的返程许可。

从腐败病教堂出发的 14 条取物路线会经过瑟利亚关卡的上层拱廊。检查器会比对两侧原有的地形点和路口编号，核对拱廊的 22 个测点，确认中间 20 个测点都没有登记为路口。检查器还会沿三维折线重算距离，并核对两侧坡道上的往返指引。

祖灵森林的八条取物路线共用一处石梁。检查器会逐条比对上下两侧的地形、落脚点和跳跃方向，并核对中间石梁的位置。若路线省略了中间的落脚点，返程就会变成一次越过整段高差的跳跃，检查器会拒绝这条路线。

幽影亚坛（西方）的 75 条取物路线涉及 41 个位置。检查器会按地形记录逐一核对九条踏石路线，并检查其余 66 条路线在何处转向踏石。若同一地点的两份地形记录混用了对方的落脚点，检查就会失败。

从高架桥的小塔到劳弗古遗迹（东方）的步行路线长 861 米。检查器会核对 37 步中的落点，尤其是连续跳落时经过的斜石面。返程须保留召唤灵马的条件和两道石门的开启记录。

塔之镇的 30 个取物地点共用 29 条井底路线。检查器会核对铁门两侧的站位及通行方向。玩家在毒沼内转往另一处取物点时，只有穿过铁门的行程才会检查开门条件。

劳弗古遗迹的断桥只允许从东方跳向西方。从西方出发时，检查器会单独核对通往断桥下层的 376 米实线及终点，防止误报上桥路线。检查器会核对上层石桥右侧的起跳点、低约 12 米的落脚处和后续沿桥向西南的走法。如果同方向的文字指引或两段旧轨迹仍留在资源包中，验收就会失败。

Program `1.0.0-alpha.105` uses authoring tools `1.0.0-alpha.103`. The reader checks 429 walking passages and 216 written directions. It verifies 287 references to measured tracks, including 110 pickup junctions. It checks 69 consecutive turns, including the passage from Avenue Balcony through Underground Roadside to Lower Capital Church. It also verifies the route and connection digests for 94 independent approach tracks, including two previews that end at the Divine Bridge waygate.

The return from Haligtree Promenade to Haligtree Town requires defeating Loretta. The nine steps include waiting for invasion fog to clear and boarding the shortcut lift from the lower landing on first use. The reader checks both landings, the 66-metre ascent and the exit to the west. The lift contributes to the 72-metre elevation range but adds nothing to the 197 metres on foot.

The Cerulean Coast route to Cerulean Coast West covers 583 metres on foot. The reader checks all three jumps, including the southwest takeoff and the 4.4-metre descent. The return uses two markers on separate item routes.

The reader measures elevation across all 2,979 grace routes, including 73 crater alternatives. It subtracts the accumulated map offsets from the points shown to players and rounds the difference between the highest and lowest points once. It checks the result against both the guide and the registry. The `relief` summary reports the total, the number of crater alternatives and the 175 corrections. The review pins each corrected route and its old and new values.

The walk from Dragon Temple Lift to Dragon Temple Rooftop covers 334 metres in 26 steps. Players must end multiplayer and use two Stonesword Keys to break the seal on the altar side. The 49-metre lift descent contributes to the 91-metre elevation range. Walking distance excludes lift travel. The reader checks the eight landings beyond the corridor and rejects a reverse route up the drops. The guide must identify the route as a terrain estimate.

The return from the Finger Ruins of Rhia to Cerulean Coast Cross covers 901 metres in 40 steps, with a 61-metre elevation range. The reader checks each jump, the pause on the upper ledge and the path around the right side of the rock. The guide must label the landings as terrain estimates. The old written direction and its map link must be absent. Both pickup routes retain their original starting points and distances. The 907-metre outward route has its own record.

The return from the Church of Dragon Communion to Coastal Cave covers 483 metres in 28 steps. The reader checks both arena gates, the warning against using the return portal and the intermediate landings on both sets of rock steps. Leaving the Cave of the Forlorn requires the seal to be open and multiplayer to have ended. The 478-metre route has 20 steps. The reader checks the two jumps up the ice ledges and uses one vertical reference across each cave entrance. The full elevation ranges are 56 metres for Coastal Cave and 18 metres for the Cave of the Forlorn.

The return from Giant-Conquering Hero’s Grave to Giants’ Gravepost requires an open door, an active lift and Torrent’s double jump. The reader checks the eastbound crossing and the detour to the snowy ledge above the one-way drop. This section remains a written direction between two measured tracks.

Starting with program `1.0.0-alpha.80`, the full reader compares every walk ending at a grace with each onward walk or pickup available on the same terrain. The reader uses the first and last three-dimensional points of the drawn tracks. A gap greater than 0.10 metres fails the check. When both tracks specify a map frame, the layer and origin must agree. The counts in `junctions.walks` and `junctions.pickups` include authorised returns and crater variants. Approach-only fragments are excluded.

The Ainsel return covers 292 metres in 16 steps. It starts with a one-way jump to the riverbed and uses the west lever to call the lift from below. The 754-metre exit from Highroad Cave has 31 steps. The reader checks the takeoff and landing on each side of the threshold, the multiplayer fog warning and the southward turn after landing on the riverbank.

The two East Capital Ramparts share a name. The reader checks both directions of the Ashen Capital lift and the turn where the corridor meets the measured track. Five pickups start in the Forbidden Lands and end in the Ashen Capital. The reader follows both lifts to verify the destination floor. It also checks the return through the north gate of Tree-Worship Sanctum and the mounted jump toward Moorth Ruins.

Returning from the Forge of the Giants through the arena requires defeating the Fire Giant. Both return guides must describe the two landings down to the chain and identify them as terrain estimates. The longer route must also retain the northern chain endpoint. The public readback checks both ends of every new direction, including the return through the caves and the climb into Redmane Castle and the separate drop past its northwest tower. It checks the Storehouse lever against the Pearldrake Talisman +3 pickup and verifies which crossings remain available once the specimens rise. It also checks the third-floor location, the lever requirement and the pickup directions. All other featured guides must match the archive byte for byte.

程序包 `1.0.0-alpha.105` 配套使用制作工具 `1.0.0-alpha.103`。完整回读会核对 429 个实线路段、216 个方向的文字指引和 287 处实线引用。检查器也会核对 69 处连续转弯，其中一处从大道旁露台经地底大道旁通往王城底层教堂。检查器会校验 94 段独立轨迹（含神授桥传送门前的两条预览路线）及其通行凭据，并核对 110 处允许转向取物的接点。

从日荫城城墙出发时，检查器会核对玩家跳下东南缺口、穿过毒沼再走到近黄金树的山丘的路线。缺口有 4.6 米落差，入城方向仍按原来的分段指引验收。

圣树城大舞台与祈祷室之间的往返行程各有 13 步。检查器会逐向核对罗蕾塔战场、梯子和升降机两端的站位。

玩家须先击败罗蕾塔，才能从圣树城大舞台返回圣树镇。全程共 9 步，手册会提醒玩家等入侵结束、雾墙消失后再走。首次启用捷径升降机时，玩家要从下层登上平台。检查器会核对两端的站位、上行方向和上站西侧的出口。升降机上行约 66 米，这段高度计入全程 72 米的高差，不计入 197 米的步行距离。

从青蓝海岸往西走到青蓝海岸西边，全程步行 583 米。检查器会核对三次短跳的起跳点和落脚点，包括首次向西南跳上岩脊，以及从岩脊向西跳下约 4.4 米的落点。返程沿用两条取物路线上的路标。

检查器会复算全部 2,979 条赐福路线的高差，其中包括陨石坑出现后的 73 条替代路线。每次换图时，检查器都会累计两张地图的高度原点差，再从后续实线路点的高度中扣除累计值。检查器会把全程最高点与最低点的差值取整到米，再与手册和登记表核对。回读结果中的 `relief` 列出路线总数、替代路线数和修正数。检查器会按编号核对 175 条路线修正前后的高差。

从龙教堂（升降机前）到龙教堂（屋顶）的步行路线全长 334 米，共 26 步。玩家须先结束多人联机，并从祭坛一侧用两把石剑钥匙解除封印。升降机下行的 49 米计入全程 91 米的高差，不计入步行距离。检查器会核对走廊断口到屋顶的八处落脚点。途中有两处只能向下跳，若登记了原路返回的走法，验收就会失败。手册须注明路线按地形推算，尚未实走。

从利亚指头遗迹返回青蓝海岸的十字记号全长 901 米，共 40 步，全程高差约 61 米。检查器会核对两次跳跃的起落点、上层岩沿的原地转向和凸石右侧的绕行路线。手册须注明起落点按地形推算，尚未实走。旧文字指引和对应的地图连线须一并移除。原先借用的两条取物路线要保留各自的起点和距离。全长 907 米的去程有独立的路线记录。

从龙飨教堂返回海岸洞窟的路线全长 483 米，共 28 步。检查器会核对亚人首领战场的两道门、经过返回点时避免传送的提示，以及两处岩阶的中间落脚点。玩家从安身洞窟返回化圣雪原（深处）前，须先用两把石剑钥匙解除洞口封印，并结束多人联机。这段路全长 478 米，共 20 步。检查器会依次核对冰洞内两次跳跃的落点。

检查器将洞内外的高度换算到同一坐标系后，再计算全程最高点和最低点之间的高差。海岸洞窟和安身洞窟两条返程的高差分别为 56 米和 18 米。

从巨人战争的英雄墓地返回巨人墓碑前，玩家须先确认墓门已打开、升降机已启用，并且能骑灵马二段跳。检查器会核对文字指引中向东跨越裂谷的方向和雪坡上的落点。返程要从单向落差上方绕回实线。

从程序版本 `1.0.0-alpha.80` 起，检查器会逐一核对每处赐福的实线接缝。每条到达赐福的实线都要与同一地形状态下从这里出发的赐福间路线和取物路线接合。检查器按实际绘出的三维坐标计算上一段终点与下一段起点之间的距离。距离超过 0.10 米就会导致验收失败。如果两段都标明了地图坐标系，位面和原点也必须一致。

在谒见之路，检查器允许两条经复核的取物路线沿用从拉卡德战场到达时的落脚点。检查器会核对修正前后的起点坐标，其余点必须与原始轨迹完全一致。

回读结果中的 `junctions.walks` 和 `junctions.pickups` 分别记录接往赐福和取物点的接缝数量。检查范围包括允许反走的路线和陨石坑出现后的替代路线。只用于衔接文字指引的短实线不能单独规划，因此不计入这两项。

从安瑟尔河下游返回水门的路线全长 292 米，共 16 步。玩家要先从岩沿单向跳下河床，到达升降机下层后可以用西侧的拉杆召梯。大道下的洞窟出洞路线全长 754 米，共 31 步。检查器会核对洞口门槛两侧的起跳点和落脚点、联机雾墙提示以及落到河岸后向南走约 2 米再转向东南的指引。

王城化灰前后都有名为「王城东边城墙」的赐福，所以检查器按编号区分两处入口。前往灰城时，玩家可以用西侧拉杆召梯。返程要用上层的东侧拉杆。检查器会分别核对乘梯方向和走廊拐角的位置，并校验灰城一端约 121 米的实线。五处取物点的路线都从禁域出发，经过两部升降机后才进入灰城。检查器会逐一核对物品、领取地点、乘梯顺序和最后一段所属的地图。

从幽影树的树脚返回礼树教堂时，玩家须先连续打倒三次幽影树的化身。检查器会核对战场解封条件和穿过教堂北门时两侧的落脚点。从程序版本 1.0.0-alpha.120 起，检查器会核对从远望幽影树的十字记号到穆斯废墟的 667 米步道。玩家要在东崖下马，沿着两根石柱分三次跳到斜坡。检查器会逐一核对起跳点和三处落脚点，并确认手册提示玩家每次落地都要停稳，直接跳到崖底可能摔死。返回山顶须先解封灵魂气流，再骑灵马上山。复验旧版时，检查器会核对原有的骑马跳落路线和封印提示。

取物接点必须保留原有通行条件。检查器会核对保藏库六楼的机关与珍珠龙徽护符＋３领取记录的对应关系，防止升起标本后继续推荐从一楼经标本上四楼的旧路。检查器也会核对护符的三楼地名、机关条件和拾取提示。检查器会逐一核对保藏库内区通往七楼的落点，并核实巨人墓碑西侧的灵马二段跳要求和前往巨人火焰大锅的战场条件。直达大锅的指引必须保留战场两侧的落脚点和击杀条件。从大锅返回时，玩家要经两处落脚点逐级落到锁链上。两条返程指引都必须注明落点按地形推算，尚未实走。继续前往火焰大锅下方时，指引必须标明跳回北侧锁链的位置。其他精选指引必须与存档逐字节一致。检查器会核对洞窟出入口的通行条件，并检查红狮子城的入城指引有没有被误用于返程。

The Storehouse descent uses the outer gallery. The check pins the turn around the low obstacle, the jump bearing, the rightward correction in midair and the landing on the curved third-floor gallery. The lever still controls the climb, the passage to the Dark Chamber Entrance and the Pearldrake Talisman +3 pickup.

从保藏库四楼下到一楼时，玩家可以绕行外廊。检查器会核对绕过矮障碍时的转弯位置、起跳方向、空中向右转的提示和三楼弧形回廊上的落点。上楼、前往暗室门前和领取珍珠龙徽护符＋３时，检查器都会核对升降机关的状态。

The 326-metre walk from Drainage Channel to Elphael Inner Wall stays below Loretta’s arena. The check verifies the five-metre climb, the westward jump and the warning about scarlet rot. It also checks that the return journey follows separate directions and that crossing the arena in either direction requires defeating Loretta.

从排水通道到艾布雷菲尔城墙内部的步行路线全长 326 米。玩家沿短梯爬高约 5 米，随后沿树根上坡，向西跳约 4.2 米，到达低约 6.2 米的腐败池东岸。检查器会核对两处动作的方向、落脚点和猩红腐败提示。玩家无法从岸边原路跳回树根，所以返程要按另一条指引走。这段路全程位于罗蕾塔战场下方。玩家从任一方向经过战场时都须先击败罗蕾塔。

The northbound walk turns at the overlap of two roots. The return from Across the Roots takes a lower root to the southwest. The check verifies each intermediate foothold and both jump bearings in each direction.

从无名永恒之城前往树根前路时，玩家要在两条粗根交叠处转向正北。返程要先往西南跳到较低的树根上。检查器会逐一核对往返路线的中间落脚点和每次跳跃的方向。


检查器会按经过各段的顺序核对直达指引的通行条件，并将重复条件合并。例如，从驱暗地下墓地经荒废墓地前往林中兽径时，直达指引必须保留单向落差、击败约里、解除南门雾墙和林内禁骑的提示。返回荒废墓地的指引不能带玩家逆行穿过驱暗地下墓地。检查器也会核对蝎河地下墓地出洞时的乘梯方向，以及海岸洞窟两条返程中连续两跳的落脚点。

从格密尔火山第九休息站前往移送罪人之路时，玩家会在岔路先向西北上坡，再转向南下坡。检查器会核对岔路的接线位置和坡向，并检查密道返程的符节要求及王城下井的开门顺序。

从塔之镇的舞台前方返回民宅小祭坛时，玩家要先跳下瓦顶，再助跑跳上西侧屋檐，最后沿梯子下行。[玩家内容检查](玩家内容.mjs)会按返程顺序逐次核对起跳点、落脚点和高差。

从罪人桥前往丰饶森林时，玩家要先结束多人联机。检查器会核对窄岩台的位置和分两次跳下的提示，防止行程引导玩家从崖顶直接跳到岩坡。

史东薇尔断崖与正门之间有一处无法直接爬回的落差。检查器会检查路线是否误导玩家沿断崖直接返回正门，并核对通往城墙塔的两段轨迹及生锈钥匙的提示。

复验旧版时可以查阅[历史步行验收样例](历史步行验收.md)。

检查会逐项对照原始步行目录。带通行条件表的版本必须匹配已复核的封印、地形与返程摘要。[步行可达率](../../数据检查/赐福间步行/可达率.md)会从实际出发点检查多段接续、单向通行和领取点。

程序版本 `1.0.0-alpha.25` 的检查会核对参考地点表的独立摘要，并逐条查找完整包中方向相同、无前置条件的连接。传送资格检查沿用完整包里的规则与赐福编号，在出发和到达名单中都排除无坐标记录和灰城神授桥。

程序版本 `1.0.0-alpha.26` 的复核表增加了有方向的分段指引和跨场景轨迹。检查程序会核对每个换段动作的方向、两侧定位和步行距离，再逐条回读原有路线。新增路线必须与核准的起点、终点和内容摘要一致。比如从马卡尔前往弃置棺材时，升降机的 125 米高差不计入步行距离。

程序版本 `1.0.0-alpha.27` 与制作工具 `1.0.0-alpha.26` 配套使用。复核表保留马卡尔的原路，并为卡利亚城寨、诺克史黛拉和沸滚河新增 8 条有方向的路线。此前的参考地点表删去了与新增路线重合的 4 对起终点和 5 条分段指引，该版有 203 对起终点和 134 条分段指引。校验旧版时，检查程序会按版本选用原来的复核表和摘要。

[玩家内容检查](玩家内容.mjs)会根据完整包的赐福位置检查起终点，按顺序逐段核对折线、指引和换段位置。升降机两端即使在同一个场景也要分段。检查程序会核对上下行的高差符号，并检查地图交界处两段路的水平间距。检查器先将各段步行距离取整再求和。换图时，检查器会先把两端的高度换算到同一坐标系，再按全程最高点和最低点复算高差。返程单独核验，只有正向轨迹时不会自动生成反向连接。

测试仓只保存路线编号、分段测量值和内容摘要。复核者应从已审定的原始轨迹调用制包工具的 `player_trace` 和 `canonical_bytes`，再计算玩家轨迹的摘要。经浏览器读取后重新写入会把 `62.0` 写成 `62`，这会改变待核对的字节。完整回读会检查每个已核准的编号都出现在路线索引中，并拒绝用新增轨迹覆盖旧路线。

## 取物路线的地面衔接

检查器会逐条核对诺克隆碎石堆附近的八条往返路线。起跳点和落脚点都必须与复测记录一致。检查器也会核对同一赐福下 114 条取物路线的岔路索引，确保通往仿身泪滴战场的出口保留原来的通行方向和战斗条件。

在讨论室、望影露台、深紫花园和花蕾教堂附近，167 条取物路线经过战场入口。检查器会按原始地面站位核对门槛的两端，确认两个方向都要求玩家先击败这处战场的首领。

青蓝海岸西边有 92 条取物路线改从南侧约 2 米处跨过地块交界。检查器会逐条核对接缝两侧的站位和折返点，按新的步行距离重新计算指引，再比对其他路段与原始轨迹。

学院结晶洞窟等四处的 37 条取物路线可以从五处跨步点返回。检查器按路线编号核对两端坐标、所在楼层和高差。同一处赐福可能通向多个跨步点，所以调换两处站位也会触发错误。

城外战场遗迹和王城城墙前方的 115 条路线共用一处双向跨步点。检查器会逐条核对[王城外围跨步](王城外围跨步.mjs)中的站位。卡罗隐藏墓地的两条路线沿洞底缓坡往返。检查器会复查坡上的 30 段地面，以及从低处接入这两条路线的 278 处绕行记录。

从龙飨大祭坛下到卡罗隐藏墓地的路线约 778 米，共 32 步。检查器会逐段核对两次跳落的起跳点和落脚点、浅滩上的接缝以及联机雾墙提示。返程指引必须注明先结束多人联机，再骑灵马二段跳。若步行图登记了这段返程，检查就会失败。

[管道取物](管道取物.mjs)会核对通往地底大道旁的两个返程入口。下层管道的入口要经过铁门和长梯，梯顶的入口可以直接沿木台走向双扇门。检查器会核对每道门的开启方向、梯子的落脚点和赐福的位置，并逐项比对 109 条辅助路线索引和本区 138 条取物路线的共用路段索引。

[王城外围的 115 条取物路线](王城外围跨步.mjs)经过同一处双向跨步点。检查器会逐条核对原始落差、两处新站位和往返方向。

日荫城内门等三处的 46 条路线可以沿原梯返回。这些路线的去程用梯子避开了原先的落差。检查器会逐条核对返程名单、梯子所在的地面及两端站位，并检查路线中是否有伏击触发点。

从亚坛大道的三叉口到丰饶森林的下山路线长 848 米。检查器会逐一核对四处跳点、落脚位置和下马提示。玩家回到三叉口时会改走原有的上山路线。

从近黄金树的山丘到沸滚河的路线经过威达姆废墟。检查器会分别核对七次跳跃的方向、起跳点和落脚点。日荫城内门附近的一处取物点可以绕到邻近的梯子返回。检查器会核对绕行指向的路线，防止玩家沿原来的落差向上跳。

检查器会逐条核对允许从四处门洞折返的 30 条取物路线。每条路线只允许经过一处门洞，门内外必须在同一张地图上。检查器会比对原始站位和高差，并检查路线编号清单。

检查器按同一份名单核对巡礼教堂和风暴山丘破屋的 175 条取物路线。返程复测覆盖三处岩沿，其中 75 条路线依次经过两处岩沿。回读时必须保留原始落点、地面锚点和每次跳跃的高差。检查器会根据对应版本核对每次跳跃的通行方向。

[取物步行检查](取物步行.mjs)按编号核对每份原始文件、新指引和岔口凭据的摘要，再从原始地面核对出发点与最终站位。程序版本 `1.0.0-alpha.31` 至 `1.0.0-alpha.40` 的复核表涵盖 151 个地点，其中两个地点共用一条路线，所以共核对 150 条路线。检查器要核对其中 101 条重新测量的路线。

程序版本 `1.0.0-alpha.41` 增加了 51 条沿梯子下行的取物路线。它们从日荫城（内门）、黑刀地下墓地、王城底层教堂和地底大道旁出发。检查器会核对梯顶、梯脚和玩家面朝的方向，防止把下梯写成跳落。该版本共核对 202 个地点的 201 条路线，其中 152 条重新测量了坐标。

程序版本 `1.0.0-alpha.42` 新增了 97 条可步行取物的路线。户外路段可以经过文件名以 `n` 或 `q` 开头的地形块。检查器按地形块所属的位面核对每个地面，跨块时也会检查落脚点。新增路线中有 87 条沿用原有梯子和指引，检查器会逐条核对梯子所在的场景、事件登记、升降方向、全部落脚点和提示。另有 10 条路线重新测量了梯子两端的站位。下表列出 `projection.pickups` 中的预期结果。

| 字段 | 预期值 | 检查内容 |
| --- | ---: | --- |
| `sites` | 299 | 地点、物品来源、起点和步行里程须与复核表相符。 |
| `routes` | 298 | 原目录中标为 `recorded` 的路线改为 `walk`，沿用原编号。 |
| `rebuilt` | 162 | 地面衔接处的路线坐标发生变化。 |
| `seams` | 148 | 地块交界允许双向通行，两段路的端点须相距不足 0.1 米。 |
| `ladders` | 148 | 攀爬方向和两端的三维位移须与实测记录相符。 |
| `jumps` | 9 | 落差只能向下通过。地图和逐步指引须同时标出起跳动作。 |

程序版本 `1.0.0-alpha.55` 增加了 82 条从城前镇下到艾拉克河的取物路线。它们在岩沿共用一个起跳点，向东跳下约 11 米后分向 11 处岔口。完整回读会核对每一次跳落的三轴位移、起跳提示和禁止原路跳回的提示。通过检查的路线计入 `projection.pickups.descents`，同时也计入 `jumps`。

[取物岔口检查](取物岔口.mjs)会逐一核对 16 条赐福路线的地面锚点、通行条件和取物路线编号。173 处取物点可以直接接入这些路线，另有 36 处会借用附近支路的末段。检查器会核对每一处借用的支路及行进方向。

玩家可以在艾拉克河洞窟、教区入口、树根旁断崖、排水通道、地底拷问所和龙洞的途中转向，前往 69 处取物点。检查器会逐段比对取物路线与相应通道，核对 14 处岔口的落脚点和楼层。玩家取物后可以原路走回岔口，再向下一个赐福前进。地底拷问所和龙洞的出口都经过战场，检查器会核对各自的胜利条件。

The 493-metre route from Great Waterfall Crest to Deeproot Depths drops about six metres at the western end. The 551-metre return takes the northern roots. The checks compare each takeoff and landing on both routes and reject obsolete return bearings.

从古遗迹（大楼梯）到花蕾教堂（正门口）的步道长 504 米，共 22 步。检查器会核对第 4、7、9 步的起跳点、落脚点、方向、距离和落差。前两跳分别下降约 6 米和 11 米，落地后无法原路跳回。第三跳要先原地起跳，身体升起后再向前推。三处提示都须说明坠落风险和操作时机尚未实测。西侧格栅到升降机下站的落脚点尚未核实，原有升降机提示和通行条件必须保留。

从大瀑布顶端到深根底层要走 493 米。玩家跳过两段树根后，会在西端落到低约 6 米的地面，无法原路跳回。返程经北侧树根绕行 551 米，途中有五处跳跃。检查器会逐一核对往返的起跳点、落脚点和方向，并确认旧的返程文字路标已撤下。自程序版本 1.0.0-alpha.124 起，检查器会核对返程第 12 步和第 18 步的坠落提醒。这两步都须说明助跑距离和起跳时机尚未实测。第一次落差约 10 米，指引也须说明落下后无法原路跳回。

检查器会按地貌核对雾林和城前方的六条单向跳落路线。即使两种地貌沿用了同一个网格名，路线也必须匹配当前地块的测量记录。神殿镇的八条路线可以原路返回，检查器会逐一核对城墙缺口两侧的落脚点。

古铁陨石锻造遗迹的 31 处取物点都要经过第一道闸门。前往其中 19 处时，玩家会在过门后爬上同一架长梯。上层有 9 处熔岩团掉落，检查器会核对每个敌人对应的站位和触发提示。检查器会逐条核对拉杆位置、下落方向和梯子两端的站位。玩家走到闸门另一侧后才能转向其他取物点，以免从门前的小路接入时跳过拉杆。

从校舍内的教室搭乘大水车到北侧墓地后，玩家可以步行前往 23 处取物点。返程时，玩家沿岩台走到水车另一侧，再搭乘上行踏板离开。检查器会逐条核对下行方向、离车步点和通往杜鹃教堂的出口。

从城前镇到艾拉克河洞窟的路线共分 51 步。检查器会核对 6 段步行地面、向东的单向跳落和水潭西侧的 8 次跳跃。上述 82 条取物路线都可以接上前往洞窟的下坡。检查器会比对下层地面锚点及所有路线编号。如果路线接错岩台或允许逆向跳回城前镇，验收就会失败。

检查器会按原始编号核对 5,352 个取物地点和 5,174 条路线。其中 2,680 条路线沿用原轨迹。检查器会核对这些路线的里程、指引和落脚点。调香师的隐藏洞窟有 20 条路线经过同一处岩台。玩家在岩台上只需挪动约 20 厘米，所以程序会在合计步行距离后再按米取整，并在步骤里保留这段提示。检查器会逐条核对 175 条岩沿路线的返程许可，并在 225 条洞窟路线中核对每个动作的通行方向。检查器会对 1,473 条[低处绕行路线](低处绕行.mjs)逐段复算步行距离和沿途高差，并核对原有起终点、两端的岔口和跨越前的站位。其中 113 条路线经过十处已核实往返方向的岩沿。穆斯废墟有 69 条路线共用一块踏石，检查器会逐条核对两侧的地面编号和中间落脚点，以免返程漏掉其中一跳。检查器会按路线编号核对五处岩台的原始跳落记录。习战者的破屋有 46 条路线可以经三处踏石绕过断崖，城墙旁小径的 28 条路线会经两处踏石翻过山脊。检查器会逐跳比对踏石、起落位置和接续步道，并检查原来的断崖是否保留单向限制。另有 96 条路线按两侧地面重新校准接缝，检查器会核对每处站位和原有的方向限制。检查器会按各组清单核对地形改动，共有 419 条路线更改了坐标。移送罪人之路有 61 条取物路线改用实测接缝。另有 12 条火山官邸路线改走客房和隐藏墙，检查器会核对原有起终点、往返步序和步行距离。全表共有 307 处接缝。

石棺大洞的 36 条取物路线从五处已测量的落脚点分出。[出口检查](分支接续.mjs)会核对每处落脚点的地面、可折返的取物支路和前往大洞中段的方向。如果路线要求玩家跳回上方平台，检查就会失败。

玩家从地底拷问所赐福向下跳到第一处斜坡后，可以转往 11 处取物点。检查器会比对起跳位置、落脚地面和每条支路的实际终点。玩家取物后可以走回斜坡，再从塌陷处下到洞底。只有穿过战场前往掳人少女人偶赐福时，路线才会要求玩家确认已击败首领。

高架桥的小塔通往劳弗古遗迹（东方）的路上有一处通向长廊的岔口。检查器会核对 31 条支路在岔口前共用的三次跳落，再逐条比对取物位置和岔口的地面。玩家取物后可以回到岔口继续下行。如果导航要求玩家向上跳回小塔，或借用了另一场景中同一位置的路线，检查就会失败。

检查器会逐一核对 91 条[城墙取物分支](城墙取物.mjs)接入原路的位置，并按[实测跳落清单](实测跳落.mjs)检查共用落点的路线。单向跳落的许可只适用于登记的方向。

史东薇尔城和驿站街遗迹地下室的 50 处取物点分布在 7 条路线上。检查器会核对行程实际穿过的雾门和战场门。若玩家必须从战场一侧推门，返程就必须有本周目的开门记录。

风车村有 28 处取物点共用两条过桥路线。检查器会复核桥面接缝两端的位置和相邻地面，并检查玩家从桥上返回时经过的路口。

[取物步行检查](取物步行.mjs)会核对 392 条升降机返程路线和 440 条含梯子的返程路线。海德要塞在陨坑出现前后各有一份梯子登记。检查器会核对两期的地形和落脚点，同时在恩希斯城检查站保留 15 条返程路线的铁门条件。法姆·亚兹拉与王城的 26 条路线在井口改用原始地面轨迹上的另一处站位。检查器会核对站位所在的轨迹、每段步行距离和返程方向。另有 37 条路线要乘移动平台或借机关起跳。检查器会核对九处出口的落脚点和高度，并验证这些路线只允许按登记方向通行。另有 172 条路线需要核对换乘顺序或乘梯前后的落脚点。尊贵者的英雄墓地有 24 条取物路线经过铁门，其中 13 条在门内分岔，余下 11 条会继续前往断头台。检查器会核对拉杆与铁门的操作顺序，并拒绝在拉杆后的同一站位换路。雾谷地下墓地的 41 条路线共用一处楼梯平台。检查器会比对起跳前后的两段地面和下层大厅的落脚点，核对原有的升降机与梯子，并拒绝反向跳回平台的行程。威达姆地下墓地的 9 条路线都要在长梯后等活动地板升起，验收时会核对石沿和水道的位置，并拒绝反向跳回石沿的行程。

巨人山顶地下墓地有 35 条取物路线经过双轿厢升降机。其中 3 条到达中层，23 条在中层换乘旁边的普通升降机，另外 9 条经下层轿厢直达井底。检查器会逐段比对去程和返程的落脚点、乘梯顺序和高度。玩家在途中换路时，规划器会从墓地内的 42 条取物路线中选取共用岔路。检查器会核对这些岔路的编号和通行方向。

小黄金树地下墓地有 21 条路线共用入口处的升降机，玩家可以从上下两层召回平台。每条路线都须匹配已复核的编号、站位和轨迹摘要。检查器会逐段比对原有方向，只有指定的攀爬和乘梯动作可以补上返程许可。只要沿途有梯子，这趟行程就计入含梯子的路线。比如玩家在摩恩城先乘升降机再攀爬两架梯子，检查器会分别核对三次动作的通行方向。圣树城大舞台附近有 27 条取物路线会穿过战场的雾门。玩家穿门时，无论进出都须先击败罗蕾塔。

程序版本 `1.0.0-alpha.55` 共核对 381 个取物地点和 380 条路线，其中 244 条更改了路线坐标。全程共核对 91 次单向跳落、148 次地块交接和 148 次爬梯。

从移送罪人之路出发的 61 条取物路线共用一处接缝。站位沿原共边南移后，玩家从岩面向北走约 10 米就能向西拐。完整回读会核对两端站位的三维位移，并用地图上的转弯位置复算这段路的长度。如果指引沿用旧站位的 9 米，检查就会失败。

计入这批路线后，复核范围共包括 442 个地点和 441 条路线。其中 305 条路线更改了站位，共有 209 处地块交接。

### 封印坑道与护城河

[护城河步道检查](护城河步道.mjs)会逐条核对 38 条往返路线。检查器从城外幻影树的原记录读取取物位置和领取动作，再沿封印坑道的实测步道复查洞口两侧的地面、方向和高度。其中 6 处采集点的最后一步必须停在原来的采集位置。沿岸步道从坑道内的赐福出发，因此检查器会拒绝把高岸的三处落差拼入返程。

### 青蓝海岸的取物路线

[共用山坡检查](共用山坡.mjs)会逐条核对 138 条步道上的 139 个取物点。检查器按原赐福读取冻结路线，并核对原物品、地点、站位和路线编号。山坡中途如果出现可换路的岔口，或者取物点离开原来的落脚处，验收就会失败。旧链接若指定从艾拉克河下游出发，玩家会先沿已有步道走到青蓝海岸赐福。

## 威达姆地下墓地的石剑钥匙

制作工具从 `1.0.0-alpha.23` 起会在雷对蝎攻略中补上开门标记 `30070570`。[旧路线回放](../../数据检查/利耶尼亚/东门桥的桥柱/旧路线.mjs)和全量回读从同一份清单取得制作版本和地图定位依据。两者都会核对地图事件的内容摘要、雕像和雾门的编号以及两处操作的先后顺序。两处共用开门标记，所以只有第 12 步使用一把钥匙。如果雾门再次收费、标记缺失或误用了威达姆废墟的标记，检查就会失败。

## 公开发行包

复验公开发行包时，请在 `npm run audit:packs --` 之后、首个包路径之前加上 `--public`，并提供完整对照包、目录摘要和全部复核表。读取器会分别检查候选包和对照包的发布范围。公开目录中的 `inputs` 和 `evidence` 字段会导致验收失败。第 39 版起，来源只保留已发布的地点编号，并沿用原顺序。若原始来源还含有未发布地点，`incomplete` 必须为真，旧存档才不会误认剩下的唯一地点。

## 回读命令

新版玩家目录给 47 条物品来源补充了任务后果提示。请从测试仓根目录运行[完整回读](完整回读.mjs)，沿用[玩家精简包](../README.md#玩家精简包)和铃珠复核的参数，并在末尾追加复核表的路径和摘要。

```sh
npm run audit:packs -- "$FIRST" "$SECOND" "$INVENTORY" "$INVENTORY_HASH" "$MANIFEST_HASH" "$CATALOG_HASH" \
  --against "$FULL" "$FULL_HASH" --categories "$TABLE" "$TABLE_HASH" \
  --bell-review "$BEFORE" "$AFTER" "$AUDIT_HASH" --consequences "$FILE" "$HASH"
```

`FILE` 指向数据交接目录中的 `consequences.json`。`HASH` 必须采用复核时独立保存的文件摘要。若直接用待查文件现算摘要，检查器就无法发现复核表被替换。校验旧包时可以省略最后三个参数，此时新增警告或关联物品都会触发目录不一致的错误。

程序版本 `1.0.0-alpha.28` 和制作工具 `1.0.0-alpha.27` 增加了 14 条实测路线和 188 条沿原路折返的行程。复核表保留了 198 条地点连接和 134 条分段指引。连续步行路线的起终点共用所在地图的原点。遇到跨图入口，程序会先将两端换算到同一坐标系，随后检查高度和水平距离。岩台跳跃有独立的起跳与落地记录。

[玩家内容检查](玩家内容.mjs)会将复核表的 `sourceSha256` 与完整包目录中 `inputs['player-sources']` 的值比对，然后逐条核对物品来源。每条警告都要按 `fields` 的顺序引用原文，段落之间只能有一个换行符。例如，`requirements[1]` 指向第二条条件，`flags[0]` 指向 `details.flags` 中的第一条提示。

复核表中的 `related` 按顺序列出关联物品。每个编号都必须能在物品目录中查到，同一来源内不得重复。若列表为空，玩家目录中就要省略 `details.related`。检查器也会逐项核对未列入复核表的来源。原有的 22 条转换提示必须保留，复核表若引用了转换来源，检查就会失败。

[旧路线回放](../../数据检查/利耶尼亚/东门桥的桥柱/旧路线.mjs)与完整回读共用同一套路线检查。对于第 22 版工具生成的路线，检查器会用完整包中的站位坐标与底图像素核对每段路的图层和位置。这样即使玩家包里的两份路线都画错了楼层，检查器也能发现问题。

报告在 `projection` 中记录复核表摘要 `consequenceHash`、来源数 `consequences` 和关联物品引用总数 `relatedItems`。同一件物品被两条来源引用时，引用总数会增加两次。

## 多处领取与大卢恩

程序版本 `1.0.0-alpha.18` 至 `1.0.0-alpha.36` 的完整回读命令必须在上述参数末尾追加 `--shared-grants "$SHARED_TABLE" "$SHARED_HASH"`。文件应指向交接时保存的 `shared-grants.json`，摘要应取自独立核准的记录。更早的版本沿用原命令。检查器会复核完整包中玩家来源的摘要，并比对铃珠复核材料中原始奖励表的摘要。

[共享领取检查](共享领取.mjs)会从旧版目录逐地点读取原有的领取编号。例如，玩家可以在两处找到同一只集物虫。玩家第一次交谈能获得制作笔记，再次交谈才能获得影轮草。如果旧存档把这两份奖励记在一起，程序就要列出两个可选编号供玩家确认，以免把没领过的奖励也填成已领。从程序版 `1.0.0-alpha.24` 开始，检查器逐项核对 332 个旧编号的直接映射和 3 条待确认记录。早期共享领取表有 35 条直接映射和 3 条待确认记录。检查器也会根据原始地点表核对 3,804 组同址场景。每个地点和原有路线都必须保留。

六件大卢恩的领取顺序取自完整包的 `player-sources.items`。检查器会逐件核对击败首领和前往神授塔这两个步骤的来源、动作原文及顺序。玩家目录只能保留步骤中的 `source` 和 `action` 字段。

[成品检查](../../scripts/check_player_bundle.py)会用试装配置中的 `sharedTable`、`sharedHash` 核对完整回读报告中的 `projection.sharedHash` 和 `projection.sharedGrants`。报告按 33 条来源统计出 28 份奖励。同一个旧编号即使在多条来源中出现，也只计一次。

## 赐福说明、起始装备与奖励名称

程序版本 `1.0.0-alpha.19` 至 `1.0.0-alpha.36` 需要交接目录中的赐福说明表和 `reward-names.json`。请按下表选取对应版本的说明表，将路径写入 `GRACE_NOTES`。两个新增参数组必须紧跟共享领取表，并按顺序提供文件路径和独立核准的摘要。

```sh
npm run audit:packs -- "$FIRST" "$SECOND" "$INVENTORY" "$INVENTORY_HASH" "$MANIFEST_HASH" "$CATALOG_HASH" \
  --against "$FULL" "$FULL_HASH" --categories "$TABLE" "$TABLE_HASH" \
  --bell-review "$BEFORE" "$AFTER" "$AUDIT_HASH" --consequences "$FILE" "$HASH" \
  --shared-grants "$SHARED_TABLE" "$SHARED_HASH" \
  --grace-notes "$GRACE_NOTES" "$GRACE_NOTES_HASH" --reward-names "$REWARD_NAMES" "$REWARD_NAMES_HASH"
```

[赐福与装备检查](赐福与装备.mjs)从完整包读取地点、物品及原始奖励。检查器先核实新增字段，再逐项比对原有目录。即使两份成品有相同的改动，未经复核的字段也会触发错误。

| 复核内容 | 试装配置中的路径和摘要 | 完整回读报告中 `projection` 下的字段 |
|---|---|---|
| 赐福说明 | `graceNotesTable`、`graceNotesHash` | `graceNotesHash`、`graceNotes` |
| 装备与奖励名称 | `rewardNamesTable`、`rewardNamesHash` | `rewardNamesHash`、`rewardNames` |

原目录中缺少坐标的 200 处赐福各有一条说明。报告的 `graceNotes` 用 `unplaced`、`layers`、`seeAlso`、`landmarks` 分别记录其中的总数、写明图层的数量、同名链接数和地标数。链接必须指向同一图层中已有坐标的同名赐福。检查器会核对原始坐标，因此给缺少坐标的赐福直接套用同名位置也会报错。

| 程序版本 | 说明表 | 核对范围 |
|---|---|---|
| `1.0.0-alpha.19`、`1.0.0-alpha.20` | `grace-notes.json`（`grace-notes@1`） | 200 处未定位赐福，其中 197 处写明图层，48 处附有链接，9 处注明地标 |
| `1.0.0-alpha.21` 至 `1.0.0-alpha.36` | `grace-notes.v2.json`（`grace-notes@2`） | 200 处未定位赐福，全部写明图层，165 处附有链接，23 处注明地标。报告用 `mapped` 单列另外 22 处已有坐标的地标 |

第一版说明表只允许链接到同一区域。第二版的 165 条链接中有 63 条从大区目录指向同名赐福所在的小区。这些链接只允许出现在 `catalog` 条目中，复核表必须在 `seeAlsoArea` 写明目标地区的完整名称。缺少链接或地区相同时，多写这个字段会触发错误。

检查器会按原编号逐一核对已定位赐福的名称、地区和图层。每条 `mapped` 说明必须写明地标。第二版中同一条说明不得同时提供地标与同名链接。目录中的 `note` 必须与复核表去掉 `id`、`name` 和 `area` 后的字段完全一致。成品检查会从核准表重新计数并核对报告。

起始装备的 90 个栏位按原菜单编号、物品及数量逐项核对。另有 62 条奖励使用了与目录名称不同的物品名，所以要保留相应的英文名。贝纳尔的掉落表第 112903 行对应参数 721100，奖励为聚兽铠甲（轻装）。[反例测试](赐福与装备.test.mjs)覆盖了菜单错位、错误的同名链接和领取提示漏写轻装等情况。
