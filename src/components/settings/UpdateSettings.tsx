import { useEffect, useState } from "react";

import { Pill, SettingGroup, SettingRow } from "@/components/settings/primitives";
import { Toggle } from "@/components/ui/Toggle";
import {
  autoUpdateEnabled,
  checkForUpdate,
  installUpdate,
  setAutoUpdateEnabled,
  type Update,
} from "@/lib/updater";

/**
 * The "Software update" settings section: the opt-in toggle (default OFF — D67), a one-line
 * honest disclosure of exactly what the check sends, and a manual "Check now" that works
 * regardless of the toggle. When a newer version is found, the button becomes "Install".
 */
export function UpdateSettings() {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState<"idle" | "checking" | "uptodate" | "error">("idle");
  const [update, setUpdate] = useState<Update | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    void autoUpdateEnabled().then(setEnabled).catch(() => undefined);
  }, []);

  const toggle = (on: boolean) => {
    setEnabled(on);
    void setAutoUpdateEnabled(on).catch(() => undefined);
  };

  const check = () => {
    setStatus("checking");
    setUpdate(null);
    void checkForUpdate()
      .then((u) => {
        if (u) {
          setUpdate(u);
          setStatus("idle");
        } else {
          setStatus("uptodate");
        }
      })
      .catch(() => setStatus("error"));
  };

  const install = () => {
    if (!update) return;
    setInstalling(true);
    void installUpdate(update).catch(() => setInstalling(false));
  };

  const checkDescription = update
    ? `Version ${update.version} is available.`
    : status === "checking"
      ? "检查中…"
      : status === "uptodate"
        ? "已是最新版本。"
        : status === "error"
          ? "检查失败，请稍后重试。"
          : "手动查询可用版本。";

  return (
    <SettingGroup title="软件更新">
      <SettingRow
        label="自动更新"
        description="本地中文版请保持关闭。官方更新会覆盖界面翻译。"
      >
        <Toggle checked={enabled} onChange={toggle} aria-label="自动更新" />
      </SettingRow>
      <SettingRow label="检查更新" description={checkDescription}>
        {update ? (
          <Pill onClick={install} disabled={installing}>
            {installing ? "安装中…" : `安装 ${update.version}`}
          </Pill>
        ) : (
          <Pill onClick={check} disabled={status === "checking"}>
            立即检查
          </Pill>
        )}
      </SettingRow>
    </SettingGroup>
  );
}
