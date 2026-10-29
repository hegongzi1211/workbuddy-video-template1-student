import React from "react";
import { interpolate, spring } from "remotion";
import { COLORS, FONTS, FPS, type Scene } from "../data/defaults";

interface SceneBodyProps {
  scene: Scene;
  /** 场景内相对帧（用于 stagger / 旁白同步） */
  local: number;
  /** 每条要点「随旁白弹出」的时刻（秒，相对本场景起始），与 local 同一时间基准 */
  revealTimes?: number[];
}

const riseIn = (p: number, dist: number, dir: "x" | "y" = "x") => ({
  transform:
    dir === "x"
      ? `translateX(${interpolate(p, [0, 1], [dist, 0])}px)`
      : `translateY(${interpolate(p, [0, 1], [dist, 0])}px)`,
  opacity: interpolate(p, [0, 1], [0, 1]),
});

/**
 * 单条要点（随旁白弹出）
 *  - 不再在场景开场一次性 stagger 全亮，而是等到旁白讲到对应位置才 spring 入场；
 *  - revealSec 之前：完全隐藏（不影响后续布局位置，槽位预留，视觉上"内容逐条长出来"）；
 *  - revealSec 之后：spring 弹出 + 轻微上浮，跟声音强绑定。
 */
const BulletRow: React.FC<{
  index: number;
  title: string;
  desc?: string;
  localSec: number;
  revealSec: number;
  tone?: "teal" | "gray";
  rowPad?: string;
  titleSize?: number;
  descSize?: number;
  /** 撑满分配到的高度（要点块等高均分卡内空间，块内垂直居中） */
  grow?: boolean;
}> = ({
  index,
  title,
  desc,
  localSec,
  revealSec,
  tone = "teal",
  rowPad = "30px 28px",
  titleSize = 38,
  descSize = 26,
  grow = false,
}) => {
  const since = localSec - revealSec;
  const p = spring({
    frame: since * FPS,
    fps: FPS,
    config: { damping: 15, stiffness: 120, mass: 0.9 },
  });
  const dot = tone === "teal" ? COLORS.teal : COLORS.inkFaint;

  return (
    <div
      style={{
        // 卡槽（底色 + 边框）从场景开始就常驻：要点逐条浮现，但槽位一直占着，
        // 否则入场前几条时卡片下半部会空一大片（用户反馈过两次的问题）。
        flex: grow ? 1 : undefined,
        width: grow ? "100%" : undefined,
        padding: rowPad,
        backgroundColor: COLORS.rowBg,
        border: `1.5px solid ${COLORS.line}`,
        borderRadius: 20,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: grow ? "center" : "flex-start",
          gap: 18,
          width: "100%",
          height: grow ? "100%" : undefined,
          ...riseIn(p, -46, "y"),
        }}
      >
      <div
        style={{
          flex: "0 0 auto",
          width: 44,
          height: 44,
          borderRadius: "50%",
          backgroundColor: dot,
          color: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: FONTS.body,
          fontSize: 23,
          fontWeight: 800,
          marginTop: 2,
        }}
      >
        {index + 1}
      </div>
      <div style={{ flex: 1 }}>
        <div
          style={{
            fontFamily: FONTS.body,
            fontSize: titleSize,
            fontWeight: 700,
            color: COLORS.ink,
            lineHeight: 1.25,
            letterSpacing: 0.3,
          }}
        >
          {title}
        </div>
        {desc ? (
          <div
            style={{
              fontFamily: FONTS.body,
              fontSize: descSize,
              fontWeight: 400,
              color: COLORS.inkSoft,
              lineHeight: 1.32,
              marginTop: 8,
            }}
          >
            {desc}
          </div>
        ) : null}
        </div>
      </div>
    </div>
  );
};

export const SceneBody: React.FC<SceneBodyProps> = ({ scene, local, revealTimes }) => {
  const bullets = scene.bullets ?? [];
  const kind = scene.kind ?? "skill";
  const localSec = local / FPS;
  const reveal = revealTimes ?? [];

  // hero / skill：要点逐条（垂直居中排布；隐藏项占槽位，内容随旁白逐条填入）
  // 行高按要点条数自适应：3 条时收紧，避免最后一条被卡片下边缘裁掉。
  if (kind === "hero" || kind === "skill") {
    if (bullets.length === 0) return null;
    const tight = bullets.length >= 3;
    const rowPad = tight ? "24px 26px" : "34px 30px";
    const rowGap = tight ? 22 : 26;
    const titleSize = tight ? 38 : 42;
    const descSize = tight ? 27 : 28;
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          // 均匀铺满 body 区：要点少也不会缩在中间，内容随卡片高度撑开
          justifyContent: "space-between",
          gap: rowGap,
        }}
      >
        {bullets.map((b, i) => (
          <div key={i} style={{ flex: "1 1 0", minHeight: 0, display: "flex" }}>
            <BulletRow
              index={i}
              title={b.title}
              desc={b.desc}
              localSec={localSec}
              revealSec={reveal[i] ?? 0.6 + i * 0.4}
              tone={kind === "hero" ? "gray" : "teal"}
              rowPad={rowPad}
              titleSize={titleSize}
              descSize={descSize}
              grow
            />
          </div>
        ))}
      </div>
    );
  }

  // list：两列小卡（同样随旁白逐条弹出）
  if (kind === "list") {
    return (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          width: "100%",
          height: "100%",
          alignContent: "space-between",
        }}
      >
        {bullets.map((b, i) => {
          const since = localSec - (reveal[i] ?? 0.6 + i * 0.35);
          const p = spring({
            frame: since * FPS,
            fps: FPS,
            config: { damping: 15, stiffness: 120, mass: 0.9 },
          });
          return (
            <div
              key={i}
              style={{
                width: "calc(50% - 7px)",
                padding: "20px 20px",
                backgroundColor: COLORS.rowBg,
                border: `1.5px solid ${COLORS.line}`,
                borderRadius: 18,
                ...riseIn(p, 30, "y"),
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.body,
                  fontSize: 30,
                  fontWeight: 700,
                  color: COLORS.greenDeep,
                }}
              >
                {b.title}
              </div>
              {b.desc ? (
                <div
                  style={{
                    fontFamily: FONTS.body,
                    fontSize: 23,
                    color: COLORS.inkSoft,
                    marginTop: 7,
                    lineHeight: 1.35,
                  }}
                >
                  {b.desc}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    );
  }

  // outro：三条分组概括，随旁白逐条浮现
  // （原实现只把 bullets[0] 做成一颗居中 CTA 胶囊，画面上只出现「01-02 配置与入口」，
  //   与口播「把这六个功能串起来」对不上，等于内容没讲全。这里三条都排出来。）
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        // 同样改成均匀铺满，不再 justifyContent:center
        justifyContent: "space-between",
        gap: 16,
      }}
    >
      {bullets.map((b, i) => {
        const since = localSec - (reveal[i] ?? 0.5 + i * 0.35);
        const p = spring({
          frame: since * FPS,
          fps: FPS,
          config: { damping: 15, stiffness: 120, mass: 0.9 },
        });
        return (
          <div
            key={i}
            style={{
              // 同 hero/skill：卡槽常驻，只有内容随旁白浮入，避免卡片下半部空一大片
              flex: "1 1 0",
              minHeight: 0,
              padding: "15px 20px",
              borderRadius: 16,
              backgroundColor: COLORS.rowBg,
              border: `1.5px solid ${COLORS.line}`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                width: "100%",
                height: "100%",
                ...riseIn(p, 30, "x"),
              }}
            >
            <span
              style={{
                flex: "0 0 auto",
                width: 11,
                height: 11,
                borderRadius: "50%",
                backgroundColor: COLORS.teal,
                marginTop: 12,
              }}
            />
            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontFamily: FONTS.body,
                  fontSize: 29,
                  fontWeight: 700,
                  color: COLORS.greenDeep,
                  lineHeight: 1.25,
                }}
              >
                {b.title}
              </div>
              {b.desc ? (
                <div
                  style={{
                    fontFamily: FONTS.body,
                    fontSize: 22,
                    color: COLORS.inkSoft,
                    lineHeight: 1.3,
                    marginTop: 5,
                  }}
                >
                  {b.desc}
                </div>
              ) : null}
            </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
