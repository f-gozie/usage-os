import type { ReactNode } from "react";

type Wrap = (text: string) => ReactNode;

export const settings = {
  cancel: "Cancel",
  remove: (name: string) => `Remove ${name}`,
  retry: "Retry",
  genericError: "Something went wrong.",

  uncategorized: {
    title: (count: number) => (count ? `Uncategorized · ${count}` : "Uncategorized"),
    empty: "Nothing unsorted — every app you've used is already in a category.",
    usage: (duration: string) => `${duration} all time · showing as Other`,
    suggestedTitle: "Suggested from this app’s category",
    sorting: "Sorting…",
    assign: "Assign ▾",
    newCategory: "New category…",
    sortFailed: "Couldn’t sort that app.",
  },

  categories: {
    title: "Categories & rules",
    addRow: "+ Add category",
    hint: "Rules sort your activity automatically. Edit one and everything re-sorts.",
    noRules: "No rules yet",
    edit: (name: string) => `Edit ${name}`,
  },

  categoryEditor: {
    editTitle: "Edit category",
    add: "Add category",
    save: "Save",
    delete: "Delete",
    nameLabel: "Name",
    namePlaceholder: "e.g. Design",
    nameEmpty: "Name can't be empty.",
    builtIn: "This is a built-in category — its colour follows the theme.",
    colour: "Colour",
    apps: "Apps",
    appsHint: "Pick from the apps on your machine — each one sorts into this category automatically.",
    anotherCategory: "another category",
    conflict: (app: string, owner: string, strong: Wrap) => (
      <>
        {strong(app)} is already in{" "}
        {strong(owner)}. An app lives in
        one category, and the first rule wins — so it would stay in {owner}.
      </>
    ),
    moveHere: "Move it here",
    leaveIn: (owner: string) => `Leave in ${owner}`,
    sortsCount: (count: number, strong: Wrap) =>
      count === 1 ? (
        <>
          Sorts {strong(String(count))} app into this category.
        </>
      ) : (
        <>
          Sorts {strong(String(count))} apps into this category.
        </>
      ),
    otherRules: "Site, title & pattern rules",
    advancedToggle: (open: boolean) =>
      `${open ? "▾" : "▸"} Advanced — match by site or window title`,
    advancedPlaceholder: "e.g. youtube.com, or invoice",
    addRule: "Add",
    advancedHelp: (code: Wrap, strong: Wrap) => (
      <>
        Type a site ({code("youtube.com")}) to sort that
        host and its subdomains; anything else becomes a title rule, sorting a window when its title{" "}
        {strong("contains")} that text. Both are plain text, not
        wildcards ({code(".fig")} works,{" "}
        {code("*.fig")} doesn't). Force either with{" "}
        {code("site:")} or{" "}
        {code("title:")}.
      </>
    ),
    siteBeatsApp: (code: Wrap) => (
      <>
        A site rule beats an app rule, so{" "}
        {code("youtube.com")} here outranks Chrome
        wherever Chrome sits.
      </>
    ),
    missingId: "Missing category id",
    saveFailed: "Couldn’t save this category.",
    deleteFailed: "Couldn’t delete this category.",
  },

  appPicker: {
    searchPlaceholder: "Search your apps…",
    alreadyIn: (category: string) => `Already in ${category}`,
    loading: "Loading your apps…",
    noMatch: (q: string) => `No apps match “${q}”.`,
  },

  exclusions: {
    title: "Privacy & exclusions",
    titleHidden: "— title hidden",
    system: "System",
    privateWindows: "Incognito / private windows",
    privateWindowsNote: "— no title or URL stored",
    alwaysOn: "🔒 Always on",
    addRow: "+ Add exclusion",
    hint: "Exclude leaves an app out completely. Private still counts the time, no titles.",
    excluded: "Excluded",
    private: "Private",
  },

  exclusionEditor: {
    add: "Add exclusion",
    whatToMatch: "What to match",
    matchTypeLabel: "Match type",
    app: "App",
    website: "Website",
    windowTitle: "Window title",
    siteLabel: "Website contains",
    titleLabel: "Window title contains",
    sitePlaceholder: "chase.com",
    titlePlaceholder: "Passwords",
    siteHelp: (strong: Wrap) => (
      <>
        Matches when the web address{" "}
        {strong("contains")} this text — plain text, not a
        wildcard.
      </>
    ),
    titleHelp: (strong: Wrap) => (
      <>
        Matches when the window title{" "}
        {strong("contains")} this text — plain text, not a
        wildcard.
      </>
    ),
    how: "How",
    modeLabel: "Mode",
    exclude: "Exclude",
    excludeDescription: "Drop it entirely — no record that it ran.",
    private: "Private",
    privateDescription: "Count the time, but save no title or web address.",
    pickApp: "Pick an app first.",
    empty: "This can't be empty.",
    saveFailed: "Couldn’t add this exclusion.",
  },

  permissions: {
    title: "Permissions",
    grant: "Grant",
    accessibility: "Accessibility",
    accessibilityDescription:
      "Lets UsageOS read the title of your active window — so it can tell what you were working on, not just which app. Without it, tracking is app-only.",
    automation: "Automation",
    automationDescription:
      "Optional — lets it check a browser window isn’t private and read the page you’re on, so a browser shows the site, not just “Browsing.” Private windows are never read. Safari and Firefox can’t be checked, so they’re recorded as time only.",
  },

  appearance: {
    title: "Appearance",
    theme: "Theme",
    themeDescription: "Choose a light or dark look. Warm is a softer dark; Black is a deeper one.",
  },

  data: {
    title: "Your data",
    location: "Where your data lives",
    locationDescription: "One file on your machine. Nothing is stored anywhere else.",
    showInFinder: "Show in Finder",
    retention: "Keep history for",
    retentionDescription:
      "Anything older than this is deleted automatically. You decide how much to keep.",
    days: (count: string) => `${count} days`,
    oneYear: "1 year",
    forever: "Forever",
    retentionRemoved: (count: number) =>
      count === 1
        ? `Removed ${count} entry past the new window.`
        : `Removed ${count} entries past the new window.`,
    retentionUpdated: "Retention window updated.",
    export: "Export",
    exportDescription: "Take everything with you as CSV — it's your data.",
    exportCsv: "Export CSV",
    exported: (fileName: string) => `Exported to ${fileName}.`,
    delete: "Delete",
    deleteDescription: "Erase everything UsageOS has recorded. This can't be undone.",
  },

  deleteAll: {
    title: "Delete all data",
    confirm: "Delete everything",
    warning: (code: Wrap) => (
      <>
        This wipes every recorded event from{" "}
        {code("usage.db")}. Your categories, rules and exclusions stay. It
        cannot be undone.
      </>
    ),
    confirmWord: "DELETE",
    confirmLabel: (word: string) => `Type ${word} to confirm`,
    failed: "Couldn’t delete the data.",
    deleted: "All recorded activity deleted.",
  },

  background: {
    title: "Background",
    startAtLogin: "Start at login",
    startAtLoginDescription:
      "UsageOS starts quietly in the menu bar when you log in — your day is tracked from the moment you sit down.",
  },

  agentProjects: {
    title: "Projects from AI tools",
    on: "On",
    off: "Off",
    intro:
      "Claude and terminals don’t say which project you’re in, so that time shows up with no project. Some AI coding tools keep a log on your Mac of when each session ran and which folder it was in. UsageOS can use that to put the time under the right project. It reads only the time and the folder, never what you typed or what the tool replied, and it all stays on your Mac.",
    toolName: { "claude-code": "Claude Code", codex: "Codex" },
    use: (name: string) => `Use ${name}`,
    found: (sessions: number, since: string) =>
      `Found on this Mac · ${sessions} ${sessions === 1 ? "session" : "sessions"} since ${since}`,
    foundNoDate: (sessions: number) =>
      `Found on this Mac · ${sessions} ${sessions === 1 ? "session" : "sessions"}`,
    unreadable: (name: string) =>
      `Can’t read ${name}’s logs. They may have moved or been cleared. What’s already filled in stays.`,
    noneLabel: "No AI coding tools found on this Mac",
    noneDescription: "Works with Claude Code and Codex. If you install one later, it shows up here.",
    fill: "Fill in past days",
    fillDescription: (since: string) =>
      `The logs go back to ${since}. Use them for days UsageOS has already recorded, too.`,
    fillDescriptionNoDate: "Use the logs for days UsageOS has already recorded, too.",
    fillTurnOnFirst: "Switch on Claude Code or Codex above first. Then this fills in the days you’ve already recorded.",
    filling: "Filling in… This can take a minute.",
    filled: (days: number, duration: string) =>
      `So far, ${days} ${days === 1 ? "day has" : "days have"} had time filled in, and ${duration} now has a project. The tools delete their own old logs after a while; what’s filled in here stays.`,
    fillFailed: "Couldn’t fill in just now.",
    fillButton: "Fill in",
    tryAgain: "Try again",
  },

  update: {
    title: "Software update",
    automatic: "Automatic updates",
    automaticDescription:
      "Off by default. When on, UsageOS asks GitHub once a day whether a newer version exists — it sends only the version number, never your activity or any tracked data. Updates are signed.",
    check: "Check for updates",
    available: (version: string) => `Version ${version} is available.`,
    checking: "Checking…",
    upToDate: "You’re on the latest version.",
    checkFailed: "Couldn’t check just now. Try again later.",
    lookNow: "Look now for a newer version.",
    installing: "Installing…",
    install: (version: string) => `Install ${version}`,
    checkNow: "Check now",
  },

  about: {
    title: "About",
    rowLabel: "About UsageOS",
    rowDescription: "Version, links, and the privacy promise.",
    version: (version: string) => `Version ${version}`,
    blurb: (strong: Wrap) => (
      <>
        A calm, private look at where your time goes.{" "}
        {strong("Everything stays on your machine.")}
      </>
    ),
    website: "Website",
    license: "License · MIT",
    sponsor: "Sponsor",
    footer: "Open source under MIT · made by Favour · © 2026",
  },
};
