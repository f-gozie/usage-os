# Wrapped

The year as one picture: a ring for every day. Decision: D80. Boards: `design/wrapped.html`
(screens and save cards) and `design/wrapped-film.html` (the film, which is also how the in-app
version moves). Both compute from `design/wrapped-year.js`; open either with `?mine` to draw
your own year from `design/_local/` (git-ignored).

Dates matter: the row in the Calendar shows from 1 December to 31 January.

**Shipped in [v0.1.8](https://github.com/f-gozie/usage-os/releases/tag/v0.1.8)** (2026-12-15): the
numbers, the screens, the entry on the Day view and the Calendar, and month by month.
**[v0.1.9](https://github.com/f-gozie/usage-os/releases/tag/v0.1.9)** (2026-12-15) added saving a
picture, hiding project names, Private apps never named, and browser time on the month screen.

## Designed (2026-12-14)

- [x] The rings: one ring of the day-dial per day, on ink in every theme
- [x] Eight screens off the Calendar's year (`2026 › Wrapped`), no new tab, no notification
- [x] Three cards to save, with names hidden on request
- [x] The film: 40 seconds, square, cut to a soundtrack written for it
- [x] More from the data: a "more things" screen and four facts in the film (the app with the
      most time, the top site, how often apps were switched, the first thing opened; also time
      with an AI in front, the biggest day, the busiest hour, the heaviest weekday)
- [x] Checked against a real year (the owner's, 174 days)
- [x] "Latest night" and "day start" use the recap's night rule (D74)

## To build

### 1. The numbers (Rust) — done on `feat/wrapped`
- [x] `get_wrapped(days, year_end)` in `src-tauri/src/wrapped.rs`: per-day rings, totals by
      category, top apps and sites, the main project per month, usual start, earliest start,
      latest night, longest stretch, days with nothing tracked and days not running; switches
      between apps and sites, the first thing opened, time with an AI app or site in front,
      the biggest day, the busiest hour, totals by weekday. One bounded scan
      (`db::get_wrapped_rows`, no titles, no addresses). Every figure computed in Rust.
- [x] Eight tests, one per group of figures, including the night rule and a row across midnight
- [x] Checked against the owner's year on a copy of the database: the figures match the board,
      and the whole view builds in under 0.2 seconds from 70,000 rows
- The caller passes each day with its month and weekday, since Rust has no calendar.
- "Switches" counts changes of app or site. The board's count also included changes of project,
  so its figure is a little higher.
- The night's tail here ends by 10am (the board's rule); the daily recap's ends by 5am.

### 2. The screens (React) — done on `feat/wrapped`
- [x] `src/lib/wrapped/film.ts`: the film's scenes ported to a typed engine that draws from the
      Rust view; `WrappedStage` plays one scene at a time with Back and Next
- [x] The film's colours in the app too (owner's call, D80 addendum 2)
- [x] One row offers it in December (this year) and January (last year) once seven days are
      tracked: on today's Day view, where it can be hidden for the year, and at the top of the
      Calendar on both views. It opens as `2026 → Wrapped`. (First shipped on the Year view only,
      where the owner could not find it.)
- [x] A scene with nothing to say is left out (no projects, no sites, no night, no first thing)
- [x] Reduced motion: each scene's resting frame straight away
- [x] Each scene's content is the canvas's accessible name
- [x] Strings in `src/locales/` for both languages
- [x] Seen in a running build against a copy of the owner's database: the row, opening it, and
      stepping through scenes. The pixels were checked by drawing the real view through the
      engine in a browser.
- [x] Month by month (D80 addendum 4, board `design/wrapped-months.html`): the months scene
      shows each month's hours, days, top project and runner-up, top app and top site; the bars
      along its foot are buttons, one per month. `get_wrapped` returns these per month. The
      numbers were run against a copy of the owner's database (the months add up to the year);
      the drawing was checked in a browser with made-up data. Shipped in the signed 0.1.8 build
      the owner installed; no one else has seen it running.
- [x] The month's site corner shows browser time with the top site under it (D80 addendum 5)
- [ ] The data screens from the board that the film doesn't have: apps and sites as lists,
      "A few more things", the four days, and the opening guess
- [ ] A sound decision for the app (silent today)

### 3. Keeping it — pictures shipped in v0.1.9
- [x] "Save picture" on every scene: the resting frame goes to Downloads as a PNG and is shown
      in Finder. Rust checks it is a PNG, picks the name and never replaces a file.
- [x] "Hide project names" renames projects "Project A", "Project B"… on screen and in the
      saved picture
- [x] A Private app counts in every total and is named nowhere in the Wrapped
- [x] Seen in a running dev build on a copy of the owner's database (2026-12-15): Save picture
      wrote a 1080 px PNG to Downloads; a picked month saved as `month-7`; Hide project names
      renamed the projects in it. The window is read by setting `AXManualAccessibility` on the
      process first, and addressed by name, not as window 1.
- [x] A picked month is saved as the month on screen, and hiding names covers each month's
      project and runner-up
- [ ] Save the video (record the canvas); decide whether it carries the soundtrack
- [ ] Site and app names in a saved picture: today only project names can be hidden

### 4. Outside the app
- [ ] A public sample page on the website, drawn from the made-up year
- [ ] The post: the sample film, and the owner's own

## Open

- The film's soundtrack. The owner does not like the generated track; the plan is a real piece of
  music they choose, with the cuts re-timed to it.
- Sound in the app. The film has a track; the in-app version is silent on the board.
- Whether a past year's Wrapped stays reachable after January.
- A tall 9:16 cut and a 15-second cut of the film.
- The name. "Wrapped" is what people search for; the row in the app says "a ring a day".
