#!/usr/bin/env python3
from __future__ import annotations

import hashlib
import json
import re
from bisect import bisect_left
from difflib import SequenceMatcher
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
FPS = 30
COVER_FRAMES = 1
MAX_VISIBLE_CHARS = 15
MAX_CAPTION_VISIBLE_CHARS = 20
TEXT_PATH = ROOT / "narration.txt"
TIMING_PATH = ROOT / "generated" / "narration-timing.json"
MANIFEST_PATH = ROOT / "public" / "audio" / "narration.manifest.json"
OUTPUT_PATH = ROOT / "generated" / "captions.json"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def normalize(value: str) -> str:
    value = value.lower().replace("workbody", "workbuddy")
    return "".join(char for char in value if char.isalnum() or "\u3400" <= char <= "\u9fff")


def visible_length(value: str) -> float:
    # 与 verify-sync.mjs 的 captionUnits 口径保持一致：
    # 空格 0.35、ASCII 0.55、其余（含全角标点/CJK）1.0，避免两套口径不一致导致字幕超限。
    total = 0.0
    for char in value:
        if char.isspace():
            total += 0.35
        elif ord(char) < 0x100:
            total += 0.55
        else:
            total += 1
    return total


def split_captions(text: str) -> list[str]:
    remaining = re.sub(r"\s+", " ", text).strip()
    captions: list[str] = []
    strong_breaks = "。！？；.!?;"
    soft_breaks = "，、,:："

    def is_break(value: str, index: int, breaks: str) -> bool:
        character = value[index]
        if character not in breaks:
            return False
        if character == "." and index > 0 and index + 1 < len(value):
            if value[index - 1].isdigit() and value[index + 1].isdigit():
                return False
        return True

    while remaining:
        if visible_length(remaining) <= MAX_VISIBLE_CHARS:
            captions.append(remaining)
            break

        visible = 0
        limit = 0
        for index, char in enumerate(remaining):
            if normalize(char):
                visible += 1
            limit = index + 1
            if visible >= MAX_CAPTION_VISIBLE_CHARS:
                break

        window = remaining[:limit]
        minimum = 6
        cut = 0
        strong_candidates = [
            index + 1
            for index, char in enumerate(window)
            if is_break(window, index, strong_breaks) and visible_length(window[: index + 1]) >= minimum
        ]
        if strong_candidates:
            cut = strong_candidates[0]
        else:
            soft_candidates = [
                index + 1
                for index, char in enumerate(window)
                if is_break(window, index, soft_breaks) and visible_length(window[: index + 1]) >= minimum
            ]
            if soft_candidates:
                cut = min(
                    soft_candidates,
                    key=lambda candidate: abs(visible_length(window[:candidate]) - MAX_VISIBLE_CHARS),
                )
        if cut == 0 and visible_length(remaining) <= MAX_CAPTION_VISIBLE_CHARS:
            cut = len(remaining)
        if cut == 0:
            spaces = [
                index + 1
                for index, char in enumerate(window)
                if char == " " and visible_length(window[: index + 1]) >= minimum
            ]
            cut = min(
                spaces,
                key=lambda candidate: abs(visible_length(window[:candidate]) - MAX_VISIBLE_CHARS),
            ) if spaces else limit

        while 0 < cut < len(remaining) and remaining[cut - 1].isascii() and remaining[cut - 1].isalnum() and remaining[cut].isascii() and remaining[cut].isalnum():
            cut += 1

        chunk = remaining[:cut].strip()
        if not chunk:
            raise SystemExit("无法从 narration.txt 拆分字幕。")
        captions.append(chunk)
        remaining = remaining[cut:].strip()

    return captions


def build_asr_char_timeline(timing: dict) -> tuple[str, list[float]]:
    chars: list[str] = []
    times: list[float] = []
    for segment in timing.get("transcription", []):
        segment_from = float(segment.get("offsets", {}).get("from", 0))
        segment_to = float(segment.get("offsets", {}).get("to", segment_from))
        tokens = segment.get("tokens") or [
            {
                "text": segment.get("text", ""),
                "offsets": {"from": segment_from, "to": segment_to},
            }
        ]
        for token in tokens:
            token_text = normalize(str(token.get("text", "")))
            if not token_text:
                continue
            offsets = token.get("offsets", {})
            start = float(offsets.get("from", segment_from))
            end = float(offsets.get("to", segment_to))
            if end <= start:
                end = max(start + 20, segment_to)
            for index, char in enumerate(token_text):
                chars.append(char)
                times.append(start + (end - start) * index / max(1, len(token_text)))
    return "".join(chars), times


def build_script_time_map(script: str, asr: str, asr_times: list[float], duration_ms: float) -> list[float]:
    matcher = SequenceMatcher(None, script, asr, autojunk=False)
    mapped: dict[int, float] = {}
    for block in matcher.get_matching_blocks():
        for offset in range(block.size):
            mapped[block.a + offset] = asr_times[block.b + offset]

    if not mapped:
        raise SystemExit("旁白文本与 Whisper 结果无法对齐。")

    known = sorted(mapped)
    result: list[float] = []
    for index in range(len(script)):
        if index in mapped:
            result.append(mapped[index])
            continue
        insertion = bisect_left(known, index)
        left = known[insertion - 1] if insertion > 0 else None
        right = known[insertion] if insertion < len(known) else None
        if left is None:
            result.append(max(0.0, mapped[right] - (right - index) * 80))
        elif right is None:
            result.append(min(duration_ms, mapped[left] + (index - left) * 80))
        else:
            ratio = (index - left) / (right - left)
            result.append(mapped[left] + (mapped[right] - mapped[left]) * ratio)
    return result


def main() -> None:
    for path in (TEXT_PATH, TIMING_PATH, MANIFEST_PATH):
        if not path.exists():
            raise SystemExit(f"缺少字幕构建输入：{path}")

    lines = [line.strip() for line in TEXT_PATH.read_text(encoding="utf-8").splitlines() if line.strip()]
    full_text = "".join(lines)
    timing = json.loads(TIMING_PATH.read_text(encoding="utf-8"))
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    chunks = split_captions(full_text)
    script = normalize(full_text)
    asr, asr_times = build_asr_char_timeline(timing)
    duration_ms = float(manifest["durationSeconds"]) * 1000
    time_map = build_script_time_map(script, asr, asr_times, duration_ms)

    starts: list[int] = []
    cursor = 0
    for chunk in chunks:
        chunk_norm = normalize(chunk)
        position = script.find(chunk_norm, cursor)
        if position < 0:
            raise SystemExit(f"字幕文本无法回查旁白原文：{chunk}")
        starts.append(COVER_FRAMES if not starts else round(time_map[position] / 1000 * FPS) + COVER_FRAMES)
        cursor = position + len(chunk_norm)

    for index in range(1, len(starts)):
        starts[index] = max(starts[index], starts[index - 1] + 1)

    narration_end = round(duration_ms / 1000 * FPS) + COVER_FRAMES
    captions = []
    for index, chunk in enumerate(chunks):
        start = starts[index]
        end = starts[index + 1] if index + 1 < len(starts) else narration_end
        if end <= start:
            raise SystemExit(f"字幕时间无效：{start}-{end} {chunk}")
        captions.append({
            "startFrame": start,
            "endFrame": end,
            "text": chunk,
            "raw": [{"startFrame": start, "endFrame": end, "text": chunk}],
        })

    output = {
        "source": "narration.txt + generated/narration-timing.json",
        "sourceTextSha256": hashlib.sha256(full_text.encode("utf-8")).hexdigest(),
        "audioSha256": manifest["audioSha256"],
        "timingSha256": sha256(TIMING_PATH),
        "scriptCoverage": len(normalize("".join(item["text"] for item in captions))) / max(1, len(script)),
        "captions": captions,
    }
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"captions={len(captions)}")
    print(f"script_coverage={output['scriptCoverage']:.3f}")
    print(f"output={OUTPUT_PATH}")


if __name__ == "__main__":
    main()
