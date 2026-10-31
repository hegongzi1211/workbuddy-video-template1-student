# 何公子开源视频 Skill 集合

本仓库收录可直接安装的 WorkBuddy 视频模板 Skill（Remotion 工程 + Skill 定义，均已剥离原作者音色 / 头像 / 成片，开箱即用）。

- [`dynamic-avatar-video-template/`](./dynamic-avatar-video-template/) —— 竖屏动态头像知识分享视频模板（1080×1440 / 30fps），头像 / 品牌 / 配音全部可配置占位。
- [`ai-explainer-video/`](./ai-explainer-video/) —— 竖屏卡片式讲解视频模板（1080×1920 / 30fps / 纯白科技风），把一篇口播稿做成「标题 + 头像窗 + 内容卡 + 波形字幕」短视频；配音二选一：本机 Voicebox 或火山引擎云端，频道品牌全部占位可改。
- `skill/` + `template/`（下方原文） —— 视频模板1 学员版。

---

# 学员怎么装（以 `ai-explainer-video/` 为例）

仓库已公开，直接 clone 即可，**无需登录授权**。两种方式任选：

**方式 A · 当独立 Remotion 工程用（最省事，不依赖 WorkBuddy）**

```bash
git clone https://github.com/hegongzi1211/hegongzi.git
cd hegongzi/ai-explainer-video/template
npm install                                  # 装前端依赖（Remotion）
python3 -m pip install numpy                # 字幕打轴脚本依赖（没有就建 venv）

cp content.example.json content.json         # 改成你自己的稿子
cp tts_config.example.json tts_config.json  # 选 voicebox_local 或 volcengine，填好
python3 scripts/make_narration.py           # 合成旁白 → public/narration.wav
python3 scripts/build_timeline.py           # 真实语音 → 字幕时间轴
npm run render                              # → out/explainer.mp4
```

**方式 B · 当 WorkBuddy Skill 装（在 WorkBuddy 对话里调用）**

把 `ai-explainer-video/` 整文件夹复制到你的 Skill 目录，重启 WorkBuddy：

```bash
# macOS
cp -R hegongzi/ai-explainer-video ~/.workbuddy/skills/ai-explainer-video
```

装好后对话里说"用讲解视频模板做一条 XXX 的竖屏短视频"即可，详细字段见 `ai-explainer-video/SKILL.md` 与 `references/SETUP.md`。

> 两种方式共用同一套 `template/`：配音二选一（本机 Voicebox `127.0.0.1:17493` 或火山引擎云端），频道品牌（页脚 / 片尾 / 封面）全是占位符，改 `content.json` 即可换成你自己的。

---

# 何公子视频模板1 · 学员版 Skill（开源分发包）

把何公子的竖屏短视频模板（Remotion + 本地 Voicebox / 火山引擎云端配音 + Whisper 字幕打轴）做成可自己安装的 WorkBuddy Skill，学员在自己的机器上跑通「脚本 → 数据 → 配音 → 字幕 → 渲染」全流程。

> 此仓库含两部分：**Skill 本体**（告诉 WorkBuddy 怎么做） + **干净模板目录**（Remotion 工程本体，已剥离原作者音色/头像/成片）。两者都要装。

## 目录结构

```
hgz-video-template1-student/
├── skill/                       # ← WorkBuddy Skill（复制到 ~/.workbuddy/skills/）
│   ├── SKILL.md                 #   技能本体，含完整流程说明
│   ├── references/
│   │   ├── SETUP.md             #   学员安装步骤（环境/配音/片尾配置）
│   │   └── student-audio-pipeline.example.json  # 配音配置示例
│   └── prepare-student-template.py  # 作者维护工具（学员无需运行，见底部说明）
└── template/                    # ← 干净 Remotion 模板（放到任意目录，设环境变量指向它）
    ├── package.json
    ├── scripts/
    ├── src/
    ├── public/
    ├── audio-pipeline.json
    ├── video-data.json
    ├── content-outline.json
    └── README-学员版.md         # 模板使用说明（学员必读）
```

## 一、安装 Skill

把 `skill/` 文件夹整个复制到 WorkBuddy 的技能目录：

- **用户级（所有项目可用）**：`~/.workbuddy/skills/hegongzi-video-student/`
- **项目级（仅当前项目）**：`<你的项目>/.workbuddy/skills/hegongzi-video-student/`

例如（macOS / Linux）：

```bash
mkdir -p ~/.workbuddy/skills
cp -R skill ~/.workbuddy/skills/hegongzi-video-student
```

Windows（PowerShell）：

```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.workbuddy\skills"
Copy-Item -Recurse skill "$env:USERPROFILE\.workbuddy\skills\hegongzi-video-student"
```

复制后**重启 WorkBuddy**（或刷新技能列表），在技能管理面板里能看到 `hegongzi-video-student`。

## 二、放置模板并配置环境变量

1. 把 `template/` 文件夹放到你机器上任意位置，例如 `~/video-template-1-student/`。
2. 设置环境变量，让 Skill 知道模板在哪、Whisper 模型在哪：

```bash
export REMOTION_TEMPLATE_DIR="$HOME/video-template-1-student"
export WHISPER_MODEL_PATH="/path/to/whisper.cpp/models/ggml-large-v3.bin"
```

（Windows 用「系统环境变量」面板添加，或 PowerShell `$env:REMOTION_TEMPLATE_DIR=...`）

## 三、环境依赖（必须先装好）

| 依赖 | 用途 | 说明 |
|---|---|---|
| **Node.js 22+** | 跑 Remotion 渲染 | 模板 `package.json` 锁定 22.x |
| **Python 3.13+** | 跑配音/打轴脚本 | 标准库即可，无需额外 pip 包 |
| **whisper.cpp（`whisper-cli`）** | 字幕时间轴 | 必须编译好，`WHISPER_MODEL_PATH` 指向 large-v3 模型 |
| **本机 Voicebox TTS 服务**（默认） | 配音 | 启动在 `127.0.0.1:17493`，用自己的声音克隆音色；或用火山引擎云端配音替代 |
| **火山引擎 API Key + 复刻音色**（可选） | 云端配音 | 不想装 Voicebox 时用，详见 `skill/references/火山引擎语音克隆接入.md` |

> ⚠️ Whisper 是**硬依赖**（打轴必需）；配音二选一：**本机 Voicebox** 或 **火山引擎云端**，二者均需配置好。安装与配置见 `skill/references/SETUP.md`。

## 四、怎么用

在 WorkBuddy 对话里直接说，例如：

> 用视频模板1 做一个关于「用 AI 半小时做完一周的运营复盘」的 60 秒短视频

Skill 会自动：写口播脚本 → 生成配音 → Whisper 打轴 → 规划版式 → 渲染成片。

首跑前请先按 `skill/references/SETUP.md` 完成：
1. `cd $REMOTION_TEMPLATE_DIR && npm install`
2. 在 `audio-pipeline.json` 填入你自己的配音配置（本机 Voicebox 档案 + `locked: true` + 片尾文案；或火山引擎 `api_key` / `speaker_id`，见 `skill/references/火山引擎语音克隆接入.md`）
3. 生成你自己的 `public/generated/outro-voice.wav`、替换 `public/outro/avatar.png`、改 `src/template/scenes/LockedOutro.tsx` 里的名字

## 五、更新

作者推了新版后：

```bash
git pull
cp -R skill ~/.workbuddy/skills/hegongzi-video-student   # 覆盖更新 Skill
cp -R template ~/video-template-1-student                       # 覆盖更新模板（注意保留你改过的 audio-pipeline.json / avatar.png / LockedOutro.tsx）
```

## 六、作者维护说明（学员可忽略）

`skill/prepare-student-template.py` 是**何公子（作者）分发前**用的：从他本机生产模板自动剥离隐私、产出上面的 `template/` 干净目录。学员拿到的是已经干净的模板，**不需要也不应该运行这个脚本**。
