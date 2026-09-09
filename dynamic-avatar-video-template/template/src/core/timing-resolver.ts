import type { Scene } from "../schema/video-schema";

const MIN_CARD_HOLD_FRAMES = 54;

export const resolveCueFrames = (scene: Scene, count: number) => {
  if (count <= 0) return [];
  if (scene.cueFrames?.length === count) return scene.cueFrames;

  const usableFrames = Math.max(count, scene.durationFrames - 24);
  const step = Math.max(MIN_CARD_HOLD_FRAMES, Math.floor(usableFrames / count));
  return Array.from({ length: count }, (_, index) => Math.min(scene.durationFrames - 1, 18 + index * step));
};

export const getActiveCueIndex = (frame: number, cueFrames: number[]) =>
  cueFrames.reduce((activeIndex, cue, index) => (frame >= cue ? index : activeIndex), 0);
