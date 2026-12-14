# 2026-12-14 — Projects from AI tools built; Wrapped designed

## Where things are

**Branch `feat/agent-projects`, nothing committed.** Two bodies of work sit in the working tree.

### 1. Projects from AI tools (D79) — built, gates green, not yet seen running

Time in Claude, ChatGPT or a terminal now gets a project from Claude Code's and Codex's session
logs (message times and folders only). Read D79 and
[the impl-plan](../impl-plans/2026-12-14-agent-projects.md) first; the impl-plan has a table of
every place the build differs from the board.

- Gates: `cargo test` 209, clippy, fmt, `tsc`, `vitest` 106, bindings regenerated.
- On a copy of the owner's database the full fill gave 336 hours a project (46 → 382 hours with
  a project; the main project 37 → 341) and left total time unchanged.
- Off by default. Nothing changes for anyone until a tool is turned on in Settings.

### 2. Wrapped — boards and a film, awaiting decisions

- `design/wrapped.html`: the in-app Wrapped (rings hero, eight screens, save cards).
- `design/wrapped-film.html`: a 32-second film of it, cut to a soundtrack.
- `design/wrapped-year.js`: the made-up year both boards compute from.
- `design/social/wrapped/`: the rendered MP4, the track and `make_track.py` that writes it.
- `docs/assistant-guide.md`: a guide that lets an assistant on the Mac answer questions from the
  database. Tested once against the real database with a fresh assistant.

None of the Wrapped is approved. It states a year total, percentages and named single days, which
the Calendar (D73) deliberately leaves out, so it needs its own decision before any of it is built.

## Gotchas

- **Don't run `tauri dev` on this branch against the real database.** A dev build opens the same
  `usage.db` as the installed app. Migration 11 would apply, and the installed 0.1.7 refuses a
  database newer than itself. Point a dev build at a copy, or wait until this ships.
- The session logs on the owner's Mac are about 15 GB. The reader skips lines that can't be a
  message before parsing, and never opens sub-agent logs; keep both if the reader changes.
- The Browser pane only advances animation while a tool call is driving it, so the Wrapped's
  motion was checked frame by frame, not watched.
- `.claude/launch.json` (untracked) serves `design/` on port 4173 for previews.

## Next

1. See the Settings group and the Timeline note in a running build, on a copy of the database.
2. `/usageos-review`, then a PR for D79.
3. Corrections for a filled stretch (click the project to change it); it is the feature's one
   real gap, since a wrong match can't be fixed today.
4. Owner's decisions on the Wrapped (the line against D73, the film, the track by ear), then a
   plan folder of its own.
