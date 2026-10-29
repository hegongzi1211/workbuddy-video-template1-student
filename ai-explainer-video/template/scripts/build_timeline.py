#!/usr/bin/env python3
"""生成「真实语音时间轴」src/data/narration-timeline.json。

两种模式：
  （默认，有音频）读 public/narration.wav + narration_plan.json，用短时能量量出
        每句真实有声区间，让字幕/要点弹出严格跟着配音走。
  --estimate（无音频）按旁白文本长度估算时长，生成可用的时间轴，
        便于「还没配 TTS 就先渲染验证工具链」。

用法：
  python3 scripts/build_timeline.py                # 读 content.json + narration.wav
  python3 scripts/build_timeline.py --content my.json
  python3 scripts/build_timeline.py --estimate     # 无音频，文本估算

引导语翻面（hook → 方案页）与片尾翻面（关注卡）的锚点：
  - 优先用 content 里 hook.opening.switchFrame / endcard.switchFrame（音频模式会回写真实值）；
  - 引导语翻面关键词取 content 顶层 hookSwitchKeywords（默认 ["差的","接下来","诀窍","拆成"]）。
"""
import argparse
import json
import os
import sys
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from subtitle_split import split_narration  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30
COVER_SEC = 0.5  # 封面卡占 15 帧，旁白整体后移

DEFAULT_HOOK_KW = ["差的", "接下来", "诀窍", "拆成", "其实就"]


def net_len(s):
    """发音时长权重（不按字符数）：中文 1.0，ASCII 约 0.42。"""
    import re

    total = 0.0
    for ch in re.sub(r"[\s，。！？、；：,.!?;:\-—…·\"“”‘’()（）]", "", s):
        total += 1.0 if ord(ch) > 0x2000 else 0.42
    return max(1.0, total)


# ---------------------------------------------------------------- 音频分析
def voiced_segments(path, thr_db=-42.0, min_gap=0.12):
    with wave.open(path, "rb") as w:
        sr, n, ch, sw = w.getframerate(), w.getnframes(), w.getnchannels(), w.getsampwidth()
        raw = w.readframes(n)
    a = np.frombuffer(raw, dtype="<i2").astype(np.float32)
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    a /= 32768.0
    hop = int(sr * 0.01)
    frames = len(a) // hop
    env = np.array([np.sqrt((a[i * hop:(i + 1) * hop] ** 2).mean() + 1e-12) for i in range(frames)])
    voiced = 20 * np.log10(env + 1e-12) > thr_db
    min_gap_f = int(min_gap / 0.01)
    segs, i = [], 0
    while i < frames:
        if not voiced[i]:
            i += 1
            continue
        j = i
        while j < frames:
            if voiced[j]:
                j += 1
            else:
                k = j
                while k < frames and not voiced[k]:
                    k += 1
                if k - j >= min_gap_f or k >= frames:
                    break
                j = k
        segs.append((i * 0.01, j * 0.01))
        i = j
    return [s for s in segs if s[1] - s[0] > 0.06]


def build_from_audio(content, audio_path, plan):
    voiced = voiced_segments(audio_path)
    print(f"[audio] 有声区间 {len(voiced)} 段，音频总长 {voiced[-1][1]:.2f}s")

    scenes = [s for s in content["scenes"] if s.get("kind") != "cover"]
    assert len(scenes) == len(plan["segments"]), "段数与场景数不一致"

    timeline, anchor = {}, {}
    for seg, sc in zip(plan["segments"], scenes):
        s0, s1 = seg["start"], seg["start"] + seg["duration"]
        vs = [(a, b) for a, b in voiced if s0 - 0.06 <= (a + b) / 2 <= s1 + 0.06]
        if not vs:
            continue
        text = sc.get("narration") or sc.get("subtitle") or ""
        lines = split_narration(text)
        weights = [net_len(x) for x in lines]
        bounds = _solve_bounds(vs, weights) or _fallback(vs, weights)
        rel = [(round(a + COVER_SEC, 3), round(b + COVER_SEC, 3)) for a, b in bounds]
        timeline[seg["key"]] = {
            "start": round(vs[0][0] + COVER_SEC, 3),
            "end": round(vs[-1][1] + COVER_SEC, 3),
            "lines": [{"text": t, "s": rel[i][0], "e": rel[i][1]} for i, t in enumerate(lines)],
        }
        print(f"\n[{seg['key']}] {rel[0][0]:6.2f} → {rel[-1][1]:6.2f}s")
        for i, t in enumerate(lines):
            print(f"   {rel[i][0]:6.2f} → {rel[i][1]:6.2f}  {t}")

    _anchor(content, timeline, plan, anchor)
    return timeline, anchor


def build_estimate(content):
    """无音频：用文本长度估算时长，生成可用时间轴（用于先验证工具链）。"""
    scenes = [s for s in content["scenes"] if s.get("kind") != "cover"]
    CPS = 4.6  # 中文约 4.6 字/秒
    timeline, anchor = {}, {}
    t = COVER_SEC
    for i, sc in enumerate(scenes):
        key = sc.get("key") or f"s{i:02d}"
        text = sc.get("narration") or sc.get("subtitle") or ""
        lines = split_narration(text) if text else [""]
        weights = [net_len(x) for x in lines] or [1.0]
        scene_sec = max(1.5, sum(weights) / CPS + 0.3)
        acc = t
        out_lines = []
        for w, ln in zip(weights, lines):
            dur = scene_sec * w / sum(weights)
            out_lines.append({"text": ln, "s": round(acc, 3), "e": round(acc + dur, 3)})
            acc += dur
        timeline[key] = {
            "start": round(t, 3),
            "end": round(t + scene_sec, 3),
            "lines": out_lines,
        }
        print(f"[{key}] ~{scene_sec:.1f}s  {len(lines)} 句  （估算）")
        t += scene_sec + 0.32
    hook = next((s for s in content["scenes"] if s.get("kind") == "hook"), None)
    if hook and hook.get("opening", {}).get("switchFrame") is not None:
        anchor["hookSwitchFrame"] = hook["opening"]["switchFrame"]
    ec = next((s for s in content["scenes"] if s.get("kind") == "endcard"), None)
    if ec and ec.get("endcard", {}).get("switchFrame") is not None:
        anchor["endcardSwitchFrame"] = ec["endcard"]["switchFrame"]
    return timeline, anchor


# ---------------------------------------------------------------- 锚点（引导语/片尾翻面）
def _anchor(content, timeline, plan, anchor):
    def find(key, kw):
        for ln in timeline.get(key, {}).get("lines", []):
            if kw in ln["text"]:
                return ln["s"]
        return None

    kws = content.get("hookSwitchKeywords") or DEFAULT_HOOK_KW
    hook_key = next((k for k in timeline if k == "hook"), None) or next(
        (k for k in timeline if k in ("hook", "hero")), None
    )
    if hook_key:
        t = None
        for kw in kws:
            t = t or find(hook_key, kw)
        if t:
            hook_seg_start = next((s["start"] for s in plan["segments"] if s["key"] == hook_key), 0.0)
            anchor["hookSwitchFrame"] = max(0, int(round((t - (hook_seg_start + COVER_SEC)) * FPS)) - 5)
            print(f"\n引导语翻面 {t:.2f}s → 场景内帧 {anchor['hookSwitchFrame']}")
    t = find("endcard", "关注")
    if t:
        ec_start = plan["segments"][-1]["start"] + COVER_SEC
        anchor["endcardSwitchFrame"] = max(0, int(round((t - ec_start) * FPS)) - 2)
        print(f"片尾翻面 {t:.2f}s → 场景内帧 {anchor['endcardSwitchFrame']}")


# ---------------------------------------------------------------- 切点求解（动态规划）
def _solve_bounds(voiced, weights):
    n = len(weights)
    start, end = voiced[0][0], voiced[-1][1]
    if n == 1:
        return [(start, end)]
    cands = []
    for i in range(len(voiced) - 1):
        a, b = voiced[i][1], voiced[i + 1][0]
        if b - a > 0.02:
            cands.append(((a + b) / 2, 0.0))
    for s, e in voiced:
        L = e - s
        if L > 0.45:
            k = int(L / 0.28)
            for m in range(1, k + 1):
                cands.append((s + L * m / (k + 1), 2.5))
    cands.sort()
    if len(cands) < n - 1:
        return None
    W = float(sum(weights))
    D = end - start
    B = [start] + [c[0] for c in cands] + [end]
    P = [0.0] + [c[1] for c in cands] + [0.0]
    K = len(cands)
    need = n - 1
    INF = float("inf")
    dp = [[INF] * (K + 1) for _ in range(need + 2)]
    par = [[-1] * (K + 1) for _ in range(need + 2)]
    dp[0][0] = 0.0
    for j in range(1, need + 1):
        wj = weights[j - 1] / W
        for p in range(j, K + 1):
            best, bp = INF, -1
            for q in range(j - 1, p):
                if dp[j - 1][q] == INF:
                    continue
                d = B[p] - B[q]
                cost = dp[j - 1][q] + ((d / D - wj) ** 2) * 10000 + P[p]
                if cost < best:
                    best, bp = cost, q
            dp[j][p] = best
            par[j][p] = bp
    wn = weights[n - 1] / W
    best, bp = INF, -1
    for p in range(need, K + 1):
        if dp[need][p] == INF:
            continue
        d = B[K + 1] - B[p]
        cost = dp[need][p] + ((d / D - wn) ** 2) * 10000
        if cost < best:
            best, bp = cost, p
    cuts, p = [], bp
    for j in range(need, 0, -1):
        cuts.append(B[p])
        p = par[j][p]
    cuts.reverse()
    bounds = [start] + cuts + [end]
    return list(zip(bounds[:-1], bounds[1:]))


def _fallback(voiced, weights):
    start, end = voiced[0][0], voiced[-1][1]
    W = float(sum(weights))
    out, acc = [], start
    for w in weights:
        nx = acc + (end - start) * w / W
        out.append((acc, nx))
        acc = nx
    out[-1] = (out[-1][0], end)
    return out


# ---------------------------------------------------------------- 主流程
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--content", default="content.json")
    ap.add_argument("--estimate", action="store_true", help="无音频，用文本长度估算时间轴")
    args = ap.parse_args()

    content = json.load(open(os.path.join(ROOT, args.content), encoding="utf-8"))
    dst = os.path.join(ROOT, "src", "data", "narration-timeline.json")

    if args.estimate:
        print("== 估算模式（无音频）==")
        timeline, anchor = build_estimate(content)
    else:
        audio = os.path.join(ROOT, "public", "narration.wav")
        plan_path = os.path.join(ROOT, "narration_plan.json")
        if not os.path.exists(audio) or not os.path.exists(plan_path):
            raise SystemExit(
                "缺少 public/narration.wav 或 narration_plan.json。\n"
                "请先跑 scripts/make_narration.py 生成旁白；\n"
                "若还没配 TTS 想先验证工具链，用：python3 scripts/build_timeline.py --estimate"
            )
        plan = json.load(open(plan_path, encoding="utf-8"))
        timeline, anchor = build_from_audio(content, audio, plan)
        _write_back_switch(content, anchor, args.content)

    out = {"fps": FPS, "coverSec": COVER_SEC, "scenes": timeline, "anchor": anchor}
    json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"\n写入 {dst}（{len(timeline)} 个场景）")


def _write_back_switch(content, anchor, content_path):
    changed = False
    for sc in content["scenes"]:
        if sc.get("kind") == "hook" and sc.get("opening") and "hookSwitchFrame" in anchor:
            if sc["opening"].get("switchFrame") != anchor["hookSwitchFrame"]:
                sc["opening"]["switchFrame"] = anchor["hookSwitchFrame"]
                changed = True
        if sc.get("kind") == "endcard" and sc.get("endcard") and "endcardSwitchFrame" in anchor:
            if sc["endcard"].get("switchFrame") != anchor["endcardSwitchFrame"]:
                sc["endcard"]["switchFrame"] = anchor["endcardSwitchFrame"]
                changed = True
    if changed:
        json.dump(content, open(os.path.join(ROOT, content_path), "w", encoding="utf-8"),
                  ensure_ascii=False, indent=2)
        print(f"回写翻面帧 → {content_path}")


if __name__ == "__main__":
    main()
