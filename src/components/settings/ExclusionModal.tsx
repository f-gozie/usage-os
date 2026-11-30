import { useEffect, useState } from "react";

import { AppPicker } from "@/components/settings/AppPicker";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { RadioGroup } from "@/components/ui/RadioGroup";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TextInput } from "@/components/ui/TextInput";
import { useInstalledApps } from "@/hooks/useInstalledApps";
import { createExclusion } from "@/lib/tauri";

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
      setError(matchType === "app" ? "请先选择应用。" : "请输入匹配内容。");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createExclusion(matchType, pattern.trim(), mode);
      await onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "无法添加排除规则。");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="添加排除规则"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            取消
          </Button>
          <Button onClick={submit} disabled={saving || !pattern.trim()}>
            添加排除规则
          </Button>
        </>
      }
    >
      <div>
        <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          匹配对象
        </span>
        <SegmentedControl
          aria-label="匹配类型"
          value={matchType}
          onChange={(v) => {
            setMatchType(v as MatchType);
            setPattern(""); // switching kind clears the picked app / typed text
          }}
          options={[
            { value: "app", label: "应用" },
            { value: "site", label: "网站" },
            { value: "title", label: "窗口标题" },
          ]}
        />
      </div>

      {matchType === "app" ? (
        <div>
          <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            应用
          </span>
          <AppPicker apps={apps} selected={appSelected} onToggle={toggleApp} />
        </div>
      ) : (
        <div>
          <TextInput
            label={matchType === "site" ? "网址包含" : "窗口标题包含"}
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            autoFocus
            placeholder={matchType === "site" ? "chase.com" : "密码"}
          />
          <p className="mt-2 text-xs text-muted">
            Matches when the {matchType === "site" ? "web address" : "window title"}{" "}
            <span className="font-semibold text-fg">contains</span> this text — plain text, not a
            wildcard.
          </p>
        </div>
      )}

      <div>
        <span className="mb-2.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          处理方式
        </span>
        <RadioGroup
          aria-label="模式"
          value={mode}
          onChange={(v) => setMode(v as Mode)}
          options={[
            { value: "exclude", label: "排除", description: "完全跳过该活动。" },
            { value: "private", label: "隐私", description: "只保留时长。" },
          ]}
        />
      </div>

      {error && <p className="text-[11px] font-semibold text-c-research">{error}</p>}
    </Modal>
  );
}
