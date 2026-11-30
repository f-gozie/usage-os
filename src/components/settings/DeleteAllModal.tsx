import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextInput } from "@/components/ui/TextInput";
import { deleteAllData } from "@/lib/tauri";
import { strings } from "@/locales";

const t = strings.settings;
const CONFIRM_WORD = t.deleteAll.confirmWord;

export interface DeleteAllModalProps {
  open: boolean;
  onClose: () => void;
  /** Called after a successful wipe (refresh + notice). */
  onDeleted: () => void | Promise<void>;
}

export function DeleteAllModal({ open, onClose, onDeleted }: DeleteAllModalProps) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setText("");
    setError(null);
  }, [open]);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAllData();
      await onDeleted();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t.deleteAll.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.deleteAll.title}
      danger
      className="max-w-[400px]"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t.cancel}
          </Button>
          <Button variant="danger" onClick={confirm} disabled={busy || text !== CONFIRM_WORD}>
            {t.deleteAll.confirm}
          </Button>
        </>
      }
    >
      <p className="text-[12.5px] font-semibold leading-relaxed text-c-research">
        {t.deleteAll.warning((text) => (
          <code className="font-sans">{text}</code>
        ))}
      </p>
      <TextInput
        label={t.deleteAll.confirmLabel(CONFIRM_WORD)}
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoFocus
        placeholder={CONFIRM_WORD}
      />
      {error && <p className="text-[11px] font-semibold text-c-research">{error}</p>}
    </Modal>
  );
}
