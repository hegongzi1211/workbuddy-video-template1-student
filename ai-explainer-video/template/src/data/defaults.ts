/**
 * 讲解视频模板（青绿科技风）—— 数据驱动 schema + 版面常量
 *
 * 版面（1080×1920 竖屏，参考「WorkBuddy 复刻爆款」原片骨架）：
 *  - y=0-260     上留白（必须等于下留白，见 CONTENT_BOX）
 *  - y=260-440   频道头区：本期主题胶囊 + 右上小圆头像 + 深绿衬线大标题
 *  - y=450-1497  主体白卡（圆角大卡）：卡头(序号+kicker+页码) + 大数字水印 + 标题
 *                + 标签胶囊 + 内容要点（逐条 stagger）+ 底部实时进度条
 *  - y=1521-1595 底部字幕胶囊
 *  - y=1615-1652 页脚品牌条（分隔线 + 文字）
 *  - y=1660-1920 下留白（= 上留白 260）
 *
 * 动效由组件层实现：场景卡进出场过渡、卡内元素 stagger、进度条实时增长、背景光斑漂移。
 */

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

/**
 * 配色：只换「背景层」（底 + 光斑 + 频道头/页脚文字），卡片体系（白卡 + 深色字）保持不动。
 * 改 ACTIVE_THEME 一行即可整片换肤，四套可选：
 *  - pure     纯白（底 + 卡同为 #ffffff，靠细描边与投影分层；干净、不显旧）
 *  - obsidian 曜石深墨绿（默认，与参考片的白底拉开距离）
 *  - mist     晨雾暖米（纸感温润，避开科技浅绿）
 *  - ink      墨蓝（冷调）
 *  - mint     原浅青绿（参考片同款，作回退）
 */
export type ThemeName = "obsidian" | "mist" | "ink" | "mint" | "pure";
export const ACTIVE_THEME: ThemeName = "pure";

interface Palette {
  /** 背景渐变（上/中/下） */
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  /** 背景漂移光斑（两颗，rgba） */
  glowA: string;
  glowB: string;
  /** 页脚分隔线（linear-gradient 字符串） */
  lineFade: string;

  card: string;
  cardShadow: string;
  /**
   * 卡片描边。纯白主题下「白底 + 白卡」靠它分层，
   * 深色主题下设为 transparent 即可。
   */
  cardBorder: string;
  /** 卡内要点行底（纯白底上用中性浅灰，避免发绿/发黄） */
  rowBg: string;

  ink: string; // 卡内主文字
  inkSoft: string; // 卡内次要文字
  inkFaint: string; // 卡内更淡（页码、水印）

  greenDeep: string; // 卡内深绿标题
  teal: string; // 品牌青绿
  tealDeep: string;
  tealSoft: string;
  tealGhost: string;

  line: string;
  /** 频道头胶囊底 */
  chipBg: string;

  /** 频道头文字（位于背景上，随主题反转明暗） */
  headerInk: string;
  /** 页脚文字（位于背景上） */
  footerInk: string;
}

const MINT: Palette = {
  bgTop: "#e7f5ef",
  bgMid: "#f2fbf7",
  bgBottom: "#fbfdfc",
  glowA: "rgba(22, 206, 176, 0.17)",
  glowB: "rgba(14, 168, 143, 0.13)",
  lineFade:
    "linear-gradient(90deg, rgba(22,206,176,0.45) 0%, rgba(22,206,176,0.12) 58%, rgba(22,206,176,0) 100%)",

  card: "#ffffff",
  cardShadow: "rgba(15, 81, 60, 0.10)",
  cardBorder: "transparent",
  rowBg: "#f5fbf9",

  ink: "#122019",
  inkSoft: "#5f716b",
  inkFaint: "#9aaba4",

  greenDeep: "#0f513c",
  teal: "#16ceb0",
  tealDeep: "#0ea88f",
  tealSoft: "#d9f5ee",
  tealGhost: "#eaf7f2",

  line: "#e4efeb",
  chipBg: "#eef7f4",
  headerInk: "#0f513c",
  footerInk: "#9aaba4",
};

const OBSIDIAN: Palette = {
  bgTop: "#04120f",
  bgMid: "#0a231d",
  bgBottom: "#11332b",
  glowA: "rgba(22, 206, 176, 0.22)",
  glowB: "rgba(14, 168, 143, 0.16)",
  lineFade:
    "linear-gradient(90deg, rgba(22,206,176,0.62) 0%, rgba(22,206,176,0.18) 58%, rgba(22,206,176,0) 100%)",

  card: "#ffffff",
  cardShadow: "rgba(0, 0, 0, 0.34)",
  cardBorder: "transparent",
  rowBg: "#f5fbf9",

  ink: "#122019",
  inkSoft: "#5f716b",
  inkFaint: "#9aaba4",

  greenDeep: "#0f513c",
  teal: "#16ceb0",
  tealDeep: "#0ea88f",
  tealSoft: "#d9f5ee",
  tealGhost: "#eaf7f2",

  line: "#e4efeb",
  chipBg: "rgba(255, 255, 255, 0.10)",
  headerInk: "#eaf6f2",
  footerInk: "#7f9b92",
};

const MIST: Palette = {
  bgTop: "#f7f4ee",
  bgMid: "#f1ece3",
  bgBottom: "#e7e2d7",
  glowA: "rgba(198, 156, 96, 0.20)",
  glowB: "rgba(22, 206, 176, 0.10)",
  lineFade:
    "linear-gradient(90deg, rgba(22,206,176,0.50) 0%, rgba(198,156,96,0.20) 58%, rgba(198,156,96,0) 100%)",

  card: "#fffdf8",
  cardShadow: "rgba(70, 55, 30, 0.12)",
  cardBorder: "rgba(70, 55, 30, 0.10)",
  rowBg: "#f7f4ee",

  ink: "#1a1712",
  inkSoft: "#6a6259",
  inkFaint: "#a2988a",

  greenDeep: "#0f513c",
  teal: "#16ceb0",
  tealDeep: "#0ea88f",
  tealSoft: "#d9f5ee",
  tealGhost: "#eaf7f2",

  line: "#e8e2d8",
  chipBg: "#f0e9dd",
  headerInk: "#23413a",
  footerInk: "#8a8578",
};

const INK: Palette = {
  bgTop: "#080f1a",
  bgMid: "#101d2f",
  bgBottom: "#17263c",
  glowA: "rgba(22, 206, 176, 0.20)",
  glowB: "rgba(64, 132, 255, 0.14)",
  lineFade:
    "linear-gradient(90deg, rgba(22,206,176,0.60) 0%, rgba(64,132,255,0.18) 58%, rgba(64,132,255,0) 100%)",

  card: "#ffffff",
  cardShadow: "rgba(0, 0, 0, 0.36)",
  cardBorder: "transparent",
  rowBg: "#f5fbf9",

  ink: "#122019",
  inkSoft: "#5f716b",
  inkFaint: "#9aaba4",

  greenDeep: "#0f513c",
  teal: "#16ceb0",
  tealDeep: "#0ea88f",
  tealSoft: "#d9f5ee",
  tealGhost: "#eaf7f2",

  line: "#e4efeb",
  chipBg: "rgba(255, 255, 255, 0.10)",
  headerInk: "#e9f1f6",
  footerInk: "#7e8fa1",
};

/**
 * 纯白：底与卡同为 #ffffff，层次靠「细描边 + 投影」拉开。
 * 文字全部换成中性灰阶（去掉米黄/暖灰），只保留品牌青绿作点缀。
 */
const PURE: Palette = {
  bgTop: "#ffffff",
  bgMid: "#ffffff",
  bgBottom: "#ffffff",
  // 光斑压到几乎看不见：纯白底上任何色晕都会显脏
  glowA: "rgba(22, 206, 176, 0.07)",
  glowB: "rgba(15, 81, 60, 0.05)",
  lineFade:
    "linear-gradient(90deg, rgba(22,206,176,0.45) 0%, rgba(15,23,42,0.12) 58%, rgba(15,23,42,0) 100%)",

  card: "#ffffff",
  cardShadow: "rgba(15, 23, 42, 0.13)",
  cardBorder: "rgba(15, 23, 42, 0.12)",
  rowBg: "#f6f8fa",

  ink: "#111418",
  inkSoft: "#5b6470",
  inkFaint: "#98a2ae",

  greenDeep: "#0f513c",
  teal: "#16ceb0",
  tealDeep: "#0ea88f",
  tealSoft: "#d9f5ee",
  tealGhost: "#eef7f4",

  line: "#e6eaef",
  chipBg: "#f4f7fa",
  headerInk: "#0f513c",
  footerInk: "#9aa4b0",
};

const THEMES: Record<ThemeName, Palette> = {
  obsidian: OBSIDIAN,
  mist: MIST,
  ink: INK,
  mint: MINT,
  pure: PURE,
};

export const COLORS: Palette = THEMES[ACTIVE_THEME];

/** 字体 */
export const FONTS = {
  /** 标题：衬线粗体（还原原片深绿衬线感） */
  display: '"Songti SC", "STSong", "Source Han Serif SC", "Noto Serif SC", serif',
  /** 正文：无衬线 */
  body: '"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif',
};

/** 区域绝对坐标 */
/**
 * 3:4 安全区：画面是 9:16（1080×1920），内容收进**垂直居中的 1080×1440 区域**
 * （上 240 / 下 1680），这样平台按 3:4 中心裁切、或在 3:4 容器里展示时，内容不会被切掉。
 */
export const SAFE = { top: 240, bottom: 1680, height: 1440 };

/**
 * 平台 UI 遮挡区（抖音竖屏全屏，1080×1920 原画）
 *
 * 关键认知（错判过一次，别再犯）：抖音右侧那列点赞/评论/分享按钮是**浮在视频之上的 UI**，
 * 视频本身是按 1080 全幅铺满播放的，**画面并没有被裁掉**。
 * 所以「内容居中」必须相对**整幅 1080** 算，而不是相对「去掉按钮栏后的 918」。
 * 但内容右边界仍不能伸进按钮栏（会被图标压住），故按钮栏左缘 918 是**内容右界的硬上限**。
 *
 *   - 右侧 x≈918 起：点赞 / 评论 / 收藏 / 分享按钮栏（浮层）
 *   - 底部 y≈1520 起：作者信息 + 视频文案 + 音乐 + 评论输入框
 *   - 顶部无常驻 UI，只有约 100px 半透明状态栏 → 安全起点取 168
 */
export const VISIBLE = { left: 0, right: 918, top: 120, bottom: 1560 };

/**
 * 内容框：把画面四边留白压到最小，同时不踩右侧按钮栏。
 *
 * 关键一步认知（把上一版的死结解开了）：
 *   卡片是白的、卡片内还有 46px 内边距 → **文字右界 = 内容右界 − 46**。
 *   所以内容右界可以推到 960，文字仍只到 914 < 918，按钮图标压不到任何文字；
 *   被浮层盖住的只是卡片右侧那条空白边，视觉零损失。
 *   上一版把内容右界卡死在 918，等于白白把卡片缩窄 42px。
 *
 * 取内容宽 840 → x = 120，左右各 120（整幅完全对称）。纵向同样收紧：
 * 上 120（抖音顶部只有约 100px 半透明状态栏，无常驻按钮）、下 1560。
 * 四边留白从上一版的 162/162/168/400 压到 120/120/120/40 量级。
 */
export const PLATFORM_SAFE = { left: 84, right: 996, top: 120, bottom: 1560 };
/** 内容框宽度（= PLATFORM_SAFE.right − left） */
export const CONTENT_W = 912;

/**
 * 内容块纵向区间：**上下留白必须相等**（这是本轮整改的核心）。
 *
 * 老版实测（抽帧逐行扫描墨色）：
 *   全画面 上留白 120 / 下留白 377 → 差 257，内容明显靠上；
 *   按 3:4 裁切窗口（240..1680）看更糟：上 −120（频道头被切掉）/ 下 +137。
 * 根因：内容块中心在 (120+1543)/2 = 831，而画面中心是 1920/2 = 960。
 *
 * 关键认知：**3:4 裁切窗口（240..1680）的中心也是 960**，与全画面中心重合。
 * 所以只要内容块相对整幅 1920 垂直居中，两种口径下上下留白会**同时**相等，
 * 不需要在「抖音安全」和「3:4 安全」之间二选一。
 *
 * 上下留白取多少：**对称是硬要求，留白量要压到最小**。
 * 上一轮做到上下各 368 是过头了——实测总空白 732px，占画面 38%，
 * 内容块被压成一条窄带（卡片只有 835 高），用户反馈「内容全挤在中间、上下留白太多」。
 *
 * 权衡点：下留白越小，内容底越往下，越容易被抖音左下角的作者名+文案浮层（实测 y≈1560 起）压住。
 * 取 **260..1660（高 1400）→ 上下各留 260**，占画面 13.5%：
 * 卡片高度回到 1053（比 835 大 26%），画面明显更满；
 * 内容底 1660 比抖音浮层起点低 100px，代价是页脚那一行在抖音上可能被文案压住左侧，
 * 实测视频号/小红书无此浮层不受影响。要更保守就把 260 改成 300（只需改这一个数）。
 */
export const CONTENT_BOX = { top: 260, bottom: 1660, height: 1400 };

export const LAYOUT = {
  /** 频道头（贴内容块上沿） */
  chip: { x: 84, y: 260, h: 50, fontSize: 28, padX: 22 },
  /**
   * 头像：右上角圆头像。外沿 = r × 1.06 + 8 ≈ 84 → cx 899 / cy 340，
   * 右沿落在内容右界 996 内。纵向 256..424，与频道头文字同一带。
   * 标题宽度 620（右界 704 < 头像左沿 815），两者永不重叠。
   */
  avatar: { cx: 899, cy: 340, r: 72 },
  /** 深绿衬线大标题（两行：main + highlight） */
  title: { x: 84, y: 324, w: 620, fontSize: 52, lineHeight: 1.12 },

  /**
   * 主体白卡（450 → 1503）：912 × 1053。
   *
   * 高度由「字幕 + 页脚」从下往上倒推得出（见 subtitle / footer 注释），
   * 不是随手填的：CONTENT_BOX 定了内容底 1660，往上减掉页脚、字幕和三层间隙，
   * 剩下的全给卡片。改 CONTENT_BOX.top 时 card.h 必须跟着重算。
   */
  card: { x: 84, y: 450, w: 912, h: 1047, radius: 32, pad: 78 },
  /** 卡内内容框（相对卡片左上角）：= card.w − pad × 2 */
  inner: { x: 78, w: 756 },

  /** 卡内元素（相对卡片左上角；y 由 SceneLayer 按标题行数动态计算） */
  cardHeader: { x: 78, y: 46, noSize: 56 },
  /** 大数字水印：贴右上角（避开左侧 kicker 文字，不再和卡头撞在一起） */
  watermark: { x: 510, y: -26, fontSize: 220 },
  heading: { x: 78, y: 136, w: 756, fontSize: 58, lineHeight: 1.22 },
  subheading: { x: 78, w: 756, fontSize: 29, lineHeight: 1.4 },
  tags: { x: 78, gap: 12, fontSize: 26, padX: 20 },
  /** 内容区：底部预留 = 进度条 + 页码那一行 */
  body: { x: 78, w: 756, reserveBottom: 96 },
  /** 底部一行：左进度条 + 右页码 */
  progress: { x: 78, bottom: 66, h: 8, barW: 640, pageFontSize: 24, pageRight: 78 },

  /**
   * 底部字幕（与卡片左右对齐：x 120 / w 840）
   * fontSize 固定不随字数变化；textWidth = w − 胶囊左右 padding（26×2）= 单行可用宽度 788。
   * 切句器保证每行视觉宽度 ≤ 17.6，42px 下最宽 739 < 788，永远单行。
   *
   * 纵向从下往上倒推（内容底 = CONTENT_BOX.bottom = 1660，这是对称的锚点）：
   *   页脚文字底 ~1652（距底界留 8）→ 文字顶 1627 →（间隙 12）→ 页脚线 1615
   *   →（间隙 20）→ 字幕胶囊底 1595 → 胶囊顶 1521（高 = fontSize×1.2+24 = 74）
   *   →（间隙 24）→ 卡片底 1497
   * 三层间隙 24 / 20 / 12 是修「字幕和页脚挤在一块」时定的，别再改小。
   */
  subtitle: { x: 84, y: 1521, w: 912, textWidth: 860, fontSize: 42 },

  /** 页脚品牌条（线在上、文字在下，两者差 12px） */
  footer: { x: 84, y: 1627, w: 912, fontSize: 22, lineY: 1615 },
};

/**
 * 卡型
 *  - cover   封面卡（放视频首帧）
 *  - hook    引导语（照模板3 OpeningNarrative：问题页 → 方案页，两幕叙事）
 *  - hero    开场总览卡
 *  - skill   单个功能/技能卡
 *  - list    并列清单卡
 *  - outro   收尾总结卡
 *  - cta     评论区互动卡（固定放在片尾卡之前，引导评论）
 *  - endcard 片尾卡（照模板3 DemoOutro：大头像 + 关注 + 副标 + 底部条）
 */
export type SceneKind =
  | "cover"
  | "hook"
  | "hero"
  | "skill"
  | "list"
  | "outro"
  | "cta"
  | "endcard";

/**
 * 评论区互动卡配置
 *
 * 口令必须跟内容主题绑定（工具/Skill 类打「工具包」，流程类「SOP」，
 * 模板类「模板包」，提示词类「提示词」，避坑类「检查表」）。
 * 不要用「扣1」「扣666」这类泛口令——平台不推、也换不来真评论。
 */
export interface CommentCtaConfig {
  /** 卡头小标（如「评论区互动 · COMMENT」） */
  kicker?: string;
  /** 主标题（如「想要这期的工具包」） */
  title: string;
  /** 评论口令（2-4 字，如「工具包」） */
  keyword: string;
  /** 口令上方的引导语（默认「评论区打」） */
  lead?: string;
  /** 口令下方的承诺（如「我把打开路径和配置方法整理给你」） */
  offer?: string;
  /** 三枚要点胶囊 */
  items?: { title: string; note?: string }[];
  /** 底部补充行（如「一条条回，不群发」） */
  supportText?: string;
}

/** 引导语·方案页的流水线节点 */
export interface HookPanelItem {
  /** 左侧小标（如 "01"） */
  label: string;
  /** 节点名（如 "技能"） */
  title: string;
}

/** 引导语（两幕叙事）配置 */
export interface OpeningConfig {
  /** 问题页 → 方案页的切换帧（相对本场景起点） */
  switchFrame: number;
  /** 问题页标题行（可多行） */
  problemTitleLines: string[];
  /** 问题页青绿高亮行 */
  problemHighlight: string;
  /** 问题页描述 */
  problemDescription: string;
  /** 压力轨：痛点标签（建议 4-6 个，逐个点亮） */
  pressureItems: string[];
  /** 判定条·左标签 */
  verdictLabel: string;
  /** 判定条·右结论（青绿） */
  verdict: string;
  /** 方案页前缀（如 "打开这"） */
  solutionPrefix: string;
  /** 方案页超大数字（如 "6"） */
  solutionNumber: string;
  /** 方案页后缀（如 "个被低估的功能"） */
  solutionSuffix: string;
  /** 方案页流水线节点 */
  panelItems: HookPanelItem[];
  /** 方案页结果链（用 → 连接，如 ["技能","工作台","定时"]） */
  result: string[];
}

/** 片尾卡配置 */
export interface EndCardConfig {
  /** 顶部品牌字 */
  brandLine: string;
  /** 主标题前缀（如 "关注"） */
  titlePrefix: string;
  /** 主标题高亮名（如 "你的频道"） */
  titleName: string;
  /** 副标第一行 */
  subtitle1: string;
  /** 副标第二行 */
  subtitle2: string;
  /** 底部胶囊条 */
  bottomBar: string;
  /**
   * 幕一（收束语）→ 幕二（关注卡）的切换帧，相对本场景起点。
   * 必须对齐旁白真的念到「关注 + 频道名」的那一刻，否则会出现
   * 「关注卡已经亮出来、旁白还在讲上一段」的错位。
   */
  switchFrame?: number;
  /** 幕一·小标 */
  curtainKicker?: string;
  /** 幕一·收束语第一行（按旁白真实开口时刻淡入） */
  curtainLine1?: string;
  /** 幕一·收束语第二行（青绿高亮，按旁白真实开口时刻淡入） */
  curtainLine2?: string;
  /** 幕一底部：小方块个数（代表前面讲过的功能数），默认 6 */
  curtainPips?: number;
}

/** 要点条目 */
export interface Bullet {
  /** 要点标题 */
  title: string;
  /** 补充说明（可选） */
  desc?: string;
}

/** 单个场景（一段口播 + 一张卡 + 一条字幕） */
export interface Scene {
  /** 时长（帧），由 build_video.py 按 TTS 实际时长回填 */
  durationFrames: number;
  /** 本段口播稿（TTS 用，不显示） */
  narration?: string;

  /** 卡型：hero=钩子 / skill=单技能 / list=并列清单 / outro=收尾 */
  kind?: SceneKind;
  /** 序号（"01"），显示在卡头圆标 */
  no?: string;
  /** 卡头小字（如 "SKILL · 内容爆款拆解"） */
  kicker?: string;
  /** 卡内主标题 */
  heading: string;
  /** 封面卡专用：主标题第二行（超大字，如「10 大 Skill」）；其余卡型忽略 */
  headingBig?: string;
  /** 副标题 */
  subheading?: string;
  /** 主标题内的青绿高亮关键词 */
  keyword?: string;
  /** 内容要点（逐条 stagger 入场） */
  bullets?: Bullet[];
  /** 标签胶囊 */
  tags?: string[];

  /** 引导语（kind="hook" 时使用） */
  opening?: OpeningConfig;
  /** 评论区互动（kind="cta" 时使用） */
  commentCta?: CommentCtaConfig;
  /** 片尾卡配置（kind="endcard" 时使用） */
  endcard?: EndCardConfig;

  /** 底部字幕（口播当前句） */
  subtitle: string;
}

export interface ExplainerVideoProps {
  /** 频道头大标题·第一行（深绿衬线） */
  titleMain: string;
  /** 频道头大标题·第二行（青绿高亮 + 划线） */
  titleHighlight?: string;
  /** 左上胶囊文案（默认「本期主题」） */
  channelTag?: string;
  /** 头像（放 public/ 下的文件名），不填用占位 */
  avatarSrc?: string;
  /** 头像占位文字 */
  avatarLabel?: string;
  /** 整条旁白音轨（放 public/ 下），不填则无声 */
  audioSrc?: string;
  /** 原声音量（0-1），默认 1 */
  audioVolume?: number;
  /** 页脚品牌条·左（默认「你的频道名 · 你的Slogan」） */
  footerLeft?: string;
  /** 页脚品牌条·右（默认「AI 工具实操 · 每个都自己跑过」） */
  footerRight?: string;

  /** 封面卡·卡头左侧品牌串 */
  coverBrand?: string;
  /** 封面卡·卡头右侧徽标 */
  coverBadge?: string;
  /** 封面卡·底部编号胶囊个数（默认 10） */
  coverPips?: number;
  /** 封面卡·底部条署名（默认「你的频道名 · 你的Slogan」；不要出现「封面」字样） */
  coverFoot?: string;
  /** 封面卡停留帧数（默认 15 = 0.5s，仅作为片头闪现，不占时长） */
  coverFrames?: number;

  /** 场景序列 */
  scenes: Scene[];
}

/** 示例数据（单场景，用于快速预览） */
export const DEFAULT_PROPS: ExplainerVideoProps = {
  titleMain: "AI 工具",
  titleHighlight: "怎么讲清楚",
  channelTag: "本期主题",
  avatarSrc: undefined,
  avatarLabel: "你的名字",
  audioSrc: undefined,
  audioVolume: 1,
  scenes: [
    {
      durationFrames: 150,
      kind: "skill",
      no: "01",
      kicker: "SKILL · 内容爆款拆解",
      heading: "把一个爆款，拆成可复制的结构",
      subheading: "选题为什么有人看、开头靠什么抓人、哪段最能留住人",
      bullets: [
        { title: "丢一条爆款进去", desc: "视频链接 / 文件，它自己看完" },
        { title: "出来一张拆解表", desc: "选题 · 钩子 · 结构 · 留存点" },
        { title: "照着结构写新的", desc: "不是抄，是复用它的骨架" },
      ],
      tags: ["爆款拆解", "选题", "复用结构"],
      subtitle: "第一个，先把爆款拆明白",
    },
  ],
};
