import React from "react";
import { AbsoluteFill, interpolate, spring } from "remotion";
import { COLORS, FONTS, FPS, LAYOUT, type Scene } from "../data/defaults";
import { bulletRevealTimes, bulletTimesFromLines } from "../data/narration";
import { linesForIndex, relativeStarts } from "../data/timeline";
import { SceneBody } from "./SceneBody";

interface SceneLayerProps {
  scene: Scene;
  /** 全片当前帧 */
  frame: number;
  sceneStart: number;
  /** 场景结束帧（不含） */
  sceneEnd: number;
  index: number;
  total: number;
  isLast: boolean;
  /** 全片进度 0..1（驱动进度条实时增长） */
  progress: number;
}

/**
 * 单个场景 = 一张白卡
 *  - 进场：spring 从下滑入 + 淡入 + 轻微放大
 *  - 退场：场景结束后 13 帧内上滑淡出（与下一张重叠过渡，非硬切）
 *  - 卡内：序号圆 / 水印 / 标题 / 副标题 / 标签 / 要点 / 进度条 依次 stagger
 */
export const SceneLayer: React.FC<SceneLayerProps> = ({
  scene,
  frame,
  sceneStart,
  sceneEnd,
  index,
  total,
  isLast,
  progress,
}) => {
  // 不在可见窗口内直接跳过（性能）
  if (frame < sceneStart - 3 || frame > sceneEnd + 16) return null;

  const local = frame - sceneStart;

  // 要点「随旁白逐条弹出」的时刻（秒，相对本场景起始）
  // 优先用真实语音时间轴（该场景每句旁白的真实开口时刻），拿不到才回落到按字数估算。
  const sceneDurSec = (scene.durationFrames || 1) / FPS;
  const tlLines = linesForIndex(index);
  const relStarts = relativeStarts(tlLines, sceneStart / FPS);
  const bulletCount = scene.bullets?.length || 0;
  const revealTimes = relStarts.length
    ? bulletTimesFromLines(relStarts, bulletCount, sceneDurSec)
    : bulletRevealTimes(
        scene.narration || scene.subtitle || "",
        bulletCount,
        sceneDurSec,
        FPS,
      );

  const enter = spring({
    frame: local - 3,
    fps: FPS,
    config: { damping: 16, stiffness: 100, mass: 0.95 },
  });
  const exit = isLast
    ? 0
    : interpolate(frame, [sceneEnd - 1, sceneEnd + 13], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const cardY = (1 - enter) * 86 - exit * 130;
  const cardOpacity = enter * (1 - exit);
  const cardScale = 0.965 + enter * 0.035;

  // 卡内元素 stagger
  const el = (delay: number) =>
    spring({ frame: local - delay, fps: FPS, config: { damping: 16, stiffness: 105, mass: 0.9 } });

  const headerP = el(4);
  const wmP = el(6);
  const headP = el(7);
  const subP = el(11);
  const tagP = el(13);
  const barP = el(19);

  // —— 按标题/副标题实际行数动态排版，避免重叠或过大空隙 ——
  const unit = (text: string) => {
    let u = 0;
    for (const ch of text) u += /[\x00-\xff]/.test(ch) ? 0.55 : 1;
    return u;
  };
  // 行数估算偏保守（系数 1.08）：宁可多估一行，把内容区上边界往下放，
  // 也不能少估导致内容被卡片下边缘裁掉（3 条要点时最容易踩）。
  const estLines = (text: string, font: number, width: number, max = 3) =>
    Math.min(max, Math.max(1, Math.ceil((unit(text) * 1.08) / (width / font))));

  const H = LAYOUT.heading;
  const S = LAYOUT.subheading;
  const T = LAYOUT.tags;
  const B = LAYOUT.body;

  const headH = estLines(scene.heading || "", H.fontSize, H.w) * H.fontSize * H.lineHeight;
  const subY = H.y + headH + 24;
  const subH = scene.subheading
    ? estLines(scene.subheading, S.fontSize, S.w, 2) * S.fontSize * S.lineHeight
    : 0;
  const tagsY = subY + (scene.subheading ? subH + 24 : 0);
  const bodyY = tagsY + (scene.tags && scene.tags.length ? 52 : 0);
  const bodyH = LAYOUT.card.h - bodyY - LAYOUT.body.reserveBottom;

  return (
    <AbsoluteFill
      style={{
        transform: `translateY(${cardY}px)`,
        opacity: cardOpacity,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: LAYOUT.card.x,
          top: LAYOUT.card.y,
          width: LAYOUT.card.w,
          height: LAYOUT.card.h,
          backgroundColor: COLORS.card,
          borderRadius: LAYOUT.card.radius,
          // 纯白主题下靠描边把白卡从白底里分出来
          border: `1.5px solid ${COLORS.cardBorder}`,
          boxShadow: `0 26px 64px ${COLORS.cardShadow}`,
          transform: `scale(${cardScale})`,
          transformOrigin: "center top",
          overflow: "hidden",
        }}
      >
        {/* 顶部青绿渐变细线（卡片装饰） */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: "100%",
            height: 5,
            background: `linear-gradient(90deg, ${COLORS.teal} 0%, ${COLORS.tealSoft} 60%, transparent 100%)`,
            opacity: headerP,
          }}
        />

        {/* 大数字水印 */}
        {scene.no ? (
          <div
            style={{
              position: "absolute",
              left: LAYOUT.watermark.x,
              top: LAYOUT.watermark.y,
              fontFamily: FONTS.display,
              fontSize: LAYOUT.watermark.fontSize,
              fontWeight: 800,
              color: COLORS.tealGhost,
              lineHeight: 1,
              opacity: wmP * 0.95,
              transform: `scale(${0.94 + wmP * 0.06})`,
              transformOrigin: "left top",
            }}
          >
            {scene.no}
          </div>
        ) : null}

        {/* 卡头：序号圆 + kicker */}
        <div
          style={{
            position: "absolute",
            left: LAYOUT.cardHeader.x,
            top: LAYOUT.cardHeader.y,
            display: "flex",
            alignItems: "center",
            gap: 20,
            transform: `translateY(${(1 - headerP) * 18}px)`,
            opacity: headerP,
          }}
        >
          <div
            style={{
              width: LAYOUT.cardHeader.noSize,
              height: LAYOUT.cardHeader.noSize,
              borderRadius: "50%",
              background: `linear-gradient(135deg, ${COLORS.teal} 0%, ${COLORS.tealDeep} 100%)`,
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONTS.body,
              fontSize: 24,
              fontWeight: 800,
              boxShadow: "0 8px 20px rgba(22, 206, 176, 0.35)",
            }}
          >
            {scene.no ?? String(index + 1).padStart(2, "0")}
          </div>
          {scene.kicker ? (
            <div
              style={{
                fontFamily: FONTS.body,
                fontSize: 26,
                fontWeight: 700,
                color: COLORS.greenDeep,
                letterSpacing: 1,
              }}
            >
              {scene.kicker}
            </div>
          ) : null}
        </div>

        {/* 右上页码位置已让给大数字水印；页码移到卡片底部一行（见下） */}

        {/* 主标题 */}
        <div
          style={{
            position: "absolute",
            left: LAYOUT.heading.x,
            top: LAYOUT.heading.y,
            width: LAYOUT.heading.w,
            fontFamily: FONTS.body,
            fontSize: LAYOUT.heading.fontSize,
            fontWeight: 800,
            color: COLORS.ink,
            lineHeight: LAYOUT.heading.lineHeight,
            letterSpacing: 0.5,
            transform: `translateY(${(1 - headP) * 26}px)`,
            opacity: headP,
          }}
        >
          {scene.heading}
        </div>

        {/* 副标题 */}
        {scene.subheading ? (
          <div
            style={{
              position: "absolute",
              left: S.x,
              top: subY,
              width: S.w,
              fontFamily: FONTS.body,
              fontSize: S.fontSize,
              fontWeight: 400,
              color: COLORS.inkSoft,
              lineHeight: S.lineHeight,
              transform: `translateY(${(1 - subP) * 20}px)`,
              opacity: subP,
            }}
          >
            {scene.subheading}
          </div>
        ) : null}

        {/* 标签胶囊 */}
        {scene.tags && scene.tags.length > 0 ? (
          <div
            style={{
              position: "absolute",
              left: T.x,
              top: tagsY,
              display: "flex",
              gap: T.gap,
            }}
          >
            {scene.tags.map((t, i) => {
              const tp = spring({
                frame: local - (13 + i * 4),
                fps: FPS,
                config: { damping: 12, stiffness: 130 },
              });
              return (
                <div
                  key={i}
                  style={{
                    padding: `8px ${T.padX}px`,
                    borderRadius: 10,
                    backgroundColor: COLORS.chipBg,
                    border: `1.5px solid ${COLORS.tealSoft}`,
                    color: COLORS.greenDeep,
                    fontFamily: FONTS.body,
                    fontSize: T.fontSize,
                    fontWeight: 600,
                    letterSpacing: 0.5,
                    transform: `scale(${0.7 + tp * 0.3})`,
                    opacity: tagP > 0 ? tp : 0,
                  }}
                >
                  {t}
                </div>
              );
            })}
          </div>
        ) : null}

        {/* 内容区
            这里**不能**用 alignItems:center —— 那会把要点整块压在卡片正中，
            内容少的卡上下各空一大条（就是「所有内容挤在中间」的成因）。
            改成 column + 让 SceneBody 自己用 space-between 把要点均匀铺满 bodyH。 */}
        <div
          style={{
            position: "absolute",
            left: B.x,
            top: bodyY,
            width: B.w,
            height: bodyH,
            opacity: 1,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <SceneBody scene={scene} local={local} revealTimes={revealTimes} />
        </div>

        {/* 底部一行：进度条（随全片进度实时增长）+ 右端页码 */}
        <div
          style={{
            position: "absolute",
            left: LAYOUT.progress.x,
            bottom: LAYOUT.progress.bottom,
            width: LAYOUT.progress.barW,
            height: LAYOUT.progress.h,
            borderRadius: LAYOUT.progress.h / 2,
            backgroundColor: COLORS.line,
            opacity: barP,
          }}
        >
          <div
            style={{
              width: `${Math.min(1, Math.max(0, progress)) * 100}%`,
              height: "100%",
              borderRadius: LAYOUT.progress.h / 2,
              background: `linear-gradient(90deg, ${COLORS.teal} 0%, ${COLORS.tealDeep} 100%)`,
            }}
          />
        </div>
        <div
          style={{
            position: "absolute",
            right: LAYOUT.progress.pageRight,
            bottom: LAYOUT.progress.bottom - 11,
            fontFamily: FONTS.body,
            fontSize: LAYOUT.progress.pageFontSize,
            fontWeight: 700,
            color: COLORS.inkFaint,
            letterSpacing: 1.5,
            opacity: barP,
          }}
        >
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </div>
      </div>
    </AbsoluteFill>
  );
};
