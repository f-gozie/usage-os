-- Where a row's project came from when capture itself couldn't tell (D79).
-- NULL = inferred at capture time, as before. 'claude-code' | 'codex' = filled in afterwards
-- from that tool's session log, so the Timeline can say so.
ALTER TABLE activity_logs ADD COLUMN project_source TEXT;
