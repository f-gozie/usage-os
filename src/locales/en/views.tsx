import type { ReactNode } from "react";

export const views = {
  common: {
    today: "Today",
    previousDay: "Previous day",
    nextDay: "Next day",
    active: "Active",
    focus: "Focus",
    whereItWent: "Where it went",
    defaultCategories: {
      deep: "Work",
      research: "Browsing",
      comms: "Messaging",
      breaks: "Entertainment",
      personal: "Personal",
    },
  },
  duration: {
    hoursMinutes: (h: number, m: number) => `${h}h ${m}m`,
    minutes: (m: number) => `${m}m`,
    seconds: (s: number) => `${s}s`,
  },
  /** The short form for big numbers: the dial, stat tiles, calendar cells. */
  durationShort: {
    hoursMinutes: (h: number, m: number) => `${h}h ${m}m`,
    minutes: (m: number) => `${m}m`,
    seconds: (s: number) => `${s}s`,
  },
  runs: {
    noProject: (duration: string) => `no project ${duration}`,
  },
  day: {
    back: (label: string) => `← ${label}`,
    topCategory: "Top category",
  },
  timeline: {
    hint: "Each block is a stretch of one kind of work. Click one to see every app switch inside it.",
    away: (duration: string) => `Away · ${duration}`,
    now: "Now",
    notRunning: "UsageOS wasn’t running on this day, so there’s nothing to show.",
    empty: "No activity tracked for this day.",
    switches: (count: number) => `· ${count} switches`,
    appStretches: (count: number) =>
      count === 1 ? `${count} app stretch` : `${count} app stretches`,
    fromTool: { "claude-code": "from Claude Code", codex: "from Codex" } as Record<string, string>,
  },
  week: {
    thisWeek: "This week",
    previousWeek: "Previous week",
    nextWeek: "Next week",
    activeThisWeek: "Active this week",
    avgPerDay: "Avg / day",
    deepestDay: "Deepest day",
    hint: "Click a day to open it ↑",
  },
  calendar: {
    weekdaysShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    weekdaysNarrow: ["S", "M", "T", "W", "T", "F", "S"],
    monthsShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    thisYear: "This year",
    thisMonth: "This month",
    previousYear: "Previous year",
    previousMonth: "Previous month",
    nextYear: "Next year",
    nextMonth: "Next month",
    zoom: "Calendar zoom",
    rungs: { year: "year", month: "month" },
    yearLayout: "Year layout",
    layouts: { rows: "Month rows", wall: "Wall calendar" },
    trackedIn: (month: string) => `Tracked in ${month}`,
    tracked: "Tracked",
    daysWithNothingTracked: (count: number): string =>
      count === 1 ? "Day with nothing tracked" : "Days with nothing tracked",
    notRecorded: "Not recorded",
    dayLabel: {
      notRunning: (date: string) => `${date} · UsageOS wasn’t running`,
      duration: (date: string, duration: string) => `${date} · ${duration}`,
      nothingTracked: (date: string) => `${date} · nothing tracked`,
    },
  },
  dial: {
    label: "24-hour activity dial",
    notRunning: (range: string) => `UsageOS wasn’t running · ${range}`,
    dayActivity: "Day activity",
    activity: (label: string) => `${label} activity`,
  },
  glance: {
    tracking: "Tracking",
    now: (marker: ReactNode, time: string) => (
      <>
        {marker} Now {time}
      </>
    ),
    notRunning: "UsageOS wasn’t running today, so there’s nothing to show.",
    empty: "No activity tracked today yet.",
    top: "Top",
    categoryShare: "Category share",
    open: "Open UsageOS →",
    quit: "Quit",
  },
  ui: {
    detailInspector: {
      emptyHint: "Click any block on the dial to see the session.",
    },
    grantedPill: {
      granted: "Granted ✓",
    },
    modal: {
      close: "Close",
    },
    recapCard: {
      title: "Daily recap",
    },
  },
};
