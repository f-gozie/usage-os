# Wrapped

The year as one picture: a ring for every day. Decision: D80. Boards: `design/wrapped.html`
(screens and save cards) and `design/wrapped-film.html` (the film, which is also how the in-app
version moves). Both compute from `design/wrapped-year.js`; open either with `?mine` to draw
your own year from `design/_local/` (git-ignored).

Dates matter: the row in the Calendar shows from 1 December to 31 January.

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

### 1. The numbers (Rust)
- [ ] `get_wrapped(year)` read-model in `rollup.rs`: per-day segments for the rings, totals by
      category, top apps and sites, the main project per month, usual start, earliest start,
      latest night, longest stretch, days with nothing tracked and days not running; switches
      between apps and sites, the first thing opened, time with an AI app or site in front,
      the biggest day, the busiest hour, totals by weekday. One
      bounded scan, like `get_year`. Every figure computed in Rust (hard rule 6).
- [ ] Tests for each figure, including the night rule and a year with gaps

### 2. The screens (React)
- [ ] Port the film's `render(t)` to a canvas component; one scene at a time with Next
- [ ] The row above the year grid, shown 1 December to 31 January, hidden under seven tracked days
- [ ] Skip a screen that has nothing to say (no projects, site names off)
- [ ] Reduced motion: each scene as a still
- [ ] Strings in `src/locales/` for both languages

### 3. Keeping it
- [ ] Save a card as a picture (canvas to PNG, written through a save dialog)
- [ ] Hide names on the project card
- [ ] Save the video (record the canvas); decide whether it carries the soundtrack

### 4. Outside the app
- [ ] A public sample page on the website, drawn from the made-up year
- [ ] The post: the sample film, and the owner's own

## Open

- Sound in the app. The film has a track; the in-app version is silent on the board.
- Whether a past year's Wrapped stays reachable after January.
- A tall 9:16 cut and a 15-second cut of the film.
- The name. "Wrapped" is what people search for; the row in the app says "a ring a day".
