import {
  AbsoluteFill,
  Audio,
  Img,
  Loop,
  OffthreadVideo,
  Sequence,
  Video,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Fragment } from "react";
import sfxCatalog from "../sfx-catalog.json";
import { getContentLayoutSeed, resolveStructureLayouts } from "./core/layout-resolver";
import { resolveSceneMotion } from "./core/motion-resolver";
import { getActiveCueIndex, resolveCueFrames } from "./core/timing-resolver";
import type {
  CaptionLine,
  EnterPreset,
  Scene,
  SceneSfxCue,
  TemplateProps,
  TransitionPreset,
} from "./schema/video-schema";
import { DeviceStackVisual, HologramNetworkVisual, SpatialPipelineVisual } from "./visuals/TechSpatialVisuals";
import "./style.css";
export type { TemplateProps } from "./schema/video-schema";

const ACCENTS = ["#20ff8f", "#00d7ff", "#ff3796", "#ffbd26"];

const clampInterpolate = (
  frame: number,
  input: number[],
  output: number[],
  easing = Easing.out(Easing.cubic),
) => interpolate(frame, input, output, {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
  easing,
});

const splitDetail = (text: string) => {
  const parts = text.split(/[、，,]|和(?=.{1,8}$)/).map((part) => part.trim()).filter(Boolean);
  return parts.length > 1 ? parts.slice(0, 4) : [text];
};

const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const gridOffset = interpolate(frame, [0, 900], [0, 90], {
    extrapolateLeft: "clamp",
    extrapolateRight: "extend",
  });
  const slowOffset = interpolate(frame, [0, 1800], [0, 160], {
    extrapolateLeft: "clamp",
    extrapolateRight: "extend",
  });
  const glowDrift = interpolate(frame, [0, 1500], [0, 70], { extrapolateRight: "extend" });

  return (
    <AbsoluteFill className="bg">
      <div className="grid" />
      <div className="bgGlow" style={{ transform: `translateY(${glowDrift}px)` }} />
      <div className="tag">本期主题</div>
    </AbsoluteFill>
  );
};

// 默认头像与封面静帧路径（开源版：用户把自己的头像放到 public/avatar/ 下，并在 content.json 的 avatar.src 改成对应文件名即可）
export const DEFAULT_AVATAR_SRC = "avatar/your-avatar.mp4";
export const DEFAULT_AVATAR_STILL = "avatar/your-avatar-cover.png";

const BrandWatermark: React.FC<{ brand?: { name: string; tag: string } }> = ({ brand }) => {
  const name = brand?.name ?? "你的名字";
  const tag = brand?.tag ?? "YOURBRAND";
  return (
    <div className="brandWatermark" aria-label={name}>
      <span />
      <div><strong>{name}</strong><small>{tag}</small></div>
    </div>
  );
};

export const Avatar: React.FC<{ src: string; durationFrames: number }> = ({ src, durationFrames }) => {
  return (
    <div className="avatarWrap">
      <div className="avatar">
        <Loop durationInFrames={durationFrames}>
          <OffthreadVideo
            src={staticFile(src)}
            muted
            volume={0}
            className="avatarVideo"
          />
        </Loop>
      </div>
    </div>
  );
};

const CaptionTimeline: React.FC<{ captions: CaptionLine[]; coverDuration: number }> = ({ captions, coverDuration }) => {
  const frame = useCurrentFrame();
  if (frame < coverDuration) return null;
  const caption = captions.find((item) => frame >= item.startFrame && frame < item.endFrame);
  if (!caption) return null;

  return (
    <div className="caption">
      <div>{caption.text.replace(/\s+/g, " ").trim()}</div>
    </div>
  );
};

const OpeningNarrative: React.FC<{ scene: Scene; frame: number }> = ({ scene, frame }) => {
  const cover = scene.cover;
  const opening = scene.opening;
  const switchFrame = opening?.switchFrame ?? 85;
  const problemOut = frame < switchFrame ? 1 : 0;
  const solutionIn = frame < switchFrame
    ? 0
    : clampInterpolate(frame, [switchFrame, switchFrame + 16], [0.3, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const titleIn = clampInterpolate(frame, [0, 14], [0.35, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const pressure = clampInterpolate(frame, [18, 70], [0, 1], Easing.linear);
  const panelItems = cover?.panelItems ?? [];

  return (
    <div className="scene openingNarrative">
      <div className="openingKicker"><span /> SOLO CREATOR SYSTEM</div>
      <div
        className="openingProblem"
        style={{ opacity: problemOut, translate: `${(1 - titleIn) * -48}px 0` }}
      >
        <h1 style={{ opacity: titleIn }}>
          {(opening?.problemTitleLines ?? ["一个人做号"]).map((line) => <span key={line}>{line}</span>)}
          <strong>{opening?.problemHighlight ?? "最累的不是发内容"}</strong>
        </h1>
        <p style={{ opacity: titleIn }}>{opening?.problemDescription ?? "而是每一步都从零开始"}</p>
        <div className="pressureRail">
          <i style={{ scale: `${pressure} 1` }} />
          <div style={{ gridTemplateColumns: `repeat(${opening?.pressureItems.length ?? 5}, 1fr)` }}>
            {(opening?.pressureItems ?? ["选题", "脚本", "分镜", "包装", "复盘"]).map((item) => <span key={item}>{item}</span>)}
          </div>
        </div>
        <div className="openingVerdict" style={{ opacity: clampInterpolate(frame, [42, 66], [0, 1]) }}>
          <span>{opening?.verdictLabel ?? "低效重复"}</span><strong>{opening?.verdict ?? "不要硬扛"}</strong>
        </div>
      </div>

      <div
        className="openingSolution"
        style={{ opacity: solutionIn, translate: `0 ${(1 - solutionIn) * 40}px` }}
      >
        <div className="openingSolutionTitle">
          <div><span>{opening?.solutionPrefix ?? "先装上"}</span><strong>{opening?.solutionNumber ?? "10"}</strong></div>
          <h1>{opening?.solutionSuffix ?? "个 WorkBuddy Skill"}</h1>
        </div>
        <div className="pipelineRail">
          {panelItems.map((item, index) => {
            const itemIn = clampInterpolate(frame, [switchFrame + 10 + index * 9, switchFrame + 26 + index * 9], [0, 1]);
            return (
              <div
                className="pipelineNode"
                key={item.label}
                style={{ opacity: itemIn, translate: `${(1 - itemIn) * 36}px 0`, ["--accent" as string]: item.color }}
              >
                <span>{item.label}</span><strong>{item.title}</strong><i style={{ scale: `${itemIn} 1` }} />
              </div>
            );
          })}
        </div>
        <div className="pipelineResult" style={{ opacity: clampInterpolate(frame, [switchFrame + 60, switchFrame + 82], [0, 1]) }}>
          {(opening?.result ?? ["选题", "生产", "发布", "复盘"]).map((item, index, items) => (
            <Fragment key={item}>{item}{index < items.length - 1 ? <b>→</b> : null}</Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};

const HookScene: React.FC<{ scene: Scene; avatar?: { src: string; durationFrames?: number }; brand?: { name: string; tag: string } }> = ({ scene, avatar, brand }) => {
  const frame = useCurrentFrame();
  const cover = scene.cover;

  // 开场（frame > 0）：如果 hook 场景显式指定了 component，则走 ToolScene 组件渲染（新式开场），
  // 否则回退到旧式 OpeningNarrative（问题页→方案页两幕）。
  if (frame > 0) {
    const cfg = scene as Scene & { component?: string };
    if (cfg.component && (RENDERERS as Record<string, unknown>)[cfg.component]) {
      return <ToolScene scene={scene} />;
    }
    return <OpeningNarrative scene={scene} frame={frame - 1} />;
  }

  const panelItems = (cover?.panelItems ?? []).slice(0, 3);
  const badgeText = cover?.rightBadge ? `${cover.rightBadge.top} · ${cover.rightBadge.bottom}` : scene.title;

  // 纯白・单色强调封面 v2：eyebrow → 双行主标题 → 分割线 → 副标 → 序号清单 → 高亮条 → 页脚
  // 刻意不使用 item.color（多色小面积＝廉价感），全部走 --rgb-accent-* 单色系。
  return (
    <div className="scene sceneHook">
      <div className="cvShell">
        <div className="cvEyebrow">
          <i />
          <span>{badgeText}</span>
          {avatar ? (
              <em className="cvAvatar">
              <img src={staticFile(DEFAULT_AVATAR_STILL)} alt="" />
            </em>
          ) : null}
        </div>
        <div className="cvHeadline">
          <h1>
            {(cover?.titleLines ?? [scene.title]).map((line, i) => {
              // 按视觉宽度自适应字号：汉字计 1、英文数字计 0.62，防止长行断字
              const units = [...line].reduce((n, ch) => n + (/[A-Za-z0-9 .·]/.test(ch) ? 0.62 : 1), 0);
              const fs = units > 10.5 ? 76 : units > 8.5 ? 88 : 104;
              return <span key={line} className={i === 0 ? "l1" : "l2"} style={{ fontSize: fs }}>{line}</span>;
            })}
          </h1>
        </div>
        <div className="cvRule" />
        <div className="cvLead">{cover?.highlight ?? scene.subtitle}</div>
        <div className="cvIndexLabel">
          <i />
          <span>{cover?.panelLabel ?? "这期讲什么"}</span>
        </div>
        <div className="cvIndexList">
          {panelItems.map((item) => (
            <div className="cvIndexItem" key={item.label}>
              <b>{item.label}</b>
              <em>{item.title}</em>
              <small>{item.subtitle}</small>
            </div>
          ))}
        </div>
        <div className="cvNote">{cover?.description ?? ""}</div>
        <div className="cvFoot">
          <span>{(cover as any)?.ctaText ?? ""}</span>
          <em>{brand?.tag ?? "YOURBRAND"}</em>
        </div>
      </div>
    </div>
  );
};

const KineticHeader: React.FC<{ scene: Scene; kicker: string }> = ({ scene, kicker }) => {
  const frame = useCurrentFrame();
  const preset: EnterPreset = scene.enterPreset && scene.enterPreset !== "auto" ? scene.enterPreset : "fade-up";
  const kickerEnter = clampInterpolate(frame, [0, 8], [0.45, 1]);
  const titleEnter = clampInterpolate(frame, [0, 16], [0.34, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const subtitleEnter = clampInterpolate(frame, [6, 22], [0.2, 1]);
  const titleClip = preset === "line-reveal"
    ? `inset(${(1 - titleEnter) * 100}% 0 0 0)`
    : preset === "highlight-sweep"
      ? `inset(0 0 ${(1 - titleEnter) * 100}% 0)`
      : `inset(0 ${(1 - titleEnter) * 100}% 0 0)`;
  const titleTranslate = preset === "word-reveal"
    ? `${(1 - titleEnter) * 44}px 0`
    : preset === "typewriter"
      ? "0 0"
      : `0 ${(1 - titleEnter) * 34}px`;
  const titleScale = preset === "highlight-sweep" ? 0.98 + titleEnter * 0.02 : 1;

  return (
    <div className="kineticHeader" data-enter-preset={preset}>
      <div className="kineticKicker" style={{ opacity: kickerEnter, translate: `${(1 - kickerEnter) * -28}px 0` }}>
        <span />{kicker}
      </div>
      <div className="kineticTitleMask">
        <h1
          style={{
            opacity: titleEnter,
            translate: titleTranslate,
            clipPath: titleClip,
            scale: titleScale,
          }}
        >{scene.title}</h1>
      </div>
      <p style={{ opacity: subtitleEnter, translate: `0 ${(1 - subtitleEnter) * 18}px` }}>{scene.subtitle}</p>
      <div className="kineticRule" style={{ scale: `${titleEnter} 1` }} />
    </div>
  );
};

const getCueFrames = (scene: Scene, count: number) => resolveCueFrames(scene, count);

const getSfxEventFrame = (scene: Scene, cue: SceneSfxCue) => {
  const cueFrames = scene.cueFrames ?? [];
  if (cue.event === "scene-enter") return 0;
  if (cue.event === "opening-switch") return (scene.opening?.switchFrame ?? 0) + 1;
  if (cue.event === "opening-result") return (scene.opening?.switchFrame ?? 85) + 61;
  if (cue.event === "item-reveal") return cueFrames[cue.itemIndex ?? 0] ?? 0;
  if (cue.event === "result-reveal") return cueFrames.at(-1) ?? 0;
  return cueFrames[1] ?? 0;
};

const FocusStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);

  return (
    <div className="scene sceneFocus">
      <KineticHeader scene={scene} kicker="CONTENT PIPELINE" />
      <div className="focusStage">
        <div className="focusNav">
          {cards.map((card, index) => {
            const cue = cueFrames[index];
            const nextCue = cueFrames[index + 1] ?? scene.durationFrames;
            const reached = frame >= cue;
            const active = index === activeIndex;
            const navEnter = clampInterpolate(frame, [cue, cue + 10], [0, 1]);
            const progress = clampInterpolate(frame, [cue, Math.max(cue + 1, nextCue - 6)], [0, 1], Easing.linear);
            const accent = ACCENTS[index % ACCENTS.length];
            return (
              <div
                className={`focusNavItem${active ? " isActive" : ""}${reached ? " isReached" : ""}`}
                key={card.label}
                style={{ opacity: navEnter, ["--accent" as string]: accent }}
              >
                <span>{card.label}</span>
                <strong>{card.title}</strong>
                <i style={{ scale: `${active ? progress : reached ? 1 : 0} 1` }} />
              </div>
            );
          })}
        </div>

        <div className="focusViewport">
          {cards.map((card, index) => {
            const cue = cueFrames[index];
            const nextCue = cueFrames[index + 1] ?? scene.durationFrames + 24;
            const segmentDuration = Math.max(24, nextCue - cue);
            const enter = clampInterpolate(frame, [cue, cue + 12], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
            const detailEnter = clampInterpolate(frame, [cue + 7, cue + 24], [0, 1]);
            const segmentProgress = clampInterpolate(frame, [cue, nextCue - 5], [0, 1], Easing.linear);
            const opacity = enter;
            const accent = ACCENTS[index % ACCENTS.length];
            const details = splitDetail(card.subtitle);
            return (
              <div
                className="focusCard"
                key={card.label}
                style={{
                  opacity,
                  translate: `${(1 - enter) * 74}px ${(1 - enter) * 30}px`,
                  scale: 0.97 + enter * 0.03,
                  ["--accent" as string]: accent,
                }}
              >
                <div className="focusNumber">{card.label}</div>
                <div className="focusCopy">
                  <div className="focusStatus"><i /> {segmentProgress > 0.88 ? "本步完成" : "正在推进"}</div>
                  <h2>{card.title}</h2>
                  <p style={{ opacity: detailEnter, translate: `0 ${(1 - detailEnter) * 22}px` }}>{card.subtitle}</p>
                  <div className="focusDetails">
                    {details.map((detail, detailIndex) => {
                      const detailCue = cue + 14 + detailIndex * Math.max(7, Math.floor(segmentDuration * 0.16));
                      const detailReveal = clampInterpolate(frame, [detailCue, detailCue + 14], [0, 1]);
                      return <span key={detail} style={{ opacity: detailReveal, translate: `0 ${(1 - detailReveal) * 16}px` }}>{detail}</span>;
                    })}
                  </div>
                </div>
                <div className="focusCorner">STEP {index + 1} / {cards.length} · {Math.round(segmentProgress * 100)}%</div>
                <div className="focusAccent" style={{ scale: `${segmentProgress} 1` }} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const TimelineStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);
  const lineProgress = clampInterpolate(
    frame,
    [cueFrames[0] ?? 0, (cueFrames.at(-1) ?? scene.durationFrames) + 20],
    [0, 1],
    Easing.linear,
  );

  return (
    <div className="scene sceneTimeline">
      <KineticHeader scene={scene} kicker="GROWTH LOOP" />
      <div className="timelineBoard">
        <div className="timelineLine"><i style={{ scale: `1 ${lineProgress}` }} /></div>
        {cards.map((card, index) => {
          const cue = cueFrames[index];
          const nextCue = cueFrames[index + 1] ?? scene.durationFrames;
          const reveal = spring({ frame: frame - cue, fps, config: { damping: 19, stiffness: 155, mass: 0.55 } });
          const copyReveal = clampInterpolate(frame, [cue + 6, cue + 22], [0, 1]);
          const stepProgress = clampInterpolate(frame, [cue, Math.max(cue + 1, nextCue - 5)], [0, 1], Easing.linear);
          const active = index === activeIndex;
          const reached = frame >= cue;
          const accent = ACCENTS[(index + 1) % ACCENTS.length];
          return (
            <div
              className={`timelineStep${active ? " isActive" : ""}${reached ? " isReached" : ""}`}
              key={card.label}
              style={{
                opacity: reveal,
                translate: `${(1 - reveal) * 88}px 0`,
                ["--accent" as string]: accent,
              }}
            >
              <div className="timelineNode"><span>{card.label}</span></div>
              <div className="timelineCard">
                <div className="timelineMeta">{active ? "正在推进" : reached ? "已完成" : "等待进入"}</div>
                <h2>{card.title}</h2>
                <p style={{ opacity: copyReveal }}>{card.subtitle}</p>
                <div className="timelineUnderline" style={{ scale: `${active ? stepProgress : reached ? 1 : 0} 1` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const PromptStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);
  const card = cards[activeIndex];
  const cue = cueFrames[activeIndex] ?? 0;
  const nextCue = cueFrames[activeIndex + 1] ?? scene.durationFrames;
  const progress = clampInterpolate(frame, [cue, Math.max(cue + 1, nextCue - 5)], [0, 1], Easing.linear);
  const promptText = card ? `${card.title}：${card.subtitle}` : scene.subtitle;
  const typedLength = Math.round(clampInterpolate(frame, [cue, cue + 22], [0, promptText.length], Easing.linear));
  const execute = clampInterpolate(frame, [cue + 18, cue + 32], [0, 1]);
  const result = clampInterpolate(frame, [cue + 28, cue + 48], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const accent = ACCENTS[activeIndex % ACCENTS.length];

  return (
    <div className="scene scenePrompt">
      <KineticHeader scene={scene} kicker="PROMPT TO RESULT" />
      <div className="promptWorkbench" style={{ ["--accent" as string]: accent }}>
        <div className="promptHistory">
          {cards.map((item, index) => {
            const reached = frame >= cueFrames[index];
            return (
              <div className={`promptHistoryItem${index === activeIndex ? " isActive" : ""}`} key={item.label}>
                <span>{reached ? "✓" : item.label}</span><strong>{item.title}</strong>
              </div>
            );
          })}
        </div>
        <div className="promptMain">
          <div className="promptInput">
            <span>prompt /</span>
            <strong>{promptText.slice(0, typedLength)}</strong><i style={{ opacity: progress < 0.94 ? 1 : 0 }} />
            <b style={{ opacity: execute }}>{execute > 0.8 ? "RUNNING" : "RUN"}</b>
          </div>
          <div className="promptResult" style={{ opacity: result, translate: `0 ${(1 - result) * 34}px` }}>
            <div className="mockBrowserBar"><i /><i /><i /><span>result-preview.local</span></div>
            <div className="promptResultBody">
              <div className="promptResultCopy">
                <small>GENERATED OUTPUT 0{activeIndex + 1}</small>
                <h2>{card?.title}</h2>
                <p>{card?.subtitle}</p>
              </div>
              <div className="promptResultVisual">
                <i style={{ scale: `${result} 1` }} /><i style={{ scale: `${Math.max(0, result - 0.18) / 0.82} 1` }} />
                <div style={{ opacity: clampInterpolate(frame, [cue + 38, cue + 54], [0, 1]) }} />
              </div>
            </div>
            <div className="promptResultProgress"><i style={{ scale: `${progress} 1` }} /></div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ShowcaseStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);

  return (
    <div className="scene sceneShowcase">
      <KineticHeader scene={scene} kicker="RESULT GALLERY" />
      <div className="showcaseStage">
        {cards.map((card, index) => {
          const cue = cueFrames[index];
          const reveal = spring({ frame: frame - cue, fps, config: { damping: 18, stiffness: 148, mass: 0.58 } });
          const active = index === activeIndex;
          const reached = frame >= cue;
          const accent = ACCENTS[index % ACCENTS.length];
          const details = splitDetail(card.subtitle);
          return (
            <div
              className={`showcaseWindow${active ? " isActive" : ""}${reached ? " isReached" : ""}`}
              key={card.label}
              style={{
                opacity: reveal,
                translate: `0 ${(1 - reveal) * 46}px`,
                scale: active ? 1.025 : 1,
                ["--accent" as string]: accent,
              }}
            >
              <div className="mockBrowserBar"><i /><i /><i /><span>scene-{card.label}.hgz</span></div>
              <div className="showcaseCanvas">
                {card.mediaSrc || scene.src ? (
                  <div className="showcaseMedia">
                    <Img src={staticFile(card.mediaSrc ?? scene.src ?? "")} />
                    <i style={{ scale: `${active ? 1 : 0.35} 1` }} />
                  </div>
                ) : null}
                <div className="showcaseLabel"><span>{card.label}</span>{active ? "正在展示" : reached ? "已生成" : "等待"}</div>
                <h2>{card.title}</h2>
                <div className="showcaseLines"><i /><i /><i /></div>
                <div className="showcaseTags">
                  {details.map((detail) => <span key={detail}>{detail}</span>)}
                </div>
                <b>{String(index + 1).padStart(2, "0")}</b>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const ScreenshotStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);
  const activeCard = cards[activeIndex];
  const cue = cueFrames[activeIndex] ?? 0;
  const focus = clampInterpolate(frame, [cue, cue + 18], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const scan = clampInterpolate(frame, [cue + 4, cue + 34], [0, 1], Easing.linear);

  return (
    <div className="scene sceneScreenshot">
      <KineticHeader scene={scene} kicker="SCREEN FOCUS" />
      <div className="screenshotStage">
        <div className="screenshotChrome"><i /><i /><i /><span>REAL INTERFACE / LIVE VIEW</span></div>
        <div className="screenshotViewport">
          {scene.src ? <Img src={staticFile(scene.src)} style={{ scale: 1 + focus * 0.025 }} /> : null}
          <div className="screenshotScan" style={{ top: `${12 + scan * 70}%`, opacity: 1 - scan * 0.45 }} />
          <div className="screenshotFocus" style={{ opacity: focus, translate: `0 ${(1 - focus) * 24}px` }}>
            <span>{activeCard?.label ?? "01"}</span>
            <div><strong>{activeCard?.title}</strong><small>{activeCard?.subtitle}</small></div>
          </div>
        </div>
        <div className="screenshotProgress">
          {cards.map((card, index) => <i key={card.label} className={index <= activeIndex ? "isOn" : ""} />)}
        </div>
      </div>
    </div>
  );
};

const TerminalStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);
  const totalProgress = clampInterpolate(frame, [cueFrames[0] ?? 0, scene.durationFrames - 8], [0, 1], Easing.linear);

  return (
    <div className="scene sceneTerminal">
      <KineticHeader scene={scene} kicker="EXECUTION LOG" />
      <div className="terminalBoard">
        <div className="terminalTop"><i /><i /><i /><span>workbuddy / production-pipeline</span><b>LIVE</b></div>
        <div className="terminalRows">
          {cards.map((card, index) => {
            const cue = cueFrames[index];
            const nextCue = cueFrames[index + 1] ?? scene.durationFrames;
            const reached = frame >= cue;
            const complete = frame >= nextCue - 5;
            const active = index === activeIndex;
            const reveal = clampInterpolate(frame, [cue, cue + 12], [0, 1]);
            return (
              <div className={`terminalRow${active ? " isActive" : ""}${complete ? " isComplete" : ""}`} key={card.label} style={{ opacity: reveal }}>
                <span>{complete ? "✓" : reached ? "›" : "·"}</span>
                <code>step_{card.label.toLowerCase()}</code>
                <strong>{card.title}</strong>
                <p>{card.subtitle}</p>
                <b>{complete ? "DONE" : active ? "RUNNING" : "QUEUED"}</b>
              </div>
            );
          })}
        </div>
        <div className="terminalFooter"><span>pipeline progress</span><div><i style={{ scale: `${totalProgress} 1` }} /></div><strong>{Math.round(totalProgress * 100)}%</strong></div>
      </div>
    </div>
  );
};

const CompareStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);
  const activeCard = cards[activeIndex];
  const cue = cueFrames[activeIndex] ?? 0;
  const compareReveal = clampInterpolate(frame, [cue + 4, cue + 22], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const score = Math.round(clampInterpolate(frame, [cue, cue + 34], [32 + activeIndex * 18, 58 + activeIndex * 19], Easing.out(Easing.cubic)));

  return (
    <div className="scene sceneCompare">
      <KineticHeader scene={scene} kicker="BEFORE / AFTER" />
      <div className="compareStage">
        <div className="comparePanel compareBefore">
          <span>BEFORE</span><small>只收藏，不执行</small>
          <h2>{cards[0]?.title}</h2>
          <div className="compareSkeleton"><i /><i /><i /></div>
          <b>32%</b>
        </div>
        <div className="compareArrow"><span>→</span><i style={{ scale: `${compareReveal} 1` }} /></div>
        <div className="comparePanel compareAfter" style={{ opacity: compareReveal, translate: `${(1 - compareReveal) * 52}px 0` }}>
          <span>AFTER 0{activeIndex + 1}</span><small>任务持续交付</small>
          <h2>{activeCard?.title}</h2>
          <p>{activeCard?.subtitle}</p>
          <div className="compareScore"><strong>{score}%</strong><i style={{ scale: `${score / 100} 1` }} /></div>
        </div>
      </div>
      <div className="compareTabs">
        {cards.map((card, index) => <span key={card.label} className={index <= activeIndex ? "isOn" : ""}>{index < activeIndex ? "✓" : card.label} {card.title}</span>)}
      </div>
    </div>
  );
};

const StepsStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);

  return (
    <div className="scene sceneSteps">
      <KineticHeader scene={scene} kicker="WORKFLOW STEPS" />
      <div className="stepsBoard">
        <div className="stepsRail">
          {cards.map((card, index) => {
            const cue = cueFrames[index];
            const reached = frame >= cue;
            const active = index === activeIndex;
            const accent = ACCENTS[index % ACCENTS.length];
            return (
              <div
                className={`stepsNode${active ? " isActive" : ""}${reached ? " isReached" : ""}`}
                key={card.label}
                style={{ ["--accent" as string]: accent }}
              >
                <span>{card.label}</span>
                {index < cards.length - 1 ? <i className="stepsLink" /> : null}
              </div>
            );
          })}
        </div>
        <div className="stepsViewport">
          {cards.map((card, index) => {
            const cue = cueFrames[index];
            const nextCue = cueFrames[index + 1] ?? scene.durationFrames;
            const enter = clampInterpolate(frame, [cue, cue + 12], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
            const detailEnter = clampInterpolate(frame, [cue + 6, cue + 22], [0, 1]);
            const segmentProgress = clampInterpolate(frame, [cue, Math.max(cue + 1, nextCue - 5)], [0, 1], Easing.linear);
            const active = index === activeIndex;
            const accent = ACCENTS[index % ACCENTS.length];
            return (
              <div
                className={`stepsCard${active ? " isActive" : ""}`}
                key={card.label}
                style={{
                  opacity: enter,
                  translate: `${(1 - enter) * 60}px 0`,
                  scale: 0.97 + enter * 0.03,
                  ["--accent" as string]: accent,
                }}
              >
                <div className="stepsStepNo">STEP {index + 1} / {cards.length}</div>
                <h2>{card.title}</h2>
                <p style={{ opacity: detailEnter, translate: `0 ${(1 - detailEnter) * 18}px` }}>{card.subtitle}</p>
                <div className="stepsBar"><i style={{ scale: `${segmentProgress} 1` }} /></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const MetricsStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);

  return (
    <div className="scene sceneMetrics">
      <KineticHeader scene={scene} kicker="RESULT METRICS" />
      <div className="metricsGrid">
        {cards.map((card, index) => {
          const cue = cueFrames[index];
          const enter = spring({ frame: frame - cue, fps, config: { damping: 18, stiffness: 150, mass: 0.6 } });
          const reached = frame >= cue;
          const active = index === activeIndex;
          const accent = ACCENTS[index % ACCENTS.length];
          const progress = clampInterpolate(frame, [cue, cue + 30], [0, 1], Easing.out(Easing.cubic));
          return (
            <div
              className={`metricCard${active ? " isActive" : ""}${reached ? " isReached" : ""}`}
              key={card.label}
              style={{
                opacity: enter,
                scale: 0.95 + enter * 0.05,
                ["--accent" as string]: accent,
                ["--p" as string]: progress,
              }}
            >
              <div className="metricRing"><i /></div>
              <div className="metricValue">{card.value ?? card.label}</div>
              <h2>{card.title}</h2>
              <p>{card.subtitle}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const CanvasStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);

  return (
    <div className="scene sceneCanvas">
      <KineticHeader scene={scene} kicker="IDEA BOARD" />
      <div className="canvasBoard">
        {cards.map((card, index) => {
          const cue = cueFrames[index];
          const enter = clampInterpolate(frame, [cue, cue + 14], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
          const active = index === activeIndex;
          const reached = frame >= cue;
          const accent = ACCENTS[index % ACCENTS.length];
          const rot = (index % 2 === 0 ? -1 : 1) * (2.5 + index * 1.4);
          const ox = (index % 3 - 1) * 44;
          const oy = (index % 2 === 0 ? -1 : 1) * 26;
          return (
            <div
              className={`canvasNote${active ? " isActive" : ""}${reached ? " isReached" : ""}`}
              key={card.label}
              style={{
                opacity: enter,
                translate: `${ox}px ${oy + (1 - enter) * 40}px`,
                rotate: `${active ? 0 : rot}deg`,
                ["--accent" as string]: accent,
              }}
            >
              <span className="canvasLabel">{card.label}</span>
              <h2>{card.title}</h2>
              <p>{card.subtitle}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const SpatialStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  return <div className="scene sceneSpatial"><KineticHeader scene={scene} kicker="SPATIAL PIPELINE" /><SpatialPipelineVisual scene={scene} cueFrames={cueFrames} /></div>;
};

const DeviceStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  return <div className="scene sceneDevice"><KineticHeader scene={scene} kicker="DEVICE LAYER" /><DeviceStackVisual scene={scene} cueFrames={cueFrames} /></div>;
};

const ConstellationStructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  return <div className="scene sceneConstellation"><KineticHeader scene={scene} kicker="KNOWLEDGE SPACE" /><HologramNetworkVisual scene={scene} cueFrames={cueFrames} /></div>;
};

// ============================================================
// 组件化真实场景工具组件（替代旧 FocusStructureScene 等抽象卡）
// 4 大组件类型：TerminalComponent / CodeEditorComponent /
//               GuiTimelineComponent / SummaryComponent
// ============================================================

type ToolProps = {
  frame: number;
  startFrame: number;
  durationFrames: number;
  kickerL: string;
  kickerR: string;
  stepLabel: string;
  toolName: string;
  statusText: string;
  stepNumber: string;
  subtitle: string;
};

const ToolHeader: React.FC<ToolProps> = (p) => (
  <>
    {/* 顶部主题词：跟随场景标题（scene.title），不再是固定"工具演示" */}
    <div className="toolKicker">{p.kickerL || "工具演示"}</div>
    {/* STEP 标签去掉英文工具名（.toolName），只保留 "STEP XX / XX" */}
    <div className="toolTag"><i />{p.stepLabel}</div>
  </>
);

const ToolFooter: React.FC<ToolProps> = (p) => (
  <div className="toolStatus">
    <span>{p.stepNumber}</span>
    <span className="blink" style={{ opacity: Math.floor(p.frame / 12) % 2 === 0 ? 1 : 0.35 }}>▶ {p.statusText}</span>
    <span>{p.subtitle}</span>
  </div>
);

const BAR_W = 40;
const barFill = (p: number) => {
  const filled = Math.floor(p / (100 / BAR_W));
  return "[" + "=".repeat(filled) + " ".repeat(Math.max(0, BAR_W - filled)) + "]";
};

const TerminalComponent: React.FC<ToolProps & {
  title: string; command: string; path: string;
  outputLines: React.ReactNode[];
  progressBlock?: React.ReactNode;
  progressMeta?: React.ReactNode;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const typeStart = 8;
  const typeEnd = Math.min(dur - 80, typeStart + Math.ceil(p.command.length * 1.0));
  const typedLen = clampInterpolate(lf, [typeStart, typeEnd], [0, p.command.length], Easing.linear);
  const typed = p.command.slice(0, Math.floor(typedLen));
  const showOutput = lf >= typeEnd + 6;
  const outStart = typeEnd + 6;
  const lineFrames = 7;
  const visibleLines = showOutput
    ? Math.min(p.outputLines.length, Math.max(0, Math.floor((lf - outStart) / lineFrames)))
    : 0;
  const progStart = outStart + p.outputLines.length * lineFrames + 12;
  const progEnd = Math.max(progStart + 10, dur - 24);
  const prog = clampInterpolate(lf, [progStart, progEnd], [0, 100], Easing.linear);
  const showProg = lf >= progStart && !!p.progressBlock;
  const showCaret = typedLen < p.command.length;

  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="toolWindow">
        <div className="toolBar">
          <div className="toolDots"><i /><i /><i /></div>
          <div className="toolTitle">{p.title}</div>
          <div className="toolBadge">● LIVE</div>
        </div>
        <div className="toolBody">
          <div className="cmdLine">
            <span className="prompt">➜  </span>
            <span className="path">{p.path}</span>{" "}
            <span className="cmd">{typed}</span>
            {showCaret ? <i className="caret" style={{ opacity: Math.floor(p.frame / 14) % 2 === 0 ? 1 : 0 }} /> : null}
          </div>
          {showOutput ? p.outputLines.slice(0, visibleLines).map((node, i) => (
            <div key={i} className="out">{node}</div>
          )) : null}
          {showProg ? (
            <>
              <div className="dlBlock">{p.progressBlock}</div>
              <div className="dlBar">
                <span className="bar">{barFill(prog)}</span> <span className="hl">{Math.round(prog)}%</span> <span className="meta">{p.progressMeta}</span>
              </div>
            </>
          ) : null}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const CodeEditorComponent: React.FC<ToolProps & {
  filename: string;
  tabs?: string[];
  codeLines: React.ReactNode[][];
  runLog: React.ReactNode[];
  progressMeta?: React.ReactNode;
  runHeadLabel?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const lineStart = 8;
  const lineDur = 7;
  const elapsed = lf - lineStart;
  const visibleLines = elapsed < 0 ? 0 : Math.min(p.codeLines.length, Math.floor(elapsed / lineDur) + 1);
  const typeEnd = lineStart + p.codeLines.length * lineDur;
  const showRun = lf >= typeEnd + 6;
  const runStart = typeEnd + 6;
  const logFrames = 8;
  const visibleLogs = showRun ? Math.min(p.runLog.length, Math.max(0, Math.floor((lf - runStart) / logFrames))) : 0;
  const progStart = runStart + p.runLog.length * logFrames + 8;
  const progEnd = Math.max(progStart + 10, dur - 24);
  const prog = clampInterpolate(lf, [progStart, progEnd], [0, 100], Easing.linear);
  const showProg = lf >= progStart && !!p.progressMeta;
  const showCaret = visibleLines > 0 && visibleLines <= p.codeLines.length && lf < typeEnd + 4;
  const caretLineIdx = visibleLines > 0 ? visibleLines - 1 : -1;

  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="editorWindow">
        <div className="editorBar">
          <div className="editorTabs">
            <div className="tab on"><span className="dot py" />{p.filename}</div>
            {(p.tabs ?? []).map(t => <div key={t} className="tab">{t}</div>)}
          </div>
          <div className="runBtn">▶ Run</div>
        </div>
        <div className="editorBody">
          <div className="gutter">
            {p.codeLines.map((_, i) => (
              <i key={i} className={i === caretLineIdx ? "active" : ""}>{i + 1}</i>
            ))}
          </div>
          <div className="code">
            {p.codeLines.map((tokens, i) => (
              <div key={i}>{i < visibleLines ? tokens : null}{i === caretLineIdx && showCaret ? <i className="caret" style={{ opacity: Math.floor(p.frame / 14) % 2 === 0 ? 1 : 0 }} /> : null}</div>
            ))}
          </div>
        </div>
      </div>

      {showRun ? (
        <div className="runConsole" style={{ opacity: clampInterpolate(lf, [runStart, runStart + 8], [0, 1]) }}>
          <div className="runHead"><b>▶ {p.runHeadLabel ?? "RUNNING"}</b><em>{p.toolName} · python 3.11</em></div>
          {p.runLog.slice(0, visibleLogs).map((n, i) => <div key={i} className="runLog">{n}</div>)}
          {showProg ? (
            <div className="runProgress">Progress: <span className="hl">{Math.round(prog)}%</span> {p.progressMeta}</div>
          ) : null}
        </div>
      ) : null}

      <ToolFooter {...p} />
    </div>
  );
};

const GuiTimelineComponent: React.FC<ToolProps & {
  file: string;
  previewGradient: string;
  inTime: string; outTime: string; duration: string; codec: string;
  selectedLabel: string;
  exportBtn: string;
  exportMeta: string;
  multiTrack?: boolean;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const enter = clampInterpolate(lf, [0, 14], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const head = clampInterpolate(lf, [10, dur - 18], [0.18, 0.86], Easing.linear);
  const progStart = 22;
  const progEnd = Math.max(progStart + 10, dur - 18);
  const prog = clampInterpolate(lf, [progStart, progEnd], [0, 100], Easing.linear);

  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="guiWindow" style={{ opacity: enter, translate: `0 ${(1 - enter) * 24}px` }}>
        <div className="guiBar">
          <div className="toolDots"><i /><i /><i /></div>
          <div className="toolTitle">{p.toolName} — {p.file}</div>
          <div className="toolBadge">● LIVE</div>
        </div>
        <div className="guiPreview" style={{ background: p.previewGradient }}>
          <div className="guiSceneHint" />
          <div className="recDot"><i />LIVE VIEW</div>
          <div className="guiRes">{p.codec.split(" / ")[0] === "H.264" ? "3840 × 2160 · 30fps" : "1920 × 1080 · 30fps"}</div>
          <div className="playhead" style={{ left: `${head * 100}%` }} />
          <div className="guiTimecode">00:00:{String(14 + Math.round((lf - 10) * 0.02)).padStart(2, "0")}.000</div>
        </div>
        <div className="guiTimeline">
          <div className="guiRuler">
            <div className="tick major" style={{ left: "0%" }} /><div className="label" style={{ left: "0%" }}>00:00</div>
            <div className="tick major" style={{ left: "25%" }} /><div className="label" style={{ left: "25%" }}>00:15</div>
            <div className="tick major" style={{ left: "50%" }} /><div className="label" style={{ left: "50%" }}>00:30</div>
            <div className="tick major" style={{ left: "75%" }} /><div className="label" style={{ left: "75%" }}>00:45</div>
            <div className="tick major" style={{ left: "100%" }} /><div className="label" style={{ left: "100%" }}>01:00</div>
            <div className="tick" style={{ left: "8%" }} /><div className="tick" style={{ left: "16%" }} /><div className="tick" style={{ left: "33%" }} /><div className="tick" style={{ left: "41%" }} /><div className="tick" style={{ left: "58%" }} /><div className="tick" style={{ left: "66%" }} /><div className="tick" style={{ left: "83%" }} /><div className="tick" style={{ left: "91%" }} />
          </div>
          <div className="guiTrack">
            <div className="guiFrames">{Array.from({ length: 40 }).map((_, i) => <i key={i} />)}</div>
            <div className="guiWave" />
            {p.multiTrack ? (
              <>
                <div className="guiTrack2"><div className="guiWave" /></div>
              </>
            ) : null}
            <div className="guiSeg"><span className="label">{p.selectedLabel}</span></div>
            <div className="guiCut in" />
            <div className="guiCut out" />
            <div className="guiHead" style={{ left: `${head * 100}%` }} />
          </div>
        </div>
        <div className="guiInfo">
          <div className="guiCells">
            <div className="cell"><b>IN</b><i>{p.inTime}</i></div>
            <div className="cell"><b>OUT</b><i>{p.outTime}</i></div>
            <div className="cell"><b>DURATION</b><i>{p.duration}</i></div>
            <div className="cell"><b>CODEC</b><i>{p.codec}</i></div>
          </div>
          <div className="guiExport">
            <div className="exportBtn">▶ {p.exportBtn}</div>
            <div className="exportMeta">{p.exportMeta}</div>
          </div>
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const SummaryComponent: React.FC<ToolProps & {
  items: { label: string; title: string; color: string }[];
  bigTitle: string;
  highlight: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const boardIn = clampInterpolate(lf, [0, 14], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="summaryBoard" style={{ opacity: boardIn, translate: `0 ${(1 - boardIn) * 24}px` }}>
        <div className="summaryTop">
          <span className="kicker">八件套 · 全本地免费</span>
          <strong>0{p.items.length} / 0{p.items.length}</strong>
        </div>
        <div className="summaryTitle">
          <div className="big">{p.bigTitle}</div>
          <div className="hl">{p.highlight}</div>
        </div>
        <div className="summaryGrid">
          {p.items.map((item, i) => {
            const itemIn = clampInterpolate(lf, [10 + i * 3, 18 + i * 3], [0, 1]);
            return (
              <div key={item.label} className="summaryItem" style={{ opacity: itemIn, ["--accent" as string]: item.color }}>
                <span>{item.label}</span>
                <strong>{item.title}</strong>
              </div>
            );
          })}
        </div>
        <div className="summaryFoot">
          <i style={{ scale: `${clampInterpolate(lf, [dur - 30, dur - 6], [0.7, 1], Easing.linear)} 1` }} />
          <span>本地跑 · 不必再砸一分钱</span>
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const IntroCard: React.FC<ToolProps & {
  bigText: string;
  sub: string;
  icon?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const enter = clampInterpolate(lf, [0, 18], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="introCard" style={{ opacity: enter, translate: `0 ${(1 - enter) * 24}px` }}>
        <div className="introBig">{p.bigText}</div>
        <div className="introSub">{p.sub}</div>
        <div className="introRule" />
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

// 聊天界面组件：提示词逐字输入 + 发送气泡 + AI 回字幕（帧驱动，无 CSS 动画）
const ChatInterface: React.FC<ToolProps & {
  botName: string;
  prompt: string;
  replyHead: string;
  replyLines: React.ReactNode[];
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const typeStart = 6;
  const typeEnd = Math.min(dur - 38, typeStart + Math.ceil(p.prompt.length * 1.25));
  const typedLen = clampInterpolate(lf, [typeStart, typeEnd], [0, p.prompt.length], Easing.linear);
  const typed = p.prompt.slice(0, Math.floor(typedLen));
  const showTyping = typedLen < p.prompt.length;
  const sent = lf >= typeEnd + 4;
  const replyStart = typeEnd + 12;
  const replyEnd = Math.max(replyStart + 16, dur - 6);
  const shownReplies = Math.floor(clampInterpolate(lf, [replyStart, replyEnd], [0, p.replyLines.length], Easing.linear));
  const typingBot = lf >= replyStart && shownReplies < p.replyLines.length;
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="chatWindow">
        <div className="chatBar">
          <div className="toolDots"><i /><i /><i /></div>
          <div className="chatTitle">{p.botName}</div>
          <div className="toolBadge">● LIVE</div>
        </div>
        <div className="chatBody">
          <div className={"chatBubble user" + (sent ? " sent" : "")}>
            <span className="bubbleText">{sent ? p.prompt : typed}</span>
            {!sent && showTyping ? <i className="caret" style={{ opacity: Math.floor(p.frame / 14) % 2 === 0 ? 1 : 0 }} /> : null}
            {sent ? <span className="bubbleTime">已发送</span> : null}
          </div>
          {sent ? (
            <div className="chatBubble bot">
              <span className="botDot" style={{ opacity: Math.floor(p.frame / 18) % 2 === 0 ? 1 : 0.45 }} />
              <div className="bubbleBody">
                <div className="bubbleHead">{p.replyHead}</div>
                {p.replyLines.slice(0, shownReplies).map((line, i) => (
                  <div className="replyLine" key={i}>{line}</div>
                ))}
                {typingBot ? <i className="caret" style={{ opacity: Math.floor(p.frame / 14) % 2 === 0 ? 1 : 0 }} /> : null}
              </div>
            </div>
          ) : null}
        </div>
        <div className="chatInput">
          <span className="inputIcon">✎</span>
          <span className="inputText">{sent ? "正在生成字幕…" : typed}</span>
          {!sent && showTyping ? <i className="caret" style={{ opacity: Math.floor(p.frame / 14) % 2 === 0 ? 1 : 0 }} /> : null}
          <span className={"sendBtn" + (sent ? " on" : "")}>发送</span>
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

// ============================================================
// 可复用内容呈现组件库 v2（配置驱动，2026-08-28）
// 新增 4 页：BrowserComponent / StepsComponent /
//            CompareComponent / StatsComponent
// 复用方式：content.json 场景声明 scene.component + scene.props，
// 无需 cards；ToolScene 开头按 component 名分发（见下）。
// ============================================================

const BrowserComponent: React.FC<ToolProps & {
  url: string;
  pageTitle: string;
  pageSub?: string;
  blocks: { kind: "title" | "text" | "chip"; text: string; sub?: string; accent?: string }[];
  foot?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const urlStart = 6;
  const urlEnd = Math.min(dur - 60, urlStart + Math.ceil(p.url.length * 0.7));
  const typedUrl = p.url.slice(0, Math.floor(clampInterpolate(lf, [urlStart, urlEnd], [0, p.url.length], Easing.linear)));
  const urlDone = typedUrl.length >= p.url.length;
  const loaded = lf >= urlEnd + 6;
  const blockStart = urlEnd + 6;
  const blockDur = 9;
  const visibleBlocks = loaded ? Math.min(p.blocks.length, Math.max(0, Math.floor((lf - blockStart) / blockDur))) : 0;
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="browserWindow">
        <div className="browserBar">
          <div className="toolDots"><i /><i /><i /></div>
          <div className="addrBar">
            <i className="lock">🔒</i>
            <span className="addr">{typedUrl}</span>
            {!urlDone ? <i className="caret" style={{ opacity: Math.floor(p.frame / 14) % 2 === 0 ? 1 : 0 }} /> : null}
          </div>
          <div className="addrGo">↻</div>
        </div>
        <div className="browserBody">
          <div className="pageHero" style={{ opacity: loaded ? 1 : 0, translate: `0 ${loaded ? 0 : 14}px` }}>
            <h1>{p.pageTitle}</h1>
            {p.pageSub ? <p>{p.pageSub}</p> : null}
          </div>
          {p.blocks.slice(0, visibleBlocks).map((b, i) => {
            const inT = clampInterpolate(lf, [blockStart + i * blockDur, blockStart + i * blockDur + 10], [0, 1]);
            return (
              <div key={i} className={"pageBlock " + b.kind} style={{ opacity: inT, translate: `0 ${(1 - inT) * 16}px` }}>
                {b.kind === "title" ? <h3>{b.text}</h3> : null}
                {b.kind === "text" ? <p>{b.text}</p> : null}
                {b.kind === "chip" ? <span className="chip" style={{ ["--accent" as string]: b.accent ?? "rgb(var(--rgb-accent-1))" }}>{b.text}</span> : null}
              </div>
            );
          })}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const StepsComponent: React.FC<ToolProps & {
  title: string;
  steps: { title: string; desc: string }[];
  foot?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const stepStart = 10;
  const stepDur = Math.max(26, (dur - stepStart - 24) / Math.max(1, p.steps.length));
  const done = Math.min(p.steps.length, Math.max(0, Math.floor((lf - stepStart) / stepDur)));
  const progress = clampInterpolate(lf, [stepStart, stepStart + stepDur * p.steps.length], [0, 100], Easing.linear);
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="stepsWindow">
        <div className="stepsTop">
          <span className="kicker">操作步骤</span>
          <strong>0{done} / 0{p.steps.length}</strong>
        </div>
        <div className="stepsTitle">{p.title}</div>
        <div className="stepsTrack">
          {p.steps.map((s, i) => {
            const state = i < done ? "done" : i === done ? "active" : "todo";
            const inT = clampInterpolate(lf, [stepStart + i * stepDur - 6, stepStart + i * stepDur + 6], [0, 1]);
            return (
              <div key={i} className={"stepRow " + state} style={{ opacity: inT, translate: `${(1 - inT) * -36}px 0` }}>
                <div className="stepNode">
                  <span>{i < done ? "✓" : String(i + 1).padStart(2, "0")}</span>
                  {i < p.steps.length - 1 ? <i className="stepLine" style={{ scale: `${state === "done" ? 1 : 0} 1` }} /> : null}
                </div>
                <div className="stepText">
                  <b>{s.title}</b>
                  <p>{s.desc}</p>
                </div>
                <em>{i < done ? "完成" : i === done ? "进行中" : "等待"}</em>
              </div>
            );
          })}
        </div>
        <div className="stepsBar"><i style={{ scale: `${progress / 100} 1` }} /></div>
        {p.foot ? <div className="stepsFoot">{p.foot}</div> : null}
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const CompareComponent: React.FC<ToolProps & {
  leftTitle: string; leftRows: string[];
  rightTitle: string; rightRows: string[];
  vsLabel?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const mid = Math.floor(dur / 2.2);
  const leftIn = clampInterpolate(lf, [6, 20], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const vsIn = clampInterpolate(lf, [mid - 10, mid - 2], [0, 1]);
  const rightIn = clampInterpolate(lf, [mid, mid + 14], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="compareWindow">
        <div className="compareCol bad" style={{ opacity: leftIn, translate: `${(1 - leftIn) * -30}px 0` }}>
          <div className="compareColTitle">{p.leftTitle}</div>
          <div className="compareRows">
            {p.leftRows.map((t, i) => (
              <div key={i} className="cmpRow bad"><i>✗</i><span>{t}</span></div>
            ))}
          </div>
        </div>
        <div className="vsBadge" style={{ opacity: vsIn, scale: `${0.4 + vsIn * 0.6}` }}>{p.vsLabel ?? "VS"}</div>
        <div className="compareCol good" style={{ opacity: rightIn, translate: `${(1 - rightIn) * 30}px 0` }}>
          <div className="compareColTitle">{p.rightTitle}</div>
          <div className="compareRows">
            {p.rightRows.map((t, i) => (
              <div key={i} className="cmpRow good"><i>✓</i><span>{t}</span></div>
            ))}
          </div>
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const StatsComponent: React.FC<ToolProps & {
  title: string;
  stats: { value: number; suffix: string; label: string; color: string }[];
  foot?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const cardGap = 9;
  const countEnd = Math.max(30, dur - 26);
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="statsWindow">
        <div className="statsTop"><span className="kicker">结果面板</span><strong>LIVE</strong></div>
        <div className="statsTitle">{p.title}</div>
        <div className="statsGrid">
          {p.stats.map((s, i) => {
            const inT = clampInterpolate(lf, [8 + i * cardGap, 18 + i * cardGap], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
            const count = clampInterpolate(lf, [18 + i * cardGap, countEnd], [0, s.value], Easing.out(Easing.cubic));
            return (
              <div key={s.label} className="statsCard" style={{ opacity: inT, translate: `0 ${(1 - inT) * 24}px` }}>
                <div className="statsValue" style={{ color: s.color }}>
                  {Math.round(count)}<span className="suffix">{s.suffix}</span>
                </div>
                <div className="statsLabel">{s.label}</div>
                <div className="statsBar"><i style={{ scale: `${inT} 1`, background: s.color }} /></div>
              </div>
            );
          })}
        </div>
        {p.foot ? <div className="statsFoot">{p.foot}</div> : null}
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

// ============================================================
// 可复用内容呈现组件库 v4（2026-08-28 下午，再扩 8 组）
// Phone / List / Pipeline / FileTree / Form / Chart / Wall / Timeline
// 配合 ToolScene 的自动匹配引擎（autoMatch）使用：
// scene 填数据字段（phone/list/pipeline/ftree/form/chart/wall/timeline…）
// 或 type/layoutIntent 语义即自动选中组件。
// ============================================================

const PhoneComponent: React.FC<ToolProps & {
  appName: string;
  appSub?: string;
  items: { title: string; desc?: string; badge?: string }[];
  tabBar?: string[];
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const headIn = clampInterpolate(lf, [6, 18], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const cardStart = 18;
  const cardDur = 9;
  const visible = Math.min(p.items.length, Math.max(0, Math.floor((lf - cardStart) / cardDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="phoneStage">
        <div className="phoneFrame" style={{ opacity: headIn, translate: `0 ${(1 - headIn) * 24}px` }}>
          <div className="phoneNotch" />
          <div className="phoneScreen">
            <div className="phoneStatus"><span>9:41</span><span className="icons">●●●</span></div>
            <div className="phoneNav"><span className="back">‹</span><b>{p.appName}</b><span className="more">•••</span></div>
            {p.appSub ? <div className="phoneSub">{p.appSub}</div> : null}
            <div className="phoneList">
              {p.items.slice(0, visible).map((it, i) => {
                const itIn = clampInterpolate(lf, [cardStart + i * cardDur, cardStart + i * cardDur + 8], [0, 1]);
                return (
                  <div key={i} className="phoneItem" style={{ opacity: itIn, translate: `0 ${(1 - itIn) * 22}px` }}>
                    <span className="dot" />
                    <div className="phText"><b>{it.title}</b>{it.desc ? <p>{it.desc}</p> : null}</div>
                    {it.badge ? <em>{it.badge}</em> : null}
                  </div>
                );
              })}
            </div>
            <div className="phoneTab">
              {(p.tabBar ?? ["首页", "发现", "我的"]).map((t, i) => <span key={t} className={i === 0 ? "on" : ""}>{t}</span>)}
            </div>
            <div className="phoneHome" />
          </div>
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const ListComponent: React.FC<ToolProps & {
  title: string;
  items: { title: string; desc?: string }[];
  foot?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const listStart = 10;
  const listDur = 9;
  const visible = Math.min(p.items.length, Math.max(0, Math.floor((lf - listStart) / listDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="listWindow">
        <div className="listTitle">{p.title}</div>
        <div className="listRows">
          {p.items.slice(0, visible).map((it, i) => {
            const inT = clampInterpolate(lf, [listStart + i * listDur, listStart + i * listDur + 8], [0, 1]);
            return (
              <div key={i} className="listRow" style={{ opacity: inT, translate: `${(1 - inT) * -40}px 0` }}>
                <span className="listIdx">{String(i + 1).padStart(2, "0")}</span>
                <div className="listText"><b>{it.title}</b>{it.desc ? <p>{it.desc}</p> : null}</div>
                <span className="listCheck">✓</span>
              </div>
            );
          })}
        </div>
        {p.foot ? <div className="listFoot">{p.foot}</div> : null}
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const PipelineComponent: React.FC<ToolProps & {
  title: string;
  nodes: { title: string; desc?: string }[];
  flow?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const nodeStart = 10;
  const nodeDur = Math.max(24, (dur - nodeStart - 16) / Math.max(1, p.nodes.length));
  const lit = Math.min(p.nodes.length, Math.max(0, Math.floor((lf - nodeStart) / nodeDur)));
  const flowPct = clampInterpolate(lf, [nodeStart, nodeStart + nodeDur * p.nodes.length], [0, 100], Easing.linear);
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="pipelineWindow">
        <div className="pipelineTitle">{p.title}</div>
        <div className="pipelineTrack">
          <div className="pipelineLine"><i style={{ scale: `${flowPct / 100} 1` }} /></div>
          {p.nodes.map((n, i) => {
            const state = i < lit ? "on" : i === lit ? "active" : "off";
            const inT = clampInterpolate(lf, [nodeStart + i * nodeDur - 8, nodeStart + i * nodeDur + 4], [0, 1]);
            return (
              <div key={i} className={"pipeNode " + state} style={{ opacity: inT, translate: `0 ${(1 - inT) * 24}px` }}>
                <span className="pipeIdx">{String(i + 1).padStart(2, "0")}</span>
                <b>{n.title}</b>
                {n.desc ? <p>{n.desc}</p> : null}
              </div>
            );
          })}
        </div>
        {p.flow ? <div className="pipelineFlow">→ {p.flow}</div> : null}
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const FileTreeComponent: React.FC<ToolProps & {
  title: string;
  tree: { name: string; type: "dir" | "file"; level: number; active?: boolean }[];
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const rowStart = 8;
  const rowDur = 7;
  const visible = Math.min(p.tree.length, Math.max(0, Math.floor((lf - rowStart) / rowDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="ftreeWindow">
        <div className="ftreeTitle">{p.title}</div>
        <div className="ftreeBody">
          {p.tree.slice(0, visible).map((row, i) => {
            const inT = clampInterpolate(lf, [rowStart + i * rowDur, rowStart + i * rowDur + 6], [0, 1]);
            return (
              <div key={i} className={"ftreeRow" + (row.active ? " active" : "")} style={{ opacity: inT, paddingLeft: 22 + row.level * 34 }}>
                <span className="fIcon">{row.type === "dir" ? "▾" : "•"}</span>
                <span className="fName">{row.name}</span>
                {row.active ? <em>← 在这</em> : null}
              </div>
            );
          })}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const FormComponent: React.FC<ToolProps & {
  title: string;
  fields: { label: string; value: string; kind?: "text" | "toggle" | "select" }[];
  saveText?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const fStart = 8;
  const fDur = 10;
  const active = Math.min(p.fields.length, Math.max(0, Math.floor((lf - fStart) / fDur)));
  const showSave = lf >= fStart + p.fields.length * fDur + 8;
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="formWindow">
        <div className="formTitle">{p.title}</div>
        <div className="formRows">
          {p.fields.map((f, i) => {
            const inT = clampInterpolate(lf, [fStart + i * fDur, fStart + i * fDur + 8], [0, 1]);
            const isActive = i === active;
            return (
              <div key={i} className={"formRow" + (isActive ? " active" : "")} style={{ opacity: inT }}>
                <label>{f.label}</label>
                {f.kind === "toggle" ? (
                  <span className="toggle"><i style={{ left: isActive ? "26px" : "3px" }} /></span>
                ) : f.kind === "select" ? (
                  <span className="select">{f.value} <i>▾</i></span>
                ) : (
                  <span className="input">{f.value}</span>
                )}
              </div>
            );
          })}
        </div>
        <div className={"formSave" + (showSave ? " on" : "")}>✓ {p.saveText ?? "保存配置"}</div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const ChartComponent: React.FC<ToolProps & {
  title: string;
  points: number[];
  labels?: string[];
  unit?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const max = Math.max(...p.points, 1);
  const barStart = 10;
  const barDur = 10;
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="chartWindow">
        <div className="chartTitle">{p.title}</div>
        <div className="chartGrid">
          {p.points.map((v, i) => {
            const inT = clampInterpolate(lf, [barStart + i * barDur, barStart + i * barDur + 10], [0, 1]);
            const h = Math.round((v / max) * 100);
            return (
              <div key={i} className="chartCol">
                <div className="chartVal" style={{ opacity: inT }}>{v}{p.unit ?? ""}</div>
                <div className="chartBar"><i style={{ scale: `${inT} 1`, height: `${h}%` }} /></div>
                <div className="chartLabel" style={{ opacity: inT }}>{p.labels?.[i] ?? ""}</div>
              </div>
            );
          })}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const CardWallComponent: React.FC<ToolProps & {
  title: string;
  cards: { title: string; desc?: string; color: string }[];
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const cardStart = 8;
  const cardDur = 8;
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="wallWindow">
        <div className="wallTitle">{p.title}</div>
        <div className="wallGrid">
          {p.cards.map((c, i) => {
            const inT = clampInterpolate(lf, [cardStart + i * cardDur, cardStart + i * cardDur + 10], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
            const sway = (i % 3) - 1;
            return (
              <div key={i} className="wallCard" style={{ opacity: inT, translate: `${(1 - inT) * sway * 30}px ${(1 - inT) * 42}px`, rotate: `${(1 - inT) * sway * 2.5}deg`, ["--accent" as string]: c.color }}>
                <span className="wallTag">{String(i + 1).padStart(2, "0")}</span>
                <b>{c.title}</b>
                {c.desc ? <p>{c.desc}</p> : null}
              </div>
            );
          })}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const TimelineComponent: React.FC<ToolProps & {
  title: string;
  events: { time: string; title: string; desc?: string }[];
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const nodeStart = 10;
  const nodeDur = Math.max(22, (dur - nodeStart - 12) / Math.max(1, p.events.length));
  const lit = Math.min(p.events.length, Math.max(0, Math.floor((lf - nodeStart) / nodeDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="tlWindow">
        <div className="tlTitle">{p.title}</div>
        <div className="tlTrack">
          {p.events.map((e, i) => {
            const state = i < lit ? "on" : i === lit ? "active" : "off";
            const inT = clampInterpolate(lf, [nodeStart + i * nodeDur - 8, nodeStart + i * nodeDur + 4], [0, 1]);
            return (
              <div key={i} className={"tlNode " + state} style={{ opacity: inT }}>
                <div className="tlTime">{e.time}</div>
                <span className="tlDot"><i /></span>
                <b>{e.title}</b>
                {e.desc ? <p>{e.desc}</p> : null}
              </div>
            );
          })}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

// ============================================================
// 可复用内容呈现组件库 v5（2026-08-28 下午，再扩 4 组）
// Price / Rating / Search / Download
// ============================================================

const PriceComponent: React.FC<ToolProps & {
  title: string;
  plans: { name: string; price: string; suffix?: string; highlight?: boolean; features: string[]; cta: string }[];
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const cardStart = 10;
  const cardDur = 10;
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="priceWindow">
        <div className="priceTitle">{p.title}</div>
        <div className="priceGrid">
          {p.plans.map((plan, i) => {
            const inT = clampInterpolate(lf, [cardStart + i * cardDur, cardStart + i * cardDur + 12], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
            return (
              <div key={i} className={"priceCard" + (plan.highlight ? " highlight" : "")} style={{ opacity: inT, translate: `0 ${(1 - inT) * 24}px` }}>
                {plan.highlight ? <div className="priceBadge">推荐</div> : null}
                <div className="priceName">{plan.name}</div>
                <div className="priceAmount"><b>{plan.price}</b><span>{plan.suffix ?? ""}</span></div>
                <div className="priceFeatures">
                  {plan.features.map((f, j) => (
                    <div key={j} className="priceFeat"><i>✓</i>{f}</div>
                  ))}
                </div>
                <div className="priceCta">{plan.cta}</div>
              </div>
            );
          })}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const RatingComponent: React.FC<ToolProps & {
  toolName: string;
  totalScore: number;
  dimensions: { name: string; score: number }[];
  conclusion?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const cx = 220, cy = 240, r = 130;
  const dimStart = 8;
  const dimDur = 8;
  const inT = clampInterpolate(lf, [dimStart, dimStart + 12], [0, 1]);
  const scoreAnim = clampInterpolate(lf, [dimStart + 8, dur - 18], [0, p.totalScore], Easing.out(Easing.cubic));
  const points = p.dimensions.map((d, i) => {
    const angle = (-90 + i * 60) * Math.PI / 180;
    const dist = (d.score / 10) * r;
    return { x: cx + dist * Math.cos(angle), y: cy + dist * Math.sin(angle) };
  });
  const polyPath = points.map((pt) => `${pt.x},${pt.y}`).join(" ");
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="ratingWindow">
        <div className="ratingHead">
          <span className="ratingKicker">测评</span>
          <b className="ratingTool">{p.toolName}</b>
        </div>
        <div className="ratingBody">
          <div className="ratingRadar" style={{ opacity: inT }}>
            <svg viewBox="0 0 440 360" width="100%" height="100%">
              {[0.25, 0.5, 0.75, 1].map((scale) => {
                const pts = Array.from({ length: 6 }, (_, i) => {
                  const a = (-90 + i * 60) * Math.PI / 180;
                  return `${cx + r * scale * Math.cos(a)},${cy + r * scale * Math.sin(a)}`;
                }).join(" ");
                return <polygon key={scale} points={pts} fill="none" stroke="rgba(23,21,15,0.14)" strokeWidth="1" />;
              })}
              {Array.from({ length: 6 }, (_, i) => {
                const a = (-90 + i * 60) * Math.PI / 180;
                return <line key={i} x1={cx} y1={cy} x2={cx + r * Math.cos(a)} y2={cy + r * Math.sin(a)} stroke="rgba(23,21,15,0.14)" strokeWidth="1" />;
              })}
              <polygon points={polyPath} fill="rgba(var(--rgb-accent-1), 0.18)" stroke="rgb(var(--rgb-accent-1))" strokeWidth="2.5" />
              {points.map((pt, i) => <circle key={i} cx={pt.x} cy={pt.y} r="5" fill="rgb(var(--rgb-accent-1))" />)}
              {p.dimensions.map((d, i) => {
                const a = (-90 + i * 60) * Math.PI / 180;
                const lx = cx + (r + 26) * Math.cos(a);
                const ly = cy + (r + 26) * Math.sin(a);
                return <text key={i} x={lx} y={ly} fill="rgba(23,21,15,0.75)" fontSize="14" fontWeight="700" textAnchor="middle" dominantBaseline="middle">{d.name}</text>;
              })}
            </svg>
          </div>
          <div className="ratingRight">
            <div className="ratingScore">
              <b>{scoreAnim.toFixed(1)}</b>
              <span>/ 10</span>
            </div>
            <div className="ratingDims">
              {p.dimensions.map((d, i) => {
                const dimInT = clampInterpolate(lf, [dimStart + i * dimDur, dimStart + i * dimDur + 8], [0, 1]);
                return (
                  <div key={i} className="ratingDim" style={{ opacity: dimInT }}>
                    <span className="ratingDimName">{d.name}</span>
                    <div className="ratingBar"><i style={{ scale: `${dimInT * d.score / 10} 1` }} /></div>
                    <span className="ratingDimScore">{d.score}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        {p.conclusion ? <div className="ratingFoot">{p.conclusion}</div> : null}
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const SearchComponent: React.FC<ToolProps & {
  query: string;
  filters?: string[];
  results: { title: string; desc?: string; type?: string }[];
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const queryStart = 6;
  const queryEnd = Math.min(dur - 60, queryStart + Math.ceil(p.query.length * 0.9));
  const typed = p.query.slice(0, Math.floor(clampInterpolate(lf, [queryStart, queryEnd], [0, p.query.length], Easing.linear)));
  const searched = lf >= queryEnd + 4;
  const filtStart = queryEnd + 4;
  const filtDur = 6;
  const filtVisible = Math.min((p.filters ?? []).length, Math.max(0, Math.floor((lf - filtStart) / filtDur)));
  const resStart = filtStart + (p.filters?.length ?? 0) * filtDur + 8;
  const resDur = 9;
  const resVisible = Math.min(p.results.length, Math.max(0, Math.floor((lf - resStart) / resDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="searchWindow">
        <div className="searchBox">
          <i className="searchIcon">⌕</i>
          <span className="searchText">{typed}</span>
          {typed.length < p.query.length ? <i className="caret" style={{ opacity: Math.floor(p.frame / 14) % 2 === 0 ? 1 : 0 }} /> : null}
        </div>
        {p.filters ? (
          <div className="searchFilters">
            {p.filters.slice(0, filtVisible).map((f, i) => (
              <span key={i} className="searchChip">{f}</span>
            ))}
          </div>
        ) : null}
        <div className="searchResults">
          {p.results.slice(0, resVisible).map((r, i) => {
            const inT = clampInterpolate(lf, [resStart + i * resDur, resStart + i * resDur + 8], [0, 1]);
            return (
              <div key={i} className="searchResult" style={{ opacity: inT }}>
                {r.type ? <span className="searchType">{r.type}</span> : null}
                <div className="searchResText"><b>{r.title}</b>{r.desc ? <p>{r.desc}</p> : null}</div>
                <span className="searchArrow">→</span>
              </div>
            );
          })}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const DownloadComponent: React.FC<ToolProps & {
  fileName: string;
  fileSize: string;
  totalSteps: number;
  currentStep: number;
  speed?: string;
  steps: { title: string; desc?: string }[];
  doneText?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const stepStart = 10;
  const stepDur = Math.max(20, (dur - stepStart - 12) / Math.max(1, p.totalSteps));
  const done = p.currentStep;
  const progress = clampInterpolate(lf, [stepStart, stepStart + stepDur * p.totalSteps], [0, 100], Easing.linear);
  const complete = lf >= stepStart + stepDur * p.totalSteps + 8;
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="downloadWindow">
        <div className="dlHead">
          <div className="dlFile">
            <i className="dlFileIcon">⬇</i>
            <div><b>{p.fileName}</b><span>{p.fileSize}</span></div>
          </div>
          <div className="dlPct">{Math.round(progress)}%</div>
        </div>
        <div className="dlProgress">
          <div className="dlBar"><i style={{ scale: `${progress / 100} 1` }} /></div>
          <div className="dlMeta">{(p.speed ?? "8.42 MiB/s") + " · 0" + done + " / 0" + p.totalSteps}</div>
        </div>
        <div className="dlSteps">
          {p.steps.map((s, i) => {
            const state = i < done ? "done" : i === done ? "active" : "todo";
            const inT = clampInterpolate(lf, [stepStart + i * stepDur - 6, stepStart + i * stepDur + 6], [0, 1]);
            return (
              <div key={i} className={"dlStep " + state} style={{ opacity: inT }}>
                <i>{state === "done" ? "✓" : state === "active" ? "●" : String(i + 1).padStart(2, "0")}</i>
                <div><b>{s.title}</b>{s.desc ? <p>{s.desc}</p> : null}</div>
              </div>
            );
          })}
        </div>
        <div className={"dlDone" + (complete ? " on" : "")}>{p.doneText ?? "安装完成"}</div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

// ============================================================
// 可复用内容呈现组件库 v6（2026-08-28 下午，再扩 4 组）
// SkillsGrid / Table / Sidebar / Notification
// ============================================================

const SkillsGridComponent: React.FC<ToolProps & {
  title: string;
  skills: { icon: string; name: string; desc?: string; color: string }[];
  foot?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const cellStart = 8;
  const cellDur = 7;
  const visible = Math.min(p.skills.length, Math.max(0, Math.floor((lf - cellStart) / cellDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="skillsWindow">
        <div className="skillsTitle">{p.title}</div>
        <div className="skillsGrid">
          {p.skills.slice(0, visible).map((s, i) => {
            const inT = clampInterpolate(lf, [cellStart + i * cellDur, cellStart + i * cellDur + 7], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
            return (
              <div key={i} className="skillCell" style={{ opacity: inT, translate: `0 ${(1 - inT) * 24}px`, ["--accent" as string]: s.color }}>
                <span className="skillIcon">{s.icon}</span>
                <div className="skillText"><b>{s.name}</b>{s.desc ? <p>{s.desc}</p> : null}</div>
              </div>
            );
          })}
        </div>
        {p.foot ? <div className="skillsFoot">{p.foot}</div> : null}
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const TableComponent: React.FC<ToolProps & {
  title: string;
  headers: string[];
  rows: string[][];
  highlightRow?: number;
  foot?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const rowStart = 10;
  const rowDur = 9;
  const visible = Math.min(p.rows.length, Math.max(0, Math.floor((lf - rowStart) / rowDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="tableWindow">
        <div className="tableTitle">{p.title}</div>
        <div className="tableBox">
          <div className="tableHead">
            {p.headers.map((h, i) => <span key={i}>{h}</span>)}
          </div>
          {p.rows.slice(0, visible).map((row, i) => {
            const inT = clampInterpolate(lf, [rowStart + i * rowDur, rowStart + i * rowDur + 8], [0, 1]);
            return (
              <div key={i} className={"tableRow" + (p.highlightRow === i ? " hl" : "")} style={{ opacity: inT }}>
                {row.map((cell, j) => <span key={j} className={j === 0 ? "first" : ""}>{cell}</span>)}
              </div>
            );
          })}
        </div>
        {p.foot ? <div className="tableFoot">{p.foot}</div> : null}
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const SidebarComponent: React.FC<ToolProps & {
  brand: string;
  items: { name: string; icon?: string; active?: boolean }[];
  panelHeading: string;
  panelLines: { title: string; desc?: string; badge?: string }[];
  foot?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const inT = clampInterpolate(lf, [6, 18], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const itemStart = 12;
  const itemDur = 7;
  const visibleItems = Math.min(p.items.length, Math.max(0, Math.floor((lf - itemStart) / itemDur)));
  const panelStart = itemStart + p.items.length * itemDur + 8;
  const panelDur = 9;
  const visiblePanel = Math.min(p.panelLines.length, Math.max(0, Math.floor((lf - panelStart) / panelDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="sidebarWindow" style={{ opacity: inT, translate: `0 ${(1 - inT) * 24}px` }}>
        <div className="sidebarNav">
          <div className="sidebarBrand">{p.brand}</div>
          <div className="sidebarItems">
            {p.items.slice(0, visibleItems).map((it, i) => (
              <div key={i} className={"sidebarItem" + (it.active ? " on" : "")} style={{ opacity: clampInterpolate(lf, [itemStart + i * itemDur, itemStart + i * itemDur + 6], [0, 1]) }}>
                <span className="siIcon">{it.icon ?? "•"}</span><b>{it.name}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="sidebarPanel">
          <div className="panelHeading">{p.panelHeading}</div>
          {p.panelLines.slice(0, visiblePanel).map((line, i) => (
            <div key={i} className="panelLine" style={{ opacity: clampInterpolate(lf, [panelStart + i * panelDur, panelStart + i * panelDur + 8], [0, 1]), translate: `0 ${(1 - clampInterpolate(lf, [panelStart + i * panelDur, panelStart + i * panelDur + 8], [0, 1])) * 16}px` }}>
              <span className="plDot" />
              <div className="plText"><b>{line.title}</b>{line.desc ? <p>{line.desc}</p> : null}</div>
              {line.badge ? <em>{line.badge}</em> : null}
            </div>
          ))}
        </div>
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

const NotificationComponent: React.FC<ToolProps & {
  title: string;
  notes: { icon: string; title: string; desc?: string; time: string; color: string }[];
  foot?: string;
}> = (p) => {
  const lf = p.frame - p.startFrame;
  const dur = p.durationFrames;
  const noteStart = 8;
  const noteDur = 9;
  const visible = Math.min(p.notes.length, Math.max(0, Math.floor((lf - noteStart) / noteDur)));
  return (
    <div className="toolScene">
      <ToolHeader {...p} />
      <div className="notifyWindow">
        <div className="notifyTitle">{p.title}</div>
        <div className="notifyList">
          {p.notes.slice(0, visible).map((n, i) => {
            const inT = clampInterpolate(lf, [noteStart + i * noteDur, noteStart + i * noteDur + 10], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
            return (
              <div key={i} className="notifyCard" style={{ opacity: inT, translate: `${(1 - inT) * 46}px 0`, ["--accent" as string]: n.color }}>
                <span className="notifyIcon">{n.icon}</span>
                <div className="notifyText"><b>{n.title}</b>{n.desc ? <p>{n.desc}</p> : null}</div>
                <span className="notifyTime">{n.time}</span>
              </div>
            );
          })}
        </div>
        {p.foot ? <div className="notifyFoot">{p.foot}</div> : null}
      </div>
      <ToolFooter {...p} />
    </div>
  );
};

// ---------- 工具组件路由（按 scene.id + card index 选组件） ----------
// ---------- 26 组组件渲染映射表（AutoRouter 统一分发） ----------
const RENDERERS: Record<string, (m: ToolProps & Record<string, unknown>) => React.ReactNode> = {
  terminal: (m) => <TerminalComponent {...(m as never)} />,
  code: (m) => <CodeEditorComponent {...(m as never)} />,
  gui: (m) => <GuiTimelineComponent {...(m as never)} />,
  chat: (m) => <ChatInterface {...(m as never)} />,
  browser: (m) => <BrowserComponent {...(m as never)} />,
  steps: (m) => <StepsComponent {...(m as never)} />,
  compare: (m) => <CompareComponent {...(m as never)} />,
  stats: (m) => <StatsComponent {...(m as never)} />,
  summary: (m) => <SummaryComponent {...(m as never)} />,
  intro: (m) => <IntroCard {...(m as never)} />,
  phone: (m) => <PhoneComponent {...(m as never)} />,
  list: (m) => <ListComponent {...(m as never)} />,
  pipeline: (m) => <PipelineComponent {...(m as never)} />,
  filetree: (m) => <FileTreeComponent {...(m as never)} />,
  form: (m) => <FormComponent {...(m as never)} />,
  chart: (m) => <ChartComponent {...(m as never)} />,
  wall: (m) => <CardWallComponent {...(m as never)} />,
  timeline: (m) => <TimelineComponent {...(m as never)} />,
  price: (m) => <PriceComponent {...(m as never)} />,
  rating: (m) => <RatingComponent {...(m as never)} />,
  search: (m) => <SearchComponent {...(m as never)} />,
  download: (m) => <DownloadComponent {...(m as never)} />,
  skillsgrid: (m) => <SkillsGridComponent {...(m as never)} />,
  table: (m) => <TableComponent {...(m as never)} />,
  sidebar: (m) => <SidebarComponent {...(m as never)} />,
  notify: (m) => <NotificationComponent {...(m as never)} />,
};

// scene 数据字段 → 组件名（自动匹配核心：scene 里填了哪个数据字段就用哪个组件）
const FIELD_COMPONENTS: [string, string][] = [
  ["web", "browser"],
  ["phone", "phone"],
  ["list", "list"],
  ["pipeline", "pipeline"],
  ["ftree", "filetree"],
  ["form", "form"],
  ["chart", "chart"],
  ["wall", "wall"],
  ["timeline", "timeline"],
  ["steps", "steps"],
  ["compare", "compare"],
  ["stats", "stats"],
  ["price", "price"],
  ["rating", "rating"],
  ["search", "search"],
  ["download", "download"],
  ["skills", "skillsgrid"],
  ["table", "table"],
  ["sidebar", "sidebar"],
  ["notify", "notify"],
];

// 内容关键词 → 组件（语义自动匹配增强：标题/副标题/描述命中关键词即自动选组件）
const KEYWORD_MATCHES: [RegExp, string][] = [
  [/(对比|vs|以前|现在|原生|替代|优劣|区别)/i, "compare"],
  [/(价格|套餐|¥|订阅|付费|年费|多少钱)/i, "price"],
  [/(技能|插件|合集|全家桶|工具集|能力矩阵)/i, "skillsgrid"],
  [/(安装|下载|解压|配置环境|部署)/i, "download"],
  [/(搜索|查找|筛选|检索)/i, "search"],
  [/(测评|打分|评分|评测|雷达)/i, "rating"],
  [/(步骤|流程|三步|几步|教程|引导)/i, "steps"],
  [/(清单|检查表|核对|要点|注意事项)/i, "list"],
  [/(手机|app|移动端|应用界面)/i, "phone"],
  [/(网页|网站|浏览器|在线工具)/i, "browser"],
  [/(时间线|版本|更新|历程|发布记录)/i, "timeline"],
  [/(表格|参数|规格|对比表)/i, "table"],
  [/(侧边栏|sidebar|面板布局)/i, "sidebar"],
  [/(通知|消息|提醒|提示|反馈)/i, "notify"],
  [/(图表|趋势|增长|曲线|数据走势)/i, "chart"],
  [/(文件|目录|结构|tree|文件夹)/i, "filetree"],
  [/(管道|流水线|链路|处理流程)/i, "pipeline"],
  [/(表单|设置|配置|选项)/i, "form"],
  [/(卡片墙|灵感|案例合集)/i, "wall"],
  [/(统计|结果面板|收益|节省|效率数字)/i, "stats"],
];

// 自动匹配引擎：数据字段优先 → type/layoutIntent 语义 → 内容关键词
const autoMatch = (scene: Scene): { component: string; props: Record<string, unknown> } | null => {
  const s = scene as Scene & Record<string, unknown>;
  for (const [field, comp] of FIELD_COMPONENTS) {
    if (s[field] !== undefined && s[field] !== null) {
      return { component: comp, props: { ...(s[field] as Record<string, unknown>) } };
    }
  }
  const t = scene.type;
  const intent = scene.layoutIntent;
  if (t === "steps" || intent === "workflow") return { component: "steps", props: {} };
  if (t === "comparison" || intent === "comparison") return { component: "compare", props: {} };
  if (t === "number" || intent === "result") return { component: "stats", props: {} };
  if (t === "list") return { component: "list", props: {} };
  if (t === "process") return { component: "pipeline", props: {} };
  if (t === "timeline") return { component: "timeline", props: {} };
  if (t === "overview") return { component: "summary", props: {} };
  if (t === "cta") return { component: "intro", props: {} };
  const text = `${scene.title} ${scene.subtitle} ${scene.description ?? ""}`.toLowerCase();
  for (const [re, comp] of KEYWORD_MATCHES) {
    if (re.test(text)) return { component: comp, props: {} };
  }
  return null;
};

const ToolScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);
  const cue = cueFrames[activeIndex] ?? 0;
  const nextCue = cueFrames[activeIndex + 1] ?? scene.durationFrames;
  const localDuration = Math.max(24, nextCue - cue);
  const base: ToolProps = {
    frame, startFrame: cue, durationFrames: localDuration,
    kickerL: scene.title, kickerR: scene.subtitle,
    stepLabel: "", toolName: "", statusText: "", stepNumber: "", subtitle: "",
  };

  const id = scene.id;

  // ===== AutoRouter：手动 component 优先 → 数据字段自动匹配 → type/layoutIntent 语义 =====
  const cfg = scene as Scene & { component?: string; props?: Record<string, unknown> };
  let compName = cfg.component;
  let compProps: Record<string, unknown> = cfg.props ?? {};
  if (!compName) {
    const auto = autoMatch(scene);
    if (auto) {
      compName = auto.component;
      compProps = { ...auto.props };
    }
  }
  if (compName && RENDERERS[compName]) {
    const merged = { ...base, ...compProps } as ToolProps & Record<string, unknown>;
    return RENDERERS[compName](merged);
  }

  if (id === "s1-get") {
    if (activeIndex === 0) {
      return (
        <TerminalComponent
          {...base}
          kickerL="素材获取" kickerR="下载进度"
          stepLabel="STEP 01 / 08" toolName="yt-dlp"
          statusText="DOWNLOADING" stepNumber="01 / 08" subtitle="海量站点一键拉片"
          title="yt-dlp — zsh — 88×24"
          path="~/downloads"
          command={'yt-dlp -f "best[height<=1080]" --merge-output-format mp4 https://youtu.be/d8M_fqL9AJo'}
          outputLines={[
            <>[yt-dlp] <b>Extracting URL</b>: https://youtu.be/...</>,
            <>[yt-dlp] d8M_fqL9AJo: <em>Downloading webpage</em></>,
            <>[yt-dlp] d8M_fqL9AJo: <em>Downloading tv client config</em></>,
            <>[yt-dlp] d8M_fqL9AJo: <em>Downloading m3u8 information</em></>,
          ]}
          progressBlock={<><b>[download]</b> Destination: <em>你的频道 · 8套必装技能 [d8M_fqL9AJo].mp4</em></>}
          progressMeta={<>of <b>~245.6MiB</b> at <b>8.42MiB/s</b> ETA <b>00:32</b></>}
        />
      );
    }
    return (
      <IntroCard {...base}
        stepLabel="STEP 02 / 08" toolName="处理·裁切"
        statusText="NEXT" stepNumber="01 / 08" subtitle="下一步：处理裁切"
        bigText="处理裁切才是重头戏"
        sub="素材到手，FFmpeg + lossless-cut 一站打通" />
    );
  }

  if (id === "s2-process") {
    if (activeIndex === 0) {
      return (
        <TerminalComponent
          {...base}
          kickerL="处理 · 裁切" kickerR="终端编码"
          stepLabel="STEP 02 / 08" toolName="FFmpeg"
          statusText="ENCODING" stepNumber="02 / 08" subtitle="瑞士军刀 · 任一格式"
          title="FFmpeg — zsh — 88×24"
          path="~/projects"
          command={'ffmpeg -i input_4k.mov -c:v libx264 -preset slow -crf 18 -c:a aac out.mp4'}
          outputLines={[
            <><b>ffmpeg</b> version 6.0 Copyright (c) 2000-2024 the FFmpeg developers</>,
            <>Input #0, mov,mp4,m4a,3gp,3g2,mj2, from <em>'input_4k.mov'</em>:</>,
            <>  Stream #0:0: Video: h264, yuv420p(tv, bt709, 3840x2160, 30 fps</>,
            <>  Stream #0:1: Audio: aac, 48000 Hz, stereo</>,
            <>Stream mapping: Stream #0:0 -&gt; #0:0 (h264 (native) -&gt; h264 (libx264))</>,
            <>Output #0, mp4, to <em>'out.mp4'</em>:</>,
          ]}
          progressBlock={<><b>frame=</b><em> encoding</em></>}
          progressMeta={<>time=00:01:24 bitrate=2390.5kbits/s · <b>CRF 18</b></>}
        />
      );
    }
    return (
      <GuiTimelineComponent
        {...base}
        kickerL="处理 · 裁切" kickerR="GUI 时间轴"
        stepLabel="STEP 03 / 08" toolName="lossless-cut"
        statusText="TRIMMING" stepNumber="03 / 08" subtitle="不转码秒裁 · 画质稳如山"
        file="input_4k.mp4"
        previewGradient="linear-gradient(135deg,#0a0d12 0%,#1a2030 40%,#2a1a14 75%,#5a2a18 100%)"
        inTime="00:00:10.000" outTime="00:00:25.000" duration="15.0 s" codec="H.264 / AAC"
        selectedLabel="SELECTED · 15.0s"
        exportBtn="导出片段 (无转码)"
        exportMeta="cut · 秒裁 · 原始画质"
      />
    );
  }

  if (id === "s3-script") {
    if (activeIndex === 0) {
      return (
        <IntroCard {...base}
          stepLabel="STEP 04 / 08" toolName="脚本党"
          statusText="WHY" stepNumber="04 / 08" subtitle="流程跑顺靠脚本"
          bigText="流程要跑顺靠脚本党"
          sub="光会剪不够，剪辑写成代码才稳" />
      );
    }
    if (activeIndex === 1) {
      return (
        <CodeEditorComponent
          {...base}
          kickerL="脚本党自动化" kickerR="Python 实操"
          stepLabel="STEP 05 / 08" toolName="moviepy"
          statusText="RUNNING" stepNumber="05 / 08" subtitle="剪辑写成 Python"
          filename="cut_clip.py"
          tabs={["requirements.txt"]}
          codeLines={[
            [<span className="com"># moviepy · 30 秒裁切，一键出片</span>],
            [<><span className="kw">from</span> <span className="mod">moviepy.editor</span> <span className="kw">import</span> <span className="punct">*</span></>],
            [],
            [<><span className="fn">clip</span> <span className="punct">=</span> <span className="fn">VideoFileClip</span><span className="punct">(</span><span className="str">"input_4k.mp4"</span><span className="punct">)</span></>],
            [<><span className="fn">cut</span>  <span className="punct">=</span> <span className="fn">clip</span><span className="punct">.</span><span className="fn">subclip</span><span className="punct">(</span><span className="num">0</span><span className="punct">,</span> <span className="num">30</span><span className="punct">)</span></>],
            [<><span className="fn">cut</span><span className="punct">.</span><span className="fn">write_videofile</span><span className="punct">(</span><span className="str">"out.mp4"</span><span className="punct">,</span> <span className="fn">fps</span><span className="punct">=</span><span className="num">24</span><span className="punct">,</span> <span className="fn">preset</span><span className="punct">=</span><span className="str">"fast"</span><span className="punct">)</span></>],
            [<span className="com"># 自动批量、自动出片</span>],
          ]}
          runLog={[
            <>MoviePy - <b>Writing video out.mp4</b></>,
            <>Frame: 880/1380 · fps 18.4 · <b>audio ok</b></>,
          ]}
          progressMeta={<>880/1380 frames · 18.4 fps</>}
        />
      );
    }
    return (
      <CodeEditorComponent
        {...base}
        kickerL="脚本党" kickerR="Python · API"
        stepLabel="STEP 06 / 08" toolName="ffmpeg-python"
        statusText="RUNNING" stepNumber="06 / 08" subtitle="FFmpeg 的 Python 绑定"
        filename="encode.py"
        tabs={["requirements.txt"]}
        codeLines={[
          [<span className="com"># ffmpeg-python · 给 FFmpeg 套上编程接口</span>],
          [<><span className="kw">import</span> <span className="mod">ffmpeg</span></>],
          [],
          [<><span className="fn">stream</span> <span className="punct">=</span> <span className="fn">ffmpeg</span><span className="punct">.</span><span className="fn">input</span><span className="punct">(</span><span className="str">"input.mov"</span><span className="punct">)</span></>],
          [<><span className="fn">out</span> <span className="punct">=</span> <span className="fn">ffmpeg</span><span className="punct">.</span><span className="fn">output</span><span className="punct">(</span><span className="fn">stream</span><span className="punct">,</span> <span className="str">"out.mp4"</span><span className="punct">,</span> <span className="fn">vcodec</span><span className="punct">=</span><span className="str">"libx264"</span><span className="punct">,</span> <span className="fn">crf</span><span className="punct">=</span><span className="num">18</span><span className="punct">)</span></>],
          [<><span className="fn">ffmpeg</span><span className="punct">.</span><span className="fn">run</span><span className="punct">(</span><span className="fn">out</span><span className="punct">,</span> <span className="fn">overwrite_output</span><span className="punct">=</span><span className="kw">True</span><span className="punct">)</span></>],
        ]}
        runLog={[
          <>ffmpeg version 6.0 · libx264 preset slow</>,
          <>Output #0 mp4 · <b>encoding started</b></>,
          <>frame= 421 fps= 30 q=24.0 size= 7104kB</>,
        ]}
        progressMeta={<>421/1380 frames · 30 fps</>}
      />
    );
  }

  if (id === "s4-transcribe") {
    if (activeIndex === 0) {
      return (
        <TerminalComponent
          {...base}
          kickerL="本地转写" kickerR="模型加载 + 转写"
          stepLabel="STEP 07 / 08" toolName="whisper.cpp"
          statusText="TRANSCRIBING" stepNumber="07 / 08" subtitle="超轻量 · 本地跑"
          title="whisper.cpp — zsh — 88×24"
          path="~/models"
          command={'./main -m models/ggml-base.bin -f input.wav --language zh --threads 4'}
          outputLines={[
            <>whisper_init: <b>loading model</b> from models/ggml-base.bin</>,
            <>whisper_model_load: <em>model size = 142 MB</em></>,
            <>whisper_print_timings: <em>load time = 312 ms</em></>,
            <>main: <b>processing</b> input.wav (48000 Hz, mono, 120s)</>,
            <>whisper_full: <em>start transcribe</em></>,
          ]}
          progressBlock={<><b>[transcribe]</b> Segment 18 / 32 · <em>decoding…</em></>}
          progressMeta={<>time=<b>00:01:42</b> · speed=<b>1.4x</b> · lang=<b>zh</b></>}
        />
      );
    }
    return (
      <ChatInterface
        {...base}
        kickerL="本地转写" kickerR="高精度 Whisper"
        stepLabel="STEP 07 / 08" toolName="Whisper"
        statusText="CHATTING" stepNumber="07 / 08" subtitle="高精度 · 一句话开字幕"
        botName="AI 助手 · Whisper"
        prompt="帮我把这段视频转写成中文字幕"
        replyHead="✅ 已生成字幕"
        replyLines={[
          <>今天这套剪辑必装八件套</>,
          <>从下载、裁切、脚本、转写</>,
          <>到出片剪辑台一站打通</>,
        ]}
      />
    );
  }

  if (id === "s5-edit") {
    if (activeIndex === 0) {
      return (
        <GuiTimelineComponent
          {...base}
          kickerL="专业剪辑台" kickerR="多轨时间轴"
          stepLabel="STEP 08 / 08" toolName="Shotcut"
          statusText="EDITING" stepNumber="08 / 08" subtitle="轨道分层 · 专业感拉满"
          file="project_v1.mlt"
          previewGradient="linear-gradient(135deg,#0a0d12 0%,#0e1820 40%,#1a2030 75%,#2a1a14 100%)"
          inTime="00:00:00.000" outTime="00:01:30.000" duration="1m 30s" codec="H.264 / AAC"
          selectedLabel="CLIP · 12.0s"
          exportBtn="导出成片"
          exportMeta="multi-track · 1080p · 24fps"
          multiTrack
        />
      );
    }
    return (
      <IntroCard {...base}
        stepLabel="STEP 08 / 08" toolName="时间线"
        statusText="EXPORT" stepNumber="08 / 08" subtitle="专业感立刻就出来了"
        bigText="时间线一拉就专业"
        sub="多轨分层、转场、导出，一条流水线搞定" />
    );
  }

  if (id === "s6-summary") {
    return (
      <SummaryComponent
        {...base}
        kickerL="八件套 · 全本地免费" kickerR="一站打通"
        stepLabel="STEP 08 / 08" toolName="SUMMARY"
        statusText="READY" stepNumber="08 / 08" subtitle="不必再为软件砸一分钱"
        bigTitle="8 套全开源免费"
        highlight="本地跑 · 全免费"
        items={[
          { label: "01", title: "yt-dlp", color: "#FF5A1F" },
          { label: "02", title: "FFmpeg", color: "#FFC400" },
          { label: "03", title: "lossless-cut", color: "#5AB0FF" },
          { label: "04", title: "moviepy", color: "#FF5A1F" },
          { label: "05", title: "ffmpeg-python", color: "#FFC400" },
          { label: "06", title: "whisper.cpp", color: "#5AB0FF" },
          { label: "07", title: "Whisper", color: "#FF5A1F" },
          { label: "08", title: "Shotcut", color: "#FFC400" },
        ]}
      />
    );
  }

  // fallback
  return <IntroCard {...base} bigText={scene.title} sub={scene.subtitle} />;
};

const StructureScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  // 截图类场景保留原截图组件（有真实素材时优先）
  if (scene.type === "screenshot" && scene.src) return <ScreenshotStructureScene scene={scene} />;
  // 其他结构场景统一走组件化真实场景（按 scene.id 路由）
  if (scene.kind === "structure") return <ToolScene scene={scene} />;
  // 兼容旧 layoutVariant 路由（用户手动指定空间/设备/星座等）
  if (scene.layoutVariant === "spatial") return <SpatialStructureScene scene={scene} />;
  if (scene.layoutVariant === "device") return <DeviceStructureScene scene={scene} />;
  if (scene.layoutVariant === "constellation") return <ConstellationStructureScene scene={scene} />;
  if (scene.layoutVariant === "prompt") return <PromptStructureScene scene={scene} />;
  if (scene.layoutVariant === "showcase") return <ShowcaseStructureScene scene={scene} />;
  if (scene.layoutVariant === "terminal") return <TerminalStructureScene scene={scene} />;
  if (scene.layoutVariant === "compare") return <CompareStructureScene scene={scene} />;
  if (scene.layoutVariant === "timeline") return <TimelineStructureScene scene={scene} />;
  if (scene.layoutVariant === "steps") return <StepsStructureScene scene={scene} />;
  if (scene.layoutVariant === "metrics") return <MetricsStructureScene scene={scene} />;
  if (scene.layoutVariant === "canvas") return <CanvasStructureScene scene={scene} />;
  return <FocusStructureScene scene={scene} />;
};

const WarningScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const cards = scene.cards ?? [];
  const cueFrames = getCueFrames(scene, cards.length);
  const activeIndex = getActiveCueIndex(frame, cueFrames);
  const boardEnter = clampInterpolate(frame, [6, 24], [0, 1]);

  return (
    <div className="scene sceneChecklist">
      <KineticHeader scene={scene} kicker="RISK CHECK" />
      <div className="checklistBoard" style={{ opacity: boardEnter, translate: `0 ${(1 - boardEnter) * 30}px` }}>
        <div className="checklistTop"><span>交付前检查</span><strong>0{Math.min(cards.length, activeIndex + 1)} / 0{cards.length}</strong></div>
        <div className="checklistRows">
          {cards.map((card, index) => {
            const cue = cueFrames[index];
            const nextCue = cueFrames[index + 1] ?? scene.durationFrames;
            const progress = clampInterpolate(frame, [cue, Math.max(cue + 1, nextCue - 5)], [0, 1], Easing.linear);
            const active = index === activeIndex;
            const reached = frame >= cue;
            const complete = frame >= nextCue - 5;
            const reveal = clampInterpolate(frame, [cue, cue + 10], [0, 1]);
            return (
              <div
                className={`checklistRow${active ? " isActive" : ""}${complete ? " isComplete" : ""}${reached ? " isReached" : ""}`}
                key={card.label}
                style={{
                  opacity: reveal,
                  translate: `${(1 - reveal) * -48}px 0`,
                }}
              >
                <span className="checklistIndex">{card.label}</span>
                <div><h2>{card.title}</h2><p>{card.subtitle}</p></div>
                <strong>{complete ? "✓" : active ? "!" : "·"}</strong>
                <i style={{ scale: `${active ? progress : complete ? 1 : 0} 1` }} />
              </div>
            );
          })}
        </div>
        <div className="checklistStatus"><i /><span>{activeIndex === cards.length - 1 ? "最后一项确认中" : "风险正在逐项关闭"}</span><b>{Math.round(((activeIndex + 1) / Math.max(1, cards.length)) * 100)}%</b></div>
      </div>
    </div>
  );
};

const QuoteScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const reveal = clampInterpolate(frame, [0, 22], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const sweep = clampInterpolate(frame, [14, 42], [0, 1]);
  return (
    <div className="scene sceneQuote">
      <div className="quoteKicker" style={{ opacity: reveal }}><span /> CORE INSIGHT</div>
      <blockquote style={{ opacity: reveal, translate: `0 ${(1 - reveal) * 38}px` }}>{scene.title}</blockquote>
      <p style={{ opacity: sweep }}>{scene.subtitle}</p>
      <div className="quoteRule"><i style={{ scale: `${sweep} 1` }} /></div>
    </div>
  );
};

const CommentScene: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const keywordCue = scene.cueFrames?.[1] ?? 90;
  const titleEnter = clampInterpolate(frame, [0, 18], [0, 1]);
  const subtitleEnter = clampInterpolate(frame, [10, 28], [0, 1]);
  const keywordEnter = clampInterpolate(frame, [keywordCue, keywordCue + 20], [0, 1], Easing.bezier(0.16, 1, 0.3, 1));
  const keywordWipe = clampInterpolate(frame, [keywordCue + 4, keywordCue + 30], [0, 1]);
  const offerEnter = clampInterpolate(frame, [keywordCue + 22, keywordCue + 46], [0, 1]);

  return (
    <div className="scene">
      <div className="commentBox">
        <div className="commentKicker" style={{ opacity: titleEnter }}>YOUR NEXT STEP</div>
        <h1 style={{ opacity: titleEnter, translate: `0 ${(1 - titleEnter) * 34}px` }}>{scene.title}</h1>
        <p style={{ opacity: subtitleEnter, translate: `0 ${(1 - subtitleEnter) * 24}px` }}>{scene.subtitle}</p>
        <div className="keyword" style={{ opacity: keywordEnter, translate: `${(1 - keywordEnter) * 52}px 0` }}>
          <span>评论区扣</span><strong>「{scene.keyword}」</strong>
          <i style={{ scale: `${keywordWipe} 1` }} />
        </div>
        <div className="offer" style={{ opacity: offerEnter, translate: `0 ${(1 - offerEnter) * 32}px` }}>{scene.offer}</div>
      </div>
    </div>
  );
};

const OutroScene: React.FC<{ scene: Scene }> = ({ scene }) => (
  <AbsoluteFill className="outroScene">
    {scene.src ? <Video src={staticFile(scene.src)} muted volume={0} className="outroVideo" /> : null}
    {scene.audioSrc ? <Audio src={staticFile(scene.audioSrc)} /> : null}
  </AbsoluteFill>
);

const SceneTransition: React.FC<{ children: React.ReactNode; preset: TransitionPreset }> = ({ children, preset }) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 16], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const clipPath = preset === "slide-up" || preset === "card-expand"
    ? `inset(${(1 - enter) * 100}% 0 0 0)`
    : preset === "mask-wipe"
      ? `polygon(0 0, ${enter * 115}% 0, ${Math.max(0, enter * 115 - 15)}% 100%, 0 100%)`
      : preset === "fade" || preset === "zoom-through"
        ? "inset(0)"
        : `inset(0 ${(1 - enter) * 100}% 0 0)`;
  const translate = preset === "slide-left"
    ? `${(1 - enter) * 72}px 0`
    : preset === "slide-up"
      ? `0 ${(1 - enter) * 56}px`
      : "0 0";
  const scale = preset === "zoom-through" ? 0.94 + enter * 0.06 : preset === "card-expand" ? 0.97 + enter * 0.03 : 1;
  const opacity = preset === "fade" || preset === "zoom-through" ? enter : 1;
  const edgePosition = preset === "slide-up" || preset === "card-expand"
    ? { top: `${enter * 100}%`, left: 0, right: 0, height: 3 }
    : { left: `${enter * 100}%`, top: 0, bottom: 0, width: 3 };
  return (
    <AbsoluteFill style={{ clipPath, translate, scale, opacity }} data-transition-preset={preset}>
      {children}
      {frame < 18 && preset !== "fade" && preset !== "zoom-through"
        ? <div className="transitionEdge" style={{ ...edgePosition, opacity: 1 - enter }} />
        : null}
    </AbsoluteFill>
  );
};

const SceneRenderer: React.FC<{ scene: Scene; avatar?: { src: string; durationFrames?: number }; brand?: { name: string; tag: string } }> = ({ scene, avatar, brand }) => {
  if (scene.kind === "outro") return <OutroScene scene={scene} />;
  if (scene.kind === "comment") return <CommentScene scene={scene} />;
  if (scene.type === "quote") return <QuoteScene scene={scene} />;
  if (scene.kind === "warning") return <WarningScene scene={scene} />;
  if (scene.kind === "structure") return <StructureScene scene={scene} />;
  return <HookScene scene={scene} avatar={avatar} brand={brand} />;
};

const SceneSfxTrack: React.FC<{ scene: Scene }> = ({ scene }) => (
  <>
    {(scene.sfx ?? []).map((cue, index) => {
      const asset = sfxCatalog[cue.id];
      const eventFrame = getSfxEventFrame(scene, cue);
      const startFrame = Math.max(scene.kind === "hook" ? 1 : 0, eventFrame - asset.leadInFrames);
      const durationInFrames = Math.min(asset.maxPlaybackFrames, scene.durationFrames - startFrame);

      return (
        <Sequence key={`${cue.id}-${cue.event}-${cue.itemIndex ?? "auto"}-${index}`} from={startFrame} durationInFrames={durationInFrames}>
          <Audio src={staticFile(asset.src)} volume={1} />
        </Sequence>
      );
    })}
  </>
);

export const DynamicAvatarTemplate: React.FC<TemplateProps> = ({ coverDurationFrames = 1, avatar, audio, scenes, captions = [], layoutSeed = "default", brand }) => {
  const frame = useCurrentFrame();
  const isCover = frame < coverDurationFrames;
  let from = 0;
  const bodyDuration = scenes
    .filter((scene) => scene.kind !== "outro")
    .reduce((sum, scene) => sum + scene.durationFrames, 0);
  // New content gets a new stable layout plan even when a task reuses layoutSeed.
  const contentSeed = getContentLayoutSeed(layoutSeed, scenes);
  const resolvedScenes = resolveSceneMotion(resolveStructureLayouts(scenes, contentSeed), contentSeed);

  return (
    <AbsoluteFill className={isCover ? "root isCover" : "root"}>
      <Background />
      {audio ? (
        <Sequence from={coverDurationFrames} durationInFrames={bodyDuration - coverDurationFrames}>
          <Audio src={staticFile(audio.src)} />
        </Sequence>
      ) : null}
      {resolvedScenes.map((scene, index) => {
        const start = from;
        from += scene.durationFrames;

        return (
          <Sequence key={`${scene.kind}-${index}`} from={start} durationInFrames={scene.durationFrames}>
            {index === 0 ? (
              <SceneRenderer scene={scene} avatar={avatar} brand={brand} />
            ) : (
              <SceneTransition preset={scene.transitionPreset ?? "line-wipe"}>
                <SceneRenderer scene={scene} avatar={avatar} brand={brand} />
              </SceneTransition>
            )}
            <SceneSfxTrack scene={scene} />
          </Sequence>
        );
      })}
      <Sequence from={coverDurationFrames} durationInFrames={bodyDuration - coverDurationFrames}>
        <Avatar src={avatar.src} durationFrames={avatar.durationFrames} />
      </Sequence>
      <CaptionTimeline captions={captions} coverDuration={coverDurationFrames} />
      <BrandWatermark brand={brand} />
    </AbsoluteFill>
  );
};

// ============================================================
// 组件库演示 Composition（ComponentLibraryDemo）
// 展示 20 个可复用组件的动态效果（4 v3 + 8 v4 + 4 v5 + 4 v6），
// 供渲染样张 / 未来组件开发自测。每段 DEMO_DUR 帧。
// ============================================================
const DEMO_DUR = 90;
const COVER_DUR = 90;
const OUTRO_DUR = 120;

// 首帧封面（v15-03 技能墙版）：tag pill + 大标题 + 2×4 技能卡 + 底部收益条（无 CTA），配玻璃背景 + 右下头像
const coverCards = [
  { n: "1", label: "素材获取", tool: "yt-dlp", grad: "linear-gradient(135deg,#FF5A1F,#FF7A33)", fg: "#fff", brd: "rgba(255,122,51,0.55)" },
  { n: "2", label: "处理裁切", tool: "FFmpeg / lossless-cut", grad: "linear-gradient(135deg,#FFC400,#FFE08A)", fg: "#0B0E13", brd: "rgba(255,196,0,0.5)" },
  { n: "3", label: "脚本自动化", tool: "moviepy / ffmpeg-python", grad: "linear-gradient(135deg,#5AB0FF,#9CC9FF)", fg: "#0B0E13", brd: "rgba(90,176,255,0.5)" },
  { n: "4", label: "字幕转写", tool: "Whisper 本地转写", grad: "linear-gradient(135deg,#FF5A1F,#FFC400)", fg: "#fff", brd: "rgba(255,122,51,0.55)" },
];
const DemoCover: React.FC = () => {
  const frame = useCurrentFrame();
  // f=0 全部完整可见（不淡入任何子元素，避免首帧空白 bug）
  return (
    <div className="scene sceneHook">
      <div className="coverLayout" style={{ padding: "80px 70px 60px", alignItems: "center" }}>
        <div className="coverMeta">
          <strong>WORKBUDDY · 剪辑全家桶</strong>
        </div>
        <div className="coverTitleBlock" style={{ marginTop: 56 }}>
          <h1>
            <span className="l1">AI 剪辑</span>
            <span className="l2">8 件套</span>
          </h1>
        </div>
        <div style={{ marginTop: 72, width: "100%", display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 22 }}>
          {coverCards.map((card) => (
            <div key={card.n} style={{ background: "rgba(255,255,255,0.05)", border: `1.5px solid ${card.brd}`, borderRadius: 22, padding: "30px 26px" }}>
              <div style={{ width: 60, height: 60, borderRadius: 16, background: card.grad, display: "flex", alignItems: "center", justifyContent: "center", color: card.fg, fontSize: 32, fontWeight: 950, marginBottom: 16 }}>{card.n}</div>
              <div style={{ color: "#fff", fontSize: 36, fontWeight: 900 }}>{card.label}</div>
              <div style={{ color: card.brd === "rgba(255,196,0,0.5)" ? "#FFC400" : card.brd === "rgba(90,176,255,0.5)" ? "#9CC9FF" : "#FFB877", fontSize: 27, fontWeight: 700, marginTop: 6 }}>{card.tool}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: "auto", alignSelf: "flex-start", marginLeft: 70, background: "rgba(16,20,27,0.55)", border: "1px solid rgba(255,90,31,0.35)", borderRadius: 999, padding: "16px 42px" }}>
          <span style={{ color: "rgba(255,255,255,0.72)", fontSize: 29, fontWeight: 600 }}>从下载到出片 · 一条龙全免费</span>
        </div>
      </div>
    </div>
  );
};

// 片尾（E3 玻璃风格 · 贴模板 4 locked-outro.mp4 内容结构）：中央你的头像 + 关注标题 + 副标题 + 收益
const DemoOutro: React.FC<{ durationFrames?: number }> = ({ durationFrames }) => {
  const frame = useCurrentFrame();
  const outroDur = durationFrames ?? OUTRO_DUR;
  const titleIn = clampInterpolate(frame, [0, 16], [0, 1]);
  const avatarIn = clampInterpolate(frame, [6, 26], [0, 1]);
  const subIn = clampInterpolate(frame, [20, 36], [0, 1]);
  const barIn = clampInterpolate(frame, [30, 46], [0, 1]);
  return (
    <div className="scene sceneHook">
      <div className="coverLayout" style={{ padding: "90px 70px 50px", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, width: "100%" }}>
          <div style={{ flex: 1, height: 2, background: "linear-gradient(90deg, transparent, rgba(255,90,31,0.7))" }} />
          <div style={{ color: "#FFB877", fontSize: 26, letterSpacing: 8, fontWeight: 700 }}>YOUR CHANNEL · 你的频道</div>
          <div style={{ flex: 1, height: 2, background: "linear-gradient(270deg, transparent, rgba(255,90,31,0.7))" }} />
        </div>
        <h1 style={{ marginTop: 50, color: "#fff", fontSize: 120, fontWeight: 950, lineHeight: 1.08, textAlign: "center", letterSpacing: 6, textShadow: "0 0 60px rgba(255,90,31,0.45)", opacity: titleIn }}>
          关注 <span style={{ color: "#FFC400", textShadow: "0 0 50px rgba(255,200,40,0.5)" }}>你的名字</span>
        </h1>
        <div style={{ marginTop: 44, width: 480, height: 480, borderRadius: "50%", border: "7px solid #fff", overflow: "hidden", boxShadow: "0 0 110px rgba(255,90,31,0.5), 0 30px 80px rgba(0,0,0,0.55)", opacity: avatarIn, transform: `scale(${0.88 + 0.12 * avatarIn})` }}>
          <Loop durationInFrames={outroDur}>
            <OffthreadVideo
              src={staticFile(DEFAULT_AVATAR_SRC)}
              muted
              volume={0}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </Loop>
        </div>
        <div style={{ marginTop: 44, textAlign: "center", opacity: subIn }}>
          <div style={{ color: "rgba(255,255,255,0.85)", fontSize: 34, fontWeight: 700, letterSpacing: 3 }}>学习更多 AI 知识</div>
          <div style={{ color: "rgba(255,255,255,0.45)", fontSize: 27, fontWeight: 600, marginTop: 16 }}>AI 工具 · 提效技巧 · 实战案例</div>
        </div>
        <div style={{ marginTop: 40, background: "rgba(16,20,27,0.55)", border: "1px solid rgba(255,90,31,0.35)", borderRadius: 999, padding: "15px 40px", opacity: barIn }}>
          <span style={{ color: "rgba(255,255,255,0.72)", fontSize: 28, fontWeight: 600 }}>全本地 · 免费 · 开源可查</span>
        </div>
      </div>
    </div>
  );
};

const demoSce = (component: string, props: Record<string, unknown>): Scene => ({
  id: "demo-" + component,
  kind: "structure",
  type: "structure",
  title: "",
  subtitle: "",
  durationFrames: DEMO_DUR,
  caption: "",
  cards: [],
  component,
  props,
} as Scene);

export const ComponentLibraryDemo: React.FC = () => (
  <AbsoluteFill>
    <div className="libDemoBg" />
    <div className="libDemoGrid" />
    <Sequence durationInFrames={1800 + COVER_DUR}>
      <Avatar src={DEFAULT_AVATAR_SRC} durationFrames={515} />
    </Sequence>
    <Sequence durationInFrames={COVER_DUR}>
      <DemoCover />
    </Sequence>
    <Sequence from={COVER_DUR} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("browser", {
          kickerL: "网页演示", kickerR: "打开即用",
          stepLabel: "STEP 01 / 20", toolName: "Browser",
          statusText: "LOADING", stepNumber: "01 / 20", subtitle: "插件类视频主画面",
          url: "https://workbuddy.link/tools/8skills",
          pageTitle: "8 套必装技能 · 全本地免费",
          pageSub: "下载即用 · 无需注册 · 开源可查",
          blocks: [
            { kind: "chip", text: "素材获取 · yt-dlp", accent: "#FF5A1F" },
            { kind: "chip", text: "处理裁切 · FFmpeg / lossless-cut", accent: "#FFC400" },
            { kind: "chip", text: "脚本自动化 · moviepy / ffmpeg-python", accent: "#5AB0FF" },
            { kind: "title", text: "一键拿到全部工具" },
            { kind: "text", text: "网址打开即是工具包，不用翻遍全网找资源。" },
          ],
          foot: "workbuddy.link/tools",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("steps", {
          kickerL: "安装步骤", kickerR: "三步搞定",
          stepLabel: "STEP 02 / 20", toolName: "Steps",
          statusText: "INSTALLING", stepNumber: "02 / 20", subtitle: "教程类视频主画面",
          title: "装好它只需三步",
          steps: [
            { title: "下载工具包", desc: "打开网址，一键下载压缩包" },
            { title: "解压到本地", desc: "拖进文件夹，免安装绿色版" },
            { title: "双击启动", desc: "命令行 / 图形界面都能跑" },
          ],
          foot: "全程无需注册 · 无需付费",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 2} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("compare", {
          kickerL: "新旧对比", kickerR: "差距一眼看出",
          stepLabel: "STEP 03 / 20", toolName: "Compare",
          statusText: "COMPARING", stepNumber: "03 / 20", subtitle: "种草类视频主画面",
          leftTitle: "以前的做法",
          leftRows: ["到处找资源、找软件", "手动一帧帧裁剪", "重复劳动 3 小时起"],
          rightTitle: "现在的做法",
          rightRows: ["八件套一键到手", "FFmpeg 秒级处理", "一条脚本自动出片"],
          vsLabel: "VS",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 3} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("stats", {
          kickerL: "数据面板", kickerR: "结果说话",
          stepLabel: "STEP 04 / 20", toolName: "Stats",
          statusText: "LIVE", stepNumber: "04 / 20", subtitle: "结果类视频收尾",
          title: "一套流程跑下来",
          stats: [
            { value: 3, suffix: "小时", label: "每期视频省下的时间", color: "#FF5A1F" },
            { value: 8, suffix: "款", label: "免费开源工具", color: "#FFC400" },
            { value: 100, suffix: "%", label: "本地运行 数据不外泄", color: "#5AB0FF" },
            { value: 0, suffix: "元", label: "软件总花费", color: "#28c840" },
          ],
          foot: "评论区打「工具包」，我把清单发你",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 4} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("phone", {
          kickerL: "手机端", kickerR: "随身可用",
          stepLabel: "STEP 05 / 20", toolName: "Phone",
          statusText: "BROWSING", stepNumber: "05 / 20", subtitle: "移动端插件演示",
          appName: "剪辑工具包",
          appSub: "8 套技能 · 手机也能管理",
          items: [
            { title: "素材获取", desc: "yt-dlp 一键拉取", badge: "yt-dlp" },
            { title: "处理裁切", desc: "FFmpeg 秒级转码", badge: "FFmpeg" },
            { title: "脚本自动化", desc: "批量跑通流水线", badge: "moviepy" },
            { title: "本地转写", desc: "离线生成字幕", badge: "Whisper" },
            { title: "多轨剪辑", desc: "轨道分层导出", badge: "Shotcut" },
          ],
          tabBar: ["工具", "教程", "我的"],
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 5} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("list", {
          kickerL: "清单", kickerR: "逐项核对",
          stepLabel: "STEP 06 / 20", toolName: "List",
          statusText: "CHECKING", stepNumber: "06 / 20", subtitle: "要点罗列类内容",
          title: "上手前先看这份清单",
          items: [
            { title: "素材要不要转码？", desc: "4K 原片建议先压 1080p" },
            { title: "字幕谁来生成？", desc: "Whisper 本地转写即可" },
            { title: "导出什么格式？", desc: "平台首选 H.264 + AAC" },
            { title: "素材存在哪里？", desc: "按项目分文件夹管理" },
          ],
          foot: "核对完这 4 项，流程基本不会卡",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 6} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("pipeline", {
          kickerL: "流程管道", kickerR: "一站打通",
          stepLabel: "STEP 07 / 20", toolName: "Pipeline",
          statusText: "RUNNING", stepNumber: "07 / 20", subtitle: "数据流/链路类内容",
          title: "一条流水线跑完剪辑",
          nodes: [
            { title: "素材获取", desc: "yt-dlp" },
            { title: "处理裁切", desc: "FFmpeg" },
            { title: "脚本自动化", desc: "moviepy" },
            { title: "转写字幕", desc: "Whisper" },
            { title: "多轨剪辑", desc: "Shotcut" },
            { title: "导出成片", desc: "H.264" },
          ],
          flow: "6 个环节，一条命令跑到底",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 7} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("filetree", {
          kickerL: "目录结构", kickerR: "一目了然",
          stepLabel: "STEP 08 / 20", toolName: "FileTree",
          statusText: "NAVIGATING", stepNumber: "08 / 20", subtitle: "项目结构类内容",
          title: "工具包目录结构",
          tree: [
            { name: "workbuddy-tools/", type: "dir", level: 0 },
            { name: "bin/", type: "dir", level: 1 },
            { name: "scripts/", type: "dir", level: 1 },
            { name: "tools/", type: "dir", level: 1 },
            { name: "README.md", type: "file", level: 1, active: true },
          ],
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 8} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("form", {
          kickerL: "配置表单", kickerR: "逐项设置",
          stepLabel: "STEP 09 / 20", toolName: "Form",
          statusText: "CONFIGURING", stepNumber: "09 / 20", subtitle: "参数设置类内容",
          title: "导出设置",
          fields: [
            { label: "分辨率", value: "1920 × 1080", kind: "select" },
            { label: "帧率", value: "30 fps", kind: "select" },
            { label: "编码", value: "H.264", kind: "select" },
            { label: "硬件加速", value: "", kind: "toggle" },
            { label: "输出目录", value: "~/Videos/out" },
          ],
          saveText: "开始导出",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 9} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("chart", {
          kickerL: "趋势图表", kickerR: "数据说话",
          stepLabel: "STEP 10 / 20", toolName: "Chart",
          statusText: "LIVE", stepNumber: "10 / 20", subtitle: "增长曲线类内容",
          title: "效率提升曲线",
          points: [20, 35, 55, 70, 88, 100],
          labels: ["第1天", "第2天", "第3天", "第4天", "第5天", "第6天"],
          unit: "%",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 10} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("wall", {
          kickerL: "卡片墙", kickerR: "全家桶一览",
          stepLabel: "STEP 11 / 20", toolName: "Wall",
          statusText: "SHOWCASE", stepNumber: "11 / 20", subtitle: "合集/灵感类内容",
          title: "八件套全家桶",
          cards: [
            { title: "yt-dlp", desc: "全网素材一键拉取", color: "#FF5A1F" },
            { title: "FFmpeg", desc: "转码裁切瑞士军刀", color: "#FFC400" },
            { title: "lossless-cut", desc: "不转码秒裁", color: "#5AB0FF" },
            { title: "moviepy", desc: "剪辑写成 Python", color: "#FF5A1F" },
            { title: "Whisper", desc: "本地高精度转写", color: "#FFC400" },
            { title: "Shotcut", desc: "多轨专业剪辑台", color: "#5AB0FF" },
          ],
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 11} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("timeline", {
          kickerL: "时间线", kickerR: "版本历程",
          stepLabel: "STEP 12 / 20", toolName: "Timeline",
          statusText: "TRACKING", stepNumber: "12 / 20", subtitle: "版本/历程类内容",
          title: "30 分钟出片时间线",
          events: [
            { time: "00:00", title: "素材下载", desc: "yt-dlp 拉片" },
            { time: "05:00", title: "处理裁切", desc: "FFmpeg 转码" },
            { time: "10:00", title: "脚本自动化", desc: "moviepy 批量" },
            { time: "18:00", title: "转写字幕", desc: "Whisper 本地" },
            { time: "24:00", title: "多轨剪辑", desc: "Shotcut 合成" },
            { time: "30:00", title: "导出成片", desc: "H.264 交付" },
          ],
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 12} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("price", {
          kickerL: "套餐价格", kickerR: "选你合适的",
          stepLabel: "STEP 13 / 20", toolName: "Price",
          statusText: "PRICING", stepNumber: "13 / 20", subtitle: "订阅/付费类内容",
          title: "WorkBuddy 三档订阅",
          plans: [
            { name: "免费版", price: "¥0", suffix: "/月", features: ["8 件套基础工具", "社区文档", "本地运行"], cta: "立即开始" },
            { name: "专业版", price: "¥239", suffix: "/年", highlight: true, features: ["全部 18 组件库", "AI 出片工作流", "WorkBuddy 全 桌面", "优先支持"], cta: "选专业版" },
            { name: "团队版", price: "¥998", suffix: "/年", features: ["专业版所有权益", "5 人协作", "私有部署", "定制开发"], cta: "咨询团队版" },
          ],
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 13} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("rating", {
          kickerL: "测评打分", kickerR: "六维雷达",
          stepLabel: "STEP 14 / 20", toolName: "Rating",
          statusText: "SCORING", stepNumber: "14 / 20", subtitle: "工具测评/打分",
          toolName: "WorkBuddy",
          totalScore: 9.4,
          dimensions: [
            { name: "易上手", score: 9.5 },
            { name: "性价比", score: 9.8 },
            { name: "功能度", score: 9.0 },
            { name: "稳定性", score: 9.2 },
            { name: "扩展性", score: 9.5 },
            { name: "响应速度", score: 9.4 },
          ],
          conclusion: "综合 9.4 · 六维全部 9.0+ · 本地运行数据不外泄",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 14} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("search", {
          kickerL: "搜索筛选", kickerR: "精准定位",
          stepLabel: "STEP 15 / 20", toolName: "Search",
          statusText: "SEARCHING", stepNumber: "15 / 20", subtitle: "找工具/找资源类",
          query: "AI 视频剪辑工具包",
          filters: ["本地运行", "开源", "免费", "教程"],
          results: [
            { type: "工具", title: "WorkBuddy · 8 件套剪辑包", desc: "yt-dlp + FFmpeg + moviepy + Whisper 一次打包" },
            { type: "教程", title: "30 分钟出片时间线", desc: "从拉片到导出 6 步流水线" },
            { type: "工具", title: "本地 Whisper 转写插件", desc: "离线高精度字幕生成" },
            { type: "教程", title: "FFmpeg 命令速查手册", desc: "转码/裁切/合并 60+ 常用命令" },
          ],
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 15} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("download", {
          kickerL: "下载安装", kickerR: "一键搞定",
          stepLabel: "STEP 16 / 20", toolName: "Download",
          statusText: "DOWNLOADING", stepNumber: "16 / 20", subtitle: "资源下载/软件安装",
          fileName: "workbuddy-8skills-v1.0.zip",
          fileSize: "245.6 MiB",
          totalSteps: 5,
          currentStep: 3,
          speed: "8.42 MiB/s",
          steps: [
            { title: "下载压缩包", desc: "从云端拉取工具包" },
            { title: "校验完整性", desc: "SHA-256 验证" },
            { title: "解压到本地", desc: "拖进应用目录" },
            { title: "配置环境变量", desc: "PATH 自动追加" },
            { title: "启动 8 工具", desc: "一键运行所有脚本" },
          ],
          doneText: "✓ 安装完成 · 开始创作",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 16} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("skillsgrid", {
          kickerL: "技能墙", kickerR: "一屏看全",
          stepLabel: "STEP 17 / 20", toolName: "Skills",
          statusText: "SHOWCASE", stepNumber: "17 / 20", subtitle: "技能/插件合集类",
          title: "WorkBuddy 8 大技能全家桶",
          skills: [
            { icon: "📄", name: "xlsx 表格", desc: "读写 Excel", color: "#28c840" },
            { icon: "📕", name: "pdf 文档", desc: "解析 PDF", color: "#FF5A1F" },
            { icon: "🎬", name: "pptx 幻灯片", desc: "一键生成", color: "#5AB0FF" },
            { icon: "🌐", name: "agent-browser", desc: "浏览器自动化", color: "#FFC400" },
            { icon: "🎨", name: "视觉生成", desc: "海报封面", color: "#FF5A1F" },
            { icon: "🤖", name: "智能体协作", desc: "专家分诊", color: "#5AB0FF" },
            { icon: "📦", name: "技能打包", desc: "复用工作流", color: "#FFC400" },
            { icon: "⚡", name: "快捷指令", desc: "一键执行", color: "#28c840" },
          ],
          foot: "8 项能力一次打包 · 装完即用",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 17} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("table", {
          kickerL: "参数表格", kickerR: "一行看清",
          stepLabel: "STEP 18 / 20", toolName: "Table",
          statusText: "COMPARING", stepNumber: "18 / 20", subtitle: "参数/规格对比类",
          title: "8 件套横向对比",
          headers: ["工具", "类型", "费用", "平台"],
          rows: [
            ["yt-dlp", "命令行", "免费", "全平台"],
            ["FFmpeg", "命令行", "免费", "全平台"],
            ["lossless-cut", "GUI", "免费", "Win/Mac/Linux"],
            ["moviepy", "Python 库", "免费", "全平台"],
            ["whisper.cpp", "命令行", "免费", "Mac/Linux"],
            ["Shotcut", "GUI", "免费", "全平台"],
            ["ffmpeg-python", "Python 库", "免费", "全平台"],
          ],
          highlightRow: 2,
          foot: "全部开源免费 · 全平台可用",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 18} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("sidebar", {
          kickerL: "插件侧边栏", kickerR: "功能面板",
          stepLabel: "STEP 19 / 20", toolName: "Sidebar",
          statusText: "RUNNING", stepNumber: "19 / 20", subtitle: "侧边栏/面板类",
          brand: "better-sidebar",
          items: [
            { name: "概览", icon: "▦" },
            { name: "插件管理", icon: "▤" },
            { name: "内容面板", icon: "▣", active: true },
            { name: "设置", icon: "⚙" },
          ],
          panelHeading: "已启用 4 个插件",
          panelLines: [
            { title: "ModLens 数据透镜", desc: "页面数据实时洞察", badge: "运行中" },
            { title: "dsh-web-ui", desc: "网页 UI 增强", badge: "运行中" },
            { title: "DeepTide 深潮", desc: "深度内容提取", badge: "待更新" },
            { title: "dsh-genui", desc: "UI 自动生成", badge: "运行中" },
          ],
          foot: "better-sidebar · 生态全集成",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 19} durationInFrames={DEMO_DUR}>
      <ToolScene
        scene={demoSce("notify", {
          kickerL: "系统通知", kickerR: "实时反馈",
          stepLabel: "STEP 20 / 20", toolName: "Notify",
          statusText: "LIVE", stepNumber: "20 / 20", subtitle: "消息/反馈类内容",
          title: "运行反馈通知",
          notes: [
            { icon: "✓", title: "安装完成", desc: "workbuddy-8skills 已就绪", time: "刚刚", color: "#28c840" },
            { icon: "✎", title: "转写完成", desc: "字幕已生成 · 32 段", time: "2 分钟前", color: "#5AB0FF" },
            { icon: "↑", title: "更新可用", desc: "FFmpeg 6.1 已发布", time: "10 分钟前", color: "#FFC400" },
            { icon: "✓", title: "导出成片", desc: "body-52s.mp4 已渲染", time: "1 小时前", color: "#28c840" },
          ],
          foot: "全程本地运行 · 数据不出设备",
        })}
      />
    </Sequence>
    <Sequence from={COVER_DUR + DEMO_DUR * 20} durationInFrames={OUTRO_DUR}>
      <DemoOutro />
    </Sequence>
  </AbsoluteFill>
);

// ============================================================
// 20 秒成片样片 Composition（DemoSample20s）
// 时间轴：封面 3s → 4 段正文 ×3s → 片尾 5s = 600 帧 @30fps = 20.0s
// 音频：全程 BGM 铺底 + 段间转场音效 + 每段独立你的原声旁白
//        public/sample20s/{cover,b1,b2,b3,b5,outro}.wav（Qwen TTS 1.7B / profile YOUR_TTS_PROFILE）
// 画面：封面=技能墙版（f=0 全可见）· 正文=4 种组件各不同呈现 · 片尾=中央大头像
// ============================================================
const S20_COVER = 90;
const S20_BODY = 90;
const S20_OUTRO = 150;
const S20_BODY_COUNT = 4;

const s20Sce = (component: string, props: Record<string, unknown>): Scene => ({
  id: "s20-" + component,
  kind: "structure",
  type: "structure",
  title: "",
  subtitle: "",
  durationFrames: S20_BODY,
  caption: "",
  cards: [],
  component,
  props,
} as Scene);

const S20Voice: React.FC<{ file: string }> = ({ file }) => (
  <Audio src={staticFile(`sample20s/${file}.wav`)} />
);

// 终端段 / 代码段的 props 含 JSX 子节点（outputLines、codeLines、runLog）。
// 这类 JSX 必须写在「JSX 属性位置」才会被 tsc 解析成元素；若嵌套进函数调用的
// 实参对象（如 s20Sce("terminal", { outputLines: [<>...</>] })），`<` 会被当成
// 小于号，直接触发 TS1136 语法错误。故这两段单独包成组件。
const s20Base = (frame: number): ToolProps => ({
  frame,
  startFrame: 0,
  durationFrames: S20_BODY,
  kickerL: "",
  kickerR: "",
  stepLabel: "",
  toolName: "",
  statusText: "",
  stepNumber: "",
  subtitle: "",
});

const S20TerminalScene: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <TerminalComponent
      {...s20Base(frame)}
      kickerL="素材获取" kickerR="一条命令"
      stepLabel="STEP 01 / 04" toolName="yt-dlp"
      statusText="DOWNLOADING" stepNumber="01 / 04" subtitle="全网素材一键拉片"
      title="yt-dlp — zsh — 88×24"
      path="~/downloads"
      command={'yt-dlp -f "best[height<=1080]" https://youtu.be/d8M_fqL9AJo'}
      outputLines={[
        <>[yt-dlp] <b>Extracting URL</b>: https://youtu.be/d8M_fqL9AJo</>,
        <>[yt-dlp] <b>Downloading</b> webpage / m3u8 information</>,
        <>[yt-dlp] <b>Merging</b> formats into mp4</>,
      ]}
      progressBlock={<><b>[download]</b> Destination: <em>你的频道 · 剪辑八件套.mp4</em></>}
      progressMeta={<>of <b>~245.6MiB</b> at <b>8.42MiB/s</b> ETA <b>00:32</b></>}
    />
  );
};

const S20CodeScene: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <CodeEditorComponent
      {...s20Base(frame)}
      kickerL="脚本自动化" kickerR="Python 实操"
      stepLabel="STEP 02 / 04" toolName="moviepy"
      statusText="RUNNING" stepNumber="02 / 04" subtitle="剪辑写成 Python"
      filename="cut_clip.py"
      tabs={["requirements.txt"]}
      codeLines={[
        [<span className="com"># moviepy · 30 秒裁切，一键出片</span>],
        [<><span className="kw">from</span> <span className="mod">moviepy.editor</span> <span className="kw">import</span> <span className="punct">*</span></>],
        [],
        [<><span className="fn">clip</span> <span className="punct">=</span> <span className="fn">VideoFileClip</span><span className="punct">(</span><span className="str">"input.mp4"</span><span className="punct">)</span></>],
        [<><span className="fn">cut</span>  <span className="punct">=</span> <span className="fn">clip</span><span className="punct">.</span><span className="fn">subclip</span><span className="punct">(</span><span className="num">0</span><span className="punct">,</span> <span className="num">30</span><span className="punct">)</span></>],
        [<><span className="fn">cut</span><span className="punct">.</span><span className="fn">write_videofile</span><span className="punct">(</span><span className="str">"out.mp4"</span><span className="punct">,</span> <span className="fn">fps</span><span className="punct">=</span><span className="num">30</span><span className="punct">)</span></>],
      ]}
      runLog={[
        <>MoviePy - <b>Writing video out.mp4</b></>,
        <>Frame: 880/900 · fps 18.4 · <b>audio ok</b></>,
      ]}
      progressMeta={<>880/900 frames · 18.4 fps</>}
    />
  );
};

// 段间转场音效（取自 sfx-catalog.json 登记的音效资源）
const S20Transitions: React.FC = () => (
  <>
    {Array.from({ length: S20_BODY_COUNT }, (_, i) => (
      <Sequence key={i} from={S20_COVER + S20_BODY * i} durationInFrames={18}>
        <Audio src={staticFile("sfx/light-whoosh.mp3")} volume={0.26} />
      </Sequence>
    ))}
    <Sequence from={S20_COVER + S20_BODY * S20_BODY_COUNT} durationInFrames={24}>
      <Audio src={staticFile("sfx/success-chime.mp3")} volume={0.2} />
    </Sequence>
  </>
);

export const DemoSample20s: React.FC = () => (
  <AbsoluteFill>
    <div className="libDemoBg" />
    <div className="libDemoGrid" />
    <S20Transitions />

    {/* 右下角动态头像：封面 + 正文期间常驻，片尾交给 DemoOutro 的中央大头像 */}
    <Sequence durationInFrames={S20_COVER + S20_BODY * S20_BODY_COUNT}>
      <Avatar src={DEFAULT_AVATAR_SRC} durationFrames={515} />
    </Sequence>

    {/* ① 封面 0-90（3s） */}
    <Sequence durationInFrames={S20_COVER}>
      <DemoCover />
      <S20Voice file="cover" />
    </Sequence>

    {/* ② 素材获取 → 终端 */}
    <Sequence from={S20_COVER} durationInFrames={S20_BODY}>
      <S20TerminalScene />
      <S20Voice file="b1" />
    </Sequence>

    {/* ③ 脚本自动化 → 代码编辑器 */}
    <Sequence from={S20_COVER + S20_BODY} durationInFrames={S20_BODY}>
      <S20CodeScene />
      <S20Voice file="b2" />
    </Sequence>

    {/* ④ 无损裁切 → GUI 时间轴 */}
    <Sequence from={S20_COVER + S20_BODY * 2} durationInFrames={S20_BODY}>
      <ToolScene
        scene={s20Sce("gui", {
          kickerL: "处理 · 裁切", kickerR: "GUI 时间轴",
          stepLabel: "STEP 03 / 04", toolName: "lossless-cut",
          statusText: "TRIMMING", stepNumber: "03 / 04", subtitle: "不转码秒裁 · 画质不损",
          file: "input_4k.mp4",
          previewGradient: "linear-gradient(135deg,#0a0d12 0%,#1a2030 40%,#2a1a14 75%,#5a2a18 100%)",
          inTime: "00:00:10.000", outTime: "00:00:25.000", duration: "15.0 s", codec: "H.264 / AAC",
          selectedLabel: "SELECTED · 15.0s",
          exportBtn: "导出片段 (无转码)",
          exportMeta: "cut · 秒裁 · 原始画质",
        })}
      />
      <S20Voice file="b3" />
    </Sequence>

    {/* ⑤ 全家桶 → 技能墙 */}
    <Sequence from={S20_COVER + S20_BODY * 3} durationInFrames={S20_BODY}>
      <ToolScene
        scene={s20Sce("skillsgrid", {
          kickerL: "剪辑全家桶", kickerR: "一屏看全",
          stepLabel: "STEP 04 / 04", toolName: "8 Skills",
          statusText: "SHOWCASE", stepNumber: "04 / 04", subtitle: "八件套一次打包",
          title: "AI 剪辑 8 件套",
          skills: [
            { icon: "⬇️", name: "yt-dlp", desc: "素材获取", color: "#FF5A1F" },
            { icon: "✂️", name: "FFmpeg", desc: "转码裁切", color: "#FFC400" },
            { icon: "🎞️", name: "lossless-cut", desc: "无损秒裁", color: "#5AB0FF" },
            { icon: "🐍", name: "moviepy", desc: "脚本自动化", color: "#FF5A1F" },
            { icon: "🗣️", name: "Whisper", desc: "本地转写", color: "#FFC400" },
            { icon: "🎛️", name: "Shotcut", desc: "多轨剪辑", color: "#5AB0FF" },
            { icon: "🔤", name: "SubtitleEdit", desc: "字幕校对", color: "#FF5A1F" },
            { icon: "📦", name: "HandBrake", desc: "批量压制", color: "#FFC400" },
          ],
          foot: "8 款全免费 · 全平台可用",
        })}
      />
      <S20Voice file="b5" />
    </Sequence>

    {/* ⑥ 片尾 450-600（5s） */}
    <Sequence from={S20_COVER + S20_BODY * S20_BODY_COUNT} durationInFrames={S20_OUTRO}>
      <DemoOutro durationFrames={S20_OUTRO} />
      <S20Voice file="outro" />
    </Sequence>
  </AbsoluteFill>
);
