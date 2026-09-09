import type { LayoutIntent, LayoutVariant, Scene, SceneType } from "../schema/video-schema";
import { stableHash } from "./stable-hash";

const AUTO_LAYOUTS: Record<LayoutIntent, LayoutVariant[]> = {
  comparison: ["compare", "spatial", "focus", "showcase", "steps", "timeline", "terminal", "metrics", "prompt", "canvas", "device", "constellation"],
  workflow: ["spatial", "steps", "timeline", "terminal", "prompt", "constellation", "focus", "metrics", "showcase", "compare", "canvas", "device"],
  showcase: ["device", "showcase", "metrics", "focus", "steps", "timeline", "compare", "canvas", "constellation", "prompt", "terminal", "spatial"],
  list: ["constellation", "focus", "showcase", "metrics", "steps", "timeline", "compare", "canvas", "terminal", "prompt", "spatial", "device"],
  result: ["metrics", "device", "prompt", "terminal", "showcase", "compare", "spatial", "steps", "focus", "timeline", "canvas", "constellation"],
};

const TYPE_INTENT: Record<SceneType, LayoutIntent> = {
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

const VISUAL_LAYOUTS: Record<string, LayoutVariant> = {
  "focus-list": "focus",
  "stagger-cards": "focus",
  "vertical-flow": "timeline",
  "progress-path": "steps",
  "step-focus": "steps",
  pipeline: "terminal",
  "input-output": "prompt",
  "flow-diagram": "canvas",
  "split-screen": "compare",
  "before-after": "compare",
  replace: "compare",
  counter: "metrics",
  "flip-number": "metrics",
  gauge: "metrics",
  "zoom-focus": "showcase",
  "pan-highlight": "showcase",
  annotation: "showcase",
  network: "canvas",
  workflow: "canvas",
  "orbit-nodes": "canvas",
  "isometric-flow": "spatial",
  "device-stack": "device",
  "hologram-network": "constellation",
};

const TYPE_LAYOUTS: Partial<Record<SceneType, LayoutVariant>> = {
  steps: "steps",
  process: "spatial",
  comparison: "compare",
  number: "metrics",
  timeline: "timeline",
  screenshot: "device",
  diagram: "constellation",
};

const getSceneIntent = (scene: Scene): LayoutIntent => scene.layoutIntent ?? TYPE_INTENT[scene.type ?? "auto"];

export const getContentLayoutSeed = (seed: string, scenes: Scene[]) => `${seed}:${scenes
  .filter((scene) => scene.kind === "structure")
  .map((scene) => `${scene.type ?? "legacy"}|${scene.title}|${scene.subtitle}|${scene.cards?.map((card) => `${card.title}:${card.subtitle}`).join(";") ?? ""}`)
  .join("/")}`;

const orderedCandidates = (scene: Scene, seed: string, index: number) => {
  const preferred = scene.visualMode ? VISUAL_LAYOUTS[scene.visualMode] : TYPE_LAYOUTS[scene.type ?? "auto"];
  const base = AUTO_LAYOUTS[getSceneIntent(scene)];
  const offset = stableHash(`${seed}:${scene.id ?? index}:${scene.type ?? scene.kind}:${scene.title}`) % base.length;
  const rotated = [...base.slice(offset), ...base.slice(0, offset)];
  return preferred ? [preferred, ...rotated.filter((layout) => layout !== preferred)] : rotated;
};

export const resolveStructureLayouts = (scenes: Scene[], seed: string) => {
  const usedFirstFive = new Set<LayoutVariant>();
  let previous: LayoutVariant | undefined;
  let structureIndex = 0;

  return scenes.map((scene, index) => {
    if (scene.kind !== "structure") return scene;

    if (scene.layoutVariant && scene.layoutVariant !== "auto") {
      previous = scene.layoutVariant;
      if (structureIndex < 5) usedFirstFive.add(scene.layoutVariant);
      structureIndex += 1;
      return scene;
    }

    const candidates = orderedCandidates(scene, seed, index);
    const layoutVariant = candidates.find((candidate) => (
      candidate !== previous && (structureIndex >= 5 || !usedFirstFive.has(candidate))
    )) ?? candidates.find((candidate) => candidate !== previous) ?? candidates[0];

    previous = layoutVariant;
    if (structureIndex < 5) usedFirstFive.add(layoutVariant);
    structureIndex += 1;
    return { ...scene, layoutVariant };
  });
};
