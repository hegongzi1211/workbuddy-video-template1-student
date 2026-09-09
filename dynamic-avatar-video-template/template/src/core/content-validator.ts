import type { GenericVideoData, Scene, TemplateProps } from "../schema/video-schema";

const assert: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) throw new Error(`[DynamicAvatarTemplate] ${message}`);
};

export const validateTemplateProps = (data: TemplateProps) => {
  assert(data.avatar?.src, "avatar.src is required");
  assert(data.avatar.durationFrames > 0, "avatar.durationFrames must be greater than 0");
  assert(Array.isArray(data.scenes) && data.scenes.length > 0, "scenes must contain at least one scene");

  data.scenes.forEach((scene, index) => {
    assert(scene.title.trim().length > 0, `scenes[${index}].title is required`);
    assert(scene.durationFrames > 0, `scenes[${index}].durationFrames must be greater than 0`);
    if (scene.kind === "structure") {
      assert((scene.cards?.length ?? 0) > 0, `scenes[${index}] structure scene requires cards`);
      assert(scene.durationFrames >= 54, `scenes[${index}] is too short for readable content`);
    }
  });

  return data;
};

export const isGenericVideoData = (data: unknown): data is GenericVideoData => {
  if (!data || typeof data !== "object") return false;
  const candidate = data as Partial<GenericVideoData>;
  return Boolean(candidate.meta && Array.isArray(candidate.scenes) && candidate.scenes.some((scene) => "durationInFrames" in scene));
};

export const validateGenericVideoData = (data: GenericVideoData) => {
  assert(data.meta?.id, "meta.id is required");
  assert(data.meta?.title, "meta.title is required");
  assert(Array.isArray(data.scenes) && data.scenes.length > 0, "generic scenes must not be empty");
  data.scenes.forEach((scene, index) => {
    assert(scene.id, `scenes[${index}].id is required`);
    assert(scene.title?.trim(), `scenes[${index}].title is required`);
    assert(scene.durationInFrames > 0, `scenes[${index}].durationInFrames must be greater than 0`);
  });
  return data;
};

export const findQualityWarnings = (scenes: Scene[]) => {
  const warnings: string[] = [];
  scenes.forEach((scene, index) => {
    if (scene.title.length > 34) warnings.push(`scene ${index + 1}: title may be too long`);
    if (scene.kind === "structure" && scene.durationFrames / Math.max(1, scene.cards?.length ?? 1) < 54) {
      warnings.push(`scene ${index + 1}: cards have less than 54 frames each`);
    }
    const previous = scenes[index - 1];
    if (previous?.layoutVariant && previous.layoutVariant === scene.layoutVariant) {
      warnings.push(`scene ${index + 1}: repeats layout ${scene.layoutVariant}`);
    }
  });
  return warnings;
};
