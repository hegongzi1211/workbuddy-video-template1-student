# 安装与首跑（学员版）

本模板是「干净版」：已剥离作者音色 / 头像 / 成片，只含源码、文档与占位配置。按下面三步即可在本机跑通。

## 1. 放好模板目录

把仓库里的 `ai-explainer-video/template/` 整个复制到本机任意目录，例如 `~/ai-explainer-video/`：

```bash
mkdir -p ~/ai-explainer-video
cp -R <仓库>/ai-explainer-video/template/. ~/ai-explainer-video/
cd ~/ai-explainer-video
```

> 不需要设环境变量。模板内部的脚本都用相对于模板根目录的路径，放哪都行。

## 2. 装依赖

```bash
# 前端（Remotion 渲染）
npm install

# Python 脚本（配音 / 打轴）需要 numpy
python3 -m pip install numpy
# 没有 pip 或系统 Python 受限，建个 venv：
python3 -m venv .venv && source .venv/bin/activate && pip install numpy
```

- **ffmpeg / ffprobe**：必须在 `PATH`；若不在，设环境变量 `FFMPEG_BIN` / `FFPROBE_BIN` 指向二进制。
- **requests（可选）**：火山引擎配音用到；没有也能跑（脚本自动回退到标准库 `urllib`）。Voicebox 本地配音不需要 requests。

## 3. 验证工具链（先不出声）

直接渲染默认静音预览片，确认 Remotion 链路本身没问题：

```bash
npm run render        # → out/explainer.mp4（默认 1 屏样例，无声）
```

能出 `out/explainer.mp4` 就说明渲染 OK。接下来按 SKILL.md「五、做一条自己的片子」接入配音与内容。

## 4. 配音后端二选一（首跑前必配）

复制配音配置模板，按你选的后端填好：

```bash
cp tts_config.example.json tts_config.json
```

- **本机 Voicebox**（默认）：`provider` 设 `"voicebox_local"`，填 `profile_id` / `profile_name`（你自己的 Voicebox 克隆档案）。
- **火山引擎云端**：`provider` 设 `"volcengine"`，填 `api_key` 与训练得到的 `speaker_id`。声音复刻步骤见 `TTS_CONFIG.md`。

不配 `tts_config.json` 直接跑 `make_narration.py` 会报错提示先配置。

## 常见问题

- **`找不到 ffmpeg`**：`which ffmpeg` 为空 → 安装 ffmpeg 或设 `FFMPEG_BIN` 环境变量。
- **`No module named numpy`**：`python3 -c "import numpy"` 报错 → 装 numpy（见第 2 步），或建 venv 后在 venv 里跑脚本。
- **`Voicebox /generate 未返回 ...`**：确认 Voicebox.app 已启动且监听 `127.0.0.1:17493`，`profile_id` 填的是你自己档案的 ID。
- **渲染报 `narration.wav` 找不到**：那是 `content.json` 里 `audioSrc` 指向了还没生成的音频。先跑 `make_narration.py` 生成，或把 `audioSrc` 临时设 `null` 出无声样片。
