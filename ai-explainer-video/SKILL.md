---
name: hgz-ai-explainer-video
description: 竖屏卡片式讲解视频模板（1080×1920 / 30fps / 纯白科技风）。基于 Remotion，把「一篇口播稿」自动做成「标题 + 头像窗 + 内容卡 + 波形字幕」的短视频。配音二选一：本机 Voicebox 本地服务，或火山引擎云端声音复刻。模板路径、配音音色、频道品牌（页脚/片尾/封面）全部解耦为可改配置，不绑定任何作者本机资源，学员装好即可直接出片。当用户说「做一个讲解 XXX 的竖屏短视频」「把这篇稿子做成卡片视频」「用 AI 讲解类视频模板」且使用者不是作者本人时使用。
metadata:
  short-description: 竖屏卡片式 AI 讲解视频模板（已解耦·可分发）
  distributable: true
  locked-voice: false
agent_created: true
---

# hgz-ai-explainer-video（竖屏卡片式讲解视频模板）

把一段口播稿，做成「顶部标题 + 头像窗 + 内容卡片 + 波形字幕」的竖屏讲解短视频（1080×1920 / 30fps / 纯白科技风）。

**与作者生产版的区别**：生产版写死作者机器路径与锁定音色、禁止改模板；本版**全部解耦**——模板目录任意放、配音用你自己的 Voicebox 档案或火山引擎复刻音色、频道品牌（页脚 / 片尾 / 封面）全部是占位符，你改文案即可。不绑定作者任何本机资源，也不随包分发任何声音 / 头像 / 成片。

---

## 一、重要事实（避免踩坑）

1. **配音后端二选一**：本机 **Voicebox 本地服务**（`provider: voicebox_local`，默认 `http://127.0.0.1:17493`），或 **火山引擎云端**（`provider: volcengine`，声音复刻 + 大模型语音合成，无需本机 GPU）。由 `tts_config.json` 的 `provider` 字段切换。
2. **字幕时间轴来自真实语音**，不靠字符数硬估。脚本用 `numpy` 分析 `public/narration.wav` 的真实有声区间来切字幕、定翻面帧。所以 Python 环境需要 `numpy`（系统 Python 没有就建个 venv，见第三节）。
3. **没有任何「作者锁定音色」随包分发**。你必须用自己的配音：Voicebox 克隆自己的声音，或火山引擎复刻自己的声音。
4. **频道品牌全是占位符**。`footerLeft / footerRight / coverFoot / endcard.brandLine / endcard.titleName / avatarLabel` 默认值都是「你的频道名 · 你的Slogan」「你的频道」这类占位，渲染出来就是占位文字，你改 `content.json` 即可换成自己的。
5. **纯白背景、竖屏、卡片式**是模板固有视觉风格，请不要为了「差异化」去改结构；要改的话只改配色变量（`src/data/defaults.ts` 的 `COLORS`）与文案。

---

## 二、目录结构

```
hgz-ai-explainer-video/
├── SKILL.md                       # 本文件
├── template/                     # ← Remotion 工程本体（放到任意目录）
│   ├── package.json
│   ├── src/                      # 组件 + 数据（defaults.ts / timeline.ts / narration-timeline.json）
│   ├── scripts/                  # Python：配音 / 打轴 / 校验
│   │   ├── make_narration.py     # 逐段 TTS → public/narration.wav + narration_plan.json
│   │   ├── build_timeline.py     # 真实语音 → src/data/narration-timeline.json（字幕时间轴）
│   │   ├── backfill_frames.py    # 把真实时长回填进 content.json 的 durationFrames
│   │   ├── check_timeline.py     # 时间轴一致性校验
│   │   ├── tts.py                # TTS 抽象层（voicebox_local / volcengine 双后端）
│   │   └── ve_voice_clone.py     # 火山引擎声音复刻（train / query）
│   ├── content.example.json      # 内容模板（复制成 content.json 改）
│   ├── tts_config.example.json   # 配音配置模板（复制成 tts_config.json 改）
│   └── public/                   # 旁白、字幕、头像等素材落点
└── references/
    ├── SETUP.md                  # 环境安装与首跑步骤
    └── TTS_CONFIG.md             # tts_config.json 字段详解 + 两种后端接入
```

---

## 三、环境依赖（必须先装好）

| 依赖 | 用途 | 说明 |
|---|---|---|
| **Node.js 20+** | 跑 Remotion 渲染 | `npm install` 后 `npm run render` |
| **Python 3.11+** | 跑配音 / 打轴脚本 | 需要 `numpy`：`pip install numpy` 或建 venv |
| **ffmpeg / ffprobe** | 音频拼接、格式统一、时长探测 | 需在 `PATH`；否则设 `FFMPEG_BIN` / `FFPROBE_BIN` 环境变量 |
| **Voicebox 本地服务**（默认） | 本机配音 | 启动在 `127.0.0.1:17493`，用自己的克隆音色 |
| **火山引擎 API Key + 复刻音色**（可选） | 云端配音 | 不想装 Voicebox 时用，见 `references/TTS_CONFIG.md` |

> ⚠️ 字幕时间轴（build_timeline.py）**必须**有 `numpy`，这是本模板唯一的硬 Python 依赖（不需要 Whisper）。
> 配音二选一：Voicebox 本地 或 火山引擎云端，**两者都需先配好 `tts_config.json`**。

---

## 四、安装与首跑

```bash
# 1. 把 template/ 放到你机器任意目录，例如 ~/ai-explainer-video/
mkdir -p ~/ai-explainer-video && cp -R template/. ~/ai-explainer-video/
cd ~/ai-explainer-video

# 2. 装前端依赖
npm install

# 3.（先验证工具链能跑通）出一段默认静音预览片
npm run render          # → out/explainer.mp4（默认 1 屏样例，无声，纯验证渲染）
```

首跑能出 `out/explainer.mp4` 就说明 Remotion 链路 OK。接下来做你自己的片子。

---

## 五、做一条自己的片子（日常流程）

```bash
cd ~/ai-explainer-video

# 1. 准备内容：复制模板，改成你自己的稿子
cp content.example.json content.json
#   编辑 content.json：标题 / 各场景 heading+subtitle+narration / 片尾 brandLine+titleName / 页脚等
#   （narration 字段就是要念出来的口播；subtitle 是该屏字幕）

# 2. 准备配音配置：复制模板，选一个后端并填好
cp tts_config.example.json tts_config.json
#   - 本机 Voicebox：provider 设 "voicebox_local"，填 profile_id / profile_name
#   - 火山引擎：provider 设 "volcengine"，填 api_key / speaker_id（复刻音色）
#   详见 references/TTS_CONFIG.md

# 3. 逐段合成旁白 → public/narration.wav + narration_plan.json
python3 scripts/make_narration.py

# 4. 用真实语音生成字幕时间轴 → src/data/narration-timeline.json
python3 scripts/build_timeline.py

# 5.（推荐）把真实时长回填进 content.json，让画面长度对齐配音
python3 scripts/backfill_frames.py

# 6. 校验时间轴一致性
python3 scripts/check_timeline.py

# 7. 渲染成片
npm run render:input -- --props=content.json     # → out/explainer.mp4

# 8.（可选）出一张 3:4 封面图（小红书 / 视频号封面位）
npm run still:cover3x4                           # → out/cover-3x4.png
```

**只想先验证工具链、还没配 TTS？** 用估算模式直接出片（字幕按文本长度估算，无配音）：

```bash
cp content.example.json content.json
python3 scripts/build_timeline.py --estimate
npm run render:input -- --props=content.json    # 注意：content.json 里 audioSrc 先设 null，否则会因缺音频报错
```

---

## 六、换成你自己的品牌（必做）

`content.json` 里这些字段都是占位，改成你自己的即可（渲染默认值也是占位，不填就会显示「你的频道名 · 你的Slogan」这类字）：

- `titleMain` / `titleHighlight`：频道头大标题两行
- `footerLeft` / `footerRight`：整片底部品牌条左右
- `coverFoot`：封面卡底部署名
- `scenes[].endcard.brandLine`：片尾品牌字（如 `YOUR CHANNEL · 你的频道 · 你的Slogan`）
- `scenes[].endcard.titleName`：片尾「关注 XXX」的高亮名
- `avatarSrc`：头像视频（放 `public/` 下，如 `avatar.mp4`）；不填则片尾大头像留空
- `avatarLabel`：没头像时的占位文字

> 参考配置字段与仓库其它 skill 的 `audio-pipeline.json` 约定一致，可直接复用你已有的 `audio-pipeline.json`（字段名通用）。

---

## 七、交付检查清单

渲染完成后确认：

- `out/explainer.mp4` 存在，规格 `1080×1920` / 30fps / H.264；
- `check_timeline.py` 通过；
- 字幕与旁白一致、字号统一、不与标题/卡片/片尾重叠；
- 页脚 / 片尾 / 封面显示的是**你自己的**频道名与口号，不是占位符、也不是作者名。

交付时报告：成片路径、配音后端（voicebox / volcengine）、同步校验结果、未决风险。

---

## 附：作者分发前预处理（学员可忽略）

学员拿到的是已剥离隐私的干净模板（无作者音色 / 头像 / 成片，仅含源码、文档与占位配置），**不需要也不应该**运行任何「预处理」脚本。直接按第四节起手即可。
