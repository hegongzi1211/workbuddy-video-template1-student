import type { GenericScene, GenericVideoData, LayoutIntent, Scene, SceneKind, TemplateProps } from "../schema/video-schema";
import { validateGenericVideoData, validateTemplateProps } from "./content-validator";

const TYPE_KIND: Record<GenericScene["type"], SceneKind> = {
  auto: "structure",
  hook: "hook",
  overview: "structure",
  list: "structure",
  steps: "structure",
  process: "structure",
  comparison: "structure",
  number: "structure",
  timeline: "structure",
  quote: "warning",
  screenshot: "structure",
  diagram: "structure",
  cta: "comment",
  outro: "outro",
};

const TYPE_INTENT: Record<GenericScene["type"], LayoutIntent> = {
  auto: "list",
  hook: "result",
  overview: "list",
  list: "list",
  steps: "workflow",
  process: "workflow",
  comparison: "comparison",
  number: "result",
  timeline: "workflow",
  quote: "result",
  screenshot: "showcase",
  diagram: "workflow",
  cta: "result",
  outro: "result",
};

const adaptScene = (scene: GenericScene, index: number): Scene => ({
  id: scene.id,
  kind: TYPE_KIND[scene.type],
  type: scene.type,
  title: scene.title,
  subtitle: scene.subtitle ?? scene.description ?? "",
  description: scene.description,
  durationFrames: scene.durationInFrames,
  caption: scene.subtitle ?? scene.title,
  cards: scene.items?.map((item, itemIndex) => ({
    label: item.label ?? String(itemIndex + 1).padStart(2, "0"),
    title: item.title,
    subtitle: item.description ?? String(item.value ?? ""),
    value: item.value,
    mediaSrc: item.mediaSrc,
  })),
  cueFrames: scene.items?.map((item) => item.cueFrame).every((cue) => typeof cue === "number")
    ? scene.items?.map((item) => item.cueFrame as number)
    : undefined,
  keyword: scene.keyword,
  offer: scene.offer,
  src: scene.media?.src,
  audioSrc: scene.media?.audioSrc,
  visualMode: scene.visualMode,
  layoutVariant: "auto",
  layoutIntent: TYPE_INTENT[scene.type],
  enterPreset: scene.enterPreset,
  contentPreset: scene.contentPreset,
  transitionPreset: scene.transitionPreset,
  ...(scene.type === "outro" && !scene.media?.src ? { title: scene.title || `Outro ${index + 1}` } : {}),
});

export const adaptGenericVideoData = (input: GenericVideoData): TemplateProps => {
  const data = validateGenericVideoData(input);
  return validateTemplateProps({
    coverDurationFrames: 1,
    avatar: data.avatar,
    audio: data.audio,
    scenes: data.scenes.map(adaptScene),
    captions: data.captions ?? [],
    layoutSeed: data.meta.layoutSeed ?? data.meta.id,
  });
};

export const normalizeVideoData = (input: TemplateProps | GenericVideoData) => (
  "meta" in input ? adaptGenericVideoData(input) : validateTemplateProps(input)
);
