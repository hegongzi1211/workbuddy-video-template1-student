import React from "react";
import { interpolate } from "remotion";
import { COLORS, FONTS, LAYOUT, type Scene } from "../data/defaults";
import { HOOK_SWITCH_FRAME } from "../data/timeline";

/**
 * 引导语（Hook）—— 照「视频模板3」的开场写法：问题页 → 方案页，两幕叙事。
 *
 * 模板3 原始实现见 src/Template.tsx 的 OpeningNarrative：
 *   幕一 问题页：kicker + 问题标题行 + 青绿高亮 + 描述 + 压力轨（痛点逐个点亮）+ 判定条
 *   幕二 方案页：switchFrame 处切换 → 超大数字方案 + 流水线节点 rail + 结果链（A→B→C）
 *   时间轴：titleIn[0,14] → pressure[18,…] → verdict[34,100] → switch 后
 *           solutionIn[switch,switch+16] → items stagger[switch+10+i*9, …] → result[switch+60,switch+82]
 *
 * 沿用同一套时序与结构，配色换成当前模板的卡片体系（白卡 + 深绿标题 + 青绿高亮）；
 * 两幕内容在卡内**垂直居中**，避免小卡里内容堆在上半、下半大片留白。
 */

const C = LAYOUT.card;

/**
 * 两幕共用的容器样式。
 * 注意：**绝不能用 justifyContent:center** —— 那会把整幕内容压进卡片正中，
 * 上下各空一大条（用户反馈的「所有内容挤在中间」就是这个）。
 * 改成 space-between：第一块贴卡顶、最后一块贴卡底，中间均匀分布。
 */
const STAGE: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  padding: `140px ${C.pad}px 118px`,
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
};

export const HookScene: React.FC<{ scene: Scene; local: number }> = ({ scene, local }) => {
  const o = scene.opening;
  // 翻面帧必须对齐旁白真的念到「差的，就是接下来这六个被低估的功能」的那一刻，
  // 否则会出现「列表已经铺满屏、旁白还在讲上一句」。默认值取自真实语音时间轴。
  const switchFrame = o?.switchFrame ?? HOOK_SWITCH_FRAME;

  // —— 幕一：问题页 ——
  const onProblem = local < switchFrame;
  const problemOut = onProblem ? 1 : 0;
  const titleIn = interpolate(local, [0, 14], [0.35, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 压力轨：进度线推进 + 痛点逐格点亮
  const pressure = interpolate(local, [20, 120], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pressureItems = o?.pressureItems ?? ["问两句", "写点字", "调一调", "就到底", "白装了"];

  const verdictIn = interpolate(local, [40, 140], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // —— 幕二：方案页 ——
  const solutionIn = onProblem
    ? 0
    : interpolate(local, [switchFrame, switchFrame + 16], [0.3, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
  const panelItems = o?.panelItems ?? [];
  const result = o?.result ?? [];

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
      {/* 卡头：引导语标识 */}
      <div
        style={{
          position: "absolute",
          left: C.pad,
          top: 40,
          display: "flex",
          alignItems: "center",
          gap: 14,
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
          {scene.kicker ?? "OPENING"}
        </span>
      </div>

      {/* ——— 幕一：问题页 ——— */}
      <div style={{ ...STAGE, opacity: problemOut }}>
        <div style={{ fontFamily: FONTS.display }}>
          {(o?.problemTitleLines ?? ["装了 WorkBuddy"]).map((line) => (
            <div
              key={line}
              style={{
                fontSize: 72,
                fontWeight: 700,
                lineHeight: 1.18,
                color: COLORS.greenDeep,
                opacity: titleIn,
                transform: `translateX(${(1 - titleIn) * -40}px)`,
              }}
            >
              {line}
            </div>
          ))}
          <div
            style={{
              marginTop: 8,
              fontSize: 62,
              fontWeight: 700,
              lineHeight: 1.18,
              color: COLORS.teal,
              opacity: titleIn,
              transform: `translateX(${(1 - titleIn) * -40}px)`,
            }}
          >
            {o?.problemHighlight ?? "却只当它是聊天框"}
          </div>
        </div>

        <div
          style={{
            fontSize: 33,
            lineHeight: 1.5,
            color: COLORS.inkSoft,
            opacity: titleIn,
          }}
        >
          {o?.problemDescription ?? "每天重复的事，还在自己一件件做"}
        </div>

        {/* 压力轨：一条进度线 + 痛点逐格点亮 */}
        <div>
          <div
            style={{
              height: 6,
              borderRadius: 3,
              backgroundColor: COLORS.line,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: "100%",
                transformOrigin: "left center",
                transform: `scaleX(${pressure})`,
                background: `linear-gradient(90deg, ${COLORS.tealDeep}, ${COLORS.teal})`,
              }}
            />
          </div>
          <div
            style={{
              marginTop: 22,
              display: "grid",
              gridTemplateColumns: `repeat(${pressureItems.length}, 1fr)`,
              gap: 12,
            }}
          >
            {pressureItems.map((item, i) => {
              const itemIn = interpolate(local, [24 + i * 16, 40 + i * 16], [0.25, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <div
                  key={item}
                  style={{
                    padding: "36px 8px",
                    borderRadius: 20,
                    textAlign: "center",
                    fontSize: 32,
                    fontWeight: 700,
                    color: itemIn > 0.9 ? COLORS.ink : COLORS.inkFaint,
                    backgroundColor: itemIn > 0.9 ? COLORS.tealSoft : COLORS.line,
                    opacity: itemIn,
                  }}
                >
                  {item}
                </div>
              );
            })}
          </div>
        </div>

        {/* 判定条 */}
        <div
          style={{
            marginTop: 0,
            display: "flex",
            alignItems: "center",
            gap: 20,
            padding: "32px 44px",
            borderRadius: 999,
            border: `2px solid ${COLORS.teal}`,
            backgroundColor: COLORS.tealGhost,
            opacity: verdictIn,
            transform: `translateY(${(1 - verdictIn) * 14}px)`,
          }}
        >
          <span style={{ fontSize: 34, fontWeight: 600, color: COLORS.inkSoft }}>
            {o?.verdictLabel ?? "用法"}
          </span>
          <strong style={{ fontSize: 46, fontWeight: 800, color: COLORS.teal }}>
            {o?.verdict ?? "只用了一成"}
          </strong>
        </div>
      </div>

      {/* ——— 幕二：方案页 ——— */}
      <div
        style={{
          ...STAGE,
          opacity: solutionIn,
          transform: `translateY(${(1 - solutionIn) * 40}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
          <span style={{ fontSize: 44, fontWeight: 700, color: COLORS.inkSoft }}>
            {o?.solutionPrefix ?? "打开这"}
          </span>
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 156,
              fontWeight: 800,
              lineHeight: 1,
              color: COLORS.teal,
            }}
          >
            {o?.solutionNumber ?? "6"}
          </span>
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 62,
            fontWeight: 700,
            lineHeight: 1.2,
            color: COLORS.greenDeep,
            marginTop: 8,
          }}
        >
          {o?.solutionSuffix ?? "个被低估的功能"}
        </div>

        {/* 流水线节点 rail */}
        <div
          style={{
            marginTop: 0,
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 20,
          }}
        >
          {panelItems.map((item, i) => {
            const itemIn = interpolate(
              local,
              [switchFrame + 8 + i * 7, switchFrame + 22 + i * 7],
              [0, 1],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            );
            return (
              <div
                key={item.label + item.title}
                style={{
                  padding: "32px 24px",
                  borderRadius: 20,
                  backgroundColor: COLORS.tealGhost,
                  borderLeft: `5px solid ${COLORS.teal}`,
                  opacity: itemIn,
                  transform: `translateX(${(1 - itemIn) * 30}px)`,
                }}
              >
                <div style={{ fontSize: 24, fontWeight: 800, color: COLORS.teal, letterSpacing: 1 }}>
                  {item.label}
                </div>
                <div style={{ marginTop: 8, fontSize: 36, fontWeight: 700, color: COLORS.ink }}>
                  {item.title}
                </div>
              </div>
            );
          })}
        </div>

        {/* 结果链：A → B → C … */}
        {result.length ? (
          <div
            style={{
              marginTop: 0,
              fontSize: 34,
              fontWeight: 700,
              color: COLORS.inkSoft,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              opacity: interpolate(local, [switchFrame + 46, switchFrame + 66], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {result.map((item, i) => (
              <React.Fragment key={item}>
                <span>{item}</span>
                {i < result.length - 1 ? (
                  <b style={{ color: COLORS.teal, margin: "0 10px" }}>→</b>
                ) : null}
              </React.Fragment>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};
