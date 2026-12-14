# Review — Projects from AI tools (D79)

**Date:** 2026-12-14 · **Scope:** branch `feat/agent-projects` vs `main`, `src/`, `src-tauri/`, `docs/` (design boards not code-reviewed; `src/bindings.ts` checked for freshness only) · **Files:** 26
**Plan:** [plan.md](../plan.md) · **Impl-plan:** [2026-12-14-agent-projects.md](../impl-plans/2026-12-14-agent-projects.md)
**Codex:** skipped (the account's usage limit was reached; resets 19 December). Three independent reviewers ran instead of four.

## Merge gates (after the fixes below)
| Gate | Result |
|---|---|
| cargo fmt --check | ✅ |
| cargo clippy --all-targets --all-features -D warnings | ✅ |
| cargo test | ✅ 210 passed |
| tsc --noEmit | ✅ |
| vitest | ✅ 107 passed |
| bindings fresh | ✅ |

## Findings
**Verification:** 10 warnings verified and fixed · 0 critical · 0 dropped · 9 info (4 fixed, 5 left, listed below) · cross-model: none (Codex did not run)

### Critical
None. No message content can reach the database, the IPC or stderr: the reader's structs name only top-level `type`, `timestamp`, `cwd`, three flags, `toolUseResult` (ignored) and `origin.kind`.

### Warnings (all fixed in `da5a8d2`)
- `agentlog/mod.rs` — **[correctness]** a background task finishing is logged as a `user` line and was counted as a message the person sent (1,352 of 3,143 recent lines). Now skipped via `origin.kind`. Re-measured: 320 hours filled, not 336.
- `lib.rs` `agent_projects` — **[privacy]** Settings opened every session log to find the oldest date, for tools that were still off. Now a folder listing only until the tool is on; the command is async.
- `agentlog/mod.rs` `fill` — **[privacy]** a full fill created a project row for every repo ever used. Now only folders with a message near a stretch are looked up, inside the transaction.
- `AgentProjectsSettings.tsx` — **[correctness]** a failed switch stayed on. The state is now read back after the call settles.
- `matcher.rs` — **[correctness]** tied projects on a very short stretch each kept a few seconds. Now one project takes it.
- `agentlog/mod.rs` — **[simplicity]** a prefilter that filtered nothing; removed.
- `locales/en/settings.tsx` — **[copy]** "1 sessions", "1 days"; a denial-shaped line; an error that repeated its button.
- `docs/assistant-guide.md` — **[accuracy]** a row is not "at most about an hour" (the cap is 12 hours); projects also come from GitHub pages and from this feature.
- `lib/tauri.ts` — **[simplicity]** the new block orphaned the comment above `getLaunchAtLogin`.
- Tests — **[coverage]** the privacy test could not fail on its own; added decoy fields nested under the message, a task-notification line, the already-assigned row, and a failed fill in the UI.

### Info, fixed
- `db/agent.rs` — a fill right after wake from sleep could split the row capture still holds. The newest captured row is skipped and the update checks the row has not grown.
- `matcher.rs` — a slice index relied on sorted input; now `get(..).unwrap_or_default()`.
- `agentlog/mod.rs` — `found`/`sessions` were on the trait but only used on the real impl; now inherent.
- `lib.rs` — a module comment sat on the wrong `mod`; the loop comment didn't match its one-hour overlap.

### Info, left as is
- `TimelineRow.tsx` — a stretch split between two projects adds an "app stretch" and a "switch" the person never made. Accepted for now; goes away if shares are ever stored per row.
- `TimelineSegment.project_source` crosses the IPC as a string, not the `Tool` enum. An unknown value shows the project with no note.
- The 10-minute loop lives in `lib.rs` `run()` because it needs the settings helpers there.
- `AGENT_APPS` matches the English app names capture stores. A localized Terminal name would not match; not seen in practice.
- "N days filled in" counts what the background pass filled too, so it can show before the button is ever clicked. The line now starts "So far".

## Auto-fixes applied
`cargo fmt` only.

## Manual TODO
- [x] The Settings group and "Fill in past days" in a running build, against a copy of the database.
- [ ] The Timeline note in a running build (component test only so far).
- [ ] Correcting a filled stretch by hand (the feature's one real gap).

## Definition of Done
- [x] plan.md ticked for what landed
- [x] decisions.md: D79 and its addendum
- [x] impl-plan present · handoff written
- [x] docs move with code

## Plan compliance
Alignment: good. Built to the board's recommended options minus the onboarding step (owner's call). Every difference from the board is tabled in the impl-plan.
