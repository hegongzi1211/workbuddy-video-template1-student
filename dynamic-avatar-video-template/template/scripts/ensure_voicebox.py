#!/usr/bin/env python3
from __future__ import annotations

import json
import http.client
import os
import signal
import subprocess
import time
import urllib.error
import urllib.request


HEALTH_URL = "http://127.0.0.1:17493/health"
APP_BINARY = "/Applications/Voicebox.app/Contents/MacOS/voicebox"
STARTUP_TIMEOUT_SECONDS = 150
LOCAL_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def health() -> dict | None:
    try:
        with LOCAL_OPENER.open(HEALTH_URL, timeout=2) as response:
            return json.loads(response.read())
    except (
        urllib.error.URLError,
        TimeoutError,
        json.JSONDecodeError,
        http.client.RemoteDisconnected,
        ConnectionResetError,
    ):
        return None


def process_ids(*args: str) -> set[int]:
    result = subprocess.run(["pgrep", *args], capture_output=True, text=True)
    return {int(raw_pid) for raw_pid in result.stdout.split() if raw_pid.isdigit()}


def stop_voicebox() -> None:
    server_pattern = r"^/Applications/Voicebox\.app/Contents/MacOS/voicebox-server( |$)"
    pids = process_ids("-x", "voicebox") | process_ids(
        "-f", server_pattern
    )
    for pid in pids:
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            continue

    graceful_deadline = time.monotonic() + 5
    while time.monotonic() < graceful_deadline:
        if not health() and not process_ids("-f", server_pattern):
            return
        time.sleep(0.5)

    remaining = process_ids("-x", "voicebox") | process_ids("-f", server_pattern)
    for pid in remaining:
        try:
            os.kill(pid, signal.SIGKILL)
        except ProcessLookupError:
            continue

    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        if not health() and not process_ids("-f", server_pattern):
            return
        time.sleep(0.5)
    raise SystemExit("Voicebox 旧后端未能完全退出，已停止以避免复用卡死进程。")


def voicebox_environment() -> dict[str, str]:
    """Keep a stale desktop proxy from breaking Voicebox model loading."""
    environment = os.environ.copy()
    for key in (
        "HTTP_PROXY",
        "HTTPS_PROXY",
        "ALL_PROXY",
        "NO_PROXY",
        "http_proxy",
        "https_proxy",
        "all_proxy",
        "no_proxy",
    ):
        environment.pop(key, None)
    environment["NO_PROXY"] = "127.0.0.1,localhost,::1"
    # The locked 1.7B model is already complete in the local Hugging Face cache.
    # Keep cold starts independent from transient proxy and network state.
    environment["HF_HUB_OFFLINE"] = "1"
    environment["TRANSFORMERS_OFFLINE"] = "1"
    return environment


def main() -> None:
    if not os.path.exists(APP_BINARY):
        raise SystemExit(f"Voicebox 应用不存在：{APP_BINARY}")

    current = health()
    if current:
        try:
            with LOCAL_OPENER.open("http://127.0.0.1:17493/tasks/active", timeout=3) as response:
                active = json.loads(response.read()).get("generations", [])
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
            active = []
        if active:
            raise SystemExit("Voicebox 已有正在生成的任务，已停止以避免并发和混音。")
        if current.get("model_loaded") and current.get("model_size") == "1.7B":
            print("voicebox_status=ready_cached", flush=True)
            return

    print("voicebox_status=restarting_fresh_backend", flush=True)
    stop_voicebox()
    print("voicebox_status=starting (预热约 60 秒)", flush=True)
    subprocess.Popen(
        [APP_BINARY],
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
        env=voicebox_environment(),
    )

    deadline = time.monotonic() + STARTUP_TIMEOUT_SECONDS
    last_report = 0
    while time.monotonic() < deadline:
        current = health()
        if current:
            print("voicebox_status=server_ready", flush=True)
            return
        elapsed = int(STARTUP_TIMEOUT_SECONDS - (deadline - time.monotonic()))
        if elapsed >= last_report + 10:
            last_report = elapsed
            print(f"voicebox_status=warming_up elapsed={elapsed}s", flush=True)
        time.sleep(2)

    raise SystemExit(
        "Voicebox 全新后端在 150 秒内未启动，已停止。"
        "不得改为逐句生成，请检查 Voicebox 应用。"
    )


if __name__ == "__main__":
    main()
