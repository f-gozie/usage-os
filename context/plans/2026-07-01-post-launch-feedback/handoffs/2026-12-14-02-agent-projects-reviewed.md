# 2026-12-14 (2) — Projects from AI tools reviewed; Wrapped decided

Follows [the first handoff of the day](2026-12-14-01-agent-projects-and-wrapped.md). Branch
`feat/agent-projects`.

## What changed since

- **Review done** ([report](../reviews/2026-12-14-agent-projects.md)): 0 critical, 10 warnings, all
  fixed. Codex could not run (usage limit until 19 December).
- **The one that mattered:** Claude Code logs a background task finishing as a `user` line. Those
  were being counted as messages. With them skipped, the fill on a copy of the owner's database
  gives 320 hours a project (46 → 367 hours with one; the main project 37 → 327).
- **Wrapped is decided** (D80) and has [its own plan](../../2026-12-14-wrapped/plan.md). The boards
  can draw a real year with `?mine`; the film is 40 seconds with a four-facts section.

## Gotchas found today

- A temporary edit to a source file must be restored with `git checkout -- <file>` from a
  committed state. Restoring from a saved copy overwrote uncommitted fixes once.
- In zsh a glob with no match aborts the whole command, including an `rm -f x*` at its start.
- `design/_local/` is git-ignored and holds the owner's real year. Never commit it, and never
  render real-data frames into a tracked folder.

## Next

1. See the feature in a running build against a copy of the database (see the first handoff for
   why not the real one).
2. Corrections for a filled stretch.
3. Build the Wrapped: start with `get_wrapped(year)` in Rust (plan section 1).
