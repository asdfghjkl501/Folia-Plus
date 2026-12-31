Folia Plus 0.8.4+local · 2026-12-24
基于 chthollyphile/folia-major tag v0.8.4 和自由音乐公开曲库 1.1.0，许可证见 LICENSE。
本地更改在 plus 下，home.js、home.css 提供独立音乐首页，public.cjs、wave.cjs 连接公开曲库及波点游客模式。
Windows 使用官方 v0.8.4 x64 的 Electron 运行时与配套文件。PLUS 环境变量需指向运行目录。
使用 Node 24，先 npm ci --ignore-scripts。在独立空运行目录复制原版的文件，Folia.exe 重命名为 Folia Plus.exe。
用 @electron/asar 将原版 resources/app.asar 和配套的 app.asar.unpacked 展开为 resources/app，运行目录只留展开的 app。
原版不随 Windows 分发的三个 Linux/macOS librespot 文件可忽略。plus/stock 中有未修改的原版入口。
在仓库根目录执行 node plus/build.cjs，node plus/smoke.cjs 测试。用 makensis 编译输出目录中的 FoliaPlus.nsi。
首页与原版书库使用独立播放队列。进入书库时首页暂停。书库原功能沿用上游版本。
