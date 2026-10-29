#!/usr/bin/env python3
"""中文字体选择器（生成对比图/标注图时必须用）。

踩过的坑：直接写 `ImageFont.truetype("/System/Library/Fonts/PingFang.ttc", 30)`
在 macOS 上会渲染成 **豆腐块（□）** —— 这个 .ttc 的默认 index 不带简中字形，
PIL 不报错、图照出，只是字全变方块，很难当场发现。

正确做法：候选表 + 实际渲染校验（拿「上」和 U+FFFF 比位图），挑第一个真能出中文字的。

用法：
    from cjk_font import font
    d.text((x, y), "上留白 365px", fill=(0,0,0), font=font(30))
"""
from PIL import ImageFont

CANDIDATES = [
    "/System/Library/Fonts/Hiragino Sans GB.ttc",          # 实测可用
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
    "/System/Library/Fonts/Supplemental/Songti.ttc",
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
]


def _renders_cjk(f) -> bool:
    """能画出「上」且它与未定义码位的位图不同 → 字体真的带中文字形。"""
    try:
        a = f.getmask("上")
        b = f.getmask("\uffff")
        return a.size[0] > 0 and (a.size != b.size or bytes(a) != bytes(b))
    except Exception:
        return False


def font(size: int):
    for p in CANDIDATES:
        try:
            f = ImageFont.truetype(p, size)
        except Exception:
            continue
        if _renders_cjk(f):
            return f
    return ImageFont.load_default()


if __name__ == "__main__":
    f = font(30)
    print("选用字体:", f.getname())
