// Guides: dated, one question each, answered in the first paragraph.
export type Guide = { slug: string; short: string; title: string; description: string; updated: string };
export const GUIDES: Guide[] = [
  {
    slug: "screen-time-not-working-mac",
    short: "Screen Time shows zero on Mac",
    title: "Screen Time shows zero on your Mac? What to check",
    description: "Why Screen Time on a Mac shows no data, zero hours or the wrong numbers, and the settings to check first. Updated for macOS 26 and 27.",
    updated: "2026-12-16",
  },
  {
    slug: "website-time-mac",
    short: "See your time on each website",
    title: "How to see how much time you spend on each website on a Mac",
    description: "Three ways to see your time per website on a Mac: Screen Time, a browser extension, or a tracker that reads the site from your browser. What each one shows.",
    updated: "2026-12-16",
  },
];
