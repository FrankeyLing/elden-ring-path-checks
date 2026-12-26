# 实物试装

所有命令都从测试仓根目录启动。请先根据[安装说明](../README.md)安装与候选版本一致的程序包。浏览器用例默认调用已安装的 Microsoft Edge，也可以通过环境变量 `BROWSER_EXE` 指定兼容的 Chromium 可执行文件。

## 两次独立装配

`FIRST` 与 `SECOND` 分别指向两次独立装配的目录，各自包含 `manifest.json` 和 `objects/`。`INVENTORY` 由数据交接方提供，每行是一份原始文件记录，包含 `path`、`sha256` 和 `bytes`。两个摘要参数均取自交接记录。若用本次试装刚读出的摘要作对照，就无法发现两个包里相同的错件。

```sh
npm run audit:packs -- "$FIRST" "$SECOND" "$INVENTORY" "$INVENTORY_HASH" "$MANIFEST_HASH"
```

检查器逐个比对两端文件，拒绝共享文件和多余对象，然后通过已安装的读取器打开每条路线。每个分包内的路线必须同属一个起点，依次占满解压后的字节范围。超过目标大小的路线必须单独装包。若检查失败，可以按报错的路线编号回查交接清单。

## 单份试装包与压缩目录

新装配的内部试验包可以先独立回读。请用制作时登记的原始目录摘要作为 `CATALOG_HASH`。读取器会先核对包内压缩文件的摘要，再把解压后的目录与原始摘要比对。该参数也适用于上面的双包命令。

```sh
npm run audit:packs -- "$FIRST" --single "$INVENTORY" "$INVENTORY_HASH" "$MANIFEST_HASH" "$CATALOG_HASH"
```

单份结果中的 `builds` 为 1。两次独立装配的可复现性必须通过双包命令验收。

## 浏览器

`MAP_DIR` 指向同版网页发行物中的地图模块目录，`PROGRESS_JS` 指向周目存储适配器文件。地图用例可将六种尺寸的截图写入指定目录。

```sh
npm run audit:browser -- "$FIRST" "$MANIFEST_HASH"
npm run audit:map -- "$MAP_DIR" "$FIRST" "$MANIFEST_HASH" "$SCREENSHOTS"
npm run audit:progress -- "$PROGRESS_JS"
```

双源试装通过两个本机端口分开提供网页和资料，逐步记录请求量、文件大小和内存占用。若第一次打开地图就下载路段，或分包受损后无法重试，命令会退出并报告失败行。地图用例会检查断段、聚合、分层和输入设备。周目用例会模拟写入失败、标签页并发、角色隔离和备份恢复。
