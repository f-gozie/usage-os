export const shell = {
  header: {
    weekOf: (range: string) => ["Week of", range],
  },
  tabs: {
    day: "Day",
    week: "Week",
    calendar: "Calendar",
    timeline: "Timeline",
    settings: "Settings",
  },
  titleBar: {
    tracking: "Tracking",
    captureIssue: "Capture issue",
  },
  footer: {
    privacy: "Your data never leaves this machine",
  },
  theme: {
    label: "Theme",
    paper: "Paper",
    warm: "Warm",
    black: "Black",
  },
  dateStepper: {
    goTo: (latestLabel: string) => `Go to ${latestLabel.toLowerCase()}`,
    refresh: "Refresh",
  },
  errorState: {
    tryAgain: "Try again",
  },
  updateBanner: {
    eyebrow: "Update available",
    version: (version: string) => `UsageOS ${version}`,
    failed: "Update failed. Try again, or download from the site.",
    installingPct: (pct: number) => `Installing ${pct}%`,
    installing: "Installing…",
    install: "Install & restart",
    later: "Later",
  },
  captureHealth: {
    openSystemSettings: "Open System Settings",
    accessibility: {
      title: "Window titles aren't being recorded",
      description:
        "macOS switched off UsageOS's access to window titles — this can happen after an update, even while the checkbox still looks on. In System Settings, switch Accessibility for UsageOS off and back on, then quit and reopen UsageOS.",
    },
    automation: {
      title: "Sites aren't being recorded",
      description:
        "macOS stopped UsageOS from asking your browser which site is open — this can happen after a browser update. In System Settings, switch UsageOS back on under Automation, then quit and reopen UsageOS.",
    },
    errors: {
      title: "Tracking hit a snag",
      description: "UsageOS ran into repeated errors while recording. Your existing data is safe.",
      retry: "Retry",
    },
  },
  loadError: {
    day: "Couldn’t load this day.",
    week: "Couldn’t load this week.",
    month: "Couldn’t load this month.",
    year: "Couldn’t load this year.",
    timeline: "Couldn’t load this timeline.",
    settings: "Couldn’t load settings.",
  },
};
