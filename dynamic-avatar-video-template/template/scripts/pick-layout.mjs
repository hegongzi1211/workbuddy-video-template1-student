#!/usr/bin/env node
// 模板3 自动版式避重：每期渲染前运行，挑一套历史上没用过的版式组合写入 content.json.layoutSeed。
//
// 规则（必须与 src/core/layout-resolver.ts 保持一致）：
//   版式组合 = f(layoutSeed, 各 structure 场景 intent/title/cards, 页序号)
//   本期若为「新 seed」（不在历史）：检查其解析组合是否与历史某期完全相同；相同则追加 #2/#3 后缀换种子直到不重复。
//   本期若为「已有 seed」（重渲场景）：直接保持，不换，避免每次渲染都重挑。
//
// 用法：node scripts/pick-layout.mjs [content.json路径]
//   - 默认读取模板根目录 content.json，历史写入 layout-history.json

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const CONTENT_PATH = process.argv[2]
  ? resolve(process.cwd(), process.argv[2])
  : resolve(ROOT, "content.json");
const HISTORY_PATH = resolve(ROOT, "layout-history.json");

// ↓↓↓ 必须与 src/core/layout-resolver.ts 同步 ↓↓↓
const AUTO_LAYOUTS = {
  comparison: ["compare", "spatial", "focus", "showcase", "steps", "timeline", "terminal", "metrics", "prompt", "canvas", "device", "constellation"],
  workflow: ["spatial", "steps", "timeline", "terminal", "prompt", "constellation", "focus", "metrics", "showcase", "compare", "canvas", "device"],
  showcase: ["device", "showcase", "metrics", "focus", "steps", "timeline", "compare", "canvas", "constellation", "prompt", "terminal", "spatial"],
  list: ["constellation", "focus", "showcase", "metrics", "steps", "timeline", "compare", "canvas", "terminal", "prompt", "spatial", "device"],
  result: ["metrics", "device", "prompt", "terminal", "showcase", "compare", "spatial", "steps", "focus", "timeline", "canvas", "constellation"],
};
const TYPE_INTENT = {
  auto: "list", hook: "result", overview: "list", list: "list", steps: "workflow",
  process: "workflow", comparison: "comparison", number: "result", timeline: "workflow",
  quote: "result", screenshot: "showcase", diagram: "workflow", cta: "result", outro: "result",
};
const VISUAL_LAYOUTS = {
  "focus-list": "focus", "stagger-cards": "focus", "vertical-flow": "timeline",
  "progress-path": "steps", "step-focus": "steps", pipeline: "terminal",
  "input-output": "prompt", "flow-diagram": "canvas", "split-screen": "compare",
  "before-after": "compare", replace: "compare", counter: "metrics",
  "flip-number": "metrics", gauge: "metrics", "zoom-focus": "showcase",
  "pan-highlight": "showcase", annotation: "showcase", network: "canvas",
  workflow: "canvas", "orbit-nodes": "canvas",
  "isometric-flow": "spatial", "device-stack": "device", "hologram-network": "constellation",
};
const TYPE_LAYOUTS = {
  steps: "steps", process: "spatial", comparison: "compare", number: "metrics",
  timeline: "timeline", screenshot: "device", diagram: "constellation",
};
// ↑↑↑ 必须与 src/core/layout-resolver.ts 同步 ↑↑↑

const stableHash = (value) => {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const getContentLayoutSeed = (seed, scenes) =>
  `${seed}:${scenes
    .filter((s) => s.kind === "structure")
    .map((s) => `${s.type ?? "legacy"}|${s.title}|${s.subtitle}|${s.cards?.map((c) => `${c.title}:${c.subtitle}`).join(";") ?? ""}`)
    .join("/")}`;

const orderedCandidates = (scene, seed, index) => {
  const intent = scene.layoutIntent ?? TYPE_INTENT[scene.type ?? "auto"];
  const preferred = scene.visualMode ? VISUAL_LAYOUTS[scene.visualMode] : TYPE_LAYOUTS[scene.type ?? "auto"];
  const base = AUTO_LAYOUTS[intent];
  const offset = stableHash(`${seed}:${scene.id ?? index}:${scene.type ?? scene.kind}:${scene.title}`) % base.length;
  const rotated = [...base.slice(offset), ...base.slice(0, offset)];
  return preferred ? [preferred, ...rotated.filter((layout) => layout !== preferred)] : rotated;
};

// 复刻 src/core/layout-resolver.ts 的解析（仅取版式序列，不做动画）
const resolveLayouts = (scenes, seed) => {
  const usedFirstFive = new Set();
  let previous;
  let structureIndex = 0;
  return scenes
    .map((scene, index) => {
      if (scene.kind !== "structure") return null;
      if (scene.layoutVariant && scene.layoutVariant !== "auto") {
        previous = scene.layoutVariant;
        if (structureIndex < 5) usedFirstFive.add(scene.layoutVariant);
        structureIndex += 1;
        return scene.layoutVariant;
      }
      const candidates = orderedCandidates(scene, seed, index);
      const variant = candidates.find((candidate) => (
        candidate !== previous && (structureIndex >= 5 || !usedFirstFive.has(candidate))
      )) ?? candidates.find((candidate) => candidate !== previous) ?? candidates[0];
      previous = variant;
      if (structureIndex < 5) usedFirstFive.add(variant);
      structureIndex += 1;
      return variant;
    })
    .filter(Boolean);
};

const loadHistory = () => {
  if (!existsSync(HISTORY_PATH)) return { entries: [] };
  try {
    const data = JSON.parse(readFileSync(HISTORY_PATH, "utf8"));
    return Array.isArray(data.entries) ? data : { entries: [] };
  } catch {
    return { entries: [] };
  }
};

const saveHistory = (h) => {
  writeFileSync(HISTORY_PATH, `${JSON.stringify(h, null, 2)}\n`, "utf8");
};

const main = () => {
  if (!existsSync(CONTENT_PATH)) {
    console.error(`[pick-layout] 找不到 content.json: ${CONTENT_PATH}`);
    process.exit(1);
  }
  const content = JSON.parse(readFileSync(CONTENT_PATH, "utf8"));
  const scenes = content.scenes ?? [];
  const currentSeed = content.layoutSeed ?? "default";
  const date = new Date().toISOString().slice(0, 10);
  const title = scenes.find((s) => s.kind === "structure")?.title ?? "untitled";

  // 与 src/Template.tsx resolveStructureLayouts 一致：把内容拼进 seed
  const resolveFor = (seed) => resolveLayouts(scenes, getContentLayoutSeed(seed, scenes));

  const history = loadHistory();

  // 重渲场景：本期 seed 已记录过，保持原版式不换
  if (history.entries.some((e) => e.seed === currentSeed)) {
    const seq = resolveFor(currentSeed).join(", ");
    console.log(`[pick-layout] 本期 seed="${currentSeed}" 已在历史记录中（重渲场景），保持版式组合：\n  ${seq}`);
    return;
  }

  const currentSeqKey = resolveFor(currentSeed).join(",");

  // 新一期且组合未重复：直接记录
  if (!history.entries.some((e) => e.seq === currentSeqKey)) {
    history.entries.push({ seed: currentSeed, seq: currentSeqKey, date, title });
    saveHistory(history);
    console.log(
      `[pick-layout] 新一期 seed="${currentSeed}" 版式组合首次使用，已记录：\n  ${resolveFor(currentSeed).join(", ")}`,
    );
    return;
  }

  // 组合与历史重复：换种子后缀直到不重复
  let chosen = null;
  for (let n = 2; n < 1000; n += 1) {
    const trySeed = `${currentSeed}#${n}`;
    const trySeq = resolveFor(trySeed);
    const tryKey = trySeq.join(",");
    if (!history.entries.some((e) => e.seq === tryKey)) {
      chosen = { seed: trySeed, seq: trySeq };
      break;
    }
  }
  if (!chosen) {
    console.error("[pick-layout] 历史过多，无法找到不重复的版式组合，保持原 seed（将使用与历史重复的组合）。");
    return;
  }

  content.layoutSeed = chosen.seed;
  writeFileSync(CONTENT_PATH, `${JSON.stringify(content, null, 2)}\n`, "utf8");
  history.entries.push({ seed: chosen.seed, seq: chosen.seq.join(","), date, title });
  saveHistory(history);
  console.log(
    `[pick-layout] 原组合与历史重复，已切换 seed="${chosen.seed}" 并写入 content.json，新组合：\n  ${chosen.seq.join(", ")}`,
  );
};

main();
