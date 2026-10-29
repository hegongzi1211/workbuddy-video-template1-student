# public/ 放什么

模板刻意**不打包任何个人素材**（头像、配音），使用前自己放进来：

| 文件 | 用途 | 要求 |
|---|---|---|
| `avatar.png` / `avatar.mp4` | 频道头右上角的头像小窗（mp4 会循环播放） | 正方形，正面，浅背景；短 mp4 循环无跳帧 |
| `narration-<name>.wav` | 整条旁白音轨（TTS 拼出来的） | 单声道 wav 即可，文件名跟 content 里的 `audioSrc` 一致 |
| `seg/` | （可选）逐段 TTS 的中间产物 | `make_narration_*.py` 会自己建 |

没有头像也能渲：`avatarSrc` 留空会显示占位文字。
没有音频也能渲：去掉 content 里的 `audioSrc` 就是静音版（版式照常出，字幕由时间轴驱动）。
