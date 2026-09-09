import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FPS = 30;
const MIN_CARD_DWELL_FRAMES = 54;
const MAX_STRUCTURE_DURATION_FRAMES = 630;
const expectedVoiceChunkChars = (textCharCount) => Math.min(2200, Math.max(900, textCharCount + 32));
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const content = JSON.parse(readFileSync(join(root, "content.json"), "utf8"));
const sfxCatalog = JSON.parse(readFileSync(join(root, "sfx-catalog.json"), "utf8"));
const templateSource = readFileSync(join(root, "src", "Template.tsx"), "utf8");
const styleSource = readFileSync(join(root, "src", "style.css"), "utf8");
const lockedAvatarPath = join(root, "public", "avatar/hegongzi-avatar-nowatermark.mp4");
const lockedAvatarSha256 = "e78bb0b57dad7b6cbd3c3337c1c553407f1797a286c19016876b092daef377e2";
const errors = [];
const coverDuration = content.coverDurationFrames ?? 1;
const postNarrationHold = content.postNarrationHoldFrames ?? 0;
if (!Number.isInteger(postNarrationHold) || postNarrationHold < 15) {
  fail(`片尾前必须至少保留 15 帧停顿，当前为 ${postNarrationHold} 帧。`);
}

const normalize = (value) => value.toLowerCase().replace(/[\s，。；、：:,.!?！？「」“”'"（）()\-\/]/g, "");
const MAX_CAPTION_VISIBLE_CHARS = 24;
const captionUnits = (value) => [...value].reduce((sum, char) => {
  if (/\s/.test(char)) return sum + 0.35;
  if (/[\u0000-\u00ff]/.test(char)) return sum + 0.55;
  return sum + 1;
}, 0);
const fail = (message) => errors.push(message);
const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const hashText = (value) => createHash("sha256").update(value).digest("hex");

if ((templateSource.match(/staticFile\(["']audio\//g) ?? []).length > 0) {
  fail("模板禁止硬编码 audio 目录；正式旁白读取 content.audio.src，转场音效只能读取 sfx-catalog.json。");
}
if (/\b(?:animation|transition)\s*:/.test(styleSource)) {
  fail("CSS animation/transition 不受 Remotion 帧时间轴控制，已拒绝渲染。");
}
if (!templateSource.includes("何公子") || !templateSource.includes("brandWatermark")) {
  fail("模板缺少固定的“何公子”品牌水印。");
}

if (content.avatar?.src !== "avatar/hegongzi-avatar-nowatermark.mp4") {
  fail("动态头像必须使用锁定的无水印源文件。");
} else if (!existsSync(lockedAvatarPath)) {
  fail("锁定动态头像文件不存在。");
} else if (content.avatar.durationFrames !== 515) {
  fail(`动态头像循环必须为原始 515 帧，当前为 ${content.avatar.durationFrames} 帧。`);
} else if (sha256(lockedAvatarPath) !== lockedAvatarSha256) {
  fail("动态头像源文件已被改速、拼接或替换，已拒绝渲染。");
}

const bodyScenes = content.scenes.filter((scene) => scene.kind !== "outro");
const bodyDuration = bodyScenes.reduce((sum, scene) => sum + scene.durationFrames, 0);
const narrationEndFrame = bodyDuration - postNarrationHold;
const captions = content.captions ?? [];
const structureScenes = bodyScenes.filter((scene) => scene.kind === "structure");
const allowedVariants = new Set(["focus", "timeline", "prompt", "showcase", "terminal", "compare", "steps", "metrics", "canvas", "spatial", "device", "constellation", "auto"]);
const allowedIntents = new Set(["comparison", "workflow", "showcase", "list", "result"]);
const autoLayouts = {
  comparison: ["compare", "spatial", "focus", "showcase", "steps", "timeline", "terminal", "metrics", "prompt", "canvas", "device", "constellation"],
  workflow: ["spatial", "steps", "timeline", "terminal", "prompt", "constellation", "focus", "metrics", "showcase", "compare", "canvas", "device"],
  showcase: ["device", "showcase", "metrics", "focus", "steps", "timeline", "compare", "canvas", "constellation", "prompt", "terminal", "spatial"],
  list: ["constellation", "focus", "showcase", "metrics", "steps", "timeline", "compare", "canvas", "terminal", "prompt", "spatial", "device"],
  result: ["metrics", "device", "prompt", "terminal", "showcase", "compare", "spatial", "steps", "focus", "timeline", "canvas", "constellation"],
};
const stableHash = (value) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};
const contentLayoutSeed = `${content.layoutSeed}:${content.scenes
  .filter((scene) => scene.kind === "structure")
  .map((scene) => `${scene.title}|${scene.subtitle}|${scene.cards?.map((card) => `${card.title}:${card.subtitle}`).join(";") ?? ""}`)
  .join("/")}`;
if (structureScenes.some((scene) => scene.layoutVariant === "auto") && !content.layoutSeed) {
  fail("使用自动版式时必须提供当前视频唯一的 layoutSeed。");
}
if (bodyDuration > FPS * 45 && structureScenes.length < 5) {
  fail(`超过 45 秒的视频至少需要 5 个正文场景，当前只有 ${structureScenes.length} 个。`);
}

structureScenes.forEach((scene, index) => {
  if (!allowedVariants.has(scene.layoutVariant)) {
    fail(`${scene.title} 缺少有效的 layoutVariant。`);
  }
  if (scene.layoutVariant === "auto" && !allowedIntents.has(scene.layoutIntent)) {
    fail(`${scene.title} 使用自动版式时必须提供有效的 layoutIntent。`);
  }
  if (index > 0 && scene.layoutVariant !== "auto" && structureScenes[index - 1].layoutVariant === scene.layoutVariant) {
    fail(`相邻内容页不能重复 ${scene.layoutVariant} 版式。`);
  }
  if (scene.durationFrames > MAX_STRUCTURE_DURATION_FRAMES) {
    fail(`${scene.title} 持续 ${(scene.durationFrames / FPS).toFixed(1)} 秒；单一正文版式不能超过 ${MAX_STRUCTURE_DURATION_FRAMES / FPS} 秒。`);
  }
});
const usedLayouts = new Set();
const resolvedLayouts = structureScenes.map((scene, index) => {
  if (scene.layoutVariant !== "auto") {
    usedLayouts.add(scene.layoutVariant);
    return scene.layoutVariant;
  }
  const candidates = autoLayouts[scene.layoutIntent];
  const offset = stableHash(`${contentLayoutSeed}:${content.scenes.indexOf(scene)}:${scene.title}`) % candidates.length;
  const ordered = [...candidates.slice(offset), ...candidates.slice(0, offset)];
  const layout = ordered.find((variant) => !usedLayouts.has(variant)) ?? ordered[0];
  usedLayouts.add(layout);
  return layout;
});
const requiredLayoutCount = Math.min(5, structureScenes.length);
if (new Set(resolvedLayouts).size < requiredLayoutCount) {
  fail(`正文需要 ${requiredLayoutCount} 种实际版式，当前解析为 ${[...new Set(resolvedLayouts)].join("、")}。`);
}

const hookScene = bodyScenes.find((scene) => scene.kind === "hook");
const cover = hookScene?.cover;
if (!cover) {
  fail("开场缺少固定封面数据 cover。");
} else {
  if (!Array.isArray(cover.titleLines) || cover.titleLines.length < 1 || cover.titleLines.length > 2) {
    fail("封面标题必须为 1 至 2 行，禁止继续堆叠第三行标题。");
  } else {
    cover.titleLines.forEach((line, index) => {
      if (captionUnits(line) > 24) fail(`封面第 ${index + 1} 行标题过长（中英混排按 captionUnits 计），必须精简到 24 个单位以内：${line}`);
    });
  }
  if (normalize(cover.highlight ?? "").length > 24) fail("封面核心判断超过一行容量，必须精简。");
  if (normalize(cover.description ?? "").length > 28) fail("封面说明超过一行容量，必须精简。");
  if (!Array.isArray(cover.panelItems) || cover.panelItems.length < 2 || cover.panelItems.length > 4) {
    fail("封面开放式目录必须保留 2 至 4 项，禁止继续堆叠信息矩阵。");
  }
  if ((cover.chips?.length ?? 0) > 0 || (cover.bottomItems?.length ?? 0) > 0) {
    fail("封面已取消重复 chips 和 bottomItems；同一组信息只能在开放式目录展示一次。");
  }
}

const allowedSfxEvents = new Set(["scene-enter", "opening-switch", "opening-result", "item-reveal", "result-reveal", "comment-keyword"]);
const getSfxEventFrame = (scene, cue) => {
  const cueFrames = scene.cueFrames ?? [];
  if (cue.event === "scene-enter") return 0;
  if (cue.event === "opening-switch") return (scene.opening?.switchFrame ?? 0) + 1;
  if (cue.event === "opening-result") return (scene.opening?.switchFrame ?? 85) + 61;
  if (cue.event === "item-reveal") return cueFrames[cue.itemIndex ?? 0];
  if (cue.event === "result-reveal") return cueFrames.at(-1);
  if (cue.event === "comment-keyword") return cueFrames[1];
  return undefined;
};
const allSfxCues = bodyScenes.flatMap((scene) => (scene.sfx ?? []).map((cue) => ({ scene, cue })));
const maxSfxCues = Math.max(4, Math.ceil((bodyDuration / FPS / 60) * 8));
if (allSfxCues.length > maxSfxCues) {
  fail(`转场音效过密：当前 ${allSfxCues.length} 个，按视频时长最多 ${maxSfxCues} 个。`);
}
for (const scene of bodyScenes) {
  const cues = scene.sfx ?? [];
  if (cues.length > 3) fail(`${scene.title} 单场景最多使用 3 个音效。`);
  cues.forEach((cue, index) => {
    const asset = sfxCatalog[cue.id];
    if (!asset) {
      fail(`${scene.title} 使用了未登记音效 ${cue.id}。`);
      return;
    }
    const assetPath = join(root, "public", asset.src);
    if (!existsSync(assetPath)) {
      fail(`${scene.title} 的音效文件不存在：${asset.src}。`);
    } else if (sha256(assetPath) !== asset.sha256) {
      fail(`${cue.id} 不是用户提供的原始音效文件。`);
    }
    if (cue.cueFrame !== undefined) fail(`${scene.title} / ${cue.id} 禁止写死 cueFrame；必须绑定内容事件。`);
    if (cue.volume !== undefined) fail(`${scene.title} / ${cue.id} 禁止设置 volume；必须按原文件音量播放。`);
    if (!allowedSfxEvents.has(cue.event)) {
      fail(`${scene.title} / ${cue.id} 缺少有效的内容事件 event。`);
      return;
    }
    if ((cue.event === "opening-switch" || cue.event === "opening-result") && scene.kind !== "hook") {
      fail(`${scene.title} / ${cue.id} 的 ${cue.event} 只能用于开场页。`);
    }
    if (cue.event === "scene-enter" && scene.kind === "hook") {
      fail("封面首帧不能播放音效；开场音效应绑定 opening-switch 或 opening-result。");
    }
    if (cue.event === "comment-keyword" && scene.kind !== "comment") {
      fail(`${scene.title} / ${cue.id} 的 comment-keyword 只能用于评论页。`);
    }
    if (cue.event === "item-reveal") {
      if (!Number.isInteger(cue.itemIndex) || cue.itemIndex < 0 || cue.itemIndex >= (scene.cards?.length ?? 0)) {
        fail(`${scene.title} / ${cue.id} 的 itemIndex 必须指向真实 card。`);
      }
    } else if (cue.itemIndex !== undefined) {
      fail(`${scene.title} / ${cue.id} 只有 item-reveal 允许填写 itemIndex。`);
    }
    const eventFrame = getSfxEventFrame(scene, cue);
    if (!Number.isInteger(eventFrame) || eventFrame < 0 || eventFrame >= scene.durationFrames) {
      fail(`${scene.title} / ${cue.id} 的 ${cue.event} 没有落在有效内容动作上。`);
    }
    if (asset.defaultVolume !== 1 || asset.maxVolume !== 1) fail(`${cue.id} 未锁定原文件音量 1.0。`);
    if (!Number.isInteger(asset.leadInFrames) || asset.leadInFrames < 0) fail(`${cue.id} 缺少自然静音补偿。`);
    const previousFrame = index > 0 ? getSfxEventFrame(scene, cues[index - 1]) : undefined;
    if (index > 0 && Number.isInteger(previousFrame) && eventFrame - previousFrame < 15) {
      fail(`${scene.title} 的相邻音效事件间隔不足 15 帧。`);
    }
  });
}

const captionDocumentPath = join(root, "generated", "captions.json");
if (!existsSync(captionDocumentPath)) {
  fail("缺少 generated/captions.json；必须先运行 npm run build:captions。");
} else {
  const captionDocument = JSON.parse(readFileSync(captionDocumentPath, "utf8"));
  const narrationText = readFileSync(join(root, "narration.txt"), "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("");
  const timingPath = join(root, "generated", "narration-timing.json");
  const audioPath = join(root, "public", content.audio?.src ?? "");
  if (captionDocument.sourceTextSha256 !== hashText(narrationText)) {
    fail("正式字幕不是由当前 narration.txt 生成。");
  }
  if (!existsSync(timingPath) || captionDocument.timingSha256 !== sha256(timingPath)) {
    fail("正式字幕不是由当前 Whisper 时间轴生成。");
  }
  if (!existsSync(audioPath) || captionDocument.audioSha256 !== sha256(audioPath)) {
    fail("正式字幕对应的旁白音频已发生变化。");
  }
  if (captionDocument.scriptCoverage < 0.995) {
    fail(`字幕只覆盖旁白 ${(captionDocument.scriptCoverage * 100).toFixed(1)}%，必须完整覆盖。`);
  }
  if (JSON.stringify(captionDocument.captions) !== JSON.stringify(captions)) {
    fail("content.json 的 captions 被改写或省略；必须原样使用 generated/captions.json。");
  }
  captionDocument.captions.forEach((caption, index) => {
    if (/[\r\n]/.test(caption.text)) {
      fail(`第 ${index + 1} 条字幕包含换行；字幕必须保持单行：${caption.text}`);
    }
    if (captionUnits(caption.text) > MAX_CAPTION_VISIBLE_CHARS) {
      fail(`第 ${index + 1} 条字幕超过固定字号的单行容量：${caption.text}`);
    }
  });
}

const outroScene = content.scenes.find((scene) => scene.kind === "outro");
if (!outroScene) {
  fail("缺少锁定片尾场景。");
} else if (outroScene.audioSrc !== "outro/outro-voice-dynamic-avatar.wav") {
  fail("片尾必须使用动态头像模板的锁定终稿旁白，禁止接入旧片尾音轨。");
} else {
  const outroAudioPath = join(root, "public", outroScene.audioSrc);
  const outroManifestPath = outroAudioPath.replace(/\.[^.]+$/, ".manifest.json");
  if (!existsSync(outroManifestPath)) {
    fail("片尾旁白缺少连续生成清单。");
  } else {
    const manifest = JSON.parse(readFileSync(outroManifestPath, "utf8"));
    if (manifest.profileId !== "8bd592c1-a2d8-48cf-98a0-9984bd0e8b41") {
      fail("片尾旁白没有使用锁定的何公子终稿原声档案。");
    }
    if (manifest.audioSha256 !== sha256(outroAudioPath)) {
      fail("片尾旁白与连续生成清单哈希不一致。");
    }
    if (manifest.durationSeconds > outroScene.durationFrames / FPS + 0.05) {
      fail("片尾旁白时长超过片尾画面，会被截断。");
    }
  }
}

if (captions.length === 0) {
  fail("captions 不能为空。");
} else {
  if (captions[0].startFrame !== coverDuration) fail(`第一条字幕必须紧接 ${coverDuration} 帧封面，当前为 ${captions[0].startFrame}。`);
  captions.forEach((caption, index) => {
    if (caption.endFrame <= caption.startFrame) fail(`第 ${index + 1} 条字幕时长无效。`);
    if (index > 0 && captions[index - 1].endFrame !== caption.startFrame) {
      fail(`第 ${index}、${index + 1} 条字幕不连续：${captions[index - 1].endFrame} != ${caption.startFrame}。`);
    }
  });
  if (captions.at(-1).endFrame !== narrationEndFrame) {
    fail(`字幕结束帧 ${captions.at(-1).endFrame} 与旁白结束帧 ${narrationEndFrame} 不一致。`);
  }
}

let sceneStart = 0;
for (const scene of bodyScenes) {
  const sceneEnd = sceneStart + scene.durationFrames;
  const sceneCaptions = captions.filter((caption) => caption.startFrame >= sceneStart && caption.startFrame < sceneEnd);

  if (scene.cards?.length) {
    if (!scene.cueFrames || scene.cueFrames.length !== scene.cards.length) {
      fail(`${scene.title} 的 cueFrames 数量必须等于 cards 数量。`);
    } else {
      scene.cards.forEach((card, index) => {
        const expectedFrame = sceneStart + scene.cueFrames[index];
        const nextCue = scene.cueFrames[index + 1] ?? scene.durationFrames;
        const caption = sceneCaptions.find((item) => item.startFrame === expectedFrame);
        if (!caption) {
          fail(`${scene.title} / ${card.title} 应在全局第 ${expectedFrame} 帧对应一条字幕。`);
          return;
        }
        if (nextCue - scene.cueFrames[index] < MIN_CARD_DWELL_FRAMES && scene.kind !== "comment") {
          fail(`${scene.title} / ${card.title} 仅停留 ${nextCue - scene.cueFrames[index]} 帧；短句必须并入同一张信息卡，至少停留 ${MIN_CARD_DWELL_FRAMES} 帧。`);
        }
        const cueText = card.cueText ?? card.title;
        if (!normalize(caption.text).includes(normalize(cueText))) {
          fail(`${scene.title} / ${card.title} 的字幕锚点“${cueText}”与对应字幕不一致：${caption.text}`);
        }
      });
    }
  }

  if (scene.kind === "comment") {
    if (!scene.cueFrames || scene.cueFrames.length < 2 || sceneCaptions.length < 2) {
      fail("评论页必须提供两个 cueFrames，并对应引导语和评论口令两条字幕。");
    } else {
      const keywordFrame = sceneStart + scene.cueFrames[1];
      const keywordCaption = sceneCaptions.find((caption) => caption.startFrame === keywordFrame);
      if (!keywordCaption) {
        fail(`评论口令应在全局第 ${keywordFrame} 帧出现，但没有对应字幕。`);
      } else if (!normalize(keywordCaption.text).includes(normalize(scene.keyword ?? ""))) {
        fail(`评论口令“${scene.keyword}”没有出现在对应字幕中。`);
      }
    }
  }

  sceneStart = sceneEnd;
}

if (!content.audio?.src) {
  fail("content.json 缺少正式旁白 audio.src。");
} else {
  const audioPath = join(root, "public", content.audio.src);
  const manifestPath = audioPath.replace(/\.[^.]+$/, ".manifest.json");
  if (!existsSync(manifestPath)) {
    fail(`旁白缺少连续生成清单：${manifestPath}。必须使用 npm run build:narration。`);
  } else {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (manifest.generationMode !== "one_request_server_chunking" || manifest.requestCount !== 1) {
      fail("旁白不是 Voicebox 单请求连续生成，禁止渲染逐字幕拼接音轨。");
    }
    if (manifest.profileId !== "8bd592c1-a2d8-48cf-98a0-9984bd0e8b41") {
      fail("旁白没有使用锁定的何公子终稿原声档案。");
    }
    if (
      manifest.engine !== "qwen"
      || manifest.modelSize !== "1.7B"
      || manifest.seed !== 2026071201
      || manifest.maxChunkChars !== expectedVoiceChunkChars(manifest.textCharCount)
      || manifest.crossfadeMs !== 50
      || manifest.normalize !== true
      || manifest.referenceSampleId !== "b4266373-13e2-4e98-85e6-3316c97a8569"
      || manifest.referenceTextSha256 !== "052021fbecf6a4f5ad5d7ef29f0572e27b9f178dc7e74ec0a1448ca794ae42be"
      || manifest.referenceAudioSha256 !== "2fb698509ce31a3293f2196322c80143fda5ad92139b8bee83fa468717a87684"
      || manifest.postprocessPreset !== "proven_v10"
      || manifest.stableTextCharLimit !== 2200
      || manifest.stableAudioSecondsLimit !== 270
      || !Number.isInteger(manifest.textCharCount)
      || manifest.textCharCount > 2200
      || manifest.durationSeconds > 270
      || manifest.charsPerSecond < 4.8
      || manifest.charsPerSecond > 7.5
    ) {
      fail("旁白没有使用锁定单音色参数或完整参考样本。");
    }
    if (manifest.audioSha256 !== sha256(audioPath)) {
      fail("旁白文件与连续生成清单哈希不一致。");
    }
    if (manifest.transcriptionSimilarity < 0.84) {
      fail(`旁白转写相似度只有 ${(manifest.transcriptionSimilarity * 100).toFixed(1)}%，可能存在错读或漏读。`);
    }
    if (manifest.charsPerSecond > 7.5) {
      fail(`旁白语速 ${manifest.charsPerSecond.toFixed(2)} 字/秒过快。`);
    }
  }
  try {
    const duration = Number(execFileSync("python3", [
      "-c",
      `import wave; w=wave.open('${audioPath}', 'rb'); print(w.getnframes() / float(w.getframerate())); w.close()`,
    ], { encoding: "utf8" }).trim());
    const expected = (narrationEndFrame - coverDuration) / FPS;
    if (!Number.isFinite(duration) || Math.abs(duration - expected) > 0.2) {
      fail(`旁白时长 ${duration.toFixed(3)} 秒与正文时长 ${expected.toFixed(3)} 秒不一致。`);
    }
  } catch (error) {
    fail(`无法读取正式旁白：${error.message}`);
  }
}

if (errors.length > 0) {
  console.error("SYNC FAIL");
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`SYNC OK: ${coverDuration} 帧纯封面，${captions.length} 条可见字幕，${postNarrationHold} 帧片尾前停顿，旁白/字幕/场景 cue 一致。`);
