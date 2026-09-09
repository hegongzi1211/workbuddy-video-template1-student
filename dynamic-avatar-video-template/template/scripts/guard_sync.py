#!/usr/bin/env python3
"""同步守卫：检查 content.json 的总时长是否覆盖到最后一条字幕结束帧。
若总时长 < 最后字幕结束帧，说明存在「口播没说完就跳片尾」的截断风险，脚本会
算出最后场景应修正到的精确帧数并退出码非 0，强制在渲染前修掉。

用法：python3 scripts/guard_sync.py
依赖：content.json、generated/captions.json
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content.json"
CAPTIONS = ROOT / "generated" / "captions.json"
POST_NARRATION_HOLD = 15  # 与 verify-sync.mjs 中的片尾留白一致（帧）


def main() -> None:
    if not CONTENT.is_file():
        print("content.json 不存在")
        sys.exit(2)
    if not CAPTIONS.is_file():
        print("generated/captions.json 不存在，请先 build:narration")
        sys.exit(2)

    content = json.loads(CONTENT.read_text(encoding="utf-8"))
    captions = json.loads(CAPTIONS.read_text(encoding="utf-8")).get("captions", [])

    scenes = content.get("scenes", [])
    total_frames = sum(int(s.get("durationFrames", 0)) for s in scenes)
    last_caption_end = max(int(c.get("end", 0)) for c in captions) if captions else 0
    required_body = last_caption_end + POST_NARRATION_HOLD

    print(f"场景数={len(scenes)} | 总时长帧={total_frames} | 最后字幕结束帧={last_caption_end} | 要求正文帧≈{required_body}")

    if total_frames < required_body:
        shortfall = required_body - total_frames
        # 把短缺摊到最后一个正文/CTA 场景，给出精确修正值
        last = scenes[-1]
        fixed = int(last.get("durationFrames", 0)) + shortfall
        print(f"FAIL: 总时长比最后字幕早 {shortfall} 帧 → 口播会被截断！")
        print(f"      建议把最后一个场景「{last.get('kind', last.get('type', '?'))}」的 durationFrames 改为 {fixed}")
        sys.exit(1)

    print(f"PASS: 总时长覆盖到最后字幕之后，无提前跳片尾风险（余量 {total_frames - required_body} 帧）。")


if __name__ == "__main__":
    main()
