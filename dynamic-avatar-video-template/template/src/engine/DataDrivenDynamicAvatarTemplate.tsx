import { DynamicAvatarTemplate } from "../Template";
import { adaptGenericVideoData } from "../core/input-adapter";
import type { GenericVideoData } from "../schema/video-schema";

export const DataDrivenDynamicAvatarTemplate: React.FC<GenericVideoData> = (data) => (
  <DynamicAvatarTemplate {...adaptGenericVideoData(data)} />
);
