import React from "react";
import { interpolate, Loop, OffthreadVideo, staticFile } from "remotion";
import { COLORS, FONTS, FPS, LAYOUT, type Scene } from "../data/defaults";
import { ENDCARD_SWITCH_FRAME, TIMELINE } from "../data/timeline";

/**
 * 片尾卡（EndCard）—— 两幕，节奏严格跟着旁白走：
 *
 *   幕一「收个尾」：旁白还在说「这六个功能的入口都不起眼 / 但打开一次就回不去了」，
 *                  画面就只放这两行收束语（按旁白真实开口时刻分别淡入），
 *                  绝不提前把关注卡亮出来。
 *   幕二「关注」：  旁白念到「关注 + 频道名」的那一刻才翻面 —— 品牌线 + 关注大标题 +
 *                  中央动态大头像 + 副标 + 底部胶囊条（照「视频模板3」DemoOutro 写法）。
 *
 * 翻面帧来自 scripts/build_timeline.py 量出来的真实语音时刻（anchor.endcardSwitchFrame）。
 */

const C = LAYOUT.card;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const EndCard: React.FC<{
  scene: Scene;
  local: number;
  avatarSrc?: string;
  durationInFrames?: number;
  /** 本场景起点在全片时间轴上的秒数（用于把旁白真实开口时刻换算成本地帧） */
  sceneStartSec?: number;
}> = ({ scene, local, avatarSrc, durationInFrames = 150, sceneStartSec = 0 }) => {
  const e = scene.endcard;
  const switchFrame = e?.switchFrame ?? ENDCARD_SWITCH_FRAME;

  // —— 幕一：收束语两行，各自按旁白真实开口时刻淡入 ——
  const ecLines = TIMELINE.scenes["endcard"]?.lines ?? [];
  const localAt = (i: number, fallback: number) => {
    const ln = ecLines[i];
    return ln ? Math.max(0, (ln.s - sceneStartSec) * FPS) : fallback;
  };
  const line1At = localAt(0, 6);
  const line2At = localAt(1, line1At + 42);

  const l1In = interpolate(local, [line1At, line1At + 14], [0, 1], clamp);
  const l2In = interpolate(local, [line2At, line2At + 14], [0, 1], clamp);
  const pipsIn = interpolate(local, [line2At + 8, line2At + 26], [0, 1], clamp);
  const curtainOut = interpolate(local, [switchFrame - 10, switchFrame + 4], [1, 0], clamp);
  const curtainOpacity = Math.min(l1In, curtainOut);

  // —— 幕二：关注卡（入场全部相对 switchFrame 计时） ——
  // 节奏压紧：旁白从「关注 + 频道名」到「后面接着拆…」只有 0.8s，入场必须在这个窗口内落定。
  const t = local - switchFrame;
  const brandIn = interpolate(t, [0, 10], [0, 1], clamp);
  const titleIn = interpolate(t, [0, 12], [0, 1], clamp);
  const avatarIn = interpolate(t, [4, 20], [0, 1], clamp);
  const subIn = interpolate(t, [14, 26], [0, 1], clamp);
  const barIn = interpolate(t, [20, 32], [0, 1], clamp);
  const cardOpacity = interpolate(t, [-2, 8], [0, 1], clamp);

  const pips = e?.curtainPips ?? 6;

  return (
    <div
      style={{
        position: "absolute",
        left: C.x,
        top: C.y,
        width: C.w,
        height: C.h,
        borderRadius: C.radius,
        backgroundColor: COLORS.card,
        border: `1.5px solid ${COLORS.cardBorder}`,
        boxShadow: `0 26px 70px ${COLORS.cardShadow}`,
        overflow: "hidden",
        fontFamily: FONTS.body,
      }}
    >
      {/* 卡头小标（只在幕一显示；幕二顶部让给品牌线，否则两者会叠在一起） */}
      <div
        style={{
          position: "absolute",
          left: C.pad,
          top: 40,
          display: "flex",
          alignItems: "center",
          gap: 14,
          zIndex: 3,
          opacity: curtainOpacity,
        }}
      >
        <span
          style={{
            display: "inline-block",
            width: 12,
            height: 12,
            borderRadius: "50%",
            backgroundColor: COLORS.teal,
          }}
        />
        <span
          style={{
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 3,
            color: COLORS.inkFaint,
            textTransform: "uppercase",
          }}
        >
          {e?.curtainKicker ?? "收个尾"}
        </span>
      </div>

      {/* ——— 幕一：收束语 ——— */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          padding: `158px ${C.pad}px 96px`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          opacity: curtainOpacity,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 66,
            fontWeight: 700,
            lineHeight: 1.36,
            color: COLORS.greenDeep,
            opacity: l1In,
            transform: `translateY(${(1 - l1In) * 26}px)`,
          }}
        >
          {e?.curtainLine1 ?? "这六个功能的入口都不起眼，"}
        </div>
        <div
          style={{
            marginTop: 22,
            fontFamily: FONTS.display,
            fontSize: 66,
            fontWeight: 700,
            lineHeight: 1.36,
            color: COLORS.teal,
            opacity: l2In,
            transform: `translateY(${(1 - l2In) * 26}px)`,
          }}
        >
          {e?.curtainLine2 ?? "打开一次就回不去了。"}
        </div>

        {/* 前面讲过的功能数：小方块逐个亮起 */}
        <div style={{ marginTop: 46, display: "flex", gap: 11, opacity: pipsIn }}>
          {Array.from({ length: pips }).map((_, i) => (
            <span
              key={i}
              style={{
                display: "inline-block",
                width: 42,
                height: 11,
                borderRadius: 6,
                backgroundColor: COLORS.teal,
              }}
            />
          ))}
        </div>
      </div>

      {/* ——— 幕二：关注卡 ——— */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "64px 46px 44px",
          opacity: cardOpacity,
        }}
      >
        {/* 顶部：渐变线夹品牌字 */}
        <div style={{ width: "100%", display: "flex", alignItems: "center", gap: 20, opacity: brandIn }}>
          <div
            style={{
              flex: 1,
              height: 2,
              background: `linear-gradient(90deg, transparent, ${COLORS.teal})`,
            }}
          />
          <div style={{ fontSize: 22, letterSpacing: 6, fontWeight: 700, color: COLORS.tealDeep }}>
            {e?.brandLine ?? "YOUR CHANNEL · 你的频道 · 你的Slogan"}
          </div>
          <div
            style={{
              flex: 1,
              height: 2,
              background: `linear-gradient(270deg, transparent, ${COLORS.teal})`,
            }}
          />
        </div>

        {/* 主标题：关注 你的频道 */}
        <div
          style={{
            marginTop: 44,
            fontFamily: FONTS.display,
            fontSize: 84,
            fontWeight: 800,
            lineHeight: 1.1,
            letterSpacing: 4,
            color: COLORS.greenDeep,
            opacity: titleIn,
          }}
        >
          {e?.titlePrefix ?? "关注"}{" "}
          <span style={{ color: COLORS.teal }}>{e?.titleName ?? "你的频道"}</span>
        </div>

        {/* 中央大头像（圆形 · 动态 · 循环） */}
        <div
          style={{
            marginTop: 40,
            width: 364,
            height: 364,
            borderRadius: "50%",
            border: `7px solid ${COLORS.tealSoft}`,
            overflow: "hidden",
            position: "relative",
            boxShadow: `0 24px 60px ${COLORS.cardShadow}`,
            opacity: avatarIn,
            transform: `scale(${0.88 + 0.12 * avatarIn})`,
          }}
        >
          {avatarSrc ? (
            <Loop durationInFrames={durationInFrames}>
              <OffthreadVideo
                src={staticFile(avatarSrc)}
                muted
                volume={0}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </Loop>
          ) : null}
        </div>

        {/* 副标两行 */}
        <div style={{ marginTop: 36, textAlign: "center", opacity: subIn }}>
          <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: 2, color: COLORS.ink }}>
            {e?.subtitle1 ?? "学习更多 AI 工具实战"}
          </div>
          <div
            style={{
              marginTop: 16,
              fontSize: 25,
              fontWeight: 600,
              color: COLORS.inkFaint,
              letterSpacing: 1,
            }}
          >
            {e?.subtitle2 ?? "AI 工具 · 提效技巧 · 实战案例"}
          </div>
        </div>

        {/* 底部胶囊条 */}
        <div
          style={{
            marginTop: 32,
            padding: "14px 34px",
            borderRadius: 999,
            border: `1.5px solid ${COLORS.line}`,
            backgroundColor: COLORS.tealGhost,
            opacity: barIn,
          }}
        >
          <span style={{ fontSize: 25, fontWeight: 600, color: COLORS.inkSoft }}>
            {e?.bottomBar ?? "每一个都自己跑过 · 能用才留下"}
          </span>
        </div>
      </div>
    </div>
  );
};
