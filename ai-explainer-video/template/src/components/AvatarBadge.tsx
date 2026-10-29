import React from "react";
import { Img, Loop, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { COLORS, FPS } from "../data/defaults";

interface AvatarBadgeProps {
  src?: string;
  label?: string;
  cx: number;
  cy: number;
  r: number;
}

/**
 * 头像取景：与「视频模板3」完全一致 —— `object-fit: cover` 原生取景（半身出镜，含肩膀/手势）
 * 模板3 的 .avatarVideo 就是 { width:100%; height:100%; object-fit:cover }，不做任何放大/偏移。
 * 之前擅自改成「脸心放大特写（只取头部）」导致与模板不统一，已revert。
 */
const AVATAR_LOOP_FRAMES = Math.round(17.166 * FPS); // 源头像 515 帧 @30fps

/**
 * 右上角小圆头像（安全位：与频道头标题错开，绝不遮挡）
 *  - 圆形容器：position:relative + borderRadius + overflow:hidden + clipPath 四重保证裁切成圆
 *    （只写 borderRadius/overflow 时，内部绝对定位的视频会逃出裁切 → 显示成方块，这是踩过的坑）
 *  - 白色描边圆环覆盖在视频之上，避免描边被裁切
 *  - 动效：spring 弹入 + 青绿光环呼吸 + 右下「在线」脉冲点
 */
export const AvatarBadge: React.FC<AvatarBadgeProps> = ({ src, label = "讲者", cx, cy, r }) => {
  const frame = useCurrentFrame();

  // 静态常显（不做入场 spring），保证视频首帧（封面）就有头像
  const scale = 1;
  const opacity = 1;

  // 光环呼吸（2.4s 一个周期）
  const breath = 0.5 + 0.5 * Math.sin((frame / FPS) * (Math.PI * 2) / 2.4);
  const ringScale = 1 + breath * 0.06;
  const ringOpacity = 0.35 + breath * 0.35;

  // 在线脉冲
  const pulse = (frame % 45) / 45;
  const dotR = 10 + pulse * 8;
  const dotOp = 0.5 * (1 - pulse);

  // 「在线」徽标位置：圆心外沿 45° 处
  const dotC = r * 2 * 0.5 + r * 0.7071;

  const isVideo = !!src && src.toLowerCase().endsWith(".mp4");

  return (
    <div
      style={{
        position: "absolute",
        left: cx - r,
        top: cy - r,
        width: r * 2,
        height: r * 2,
        borderRadius: "50%",
        boxShadow: "0 12px 30px rgba(15, 81, 60, 0.24)",
        transform: `scale(${scale})`,
        opacity,
        transformOrigin: "center",
      }}
    >
      {/* 青绿呼吸光环 */}
      <div
        style={{
          position: "absolute",
          inset: -8,
          borderRadius: "50%",
          border: `3px solid ${COLORS.teal}`,
          transform: `scale(${ringScale})`,
          opacity: ringOpacity,
        }}
      />

      {/* 圆形裁切区（视频/图片只能在这里面显示） */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          overflow: "hidden",
          clipPath: "circle(50%)",
          backgroundColor: "#143d31",
        }}
      >
        {src ? (
          isVideo ? (
            // 照模板3验证过的写法：<Loop> 包 <OffthreadVideo>，直接播原文件（渲染不丢帧）
            <Loop durationInFrames={AVATAR_LOOP_FRAMES}>
              <OffthreadVideo
                src={staticFile(src)}
                muted
                volume={0}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            </Loop>
          ) : (
            <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          )
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: `radial-gradient(circle at 50% 35%, #2f6b58 0%, #143d31 70%)`,
              color: "#9fe3d3",
              fontSize: r * 0.28,
              fontWeight: 600,
            }}
          >
            <svg width={r * 0.9} height={r * 0.9} viewBox="0 0 120 120">
              <circle cx="60" cy="46" r="22" fill="#4d8f7c" />
              <path d="M 18 116 Q 18 80 60 80 Q 102 80 102 116 Z" fill="#4d8f7c" />
            </svg>
            <div style={{ marginTop: 2, color: "#9fe3d3" }}>{label}</div>
          </div>
        )}
      </div>

      {/* 白色描边圆环（覆盖在视频边缘之上，保证描边完整不被裁切） */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: "5px solid #ffffff",
        }}
      />

      {/* 右下「在线」脉冲点 */}
      <div
        style={{
          position: "absolute",
          left: dotC - 15,
          top: dotC - 15,
          width: 30,
          height: 30,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 15 - dotR,
            top: 15 - dotR,
            width: dotR * 2,
            height: dotR * 2,
            borderRadius: "50%",
            backgroundColor: COLORS.teal,
            opacity: dotOp,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 6,
            top: 6,
            width: 18,
            height: 18,
            borderRadius: "50%",
            backgroundColor: COLORS.teal,
            border: "3px solid #ffffff",
          }}
        />
      </div>
    </div>
  );
};
