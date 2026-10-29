#!/usr/bin/env python3
"""打印旁白音频的有声区间，用于核对每段真实语音的起止。"""
import sys
import wave
import numpy as np

path = sys.argv[1] if len(sys.argv) > 1 else "public/narration.wav"
offset = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
thr_db = float(sys.argv[3]) if len(sys.argv) > 3 else -42.0

with wave.open(path, "rb") as w:
    sr = w.getframerate()
    n = w.getnframes()
    ch = w.getnchannels()
    sw = w.getsampwidth()
    raw = w.readframes(n)

if sw != 2:
    raise SystemExit(f"expect 16-bit, got {sw*8}-bit")
a = np.frombuffer(raw, dtype="<i2").astype(np.float32)
if ch > 1:
    a = a.reshape(-1, ch).mean(axis=1)
a /= 32768.0

hop = int(sr * 0.01)
frames = len(a) // hop
env = np.array([np.sqrt((a[i * hop:(i + 1) * hop] ** 2).mean() + 1e-12) for i in range(frames)])
db = 20 * np.log10(env + 1e-12)

voiced = db > thr_db
# 合并极短静音（< 12 帧 = 0.12s）
min_gap = 12
segs = []
i = 0
while i < frames:
    if voiced[i]:
        j = i
        while j < frames:
            if voiced[j]:
                j += 1
            else:
                k = j
                while k < frames and not voiced[k]:
                    k += 1
                if k - j >= min_gap or k >= frames:
                    break
                j = k
        segs.append((i * 0.01, j * 0.01))
        i = j
    else:
        i += 1

# 过滤极短
segs = [s for s in segs if s[1] - s[0] > 0.06]
print(f"{path}  dur={len(a)/sr:.3f}s  voiced segments={len(segs)}  offset={offset}")
for s, e in segs:
    print(f"  {s+offset:7.3f} → {e+offset:7.3f}   ({e-s:5.3f}s)")
