import type { ContentPreset, EnterPreset, Scene, TransitionPreset } from "../schema/video-schema";
import { stableHash } from "./stable-hash";

const ENTER_PRESETS: EnterPreset[] = ["word-reveal", "line-reveal", "highlight-sweep", "fade-up", "typewriter"];
const CONTENT_PRESETS: ContentPreset[] = ["focus-switch", "stagger-up", "assemble", "slide-track", "stack-expand", "fan-out"];
const TRANSITION_PRESETS: TransitionPreset[] = ["line-wipe", "mask-wipe", "slide-left", "slide-up", "card-expand", "zoom-through", "fade"];

const resolvePreset = <T extends string>(
  explicit: T | "auto" | undefined,
  presets: readonly T[],
  fingerprint: string,
  previous?: T,
) => {
  if (explicit && explicit !== "auto") return explicit;
  const offset = stableHash(fingerprint) % presets.length;
  for (let step = 0; step < presets.length; step += 1) {
    const candidate = presets[(offset + step) % presets.length];
    if (candidate !== previous) return candidate;
  }
  return presets[offset];
};

export const resolveSceneMotion = (scenes: Scene[], seed: string) => {
  let previousEnter: EnterPreset | undefined;
  let previousTransition: TransitionPreset | undefined;

  return scenes.map((scene, index) => {
    const fingerprint = `${seed}:${scene.id ?? index}:${scene.type ?? scene.kind}:${scene.layoutVariant ?? "none"}`;
    const enterPreset = resolvePreset(scene.enterPreset, ENTER_PRESETS, `${fingerprint}:enter`, previousEnter);
    const contentPreset = resolvePreset(scene.contentPreset, CONTENT_PRESETS, `${fingerprint}:content`);
    const transitionPreset = resolvePreset(scene.transitionPreset, TRANSITION_PRESETS, `${fingerprint}:transition`, previousTransition);
    previousEnter = enterPreset;
    previousTransition = transitionPreset;
    return { ...scene, enterPreset, contentPreset, transitionPreset };
  });
};
