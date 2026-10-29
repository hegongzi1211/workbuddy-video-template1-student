#!/usr/bin/env python3
"""逐段合成旁白 → public/narration.wav + narration_plan.json

读取 content.json（或 --content 指定的文件）里每个场景的 narration 字段，
用 tts_config.json（或 --config 指定）配的引擎逐段合成，拼接成整轨旁白。
随后用 scripts/backfill_frames.py 把真实时长回填进 content，再跑
scripts/build_timeline.py 生成字幕时间轴。

用法：
  python3 scripts/make_narration.py                  # 读 tts_config.json + content.json
  python3 scripts/make_narration.py --content my.json --config my_tts.json
  python3 scripts/make_narration.py --dry-run        # 只打印会合成哪些段，不真合成
  python3 scripts/make_narration.py --only s01       # 只重合成某一场景（key）

音频后端二选一（在 tts_config.json 的 provider 切换，与仓库其他 skill 约定一致）：
  - "voicebox_local" ：本机 Voicebox 服务（默认 http://127.0.0.1:17493）
  - "volcengine"     ：火山引擎云端（声音复刻 / 大模型语音合成）

依赖：requests（火山引擎需要；Voicebox 走标准库即可）、ffmpeg（PATH 或 FFMPEG_BIN 环境变量）。
"""
import argparse
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public")
SEGDIR = os.path.join(PUB, "seg")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tts  # noqa: E402

GAP = 0.32  # 段间静音秒数（与 backfill_frames.py 保持一致）


def find_config(explicit):
    if explicit:
        return explicit
    # 兼容本 skill 的 tts_config.json，也兼容仓库其他 skill 的 audio-pipeline.json 命名
    for cand in ("tts_config.json", "audio-pipeline.json", "tts_config.example.json"):
        p = os.path.join(ROOT, cand)
        if os.path.exists(p):
            if cand.endswith("example.json"):
                print("⚠ 未找到 tts_config.json，使用示例配置（含占位符，需先填好 api_key / profile_id）。")
            return p
    raise SystemExit(
        "找不到 tts_config.json，请先复制 tts_config.example.json 为 tts_config.json 并填好。\n"
        "（也可直接复用仓库其他 skill 的 audio-pipeline.json，字段约定一致。）"
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--content", default="content.json")
    ap.add_argument("--config", default=None)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--only", default=None, help="只重合成该 key（如 s01）")
    args = ap.parse_args()

    cfg_path = find_config(args.config)
    tts_cfg = json.load(open(os.path.join(ROOT, cfg_path), encoding="utf-8"))
    content = json.load(open(os.path.join(ROOT, args.content), encoding="utf-8"))

    # 非封面场景按顺序编号 key = s00, s01 ...（也可在场景里写 "key" 字段覆盖）
    scenes = []
    idx = 0
    for sc in content["scenes"]:
        if sc.get("kind") == "cover":
            continue
        key = sc.get("key") or f"s{idx:02d}"
        idx += 1
        scenes.append((key, sc))

    print(f"TTS 引擎：{tts_cfg.get('provider')}（配置：{os.path.basename(cfg_path)}）")
    print(f"待合成 {len(scenes)} 段：{[k for k, _ in scenes]}")

    os.makedirs(SEGDIR, exist_ok=True)
    rows = []
    for key, sc in scenes:
        text = (sc.get("narration") or "").strip() or (sc.get("subtitle") or "").strip()
        if not text:
            raise SystemExit(f"场景 {key} 缺少 narration / subtitle 文本，无法合成。")
        if args.only and key != args.only:
            rows.append({"key": key, "file": f"seg/{key}.wav", "duration": _dur_cached(key)})
            continue

        out = os.path.join(SEGDIR, f"{key}.wav")
        if args.dry_run:
            print(f"  [dry] {key}: {text[:30]}…")
            rows.append({"key": key, "file": f"seg/{key}.wav", "duration": 0.0})
            continue

        print(f"== synth {key} …", flush=True)
        tts.synth(text, tts_cfg, out)
        dur = tts._duration(out)
        print(f"   → {out}  {dur:.2f}s", flush=True)
        rows.append({"key": key, "file": f"seg/{key}.wav", "duration": round(dur, 3)})

    if args.dry_run:
        return

    # 拼接（每段之间留 GAP 秒静音）
    concat_list = os.path.join(SEGDIR, "concat.txt")
    gap = os.path.join(SEGDIR, "_gap.wav")
    subprocess.run(
        [tts.ffmpeg_bin(), "-y", "-loglevel", "error", "-f", "lavfi",
         "-i", "anullsrc=r=44100:cl=mono", "-t", str(GAP), gap],
        check=True,
    )
    with open(concat_list, "w", encoding="utf-8") as f:
        for i, r in enumerate(rows):
            if i:
                f.write(f"file '{gap}'\n")
            f.write(f"file '{os.path.join(PUB, r['file'])}'\n")
    narration = os.path.join(PUB, "narration.wav")
    subprocess.run(
        [tts.ffmpeg_bin(), "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
         "-i", concat_list, "-c", "copy", narration],
        check=True,
    )

    # 逐段起点（秒）：段长 + 段间 GAP
    t = 0.0
    plan = []
    for r in rows:
        plan.append({"key": r["key"], "start": round(t, 3), "duration": round(r["duration"], 3)})
        t += r["duration"] + GAP
    total = tts._duration(narration)
    with open(os.path.join(ROOT, "narration_plan.json"), "w", encoding="utf-8") as f:
        json.dump({"total": round(total, 3), "segments": plan}, f, ensure_ascii=False, indent=1)

    print(f"\n=== narration.wav: {total:.2f}s ===")
    for p in plan:
        print(f"  {p['key']:6s} {p['start']:7.2f}s → {p['duration']:6.2f}s")


def _dur_cached(key):
    p = os.path.join(SEGDIR, f"{key}.wav")
    if os.path.exists(p):
        return round(tts._duration(p), 3)
    return 0.0


if __name__ == "__main__":
    main()
