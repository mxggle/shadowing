import { useApp } from "../store";

/** Local extensions that need the native player. Only opt-outs are persisted, so
 * users upgrading from older versions see all available practice modes. */
export const practicePluginIds = ["dialogue", "pitch", "phrases", "scenes"] as const;
export type PracticePlugin = (typeof practicePluginIds)[number];

export function usePracticePlugin(id: PracticePlugin) {
  return useApp((s) => !s.settings.disabledPracticePlugins?.includes(id));
}
