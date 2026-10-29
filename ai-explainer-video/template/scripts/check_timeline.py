#!/usr/bin/env python3
"""渲染前守卫：确认 src/data/narration-timeline.json 与 content.json 是同一支片子的。

为什么需要：narration-timeline.json 只有一份（全工程共用）。
如果 build_timeline.py 因故失败（例如旁白没生成），渲染不会报错，
会拿上一次生成的（另一支片子的）时间轴跑完 —— 成片能出，但字幕/翻面全错位，
属于最难发现的废片。渲染前必须过这道校验。

用法：python3 scripts/check_timeline.py
      python3 scripts/check_timeline.py --content my.json
"""
import argparse
import io
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from subtitle_split import split_narration  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def tokens(s):
    return re.sub(r"[\s，。！？、；：,.!?;:—…·\"“”‘’()（）]", "", s or "")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--content", default="content.json")
    args = ap.parse_args()

    content = json.load(io.open(os.path.join(ROOT, args.content), encoding="utf-8"))
    tl = json.load(io.open(os.path.join(ROOT, "src", "data", "narration-timeline.json"), encoding="utf-8"))
    scenes = [s for s in content["scenes"] if s.get("kind") != "cover"]
    keys = list(tl["scenes"].keys())

    errs = []
    if len(keys) != len(scenes):
        errs.append(f"段数不一致：content 非封面场景 {len(scenes)} 个，时间轴 {len(keys)} 段 {keys}")
    else:
        for sc, k in zip(scenes, keys):
            txt = sc.get("narration") or sc.get("subtitle") or ""
            want = split_narration(txt)
            got = [l["text"] for l in tl["scenes"][k]["lines"]]
            if [tokens(x) for x in want] != [tokens(x) for x in got]:
                errs.append(
                    f"[{k}] 字幕与当前切句不一致\n"
                    f"     时间轴：{got}\n     应为　：{want}"
                )

    if errs:
        print(f"✗ 时间轴与 {args.content} 不匹配，禁止渲染：")
        for e in errs:
            print("  - " + e)
        sys.exit(1)

    last_line_end = tl["scenes"][keys[-1]]["lines"][-1]["e"]
    frames = sum(s.get("durationFrames", 0) for s in content["scenes"])
    print(
        f"✓ 时间轴与 {args.content} 匹配：{len(keys)} 段，"
        f"片长 {frames / tl['fps']:.2f}s，末句结束 {last_line_end:.2f}s"
    )
    if abs(frames / tl["fps"] - last_line_end) > 3:
        print(f"  ⚠ 片长与末句差 {frames / tl['fps'] - last_line_end:+.2f}s，确认片尾留白是否正常")


if __name__ == "__main__":
    main()
