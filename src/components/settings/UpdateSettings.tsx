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
import { strings } from "@/locales";

const t = strings.settings.update;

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
    ? t.available(update.version)
    : status === "checking"
      ? t.checking
      : status === "uptodate"
        ? t.upToDate
        : status === "error"
          ? t.checkFailed
          : t.lookNow;

  return (
    <SettingGroup title={t.title}>
      <SettingRow
        label={t.automatic}
        description={t.automaticDescription}
      >
        <Toggle checked={enabled} onChange={toggle} aria-label={t.automatic} />
      </SettingRow>
      <SettingRow label={t.check} description={checkDescription}>
        {update ? (
          <Pill onClick={install} disabled={installing}>
            {installing ? t.installing : t.install(update.version)}
          </Pill>
        ) : (
          <Pill onClick={check} disabled={status === "checking"}>
            {t.checkNow}
          </Pill>
        )}
      </SettingRow>
    </SettingGroup>
  );
}
