# 视频封面

`cover.html` 是 B站封面模板，素材直接用仓库里从 ROM 提取的原版像素图（机体战斗大图 + 关卡地图）。

每集渲染两张（B站投稿时 16:9 和 4:3 各传一张）：

```bash
video/cover/render.sh video/cover/ep02.png     'ep=2&sub=还原战斗公式&note=命中、伤害、精神指令，全部对照原版'
video/cover/render.sh video/cover/ep02-4x3.png 'ep=2&sub=还原战斗公式&note=命中、伤害、精神指令，全部对照原版&size=43'
```

参数见 `cover.html` 开头的注释：`ep` 集数、`sub` 本集标题、`note` 小字、`robots` 三台机体编号（中间最大）、`map` 背景关卡。
本集标题控制在 8 个字左右，太长会和右边的机体挤在一起。

需要本机装 Google Chrome；字体从 Google Fonts 加载，默认走 `socks5://127.0.0.1:10808`。
