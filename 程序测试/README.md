# 程序测试

请在程序仓的 `core` 目录运行 `npm ci --ignore-scripts`，并按[检查仓说明](../README.md#最小场景)安装依赖。运行测试需要 Node.js 22.18 或更新版本、Python 3.12 和 Microsoft Edge。可以通过环境变量 `PYTHON` 和 `BROWSER_EXE` 指定解释器和浏览器的可执行文件。

[通行提示测试](player/passages.cases.mjs)会核对开门、排水和战斗等条件在确认前后的提示。检查器会逐字比对条件原文，以免程序给“积水已排空”一类完整句子再加上“是否已解除”。

[取物接续测试](player/onward.cases.mjs)会核对同一赐福附近的绕行路线。测试会检查开门前后的通行结果和两条双向路线间的近道，并逐次记录实际读取的轨迹。若程序读入无关支路，测试就会失败。

在检查仓根目录运行下列命令。请将 `../elden-ring-path` 换成待测程序仓的路径。

```sh
npm run test:program -- ../elden-ring-path
```

运行程序会先编译指定目录里的核心模块，再依次执行[核心用例](core)、[页面用例](player)、[本机服务检查](runtime)和[浏览器会话检查](session/browser.mjs)。用例会直接读取本次构建的模块。浏览器会话检查使用临时页面，在本机模拟资源请求失败、重试和取消。

页面用例会核对地标图集的尺寸、三张地图的地点数量和中英文搜索结果，并检查中景与近景的图标尺寸和定位点是否一致。

如果已有发行包，可以在命令末尾加上包含 `manifest.json` 和 `objects` 的目录。这样就会接着核验[取物地点之间的路线](player/CONNECTIONS.md)。

```sh
npm run test:program -- ../elden-ring-path ./edition
```
