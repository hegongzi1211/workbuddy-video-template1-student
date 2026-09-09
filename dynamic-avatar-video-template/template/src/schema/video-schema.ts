import sfxCatalog from "../../sfx-catalog.json";

export type SceneKind = "hook" | "structure" | "warning" | "comment" | "outro";
export type SceneType =
  | "auto"
  | "hook"
  | "overview"
  | "list"
  | "steps"
  | "process"
  | "comparison"
  | "number"
  | "timeline"
  | "quote"
  | "screenshot"
  | "diagram"
  | "cta"
  | "outro";

export type LayoutVariant =
  | "focus"
  | "timeline"
  | "prompt"
  | "showcase"
  | "terminal"
  | "compare"
  | "steps"
  | "metrics"
  | "canvas"
  | "spatial"
  | "device"
  | "constellation";

export type LayoutIntent = "comparison" | "workflow" | "showcase" | "list" | "result";
export type EnterPreset = "fade-up" | "word-reveal" | "line-reveal" | "typewriter" | "highlight-sweep";
export type ContentPreset = "stagger-up" | "stack-expand" | "fan-out" | "slide-track" | "focus-switch" | "assemble";
export type TransitionPreset = "fade" | "slide-left" | "slide-up" | "mask-wipe" | "line-wipe" | "card-expand" | "zoom-through";
export type SfxId = keyof typeof sfxCatalog;
export type SfxEvent = "scene-enter" | "opening-switch" | "opening-result" | "item-reveal" | "result-reveal" | "comment-keyword";

export type SceneSfxCue = {
  id: SfxId;
  event: SfxEvent;
  itemIndex?: number;
};

export type CoverConfig = {
  titleLines: string[];
  highlight: string;
  description: string;
  rightBadge?: { top: string; bottom: string };
  panelLabel: string;
  panelItems: { label: string; title: string; subtitle: string; color: string }[];
  bottomTitle: string;
};

export type SceneCard = {
  label: string;
  title: string;
  subtitle: string;
  cueText?: string;
  value?: string | number;
  mediaSrc?: string;
};

export type Scene = {
  id?: string;
  kind: SceneKind;
  type?: SceneType;
  title: string;
  subtitle: string;
  description?: string;
  durationFrames: number;
  caption: string;
  cards?: SceneCard[];
  keyword?: string;
  offer?: string;
  src?: string;
  audioSrc?: string;
  cueFrames?: number[];
  visualMode?: string;
  layoutVariant?: LayoutVariant | "auto";
  layoutIntent?: LayoutIntent;
  enterPreset?: EnterPreset | "auto";
  contentPreset?: ContentPreset | "auto";
  transitionPreset?: TransitionPreset | "auto";
  cover?: CoverConfig;
  opening?: {
    switchFrame: number;
    problemTitleLines: string[];
    problemHighlight: string;
    problemDescription: string;
    pressureItems: string[];
    verdictLabel: string;
    verdict: string;
    solutionPrefix: string;
    solutionNumber: string;
    solutionSuffix: string;
    result: string[];
  };
  sfx?: SceneSfxCue[];
};

export type CaptionLine = {
  startFrame: number;
  endFrame: number;
  text: string;
};

export type TemplateProps = {
  coverDurationFrames?: number;
  avatar: { src: string; durationFrames: number };
  audio?: { src: string };
  scenes: Scene[];
  captions?: CaptionLine[];
  layoutSeed?: string;
  postNarrationHoldFrames?: number;
  brand?: { name: string; tag: string };
};

export type GenericSceneItem = {
  label?: string;
  title: string;
  description?: string;
  value?: string | number;
  mediaSrc?: string;
  cueFrame?: number;
};

export type GenericScene = {
  id: string;
  type: SceneType;
  durationInFrames: number;
  title: string;
  subtitle?: string;
  description?: string;
  items?: GenericSceneItem[];
  visualMode?: string;
  emphasis?: string[];
  enterPreset?: EnterPreset | "auto";
  contentPreset?: ContentPreset | "auto";
  transitionPreset?: TransitionPreset | "auto";
  keyword?: string;
  offer?: string;
  media?: { src: string; audioSrc?: string; kind?: "image" | "video" | "screenshot" };
};

export type GenericVideoData = {
  meta: {
    id: string;
    title: string;
    fps?: number;
    layoutSeed?: string;
  };
  avatar: { src: string; durationFrames: number };
  audio?: { src: string };
  scenes: GenericScene[];
  captions?: CaptionLine[];
  theme?: { name?: string };
};
