#!/usr/bin/env python3
"""
底部四层间距体检 —— 卡片底 / 字幕胶囊 / 页脚分隔线 / 页脚文字

为什么单独写一个脚本：
  「字幕和页脚挤在一块」只有量数据才定位得到。踩过的坑：
    旧版 subtitle.y=1448 → 胶囊底 1522，而页脚分隔线在 1524、页脚文字在 1536，
    胶囊与页脚线之间只剩 2px，三块视觉上糊成一条；
    页脚文字底还越过了可见底线 1560。
  而页脚已贴死底界、无法下移，只能从卡片里让出高度。

做法（配置驱动 + 抽帧实证）：
  1. 从 src/data/defaults.ts 读权威几何（别在脚本里复写一份，否则改了配置忘了改脚本）；
  2. 抽帧量实际墨色行，确认四层真的渲染在配置位置上；
  3. 按配置算四个间隙并判定。

用法：
    python3 scripts/check_bottom.py out/xxx.mp4 18 30.5 45.5 56.5
"""
import os
import re
import subprocess
import sys
import tempfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULTS = os.path.join(ROOT, "src", "data", "defaults.ts")

W_FULL = 1080
INK_TH = 700          # 三通道之和 < 700 判为墨色
CARD_LINE_MIN = 600   # 卡片底边框：接近整卡宽的水平线（卡内元素最宽只有 640 的进度条，且高 8px）

# 判定阈值（实测标定：当前配置下为 28 / 35 / 16 / 18）
MIN_G_CARD_SUB = 20   # 卡片底 → 字幕胶囊顶
MIN_G_SUB_LINE = 20   # 字幕胶囊底 → 页脚分隔线
MIN_G_LINE_FOOT = 10  # 页脚分隔线 → 页脚文字顶
MIN_G_FOOT_EDGE = 8   # 页脚文字底 → 可见底线


def read_geometry():
    """从 defaults.ts 解析权威坐标，避免脚本与配置各写一份。"""
    s = open(DEFAULTS, encoding="utf-8").read()

    def grab(pattern, name):
        m = re.search(pattern, s, re.S)
        if not m:
            raise SystemExit(f"✗ 解析 defaults.ts 失败：找不到 {name}")
        return int(m.group(1))

    card_y = grab(r"card:\s*\{[^}]*?\by:\s*(\d+)", "LAYOUT.card.y")
    card_h = grab(r"card:\s*\{[^}]*?\bh:\s*(\d+)", "LAYOUT.card.h")
    sub_y = grab(r"subtitle:\s*\{[^}]*?\by:\s*(\d+)", "LAYOUT.subtitle.y")
    sub_fs = grab(r"subtitle:\s*\{[^}]*?fontSize:\s*(\d+)", "LAYOUT.subtitle.fontSize")
    foot_y = grab(r"footer:\s*\{[^}]*?\by:\s*(\d+)", "LAYOUT.footer.y")
    foot_fs = grab(r"footer:\s*\{[^}]*?fontSize:\s*(\d+)", "LAYOUT.footer.fontSize")
    line_y = grab(r"footer:\s*\{[^}]*?lineY:\s*(\d+)", "LAYOUT.footer.lineY")
    # 底界 = 对称锚点 CONTENT_BOX.bottom（不是 VISIBLE.bottom：那是抖音浮层起点，
    # 比内容底更靠上，拿它当底界会把「合法下留白」算成负数越界）
    vis_bottom = grab(r"CONTENT_BOX\s*=\s*\{[^}]*?bottom:\s*(\d+)", "CONTENT_BOX.bottom")
    return dict(
        card_bottom=card_y + card_h,
        sub_y=sub_y,
        capsule_h=round(sub_fs * 1.2) + 24,      # lineHeight 1.2 + padding 12×2
        foot_y=foot_y,
        foot_h=round(foot_fs * 1.35),
        line_y=line_y,
        vis_bottom=vis_bottom,
    )


def ink_rows(a, y0, y1):
    return {y: sum(1 for x in range(W_FULL) if sum(a[x, y]) < INK_TH) for y in range(y0, y1)}


def _load_frame(path, sec):
    """png/jpg 直接读；视频抽指定秒的帧。"""
    if path.lower().endswith((".png", ".jpg", ".jpeg")):
        return Image.open(path).convert("RGB")
    with tempfile.TemporaryDirectory() as td:
        png = os.path.join(td, "f.png")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", path,
                        "-ss", str(sec), "-frames:v", "1", png], check=True)
        return Image.open(png).convert("RGB")


def measure(path, sec, g):
    a = _load_frame(path, sec).load()

    # 卡片底边框：配置位置 ±30 内、墨色最多的那条超宽细线
    # （±30 是刻意的窄窗：卡内进度条宽 640 但位于卡底上方 66px，落不进窗内；
    #   若这里找不到，说明「渲染出来的版式 ≠ defaults.ts 的配置」——很可能拿旧成片当新成片验了）
    #
    # 必须取「墨色最多」而不是「最靠下」：字幕胶囊顶边框（宽 ~670）也落在 ±30 窗口内，
    # 取最靠下会把它误当成卡片底边（实测卡底 n≈794 vs 胶囊顶 n≈670），
    # 于是「卡片↔胶囊」被算成 0，误报成片不达标。
    win = ink_rows(a, g["card_bottom"] - 30, g["card_bottom"] + 30)
    cand = [y for y, n in win.items() if n >= CARD_LINE_MIN]
    card_row = max(cand, key=lambda y: win[y]) if cand else None
    card_n = win.get(card_row, 0) if card_row else 0

    # 页脚分隔线：配置位置 ±10 内墨色最多的那一行
    win = ink_rows(a, g["line_y"] - 10, g["line_y"] + 10)
    line_row, line_n = (max(win.items(), key=lambda kv: kv[1]) if win else (None, 0))

    # 字幕文字带：胶囊内部（顶 +6 起）到胶囊底
    lo, hi = g["sub_y"] + 6, g["sub_y"] + g["capsule_h"]
    rows = [y for y, n in ink_rows(a, lo, hi).items() if n >= 12]
    sub_top, sub_bot = (min(rows), max(rows)) if rows else (None, None)

    # 页脚文字带：分隔线以下
    lo, hi = g["line_y"] + 8, g["line_y"] + 8 + g["foot_h"] + 20
    rows = [y for y, n in ink_rows(a, lo, hi).items() if n >= 12]
    foot_top, foot_bot = (min(rows), max(rows)) if rows else (None, None)

    return dict(card_row=card_row, card_n=card_n, line_row=line_row, line_n=line_n,
                sub_top=sub_top, sub_bot=sub_bot, foot_top=foot_top, foot_bot=foot_bot)


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    path = sys.argv[1]
    secs = [float(s) for s in sys.argv[2:]]
    g = read_geometry()

    cap_top, cap_bot = g["sub_y"], g["sub_y"] + g["capsule_h"]
    foot_bot_plan = g["foot_y"] + g["foot_h"]

    print(f"底部四层间距体检 · {os.path.basename(path)}")
    print(f"配置（读自 defaults.ts）：卡片底 {g['card_bottom']} | 字幕胶囊 {cap_top}~{cap_bot}(h{g['capsule_h']}) "
          f"| 页脚线 {g['line_y']} | 页脚字 {g['foot_y']}~{foot_bot_plan} | 底界 {g['vis_bottom']}")
    print(f"计划间隙：卡片→胶囊 {cap_top - g['card_bottom']} / 胶囊→页脚线 {g['line_y'] - cap_bot} / "
          f"页脚线→页脚字 {g['foot_y'] - g['line_y']} / 页脚字→底界 {g['vis_bottom'] - foot_bot_plan}")
    print(f"下限：{MIN_G_CARD_SUB} / {MIN_G_SUB_LINE} / {MIN_G_LINE_FOOT} / {MIN_G_FOOT_EDGE}")
    print("-" * 92)

    bad = []
    for s in secs:
        m = measure(path, s, g)
        if m["card_row"] is None:
            print(f"{s:>6.2f}s  ⚠ 配置位置 {g['card_bottom']} 附近找不到卡片底边框"
                  f"（可能是封面/片尾卡；若每帧都这样，说明该成片不是按当前 defaults.ts 渲的）")
            bad.append(s)
            continue
        if m["line_n"] < 250:
            print(f"{s:>6.2f}s  ⚠ 配置位置 {g['line_y']} 附近找不到页脚分隔线"
                  f"（渲染与配置不符）")
            bad.append(s)
            continue
        cb = m["card_row"]
        g1 = cap_top - cb
        g2 = g["line_y"] - cap_bot
        g3 = m["foot_top"] - m["line_row"] if m["foot_top"] else None
        g4 = g["vis_bottom"] - m["foot_bot"] if m["foot_bot"] else None

        flags = []
        if g1 < MIN_G_CARD_SUB:
            flags.append(f"卡片↔胶囊 {g1}")
        if g2 < MIN_G_SUB_LINE:
            flags.append(f"胶囊↔页脚线 {g2}")
        if g3 is not None and g3 < MIN_G_LINE_FOOT:
            flags.append(f"页脚线↔页脚字 {g3}")
        if g4 is not None and g4 < MIN_G_FOOT_EDGE:
            flags.append(f"页脚字↔底界 {g4}")

        # 实证：字幕文字是否真的落在胶囊内（无字幕的帧不算错——旁白句间本就有空档）
        if m["sub_top"] is None:
            inside = None
        else:
            inside = m["sub_top"] >= cap_top and m["sub_bot"] <= cap_bot + 2

        tag = "（本帧无字幕）" if inside is None else ("字在胶囊内✓" if inside else "⚠字溢出胶囊")
        print(f"{s:>6.2f}s  实测 卡底 {cb}(n={m['card_n']}) 字幕字 {m['sub_top']}~{m['sub_bot']} "
              f"页脚线 {m['line_row']}(n={m['line_n']}) 页脚字 {m['foot_top']}~{m['foot_bot']} "
              f"| 间隙 {g1}/{g2}/{g3}/{g4} {tag}"
              + (f"  ⚠ {'、'.join(flags)}" if flags else "  ✓"))
        if flags or inside is False:
            bad.append(s)

    print("-" * 92)
    if bad:
        print(f"✗ {len(bad)} 帧不达标：{'、'.join(f'{s}s' for s in bad)}")
        sys.exit(2)
    print("✓ 全部达标：四层互不挤压，页面元素各自落在设计位置上")


if __name__ == "__main__":
    main()
