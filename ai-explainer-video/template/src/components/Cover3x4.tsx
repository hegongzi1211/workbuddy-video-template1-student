import React from "react";
import { AbsoluteFill } from "remotion";
import { COLORS, FONTS, type ExplainerVideoProps } from "../data/defaults";
import { AvatarBadge } from "./AvatarBadge";

/** 3:4 封面画布 */
const W = 1080;
const H = 1440;

/** 白卡几何（3:4 画布下重新排布，不复用 9:16 的 LAYOUT） */
const CARD = { x: 60, y: 150, w: 960, h: 1230, radius: 34 };

/**
 * 3:4 竖版封面（1080 × 1440）
 *
 * 与正片封面同一套视觉语言（暖米底 + 白卡 + 青绿图标 + 英文 kicker
 * + 深绿衬线大标题 + 编号胶囊 + 底部进度条），只是画布比例换成 3:4，
 * 用于小红书 / 视频号等需要 3:4 封面的场景。
 *
 * 数据仍从 content*.json 读：取 kind==="cover" 的场景 + coverBrand/coverBadge/coverPips/coverFoot。
 */
export const Cover3x4: React.FC<ExplainerVideoProps> = (props) => {
  const coverScene =
    props.scenes.find((s) => s.kind === "cover") ?? props.scenes[0];

  const kicker = coverScene?.kicker ?? "SEPTEMBER PICKS";
  const heading = coverScene?.heading ?? "9 月必装的";
  const headingBig = coverScene?.headingBig ?? "10 大 Skill";
  // 超大字自适应：3:4 画布更宽（卡内有效宽 ~900），字数多时自动缩小，保证一行
  const bigSize = Math.min(
    200,
    Math.max(96, Math.floor(900 / Math.max(1, Array.from(headingBig).length))),
  );
  const sub = coverScene?.subheading ?? "每一个我都自己跑过，能用才留下";
  const brandLabel = props.coverBrand ?? "WORKBUDDY · 9 月必装清单";
  const badgeRight = props.coverBadge ?? "10 SKILLS";
  const footLabel = props.coverFoot ?? "你的频道名 · 你的Slogan";
  const pipCount = props.coverPips ?? 10;
  const pips = Array.from({ length: pipCount }, (_, i) =>
    String(i + 1).padStart(2, "0"),
  );

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${COLORS.bgTop} 0%, ${COLORS.bgMid} 46%, ${COLORS.bgBottom} 100%)`,
      }}
    >
      {/* 背景光斑 */}
      <div
        style={{
          position: "absolute",
          left: -160,
          top: -140,
          width: 860,
          height: 860,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${COLORS.glowA} 0%, rgba(22, 206, 176, 0) 68%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          right: -220,
          bottom: -180,
          width: 900,
          height: 900,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${COLORS.glowB} 0%, rgba(14, 168, 143, 0) 70%)`,
        }}
      />

      {/* 顶部频道条：胶囊 + 右上头像 */}
      <div
        style={{
          position: "absolute",
          left: 72,
          top: 48,
          height: 60,
          padding: "0 28px",
          borderRadius: 30,
          backgroundColor: COLORS.chipBg,
          border: `1.5px solid ${COLORS.tealSoft}`,
          display: "flex",
          alignItems: "center",
          gap: 12,
          fontFamily: FONTS.body,
          fontSize: 28,
          fontWeight: 700,
          color: COLORS.tealDeep,
          letterSpacing: 1,
        }}
      >
        <span style={{ color: COLORS.headerInk }}>{props.channelTag ?? "本期主题"}</span>
        <span>·</span>
        <span style={{ color: COLORS.headerInk }}>{props.titleMain ?? ""}</span>
        <span style={{ color: COLORS.teal }}>{props.titleHighlight ?? ""}</span>
      </div>
      {/* 3:4 封面是独立画布（1080×1440），不叠抖音 UI，头像可放大；
          外沿 = r*1.06+8 = 80，取 cx 944 / cy 92 保证不出画布 */}
      <AvatarBadge src={props.avatarSrc} label={props.avatarLabel} cx={944} cy={92} r={68} />

      {/* 主白卡 */}
      <div
        style={{
          position: "absolute",
          left: CARD.x,
          top: CARD.y,
          width: CARD.w,
          height: CARD.h,
          backgroundColor: COLORS.card,
          borderRadius: CARD.radius,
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
            height: 6,
            background: `linear-gradient(90deg, ${COLORS.teal} 0%, ${COLORS.tealSoft} 60%, transparent 100%)`,
          }}
        />

        {/* 卡头行：青绿方图标 + 品牌串 / 右徽标 */}
        <div
          style={{
            position: "absolute",
            left: 54,
            top: 52,
            width: 852,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: 17,
                background: `linear-gradient(135deg, ${COLORS.teal} 0%, ${COLORS.tealDeep} 100%)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 8px 22px rgba(22, 206, 176, 0.34)",
              }}
            >
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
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
                fontSize: 30,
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
              fontSize: 26,
              fontWeight: 800,
              color: COLORS.teal,
              letterSpacing: 2,
            }}
          >
            {badgeRight}
          </span>
        </div>

        {/* 中部内容块（卡内垂直居中） */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 190,
            width: "100%",
            height: CARD.h - 400,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              fontFamily: FONTS.body,
              fontSize: 32,
              fontWeight: 700,
              color: COLORS.tealDeep,
              letterSpacing: 12,
              paddingLeft: 12,
            }}
          >
            {kicker}
          </div>

          <div
            style={{
              marginTop: 28,
              fontFamily: FONTS.display,
              fontSize: 76,
              fontWeight: 800,
              color: COLORS.greenDeep,
              letterSpacing: 3,
              lineHeight: 1.15,
            }}
          >
            {heading}
          </div>

          <div
            style={{
              marginTop: 6,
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

          <div
            style={{
              marginTop: 34,
              fontFamily: FONTS.body,
              fontSize: 40,
              fontWeight: 400,
              color: COLORS.inkSoft,
              letterSpacing: 1,
            }}
          >
            {sub}
          </div>

          <div style={{ marginTop: 66, display: "flex", gap: 12, justifyContent: "center" }}>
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
                  fontSize: 28,
                  fontWeight: 800,
                  color: COLORS.greenDeep,
                }}
              >
                {p}
              </div>
            ))}
          </div>
        </div>

        {/* 底部：进度条 + 署名 */}
        <div
          style={{
            position: "absolute",
            left: 54,
            bottom: 78,
            width: 600,
            height: 8,
            borderRadius: 4,
            backgroundColor: "#e6efec",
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
            right: 54,
            bottom: 66,
            fontFamily: FONTS.body,
            fontSize: 26,
            fontWeight: 700,
            color: COLORS.inkFaint,
            letterSpacing: 1.5,
          }}
        >
          {footLabel}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const COVER34 = { W, H };
