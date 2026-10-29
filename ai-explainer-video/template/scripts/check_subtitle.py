#!/usr/bin/env python3
"""字幕体检：字号是否一致 + 是否单行 + 是否越界。

做法：抽若干帧 → 裁出字幕条区域 → 找「深色像素」的外接框。
  - 字号一致  ⇒ 各帧文字外接框高度相同（同一字号，中文字高恒定）
  - 单行     ⇒ 外接框高度 ≈ 单倍行高（不会突然翻倍）
  - 不越界   ⇒ 外接框左右落在内容区内、底部不压页脚线

用法：python3 scripts/check_subtitle.py out/xxx.mp4 3 8 14 20 26 33 40 48 55 60
"""
import os
import subprocess
import sys

from PIL import Image

import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = "/tmp/_subtitle_frames"

# 字幕区全部从 defaults.ts 解析（曾硬编码 1400..1499，改一次几何脚本就作废，
# 表现为「所有帧都报无字幕」——其实是裁切窗口还停在旧位置）
def _geom():
    s = open(os.path.join(ROOT, "src/data/defaults.ts"), encoding="utf-8").read()

    def g(p, n):
        m = re.search(p, s, re.S)
        if not m:
            raise SystemExit(f"✗ 解析 defaults.ts 失败：找不到 {n}")
        return int(m.group(1))

    sub_y = g(r"subtitle:\s*\{[^}]*?\by:\s*(\d+)", "subtitle.y")
    sub_fs = g(r"subtitle:\s*\{[^}]*?fontSize:\s*(\d+)", "subtitle.fontSize")
    line_y = g(r"footer:\s*\{[^}]*?lineY:\s*(\d+)", "footer.lineY")
    return sub_y, sub_fs, line_y

SUB_Y, SUB_FS, FOOTER_LINE_Y = _geom()
SUB_X0, SUB_X1 = 84, 996
# 只裁字幕条本身：裁宽了会把页脚文字一起框进来
SUB_Y0, SUB_Y1 = SUB_Y + 6, SUB_Y + round(SUB_FS * 1.2) + 24
SAFE_RIGHT = 918            # 平台可见区右界

# 实心字阈值：白底 + ink 深灰字。放宽到 700 会把胶囊描边和投影也算进来，
# 外接框就会被阴影顶到裁切边界，量出来的「字高」全是假的。
INK_TH = 250


def frame_height_at(sec: float) -> tuple:
    """返回 (文字高, 左, 右, 上, 下)；没有字幕时返回 None。"""
    png = os.path.join(TMP, f"f_{sec:.2f}.png")
    subprocess.run(
        # 精确 seek（-ss 放 -i 之后）：快速 seek 会漂到关键帧，短句（0.5s）会整帧错过
        ["ffmpeg", "-y", "-v", "error", "-i", sys.argv[1], "-ss", str(sec),
         "-frames:v", "1", png],
        check=True,
    )
    im = Image.open(png).convert("RGB").crop((SUB_X0, SUB_Y0, SUB_X1, SUB_Y1))
    a = im.load()
    W, H = im.size
    xs, ys = [], []
    for y in range(H):
        for x in range(W):
            r, g, b = a[x, y]
            if r + g + b < INK_TH:
                xs.append(x)
                ys.append(y)
    if not xs:
        return None
    return (
        max(ys) - min(ys) + 1,
        min(xs) + SUB_X0,
        max(xs) + SUB_X0,
        min(ys) + SUB_Y0,
        max(ys) + SUB_Y0,
    )


def main():
    mp4 = sys.argv[1]
    secs = [float(x) for x in sys.argv[2:]] or [3, 8, 14, 20, 26, 33, 40, 48, 55, 60]
    os.makedirs(TMP, exist_ok=True)
    print(f"{'时刻':>6}  {'字高':>5}  {'左':>4} {'右':>4}  {'上':>5} {'下':>5}  判定")
    heights, bad = [], []
    for s in secs:
        r = frame_height_at(s)
        if r is None:
            print(f"{s:6.2f}  （无字幕）")
            continue
        h, x0, x1, y0, y1 = r
        heights.append(h)
        flags = []
        if x1 > SAFE_RIGHT:
            flags.append("右越界")
        if y1 > FOOTER_LINE_Y:
            flags.append("压页脚")
        if flags:
            bad.append((s, flags))
        print(f"{s:6.2f}  {h:5d}  {x0:4d} {x1:4d}  {y0:5d} {y1:5d}  {' '.join(flags) or 'ok'}")

    if heights:
        lo, hi = min(heights), max(heights)
        print(f"\n字高区间 {lo} ~ {hi}（差 {hi - lo}px）")
        print("字号一致 ✓" if hi - lo <= 4 else f"字号不一致 ✗ 差 {hi - lo}px")
    print("无越界 ✓" if not bad else f"越界 {len(bad)} 处 ✗ {bad}")


if __name__ == "__main__":
    main()
