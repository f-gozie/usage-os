import { useEffect, useState } from "react";

import { AppPicker } from "@/components/settings/AppPicker";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { RadioGroup } from "@/components/ui/RadioGroup";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TextInput } from "@/components/ui/TextInput";
import { useInstalledApps } from "@/hooks/useInstalledApps";
import { createExclusion } from "@/lib/tauri";
import { strings } from "@/locales";

const t = strings.settings.exclusionEditor;

type MatchType = "app" | "site" | "title";
type Mode = "exclude" | "private";

export interface ExclusionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export function ExclusionModal({ open, onClose, onSaved }: ExclusionModalProps) {
  const apps = useInstalledApps();
  const [matchType, setMatchType] = useState<MatchType>("app");
  const [pattern, setPattern] = useState("");
  const [mode, setMode] = useState<Mode>("exclude");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMatchType("app");
    setPattern("");
    setMode("exclude");
    setError(null);
  }, [open]);

  // For the App type, the picker drives `pattern` as a single selection.
  const appSelected = matchType === "app" && pattern ? new Set([pattern.toLowerCase()]) : new Set<string>();
  const toggleApp = (name: string) =>
    setPattern((p) => (p.toLowerCase() === name.toLowerCase() ? "" : name));

  const submit = async () => {
    if (!pattern.trim()) {
      setError(matchType === "app" ? t.pickApp : t.empty);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createExclusion(matchType, pattern.trim(), mode);
      await onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.add}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {strings.settings.cancel}
          </Button>
          <Button onClick={submit} disabled={saving || !pattern.trim()}>
            {t.add}
          </Button>
        </>
      }
    >
      <div>
        <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          {t.whatToMatch}
        </span>
        <SegmentedControl
          aria-label={t.matchTypeLabel}
          value={matchType}
          onChange={(v) => {
            setMatchType(v as MatchType);
            setPattern(""); // switching kind clears the picked app / typed text
          }}
          options={[
            { value: "app", label: t.app },
            { value: "site", label: t.website },
            { value: "title", label: t.windowTitle },
          ]}
        />
      </div>

      {matchType === "app" ? (
        <div>
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            {t.app}
          </span>
          <AppPicker apps={apps} selected={appSelected} onToggle={toggleApp} />
        </div>
      ) : (
        <div>
          <TextInput
            label={matchType === "site" ? t.siteLabel : t.titleLabel}
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            autoFocus
            placeholder={matchType === "site" ? t.sitePlaceholder : t.titlePlaceholder}
          />
          <p className="mt-2 text-xs text-muted">
            {(matchType === "site" ? t.siteHelp : t.titleHelp)((text) => (
              <span className="font-semibold text-fg">{text}</span>
            ))}
          </p>
        </div>
      )}

      <div>
        <span className="mb-2.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          {t.how}
        </span>
        <RadioGroup
          aria-label={t.modeLabel}
          value={mode}
          onChange={(v) => setMode(v as Mode)}
          options={[
            { value: "exclude", label: t.exclude, description: t.excludeDescription },
            { value: "private", label: t.private, description: t.privateDescription },
          ]}
        />
      </div>

      {error && <p className="text-[11px] font-semibold text-c-research">{error}</p>}
    </Modal>
  );
}
