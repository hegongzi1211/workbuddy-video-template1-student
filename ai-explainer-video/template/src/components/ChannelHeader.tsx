import React from "react";
import { COLORS, FONTS, LAYOUT } from "../data/defaults";
import { AvatarBadge } from "./AvatarBadge";

interface ChannelHeaderProps {
  titleMain: string;
  titleHighlight?: string;
  channelTag?: string;
  avatarSrc?: string;
  avatarLabel?: string;
  /**
   * 隐藏右上小头像（片尾用）
   * 照模板3：常驻小头像在片尾让位给「片尾卡的中央大头像」，避免同屏两个头像。
   */
  hideAvatar?: boolean;
}

/**
 * 频道头（全片固定 · 静态）
 *  - 左上：本期主题胶囊
 *  - 右上：小圆头像（安全位，与标题错开）
 *  - 下方：深绿衬线大标题两行，第二行青绿高亮 + 划线
 *
 * 说明：为满足「封面放视频首帧」，频道头改为**静态常显**（不做入场动画），
 * 与参考视频一致（参考里频道头是固定框架、不参与入场）。这样 frame 0 即完整。
 */
export const ChannelHeader: React.FC<ChannelHeaderProps> = ({
  titleMain,
  titleHighlight,
  channelTag = "本期主题",
  avatarSrc,
  avatarLabel,
  hideAvatar = false,
}) => {
  /**
   * 标题字号按可用宽度自适应。
   *
   * 为什么：LAYOUT.title.w 收到 550（让内容在整幅 1080 里左右居中）之后，
   * 像「一分钟自动总结爆款视频」这种 12 字长标题按 54px 排会到 648px —— 直接顶进右上头像区。
   * 两行标题取较长的那行反算字号，保证永远落在 550 以内；短标题算出来仍 ≥54，取 54 不变。
   * 注意这是**固定文本**的自适应（全片同一标题、字号不会变），跟字幕那种逐句跳字号是两回事。
   * ASCII 按 0.6 个中文字宽估（衬线大写字母比正文的 0.55 略宽）。
   */
  const titleLen = (s?: string) => {
    let u = 0;
    for (const ch of s || "") u += /[\x00-\xff]/.test(ch) ? 0.6 : 1;
    return u;
  };
  // ×0.97：实测衬线字体渲染宽度比估算宽约 2%，留一点余量，避免标题末端贴到头像。
  const titleSize = Math.min(
    LAYOUT.title.fontSize,
    Math.floor(
      (LAYOUT.title.w * 0.97) /
        Math.max(1, Math.max(titleLen(titleMain), titleLen(titleHighlight))),
    ),
  );

  return (
    <>
      {/* 本期主题胶囊 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.chip.x,
          top: LAYOUT.chip.y,
          height: LAYOUT.chip.h,
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: `0 ${LAYOUT.chip.padX}px`,
          borderRadius: LAYOUT.chip.h / 2,
          backgroundColor: COLORS.chipBg,
          border: `1.5px solid ${COLORS.tealSoft}`,
        }}
      >
        {/* 小图标 */}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M4 6h16M4 12h10M4 18h13" stroke={COLORS.tealDeep} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
        <span
          style={{
            fontFamily: FONTS.body,
            fontSize: LAYOUT.chip.fontSize,
            fontWeight: 600,
            color: COLORS.headerInk,
            letterSpacing: 1,
          }}
        >
          {channelTag}
        </span>
      </div>

      {/* 右上小圆头像（安全位；片尾隐藏，让位给中央大头像） */}
      {hideAvatar ? null : (
        <AvatarBadge src={avatarSrc} label={avatarLabel} cx={LAYOUT.avatar.cx} cy={LAYOUT.avatar.cy} r={LAYOUT.avatar.r} />
      )}

      {/* 大标题·第一行 */}
      <div
        style={{
          position: "absolute",
          left: LAYOUT.title.x,
          top: LAYOUT.title.y,
          width: LAYOUT.title.w,
          fontFamily: FONTS.display,
          fontSize: titleSize,
          lineHeight: LAYOUT.title.lineHeight,
          fontWeight: 800,
          color: COLORS.headerInk,
          letterSpacing: 1,
          whiteSpace: "nowrap",
        }}
      >
        {titleMain}
      </div>

      {/* 大标题·第二行（青绿高亮 + 划线） */}
      {titleHighlight ? (
        <div
          style={{
            position: "absolute",
            left: LAYOUT.title.x,
            top: LAYOUT.title.y + titleSize * LAYOUT.title.lineHeight,
          }}
        >
          <div style={{ position: "relative", display: "inline-block" }}>
            <span
              style={{
                position: "relative",
                zIndex: 1,
                fontFamily: FONTS.display,
                fontSize: titleSize,
                lineHeight: LAYOUT.title.lineHeight,
                fontWeight: 800,
                color: COLORS.headerInk,
                letterSpacing: 1,
                whiteSpace: "nowrap",
              }}
            >
              {titleHighlight}
            </span>
            {/* 青绿高亮划线 */}
            <div
              style={{
                position: "absolute",
                left: -4,
                bottom: titleSize * 0.16,
                height: titleSize * 0.34,
                width: "100%",
                backgroundColor: COLORS.teal,
                opacity: 0.32,
                borderRadius: 8,
                transformOrigin: "left center",
              }}
            />
          </div>
        </div>
      ) : null}
    </>
  );
};
