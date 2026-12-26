# 玩家目录的任务后果复核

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
