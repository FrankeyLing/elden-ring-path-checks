# 跨仓引用与用例迁移

`check_repositories.py` 会从明确给出的四个本地版本库收集文件。检查器通过语法树分析 Python 源码，并按词法规则检查网页脚本和命令文件。检查只会读取源码和依赖声明。数据仓的素材与生成包不参与源码扫描。

## 运行与结果

请从测试检验仓根目录执行以下命令。审计环境使用 `packaging` 核对发行物允许的版本范围。四个路径各自指向独立的版本库。检查开始时，报告目录必须不存在。

```sh
python -m pip install -r scripts/requirements.txt
python -B -X utf8 scripts/check_repositories.py --version
python -B -X utf8 scripts/test_boundaries.py
python -B -X utf8 scripts/check_repositories.py --program "$PROGRAM" --tools "$TOOLS" --checks "$CHECKS" --data "$DATA" --out "$NEW_REPORT"
```

- `summary.json` 记录检查器版本、各仓提交、受检文件内容摘要及调用方向。若程序或工具倒向引用测试、跨根目录取源码、发行版本不匹配，检查器会返回非零状态。
- 检查器会用当前发行版号核对制作样例和软件包声明的兼容范围。各份安装清单必须指定精确版本，同一发行物的文件摘要也必须一致。
- `duplicates.json` 列出不同文件中执行语句相同的 Python 函数及行号。维护者应核查这些函数的输入和调用方。跨语言的重复实现须沿调用链单独审查。
- `references.json` 记录调用方、行号、引用形式及归属。命令、路径表达式和浏览器运行时加载点按 `review` 单列。动态表达式可能隐藏最终目标，应按这些位置查阅试装记录。
- 加上 `--legacy "$PREVIOUS_REPORT"` 后，检查器会从旧工程审计目录读取 `inventory.csv` 和 `cross.csv`，并生成 `migration.json`。表中每项保留旧路径、摘要和测试分组。维护者可用原始摘要复核旧文件是否发生变化。

## 试装实物

[成品清单](../试装/成品清单.md)说明如何将双源用例和全量回读结果与网页、程序包和数据文件逐项核对。检查器与安装复验共用程序包读取、目录遍历和路径核对逻辑。

## 迁移记录

本目录的 [迁移登记](migration.json) 保留已核对的新入口。登记中的 `migrated` 表示用例已经移入，`partial` 表示新入口只覆盖原文件的部分场景，`private-list` 对应私有数据仓的首发清单。`retired-unused` 对应已核实没有调用方的旧输入，理由见[测试入口迁移表](../迁移.md)。其余文件按首次需要处理的问题归类。

| 标记 | 处理方法 |
|---|---|
| `review-private-inputs` | 核实内嵌证据和本机信息，将私有证据改为显式输入。 |
| `replace-tool-import` | 改用工具的已安装模块或正式命令。 |
| `adopt-public-contract` | 对齐版本化的正式查询和规划入口。 |
| `review-standalone` | 核实兼容性、预期和运行环境。 |

迁入用例后要先执行并核对失败反例，再登记新入口。检查器会验证登记指向的文件确实存在。有关签收与中断演练的操作步骤见[项目首页](../README.md)。

跨仓检查也可读取完整包与玩家包对照生成的[旧路线回执](../迁移.md#东门桥的桥柱与旧路线)。只有提供经过核对的选项文件和回执，`--walk-checks` 才会将已复核的步行测试列为部分迁入。原料缺失和动态选取的测试保留原有待查标记。
