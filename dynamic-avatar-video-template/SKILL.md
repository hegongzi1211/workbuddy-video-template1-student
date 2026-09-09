---
name: dynamic-avatar-video-template
description: 开源通用的「动态头像竖屏知识分享视频」Remotion 模板。生成 1080×1440 / 30fps 竖屏视频，右下角圆形动态头像 + 真白底单色青绿视觉 + 内容自动选组件。头像、品牌水印、配音音色全部可配置，不含任何个人素材。用户提到动态头像模板、竖屏知识视频、开源视频模板、换主题做视频时使用。
metadata:
  display_name: 动态头像竖屏视频模板（开源通用版）
  user-invocable: true
  agent_created: true
---

# 动态头像竖屏视频模板（开源通用版）

一个自包含的开源 Remotion 模板，用来批量生产「右下角圆形动态头像 + 上半部内容卡片」的竖屏知识分享视频。
**不含任何作者个人素材**：头像、品牌水印、配音音色都由使用者自行配置。

## 模板位置

本 skill 自带完整模板源码，位于技能目录下的 `template/` 子目录。取用时把它复制到你的工程区即可：

```bash
SKILL_DIR="$HOME/.workbuddy/skills/dynamic-avatar-video-template"
TPL_DIR="$SKILL_DIR/template"
# 复制到你的工作区（任意位置）
cp -R "$TPL_DIR" "/你的/工作区/动态头像视频"
cd "/你的/工作区/动态头像视频"
```

之后所有操作都在你复制出来的 `动态头像视频/` 目录里进行，不依赖 skill 原目录。

## 视觉与能力

- 竖屏 `1080×1440` / `30fps`。
- 真纯白背景 + 单色青绿强调色（`--rgb-accent-1/2/3`），无彩虹廉价感。
- 右下角常驻圆形动态头像；封面在第 0 帧，无字幕。
- 字幕 38px 单行。
- **内容→组件自动匹配（AutoRouter）**：每个场景不写死组件，按字段 / 语义 / 关键词自动选对呈现方式（网页、列表、流程、对比、数据、价格、评分、步骤、时间线、表格、表单、文件树、图表、技能墙、设备、搜索、下载、侧栏、通知等 26 种）。写稿时按内容语义填对字段即可，不必每期都用同一种组件。

## 三个必须自己配置的地方

1. **动态头像**（核心）
   把你的头像视频放到 `public/avatar/`，并在 `content.json` 顶层改：
   ```json
   "avatar": { "src": "avatar/你的头像.mp4", "durationFrames": 515 }
   ```
   `durationFrames` 填头像视频实际总帧数（30fps 下 ≈ 秒数×30）。封面静帧同步放到 `public/avatar/你的头像-cover.png`，模板自动读取 `avatar/your-avatar-cover.png`（改 `DEFAULT_AVATAR_STILL` 常量可换文件名）。仓库自带 `your-avatar.mp4` / `your-avatar-cover.png` 占位示意，替换即可。

2. **品牌水印**
   `content.json` 顶层加：
   ```json
   "brand": { "name": "你的名字", "tag": "YOURBRAND" }
   ```
   右下角水印与封面页脚会显示你的名字 / 缩写。留空则用默认占位。

3. **配音音色**
   配音走本地 Voicebox（或任意兼容 `/generate` 接口的 TTS）。复制配置模板并填入你自己的音色档案：
   ```bash
   cp scripts/voicebox.config.example.json scripts/voicebox.config.json
   # 编辑 voicebox.config.json：profile_id 填你的 Voicebox 音色 ID
   ```
   所有字段也可用环境变量 `VOICEBOX_PROFILE_ID` 等覆盖。未配置会明确报错提示，不会偷偷用别人的音色。

## 生产流程

```bash
cd "/你的/工作区/动态头像视频"
npm install

# 1) 写口播稿到 narration.txt（口语化、带 hook、去 AI 味）
npm run check:narration        # 校验字数 / 句长
npm run build:narration        # 调用 Voicebox 生成 public/audio/narration.wav + 字幕时序

# 2) 写 content.json
#    - 顶层 avatar / brand 按上面配置
#    - 每个场景填 type / layoutIntent / layoutVariant:"auto" / 单卡 cueFrames:[0] / component 按需
#    - captions 原样复制生成出来的字幕
#    - 最后一页 kind:"comment"，口令按内容选（工具→工具包、流程→SOP、模板→模板包）

npm run guard:sync             # 时长是否吞掉剩余音频
npm run check:sync             # 同步与版式校验（渲染前必跑）

# 3) 渲染
npm run render:preview         # 前 15 秒到 out/preview-15s.mp4，快速看版式
npm run render                 # 完整成片 out/dynamic-avatar-template.mp4
```

渲染命令必须走 `npm run render`（内部串好 pick-layout → guard:sync → check:sync → remotion render），不要用 `npx remotion render` 直渲。

## 正确生产流程（脚本链）

`check:sync` 通过、`guard:sync` 通过后再渲染。成片验收：

- `1080×1440` / `30fps` / 竖屏。
- 右下角圆形动态头像可见，头像素材静音，旁白音轨正常。
- 字幕 38px 单行，与原声一致。
- 正文至少 5 种不同信息结构，版式明显变化。
- `npm run check:sync` 输出 `SYNC OK`。

## 目录结构（template/）

```
template/
├── src/                 # Remotion 组件（Template.tsx / Root.tsx / schema / core / engine / visuals）
├── scripts/             # 通用管线：配音 / 字幕 / 同步校验 / 版式选择
├── public/
│   ├── avatar/          # 你的头像视频 + 封面静帧（your-avatar.* 占位）
│   ├── audio/           # bgm + 通用音效（旁白由你生成）
│   └── sfx/             # 转场音效
├── content.json         # 示例内容（可直接改成你自己的）
├── package.json
├── remotion.config.ts
└── sfx-catalog.json
```

## 排障

- `check:sync` 报「字幕锚点不一致」→ `cueText` 不是真实字幕子串，改回生成字幕里的原文片段。
- `check:sync` 报「总时长不够」→ 最后一个场景 `durationFrames` 没吞掉剩余音频，按提示精确帧数修改。
- 渲染报 `inputRange must be strictly monotonically increasing` → 某组件 cue 段过短，保持单卡 `cueFrames:[0]` 即可。
- 头像不显示 → 确认 `content.json` 的 `avatar.src` 与 `public/avatar/` 下文件名一致，且 `durationFrames` 接近视频真实帧数。

## 二次开发

- 换肤只改 `src/style.css` 的 `:root` 变量与 `.root`/`.bg`/`.grid`，不动逻辑文件。
- 新增组件在 `src/Template.tsx` 的 `RENDERERS` / `FIELD_COMPONENTS` / `KEYWORD_MATCHES` 注册，自动进入 AutoRouter。
- `src/core/`、`src/schema/` 是稳定内核，复用模板时建议不动。
