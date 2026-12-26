import { t, tk } from "../../lib/i18n";
import { practicePluginIds, type PracticePlugin } from "../../lib/practicePlugins";
import { useApp } from "../../store";
import { Segmented } from "../ui";
import { Group, Row } from "./parts";

const labels: Record<PracticePlugin, [string, string]> = {
  dialogue: [tk("接话对练"), tk("从「跟读」选择角色。听完对方再接话，最后回放整段对话。")],
  pitch: [tk("音高对照"), tk("录完一句，在录音卡片切到「音高」，点字听两种读法。")],
  phrases: [tk("跨节目听辨"), tk("从侧栏搜索当前文件夹的字幕，听同一表达在不同音频里的用法。")],
  scenes: [tk("情景课"), tk("从侧栏打开自带的英语短对话，离线练习点单、改约和问路。")],
};

export function PracticePlugins() {
  const disabled = useApp((s) => s.settings.disabledPracticePlugins);
  const toggle = useApp((s) => s.setPracticePlugin);
  return (
    <Group title={t("内置练习插件")}>
      {practicePluginIds.map((id) => {
        const [name, help] = labels[id];
        return (
          <Row key={id} title={t(name)} description={t(help)}>
            <Segmented small className="w-[116px] shrink-0" label={t(name)} value={!disabled?.includes(id)}
              choices={[{ value: true, label: t("开") }, { value: false, label: t("关") }]}
              onChange={(enabled) => toggle(id, enabled)} />
          </Row>
        );
      })}
    </Group>
  );
}
