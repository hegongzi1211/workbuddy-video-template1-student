#!/usr/bin/env python3
"""边距体检：内容在画面里是否左右居中、上下居中。

口径（关键，之前就错在这里）：
  - 抖音右侧那列按钮是**浮层**，视频按 1080 全幅铺满播放，画面不会被裁。
    所以「左右是否居中」必须相对**整幅 1080** 算，不是相对「去掉按钮栏后的 918」。
  - 左右边距 = left − 0 与 1080 − right，两者应相等；同时 right 不能超过 918（否则被按钮栏压）。
  - 上下边距 = top − 0 与 1920 − bottom（**相对整幅画面**，这是用户实际看到的口径）。
    关键：3:4 裁切窗口（240..1680）的中心也是 960，与全画面中心重合，
    所以全画面对称 ⇒ 3:4 窗口也自动对称，不需要两套标准。
    旧口径用 top−120 / 1560−bottom 是错的：它把抖音底部 UI 覆盖区当成"不是留白"，
    导致成片实测「上 120 / 下 377」这种严重靠上的版式却被判为合格。

用法：python3 scripts/check_margin.py out/xxx.mp4 3 12 35 70 92
"""
import os
import subprocess
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = "/tmp/_margin_frames"

W_FULL = 1080          # 画面全宽（视频全幅播放，不被裁）
H_FULL = 1920          # 画面全高：上下边距相对整幅算
BTN_LEFT = 1000        # 卡片右界 996 + 投影容差（文字右界仍锁 918）
# 3:4 裁切窗口（平台按中心裁 1080×1440 时显示的范围），用于交叉验证
CROP_TOP, CROP_BOTTOM = 240, 1680
# 实内容阈值：必须 <700。用 730 会把卡片投影和浅色光环算成内容，误报越界。
INK_TH = 700


def scan(mp4, sec):
    png = os.path.join(TMP, f"m_{sec:.2f}.png")
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", mp4, "-ss", str(sec), "-frames:v", "1", png],
        check=True,
    )
    im = Image.open(png).convert("RGB")
    a = im.load()
    xs, ys = [], []
    for y in range(H_FULL):
        for x in range(W_FULL):
            r, g, b = a[x, y]
            if r + g + b < INK_TH:
                xs.append(x)
                ys.append(y)
    if not xs:
        return None
    return min(xs), max(xs), min(ys), max(ys)


def main():
    mp4 = sys.argv[1]
    secs = [float(x) for x in sys.argv[2:]] or [3, 12, 35, 70, 92]
    os.makedirs(TMP, exist_ok=True)
    print(f"{'时刻':>6} {'左':>5} {'右':>5} {'上':>5} {'下':>5} │ {'左边距':>6} {'右边距':>6} {'差':>4} │ {'上边距':>6} {'下边距':>6} {'差':>5} │ {'3:4上':>6} {'3:4下':>6}")
    lms, rms, tms, bms, bad = [], [], [], [], []
    for s in secs:
        r = scan(mp4, s)
        if not r:
            print(f"{s:6.2f} （无内容）")
            continue
        x0, x1, y0, y1 = r
        lm, rm = x0, W_FULL - x1
        tm, bm = y0, H_FULL - y1          # 相对整幅画面
        ct, cb = y0 - CROP_TOP, CROP_BOTTOM - y1   # 3:4 裁切窗口口径（交叉验证）
        lms.append(lm)
        rms.append(rm)
        tms.append(tm)
        bms.append(bm)
        # 卡片投影会往外扩 3~4px（左右都扩，所以不影响居中判定），扣掉再比
        if x1 - 4 > BTN_LEFT:
            bad.append((s, f"右界 {x1} 超出按钮栏左缘 918 太多（已扣 4px 投影）"))
        print(f"{s:6.2f} {x0:5d} {x1:5d} {y0:5d} {y1:5d} │ {lm:6d} {rm:6d} {lm - rm:+4d} │ {tm:6d} {bm:6d} {tm - bm:+5d} │ {ct:6d} {cb:6d}")
    if lms:
        n = len(lms)
        print(f"\n左右边距均值：左 {sum(lms)/n:.0f} / 右 {sum(rms)/n:.0f}")
        d = abs(sum(lms) / n - sum(rms) / n)
        print("左右平衡 ✓" if d <= 12 else f"左右不平衡 ✗ 差 {d:.0f}px")
        print(f"上下边距均值（整幅）：上 {sum(tms)/n:.0f} / 下 {sum(bms)/n:.0f}")
        dv = abs(sum(tms) / n - sum(bms) / n)
        print("上下平衡 ✓" if dv <= 14 else f"上下不平衡 ✗ 差 {dv:.0f}px（内容偏{'上' if sum(tms) < sum(bms) else '下'}）")
    print("未压按钮栏 ✓" if not bad else f"✗ {bad}")


if __name__ == "__main__":
    main()
