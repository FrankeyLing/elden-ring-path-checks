# 交界地行路图 · 测试检验

本仓使用已安装的玩家程序和制作命令来核验游戏场景。测试只保存可公开的最小输入、独立预期和运行脚本。真实候选包、角色记录及截图由执行者单独保管。样例中的距离与坐标用于检查读入和操作，不能直接作为游戏攻略。

[版本读取检查](scripts/test_snapshot_identity.md)会用两份荒废废墟候选复验改名、同长改写和并发读取。

[重复实现与调用位置](重复实现.md)按原始脚本列出 17 组能力的输入、输出、调用方与复验入口。

[取物地点之间的步行核验](数据检查/取物地点步行/README.md)会逐位面统计赐福和取物地点之间的有向点对，再从每个互通组中选出最多三个参考点。在各参考点核对去程和返程后，程序会用正式规划器重放组内的往返路线。提供上一版发行包后，检查器会逐组核对旧版可达的起终点，报告失去连接的路段。

[步行可达率](数据检查/赐福间步行/可达率.md)按位面统计赐福间的有向点对，并核对取物末段。检查器会逐项比较不同地形和封印状态下的结果，单列按地标前进和按文字指引换段的行程。[浏览器用例](试装/浏览器/途经地点.mjs)会从马卡尔赐福走到弃置棺材，复核沿途的升降机、换层提示和后续路线，并检查骑马跳跃、城门条件与中途传送。

## 四仓发布同步

玩家从首页继续行程后，浏览器会检查手册中的当前步骤与地图上的高亮标记是否一致。如果完整地名放不下，图标上就必须显示对应的步骤编号。

[发布前和发布后的检查](试装/发布同步.md)会核对四个仓库的提交、程序包、网页和本机压缩包。发布后要用同一份记录核对远端提交，并从正式网站取回每个文件。

## 线上回读

安装同版程序包后，在本仓根目录执行 `npm run audit:live -- "$SITE" "$PACK"`。`SITE` 指向装配好的网站目录，`PACK` 指向与网站一起核验的玩家资料目录。

[线上回读](试装/静态包/线上回读.mjs)从本地启动配置取得站址与清单摘要，再从网站逐个下载页面、脚本、样式和玩家资料。检查程序会核对每个文件的摘要，并检查资料服务是否允许该网页读取响应。部署和回退后都应核对一次，防止缓存仍在提供上一版文件。整张底图下载较慢，所以单个文件达到 1,048,576 字节时，每次尝试的下载时限就从 30 秒延长到 150 秒。

通过[本机启动检查](试装/浏览器/离线启动.md)和线上回读后，运行 `node 试装/浏览器/正式网站.mjs "$FOLDER" "$REPORT"`。`FOLDER` 指向已解压的本机目录，`REPORT` 指向本机启动检查生成的 `results.json`。检查程序从本机包中读取网站地址，再用相同的[操作序列](试装/浏览器/同序.mjs)验证线上搜索结果的顺序、步行和传送路线、附近目标及周目进度。

## 最小场景

请准备 Node.js 22.18 或更新版本，并从程序发行物取得与测试目标匹配的安装包。请按发行记录核对安装包摘要。以下命令中的 `PROGRAM_ARCHIVE` 指向该安装包的绝对路径。请将 `NEW_CACHE` 指向独立的空目录，避免命中同版号的旧安装包。

```sh
npm install --cache "$NEW_CACHE" --no-save --ignore-scripts --no-audit --no-fund --package-lock=false "$PROGRAM_ARCHIVE"
export PROGRAM_HOME="$PWD"
npm test
```

安装器会从指定文件安装 `@elden-ring-path/program`，并按本仓清单安装固定版本的浏览器驱动。各次试装应使用独立目录，因为打包版本与程序版本不符时，正式读取器会立即拒绝打开。

| 目录 | 需要核实的玩家体验 |
|---|---|
| [版本契约](版本契约) | 读取器能否挡住错误版本、访问范围、越界路径及损坏索引。 |
| [场景证据](数据检查/场景证据/) | 逐个查找游戏场景中的路线，核对测量记录、跳跃步骤与领取点。 |
| [首发目录](数据检查/首发目录/README.md) | 固定编号摘要检查删除和同数量错项，逐件对照玩家搜索、地图和书签。 |
| [盖利德的托莉娜剑](数据检查/盖利德/荒废废墟/托莉娜剑) | 没有出发点也可以读地窖攻略。正式规划必须区分封印、石门和开箱。 |
| [同一周目的导入差异](试装/周目接续/) | 两项冲突只问一次。玩家可以逐项查看差异，整批撤销时保留之后又改过的记录。 |
| [白雾已散仍提示钥匙](试装/荒废废墟/) | 在同一个周目中确认开门、复现多余提示、恢复正常显示并撤销开门。 |
| [格密尔的单向落点](数据检查/格密尔/英雄墓地/单向落点) | 跨层必须有动作依据，折返时不能把跳落路段倒放。 |
| [宁姆格福的黄金种子](数据检查/宁姆格福/海德要塞西方/黄金种子) | 两种走法必须指向同一领取地点。朋友打开链接先看原路，个人进度保持不变。 |

## 本地版本切换

请用 Python 3.12 或更新版本创建空环境，装入本地发行目录 `WHEELS` 里的运行包和工具包。命令中的 `CHECK_PYTHON` 指向新环境的解释器，`PROGRAM_DIGEST` 来自受信的程序发行记录。安装器在环境外运行，这样检查程序就能拒绝环境内的任何额外脚本。`RUINS` 是从工具发行物单独取出的 `examples/forsaken-ruins` 目录，包含制作配方、规则、路网及试装配置。`NEW_OUTPUT` 必须指向尚不存在的目录，因为测试会在这里启动两个中断演练。

```sh
python -I -B -m venv --without-pip "$NEW_ENV"
python -I -B -m pip --python "$CHECK_PYTHON" install --no-cache-dir --no-compile --no-index --find-links "$WHEELS" --require-hashes -r requirements.txt
"$CHECK_PYTHON" -I -B -X utf8 scripts/check_packages.py --wheels "$WHEELS" --lock requirements.txt --app . --archive "$PROGRAM_ARCHIVE" --sha256 "$PROGRAM_DIGEST"
"$CHECK_PYTHON" -I -B -X utf8 -m unittest discover -s scripts -p test_packages.py
"$CHECK_PYTHON" -I -B -X utf8 scripts/test_install.py --recipe "$RUINS/recipe.json" --config "$RUINS/config.json" --out "$NEW_OUTPUT"
```

荒废废墟的示例配置对应 `@elden-ring-path/program` 版本 `1.0.0-alpha.53`。`PROGRAM_HOME` 应指向安装了该程序包的测试目录。制作报告前，维护者可用 `python -I -B scripts/check_release_candidate.py --scope fixture --print-revisions` 核对程序、工具和测试文件的摘要。王城试装使用 `--scope trial`。配置中的 `acceptanceRevisions` 必须来自独立核准的安装环境。准备与启用时，维护程序都会从候选文件重算路网、锚点和路线偏好的统计。

脚本先按外部配方生成封印样例，再用[独立预期](数据检查/盖利德/荒废废墟/托莉娜剑/封印与石门.json)核对耗钥匙和受阻位置。第二次制作只更换一个标记，便于核对版本和撤回范围。[签收反例](scripts/test_transaction.py)会同时删改报告中的用例与结果，检查维护程序能否在切换前发现缺项、改名、改起点、重复和调序。检查器也会核对每个场景的完整阻断列表、钥匙数量及其类型，拒绝结果中多出的状态字段。

切换前后各有一次子进程中断。第一次中断发生在预留序号 2 后，恢复时活动序号应保持 1。正式升级使用 3，重试旧批次不能覆盖升级结果。回退得到 4，第二次中断发生在替换活动指针后，恢复时应确认 5。撤回旧标记后再尝试回退应当失败，序号继续保持 5。输出中的 `releaseAllowed` 固定为假，此演练只签收本机试装。

若中途失败，可先查看 `install/ruins-first` 和 `install/ruins-second` 中的计划、验收报告和签收凭据，再对照 `install/.local-work/data-maintenance/transactions` 中的切换记录。

包校验失败时必须停止签收。[校验器](scripts/check_packages.py)会逐字节比较安装目录、解包结果和两份文件清单，并核对每个模块实际解析到的路径。同一命名空间下可以有不同文件，但每个文件只能由一份安装包提供。安装后应始终使用 `-B` 运行，防止字节码缓存混入核验目录。

## 路线请求、通行条件与历史端点

请激活上一步创建的独立环境，再运行以下命令。第二条命令会检验一个已启用的历史版本，具体输入见[测试迁移表](迁移.md)。

```sh
python -I -B -X utf8 -m unittest discover -s 版本契约 -v
python -I -B -X utf8 scripts/check_historical_routes.py --root "$INSTALLED" --scenarios "$SCENARIOS" --reviews "$REVIEWS"
```

## 维护命令与故障恢复

请把 `RUINS` 设为上文使用的样例目录，把 `IMPACT_RULES` 设为受控数据中的 `data/maintenance/impact-rules.json`。执行以下命令前请将两项设置导出为环境变量。第一个测试会在临时目录中启动短时本机服务，核对版本切换期间的实际响应。

```sh
python -I -B -X utf8 -m unittest discover -s scripts -p test_transaction.py -v
python -I -B -X utf8 -m unittest discover -s scripts -p test_impact.py -v
```

下列命令先核对当前启用的路网、领取关系、地图位置和显示数据是否属于同一版本，再通过 `PROGRAM_HOME` 目录中已安装的玩家规划器复验王城取雷电的五段路线和灰城的受阻情形。程序结束前会比对活动清单原文，并列出已排除的地图位置。

```sh
python -I -B -X utf8 scripts/check_live_route.py --root "$INSTALLED" --scenarios 数据检查/王城/黄金树大教堂/古兰桑克斯的雷电/灰城互斥.json
```

## 真实数据与浏览器

[实物试装说明](试装/README.md)列出每个命令的输入和失败定位方法。[测试迁移表](迁移.md)记录原始入口和新位置。[跨仓引用说明](scripts/README.md)介绍如何检查程序、工具与测试之间的调用方向。

## 代码许可

测试程序和随附的示例采用 [MIT(麻省理工学院许可证, Massachusetts Institute of Technology License, 保留版权及许可声明即可修改和分发代码)](LICENSE)。Playwright 测试依赖沿用自身的 Apache 2.0 许可证。地图底图、游戏素材和在线提供的资料另有使用范围。
