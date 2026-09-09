import { Composition, type CalculateMetadataFunction } from "remotion";
import { ComponentLibraryDemo, DemoSample20s, DynamicAvatarTemplate } from "./Template";
import { normalizeVideoData } from "./core/input-adapter";
import { DataDrivenDynamicAvatarTemplate } from "./engine/DataDrivenDynamicAvatarTemplate";
import type { GenericVideoData, TemplateProps } from "./schema/video-schema";
import content from "../content.json";
import example from "./data/example-video.json";

const FPS = 30;
const data = normalizeVideoData(content as TemplateProps);
const durationInFrames = data.scenes.reduce((sum, scene) => sum + scene.durationFrames, 0);
const exampleData = example as GenericVideoData;
const exampleDuration = exampleData.scenes.reduce((sum, scene) => sum + scene.durationInFrames, 0);
const InputDynamicAvatarTemplate: React.FC<Record<string, unknown>> = (input) => (
  <DataDrivenDynamicAvatarTemplate {...(input as GenericVideoData)} />
);
const calculateInputMetadata: CalculateMetadataFunction<Record<string, unknown>> = ({ props }) => {
  const input = props as GenericVideoData;
  return {
    durationInFrames: input.scenes.reduce((sum, scene) => sum + scene.durationInFrames, 0),
    fps: input.meta.fps ?? FPS,
    width: 1080,
    height: 1440,
    props,
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="DynamicAvatarTemplate"
        component={DynamicAvatarTemplate}
        durationInFrames={durationInFrames}
        fps={FPS}
        width={1080}
        height={1440}
        defaultProps={data}
      />
      <Composition
        id="DynamicAvatarDataExample"
        component={DataDrivenDynamicAvatarTemplate}
        durationInFrames={exampleDuration}
        fps={FPS}
        width={1080}
        height={1440}
        defaultProps={exampleData}
      />
      <Composition
        id="DynamicAvatarDataInput"
        component={InputDynamicAvatarTemplate}
        durationInFrames={exampleDuration}
        fps={FPS}
        width={1080}
        height={1440}
        defaultProps={exampleData as GenericVideoData & Record<string, unknown>}
        calculateMetadata={calculateInputMetadata}
      />
      <Composition
        id="ComponentLibraryDemo"
        component={ComponentLibraryDemo}
        durationInFrames={2010}
        fps={FPS}
        width={1080}
        height={1440}
      />
      {/* 20 秒成片样片：封面 3s + 正文 4×3s + 片尾 5s = 600 帧，含旁白与配乐 */}
      <Composition
        id="DemoSample20s"
        component={DemoSample20s}
        durationInFrames={600}
        fps={FPS}
        width={1080}
        height={1440}
      />
    </>
  );
};
