# 自由音乐手机端接口

Folia Plus 网页播放器可用现有的外部音源加载器注册 `ziyou`。部署者通过 `VITE_FOLIA_WEB_SOURCES` 或 `runtime-config.js` 配置模块和已授权的音频目录。模块本身不请求桌面插件的上游接口。

```json
[{ "module": "/folia-sources/ziyou/web.mjs", "apiBase": "/ziyou" }]
```

接口使用 GET 和 JSON。跨源部署的服务需提供 CORS，生产使用 HTTPS。

| 路径 | 参数 | 响应 |
|---|---|---|
| `search` | `q`、`limit`、`offset` | `{ items, hasMore, nextOffset, total? }` |
| `list` | `id` | `{ playlistItem?, musicList }` |
| `song` | `id` | 曲目对象 |
| `audio` | `id` | `{ authorized: true, url }` |
| `lyrics` | `id` | `{ authorized: true, rawLrc, translation?, isPureMusic? }` |

曲目使用数字字符串 `id`，并包含 `title`、`artist` 或 `artists`、`durationMs` 或按秒计的 `duration`。歌单可沿用桌面版 `playlistItem` 和 `musicList` 字段，榜单 ID 与桌面版一致。服务端只为有播放权限的内容返回授权标记，并负责校验访问权限。音频服务应支持范围请求，供播放进度定位使用。
