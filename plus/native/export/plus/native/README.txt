Folia Plus 0.8.4 · 2026-12-24 · Windows x64
基于 chthollyphile/folia-major v0.8.4 和自由音乐 1.1.0 公开曲库修改。遵循 AGPL-3.0，详见根目录 LICENSE。
本版本新增 src/components/plus，使用 src/App.tsx 中的 playSong 进入原生播放队列。
plus/ziyou 将自由音乐的音乐目录、搜索、歌词和标准音质播放接入 Folium。另保留官方波点等内置模块。
首次启动使用默认书库、原生播放视图和默认音源。原版设置仍在书库。Plus 与 Folia 的配置分开保存。
构建使用 Windows、Node 24、npm 与 NSIS。在 G:\Folia\App 准备官方 v0.8.4 x64 程序文件。
在源码根目录用 PowerShell 运行以下命令。PLUS 使用新的输出目录。
npm ci --ignore-scripts
$env:ELECTRON='true'
$env:ELECTRON_DEV='false'
$env:PLUS='G:\FoliaBuild\Folia-Plus-0.8.4-Native-x64'
node node_modules/vite/bin/vite.js build --outDir plus/renderer
node plus/native/build.cjs
node plus/native/verify.cjs
音频测试需要 Python 3。安装包可将 plus/native/setup.nsi 放在应用目录的上一级，核对 File 指令中的文件夹名后用 makensis 编译。
