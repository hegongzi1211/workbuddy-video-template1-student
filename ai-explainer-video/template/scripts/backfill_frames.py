#!/usr/bin/env python3
"""把 narration_plan.json 的真实音频时长，回填成 content.json 的场景帧数。

用法：
  python3 scripts/backfill_frames.py                # 读 narration_plan.json → content.json
  python3 scripts/backfill_frames.py --content my.json --plan my_plan.json

规则：场景帧数 = round((段长 + 0.32s 段间间隔) * 30)
     —— 拼接后的旁白是连续的，各场景时长之和 = 旁白总时长，天然对齐。
封面卡（cover）不参与旁白，保持原样。
"""
import argparse
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30
GAP = 0.32


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--content", default="content.json")
    ap.add_argument("--plan", default="narration_plan.json")
    args = ap.parse_args()

    plan = json.load(open(os.path.join(ROOT, args.plan), encoding="utf-8"))
    content = json.load(open(os.path.join(ROOT, args.content), encoding="utf-8"))

    segs = plan["segments"]
    scenes = content["scenes"]
    content_scenes = [s for s in scenes if s.get("kind") != "cover"]
    assert len(segs) == len(content_scenes), f"段数不符：plan {len(segs)} vs scenes {len(content_scenes)}"

    for seg, sc in zip(segs, content_scenes):
        sc["durationFrames"] = int(round((seg["duration"] + GAP) * FPS))
        sc["key"] = seg["key"]
        print(f'{sc.get("no") or sc["kind"]:>5}  {seg["duration"]:6.2f}s → {sc["durationFrames"]:4d} 帧  | {sc.get("heading", "")[:22]}')

    json.dump(content, open(os.path.join(ROOT, args.content), "w", encoding="utf-8"),
              ensure_ascii=False, indent=2)

    total = sum(s.get("durationFrames", 0) for s in scenes)
    cover = next((s.get("durationFrames", 0) for s in scenes if s.get("kind") == "cover"), 0)
    print(f"\n总帧数 {total} = {total / FPS:.1f}s（旁白 {plan['total']:.1f}s + 封面 {cover / FPS:.1f}s）")


if __name__ == "__main__":
    main()
