#!/usr/bin/env python3
from __future__ import annotations

import re
import sys
from pathlib import Path


MAX_SENTENCE_UNITS = 52
MAX_BREATH_UNITS = 24
MAX_TOTAL_CHARS = 2200
SHORT_SENTENCE_UNITS = 12
MAX_SHORT_SENTENCE_RUN = 2
MAX_SHORT_SENTENCE_RATIO = 0.25
MIN_AVERAGE_SENTENCE_UNITS = 18
VALID_ENDINGS = "。！？!?"
SENTENCE_PATTERN = re.compile(r"[^。！？!?；;]+[。！？!?；;]?")
BREATH_PATTERN = re.compile(r"[，、：:,]")
ENGLISH_PATTERN = re.compile(r"[A-Za-z][A-Za-z0-9.+-]*")
GENERIC_OPENINGS = ("大家好", "今天给大家", "今天和大家", "今天我们来", "本期视频", "接下来我会")
COMMENT_ACTION_PATTERN = re.compile(r"评论区|评论|留言")


def visible_units(text: str) -> int:
    return sum(char.isalnum() or "\u4e00" <= char <= "\u9fff" for char in text)


def main() -> None:
    path = Path(sys.argv[1] if len(sys.argv) > 1 else "narration.txt")
    if not path.is_file():
        raise SystemExit(f"口播稿不存在：{path}")

    errors: list[str] = []
    warnings: list[str] = []
    sentence_units_all: list[int] = []
    lines = [(number, line.strip()) for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1) if line.strip()]
    if not lines:
        raise SystemExit("口播稿为空。")
    full_text = "".join(line for _, line in lines)
    if any(opening in full_text[:60] for opening in GENERIC_OPENINGS):
        errors.append("开头使用了低留存的问候或预告式铺垫；前三秒请直接给痛点、冲突、反差或明确结果。")
    if not COMMENT_ACTION_PATTERN.search(full_text[-120:]):
        errors.append("结尾缺少明确的评论或留言行动；请只保留一个与本期内容匹配的互动口令。")

    for line_number, line in lines:
        if line[-1] not in VALID_ENDINGS:
            errors.append(f"第 {line_number} 行没有用句号、问号或感叹号收束：{line}")

        sentences = [match.group().strip() for match in SENTENCE_PATTERN.finditer(line) if match.group().strip()]
        for sentence_number, sentence in enumerate(sentences, 1):
            sentence_units = visible_units(sentence)
            sentence_units_all.append(sentence_units)
            if sentence_units > MAX_SENTENCE_UNITS:
                errors.append(
                    f"第 {line_number} 行第 {sentence_number} 句有 {sentence_units} 个可读字符，"
                    f"上限为 {MAX_SENTENCE_UNITS}；请拆成两句：{sentence}"
                )

            for breath in filter(None, (part.strip() for part in BREATH_PATTERN.split(sentence))):
                breath_units = visible_units(breath)
                if breath_units > MAX_BREATH_UNITS:
                    errors.append(
                        f"第 {line_number} 行存在 {breath_units} 字的一口气长段，"
                        f"上限为 {MAX_BREATH_UNITS}；请增加自然句号：{breath}"
                    )

            english_tokens = ENGLISH_PATTERN.findall(sentence)
            if len(english_tokens) >= 3:
                warnings.append(
                    f"第 {line_number} 行连续包含多个英文词，建议分句避免语调重启："
                    f"{', '.join(english_tokens)}"
                )

        if "；" in line or ";" in line:
            errors.append(f"第 {line_number} 行使用了分号；口播稿请改成句号：{line}")

    short_run = 0
    longest_short_run = 0
    for units in sentence_units_all:
        short_run = short_run + 1 if units <= SHORT_SENTENCE_UNITS else 0
        longest_short_run = max(longest_short_run, short_run)
    short_ratio = sum(units <= SHORT_SENTENCE_UNITS for units in sentence_units_all) / len(sentence_units_all)
    average_units = sum(sentence_units_all) / len(sentence_units_all)
    if longest_short_run > MAX_SHORT_SENTENCE_RUN:
        errors.append(
            f"连续出现 {longest_short_run} 个 {SHORT_SENTENCE_UNITS} 字以内短句，会形成逐条播报和卡壳感；"
            "请用自然连接词合并成完整口语。"
        )
    if short_ratio > MAX_SHORT_SENTENCE_RATIO:
        errors.append(
            f"短句占比 {short_ratio:.0%}，超过 {MAX_SHORT_SENTENCE_RATIO:.0%}；"
            "请先写自然口播，再由字幕系统切成单行字幕。"
        )
    if average_units < MIN_AVERAGE_SENTENCE_UNITS:
        errors.append(
            f"平均每句仅 {average_units:.1f} 个可读字符，语气会频繁重启；"
            "请合并碎句，但不要把多个观点硬塞进一句。"
        )
    total_units = sum(sentence_units_all)
    if len(full_text) > MAX_TOTAL_CHARS:
        errors.append(
            f"全文实际有 {len(full_text)} 个字符，超过当前单次生成上限 {MAX_TOTAL_CHARS}；"
            "请精简口播或拆成两条视频。"
        )

    if warnings:
        print("NARRATION WARN")
        for warning in warnings:
            print(f"- {warning}")

    if errors:
        print("NARRATION FAIL")
        for error in errors:
            print(f"- {error}")
        raise SystemExit(1)

    print(
        f"NARRATION OK: {len(lines)} 行，共 {len(full_text)} 个实际字符 / {total_units} 个可读字符，平均 {average_units:.1f} 字/句，"
        "自然口语节奏检查通过。"
    )


if __name__ == "__main__":
    main()
