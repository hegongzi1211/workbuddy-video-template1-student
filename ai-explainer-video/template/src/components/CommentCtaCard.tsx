import React from "react";
import { interpolate, spring } from "remotion";
import { COLORS, FONTS, FPS, LAYOUT, type Scene } from "../data/defaults";
import { CTALines, type CTALine } from "../data/timeline";

/**
 * 评论区互动卡（CommentCtaCard）—— 固定插在「片尾关注卡」之前，用来换评论。
 *
 * 结构（照「开源初版视频 skill」的 comment_cta 版式，但换成纯白主题写法）：
 *   卡头小标 → 主标题 → 青绿大口令（呼吸脉动）→ 承诺句 → 三枚要点胶囊 → 底部补充行
 *
 * 口令从上往下依次跟着旁白出现：卡片入场 → 口令亮起 → 承诺句 → 要点逐条。
 * 口令的呼吸动画只在整卡期间轻微缩放，不抢字幕。
 */

const C = LAYOUT.card;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const CommentCtaCard: React.FC<{
  scene: Scene;
  local: number;
  /** 本场景起点在全片时间轴上的秒数（用于把旁白真实开口时刻换算成本地帧） */
  sceneStartSec?: number;
}> = ({ scene, local, sceneStartSec = 0 }) => {
  const c = scene.commentCta;

  const kicker = c?.kicker ?? "评论区互动 · COMMENT";
  const title = c?.title ?? "想要这期的工具包";
  const keyword = c?.keyword ?? "工具包";
  const lead = c?.lead ?? "评论区打";
  const offer = c?.offer ?? "我把整理好的清单发给你";
  const items = c?.items ?? [
    { title: "六个入口在哪", note: "一次讲清" },
    { title: "怎么配才不出错", note: "踩过的坑" },
    { title: "哪些场景真能用", note: "不空谈" },
  ];
  const supportText = c?.supportText ?? "一条条回，不群发";

  // 入场：整卡淡入 + 上浮（与内容卡同款节奏）
  const cardIn = interpolate(local, [0, 12], [0, 1], clamp);
  const rise = (delay: number) => spring({
    frame: local - delay,
    fps: FPS,
    config: { damping: 15, stiffness: 120, mass: 0.85 },
  });

  const kickerP = rise(2);
  const titleP = rise(6);
  const keyP = rise(14);
  const offerP = rise(26);
  const barP = rise(38);

  // 口令呼吸：只做轻微缩放，避免抢戏
  const beat = (local % 46) / 46;
  const pulse = 1 + Math.sin(beat * Math.PI * 2) * 0.022;

  // 要点逐条：优先按旁白真实开口时刻，拿不到再按固定间隔
  const lines: CTALine[] = CTALines();
  const at = (i: number, fallback: number) => {
    const ln = lines[i];
    return ln ? Math.max(0, (ln.s - sceneStartSec) * FPS) : fallback;
  };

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
        boxShadow: `0 26px 64px ${COLORS.cardShadow}`,
        overflow: "hidden",
        fontFamily: FONTS.body,
        opacity: cardIn,
        transform: `translateY(${(1 - cardIn) * 34}px)`,
      }}
    >
      {/* 顶部青绿渐变细线 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: 6,
          background: `linear-gradient(90deg, ${COLORS.teal} 0%, ${COLORS.tealSoft} 60%, transparent 100%)`,
        }}
      />

      {/* 卡头小标 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inner.x,
          top: 72,
          display: "flex",
          alignItems: "center",
          gap: 12,
          fontFamily: FONTS.body,
          fontSize: 24,
          fontWeight: 800,
          letterSpacing: 3,
          color: COLORS.tealDeep,
          opacity: kickerP,
          transform: `translateY(${(1 - kickerP) * 14}px)`,
        }}
      >
        <span
          style={{
            width: 13,
            height: 13,
            borderRadius: "50%",
            backgroundColor: COLORS.teal,
          }}
        />
        {kicker}
      </div>

      {/* 主标题 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inner.x,
          top: 150,
          width: LAYOUT.inner.w,
          fontFamily: FONTS.display,
          fontSize: 56,
          fontWeight: 700,
          lineHeight: 1.24,
          color: COLORS.ink,
          opacity: titleP,
          transform: `translateY(${(1 - titleP) * 20}px)`,
        }}
      >
        {title}
      </div>

      {/* 口令块 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inner.x,
          top: 300,
          width: LAYOUT.inner.w,
          height: 292,
          borderRadius: 26,
          backgroundColor: COLORS.rowBg,
          border: `1.5px solid ${COLORS.line}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          opacity: keyP,
          transform: `scale(${0.94 + keyP * 0.06})`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: 27,
            fontWeight: 600,
            color: COLORS.inkSoft,
          }}
        >
          {lead}
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: keyword.length >= 4 ? 76 : 92,
            fontWeight: 800,
            lineHeight: 1.05,
            color: COLORS.tealDeep,
            transform: `scale(${pulse})`,
            letterSpacing: 2,
          }}
        >
          “{keyword}”
        </div>
      </div>

      {/* 承诺句 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inner.x,
          top: 622,
          width: LAYOUT.inner.w,
          fontFamily: FONTS.body,
          fontSize: 27,
          fontWeight: 600,
          lineHeight: 1.4,
          color: COLORS.inkSoft,
          opacity: offerP,
          transform: `translateY(${(1 - offerP) * 16}px)`,
        }}
      >
        {offer}
      </div>

      {/* 三枚要点胶囊 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inner.x,
          top: 702,
          width: LAYOUT.inner.w,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {items.slice(0, 3).map((it, i) => {
          const startFrame = at(i, 40 + i * 8);
          const p = interpolate(local, [startFrame, startFrame + 12], [0, 1], clamp);
          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                padding: "16px 24px",
                borderRadius: 16,
                backgroundColor: COLORS.rowBg,
                border: `1.5px solid ${COLORS.line}`,
                opacity: p,
                transform: `translateX(${(1 - p) * -28}px)`,
              }}
            >
              <span
                style={{
                  flex: "0 0 auto",
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${COLORS.teal} 0%, ${COLORS.tealDeep} 100%)`,
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 18,
                  fontWeight: 800,
                }}
              >
                {i + 1}
              </span>
              <span
                style={{
                  fontFamily: FONTS.body,
                  fontSize: 29,
                  fontWeight: 700,
                  color: COLORS.ink,
                }}
              >
                {it.title}
              </span>
              {it.note ? (
                <span
                  style={{
                    marginLeft: "auto",
                    fontFamily: FONTS.body,
                    fontSize: 22,
                    fontWeight: 500,
                    color: COLORS.inkFaint,
                  }}
                >
                  {it.note}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* 底部补充行 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inner.x,
          bottom: 44,
          width: LAYOUT.inner.w,
          textAlign: "center",
          fontFamily: FONTS.body,
          fontSize: 23,
          fontWeight: 600,
          color: COLORS.inkFaint,
          opacity: barP,
        }}
      >
        {supportText}
      </div>
    </div>
  );
};
