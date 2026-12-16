// The comparison pages. Every fact about another product comes from its own site or docs,
// checked on the date in `checked`; re-check before changing a page, and fix mistakes when told.
type Row = "screenshots" | "account" | "data" | "captures" | "summary" | "ai" | "price" | "platforms" | "open" | "analytics";
export const ROWS: [Row, string][] = [
  ["screenshots", "Records your screen"],
  ["account", "Account"],
  ["data", "Where your history lives"],
  ["captures", "What it records"],
  ["summary", "A written summary of your day"],
  ["ai", "AI"],
  ["price", "Price"],
  ["platforms", "Runs on"],
  ["open", "Open source"],
  ["analytics", "Analytics in the app"],
];

const US: Record<Row, string> = {
  screenshots: "Never",
  account: "None",
  data: "One file on your Mac",
  captures: "The app, the window title and the website, plus the project you’re in",
  summary: "Yes, a short recap of each day, written on your Mac",
  ai: "Not needed. On macOS 26 or later, Apple’s on-device model can phrase the recap",
  price: "Free",
  platforms: "macOS 13 or later",
  open: "Yes, MIT",
  analytics: "None",
};

export type Compare = {
  slug: string;
  name: string;
  source: string;
  checked: string;
  title: string;
  description: string;
  card: string;
  intro: string;
  us: Record<Row, string>;
  them: Record<Row, string>;
  better: string[];
  different: string[];
  pick: string;
  faq: [string, string][];
};

export const COMPARE: Compare[] = [
  {
    slug: "dayflow",
    name: "Dayflow",
    source: "https://www.dayflow.so",
    checked: "December 2026",
    title: "UsageOS vs Dayflow: two open-source time trackers for Mac",
    description: "Dayflow records your screen and has AI describe your day. UsageOS never records your screen. How the two compare on privacy, AI, price and what they show.",
    card: "Both open source. Dayflow records your screen; UsageOS never does.",
    intro: "Both are free and open source under the MIT license. Dayflow records your screen and has an AI turn it into a timeline. UsageOS never records your screen; it reads the app, window title and website you’re on.",
    us: US,
    them: {
      screenshots: "Yes, one frame every 10 seconds",
      account: "Not for the free app; Pro needs one",
      data: "Your Mac; Pro syncs activity data to Dayflow’s cloud",
      captures: "Screen recordings, read by an AI",
      summary: "Yes, a timeline in sentences, plus daily and weekly summaries",
      ai: "Required: a local model (Ollama or LM Studio), your own API key, or Pro’s cloud AI",
      price: "Free; Pro is $20 a month",
      platforms: "macOS 14 or later",
      open: "Yes, MIT",
      analytics: "On by default; can be turned off in Settings",
    },
    better: [
      "Because it reads what’s on screen, its timeline can say what you were doing in a browser, not only which site.",
      "Weekly summaries, and a choice of AI: local, your own key, or theirs.",
      "Frequent releases and a large community.",
    ],
    different: [
      "It never records your screen, so nothing that appears on it is captured: messages, documents, passwords.",
      "No AI setup. The recap works on every Mac, and on macOS 26 or later Apple’s on-device model can phrase it.",
      "No analytics, no account and no paid tier.",
      "Your day as a 24-hour dial, a calendar of past days, and your year as rings.",
    ],
    pick: "If you want an AI to describe your work in sentences and you’re comfortable with your screen being recorded, Dayflow does that well. If you’d rather nothing looks at your screen, and want to see your time by app, website and project, pick UsageOS.",
    faq: [
      ["Does UsageOS record my screen?", "No. It reads the name of the app you’re in, the window title and, if you allow it, the website address. It never asks for the Screen Recording permission."],
      ["Do I need to set up an AI model?", "No. The daily recap is written by the app from your day. On macOS 26 or later it can also be phrased by Apple’s on-device model, which needs no setup."],
      ["Are both free?", "UsageOS is free with no paid tier. Dayflow is free, with a paid Pro plan at $20 a month."],
    ],
  },
  {
    slug: "activitywatch",
    name: "ActivityWatch",
    source: "https://activitywatch.net",
    checked: "December 2026",
    title: "UsageOS vs ActivityWatch: open-source time trackers compared",
    description: "ActivityWatch is the long-running open-source tracker for every platform. UsageOS is built for the Mac, with a daily recap. How they compare.",
    card: "Both local and open source. ActivityWatch runs everywhere; UsageOS is built for the Mac.",
    intro: "Both keep your data on your computer and are open source. ActivityWatch is a cross-platform tracker you can extend and query. UsageOS is a Mac app built around reading your day: a dial, a recap, a calendar.",
    us: US,
    them: {
      screenshots: "Never",
      account: "None",
      data: "Your computer",
      captures: "The app, the window title and when you’re away; websites and editors through extensions",
      summary: "No",
      ai: "None",
      price: "Free",
      platforms: "macOS 12 or later, Windows, Linux, Android",
      open: "Yes, MPL-2.0",
      analytics: "Not stated",
    },
    better: [
      "Runs on Windows, Linux and Android as well as the Mac.",
      "Extensible: watchers for browsers and editors, and a local API for your own dashboards.",
      "Around since 2016, with a large community.",
    ],
    different: [
      "Websites in Chrome, Brave, Edge, Arc, Vivaldi and Opera without a browser extension.",
      "A short written recap of each day, and categories you choose with rules you can change.",
      "Work grouped by project, recognised from the folder your editor or terminal has open.",
      "Your day as a 24-hour dial, a calendar of past days, and your year as rings.",
    ],
    pick: "If you use more than one operating system, or want raw data to build on, ActivityWatch is the better fit. If you’re on a Mac and want to look back on your day without building anything, pick UsageOS.",
    faq: [
      ["Do I need a browser extension?", "Not for Chrome, Brave, Edge, Arc, Vivaldi or Opera: UsageOS reads the address with the Automation permission. Safari and Firefox are recorded as time only."],
      ["Does it run on Windows or Linux?", "No. UsageOS is Mac only for now."],
    ],
  },
  {
    slug: "screen-time",
    name: "Apple Screen Time",
    source: "https://support.apple.com/guide/mac-help/track-app-and-device-usage-mchlf2c0c770/mac",
    checked: "December 2026",
    title: "UsageOS vs Apple Screen Time on Mac",
    description: "Screen Time shows time per app across your Apple devices. UsageOS shows the windows, websites and projects behind it, on your Mac. How they compare.",
    card: "Screen Time shows time per app. UsageOS shows what was behind it.",
    intro: "Screen Time is built into your Mac and adds up time across your Apple devices. UsageOS shows more about each hour on your Mac: the window, the website and the project.",
    us: US,
    them: {
      screenshots: "Never",
      account: "Your Apple Account, to combine devices",
      data: "Your devices, synced with end-to-end encryption",
      captures: "Time in apps and websites, notifications, and how often you pick up your device",
      summary: "No",
      ai: "None",
      price: "Built in",
      platforms: "Mac, iPhone and iPad",
      open: "No",
      analytics: "Part of macOS",
    },
    better: [
      "Already on your Mac, with one switch to turn on.",
      "Adds up your iPhone, iPad and Mac together.",
      "App limits and downtime, if you want them.",
    ],
    different: [
      "Window titles and projects, not only app names.",
      "Categories you choose, with rules you can change; fix one and past days re-sort.",
      "Click any part of the day to see what you were doing.",
      "It keeps its own record, so it isn’t affected when Screen Time stops recording.",
    ],
    pick: "If you want totals across your iPhone and Mac, or limits on apps, Screen Time is already there. If you want to see what your hours on the Mac actually went to, add UsageOS. They work side by side.",
    faq: [
      ["Can I use both?", "Yes. UsageOS keeps its own record and doesn’t touch Screen Time."],
      ["Does UsageOS track my iPhone?", "No. It records your Mac only."],
      ["My Screen Time shows zero. Will UsageOS?", "UsageOS records on its own, so a Screen Time problem doesn’t affect it. If Screen Time shows nothing, see our guide to what to check."],
    ],
  },
  {
    slug: "rescuetime",
    name: "RescueTime",
    source: "https://www.rescuetime.com/pricing",
    checked: "December 2026",
    title: "UsageOS vs RescueTime: a free, local alternative",
    description: "RescueTime keeps your history in its cloud and starts at $9 a month. UsageOS is free and keeps everything on your Mac. How they compare.",
    card: "RescueTime is a paid cloud service. UsageOS is free and stays on your Mac.",
    intro: "RescueTime is a paid service that tracks time across your devices and keeps it in its cloud. UsageOS is free, open source and keeps everything on your Mac.",
    us: US,
    them: {
      screenshots: "Never",
      account: "Yes",
      data: "RescueTime’s cloud",
      captures: "The app or website, the page address and the window title",
      summary: "Yes, daily and weekly summaries",
      ai: "Not stated",
      price: "$9 a month, or $84 a year; 14-day trial",
      platforms: "Desktop, web and mobile",
      open: "No",
      analytics: "Not stated",
    },
    better: [
      "Works across your computers and phone in one account.",
      "Focus sessions that block distracting sites and apps.",
      "Timesheets and team plans.",
    ],
    different: [
      "Free, with no account.",
      "Your history never leaves your Mac.",
      "Open source, so you can check what it records.",
      "Your day as a 24-hour dial, a calendar of past days, and your year as rings.",
    ],
    pick: "If you need tracking across devices, blocking or team reports, RescueTime does more. If you want a private record of your time on the Mac, without an account or a subscription, pick UsageOS.",
    faq: [
      ["Can I import my RescueTime history?", "No. UsageOS starts recording from the day you install it."],
      ["Is UsageOS really free?", "Yes. No paid plan and no account. It’s open source under the MIT license."],
    ],
  },
  {
    slug: "timing",
    name: "Timing",
    source: "https://timingapp.com/pricing",
    checked: "December 2026",
    title: "UsageOS vs Timing: free and open source vs paid",
    description: "Timing is a detailed paid time tracker for Mac with billing tools. UsageOS is free, open source and simpler. How they compare.",
    card: "Timing is detailed and paid. UsageOS is free, open source and simpler.",
    intro: "Timing is a paid Mac time tracker with detailed records and billing tools. UsageOS is free and open source, and built around looking back on your day.",
    us: US,
    them: {
      screenshots: "Not listed in what it records",
      account: "Not for tracking on one Mac; needed for sync and AI summaries",
      data: "Your Mac, with optional sync and cloud backup",
      captures: "Every app, document and website, with file paths and addresses",
      summary: "Yes, AI summaries on the Expert plan and up",
      ai: "Opt-in; processed by OpenAI, or Google as a fallback",
      price: "From $9 a month billed yearly, or $11 monthly; 30-day trial",
      platforms: "macOS 14.4 or later; Windows in beta",
      open: "No",
      analytics: "Analytics and crash reporting you can turn off",
    },
    better: [
      "The most detail of any tracker here: documents, file paths and addresses.",
      "Billing, timesheets and integrations for client work.",
      "Sync across Macs, and a way for AI agents to read your data.",
    ],
    different: [
      "Free and open source.",
      "Nothing is sent anywhere, AI included: the recap is written on your Mac.",
      "Runs on macOS 13 and later.",
      "Your day as a 24-hour dial, a calendar of past days, and your year as rings.",
    ],
    pick: "If you bill clients for your time or need document-level detail, Timing is built for that. If you want a free, private look at where your time goes, pick UsageOS.",
    faq: [
      ["Does UsageOS do billing or timesheets?", "No. It shows where your time went; it doesn’t make invoices."],
      ["Does UsageOS send anything to an AI service?", "No. The recap is written on your Mac, by the app or by Apple’s on-device model."],
    ],
  },
];
