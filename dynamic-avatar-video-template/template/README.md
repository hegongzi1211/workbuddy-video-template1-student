# 动态头像竖屏视频模板（开源通用版）

基于 Remotion 的竖屏知识分享视频模板：右下角圆形动态头像 + 真白底单色青绿视觉 + 内容自动选组件。
**不含任何作者个人素材**——头像、品牌水印、配音音色都由你配置。

> 本模板来自「视频模板3」的开源通用化版本：已移除原作者的头像、品牌、锁定音色，改为可配置占位。

## 快速开始

```bash
npm install
cp scripts/voicebox.config.example.json scripts/voicebox.config.json   # 填入你的 Voicebox 音色 ID
# 把你的头像视频放到 public/avatar/your-avatar.mp4，封面静帧放 public/avatar/your-avatar-cover.png
# 编辑 content.json：avatar.src / brand / 各场景内容
npm run render:preview     # 渲染前 15 秒预览
npm run render             # 完整成片 out/dynamic-avatar-template.mp4
```

## 三个配置点

### 1. 动态头像（必须）
`content.json` 顶层：

```json
"avatar": { "src": "avatar/your-avatar.mp4", "durationFrames": 515 }
```

- 视频建议 1080×1080 以上、静音、人物居中（模板会裁成圆形）。
- `durationFrames` 填视频真实总帧数（30fps ≈ 秒数 × 30）。
- 封面静帧：`public/avatar/your-avatar-cover.png`（改源码 `DEFAULT_AVATAR_STILL` 常量可换文件名）。
- 仓库自带 `your-avatar.mp4` / `your-avatar-cover.png` 占位示意，直接替换即可。

### 2. 品牌水印
`content.json` 顶层：

```json
"brand": { "name": "你的名字", "tag": "YOURBRAND" }
```

右下角水印与封面页脚显示你的名字 / 缩写。留空则用默认占位。

### 3. 配音音色
配音走本地 Voicebox（任意兼容 `/generate` 接口的 TTS 均可）。编辑 `scripts/voicebox.config.json`：

```json
{
  "profile_id": "你的 Voicebox 音色档案 ID",
  "profile_name": "",
  "reference_sample_id": "",
  "reference_text_sha256": "",
  "reference_audio_sha256": "",
  "data_dir": "~/Library/Application Support/sh.voicebox.app"
}
```

所有字段也可用环境变量 `VOICEBOX_PROFILE_ID` 等覆盖。`reference_*` 留空则跳过参考样本完整性校验，仅用你的音色档案。

## 内容编写

`content.json` 结构：

```jsonc
{
  "coverDurationFrames": 1,
  "avatar": { "src": "avatar/your-avatar.mp4", "durationFrames": 515 },
  "audio": { "src": "audio/narration.wav" },
  "brand": { "name": "你的名字", "tag": "YOURBRAND" },
  "layoutSeed": "任意唯一字符串",
  "postNarrationHoldFrames": 30,
  "scenes": [ /* hook / structure / warning / comment / outro */ ]
}
```

场景 `layoutVariant: "auto"` 时按内容指纹自动选版式；手动 `component` 可强制覆盖。
完整口播稿写到 `narration.txt`，`npm run build:narration` 生成旁白与字幕时序。

## 校验与渲染

```bash
npm run check:narration     # 口播稿字数 / 句长
npm run guard:sync          # 时长是否吞掉剩余音频
npm run check:sync          # 同步与版式校验（渲染前必跑）
npm run render:preview      # 前 15 秒预览
npm run render              # 完整成片
```

## 目录

```
src/        Remotion 组件与内核（Template.tsx / Root.tsx / schema / core / engine / visuals）
scripts/    通用管线脚本（配音 / 字幕 / 同步校验 / 版式选择）
public/     素材（avatar 你的头像 / audio 通用音效 / sfx 转场音效）
content.json  示例内容
```

## 许可

本模板以开源方式提供，可自行修改与再分发。
