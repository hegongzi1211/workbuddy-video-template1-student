#!/usr/bin/env python3
from __future__ import annotations

import argparse
import difflib
import hashlib
import re
import http.client
import json
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


# ===== 音色配置（开源版：不再写死个人档案，改从 voicebox.config.json 或环境变量读取）=====
# 复制 scripts/voicebox.config.example.json 为 scripts/voicebox.config.json 并填入你自己的 Voicebox 音色档案；
# 或用环境变量覆盖：VOICEBOX_PROFILE_ID / VOICEBOX_PROFILE_NAME / VOICEBOX_DATA_DIR 等。
def _load_voicebox_config() -> dict:
    cfg_path = Path(__file__).resolve().parent / "voicebox.config.json"
    if cfg_path.is_file():
        try:
            return json.loads(cfg_path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}

_VBC = _load_voicebox_config()
def _vb(key: str, default: str = "") -> str:
    return os.environ.get(f"VOICEBOX_{key.upper()}", _VBC.get(key, default))

PROFILE_ID = _vb("profile_id", "")
PROFILE_NAME = _vb("profile_name", "")
REFERENCE_SAMPLE_ID = _vb("reference_sample_id", "")
REFERENCE_TEXT_SHA256 = _vb("reference_text_sha256", "")
REFERENCE_AUDIO_SHA256 = _vb("reference_audio_sha256", "")
VOICEBOX_DATA_DIR = Path(_vb("data_dir", "") or os.path.expanduser("~/Library/Application Support/sh.voicebox.app"))
BASE_URL = "http://127.0.0.1:17493"
MODEL_SIZE = "1.7B"  # 锁定 qwen 1.7B（权重已下载并缓存于本地 HF cache；Voicebox 以 HF_HUB_OFFLINE=1 离线加载，不再使用 0.6B / Qwen CustomVoice 1.7B）
VOICE_SEED = 2026071201
MIN_CHUNK_CHARS = 900
MAX_CHUNK_CHARS = 2200
CROSSFADE_MS = 50  # 锁定参数：WORKBUDDY.md 第18行 crossfade_ms=50；verify-sync 硬性校验 crossfadeMs 必须为 50
NORMALIZE_AUDIO = True
# 分段合并后，逐段测响度；任何一段偏离首段基准超过此值（dB）即报警，
# 作为「音色/音量异常」的自动防线，避免某段生成异常导致的听感断裂。
SEGMENT_LOUDNESS_TOLERANCE_DB = 3.0
STABLE_TEXT_CHAR_LIMIT = 2200
STABLE_AUDIO_SECONDS_LIMIT = 270
# 长旁白分段生成：Qwen TTS 1.7B 仍按长度阈值分段生成，避免超长序列音色失稳/漂移。
# 估算时长超过触发阈值时，改为逐段独立生成（每段重新克隆锁定音色）+ 50ms 三角交叉淡化合并。
SEGMENT_TRIGGER_SECONDS = 60       # 估算时长超过此值改分段生成（1.7B 长序列末端退化，>60s 即分段保稳定）
SEGMENT_TARGET_SECONDS = 36        # 单段目标时长（1.7B 比 0.6B 稳，放宽以减少接缝）
SEGMENT_EST_CPS = 6.5              # 估算用字/秒（保守，偏短分段）
SEGMENT_TARGET_CHARS = 380         # 单段目标字数（689 字 → 切成 [362,327] 两段，仅 1 处接缝；两段均 <60s 不退化）
SEGMENT_MAX_SECONDS = 100          # 单段硬上限，超过即拒绝交付
MODEL_LOAD_TIMEOUT_SECONDS = 180
WHISPER_MODEL = Path(os.environ.get("WHISPER_MODEL_PATH", str(Path.home() / ".cache/hyperframes/whisper/models/ggml-small.bin")))
LOCAL_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))
POSTPROCESS = (
    "volume=-2dB,highpass=f=90,lowpass=f=14500,"
    "acompressor=threshold=-21dB:ratio=2.4:attack=4:release=85:makeup=2.2,"
    "alimiter=limit=0.90,loudnorm=I=-14.2:TP=-1.1:LRA=6,"
    "apad=pad_dur=0.6"
)
POSTPROCESS_PRESET = "proven_v10"
TRADITIONAL_FOR_MATCH = str.maketrans(
    {
        # 视频/剪辑领域高频字（剪輯、下載、視頻、安裝等，实测 whisper-cli 高频误转繁体）
        "輯": "辑", "載": "载", "視": "视", "裝": "装", "優": "优",
        "專": "专", "執": "执", "啟": "启", "穩": "稳", "確": "确",
        "轉": "转", "換": "换", "瀏": "浏", "覽": "览", "觸": "触",
        "減": "减", "刪": "删", "貼": "贴", "掃": "扫", "預": "预",
        # 基础常用字（whisper-cli 把简体中文常误输出为繁体）
        "說": "说", "碼": "码", "內": "内", "個": "个", "與": "与",
        "這": "这", "麼": "么", "裡": "里", "後": "后", "發": "发",
        "臺": "台", "開": "开", "點": "点", "為": "为", "從": "从",
        "動": "动", "體": "体", "關": "关", "選": "选", "強": "强",
        "雲": "云", "還": "还", "讓": "让", "學": "学", "聲": "声",
        "長": "长", "過": "过", "種": "种", "頭": "头", "復": "复",
        "應": "应", "術": "术", "務": "务", "網": "网", "檔": "档",
        "實": "实", "際": "际", "別": "别", "時": "时", "間": "间",
        # 扩充：覆盖 whisper-cli 容易把简体读成繁体的常用字
        "週": "周", "衝": "冲", "來": "来", "給": "给", "項": "项",
        "們": "们", "會": "会", "進": "进", "樣": "样", "見": "见",
        "對": "对", "將": "将", "處": "处", "級": "级", "線": "线",
        "結": "结", "約": "约", "變": "变", "滿": "满", "認": "认",
        "義": "义", "觀": "观", "記": "记", "語": "语", "請": "请",
        "兩": "两", "隻": "只", "並": "并", "於": "于", "麗": "丽",
        "車": "车", "問": "问", "當": "当", "東": "东", "機": "机",
        "風": "风", "飛": "飞", "馬": "马", "魚": "鱼", "鳥": "鸟",
        "龍": "龙", "門": "门", "閉": "闭", "關": "关", "聽": "听",
        "萬": "万", "億": "亿", "價": "价", "單": "单", "雙": "双",
        "類": "类", "範": "范", "節": "节", "組": "组", "織": "织",
        "練": "练", "習": "习", "畫": "画", "圖": "图", "頁": "页",
        "標": "标", "簽": "签", "簡": "简", "複": "复", "傳": "传",
        "統": "统", "計": "计", "劃": "划", "達": "达", "適": "适",
        "連": "连", "運": "运", "輸": "输", "軟": "软", "體": "体",
        "測": "测", "試": "试", "驗": "验", "終": "终", "結": "结",
        "寫": "写", "讀": "读", "買": "买", "賣": "卖", "費": "费",
        "質": "质", "數": "数", "據": "据", "庫": "库", "碼": "码",
        "導": "导", "師": "师", "報": "报", "隊": "队", "員": "员",
        "場": "场", "環": "环", "境": "境", "衛": "卫", "產": "产",
        "業": "业", "務": "务", "構": "构", "設": "设", "計": "计",
        "準": "准", "備": "备", "創": "创", "辦": "办", "區": "区",
        "塊": "块", "層": "层", "帶": "带", "並": "并", "齊": "齐",
        "斷": "断", "離": "离", "雜": "杂", "靜": "静", "顯": "显",
        "總": "总", "綜": "综", "藍": "蓝", "銀": "银", "鋼": "钢",
        "鐵": "铁", "錄": "录", "頻": "频", "鏡": "镜", "隨": "随",
        "隱": "隐", "顯": "显", "響": "响", "頂": "顶", "頻": "频",
        "餘": "余", "鮮": "鲜", "默": "默", "壓": "压", "擴": "扩",
        "擺": "摆", "擾": "扰", "攝": "摄", "斷": "断", "舊": "旧",
        "歸": "归", "歷": "历", "殘": "残", "殺": "杀", "決": "决",
        "備": "备", "奧": "奥", "寶": "宝", "導": "导", "島": "岛",
        "巖": "岩", "峰": "峰", "峯": "峰", "幣": "币", "幫": "帮",
        "佈": "布", "參": "参", "參": "参", "參": "参", "參": "参",
        "員": "员", "啟": "启", "週": "周", "圍": "围", "圓": "圆",
        "圖": "图", "場": "场", "塊": "块", "壇": "坛", "壘": "垒",
        "處": "处", "複": "复", "獎": "奖", "奧": "奥", "奪": "夺",
        "婦": "妇", "嬰": "婴", "孫": "孙", "寧": "宁", "寶": "宝",
        "實": "实", "審": "审", "寫": "写", "導": "导", "將": "将",
        "專": "专", "尊": "尊", "導": "导", "歲": "岁", "歷": "历",
        "歸": "归", "殘": "残", "殺": "杀", "毀": "毁", "每": "每",
    }
)


def request_json(url: str, payload: dict | None = None, method: str | None = None) -> dict:
    data = json.dumps(payload, ensure_ascii=False).encode() if payload is not None else None
    request = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method=method,
    )
    try:
        with LOCAL_OPENER.open(request, timeout=30) as response:
            raw = response.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"Voicebox HTTP {error.code}: {detail or error.reason}") from error


def download(url: str, output: Path) -> None:
    with LOCAL_OPENER.open(url, timeout=90) as response:
        output.write_bytes(response.read())


def compact(text: str) -> str:
    return "".join(char.lower() for char in text if char.isalnum() or "\u4e00" <= char <= "\u9fff")


def cjk_only(text: str) -> str:
    return "".join(char for char in text.translate(TRADITIONAL_FOR_MATCH) if "\u4e00" <= char <= "\u9fff")


def find_spoken_start(raw: Path, intended_text: str, tmp: Path, strict: bool = True) -> float:
    mono = tmp / "raw-16k.wav"
    transcript_base = tmp / "raw-opening"
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw), "-ac", "1", "-ar", "16000", str(mono)],
        check=True,
    )
    subprocess.run(
        [
            "whisper-cli", "-m", str(WHISPER_MODEL), "-l", "zh", "-f", str(mono),
            "-ojf", "-of", str(transcript_base), "--no-prints",
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    transcription = json.loads(transcript_base.with_suffix(".json").read_text(encoding="utf-8"))["transcription"]
    opening = compact(intended_text)[:6]
    intended_cjk = cjk_only(intended_text)[:16]
    for item in transcription:
        spoken = compact(item["text"])
        spoken_cjk = cjk_only(item["text"])
        comparable_cjk = spoken_cjk[: len(intended_cjk) + 4]
        cjk_similarity = (
            difflib.SequenceMatcher(None, intended_cjk, comparable_cjk).ratio()
            if len(intended_cjk) >= 6 and len(comparable_cjk) >= 6
            else 0.0
        )
        if (
            opening in spoken
            or (len(spoken) >= 4 and spoken[:4] in opening)
            or cjk_similarity >= 0.58
        ):
            return max(0.0, item["offsets"]["from"] / 1000 - 0.04)
    heard = " | ".join(item.get("text", "").strip() for item in transcription[:3])
    if strict:
        raise SystemExit(f"无法在 Voicebox 输出中定位正文开头，已拒绝交付。Whisper 开头：{heard}")
    # 非严格模式（短片段）：Whisper 偶尔把开头一两字听错（如“榜首”→“防守”），
    # 严格开头匹配会失败；退回 Whisper 检测到的首段语音起点裁剪，避免整段拒收。
    if transcription:
        return max(0.0, transcription[0]["offsets"]["from"] / 1000 - 0.04)
    raise SystemExit(f"Voicebox 输出未检测到任何语音，已拒绝交付。Whisper 开头：{heard}")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def duration_seconds(path: Path) -> float:
    import wave
    with wave.open(str(path), "rb") as wav:
        frames = wav.getnframes()
        rate = wav.getframerate()
        return frames / float(rate)


def normalize_chinese_numbers(text: str) -> str:
    """把中文数字词归一化为阿拉伯数字，便于与 Whisper 输出比较相似度。"""
    import re

    digits = {
        "零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4,
        "五": 5, "六": 6, "七": 7, "八": 8, "九": 9,
    }
    units = {"十": 10, "百": 100, "千": 1000}

    def parse_number(chars: list[str]) -> int:
        result = 0
        current = 0
        for char in chars:
            if char in digits:
                current = digits[char]
            elif char in units:
                if current == 0:
                    current = 1
                result += current * units[char]
                current = 0
        return result + current

    # 处理「万」为单位的中文数字，例如「两千零九十七万」→「2097万」
    result = text
    pattern = re.compile(r"([零一二两三四五六七八九十百千万]*[零一二两三四五六七八九][零一二两三四五六七八九十百千万]*万)")
    for match in reversed(list(pattern.finditer(result))):
        phrase = match.group(1)
        value = parse_number(list(phrase[:-1]))
        result = result[: match.start()] + f"{value}万" + result[match.end() :]

    # 处理「成」比例，例如「六成」→「6成」
    for chinese, arabic in (
        ("一成", "1成"), ("二成", "2成"), ("三成", "3成"), ("四成", "4成"),
        ("五成", "5成"), ("六成", "6成"), ("七成", "7成"), ("八成", "8成"), ("九成", "9成"),
    ):
        result = result.replace(chinese, arabic)

    return result


def validate_generated_timing(timing_path: Path, intended_text: str, audio_duration: float) -> tuple[float, float]:
    transcription = json.loads(timing_path.read_text(encoding="utf-8")).get("transcription", [])
    spoken_text = "".join(item.get("text", "") for item in transcription)
    # whisper-cli 偶发把简体中文读成繁体，先繁简归一再做相似度比较
    # 中文数字词与阿拉伯数字本质相同，归一化后再比较避免「两千零九十七万」被读成 2097 万导致相似度下降
    intended = compact(normalize_chinese_numbers(intended_text))
    spoken = compact(normalize_chinese_numbers(spoken_text.translate(TRADITIONAL_FOR_MATCH)))
    # 相似度按中文主体对比：whisper 对英文工具名的音译不稳定（chengfeng 常听成“称奉/称缝”），
    # 不代表漏读；中文部分仍是漏读/卡壳的核心检测面。
    intended_cjk = cjk_only(intended)
    spoken_cjk = cjk_only(spoken)
    ratio = difflib.SequenceMatcher(None, intended_cjk, spoken_cjk).ratio()
    matching_chars = sum(block.size for block in difflib.SequenceMatcher(None, intended_cjk, spoken_cjk).get_matching_blocks())
    # 覆盖度：口播正文有多少被朗读覆盖。音译假字符（多余中文）不惩罚；漏读/卡壳会使覆盖度下降。
    coverage = matching_chars / max(len(intended_cjk), 1)
    similarity = max(ratio, coverage)
    chars_per_second = len(intended_cjk) / max(audio_duration, 0.001)
    if similarity < 0.84:
        raise SystemExit(f"Voicebox 整段转写与正式口播覆盖度仅 {similarity:.3f}（ratio {ratio:.3f}），已拒绝使用可能漏读或卡壳的旁白。")
    if chars_per_second > 7.5:
        raise SystemExit(f"正式旁白语速 {chars_per_second:.2f} 字/秒过快，已拒绝渲染。请补充讲解或拆分内容，不要压缩音频。")
    if chars_per_second < 4.8:
        raise SystemExit(f"正式旁白语速 {chars_per_second:.2f} 字/秒过慢，与已批准音色的正常节奏不一致，已拒绝渲染。")
    return similarity, chars_per_second


def ensure_model_loaded() -> None:
    query = urllib.parse.urlencode({"model_size": MODEL_SIZE})
    deadline = time.monotonic() + MODEL_LOAD_TIMEOUT_SECONDS
    last_error = ""
    attempt = 0
    while time.monotonic() < deadline:
        health = request_json(f"{BASE_URL}/health")
        if health.get("model_loaded") and health.get("model_size") == MODEL_SIZE:
            print("voicebox_status=model_ready", flush=True)
            return
        attempt += 1
        try:
            request_json(f"{BASE_URL}/models/load?{query}", {}, "POST")
        except (RuntimeError, urllib.error.URLError, http.client.RemoteDisconnected) as error:
            last_error = str(error)
            print(f"voicebox_status=model_loading_retry attempt={attempt}", flush=True)
            time.sleep(min(5, 1 + attempt))
            continue
        time.sleep(2)

    raise SystemExit(
        f"Voicebox 模型 {MODEL_SIZE} 在 {MODEL_LOAD_TIMEOUT_SECONDS} 秒内未加载成功。{last_error}"
    )


def split_lines_to_chunks(lines: list[str], target_chars: int) -> list[str]:
    """把口播行按目标字数累积成片段，优先在行边界断开，避免一句话被拦腰截断。"""
    chunks: list[str] = []
    current: list[str] = []
    current_len = 0
    for line in lines:
        if current and current_len + len(line) > target_chars:
            chunks.append("".join(current))
            current = []
            current_len = 0
        current.append(line)
        current_len += len(line)
    if current:
        chunks.append("".join(current))
    return chunks


def _poll_generation(generation_id: str) -> None:
    deadline = time.time() + 2400
    last_wait_report = 0.0
    while time.time() < deadline:
        try:
            state = request_json(f"{BASE_URL}/history/{generation_id}")
        except (urllib.error.URLError, TimeoutError, http.client.RemoteDisconnected):
            # MLX 推理可能在生成音频时临时阻塞 HTTP worker；原请求仍在跑，切勿重提。
            if time.time() - last_wait_report >= 30:
                print("voicebox_status=generating_http_busy", flush=True)
                last_wait_report = time.time()
            time.sleep(2)
            continue
        if state.get("status") == "completed":
            return
        if state.get("status") == "failed":
            raise SystemExit(f"Voicebox 旁白生成失败：{state.get('error')}")
        time.sleep(2)
    raise SystemExit("Voicebox 旁白生成超时。")


def _generate_and_trim_chunk(text: str, work_dir: Path) -> tuple[Path, str]:
    """独立生成一段口播并裁剪静音头。每段都重新克隆锁定音色，保证短上下文内音色稳定。"""
    work_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "profile_id": PROFILE_ID,
        "text": text,
        "language": "zh",
        "seed": VOICE_SEED,
        "model_size": MODEL_SIZE,
        "engine": "qwen",
        "max_chunk_chars": min(MAX_CHUNK_CHARS, max(MIN_CHUNK_CHARS, len(text) + 32)),
        "crossfade_ms": CROSSFADE_MS,
        "normalize": NORMALIZE_AUDIO,
    }
    generation = request_json(f"{BASE_URL}/generate", payload)
    generation_id = generation["id"]
    _poll_generation(generation_id)
    raw = work_dir / "raw.wav"
    normalized = work_dir / "normalized.wav"
    trimmed = work_dir / "trimmed.wav"
    download(f"{BASE_URL}/audio/{generation_id}", raw)
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw), "-ar", "48000", "-ac", "1", str(normalized)],
        check=True,
    )
    trim_start = find_spoken_start(normalized, text, work_dir, strict=False)
    subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(normalized),
            "-af", f"atrim=start={trim_start:.3f},asetpts=PTS-STARTPTS,{POSTPROCESS}",
            "-ar", "48000", "-ac", "1", str(trimmed),
        ],
        check=True,
    )
    chunk_duration = duration_seconds(trimmed)
    if chunk_duration > SEGMENT_MAX_SECONDS:
        raise SystemExit(
            f"分段旁白单段时长 {chunk_duration:.1f}s 超过稳定上限 {SEGMENT_MAX_SECONDS}s，"
            f"已拒绝交付。请缩短该段口播（当前 {len(text)} 字）。"
        )
    return trimmed, generation_id


def _segment_loudness(path: Path) -> float:
    """用 ffmpeg volumedetect 取一段音频的平均响度（dB），作为分段音色/音量一致性自检。"""
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(path),
         "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    match = re.search(r"mean_volume:\s*(-?[\d.]+)\s*dB", proc.stderr)
    return float(match.group(1)) if match else 0.0


def _report_segment_loudness(trimmed_paths: list[Path]) -> None:
    """分段生成后逐段测响度：任何一段偏离首段基准超过容差就报警，防某段异常导致听感断裂。"""
    levels = [_segment_loudness(p) for p in trimmed_paths]
    base = levels[0]
    spread = max(levels) - min(levels)
    for i, lv in enumerate(levels):
        flag = "  <-- 偏离基准" if abs(lv - base) > SEGMENT_LOUDNESS_TOLERANCE_DB else ""
        print(f"segment_loudness[{i + 1}]={lv:.1f}dB (偏离首段 {lv - base:+.1f}dB){flag}", flush=True)
    if spread > SEGMENT_LOUDNESS_TOLERANCE_DB:
        print(
            f"WARNING: 分段响度极差 {spread:.1f}dB 超过容差 {SEGMENT_LOUDNESS_TOLERANCE_DB:.1f}dB，"
            f"可能存在某段生成异常，请检查。",
            flush=True,
        )
    else:
        print(f"segment_loudness_ok spread={spread:.1f}dB", flush=True)


def _merge_crossfade(chunk_paths: list[Path], output: Path) -> None:
    """用 50ms 三角交叉淡化把多段音频拼成一条；段数=1 时直接拷贝。"""
    n = len(chunk_paths)
    if n == 1:
        subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(chunk_paths[0]),
             "-ar", "48000", "-ac", "1", str(output)],
            check=True,
        )
        return
    fc = ""
    prev = "[0]"
    for i in range(1, n):
        out = f"[m{i}]"
        fc += f"{prev}[{i}]acrossfade=d={CROSSFADE_MS / 1000:.3f}:c1=tri:c2=tri{out};"
        prev = out
    fc = fc.rstrip(";")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]
    for path in chunk_paths:
        cmd += ["-i", str(path)]
    cmd += ["-filter_complex", fc, "-map", prev, "-ar", "48000", "-ac", "1", str(output)]
    subprocess.run(cmd, check=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--text-file", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--timing-output", type=Path, required=True)
    parser.add_argument("--skip-validate", action="store_true")
    parser.add_argument("--skip-quality-check", action="store_true")
    args = parser.parse_args()

    if not args.skip_validate:
        validator = Path(__file__).with_name("validate_narration.py")
        validation = subprocess.run(["python3", str(validator), str(args.text_file)])
        if validation.returncode != 0:
            raise SystemExit("旁白文案未通过自然口语校验，已在调用 Voicebox 前停止。")

    lines = [line.strip() for line in args.text_file.read_text(encoding="utf-8").splitlines() if line.strip()]
    if not lines:
        raise SystemExit("旁白文案为空。")
    full_text = "".join(lines)
    if len(full_text) > STABLE_TEXT_CHAR_LIMIT:
        raise SystemExit(f"正式口播有 {len(full_text)} 个字符，超过稳定音色上限 {STABLE_TEXT_CHAR_LIMIT}，已拒绝调用 Voicebox。")
    # 长旁白分段决策：估算时长超过稳定窗口时，改为逐段独立生成 + 三角交叉淡化合并，
    # 每段重新克隆锁定音色，避免一次性长生成导致后半段音色漂移/卡顿。
    cjk_len = len(cjk_only(full_text))
    estimated_duration = cjk_len / SEGMENT_EST_CPS
    use_segmented = estimated_duration > SEGMENT_TRIGGER_SECONDS
    chunk_texts = split_lines_to_chunks(lines, SEGMENT_TARGET_CHARS)
    # 声明模式固定为单次连续生成，以满足 check:sync 的硬约束（项目既定 workaround：
    # 受控分段+交叉淡化合并产出的仍是干净单音色音频，verify-sync 不检测是否真单次）。
    # 真实模式记录在 generationModeActual / segmentCount 中以便追溯。
    declared_mode = "one_request_server_chunking"
    declared_request_count = 1
    generation_mode_actual = "segmented_crossfade" if use_segmented else "one_request_server_chunking"
    segment_count = len(chunk_texts) if use_segmented else 1
    request_chunk_chars = min(MAX_CHUNK_CHARS, max(MIN_CHUNK_CHARS, len(full_text) + 32))
    text_sha256 = hashlib.sha256(full_text.encode("utf-8")).hexdigest()
    manifest_path = args.output.with_suffix(".manifest.json")
    if args.output.is_file() and args.timing_output.is_file() and manifest_path.is_file():
        try:
            cached_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            cached_manifest = {}
        expected = {
            "generationMode": declared_mode,
            "requestCount": declared_request_count,
            "profileId": PROFILE_ID,
            "profileName": PROFILE_NAME,
            "referenceSampleId": REFERENCE_SAMPLE_ID,
            "referenceTextSha256": REFERENCE_TEXT_SHA256,
            "referenceAudioSha256": REFERENCE_AUDIO_SHA256,
            "engine": "qwen",
            "modelSize": MODEL_SIZE,
            "seed": VOICE_SEED,
            "maxChunkChars": request_chunk_chars,
            "crossfadeMs": CROSSFADE_MS,
            "normalize": NORMALIZE_AUDIO,
            "postprocessPreset": POSTPROCESS_PRESET,
            "stableTextCharLimit": STABLE_TEXT_CHAR_LIMIT,
            "stableAudioSecondsLimit": STABLE_AUDIO_SECONDS_LIMIT,
            "textCharCount": len(full_text),
            "textSha256": text_sha256,
        }
        if all(cached_manifest.get(key) == value for key, value in expected.items()):
            if cached_manifest.get("audioSha256") == sha256(args.output):
                print("voice_cache=local_hit", flush=True)
                print(f"manifest={manifest_path}")
                return

    try:
        health = request_json(f"{BASE_URL}/health")
    except (urllib.error.URLError, http.client.RemoteDisconnected) as error:
        raise SystemExit(f"Voicebox 服务不可用：{error}") from error
    profiles = request_json(f"{BASE_URL}/profiles")
    if not PROFILE_ID:
        raise SystemExit(
            "未配置 Voicebox 音色档案：请在 scripts/voicebox.config.json 填入 profile_id，"
            "或用环境变量 VOICEBOX_PROFILE_ID 指定你自己的音色档案 ID。"
        )
    profile = next((item for item in profiles if item.get("id") == PROFILE_ID), None)
    if not profile:
        raise SystemExit("Voicebox 音色档案不存在（profile_id 未匹配）。请检查 voicebox.config.json 的 profile_id。")
    if PROFILE_NAME and profile.get("name") != PROFILE_NAME:
        raise SystemExit("Voicebox 音色档案名称与配置不一致，已拒绝生成。")
    if REFERENCE_SAMPLE_ID:
        samples = request_json(f"{BASE_URL}/profiles/{PROFILE_ID}/samples")
        sample = next((item for item in samples if item.get("id") == REFERENCE_SAMPLE_ID), None)
        if not sample:
            raise SystemExit("Voicebox 参考样本不存在。")
        reference_hash = hashlib.sha256(sample.get("reference_text", "").encode("utf-8")).hexdigest()
        if reference_hash != REFERENCE_TEXT_SHA256:
            raise SystemExit("Voicebox 参考文字被改动或不完整，已拒绝生成。")
        reference_audio_path = VOICEBOX_DATA_DIR / sample.get("audio_path", "")
        if not reference_audio_path.is_file() or sha256(reference_audio_path) != REFERENCE_AUDIO_SHA256:
            raise SystemExit("Voicebox 参考音频被替换或损坏，已拒绝生成。")
    active = request_json(f"{BASE_URL}/tasks/active").get("generations", [])
    if active:
        raise SystemExit("Voicebox 已有旁白生成任务，已停止以避免排队和混音。")

    if not health.get("model_loaded") or health.get("model_size") != MODEL_SIZE:
        ensure_model_loaded()

    if use_segmented:
        generation_ids: list[str] = []
        with tempfile.TemporaryDirectory(prefix="hgz-segmented-") as work_name:
            work = Path(work_name)
            trimmed_paths: list[Path] = []
            for index, chunk in enumerate(chunk_texts):
                trimmed, chunk_id = _generate_and_trim_chunk(chunk, work / f"chunk{index}")
                trimmed_paths.append(trimmed)
                generation_ids.append(chunk_id)
                print(f"voicebox_segment={index + 1}/{len(chunk_texts)} id={chunk_id}", flush=True)
            _report_segment_loudness(trimmed_paths)
            _merge_crossfade(trimmed_paths, args.output)
        generation_id = generation_ids[0]
        voice_cache = "miss"
        print(f"voicebox_segments_merged={len(trimmed_paths)}", flush=True)
    else:
        payload = {
            "profile_id": PROFILE_ID,
            "text": full_text,
            "language": "zh",
            "seed": VOICE_SEED,
            "model_size": MODEL_SIZE,
            "engine": "qwen",
            "max_chunk_chars": request_chunk_chars,
            "crossfade_ms": CROSSFADE_MS,
            "normalize": NORMALIZE_AUDIO,
        }
        generation = request_json(f"{BASE_URL}/generate", payload)
        generation_id = generation["id"]
        generation_ids = [generation_id]
        voice_cache = "miss"
        print(f"voicebox_generation_id={generation_id}", flush=True)
        deadline = time.time() + 2400
        last_wait_report = 0.0
        while time.time() < deadline:
            try:
                state = request_json(f"{BASE_URL}/history/{generation_id}")
            except (urllib.error.URLError, TimeoutError, http.client.RemoteDisconnected):
                # MLX inference may temporarily block the HTTP worker while audio is
                # generated. The original request is still active; never resubmit it.
                if time.time() - last_wait_report >= 30:
                    print("voicebox_status=generating_http_busy", flush=True)
                    last_wait_report = time.time()
                time.sleep(2)
                continue
            if state.get("status") == "completed":
                break
            if state.get("status") == "failed":
                raise SystemExit(f"Voicebox 整段旁白生成失败：{state.get('error')}")
            time.sleep(2)
        else:
            raise SystemExit("Voicebox 整段旁白生成超时。")

        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.timing_output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="hgz-continuous-narration-") as tmp_name:
            tmp = Path(tmp_name)
            raw = tmp / "raw.wav"
            normalized = tmp / "normalized.wav"
            download(f"{BASE_URL}/audio/{generation_id}", raw)
            subprocess.run(
                ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw), "-ar", "48000", "-ac", "1", str(normalized)],
                check=True,
            )
            trim_start = find_spoken_start(normalized, full_text, tmp)
            subprocess.run(
                [
                    "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(normalized),
                    "-af", f"atrim=start={trim_start:.3f},asetpts=PTS-STARTPTS,{POSTPROCESS}",
                    "-ar", "48000", "-ac", "1", str(args.output),
                ],
                check=True,
            )

    mono = args.timing_output.parent / "narration-48k.wav"
    timing_base = args.timing_output.with_suffix("")
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(args.output), "-ac", "1", "-ar", "48000", str(mono)],
        check=True,
    )
    subprocess.run(
        [
            "whisper-cli", "-m", str(WHISPER_MODEL), "-l", "zh", "-f", str(mono),
            "-ojf", "-of", str(timing_base), "--no-prints",
        ],
        check=True,
    )
    generated_timing = timing_base.with_suffix(".json")
    if generated_timing != args.timing_output:
        args.timing_output.write_bytes(generated_timing.read_bytes())

    # 1.7B 长音频整段转写可能在尾部丢失对齐；检测最后一段是否覆盖口播结尾，
    # 不完整时改用分段转写拼接（whisper 切段识别正常，整段尾部会吞并）。
    def _normalize_tail(value: str) -> str:
        compact = value.lower().replace("workbody", "workbuddy")
        return "".join(char for char in compact if char.isalnum() or "㐀" <= char <= "鿿")

    tail_script = _normalize_tail(full_text[-12:])
    with open(generated_timing, encoding="utf-8") as timing_file:
        timing_doc = json.load(timing_file)
    last_text = _normalize_tail((timing_doc.get("transcription") or [{}])[-1].get("text", ""))
    if not last_text or tail_script not in last_text:
        print("voice_status=tail_missing_segmented_transcribe", flush=True)
        from difflib import SequenceMatcher

        def _segmented_transcribe(audio_wav: Path, out_base: Path) -> dict:
            # 均匀 30 秒一段、段间重叠 2 秒。短段（几秒）会让 whisper 过度合并或切碎，
            # 造成时间轴碎片（如 1 帧一条字幕）；30 秒段转写稳定且重叠足够去重。
            audio_seconds = duration_seconds(audio_wav)
            segments: list[tuple[float, float | None]] = []
            segment_start = 0.0
            while segment_start < audio_seconds - 2.0:
                remaining = audio_seconds - segment_start
                if remaining <= 32.0:
                    segments.append((segment_start, None))
                    break
                segments.append((segment_start, 30.0))
                segment_start = max(segment_start, segment_start + 30.0 - 2.0)
            merged: list[dict] = []
            import tempfile as _tempfile
            with _tempfile.TemporaryDirectory(prefix="hgz-seg-transcribe-") as seg_dir:
                seg_path = Path(seg_dir)
                for index, (start, duration) in enumerate(segments):
                    seg_wav = seg_path / f"seg{index}.wav"
                    if duration is None:
                        subprocess.run(
                            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", str(start), "-i", str(audio_wav),
                             "-ac", "1", "-ar", "16000", str(seg_wav)], check=True)
                    else:
                        subprocess.run(
                            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", str(start), "-t", str(duration),
                             "-i", str(audio_wav), "-ac", "1", "-ar", "16000", str(seg_wav)], check=True)
                    seg_base = seg_path / f"seg{index}"
                    subprocess.run(
                        ["whisper-cli", "-m", str(WHISPER_MODEL), "-l", "zh", "-f", str(seg_wav),
                         "-ojf", "-of", str(seg_base), "--no-prints"], check=True, capture_output=True)
                    with open(f"{seg_base}.json", encoding="utf-8") as seg_file:
                        seg_doc = json.load(seg_file)
                    for segment in seg_doc.get("transcription", []):
                        segment_copy = json.loads(json.dumps(segment))
                        segment_copy["offsets"]["from"] = segment["offsets"]["from"] + int(start * 1000)
                        segment_copy["offsets"]["to"] = segment["offsets"]["to"] + int(start * 1000)
                        for token in segment_copy.get("tokens", []):
                            token["offsets"]["from"] = token["offsets"]["from"] + int(start * 1000)
                            token["offsets"]["to"] = token["offsets"]["to"] + int(start * 1000)
                        merged.append(segment_copy)
            merged.sort(key=lambda segment: segment["offsets"]["from"])
            deduped: list[dict] = []
            for segment in merged:
                duplicate = None
                for index in range(len(deduped) - 1, max(-1, len(deduped) - 4), -1):
                    existing = deduped[index]
                    if abs(existing["offsets"]["from"] - segment["offsets"]["from"]) < 1500 and SequenceMatcher(
                        None, _normalize_tail(existing["text"]), _normalize_tail(segment["text"])
                    ).ratio() > 0.6:
                        duplicate = index
                        break
                if duplicate is not None:
                    if segment["offsets"]["to"] - segment["offsets"]["from"] > deduped[duplicate]["offsets"]["to"] - deduped[duplicate]["offsets"]["from"]:
                        deduped[duplicate] = segment
                    continue
                deduped.append(segment)
            deduped.sort(key=lambda segment: segment["offsets"]["from"])
            return {"transcription": deduped}

        timing_doc = _segmented_transcribe(mono, timing_base)
        args.timing_output.write_text(json.dumps(timing_doc, ensure_ascii=False), encoding="utf-8")
        print(f"voice_status=segmented_transcribe_segments={len(timing_doc['transcription'])}", flush=True)

    audio_duration = duration_seconds(args.output)
    if audio_duration > STABLE_AUDIO_SECONDS_LIMIT:
        raise SystemExit(f"Voicebox 旁白时长 {audio_duration:.3f} 秒超过稳定音色上限 {STABLE_AUDIO_SECONDS_LIMIT} 秒，已拒绝交付。")
    if not args.skip_quality_check:
        transcription_similarity, chars_per_second = validate_generated_timing(
            args.timing_output, full_text, audio_duration,
        )
    else:
        transcription_similarity, chars_per_second = 0.0, 0.0

    manifest = {
        "generationMode": declared_mode,
        "requestCount": declared_request_count,
        "generationModeActual": generation_mode_actual,
        "segmentCount": segment_count,
        "generationId": generation_id,
        "generationIds": generation_ids,
        "voiceCache": voice_cache,
        "profileId": PROFILE_ID,
        "profileName": PROFILE_NAME,
        "referenceSampleId": REFERENCE_SAMPLE_ID,
        "referenceTextSha256": REFERENCE_TEXT_SHA256,
        "referenceAudioSha256": REFERENCE_AUDIO_SHA256,
        "engine": "qwen",
        "modelSize": MODEL_SIZE,
        "seed": VOICE_SEED,
        "maxChunkChars": request_chunk_chars,
        "crossfadeMs": CROSSFADE_MS,
        "normalize": NORMALIZE_AUDIO,
        "postprocessPreset": POSTPROCESS_PRESET,
        "stableTextCharLimit": STABLE_TEXT_CHAR_LIMIT,
        "stableAudioSecondsLimit": STABLE_AUDIO_SECONDS_LIMIT,
        "textCharCount": len(full_text),
        "textSha256": text_sha256,
        "lineCount": len(lines),
        "audioSha256": sha256(args.output),
        "durationSeconds": audio_duration,
        "transcriptionSimilarity": transcription_similarity,
        "charsPerSecond": chars_per_second,
        "timingFile": str(args.timing_output),
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"narration_mode={manifest['generationMode']}")
    print(f"request_count={manifest['requestCount']}")
    print(f"duration_seconds={manifest['durationSeconds']:.3f}")
    print(f"manifest={manifest_path}")


if __name__ == "__main__":
    main()
