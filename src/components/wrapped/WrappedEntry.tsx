import { useEffect, useState } from "react";

import { Pill } from "@/components/settings/primitives";
import { useWrappedOffer } from "@/hooks/useWrappedData";
import { getSettings, updateSetting } from "@/lib/tauri";
import { strings } from "@/locales";

const t = strings.views.wrapped;

/**
 * The way in to the Wrapped (D80): one row, shown in December and January. On the Day view it
 * can be hidden for the year; in the Calendar it stays, so there is always a way back to it.
 */
export function WrappedEntry({
  onOpen,
  dismissible = false,
}: {
  onOpen: (year: number) => void;
  dismissible?: boolean;
}) {
  const year = useWrappedOffer();
  const hiddenKey = year == null ? null : `wrapped_hidden_${year}`;
  // Until the setting has been read, a row that may be hidden stays out of sight.
  const [hidden, setHidden] = useState(dismissible);

  useEffect(() => {
    if (!dismissible || hiddenKey == null) return;
    void getSettings()
      .then((rows) => setHidden(rows.some((r) => r.key === hiddenKey && r.value === "1")))
      .catch(() => setHidden(false));
  }, [dismissible, hiddenKey]);

  if (year == null || hiddenKey == null || hidden) return null;

  return (
    <div className="mb-3.5 flex items-center gap-3 border-2 border-edge bg-surface px-3 py-2.5">
      <div className="flex-1">
        <div className="font-display text-base uppercase tracking-[0.03em]">{t.entryTitle(year)}</div>
        <div className="text-sm text-muted">{t.entryDescription}</div>
      </div>
      {dismissible && (
        <button
          type="button"
          className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted hover:text-fg"
          onClick={() => {
            setHidden(true);
            void updateSetting(hiddenKey, "1").catch(() => undefined);
          }}
        >
          {t.hide}
        </button>
      )}
      <Pill onClick={() => onOpen(year)}>{t.open}</Pill>
    </div>
  );
}
