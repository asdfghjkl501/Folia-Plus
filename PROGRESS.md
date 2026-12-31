# Folia Plus 交接

## 当前阶段与目标

播放胶囊的 ⌘ 按钮改为直接「选择可视化」。按用户要求在后台处理。源码已改，安装版未更新。

## 已完成（Verified）

- `src/components/floating-player/CapsuleQuickActions.tsx` 替换图标和入口，复用 `visualizer-picker`；快捷栏已有歌词样式入口时合并成一个。
- `PlayerControlLayoutEditor.tsx` 同步预览；`test/ui/capsuleQuickActionsTouch.spec.ts` 增加直接打开样式列表的断言。相关 108 项单测通过，`git diff --check` 通过。
- 本机智能过渡已离线关闭并复读，备份在 `plus/backups/smart-transition-20261225-205348`。151 项播放单测通过，实际连续实播未完成。
- 已测到 Folia 音频进入默认设备。「治愈森林」的粒子响应低频，最大化暂停会影响观察。

## 关键决策与避坑

保留共享命令面板和短按 G 过滤。工作区有用户改动，使用分文件补丁。类型检查退出码 1 且无诊断，Dedicatus 尚在运行。Vitest 忽略临时 `.test.tsx`，该文件已清理。

## 下一步行动（Next Action）

补跑类型检查并收集诊断，收取 Dedicatus 结果。用隔离 Playwright 跑 `test/ui/capsuleQuickActionsTouch.spec.ts`，验证按钮只出现一个、直接显示可视化列表、Esc 按层返回。待要求更新时再备份和替换桌面安装版。
