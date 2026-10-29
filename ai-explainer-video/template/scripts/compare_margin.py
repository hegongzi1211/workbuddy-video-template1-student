#!/usr/bin/env python3
"""左右边距修前/修后对比图。

每行一组：左=修前，右=修后。帧上叠三条线：
  白色中心线 x=540（画面真正的中轴） + 两条红色虚线标出实内容左右边界。
图下标注「左边距 / 右边距」。

用法：python3 scripts/compare_margin.py out/old.mp4 out/new.mp4 25 92
输出：out/边距对比-修前修后.png
"""
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = "/tmp/_margin_cmp"
W_FULL, VIS_TOP, VIS_BOTTOM = 1080, 168, 1520
INK_TH = 700
FONT = "/System/Library/Fonts/STHeiti Medium.ttc"
SCALE = 0.42          # 帧缩略比例


def content_bbox(mp4, sec, tag):
    png = os.path.join(TMP, f"{tag}_{sec:.1f}.png")
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", mp4, "-ss", str(sec), "-frames:v", "1", png],
        check=True,
    )
    im = Image.open(png).convert("RGB")
    a = im.load()
    xs = []
    for y in range(VIS_TOP, VIS_BOTTOM, 2):
        for x in range(W_FULL):
            r, g, b = a[x, y]
            if r + g + b < INK_TH:
                xs.append(x)
    return im, min(xs), max(xs)


def main():
    old, new = sys.argv[1], sys.argv[2]
    secs = [float(x) for x in sys.argv[3:]] or [25, 92]
    os.makedirs(TMP, exist_ok=True)
    th = int(1920 * SCALE)
    tw = int(1080 * SCALE)
    font = ImageFont.truetype(FONT, 22)
    pad, gap, cap = 20, 24, 44
    canvas = Image.new("RGB", (pad * 2 + tw * 2 + gap, pad + len(secs) * (th + cap + 12)), "#f6f7f9")
    d = ImageDraw.Draw(canvas)
    y = pad
    for s in secs:
        for col, (mp4, tag, label) in enumerate([(old, "old", "修前"), (new, "new", "修后")]):
            im, x0, x1 = content_bbox(mp4, s, tag)
            thumb = im.resize((tw, th))
            x_off = pad + col * (tw + gap)
            canvas.paste(thumb, (x_off, y))
            dd = ImageDraw.Draw(canvas)
            # 中心线（画面真正中轴 540）
            cx = x_off + int(540 * SCALE)
            dd.line([(cx, y), (cx, y + th)], fill=(120, 120, 120), width=1)
            # 实内容左右边界
            for xx, color in ((x0, (230, 60, 60)), (x1, (230, 60, 60))):
                px = x_off + int(xx * SCALE)
                for yy in range(y, y + th, 12):
                    dd.line([(px, yy), (px, yy + 6)], fill=color, width=2)
            lm, rm = x0, W_FULL - x1
            dd.text((x_off + 6, y + th + 8), f"{label} {s:.0f}s   左边距 {lm}  右边距 {rm}",
                    font=font, fill=(15, 23, 42))
        y += th + cap + 12
    dst = os.path.join(ROOT, "out", "边距对比-修前修后.png")
    canvas.save(dst)
    print(dst)


if __name__ == "__main__":
    main()
