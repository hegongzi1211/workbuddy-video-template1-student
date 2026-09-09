#!/usr/bin/env python3
from __future__ import annotations

import fcntl
import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
LOCK = ROOT / "generated" / ".narration-build.lock"
STATUS = ROOT / "generated" / "narration-build.status.json"


def write_status(status: str, **details: object) -> None:
    STATUS.write_text(
        json.dumps(
            {
                "status": status,
                "pid": os.getpid(),
                "updatedAt": datetime.now(timezone.utc).isoformat(),
                **details,
            },
            ensure_ascii=False,
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )


def main() -> None:
    LOCK.parent.mkdir(parents=True, exist_ok=True)
    with LOCK.open("w", encoding="utf-8") as lock_handle:
        try:
            fcntl.flock(lock_handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise SystemExit(
                "已有一个旁白构建在运行，已拒绝重复启动。"
                "请等待当前 build:narration 结束。"
            ) from error
        lock_handle.write(str(os.getpid()))
        lock_handle.flush()
        write_status("running")
        try:
            subprocess.run(["python3", "scripts/validate_narration.py", "narration.txt"], cwd=ROOT, check=True)
            subprocess.run(["python3", "scripts/ensure_voicebox.py"], cwd=ROOT, check=True)
            subprocess.run(
                [
                    "python3",
                    "scripts/build_narration.py",
                    "--text-file",
                    "narration.txt",
                    "--output",
                    "public/audio/narration.wav",
                    "--timing-output",
                    "generated/narration-timing.json",
                ],
                cwd=ROOT,
                check=True,
            )
            subprocess.run(["python3", "scripts/build_captions.py"], cwd=ROOT, check=True)
        except BaseException as error:
            write_status("failed", error=str(error))
            raise
        write_status("completed")


if __name__ == "__main__":
    main()
