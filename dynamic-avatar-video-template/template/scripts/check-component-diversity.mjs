#!/usr/bin/env node
// 组件多样性校验：确保每期视频按「内容特征」匹配呈现组件，而不是每期固定那几种。
//
// 规则（与 skill「组件编排规范」一致）：
//   R1 同一组件在一期中 ≤ 2 次（超出 → 警告并列出可换的备选）
//   R2 一期用到的组件种类 ≥ 5（不足 → 报错）
//   R3 相邻两个内容场景不用同一组件（相邻重复 → 警告）
//   R4 每个内容场景都应显式指定 component（未指定 → 提示走 autoMatch 关键词兜底，列出会命中什么）
//
// 用法: node scripts/check-component-diversity.mjs [content.json路径]
// 退出码: 0 通过 / 1 有报错（可接入 check:sync 硬闸门）

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(import.meta.url), "..", "..");
const CONTENT_PATH = process.argv[2] ? resolve(process.cwd(), process.argv[2]) : resolve(ROOT, "content.json");

// 内容特征 → [首选, ...备选]（与 skill 决策表一致）
const FEATURE_MAP = [
  [/(对比|vs|以前|现在|原生|替代|优劣|区别)/i, ["compare", "table"]],
  [/(价格|套餐|订阅|付费|年费|多少钱|¥)/i, ["price", "table"]],
  [/(步骤|三步|几步|教程|引导)/i, ["steps", "pipeline"]],
  [/(流程|链路|流水线|管线|pipeline)/i, ["pipeline", "steps"]],
  [/(时间线|版本|更新|历程|发布记录)/i, ["timeline", "table"]],
  [/(效率|收益|节省|省了|数字|翻倍|倍)/i, ["stats", "chart"]],
  [/(测评|打分|评分|评测|雷达)/i, ["rating", "chart"]],
  [/(配置|设置|选项|表单|开关)/i, ["form", "sidebar"]],
  [/(命令行|终端|terminal|shell)/i, ["terminal", "code"]],
  [/(代码|script|脚本|api)/i, ["code", "terminal"]],
  [/(网页|网站|浏览器|在线工具)/i, ["browser", "phone"]],
  [/(手机|app|移动端)/i, ["phone", "browser"]],
  [/(文件|目录|结构树|文件夹)/i, ["filetree", "list"]],
  [/(通知|消息|提醒|弹窗)/i, ["notify", "chat"]],
  [/(对话|问答|聊天|prompt)/i, ["chat", "notify"]],
  [/(搜索|查找|筛选|检索)/i, ["search", "form"]],
  [/(安装|下载|部署)/i, ["download", "terminal"]],
  [/(参数|规格|对比表)/i, ["table", "compare"]],
  [/(面板|布局|侧边栏|sidebar)/i, ["sidebar", "browser"]],
  [/(清单|检查表|核对|要点)/i, ["list", "skillsgrid"]],
  [/(趋势|增长|曲线|数据走势)/i, ["chart", "stats"]],
  [/(总结|全景|概览|一览)/i, ["summary", "list"]],
  [/(工具集|技能|插件|合集|矩阵|全家桶)/i, ["skillsgrid", "wall"]],
  [/(案例|灵感|作品集)/i, ["wall", "skillsgrid"]],
];

const data = JSON.parse(readFileSync(CONTENT_PATH, "utf-8"));
const scenes = data.scenes ?? [];

const counts = new Map();
const errors = [];
const warns = [];
const notes = [];
let prevComp = null;
const seen = new Set();

for (const s of scenes) {
  if (s.kind === "outro" || s.kind === "comment") continue;
  const isContent = s.kind !== "hook" || s.component;
  if (!isContent) continue;

  const comp = s.component ?? null;
  if (!comp) {
    // 未显式指定：预演 autoMatch 会命中什么（标题/副标题/描述关键词）
    const text = `${s.title ?? ""} ${s.subtitle ?? ""} ${s.description ?? ""}`;
    const hit = FEATURE_MAP.find(([re]) => re.test(text));
    notes.push(`场景「${s.title ?? s.id}」未指定 component，autoMatch 预计命中: ${hit ? hit[1][0] : "默认 list"}（建议显式指定）`);
    continue;
  }

  counts.set(comp, (counts.get(comp) ?? 0) + 1);
  seen.add(comp);

  // R3 相邻重复
  if (comp === prevComp) {
    warns.push(`R3 场景「${s.title ?? s.id}」与上一场景连续使用 ${comp}`);
  }
  prevComp = comp;
}

// R1 同组件超限 + 备选建议
for (const [comp, n] of counts) {
  if (n > 2) {
    const alts = FEATURE_MAP.find(([, c]) => c.includes(comp))?.[1].filter((c) => c !== comp) ?? [];
    warns.push(`R1 组件 ${comp} 使用 ${n} 次（上限 2），建议部分场景换: ${alts.join(" / ") || "其他语义相近组件"}`);
  }
}

// R2 多样性
if (seen.size < 5) {
  errors.push(`R2 本期仅用到 ${seen.size} 种组件（${[...seen].join("、")}），要求 ≥ 5 种`);
}

console.log("── 组件分布 ──");
for (const [comp, n] of [...counts].sort((a, b) => b[1] - a[1])) console.log(`  ${comp.padEnd(12)} ×${n}`);
console.log(`  共 ${seen.size} 种 / ${scenes.length} 个场景`);

for (const w of warns) console.log("⚠  " + w);
for (const n of notes) console.log("ℹ  " + n);
for (const e of errors) console.error("✗  " + e);

process.exit(errors.length ? 1 : 0);
