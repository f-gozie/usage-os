# Changelog

## v0.1.9 — save your Wrapped as pictures (2026)

- **Save a Wrapped screen as a picture** — every screen of the Wrapped has a Save picture button. It writes a square picture to your Downloads folder and shows it in Finder. On the month screen it saves the month you've picked.
- **Hide project names** — a switch under the picture renames your projects "Project A", "Project B" and so on, on screen and in the pictures you save. Site and app names stay as they are.
- **Private apps are never named** — an app you've marked Private still counts toward your hours, but the Wrapped no longer names it anywhere.
- **Browser time on the month screen** — each month now shows your time in the browser, with the site that took the most of it underneath. It used to show that one site alone, which is a small number when a month's browsing is spread over a hundred sites.

## v0.1.8 — projects for your AI time, and your year as rings (2026)

- **Projects for time in AI tools** — time in Claude, ChatGPT or a terminal used to show with no project, because the window only says "Claude". If you use Claude Code or Codex, UsageOS can now use the logs they already keep on your Mac to put that time under the right project. It reads two things from them, when you sent a message and which folder you were in, and never what you wrote or what came back. It is off until you turn it on in Settings → Projects from AI tools. "Fill in past days" there does the same for days you've already recorded, and the Timeline marks those stretches "from Claude Code".
- **Your year as rings** — in December and January, the Day view and the Calendar offer your year as one picture: a ring for every day. Open it to step through the hours, where they went, each month, the app and site you used most, and your latest night. On the month screen, click a month to see its hours, the project you worked on most, and the app and site you used most. It is drawn on your Mac from your own data.

## v0.1.7 — Simplified Chinese, and fewer made-up projects (2026)

- **Simplified Chinese** — UsageOS now follows your Mac's language, and Simplified Chinese is the first language besides English. The Chinese text was reviewed, and the daily recap written, by [@huangpd](https://github.com/huangpd).
- **Fewer made-up projects** — UsageOS used to take a project name from any app's window title, so song names, calls and your Chrome profile name could show up as projects. Now only code editors' titles name a project, and the made-up projects from before are cleared once when you update. Projects found from a git folder or a file on your computer are kept.

## v0.1.6 — private windows stay private in every browser (2026)

- **Private windows stay private in every browser** — UsageOS promised it never stores the title or address of a private window, but it could only tell a private window apart in Chrome, Brave, Edge, Arc, Vivaldi and Opera, and only with the Automation permission. In Safari, Firefox and newer browsers like Comet and Dia, or without that permission, it kept page titles whether the window was private or not. Now, when it can't tell, it records only the browser and the time. That means those browsers show as time only, with no page titles. Titles recorded before this version are left as they were.

## v0.1.5 — small fixes after the calendar (2026)

- **The calendar uses your category names** — if you renamed a category, the Calendar's legend now shows your name for it, and the month total says which month it's for.
- **No false gaps after sleep** — waking your computer no longer briefly shows a stretch where UsageOS "wasn't running".
- **A clearer recap** — a browser's own name no longer shows up as a place you spent time, the longest break says when it started, and the project you spent the most time on is named plainly.
- **Smaller fixes** — clearer wording in a few places, and opening UsageOS a second time no longer cuts short the record of when it was running.

## v0.1.4 — a calendar, and a recap that tells the day (2026)

- **A calendar** — a new Calendar tab shows each month as a dial per day and the year as a bar per day. Click a day to open it; a link at the top takes you back to the month.
- **A recap that tells the shape of your day** — when it started and ended, what the morning, afternoon and evening went to, the apps and sites behind it, and your longest break, instead of repeating the totals shown below it. The app writes it straight from your data, so it reads the same every time you open that day.
- **It knows when it wasn't running** — UsageOS now notes when it was open, so a day it missed shows as missed, not as a day you didn't use your computer. Days before this version can't be told apart.
- **Smaller fixes** — a button to jump back to today from any day; hovering a row in "Where it went" no longer leaves the day filtered; Delete all data also forgets when the app was running.

## v0.1.3 — a clearer fix for lost permissions (2026)

- **The permission warning now says the whole fix** — after switching Accessibility or Automation off and back on in System Settings, quit and reopen UsageOS. The running app doesn't pick the change up on its own, so the old wording left the warning on screen after you'd done what it said.

## v0.1.2 — sites get their own rules (2026)

- **Sort by site, not just by app** — a rule can now match a website (`youtube.com`), and a site rule wins over an app rule. So YouTube can count as Entertainment while the rest of your browser stays Work — something the old app-only rules couldn't express.
- **Sensible sites out of the box** — video, streaming, calls, code hosts and dashboards are sorted for you. Everything stays editable, and nothing you'd already set up is touched.
- **Your past days re-sort themselves** — the first time you open this version, everything you've already recorded is re-sorted against the new rules. Once, automatically.
- **It tells you when recording breaks** — macOS can silently drop the Accessibility or Automation permission after an update, leaving app names but no titles or sites. UsageOS now notices, says so in the menu bar and the window, and sends you straight to the setting to fix.

## v0.1.1 — runs in the menu bar (2026)

- **Close the window, keep the tracking** — closing UsageOS now also removes it from the Dock; it keeps recording quietly from the menu bar. Bring it back from the menu bar icon, or open it like any app.
- **Start at login** — a new opt-in toggle (Settings → Background, also offered during onboarding) starts UsageOS in the menu bar when you log in. Off by default, and System Settings → Login Items shows it as UsageOS, like any proper app.

## v0.1.0 — first public release (2026)

UsageOS is a private, on-device time tracker for macOS.

- **See your day** — a dial of where your screen time went, an on-device recap in plain words, plus week and timeline views.
- **Your categories** — a rules engine sorts apps and sites into categories you control.
- **What it reads** — the active app, its window title, and the current browser site. Both permissions are optional.
- **Local only** — one SQLite file, retention you set, CSV export, delete-all. No cloud, account, or telemetry.
- **Updates** — opt-in, off by default. A notarized Universal DMG, also on Homebrew.

---

UsageOS's history lives where the work actually happened, in more detail than a changelog could hold:

- **[`context/plans/`](context/plans/)** — the roadmap and per-session **handoffs** (the real narrative of how it was built)
- **[`context/decisions.md`](context/decisions.md)** — every architectural decision, `D1` onward, with the reasoning
- **[GitHub Releases](https://github.com/f-gozie/usage-os/releases)** — tagged, downloadable builds

UsageOS began as a gamified tracker (its original specs are kept in
[`context/history/`](context/history/)) and pivoted in mid-2026 to the current calm,
on-device "rear-view mirror" — the dial, the on-device recap, the Swift Foundation-Models
sidecar, and the generated Rust↔TS IPC. The decision log and handoffs trace that evolution
commit by commit.
