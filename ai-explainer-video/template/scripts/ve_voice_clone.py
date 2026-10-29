#!/usr/bin/env python3
"""火山引擎「声音复刻」训练 / 查询（一次性操作，与合成分离）。

合成旁白请直接用 scripts/make_narration.py（内部已调用火山引擎接口）。
本脚本只负责「克隆你的声音」这一步：上传一段干净人声 → 拿到 speaker_id。

用法：
  # 预付费音色：speaker_id 用控制台音色库创建的 ID
  python3 scripts/ve_voice_clone.py train \
      --sample my-voice.wav \
      --speaker-id S_myvoice \
      --text "这是一段用于复刻的参考文本，建议和样本内容一致。" \
      --demo-text "你好，这是我的声音复刻测试。"

  # 后付费音色：用自定义 ID（首次正式合成即转正收费）
  python3 scripts/ve_voice_clone.py train \
      --sample my-voice.wav \
      --custom-speaker-id custom_zh_myvoice \
      --demo-text "你好，这是我的声音复刻测试。"

  # 查询训练状态（status=2/4 即可用于合成）
  python3 scripts/ve_voice_clone.py query --speaker-id S_myvoice

API Key 优先级：--api-key > 环境变量 VOLCENGINE_API_KEY > tts_config.json 的 volcengine.api_key

依赖：标准库即可（urllib + base64）。
"""
import argparse
import base64
import json
import os
import sys
import uuid

CLONE_URL = "https://openspeech.bytedance.com/api/v3/tts/voice_clone"
QUERY_URL = "https://openspeech.bytedance.com/api/v3/tts/voice_clone/query"


def _api_key(cli):
    if cli.api_key:
        return cli.api_key
    if os.environ.get("VOLCENGINE_API_KEY"):
        return os.environ["VOLCENGINE_API_KEY"]
    cfg_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tts_config.json")
    if os.path.exists(cfg_path):
        cfg = json.load(open(cfg_path, encoding="utf-8"))
        return cfg.get("volcengine", {}).get("api_key") or cfg.get("api_key") or ""
    return ""


def _headers(api_key):
    return {
        "Content-Type": "application/json",
        "X-Api-Key": api_key,
        "X-Api-Request-Id": str(uuid.uuid4()),
    }


def _b64(path):
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode("ascii")


def _post(url, body, headers):
    import urllib.request

    data = json.dumps(body, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.loads(r.read().decode("utf-8"))


def _get(url, params, headers):
    import urllib.parse
    import urllib.request

    qs = urllib.parse.urlencode(params)
    req = urllib.request.Request(f"{url}?{qs}", headers=headers, method="GET")
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def train(cli, api_key):
    if not os.path.exists(cli.sample):
        raise SystemExit(f"样本文件不存在：{cli.sample}")
    body = {
        "language": 0,
        "audio": _b64(cli.sample),
    }
    if cli.speaker_id:
        body["speaker_id"] = cli.speaker_id
    if cli.custom_speaker_id:
        body["custom_speaker_id"] = cli.custom_speaker_id
    if cli.text:
        body["text"] = cli.text
    if cli.demo_text:
        body["demo_text"] = cli.demo_text
    print("提交训练…（异步，可能需数十秒到数分钟）")
    resp = _post(CLONE_URL, body, _headers(api_key))
    print(json.dumps(resp, ensure_ascii=False, indent=2))


def query(cli, api_key):
    sid = cli.speaker_id or cli.custom_speaker_id
    if not sid:
        raise SystemExit("query 需要 --speaker-id 或 --custom-speaker-id")
    resp = _get(QUERY_URL, {"speaker_id": sid}, _headers(api_key))
    print(json.dumps(resp, ensure_ascii=False, indent=2))
    st = resp.get("status")
    print(f"\nstatus={st}（2=Success / 4=Active 即可用于合成；3=Failed 需重训）")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)

    tr = sub.add_parser("train", help="训练/复刻一个声音")
    tr.add_argument("--sample", required=True, help="干净人声样本 wav（<10MB，10~60s）")
    tr.add_argument("--speaker-id", help="预付费音色：控制台创建的 ID（如 S_xxxx）")
    tr.add_argument("--custom-speaker-id", help="后付费音色：自定义 ID（首次正式合成即转正收费）")
    tr.add_argument("--text", help="样本对应的文字（建议与样本内容一致，降低 WER）")
    tr.add_argument("--demo-text", help="试听demo文本")
    tr.add_argument("--api-key", help="火山引擎 API Key（也可用环境变量 VOLCENGINE_API_KEY）")

    qy = sub.add_parser("query", help="查询训练状态")
    qy.add_argument("--speaker-id", help="预付费音色 ID")
    qy.add_argument("--custom-speaker-id", help="后付费音色 ID")
    qy.add_argument("--api-key", help="火山引擎 API Key")

    cli = ap.parse_args()
    api_key = _api_key(cli)
    if not api_key:
        raise SystemExit("缺少 API Key：用 --api-key、环境变量 VOLCENGINE_API_KEY，或在 tts_config.json 填 volcengine.api_key。")
    if cli.cmd == "train":
        train(cli, api_key)
    else:
        query(cli, api_key)


if __name__ == "__main__":
    main()
