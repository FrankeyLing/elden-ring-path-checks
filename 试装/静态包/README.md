# 玩家目录的任务后果复核

## 威达姆地下墓地的石剑钥匙

制作工具从 `1.0.0-alpha.23` 起会在雷对蝎攻略中补上开门标记 `30070570`。[旧路线回放](../../数据检查/利耶尼亚/东门桥的桥柱/旧路线.mjs)和全量回读从同一份清单取得制作版本和地图定位依据。两者都会核对地图事件的内容摘要、雕像和雾门的编号以及两处操作的先后顺序。两处共用开门标记，所以只有第 12 步使用一把钥匙。如果雾门再次收费、标记缺失或误用了威达姆废墟的标记，检查就会失败。

## 回读命令

新版玩家目录给 47 条物品来源补充了任务后果提示。请从测试仓根目录运行[完整回读](完整回读.mjs)，沿用[玩家精简包](../README.md#玩家精简包)和铃珠复核的参数，并在末尾追加复核表的路径和摘要。

```sh
npm run audit:packs -- "$FIRST" "$SECOND" "$INVENTORY" "$INVENTORY_HASH" "$MANIFEST_HASH" "$CATALOG_HASH" \
  --against "$FULL" "$FULL_HASH" --categories "$TABLE" "$TABLE_HASH" \
  --bell-review "$BEFORE" "$AFTER" "$AUDIT_HASH" --consequences "$FILE" "$HASH"
```

`FILE` 指向数据交接目录中的 `consequences.json`。`HASH` 必须采用复核时独立保存的文件摘要。若直接用待查文件现算摘要，检查器就无法发现复核表被替换。校验旧包时可以省略最后三个参数，此时新增警告或关联物品都会触发目录不一致的错误。

[玩家内容检查](玩家内容.mjs)会将复核表的 `sourceSha256` 与完整包目录中 `inputs['player-sources']` 的值比对，然后逐条核对物品来源。每条警告都要按 `fields` 的顺序引用原文，段落之间只能有一个换行符。例如，`requirements[1]` 指向第二条条件，`flags[0]` 指向 `details.flags` 中的第一条提示。

复核表中的 `related` 按顺序列出关联物品。每个编号都必须能在物品目录中查到，同一来源内不得重复。若列表为空，玩家目录中就要省略 `details.related`。检查器也会逐项核对未列入复核表的来源。原有的 22 条转换提示必须保留，复核表若引用了转换来源，检查就会失败。

[旧路线回放](../../数据检查/利耶尼亚/东门桥的桥柱/旧路线.mjs)与完整回读共用同一套路线检查。对于第 22 版工具生成的路线，检查器会用完整包中的站位坐标与底图像素核对每段路的图层和位置。这样即使玩家包里的两份路线都画错了楼层，检查器也能发现问题。

报告在 `projection` 中记录复核表摘要 `consequenceHash`、来源数 `consequences` 和关联物品引用总数 `relatedItems`。同一件物品被两条来源引用时，引用总数会增加两次。

## 多处领取与大卢恩

程序版本 `1.0.0-alpha.18` 至 `1.0.0-alpha.24` 的完整回读命令必须在上述参数末尾追加 `--shared-grants "$SHARED_TABLE" "$SHARED_HASH"`。文件应指向交接时保存的 `shared-grants.json`，摘要应取自独立核准的记录。更早的版本沿用原命令。检查器会复核完整包中玩家来源的摘要，并比对铃珠复核材料中原始奖励表的摘要。

[共享领取检查](共享领取.mjs)会从旧版目录逐地点读取原有的领取编号。例如，玩家可以在两处找到同一只集物虫。玩家第一次交谈能获得制作笔记，再次交谈才能获得影轮草。如果旧存档把这两份奖励记在一起，程序就要列出两个可选编号供玩家确认，以免把没领过的奖励也填成已领。从程序版 `1.0.0-alpha.24` 开始，检查器逐项核对 332 个旧编号的直接映射和 3 条待确认记录。早期共享领取表有 35 条直接映射和 3 条待确认记录。检查器也会根据原始地点表核对 3,804 组同址场景。每个地点和原有路线都必须保留。

六件大卢恩的领取顺序取自完整包的 `player-sources.items`。检查器会逐件核对击败首领和前往神授塔这两个步骤的来源、动作原文及顺序。玩家目录只能保留步骤中的 `source` 和 `action` 字段。

[成品检查](../../scripts/check_player_bundle.py)会用试装配置中的 `sharedTable`、`sharedHash` 核对完整回读报告中的 `projection.sharedHash` 和 `projection.sharedGrants`。报告按 33 条来源统计出 28 份奖励。同一个旧编号即使在多条来源中出现，也只计一次。

## 赐福说明、起始装备与奖励名称

程序版本 `1.0.0-alpha.19` 至 `1.0.0-alpha.24` 需要交接目录中的赐福说明表和 `reward-names.json`。请按下表选取对应版本的说明表，将路径写入 `GRACE_NOTES`。两个新增参数组必须紧跟共享领取表，并按顺序提供文件路径和独立核准的摘要。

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
| `1.0.0-alpha.21` 至 `1.0.0-alpha.24` | `grace-notes.v2.json`（`grace-notes@2`） | 200 处未定位赐福，全部写明图层，165 处附有链接，23 处注明地标。报告用 `mapped` 单列另外 22 处已有坐标的地标 |

第一版说明表只允许链接到同一区域。第二版的 165 条链接中有 63 条从大区目录指向同名赐福所在的小区。这些链接只允许出现在 `catalog` 条目中，复核表必须在 `seeAlsoArea` 写明目标地区的完整名称。缺少链接或地区相同时，多写这个字段会触发错误。

检查器会按原编号逐一核对已定位赐福的名称、地区和图层。每条 `mapped` 说明必须写明地标。第二版中同一条说明不得同时提供地标与同名链接。目录中的 `note` 必须与复核表去掉 `id`、`name` 和 `area` 后的字段完全一致。成品检查会从核准表重新计数并核对报告。

起始装备的 90 个栏位按原菜单编号、物品及数量逐项核对。另有 62 条奖励使用了与目录名称不同的物品名，所以要保留相应的英文名。贝纳尔的掉落表第 112903 行对应参数 721100，奖励为聚兽铠甲（轻装）。[反例测试](赐福与装备.test.mjs)覆盖了菜单错位、错误的同名链接和领取提示漏写轻装等情况。
