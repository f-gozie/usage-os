# Review — more than one language (D78)

**Date:** 2026-11-30 · **Scope:** branch `feat/strings-file` vs `main` · **Files:** 69
**Plan:** [plan.md](../plan.md) ("More than one language") · **Impl-plan:** none (no plan-mode plan; the handoff is [2026-11-30-01-languages.md](../handoffs/2026-11-30-01-languages.md))
**Codex:** ran (0.165.0) on the logic-bearing part of the diff; the mechanical move of English text into `src/locales/en` was left out for size.

## Merge gates
| Gate | Result |
|---|---|
| cargo fmt --all -- --check | ✅ |
| cargo clippy --all-targets --all-features -D warnings | ✅ |
| cargo test | ✅ 194 passed, 1 ignored |
| tsc --noEmit | ✅ |
| vitest | ✅ 100 passed |
| bindings fresh | ✅ (`src/bindings.ts` not in the diff) |

`cargo build` and the Swift sidecar build were not run as gates; a debug bundle was built earlier in the session.

## Findings
**Verification:** 7 verified · 2 dropped or downgraded · 1 cross-model confirmed

### Critical (must fix before merge)
None. English is unchanged: the recap, its prompt and its cache key are byte-identical to `main`, and about 60 English strings compared against `main` are identical.

### Warnings (should fix) — all Chinese-only
- `src-tauri/src/locale.rs:83-101`, `src-tauri/src/lib.rs:119, 374, 383, 396` — **[correctness, cross-model confirmed: Codex + lane B + lane C]** default category names are translated by stored name, not by which category it is.
  - A category the user named 工作 is rewritten to "Work" on save, or the save fails on `UNIQUE(name)` when "Work" exists.
  - A custom category named "Work" shows as 工作.
  - Installs older than migration 0006 still store "Deep work / Research / Comms / Breaks", which are never translated.
  - Fix: key the table by slug; translate only when the stored name is a known default for that slug; apply the reverse only to that slug, never in `create_category`.
- `src/lib/categories.ts:25` (callers `src/views/DayView.tsx:160`, `src/views/TimelineView.tsx`) — **[correctness]** the Day and Timeline legends fall back to the hard-coded English names for any category with no time that day, so a Chinese day reads "工作 … Entertainment". Fix: take the fallback names from `getCategories()` or the strings.
- `src-tauri/src/locale.rs:113-117` — **[correctness]** the language comes from the first preferred language only. With `fr-FR, zh-Hans-CN` the app is English while macOS shows the Chinese permission prompt. Fix: the first preferred language the app has. Read from the code, not reproduced on device.
- `src/locales/zh-Hans/onboarding.tsx:30` — **[copy]** the Accessibility heading says "read the content you are working on", which claims more than the English and contradicts the next line. Suggested: `["知道你正在", "做什么"]`.
- `src-tauri/infoplist/zh-Hans.lproj/InfoPlist.strings:1` — **[copy]** "浏览记录" reads as "browsing history". Suggested: "这样浏览时间会显示为具体网站，而不只是「浏览」".

### Info
- `src-tauri/src/rollup.rs:45, 259` — the rollup reads the process-wide language. Unit tests are English through `cfg(test)`; an integration test under `src-tauri/tests/` would follow the Mac's language. `render_recap` already takes the language as a parameter.
- `src-tauri/src/ai/mod.rs:58, 67` — the unused `get_recap` path (D74) falls back to the English recap. Fix before reviving it.
- `src/index.css:40-42` — `line-height: 1.15` for the Chinese onboarding heading is a raw value, not a token.
- Bundle: `zh-Hans.lproj` with no `en.lproj` and no `CFBundleLocalizations`. Whether System Settings then offers a per-app language choice is unverified.
- `locale.rs:59` — `yue-Hans-CN` (Cantonese in Simplified script) gets English.
- Chinese copy, for a native-speaker pass: the recap openings "你从…开始活跃" read machine-made; "其中有 … UsageOS 没有运行" has nothing for "其中" to point at; "凌晨 12 点半" is more usually "0 点半"; "成段的" → "整段的"; 17:00 is 下午, 傍晚 and 晚上 in three places; "载入" vs "加载"; "永远不会" vs "绝不会"; "暖暗" is coined; the same English sentence has two translations (`recap_zh.rs:62`, `zh-Hans/views.tsx:28`).
- Simplicity: `lines()` in `Onboarding.tsx` duplicates the inline map in `App.tsx`; `LAYOUT_LABELS` in `CalendarView.tsx` is a bare alias; `dates.ts:53` passes a `dateLocale` that is always `undefined` there; some zh files re-annotate parameter types.
- Tests: the new `formatWeekRange` branch has no test; `recap_zh` leaves the single-category, short-pieces and no-span branches unasserted.
- English inconsistencies the move made visible (not changed): "showing as Other" vs "Uncategorized"; straight vs curly apostrophes; "Retry" vs "Try again"; machine vs computer; "Maybe later" / "Skip" / "Not now".

### Dropped or downgraded
- "`NO_PROJECT` is still English" (lane C) — dropped. It is a sentinel the screens compare against and replace with their own text (`src/lib/runs.ts`, `TimelineRow.tsx`); it is never shown.
- "`build_recap` falls back to English" (lane C) — downgraded to info; no caller since D74.

## Auto-fixes applied
- `src/locales/zh-Hans/settings.tsx` — a stray space in the About blurb.
- `src/locales/zh-Hans/onboarding.tsx` — two sentences joined across JSX lines rendered with a space between them.
- `src/locales/index.ts` — English sits in the translations table; the lookup uses an own-property check, so the second fallback is gone.

`tsc` and `vitest` re-run green after them.

## Fixed after the review (same day)
- Category names go by built-in category: `Lang::category_name(slug, stored)` translates only a built-in category still carrying one of its default names (the pre-0006 ones included). `create_category` stores what was typed. `update_category` keeps the stored name when the name shown was not changed. The reverse mapping is gone.
- Day and Timeline legends take their fallback names from the strings (`views.common.defaultCategories`).
- The language is the first preferred language that has a translation (`locale::pick`).
- The Accessibility heading and the Automation prompt wording.
- Tests added: tag mapping, preferred-language order, category names by slug (Rust); week range and legend names in Chinese (TS). The `update_category` path itself has no test, and none of this was re-run in the app.

Gates after these: fmt ✅ · clippy ✅ · cargo test ✅ 195 · tsc ✅ · vitest ✅ 101 · bindings fresh ✅.

## After the review (2026-12-01)
- huangpd rewrote the sentences in `recap_zh.rs` (their commit, taken from PR #54). The recap items in the copy list above are superseded by their wording, except "凌晨 12 点半" and the "其中有 … 没有运行" sentence, which they kept. Gates: fmt ✅ · clippy ✅ · cargo test ✅ 195.

## Manual TODO
- [x] Category names by slug (cross-model confirmed).
- [x] Legend fallback names in Chinese.
- [x] Language from the first supported preferred language.
- [x] The two Chinese copy fixes above.
- [x] A native speaker reads the Chinese recap (huangpd).
- [ ] A native speaker reads the Chinese screen text.
- [ ] Tests for `formatWeekRange` in another language and the unasserted `recap_zh` branches.

## Definition of Done
- [x] plan.md ticked for what landed
- [x] decisions.md ADR appended (D78 and its addendum)
- [ ] impl-plan present — none; handoff written
- [x] docs move with code (pre-push tripwire would not fire)

## Plan compliance
Alignment: good — the three planned steps landed as described. The category-name handling goes further than the plan's "translate a default name only when the user hasn't renamed it" allows, which is the first warning.
