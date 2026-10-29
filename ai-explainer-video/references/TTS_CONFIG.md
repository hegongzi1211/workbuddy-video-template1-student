# 配音配置 tts_config.json

`make_narration.py` 读模板根目录的 `tts_config.json`（找不到时回退读 `audio-pipeline.json`，字段约定一致），按 `provider` 字段切换配音后端。**二选一**，未用引擎的字段留空即可，脚本会忽略。

字段与仓库其它 skill 的 `audio-pipeline.json` 完全兼容，可直接复用你已有的那份。

---

## 后端 A：本机 Voicebox 本地服务（默认）

Voicebox.app 跑在你自己机器上，用自己的声音克隆音色，无需联网、无需 GPU 云。

```json
{
  "provider": "voicebox_local",
  "service_url": "http://127.0.0.1:17493",
  "profile_id": "替换为你的 Voicebox 档案 ID",
  "profile_name": "替换为你的档案名",
  "engine": "qwen",
  "model_name": "qwen3-tts",
  "model_size": "1.7B",
  "seed": 2026071201,
  "language": "zh",
  "locked": true,
  "outro_voice": {
    "profile_id": "替换为你的 Voicebox 档案 ID",
    "text": "我是【你的名字】，关注我，学习更多 AI 知识。",
    "asset": "public/generated/outro-voice.wav"
  }
}
```

要点：

- `service_url` 默认 `http://127.0.0.1:17493`（Voicebox.app 默认端口），换了端口才改。
- `profile_id` 必须填**你自己**的 Voicebox 档案 ID（克隆的是你自己的声音）。
- `locked` 保持 `true`：这是「我已试听通过、可放心使用」的开关，不是锁定作者。
- 本地合成的 `generations/` 目录默认读 `~/Library/Application Support/sh.voicebox.app/generations`，非 macOS 或自定义路径时用 `generations_dir` 字段覆盖。
- 请求本地地址时脚本自动加 `NO_PROXY=127.0.0.1,localhost`，避免被代理转发到外网。

---

## 后端 B：火山引擎云端（声音复刻 + 大模型语音合成）

不想在本机跑 Voicebox 时用。需要先在火山引擎控制台开通「语音技术 - 声音复刻 / 大模型语音合成」，拿到 API Key，并复刻一个自己的音色。

```json
{
  "provider": "volcengine",
  "api_key": "你的火山引擎 API Key（也可用环境变量 VOLCENGINE_API_KEY）",
  "resource_id": "seed-icl-2.0",
  "speaker_id": "icl_你的复刻音色ID 或 S_xxx",
  "language": "zh",
  "speed": 0,
  "volume": 0,
  "pitch": 0,
  "sample_rate": 24000,
  "locked": true
}
```

### 声音复刻三步

1. **训练**：准备一段你自己的清晰人声 `my-voice.wav`（建议 10–30s、安静环境、无背景乐），运行：

   ```bash
   python3 scripts/ve_voice_clone.py train \
       --sample my-voice.wav \
       --speaker-id icl_myvoice \
       --text "这是用于声音复刻的参考文本" \
       --demo-text "这是试听文本"
   ```

   也可改用 `--custom-speaker-id`（后付费自定义 ID）。

2. **轮询**：训练是异步的，用同 ID 查状态：

   ```bash
   python3 scripts/ve_voice_clone.py query --speaker-id icl_myvoice
   ```

   直到返回 `status` 为可用（2 / 4）再正式合成，避免后付费音色「首次合成即转正收费」。

3. **切配置合成**：把 `tts_config.json` 的 `provider` 改为 `volcengine`，填 `api_key` 与训练得到的 `speaker_id`，照常 `make_narration.py` 即可。

> 火山引擎默认走 V3 接口 `/api/v3/tts/create`（Header `X-Api-Key`）。若你有旧版 `app_id` + `token`，可在配置里加 `"version": "v1"` 走 V1 接口（`Authorization: Bearer;{token}`），其余字段不变。
> `speed / volume / pitch` 为 `0` 表示「用引擎默认值」，非 0 才下发比例（如想加速设 `"speed": 1.1`）。

---

## 字段速查

| 字段 | voicebox_local | volcengine | 说明 |
|---|---|---|---|
| `provider` | 必填 | 必填 | `voicebox_local` / `volcengine` |
| `service_url` | 默认本地端口 | — | Voicebox 服务地址 |
| `profile_id` | 必填 | — | 你的 Voicebox 档案 ID |
| `api_key` | — | 必填 | 火山引擎 API Key（或 `VOLCENGINE_API_KEY` 环境变量） |
| `speaker_id` | — | 必填 | 火山引擎预置/复刻音色 ID（`icl_` / `S_` 开头） |
| `resource_id` | — | 默认 `seed-icl-2.0` | 声音复刻资源 ID，勿改 |
| `language` | `zh` | `zh` | 语种 |
| `speed` / `volume` / `pitch` | — | `0`=默认 | 0 表示用默认值 |
| `sample_rate` | — | `24000` | 输出采样率 |
| `locked` | `true` | `true` | 试听通过标记 |
| `outro_voice` | 可选 | 可选 | 片尾人声文案 / 资产路径 |

完整声音复刻成本与合规提醒，参见火山引擎官方文档与仓库 `skill/references/火山引擎语音克隆接入.md`。
