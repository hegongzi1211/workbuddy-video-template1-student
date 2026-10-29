import React from "react";
import { interpolate } from "remotion";
import { COLORS, FONTS, LAYOUT, type Scene } from "../data/defaults";

interface CoverCardProps {
  /** 场景内相对帧 */
  local: number;
  /** 封面场景数据（kicker / heading / headingBig / subheading） */
  scene: Scene;
  /** 卡头左侧品牌串（默认 WORKBUDDY · 9 月必装清单） */
  brandLabel?: string;
  /** 卡头右侧徽标（默认 10 SKILLS） */
  badgeRight?: string;
  /** 封面底部条标签（品牌署名，不出现「封面」字样） */
  footLabel?: string;
  /** 封面时长（帧），用于光扫节奏 */
  durationInFrames?: number;
  /** 底部编号胶囊个数 */
  pipCount?: number;
}

/**
 * 视频封面卡（放到视频首帧）
 *
 * 1:1 对齐参考视频「看到的爆款…(#vibeknow #讲解视频)」的开场卡（01/09）：
 *   白卡 + 顶部青绿细线 → 卡头（青绿方图标 + 品牌串 / 右徽标）
 *   → 英文小标 kicker（字距拉开）→ 深绿衬线大标题（两行，第二行超大）
 *   → 副标 → 编号胶囊行 → 底部进度条 + 右下标签
 *
 * 关键：本卡在 frame 0 **即完整呈现**（不做入场 stagger），
 * 保证视频首帧就是一张可直接当封面的完整画面；仅保留极淡的青绿光扫维持"活"感。
 */
export const CoverCard: React.FC<CoverCardProps> = ({
  local,
  scene,
  brandLabel = "WORKBUDDY · 9 月必装清单",
  badgeRight = "10 SKILLS",
  footLabel = "你的频道名 · 你的Slogan",
  durationInFrames = 15,
  pipCount = 10,
}) => {
  const kicker = scene.kicker ?? "SEPTEMBER PICKS";
  const heading = scene.heading ?? "9 月必装的";
  const headingBig = scene.headingBig ?? "10 大 Skill";
  const sub = scene.subheading ?? "每一个我都自己跑过，能用才留下";
  const pips = Array.from({ length: pipCount }, (_, i) => String(i + 1).padStart(2, "0"));
  // 超大字自适应：字数多时自动缩小，保证永远只占一行（卡内有效宽 ~820）
  const bigSize = Math.min(
    170,
    Math.max(64, Math.floor(820 / Math.max(1, Array.from(headingBig).length))),
  );

  // 极淡青绿光扫（frame 0 时在画面外，不影响首帧成品度）
  const sweepX = interpolate(local, [0, durationInFrames], [-560, 1320]);
  // 图标柔光呼吸（frame 0 即处于可见状态）
  const glow = 0.55 + 0.45 * Math.sin((local / 30) * (Math.PI * 2) / 2.6);

  return (
    <div
      style={{
        position: "absolute",
        left: LAYOUT.card.x,
        top: LAYOUT.card.y,
        width: LAYOUT.card.w,
        height: LAYOUT.card.h,
        backgroundColor: COLORS.card,
        borderRadius: LAYOUT.card.radius,
        border: `1.5px solid ${COLORS.cardBorder}`,
        boxShadow: `0 26px 64px ${COLORS.cardShadow}`,
        overflow: "hidden",
      }}
    >
      {/* 顶部青绿渐变细线 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "100%",
          height: 5,
          background: `linear-gradient(90deg, ${COLORS.teal} 0%, ${COLORS.tealSoft} 60%, transparent 100%)`,
        }}
      />

      {/* 极淡青绿光扫（斜向扫过白卡） */}
      <div
        style={{
          position: "absolute",
          left: sweepX,
          top: -320,
          width: 300,
          height: 1800,
          transform: "rotate(16deg)",
          background:
            "linear-gradient(90deg, rgba(22,206,176,0) 0%, rgba(22,206,176,0.10) 50%, rgba(22,206,176,0) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 卡头行：青绿方图标 + 品牌串 / 右徽标 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inner.x,
          top: 44,
          width: LAYOUT.inner.w,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 15,
              background: `linear-gradient(135deg, ${COLORS.teal} 0%, ${COLORS.tealDeep} 100%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 8px ${14 + glow * 10}px rgba(22, 206, 176, ${0.28 + glow * 0.14})`,
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 5h10l4 4v10H5z"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M8.4 12.6l2 2 4-4.6"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span
            style={{
              fontFamily: FONTS.body,
              fontSize: 27,
              fontWeight: 700,
              color: COLORS.greenDeep,
              letterSpacing: 1,
            }}
          >
            {brandLabel}
          </span>
        </div>
        <span
          style={{
            fontFamily: FONTS.body,
            fontSize: 23,
            fontWeight: 800,
            color: COLORS.teal,
            letterSpacing: 2,
          }}
        >
          {badgeRight}
        </span>
      </div>

      {/* 中部内容块：铺满卡内（space-between），不再整块压在卡正中 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 152,
          width: "100%",
          height: LAYOUT.card.h - 152 - 148,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* 英文小标 */}
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: 28,
            fontWeight: 700,
            color: COLORS.tealDeep,
            letterSpacing: 10,
            paddingLeft: 12,
          }}
        >
          {kicker}
        </div>

        {/* 深绿衬线大标题 · 第一行 */}
        <div
          style={{
            marginTop: 20,
            fontFamily: FONTS.display,
            fontSize: 68,
            fontWeight: 800,
            color: COLORS.greenDeep,
            letterSpacing: 3,
            lineHeight: 1.15,
          }}
        >
          {heading}
        </div>

        {/* 深绿衬线大标题 · 第二行（超大） */}
        <div
          style={{
            marginTop: 4,
            fontFamily: FONTS.display,
            fontSize: bigSize,
            fontWeight: 800,
            color: COLORS.greenDeep,
            letterSpacing: 4,
            lineHeight: 1.05,
            whiteSpace: "nowrap",
          }}
        >
          {headingBig}
        </div>

        {/* 副标 */}
        <div
          style={{
            marginTop: 24,
            fontFamily: FONTS.body,
            fontSize: 36,
            fontWeight: 400,
            color: COLORS.inkSoft,
            letterSpacing: 1,
          }}
        >
          {sub}
        </div>

        {/* 编号胶囊行（01–10） */}
        <div style={{ marginTop: 50, display: "flex", gap: 10, justifyContent: "center" }}>
          {pips.map((p, i) => (
            <div
              key={i}
              style={{
                width: 64,
                height: 64,
                borderRadius: 15,
                backgroundColor: COLORS.chipBg,
                border: `1.5px solid ${COLORS.tealSoft}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONTS.body,
                fontSize: 27,
                fontWeight: 800,
                color: COLORS.greenDeep,
              }}
            >
              {p}
            </div>
          ))}
        </div>
      </div>

      {/* 底部：进度条 + 右下标签 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inner.x,
          bottom: 62,
          width: 520,
          height: 8,
          borderRadius: 4,
          backgroundColor: COLORS.line,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 4,
            background: `linear-gradient(90deg, ${COLORS.teal} 0%, ${COLORS.tealDeep} 100%)`,
          }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          right: 46,
          bottom: 52,
          fontFamily: FONTS.body,
          fontSize: 23,
          fontWeight: 700,
          color: COLORS.inkFaint,
          letterSpacing: 1.5,
        }}
      >
        {footLabel}
      </div>
    </div>
  );
};
