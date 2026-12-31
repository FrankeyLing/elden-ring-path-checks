# 制作工具的复验

从检查仓根目录运行测试时，请指定一份工具仓源码。下例假定程序仓和工具仓与检查仓并排存放，目录名分别为 `program` 和 `tools`。测试进程在工具仓根目录启动，临时输入由各个用例自行创建。

## 依赖和执行命令

目录编译需要 Node.js 22.18 或更新版本。请在检查仓和工具仓分别安装同一版本的 `@elden-ring-path/program`。测试从检查仓读取程序包，编译命令从工具仓读取程序包。下例使用本地保存的程序安装包。

```powershell
$package = (Resolve-Path ./elden-ring-path-program-1.0.0-alpha.69.tgz).Path
npm install --prefix . --offline --ignore-scripts --no-save --package-lock=false --no-fund --no-audit $package
npm install --prefix ../tools --offline --ignore-scripts --no-save --package-lock=false --no-fund --no-audit $package
```

请在 Python 3.12 或更新版本的虚拟环境中安装地形计算依赖。下例使用 Windows 上的虚拟环境，并用 `ELDEN_PROGRAM` 指定程序仓。如果环境已经安装了与工具仓匹配的 `elden-ring-path-runtime`，可以省略设置程序仓的命令。

```powershell
$env:PYTHON = (Resolve-Path .venv/Scripts/python.exe).Path
& $env:PYTHON -m pip install numpy==2.3.3 orjson==3.11.3 shapely==2.1.2
$env:ELDEN_PROGRAM = (Resolve-Path ../program).Path
node 工具测试/运行.mjs ../tools
```

同一入口也可以通过 `npm run test:tools -- ../tools` 调用。运行时，检查程序会从工具仓和其中的 `authoring` 目录加载制作模块。任一组失败时，命令就会返回非零退出码。

## 用例位置

| 目录 | 核对内容 |
|---|---|
| [目录](目录/) | 物品归类、奖励名称、赐福说明、领取关系和目录绑定 |
| [事件](事件/) | 同号事件的作用范围、指令参数和连续发奖 |
| [取物](取物/) | 通行端点、取法筛选与宝箱奖励 |
| [地图](地图/) | 赐福通行资格、地图定位与玩家指引 |
| [地形](地形/) | 落脚点、等高线、坡面采样和地形分包 |
| [路线](路线/) | 洞口、楼层、方向、取物轨迹、赐福处的路线衔接和返程条件 |
| [发布](发布/) | 多版本地图的共用文件与发布清单 |

## 赐福处的路线衔接

[战场出口用例](取物/test_arena_exits.py)会替换雾门或战斗条件，验证制作器能拒绝错误配对。[组合路线用例](取物/test_surveyed_composite.py)、[石阶用例](取物/test_surveyed_stones.py)和[跳跃用例](取物/test_surveyed_leap.py)会复查动作顺序、地面证据与通行方向。

复用原轨迹时，[乘梯用例](取物/test_lifts.py)会核对操纵杆与停靠点的对应关系，并拒绝额外的解锁条件。[跳落用例](取物/test_surveyed_drops.py)和[跨步用例](取物/test_projected_steps.py)会检查高差、地面证据和返程方向。

[取物路线用例](路线/test_surveyed_pickups.py)核对玩家从一处赐福继续取物时看到的起点。两段路线必须在同一张地图的同一块导航网格面上交接，赐福名称对应的标识和登记坐标也必须一致。只有当两处落脚点相距不超过 30 厘米、高差不超过 10 厘米时，地图才可把取物路线的首点移到来路的落脚点。

如果首点已绑定岔路口、轨迹与显示点不符，或移动首点会改变取整后的步行距离，制作工具就会拒绝这次调整。用例也会比对原始轨迹、通行凭据和其余显示点，防止取物路线的显示调整改动这些记录。

## 冻结事件快照

复验 2026 年 8 月的真实事件记录需要原始脚本、参数、地图和名称表。请按工具仓的 `events/README.md` 准备同一批材料，并将下列路径变量设为绝对路径。`$output` 指向待核对的事件导出目录，其中应有 `boss-remembrance-pairs.json`。

```powershell
node 工具测试/运行.mjs ../tools --snapshot --files $files --definitions $definitions --params $params --maps $maps --entities $entities --names $names --legacy $legacy --output $output
```

这条命令只核对冻结快照。日常复验会使用合成事件运行[读取器用例](事件/test_reader.py)。
