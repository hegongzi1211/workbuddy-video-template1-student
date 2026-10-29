#!/usr/bin/env python3
"""TTS 引擎抽象层：把「一段文本」合成成 wav 文件。

支持两种后端（与仓库约定的 audio-pipeline.json 字段对齐）：
  - voicebox_local ：本机 Voicebox 服务（默认 http://127.0.0.1:17493）
  - volcengine     ：火山引擎（Volcano Engine）云端语音合成 / 声音复刻

所有函数返回「合成好的本地 wav 绝对路径」。调用方负责拼接与后续处理。

依赖（标准库 + ffmpeg）：
  - 仅需 requests 做 HTTP 调用；ffmpeg/ffprobe 用于统一音频格式（路径自动探测）。
  - 不需要 numpy（numpy 只在 build_timeline.py 用）。
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

try:
    import requests
except ImportError:  # pragma: no cover
    requests = None


# ---------------------------------------------------------------- 工具
def ffmpeg_bin():
    return os.environ.get("FFMPEG_BIN") or _which("ffmpeg")


def ffprobe_bin():
    return os.environ.get("FFPROBE_BIN") or _which("ffprobe")


def _which(name: str) -> str:
    from shutil import which

    p = which(name)
    if not p:
        raise SystemExit(
            f"找不到 {name}。请先安装 ffmpeg 并确保在 PATH 中，\n"
            f"或设置环境变量 FFMPEG_BIN / FFPROBE_BIN 指向二进制路径。"
        )
    return p


def _to_wav(src_path: str, dst_path: str, *, quiet: bool = True) -> None:
    """统一转成 44100 / 单声道 / 16bit pcm wav，便于拼接与 Remotion 读取。"""
    loglevel = "error" if quiet else "info"
    subprocess.run(
        [ffmpeg_bin(), "-y", "-loglevel", loglevel, "-i", src_path,
         "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", dst_path],
        check=True,
    )


def _trim_silence(src_path: str, dst_path: str, *, quiet: bool = True) -> None:
    """去掉首尾静音，避免段与段之间留白过长。阈值保守，不切中间停顿。"""
    loglevel = "error" if quiet else "info"
    filt = (
        "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,"
        "areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08,areverse"
    )
    subprocess.run(
        [ffmpeg_bin(), "-y", "-loglevel", loglevel, "-i", src_path,
         "-af", filt, dst_path],
        check=True,
    )


def _duration(path: str) -> float:
    out = subprocess.run(
        [ffprobe_bin(), "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", path],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def _http_json(url: str, body: dict, headers: dict, timeout: int = 120) -> dict:
    data = json.dumps(body, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def _post_requests(url: str, body: dict, headers: dict, timeout: int = 120) -> dict:
    if requests is None:
        return _http_json(url, body, headers, timeout)
    resp = requests.post(url, json=body, headers=headers, timeout=timeout)
    return resp.json()


# ---------------------------------------------------------------- 本地 Voicebox
def synth_voicebox(text: str, cfg: dict, out_path: str) -> str:
    """Voicebox 本地服务：POST /generate → 返回成品 wav 路径或异步 id 后轮询取文件。

    兼容 Voicebox.app 接口：
      - 成功时可能直接返回 audio_path（本地文件）；
      - 也可能返回 id，成品落在 generations/<id>.wav，需轮询。
    generations 目录可被 VBOX_GEN_DIR 环境变量覆盖（默认 macOS App 路径）。
    """
    host = cfg.get("service_url") or "http://127.0.0.1:17493"
    profile = cfg.get("profile_id") or ""
    if not profile:
        raise SystemExit("voicebox_local 需要 profile_id（你的 Voicebox 档案 ID）")
    headers = {"Content-Type": "application/json"}
    body = {"profile_id": profile, "text": text, "language": cfg.get("language", "zh")}

    # 放行本地地址，避免代理把请求发到外网
    os.environ.setdefault("NO_PROXY", "127.0.0.1,localhost")
    os.environ.setdefault("no_proxy", "127.0.0.1,localhost")

    resp = _post_requests(host.rstrip("/") + "/generate", body, headers, timeout=1800)

    ap = resp.get("audio_path") or ""
    if ap and os.path.exists(ap):
        raw = out_path + ".raw.wav"
        _to_wav(ap, raw)
        _trim_silence(raw, out_path)
        return out_path

    gid = resp.get("id")
    if not gid:
        raise SystemExit(f"Voicebox /generate 未返回 audio_path 或 id：{resp}")
    gen_dir = cfg.get("generations_dir") or os.path.expanduser(
        "~/Library/Application Support/sh.voicebox.app/generations"
    )
    target = os.path.join(gen_dir, f"{gid}.wav")
    for _ in range(1800):  # 最多等 30 分钟
        if os.path.exists(target) and os.path.getsize(target) > 2048:
            time.sleep(0.4)
            raw = out_path + ".raw.wav"
            _to_wav(target, raw)
            _trim_silence(raw, out_path)
            return out_path
        time.sleep(1)
    raise SystemExit(f"Voicebox 超时：未生成 {target}")


# ---------------------------------------------------------------- 火山引擎
def synth_volcengine(text: str, cfg: dict, out_path: str) -> str:
    """火山引擎语音合成（声音复刻 / 大模型语音合成）。

    默认走 V3 一次性合成接口 /api/v3/tts/create（header 用 X-Api-Key）。
    若配置 version="v1"，则走旧版 /api/v1/tts（Bearer;token + appid/cluster）。
    复刻音色：把训练得到的 speaker_id（icl_/S_ 开头）填进 references[].speaker。
    """
    version = str(cfg.get("version", "v3")).lower()
    if version == "v1":
        return _synth_volc_v1(text, cfg, out_path)
    return _synth_volc_v3(text, cfg, out_path)


def _synth_volc_v3(text: str, cfg: dict, out_path: str) -> str:
    api_key = cfg.get("api_key") or os.environ.get("VOLCENGINE_API_KEY") or ""
    if not api_key:
        raise SystemExit("volcengine 需要 api_key（火山引擎控制台 > API Key 管理）。也可设环境变量 VOLCENGINE_API_KEY。")
    speaker = cfg.get("speaker_id") or ""
    if not speaker:
        raise SystemExit("volcengine 需要 speaker_id（预置音色 ID 或声音复刻得到的 icl_/S_ ID）。")

    url = "https://openspeech.bytedance.com/api/v3/tts/create"
    headers = {
        "Content-Type": "application/json",
        "X-Api-Key": api_key,
        "X-Api-Request-Id": _uuid(),
    }
    if cfg.get("resource_id"):
        headers["X-Api-Resource-Id"] = cfg["resource_id"]

    body = {
        "model": cfg.get("model", "seed-audio-1.0"),
        "text_prompt": text,
        "references": [{"speaker": speaker}],
        "audio_config": {},
    }
    ac = body["audio_config"]
    ac["encoding"] = cfg.get("format", "wav")
    ac["sample_rate"] = int(cfg.get("sample_rate", 24000))
    # 仓库约定：speed / volume / pitch = 0 表示「用默认值」，非 0 才下发比例
    speed = cfg.get("speed", 1.0)
    ac["speed_ratio"] = 1.0 if speed in (None, 0) else float(speed)
    vol = cfg.get("volume")
    if vol not in (None, 0):
        ac["volume_ratio"] = float(vol)
    pitch = cfg.get("pitch")
    if pitch not in (None, 0):
        ac["pitch_ratio"] = float(pitch)
    resp = _post_requests(url, body, headers, timeout=180)
    if resp.get("code") not in (None, 1000, 0) and "audio" not in resp and "url" not in resp:
        raise SystemExit(f"火山引擎合成失败：{resp.get('code')} {resp.get('message')}")

    audio_b64 = resp.get("audio")
    audio_url = resp.get("url")
    if audio_b64:
        import base64

        raw = out_path + ".dl"
        with open(raw, "wb") as f:
            f.write(base64.b64decode(audio_b64))
    elif audio_url:
        _download(audio_url, out_path + ".dl")
        raw = out_path + ".dl"
    else:
        raise SystemExit(f"火山引擎响应缺少 audio/url：{resp}")

    _to_wav(raw, out_path)
    return out_path


def _synth_volc_v1(text: str, cfg: dict, out_path: str) -> str:
    token = cfg.get("token") or os.environ.get("VOLCENGINE_TOKEN") or ""
    app_id = cfg.get("app_id") or ""
    if not (token and app_id):
        raise SystemExit("volcengine v1 需要 app_id 与 token（旧版控制台）。或用 version=v3 + api_key。")
    url = "https://openspeech.bytedance.com/api/v1/tts"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer;{token}",
    }
    body = {
        "app": {
            "appid": app_id,
            "token": token,
            "cluster": cfg.get("cluster", "volcano_tts"),
        },
        "user": {"uid": cfg.get("uid", "student")},
        "audio": {
            "voice_type": cfg.get("voice_type", "zh_female_xxx_moon"),
            "rate": int(cfg.get("sample_rate", 24000)),
            "encoding": cfg.get("format", "wav"),
        },
        "request": {
            "reqid": _uuid(),
            "text": text,
            "operation": "query",
        },
    }
    resp = _post_requests(url, body, headers, timeout=180)
    if resp.get("code") != 1000:
        raise SystemExit(f"火山引擎 v1 合成失败：{resp.get('code')} {resp.get('message')}")
    import base64

    raw = out_path + ".dl"
    with open(raw, "wb") as f:
        f.write(base64.b64decode(resp["data"]))
    _to_wav(raw, out_path)
    return out_path


def _download(url: str, dst: str) -> None:
    urllib.request.urlretrieve(url, dst)


def _uuid() -> str:
    import uuid

    return str(uuid.uuid4())


# ---------------------------------------------------------------- 调度
def synth(text: str, tts_cfg: dict, out_path: str) -> str:
    """按 provider 分发到对应引擎。"""
    provider = (tts_cfg.get("provider") or "voicebox_local").lower()
    engine_cfg = tts_cfg.get(provider, {})
    merged = {**tts_cfg, **engine_cfg}  # 允许字段平铺或嵌套
    if provider == "voicebox_local":
        return synth_voicebox(text, merged, out_path)
    if provider in ("volcengine", "volcano"):
        return synth_volcengine(text, merged, out_path)
    raise SystemExit(f"不支持的 provider：{provider}（支持 voicebox_local / volcengine）")
