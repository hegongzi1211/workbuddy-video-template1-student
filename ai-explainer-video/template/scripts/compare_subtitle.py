#!/usr/bin/env python3
"""字幕修前/修后对比图：同一时刻上下两行，直观看出字号是否还在跳。

用法：python3 scripts/compare_subtitle.py out/old.mp4 out/new.mp4 1.5 24.2 52.0 61.3
输出：out/字幕对比-修前修后.png
"""
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = "/tmp/_cmp_frames"
CROP = (54, 1340, 864, 1440)          # 字幕条区域
FONT_PATH = "/System/Library/Fonts/STHeiti Medium.ttc"


def grab(mp4, sec, tag):
    png = os.path.join(TMP, f"{tag}_{sec:.2f}.png")
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", mp4, "-ss", str(sec), "-frames:v", "1", png],
        check=True,
    )
    return Image.open(png).convert("RGB").crop(CROP)


def main():
    old, new = sys.argv[1], sys.argv[2]
    secs = [float(x) for x in sys.argv[3:]] or [1.5, 24.2, 52.0, 61.3]
    os.makedirs(TMP, exist_ok=True)
    font = ImageFont.truetype(FONT_PATH, 26)
    pad, lh = 26, 100 + 26
    W = 810 + pad * 2
    H = pad * 2 + len(secs) * (lh * 2 + 16)
    canvas = Image.new("RGB", (W, H), "#f6f7f9")
    d = ImageDraw.Draw(canvas)
    d.text((pad, 6), "上：修前（字号随字数缩 44→21）    下：修后（字号恒定 40）",
           font=font, fill="#0f172a")
    y = pad
    for s in secs:
        for label, mp4, tag in (("修前", old, "old"), ("修后", new, "new")):
            im = grab(mp4, s, tag)
            canvas.paste(im, (pad, y))
            d.text((pad + 4, y + 4), f"{label}  {s:.1f}s", font=font, fill="#16a88f")
            y += lh
        y += 16
    dst = os.path.join(ROOT, "out", "字幕对比-修前修后.png")
    canvas.save(dst)
    print(dst)


if __name__ == "__main__":
    main()
