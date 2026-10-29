import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { COLORS, FONTS, FPS, LAYOUT, type ExplainerVideoProps } from "./data/defaults";
import { ALL_LINES, lineAt } from "./data/timeline";
import { visualWidth } from "./data/narration";
import { ChannelHeader } from "./components/ChannelHeader";
import { CoverCard } from "./components/CoverCard";
import { HookScene } from "./components/HookScene";
import { CommentCtaCard } from "./components/CommentCtaCard";
import { EndCard } from "./components/EndCard";
import { SceneLayer } from "./components/SceneLayer";

/**
 * ExplainerVideo（青绿科技风 · 竖屏讲解视频）
 *
 * 版面：背景光斑 → 频道头（固定）→ 场景白卡（逐张进出场）→ 底部字幕
 * 动效：背景光斑漂移 / 卡片进出场过渡 / 卡内元素 stagger / 进度条实时增长 / 字幕淡入
 */
export const ExplainerVideo: React.FC<ExplainerVideoProps> = (props) => {
  const frame = useCurrentFrame();
  const { scenes } = props;

  const totalFrames = scenes.reduce((s, x) => s + (x.durationFrames || 0), 0) || 1;

  // 定位当前场景
  let acc = 0;
  let sceneIndex = scenes.length - 1;
  let sceneStart = 0;
  for (let i = 0; i < scenes.length; i++) {
    const next = acc + (scenes[i].durationFrames || 0);
    if (frame < next) {
      sceneIndex = i;
      sceneStart = acc;
      break;
    }
    acc = next;
  }
  const cur = scenes[sceneIndex] ?? scenes[scenes.length - 1];
  const local = frame - sceneStart;

  const progress = frame / totalFrames;

  // —— 封面卡（若首场景是 cover）：整段旁白整体后移到封面之后，避免封面期间就开口 ——
  const coverFrames = scenes[0]?.kind === "cover" ? scenes[0].durationFrames || 0 : 0;
  const isCover = cur.kind === "cover";
  // 片尾卡：隐藏右上小头像（让位给片尾中央大头像），且不计入页码
  const isEndCard = cur.kind === "endcard";
  // 内容场景数（不含封面卡、评论互动卡与片尾卡），用于卡内页码 "NN / MM"
  const contentTotal = scenes.filter(
    (s) => s.kind !== "cover" && s.kind !== "cta" && s.kind !== "endcard",
  ).length;

  // —— 字幕：改由「真实语音时间轴」驱动 ——
  // 旧做法是把口播稿按字符数平均铺满场景时长，跟真实配音节奏对不上（片尾/引导语能差 1~3s，
  // 出现「画面已经是关注卡，旁白还在讲上一段」）。现在直接用 scripts/build_timeline.py
  // 从旁白音频里量出来的每句真实起止时间：配音念到哪句，字幕就显示哪句。
  const absSec = frame / FPS;
  const tl = lineAt(ALL_LINES, absSec);
  const activeText = tl?.text ?? cur.subtitle ?? "";
  // 出现方式仍照原模板：整句淡入 + 上浮 10px，8 帧完成（起点 = 这句配音的真实开口时刻）
  const sinceFrames = (tl ? Math.max(0, absSec - tl.s) : local / FPS) * FPS;
  const subOpacity = interpolate(sinceFrames, [0, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const subY = interpolate(sinceFrames, [0, 8], [10, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // 字号：固定 40，不随字数缩放。
  // 旧实现是「字数越多字号越小」（44 → 21），每句字数不同字号就每句都在跳，观感就是字幕有大有小。
  // 现在由切句器（视觉宽度 ≤ 18.6）保证单行放得下，字号恒定；只有极个别超宽行才降级到 37 / 34 兜底。
  const subWidth = visualWidth(activeText);
  const subFontSize = subWidth * LAYOUT.subtitle.fontSize <= LAYOUT.subtitle.textWidth
    ? LAYOUT.subtitle.fontSize
    : subWidth * 37 <= LAYOUT.subtitle.textWidth
      ? 37
      : 34;

  // 页脚品牌条入场
  const footP = spring({ frame: frame - 26, fps: FPS, config: { damping: 18, stiffness: 90 } });

  // 背景光斑漂移（缓慢 sin 位移，制造"活"的底）
  const t = frame / FPS;
  const b1x = 240 + Math.sin(t * 0.35) * 100;
  const b1y = 320 + Math.cos(t * 0.28) * 80;
  const b2x = 880 + Math.sin(t * 0.24 + 2) * 90;
  const b2y = 1480 + Math.cos(t * 0.3 + 1) * 100;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(170deg, ${COLORS.bgTop} 0%, ${COLORS.bgMid} 46%, ${COLORS.bgBottom} 100%)`,
        fontFamily: FONTS.body,
        overflow: "hidden",
      }}
    >
      {/* 背景光斑（漂移） */}
      <div
        style={{
          position: "absolute",
          left: b1x - 440,
          top: b1y - 440,
          width: 880,
          height: 880,
          borderRadius: "50%",
          background:
            `radial-gradient(circle, ${COLORS.glowA} 0%, rgba(22, 206, 176, 0) 68%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: b2x - 520,
          top: b2y - 520,
          width: 1040,
          height: 1040,
          borderRadius: "50%",
          background:
            `radial-gradient(circle, ${COLORS.glowB} 0%, rgba(14, 168, 143, 0) 70%)`,
        }}
      />

      {/* 旁白音轨（整体后移 coverFrames：封面期间保持静音，旁白从封面结束处开口） */}
      {props.audioSrc ? (
        <Sequence from={coverFrames}>
          <Audio src={staticFile(props.audioSrc)} volume={props.audioVolume ?? 1} />
        </Sequence>
      ) : null}

      {/* 频道头（固定） */}
      <ChannelHeader
        titleMain={props.titleMain}
        titleHighlight={props.titleHighlight}
        channelTag={props.channelTag}
        avatarSrc={props.avatarSrc}
        avatarLabel={props.avatarLabel}
        hideAvatar={isEndCard}
      />

      {/*
        这里曾经放过一块「卡片底部延伸区」（把白卡从卡底铺到画面底）。
        已删除：它的左右两条 border 在卡片下沿之外露出来，成了一条凭空多出来的线框。
        卡底以下的区域本来就归字幕 + 页脚（y 1408..1541）使用，1560 以下是抖音底部
        UI 覆盖区，不需要、也不该有任何装饰块。画面干净优先。
      */}

      {/* 场景：封面卡 + 内容白卡（逐张进出场） */}
      {scenes.map((sc, i) => {
        let start = 0;
        for (let k = 0; k < i; k++) start += scenes[k].durationFrames || 0;
        const end = start + (sc.durationFrames || 0);
        // 封面卡单独渲染（不计入页码）：与内容卡同样只在可见窗口内渲染，
        // 否则会一路叠加到后续所有场景上（画面糊成一团）。退场时上滑淡出，交棒给首张内容卡。
        if (sc.kind === "cover") {
          if (frame < start - 3 || frame > end + 16) return null;
          const coverOut = interpolate(frame, [end - 8, end + 14], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                inset: 0,
                opacity: coverOut,
                transform: `translateY(${(1 - coverOut) * -60}px)`,
              }}
            >
              <CoverCard
                local={frame - start}
                scene={sc}
                durationInFrames={sc.durationFrames}
                brandLabel={props.coverBrand}
                badgeRight={props.coverBadge}
                pipCount={props.coverPips ?? 10}
                footLabel={props.coverFoot}
              />
            </div>
          );
        }
        // 引导语（hook）、评论区互动（cta）与片尾卡（endcard）：与封面卡同样只在自身可见窗口内渲染，
        // 否则会一路叠加到后续场景上。进场从下方淡入、退场上滑淡出，交棒给下一张卡。
        if (sc.kind === "hook" || sc.kind === "cta" || sc.kind === "endcard") {
          if (frame < start - 3 || frame > end + 16) return null;
          const cardIn = interpolate(frame, [start, start + 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const cardOut = interpolate(frame, [end - 8, end + 14], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const cardOpacity = Math.min(cardIn, cardOut);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                inset: 0,
                opacity: cardOpacity,
                transform: `translateY(${(1 - cardIn) * 40 - (1 - cardOut) * 60}px)`,
              }}
            >
              {sc.kind === "hook" ? (
                <HookScene scene={sc} local={frame - start} />
              ) : sc.kind === "cta" ? (
                <CommentCtaCard scene={sc} local={frame - start} sceneStartSec={start / FPS} />
              ) : (
                <EndCard
                  scene={sc}
                  local={frame - start}
                  avatarSrc={props.avatarSrc}
                  durationInFrames={sc.durationFrames}
                  sceneStartSec={start / FPS}
                />
              )}
            </div>
          );
        }
        const contentIndex =
          scenes
            .slice(0, i + 1)
            .filter((s) => s.kind !== "cover" && s.kind !== "cta" && s.kind !== "endcard").length -
          1;
        return (
          <SceneLayer
            key={i}
            scene={sc}
            frame={frame}
            sceneStart={start}
            sceneEnd={end}
            index={contentIndex}
            total={contentTotal}
            isLast={i === scenes.length - 1}
            progress={progress}
          />
        );
      })}

      {/* 字幕 + 页脚（封面卡期间整体隐藏） */}
      <div style={{ display: isCover ? "none" : "block" }}>
      {/* 底部字幕（按语句切分 · 每次单行 · 整句淡入+上浮） */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.subtitle.x,
          top: LAYOUT.subtitle.y,
          width: LAYOUT.subtitle.w,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            padding: "12px 26px",
            borderRadius: 16,
            backgroundColor: COLORS.card,
            // 纯白底上用描边收边，白胶囊才不会糊进背景里
            border: `1.5px solid ${COLORS.line}`,
            boxShadow: `0 10px 28px ${COLORS.cardShadow}`,
            fontFamily: FONTS.body,
            fontSize: subFontSize,
            fontWeight: 700,
            color: COLORS.ink,
            lineHeight: 1.2,
            letterSpacing: 0.5,
            whiteSpace: "nowrap",
            opacity: subOpacity,
            transform: `translateY(${subY}px)`,
          }}
        >
          {activeText}
        </div>
      </div>

      {/* 页脚品牌条（分隔线 + 品牌标注，同时收住画面底部） */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.footer.x,
          top: LAYOUT.footer.lineY,
          width: LAYOUT.footer.w,
          height: 1,
          background:
            COLORS.lineFade,
          opacity: footP,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: LAYOUT.footer.x,
          top: LAYOUT.footer.y,
          width: LAYOUT.footer.w,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontFamily: FONTS.body,
          fontSize: LAYOUT.footer.fontSize,
          fontWeight: 600,
          letterSpacing: 1.2,
          opacity: footP,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, color: COLORS.footerInk }}>
          <span
            style={{
              display: "inline-block",
              width: 12,
              height: 12,
              borderRadius: "50%",
              backgroundColor: COLORS.teal,
            }}
          />
          {props.footerLeft ?? "你的频道名 · 你的Slogan"}
        </div>
        <div style={{ color: COLORS.footerInk }}>{props.footerRight ?? "你的栏目定位 · 每个都自己跑过"}</div>
      </div>
      </div>
    </AbsoluteFill>
  );
};
