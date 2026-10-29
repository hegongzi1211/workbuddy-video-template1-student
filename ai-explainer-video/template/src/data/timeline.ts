/**
 * 旁白时间轴（真实语音版）
 *
 * `narration-timeline.json` 由 scripts/build_timeline.py 生成：
 * 它用旁白音频的「真实有声区间」+ 动态规划，把口播稿切成单行字幕短句并给出每句的
 * 绝对起止时间（秒，视频时间轴，已含封面 0.5s 偏移）。
 *
 * 为什么必须用它：按「字符数平均分配场景时长」估算出来的时间窗，与配音真实节奏会有
 * 0.5~3s 的漂移——典型表现就是片尾「关注 你的频道」已经出现，旁白还在讲上一段内容。
 * 字幕 / 卡内要点 / 引导语翻面 / 片尾翻面，全部改由这份真实时间轴驱动。
 */
import RAW from "./narration-timeline.json";

export interface NarrationLine {
  /** 单行字幕文本（与 src/data/narration.ts 的 splitNarration 同构切出） */
  text: string;
  /** 绝对起始秒（视频时间轴） */
  s: number;
  /** 绝对结束秒（视频时间轴） */
  e: number;
}

export interface SceneTimeline {
  start: number;
  end: number;
  lines: NarrationLine[];
}

export const TIMELINE = RAW as unknown as {
  fps: number;
  coverSec: number;
  scenes: Record<string, SceneTimeline>;
  anchor: { hookSwitchFrame?: number; endcardSwitchFrame?: number };
};

/** 非封面场景的 key 顺序（hook, s01…s06, outro, endcard），与 content 中除 cover 外的场景一一对应 */
export const TIMELINE_KEYS = Object.keys(TIMELINE.scenes);

/** 全片字幕序列（按顺序铺平，跨场景自然衔接，不留空档） */
export const ALL_LINES: NarrationLine[] = TIMELINE_KEYS.flatMap((k) => TIMELINE.scenes[k].lines);

/** 取第 i 个非封面场景的短句序列 */
export function linesForIndex(i: number): NarrationLine[] | undefined {
  const k = TIMELINE_KEYS[i];
  return k ? TIMELINE.scenes[k]?.lines : undefined;
}

/** 按视频绝对秒，找出当前应显示的那一句（超出末句则停在末句） */
export function lineAt(lines: NarrationLine[], absSec: number): NarrationLine | undefined {
  if (!lines.length) return undefined;
  let active = lines[0];
  for (const ln of lines) if (absSec >= ln.s) active = ln;
  return active;
}

/** 短句起点换算成「相对本场景起点」的秒（用于卡内要点随声弹出） */
export function relativeStarts(lines: NarrationLine[] | undefined, sceneStartSec: number): number[] {
  if (!lines) return [];
  return lines.map((l) => Math.max(0, l.s - sceneStartSec));
}

/** 评论区互动卡（key="cta"）的短句序列；没有这段时返回空数组 */
export type CTALine = NarrationLine;
export function CTALines(): CTALine[] {
  return TIMELINE.scenes["cta"]?.lines ?? [];
}

/** 引导语翻面帧（真实语音里「差的，就是接下来这六个被低估的功能」的开头） */
export const HOOK_SWITCH_FRAME = TIMELINE.anchor.hookSwitchFrame ?? 217;
/** 片尾翻面帧（真实语音里「关注 + 频道名」的开头），此前画面已亮出关注卡 = 明显超前 */
export const ENDCARD_SWITCH_FRAME = TIMELINE.anchor.endcardSwitchFrame ?? 90;
