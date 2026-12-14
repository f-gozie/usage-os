# Projects from AI tools — as built (2026-12-14)

Branch `feat/agent-projects`. Decision: D79. Board: `design/agent-projects.html`.

## Shape

```
Settings toggle ──► settings: agent_log_claude_code / agent_log_codex = "1"
"Fill in past days" ─► fill_in_agent_projects ─┐
background pass (10 min) ─────────────────────┴─► agentlog::fill(db, sources, ended_after, now)
                                                     1. db::projectless_stretches   (lock, release)
                                                     2. LogSource::pings            (disk, no lock)
                                                     3. enrich::classify_folder     (git, no lock)
                                                     4. enrich::resolve_folder      (lock)
                                                     5. matcher::attribute          (pure)
                                                     6. db::apply_project_pieces    (one transaction)
```

- `agentlog::LogSource` is the trait; `FsLogs` is the only real impl and tests use a fake.
- `matcher::attribute(start, end, &pings) -> Vec<Piece>` holds the whole rule and has no I/O.
- All SQL is in `db/agent.rs`.

## Order of work

1. Migration 11 adds `activity_logs.project_source`.
2. Reader: `~/.claude/projects/<folder>/<session>.jsonl` (one folder deep; sub-agent logs sit
   deeper and are skipped) and `~/.codex/sessions/<y>/<m>/<d>/<session>.jsonl`.
3. Matcher and its tests.
4. Repository functions, then `fill`, then an end-to-end test with a fake source.
5. Commands `get_agent_projects`, `set_agent_tool_enabled`, `fill_in_agent_projects`; bindings.
6. Settings group and the Timeline note, in both languages.

## Where it differs from the board

| Board | Built | Why |
|---|---|---|
| A stretch shared by two projects shows both on one row | One row per project, consecutive | One project per row keeps every reader unchanged |
| An onboarding step | None; Settings only | Owner's call |
| "Filling in… 46 of 118 days" with a meter | "Filling in… This can take a minute." | The whole fill takes about 20 seconds |
| The Fill in button disappears when done | It stays | Turning on a second tool later needs it again |
| A Cursor row marked "Not supported yet" | Not shown | Only tools that work get a row |
| Click a project to correct it | Not built | Later phase |
| The recap sentence names the project | Not built | Later phase |

## Checked

- `cargo test` (210), `cargo clippy -D warnings`, `cargo fmt --check`, `tsc`, `vitest` (107).
- [The review](../reviews/2026-12-14-agent-projects.md): 0 critical, 10 warnings, all fixed.
- The full fill on a copy of the owner's database: see D79 for the numbers.
- **Not checked:** the Settings group and Timeline note in the running app. A dev build shares
  the installed app's database, and migration 11 would stop the installed 0.1.7 from starting
  (a database newer than the app is refused), so the app was not launched.
