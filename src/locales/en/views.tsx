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
  wrapped: {
    crumb: "Wrapped",
    entryTitle: (year: number) => `${year}, a ring a day`,
    entryDescription: "Your year so far, as one picture.",
    open: "Open",
    hide: "Hide",
    back: "Back",
    next: "Next",
    done: "Done",
    count: (at: number, of: number) => `${at} of ${of}`,
    empty: "Nothing was tracked this year, so there’s no Wrapped to show.",
    savePicture: "Save picture",
    saving: "Saving…",
    saved: "Saved to your Downloads folder.",
    saveFailed: "Couldn’t save the picture.",
    hideNames: "Hide project names",
    hiddenProject: (letter: string) => `Project ${letter}`,
    film: {
      wordmark: "USAGEOS",
      oneDay: "ONE DAY",
      days: (count: number) => (count === 1 ? "1 DAY" : `${count} DAYS`),
      ringForEveryDay: "A RING FOR EVERY DAY",
      midnightAtTop: "MIDNIGHT IS AT THE TOP.",
      emptyIsSleep: "THE EMPTY PART IS SLEEP.",
      timeAtComputer: "TIME AT THE COMPUTER",
      hours: "HOURS",
      onDays: (days: number, from: string, to: string) => `on ${days} days, ${from} to ${to}`,
      whereItWent: "WHERE IT WENT",
      monthByMonth: "MONTH BY MONTH",
      monthDays: (days: number, soFar: boolean) =>
        `${days === 1 ? "1 day" : `${days} days`}${soFar ? " so far" : ""}`,
      hoursShort: (hours: string) => `${hours}h`,
      workedOnMost: "WORKED ON MOST",
      noProject: "No project this month",
      appUsedMost: "APP YOU USED MOST",
      inBrowser: "IN THE BROWSER",
      mostOn: (site: string, hours: string) => `most on ${site}, ${hours}`,
      mostTimeIn: "MOST TIME IN",
      topSite: "THE SITE YOU WERE ON MOST",
      hoursIn: (hours: string) => `${hours} hours`,
      then: (places: string[]) => `then ${places.join(", ")}`,
      switched: "YOU SWITCHED APPS",
      times: (count: string) => `${count} TIMES`,
      onceEvery: (seconds: number) =>
        seconds < 90
          ? `about once every ${Math.round(seconds)} seconds`
          : `about once every ${Math.round(seconds / 60)} minutes`,
      firstThing: "FIRST THING YOU OPENED",
      onDaysOf: (days: number, total: number) => `on ${days} of ${total} days`,
      latestNight: "LATEST NIGHT",
      whatAndWhere: (category: string, place: string) => `${category}, on ${place}`,
      tagline: "Your year, a ring a day.",
      local: "Completely local. It all stays on your Mac.",
      site: "usageos.app",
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
