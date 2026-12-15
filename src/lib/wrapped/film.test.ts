import { describe, expect, it } from "vitest";

import { calendarDays, createFilm, hideProjectNames, wrappedYearOn, type FilmFormat, type FilmText } from "./film";
import type { WrappedView } from "@/lib/tauri";
import { en } from "@/locales/en";

const TEXT: FilmText = { ...en.views.wrapped.film, monthsShort: en.views.calendar.monthsShort };
const FORMAT: FilmFormat = {
  number: (n) => n.toLocaleString("en-GB"),
  clock: () => "3:40 AM",
  longDate: () => "Sunday 18 October",
  shortDate: () => "18 OCT",
  dayMonth: () => "18 October",
  month: (m) => ["", "", "March", "April"][m - 1] ?? "",
};
const D0 = 1_800_000_000;
const DAY = 86_400;

const view = (over: Partial<WrappedView> = {}): WrappedView => ({
  days: Array.from({ length: 20 }, (_, i) => ({
    day_start: D0 + i * DAY,
    active_secs: i === 5 ? 0 : 7 * 3600,
    unrecorded: i === 5,
    runs: i === 5 ? [] : [{ start_min: 540, end_min: 720, category: 0 }, { start_min: 780, end_min: 1020, category: 1 }],
  })),
  active_secs: 19 * 7 * 3600,
  days_with_activity: 19,
  empty_days: 1,
  unrecorded_days: 1,
  categories: [
    { slug: "deep", name: "Work", secs: 57 * 3600, pct: 43, color: null },
    { slug: "research", name: "Browsing", secs: 76 * 3600, pct: 57, color: null },
  ],
  apps: [{ name: "Zed", secs: 50 * 3600 }, { name: "Claude", secs: 20 * 3600 }],
  app_count: 9,
  sites: [{ name: "github.com", secs: 12 * 3600 }],
  site_count: 30,
  months: [
    {
      month: 3,
      active_secs: 90 * 3600,
      days_with_activity: 12,
      so_far: false,
      project: { name: "ledger-api", secs: 40 * 3600 },
      then: { name: "fieldnotes", secs: 9 * 3600 },
      app: { name: "Zed", secs: 50 * 3600 },
      browser_secs: 30 * 3600,
      site: { name: "github.com", secs: 12 * 3600 },
    },
    { month: 4, active_secs: 43 * 3600, days_with_activity: 7, so_far: true, project: null, then: null, app: null, browser_secs: 0, site: null },
  ],
  project_count: 1,
  no_project_secs: 3600,
  switches: 6000,
  first_thing: { name: "Zed", days: 12 },
  ai_secs: 20 * 3600,
  biggest_day: { day_start: D0, secs: 7 * 3600 },
  peak_hour: 10,
  weekday_secs: [0, 1, 2, 3, 4, 5, 6],
  usual_start_secs: 9 * 3600,
  earliest_start: { day_start: D0, at_secs: 6 * 3600, category: null, place: null },
  latest_night: { day_start: D0 + 3 * DAY, at_secs: 220 * 60, category: "Entertainment", place: "youtube.com" },
  longest_stretch: null,
  ...over,
});

/** A context that accepts every call, so a scene can be drawn where there is no canvas. */
function fakeContext(): CanvasRenderingContext2D {
  const target: Record<string, unknown> = { measureText: () => ({ width: 400 }) };
  return new Proxy(target, {
    get: (obj, key: string) => (key in obj ? obj[key] : () => undefined),
    set: (obj, key: string, value) => {
      obj[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

describe("the Wrapped's scenes", () => {
  it("lays every scene end to end and draws any moment of it", () => {
    const film = createFilm(view(), TEXT, FORMAT);
    expect(film.scenes.map((s) => s.id)).toEqual([
      "one-day", "year", "kinds", "hours", "where", "months",
      "fact-1", "fact-2", "fact-3", "fact-4", "night", "end",
    ]);
    film.scenes.forEach((scene, i) => {
      expect(scene.t0).toBe(i === 0 ? 0 : film.scenes[i - 1].t1);
      expect(scene.hold).toBeGreaterThan(scene.t0);
      expect(scene.hold).toBeLessThan(scene.t1);
    });
    expect(film.duration).toBe(film.scenes[film.scenes.length - 1].t1);
    const g = fakeContext();
    for (let t = 0; t <= film.duration; t += 0.11) expect(() => film.render(g, t)).not.toThrow();
  });

  it("says in words what each scene shows", () => {
    const labels = Object.fromEntries(createFilm(view(), TEXT, FORMAT).scenes.map((s) => [s.id, s.label]));
    expect(labels.hours).toBe("TIME AT THE COMPUTER: 133 HOURS, on 19 days, 18 October to 18 October");
    expect(labels.kinds).toBe("Work 43%, Browsing 57%");
    expect(labels["fact-1"]).toBe("MOST TIME IN: ZED, 50 hours");
    expect(labels["fact-3"]).toBe("YOU SWITCHED APPS: 6,000 TIMES, about once every 80 seconds");
    expect(labels["fact-4"]).toBe("FIRST THING YOU OPENED: ZED, on 12 of 19 days");
    expect(labels.night).toBe("LATEST NIGHT: 3:40 AM, Sunday 18 October. Entertainment, on youtube.com");
  });

  it("has a bar for each month, and can hold on any of them", () => {
    const film = createFilm(view(), TEXT, FORMAT);
    expect(film.months.map((m) => m.label)).toEqual([
      "March: 90 hours, 12 days. WORKED ON MOST: ledger-api. APP YOU USED MOST: Zed. IN THE BROWSER: 30 hours, most on github.com, 12h",
      "April: 43 hours, 7 days so far. No project this month",
    ]);
    // The bars sit side by side inside the picture, in order.
    expect(film.months[0].x).toBeGreaterThan(0);
    expect(film.months[1].x).toBeGreaterThan(film.months[0].x + film.months[0].width);
    expect(film.months[1].x + film.months[1].width).toBeLessThan(1);
    // The scene itself rests on the latest month.
    const scene = film.scenes.find((s) => s.id === "months");
    expect(scene?.label).toBe(`MONTH BY MONTH. ${film.months[1].label}`);

    const drawn: string[] = [];
    const g = fakeContext();
    (g as unknown as { fillText: (s: string) => void }).fillText = (s) => drawn.push(s);
    film.render(g, scene!.hold, 0);
    expect(drawn).toEqual(expect.arrayContaining(["MARCH", "90h", "12 days", "LEDGER-API", "40h · then fieldnotes 9h", "ZED", "30h", "most on github.com, 12h"]));
    drawn.length = 0;
    film.render(g, scene!.hold);
    expect(drawn).toEqual(expect.arrayContaining(["APRIL", "7 days so far", "No project this month"]));
    expect(drawn).not.toContain("LEDGER-API");
  });

  it("leaves out a scene that has nothing to say", () => {
    const film = createFilm(
      view({ months: [], sites: [], latest_night: null, first_thing: null }),
      TEXT,
      FORMAT,
    );
    expect(film.scenes.map((s) => s.id)).toEqual(["one-day", "year", "kinds", "hours", "where", "fact-1", "fact-2", "end"]);
    const g = fakeContext();
    expect(() => film.render(g, film.duration)).not.toThrow();
  });
});

describe("hiding project names", () => {
  it("renames every project by size and changes nothing else", () => {
    const month = { active_secs: 3600, days_with_activity: 1, so_far: false, project: null, then: null, app: null, browser_secs: 0, site: null };
    const original = view({
      months: [
        { ...month, month: 3, project: { name: "ledger-api", secs: 40 }, then: { name: "client-x", secs: 5 } },
        { ...month, month: 4, project: { name: "client-x", secs: 90 } },
        { ...month, month: 5 },
      ],
    });
    const hidden = hideProjectNames(original, (letter) => `Project ${letter}`);
    expect(hidden.months.map((m) => [m.project?.name ?? null, m.then?.name ?? null])).toEqual([
      ["Project B", "Project A"],
      ["Project A", null],
      [null, null],
    ]);
    expect(hidden.months[0].project?.secs).toBe(40);
    expect(hidden.apps).toBe(original.apps);
    expect(JSON.stringify(hidden)).not.toContain("client-x");
    const labels = createFilm(hidden, TEXT, FORMAT).months.map((m) => m.label);
    expect(labels[0]).toContain("WORKED ON MOST: Project B");
    expect(labels[1]).toContain("WORKED ON MOST: Project A");
  });
});

describe("when a Wrapped is on offer", () => {
  it("is this year's in December and last year's in January", () => {
    expect(wrappedYearOn(new Date(2026, 11, 1))).toBe(2026);
    expect(wrappedYearOn(new Date(2027, 0, 31))).toBe(2026);
    expect(wrappedYearOn(new Date(2027, 1, 1))).toBeNull();
    expect(wrappedYearOn(new Date(2026, 10, 30))).toBeNull();
  });

  it("covers every day of the year with its month and weekday", () => {
    const days = calendarDays(2026);
    expect(days).toHaveLength(365);
    expect(days[0]).toMatchObject({ month: 1, weekday: 4 }); // 1 January 2026 is a Thursday
    expect(days[364]).toMatchObject({ month: 12, weekday: 4 });
    expect(calendarDays(2028)).toHaveLength(366);
  });
});
