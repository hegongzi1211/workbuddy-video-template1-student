#!/usr/bin/env python3
"""字幕切句器（视觉宽度版）

为什么不用「按字符数切」：
  1. 字符数不等于显示宽度 —— "WorkBuddy"（9 个字符）只有 5 个中文字那么宽，
     按 15 字硬切会让英文短句被砍碎、中文长句却塞不下。
  2. 只按 `，。` 机械切，遇到「没有可切标点」的长句（例："WorkBuddy 有微信和
     国内生态的优势：先让它搜今日 AI 新闻，"）会整条 35 字挤进一行，只能靠
     缩小字号硬塞 —— 于是每句字号不一样（44 → 21），观感就是「字幕有大有小」。
  3. 反过来又会切出「再动笔。」「我发你。」这种 4 字残渣行。

现在的做法（语义优先 + 视觉宽度收口）：
  - 一级断：句末标点 。！？!?；;（句号级别，语义最完整）
  - 二级断：，,、：:；—…（逗号级别，只在句身超宽时才用）
  - 三级断：实在没有标点时，按视觉宽度在**词组边界**硬切（优先空格/ASCII 词边界）
  - 收口：每行视觉宽度 ≤ TARGET（默认 17），绝不超过 HARD（18.6）
  - 收尾：行尾标点去掉（。！？除外），过短残行（< MIN_MERGE）回填到上一行

视觉宽度口径：中文/中文标点 = 1.0，ASCII 字母数字 = 0.55，空格 = 0.3。
与前端 `src/data/narration.ts` 的 `visualWidth()` 同构，两处必须同步改。
"""
import re

TARGET = 16.4     # 目标行宽（视觉单位）：超过就考虑断
# 硬上限 17.6 = 字幕单行可用宽 704px ÷ 字号 40px。
# 改 LAYOUT.subtitle 的 w 或 fontSize 时，这里必须同步改：
# HARD = (subtitle.w − 胶囊 padding 26×2) / fontSize，超了前端就只剩降字号一条路。
HARD = 17.6
MIN_MERGE = 4.0   # 短于此宽度的残行才回填上一行（阈值别调大：会把「关注 + 频道名」这类锚点短句吞掉）
KEEP_TAIL = "！？!?"   # 行尾保留的标点（其余一律去掉，字幕更干净）

SENT_END = "。！？!?；;"
SOFT = "，,、：:—…；;~～"


def visual_width(s: str) -> float:
    """视觉宽度：中文 1.0 / ASCII 0.55 / 空格 0.3。"""
    w = 0.0
    for ch in s or "":
        if ch in " \u3000\t":
            w += 0.3
        elif ord(ch) < 0x2000:      # ASCII 与半角标点
            w += 0.55
        else:                        # 中日韩全角字符与全角标点
            w += 1.0
    return w


def _clean(s: str) -> str:
    s = (s or "").strip()
    # 行尾标点：除 ！？ 外一律去掉（中文行尾逗号/句号挂在字幕末尾很脏）
    while s and s[-1] not in KEEP_TAIL and re.match(r"[，,、。：:；;—…\.~～]", s[-1]):
        s = s[:-1].strip()
    return s


def _hard_wrap(s: str) -> list:
    """没有可切标点时的兜底：按视觉宽度在词组边界硬切。"""
    out, buf, w = [], "", 0.0
    tokens = re.findall(r"[A-Za-z0-9]+[\.\-_%]*|\s+|[^\sA-Za-z0-9]", s or "")
    for tk in tokens:
        tw = visual_width(tk)
        if w > 0 and w + tw > TARGET and w >= MIN_MERGE:
            out.append(buf)
            buf, w = ("" if tk.isspace() else tk), (0.0 if tk.isspace() else tw)
        else:
            if buf or not tk.isspace():
                buf += tk
                w += tw
    if buf.strip():
        out.append(buf)
    return [x for x in (_clean(o) for o in out) if x]


def _pack(parts: list) -> list:
    """把已切好的片段贪心装进 ≤ TARGET 的行里（不足 MIN_MERGE 的残段不单独成行）。"""
    lines, buf, w = [], "", 0.0
    for p in parts:
        pw = visual_width(p)
        if not buf:
            buf, w = p, pw
            continue
        if w + pw <= TARGET:
            buf, w = buf + p, w + pw
        else:
            lines.append(buf)
            buf, w = p, pw
    if buf:
        lines.append(buf)
    # 回填过短残行（例："再动笔。" 4 字不该单独占一屏）
    merged = []
    for ln in lines:
        if (
            merged
            and visual_width(ln) < MIN_MERGE
            and visual_width(merged[-1]) + visual_width(ln) <= HARD
        ):
            merged[-1] = merged[-1] + ln
        else:
            merged.append(ln)
    return merged


def split_narration(text: str) -> list:
    """口播稿 → 单行字幕数组（每行视觉宽度 ≤ HARD，语义优先断句）。"""
    text = (text or "").strip()
    if not text:
        return [""]

    lines = []
    # 一级：句末标点断句
    for seg in (x.strip() for x in re.split(r"(?<=[。！？!?；;])", text) if x.strip()):
        if visual_width(seg) <= HARD:
            lines.append(seg)
            continue
        # 二级：句身超宽 → 按软标点（，、：…）再断
        parts = [p.strip() for p in re.split(r"(?<=[，,、：:—…])", seg) if p.strip()]
        # 软标点切完还有超宽片段 → 三级：按词组硬切
        flat = []
        for p in parts:
            if visual_width(p) > HARD:
                flat.extend(_hard_wrap(p))
            else:
                flat.append(p)
        lines.extend(_pack(flat))

    out = [x for x in (_clean(l) for l in lines) if x]
    return out or [text]


if __name__ == "__main__":
    import json
    import sys

    if len(sys.argv) > 1:                     # 直接对 content.<name>.json 做切句体检
        name = sys.argv[1]
        data = json.load(open(f"content.{name}.json", encoding="utf-8"))
        worst = 0.0
        for sc in data["scenes"]:
            txt = sc.get("narration") or sc.get("subtitle") or ""
            if not txt:
                continue
            print(f"\n[{sc.get('kind')}] {txt}")
            for ln in split_narration(txt):
                w = visual_width(ln)
                worst = max(worst, w)
                flag = "  ⚠超宽" if w > HARD else ""
                print(f"   {w:5.2f}  {ln}{flag}")
        print(f"\n最宽行 {worst:.2f} / 上限 {HARD}")
    else:
        demo = "同样一个 WorkBuddy，有人只拿它当聊天框，有人已经让它自动出简报、自动理纪要，出门在外，手机发一句话就能让电脑干活。"
        for ln in split_narration(demo):
            print(f"{visual_width(ln):5.2f}  {ln}")
