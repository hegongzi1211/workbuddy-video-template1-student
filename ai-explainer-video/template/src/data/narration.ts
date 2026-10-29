/**
 * 旁白时间轴工具
 *  - 把一段口播稿切成「口播短句」（按句末标点 / 必要时长拆分，保证单行不折行）
 *  - 按字符占比估算每条短句在「本段口播」中的时间窗（0..1 的相对比例）
 *  - 把卡片要点（bullets）映射到旁白短句边界，得到每条要点「随声音弹出」的时刻
 *
 * 用途：① 底部字幕按句推进；② 卡内要点跟着旁白逐条出现（不再是开场一次性全亮）。
 */

export const MAX_CHARS = 15; // 兼容旧调用（新逻辑按视觉宽度收口，不再按字数硬切）

/**
 * 目标行宽 / 硬上限（视觉单位）：与 scripts/subtitle_split.py 的 TARGET / HARD 保持一致。
 * HARD = (LAYOUT.subtitle.w − 胶囊 padding 26×2) / LAYOUT.subtitle.fontSize = (756 − 52) / 40 = 17.6
 */
export const LINE_TARGET = 16.4;
export const LINE_HARD = 17.6;
export const LINE_MIN_MERGE = 4.0;

/** 视觉宽度：中文 1.0 / ASCII 0.55 / 空格 0.3（与 Python visual_width 同构） */
export function visualWidth(s: string): number {
  let w = 0;
  for (const ch of s || "") {
    if (ch === " " || ch === "\u3000" || ch === "\t") w += 0.3;
    else if (ch.charCodeAt(0) < 0x2000) w += 0.55;
    else w += 1.0;
  }
  return w;
}

function cleanLine(s: string): string {
  let t = (s || "").trim();
  while (t && !"！？!?".includes(t[t.length - 1]) && /[，,、。：:；;—…\.~～]/.test(t[t.length - 1])) {
    t = t.slice(0, -1).trim();
  }
  return t;
}

function pack(parts: string[]): string[] {
  const lines: string[] = [];
  let buf = "";
  let w = 0;
  for (const p of parts) {
    const pw = visualWidth(p);
    if (!buf) {
      buf = p;
      w = pw;
    } else if (w + pw <= LINE_TARGET) {
      buf += p;
      w += pw;
    } else {
      lines.push(buf);
      buf = p;
      w = pw;
    }
  }
  if (buf) lines.push(buf);
  const merged: string[] = [];
  for (const ln of lines) {
    if (
      merged.length &&
      visualWidth(ln) < LINE_MIN_MERGE &&
      visualWidth(merged[merged.length - 1]) + visualWidth(ln) <= LINE_HARD
    ) {
      merged[merged.length - 1] += ln;
    } else {
      merged.push(ln);
    }
  }
  return merged;
}

/** 把口播稿切成单行字幕（语义优先 + 视觉宽度收口，与 scripts/subtitle_split.py 同构） */
export function splitNarration(text: string): string[] {
  const src = (text || "").trim();
  if (!src) return [""];
  const lines: string[] = [];
  for (const seg of src.split(/(?<=[。！？!?；;])/).map((s) => s.trim()).filter(Boolean)) {
    if (visualWidth(seg) <= LINE_HARD) {
      lines.push(seg);
      continue;
    }
    const parts = seg.split(/(?<=[，,、：:—…])/).map((p) => p.trim()).filter(Boolean);
    const flat: string[] = [];
    for (const p of parts) {
      if (visualWidth(p) > LINE_HARD) {
        // 没有可切标点：按词组硬切
        let buf = "";
        let w = 0;
        for (const tk of p.match(/[A-Za-z0-9]+[\.\-_%]*|\s+|[^\sA-Za-z0-9]/g) ?? []) {
          const tw = visualWidth(tk);
          if (w > 0 && w + tw > LINE_TARGET && w >= LINE_MIN_MERGE) {
            flat.push(buf);
            buf = /^\s+$/.test(tk) ? "" : tk;
            w = /^\s+$/.test(tk) ? 0 : tw;
          } else if (buf || !/^\s+$/.test(tk)) {
            buf += tk;
            w += tw;
          }
        }
        if (buf.trim()) flat.push(buf);
      } else {
        flat.push(p);
      }
    }
    lines.push(...pack(flat));
  }
  const out = lines.map(cleanLine).filter(Boolean);
  return out.length ? out : [src];
}

/** 给短句打上时间窗（相对本段 0..1 的比例） */
export interface TimedChunk {
  text: string;
  start: number; // 0..1，相对本段起始
  end: number; // 0..1
}

export function timeNarration(text: string): TimedChunk[] {
  const chunks = splitNarration(text);
  const weights = chunks.map((c) => Math.max(1, Array.from(c).length));
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  let accW = 0;
  return weights.map((w, i) => {
    const start = accW / totalW;
    accW += w;
    return { text: chunks[i], start, end: accW / totalW };
  });
}

/**
 * 计算卡内要点「随旁白弹出」的时刻（单位：秒，相对本场景起始）。
 *  - 按要点在内容区的位置，映射到最近的旁白短句边界，让要点在声音讲到对应位置时入场；
 *  - 首条至少等过卡片进场（cStart），末条留出退场缓冲（cEnd）；
 *  - 保证严格单调递增，避免出现「后点的要点比前点更早出现」。
 */
export function bulletRevealTimes(
  narrationText: string,
  bulletCount: number,
  sceneDurSec: number,
  fps: number,
): number[] {
  const B = bulletCount || 0;
  if (B === 0) return [];
  const cStart = Math.min(0.6, sceneDurSec * 0.12);
  const cEnd = Math.max(cStart + 0.4, sceneDurSec - Math.min(0.7, sceneDurSec * 0.14));

  const chunks = timeNarration(narrationText);
  if (chunks.length === 0) {
    return evenSpread(B, cStart, cEnd);
  }

  const times: number[] = [];
  for (let i = 0; i < B; i++) {
    const frac = B === 1 ? 0 : i / (B - 1);
    // 找中心最接近 frac 的短句
    let ci = 0;
    let best = Infinity;
    for (let c = 0; c < chunks.length; c++) {
      const center = (chunks[c].start + chunks[c].end) / 2;
      const d = Math.abs(center - frac);
      if (d < best) {
        best = d;
        ci = c;
      }
    }
    let t = chunks[ci].start * sceneDurSec;
    t = Math.max(cStart, Math.min(cEnd, t));
    times.push(t);
  }
  // 单调修正
  for (let i = 1; i < B; i++) {
    if (times[i] <= times[i - 1]) times[i] = times[i - 1] + 0.25;
  }
  return times;
}

function evenSpread(B: number, cStart: number, cEnd: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < B; i++) {
    const frac = B === 1 ? 0 : i / (B - 1);
    out.push(cStart + frac * (cEnd - cStart));
  }
  return out;
}

/**
 * 用「真实语音时间轴」排卡内要点：lineStarts 是该场景每句旁白的真实开口时刻（秒，相对场景起点）。
 * 把要点按顺序挂到短句起点上，首尾均匀取样，并保证单调递增、避开卡片进出场。
 * 比按字数估算可靠——要点会在配音真的讲到它时才弹出来。
 */
export function bulletTimesFromLines(
  lineStarts: number[],
  bulletCount: number,
  sceneDurSec: number,
): number[] {
  const B = bulletCount || 0;
  if (B === 0 || lineStarts.length === 0) return [];
  const cStart = Math.min(0.6, sceneDurSec * 0.12);
  const cEnd = Math.max(cStart + 0.4, sceneDurSec - Math.min(0.7, sceneDurSec * 0.14));
  const out: number[] = [];
  for (let i = 0; i < B; i++) {
    const frac = B === 1 ? 0 : i / (B - 1);
    const idx = Math.min(
      lineStarts.length - 1,
      Math.max(0, Math.round(frac * (lineStarts.length - 1))),
    );
    out.push(Math.max(cStart, Math.min(cEnd, lineStarts[idx])));
  }
  for (let i = 1; i < B; i++) {
    if (out[i] <= out[i - 1]) out[i] = out[i - 1] + 0.25;
  }
  return out;
}
