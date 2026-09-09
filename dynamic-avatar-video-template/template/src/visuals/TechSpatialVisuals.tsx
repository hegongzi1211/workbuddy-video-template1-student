import { Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import type { Scene } from "../schema/video-schema";

const ACCENTS = ["#20ff8f", "#00d7ff", "#ff3796", "#ffbd26"];
const POSITIONS = [
  { x: 80, y: 82, z: 8 },
  { x: 505, y: 58, z: 58 },
  { x: 130, y: 300, z: 94 },
  { x: 555, y: 285, z: 128 },
  { x: 335, y: 190, z: 168 },
];

const revealAt = (frame: number, cue: number, duration = 18) => interpolate(frame, [cue, cue + duration], [0, 1], {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
  easing: Easing.out(Easing.cubic),
});

const activeIndexAt = (frame: number, cues: number[]) => cues.reduce((active, cue, index) => frame >= cue ? index : active, 0);

export const SpatialPipelineVisual: React.FC<{ scene: Scene; cueFrames: number[] }> = ({ scene, cueFrames }) => {
  const frame = useCurrentFrame();
  const items = scene.cards ?? [];
  const activeIndex = activeIndexAt(frame, cueFrames);
  const progress = items.length <= 1 ? 1 : (activeIndex + revealAt(frame, cueFrames[activeIndex] ?? 0)) / (items.length - 1);

  return (
    <div className="techSpatialStage techSpatialPipeline">
      <div className="techDepthGrid" style={{ translate: `0 ${interpolate(frame, [0, scene.durationFrames], [0, 12])}px` }} />
      <svg className="techSpatialLinks" viewBox="0 0 900 520" preserveAspectRatio="none">
        <path d="M155 140 C300 70 430 110 585 125 S760 250 630 345 S350 430 205 355" pathLength="1" />
        <path className="isLive" d="M155 140 C300 70 430 110 585 125 S760 250 630 345 S350 430 205 355" pathLength="1" style={{ strokeDashoffset: 1 - Math.min(1, progress) }} />
      </svg>
      {items.slice(0, 5).map((item, index) => {
        const cue = cueFrames[index] ?? 0;
        const reveal = revealAt(frame, cue);
        const active = index === activeIndex;
        const position = POSITIONS[index];
        const accent = ACCENTS[index % ACCENTS.length];
        return (
          <div
            className={`techSpatialModule${active ? " isActive" : ""}`}
            key={item.label}
            style={{
              opacity: reveal,
              transform: `translate3d(${position.x}px, ${position.y + (1 - reveal) * 52}px, ${position.z + (active ? 34 : 0)}px) rotateX(${10 - reveal * 5}deg) rotateY(${-18 + reveal * 8}deg) scale(${0.9 + reveal * 0.1})`,
              ["--accent" as string]: accent,
            }}
          >
            <div className="techModuleTop"><span>{item.label}</span><i /></div>
            <strong>{item.title}</strong>
            <small>{item.subtitle}</small>
            <div className="techModuleDepth" />
          </div>
        );
      })}
      <div className="techSpatialCore" style={{ transform: `translate3d(410px, 220px, ${190 + progress * 35}px) scale(${0.92 + progress * 0.08})` }}>
        <i /><b>{String(activeIndex + 1).padStart(2, "0")}</b><span>LIVE FLOW</span>
      </div>
    </div>
  );
};

export const DeviceStackVisual: React.FC<{ scene: Scene; cueFrames: number[] }> = ({ scene, cueFrames }) => {
  const frame = useCurrentFrame();
  const items = scene.cards ?? [];
  const activeIndex = activeIndexAt(frame, cueFrames);
  const active = items[activeIndex] ?? items[0];
  const focus = revealAt(frame, cueFrames[activeIndex] ?? 0, 22);
  const camera = interpolate(frame, [0, scene.durationFrames], [-8, 8], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });

  return (
    <div className="techDeviceStage">
      <div className="techDeviceBack techDeviceBackTwo" style={{ transform: `translate3d(118px, 56px, -100px) rotateY(-18deg) rotateX(5deg) translateX(${camera * 0.4}px)` }} />
      <div className="techDeviceBack" style={{ transform: `translate3d(76px, 28px, -52px) rotateY(-14deg) rotateX(4deg) translateX(${camera * 0.7}px)` }} />
      <div className="techDevice" style={{ transform: `translate3d(24px, 0, 20px) rotateY(${-9 + focus * 3}deg) rotateX(${3 - focus * 2}deg) translateX(${camera}px)` }}>
        <div className="techDeviceBar"><i /><i /><i /><span>CONTENT VIEW / 0{activeIndex + 1}</span></div>
        <div className="techDeviceScreen">
          {scene.src ? <Img src={staticFile(scene.src)} /> : (
            <div className="techDeviceMock">
              <aside><i /><i /><i /><i /></aside>
              <main><span /><div><b /><b /><b /></div><em /></main>
            </div>
          )}
          <div className="techDeviceScan" style={{ top: `${12 + focus * 66}%` }} />
        </div>
      </div>
      <div className="techDeviceCallout" style={{ opacity: focus, transform: `translate3d(610px, ${238 + (1 - focus) * 30}px, 70px)` }}>
        <span>{active?.label ?? "01"}</span>
        <strong>{active?.title}</strong>
        <small>{active?.subtitle}</small>
        <i style={{ scale: `${focus} 1` }} />
      </div>
    </div>
  );
};

export const HologramNetworkVisual: React.FC<{ scene: Scene; cueFrames: number[] }> = ({ scene, cueFrames }) => {
  const frame = useCurrentFrame();
  const items = scene.cards ?? [];
  const activeIndex = activeIndexAt(frame, cueFrames);
  const drift = interpolate(frame, [0, scene.durationFrames], [-5, 5], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });

  return (
    <div className="techHologramStage" style={{ transform: `rotateX(2deg) rotateY(${drift * 0.22}deg)` }}>
      <svg className="techHologramLinks" viewBox="0 0 900 520">
        {items.slice(1, 5).map((item, index) => {
          const draw = revealAt(frame, cueFrames[index + 1] ?? 0, 24);
          const target = POSITIONS[index + 1];
          return <line key={item.label} x1="450" y1="255" x2={target.x + 90} y2={target.y + 45} pathLength="1" style={{ strokeDashoffset: 1 - draw }} />;
        })}
      </svg>
      <div className="techHologramCore"><i /><i /><b>HGZ</b><span>KNOWLEDGE CORE</span></div>
      {items.slice(0, 5).map((item, index) => {
        const reveal = revealAt(frame, cueFrames[index] ?? 0);
        const active = index === activeIndex;
        const position = POSITIONS[index];
        return (
          <div
            className={`techHologramNode${active ? " isActive" : ""}`}
            key={item.label}
            style={{
              opacity: reveal,
              transform: `translate3d(${position.x}px, ${position.y}px, ${position.z + (active ? 80 : 0)}px) scale(${0.82 + reveal * 0.18})`,
              ["--accent" as string]: ACCENTS[index % ACCENTS.length],
            }}
          >
            <span>{item.label}</span><strong>{item.title}</strong><small>{item.subtitle}</small><i />
          </div>
        );
      })}
    </div>
  );
};
