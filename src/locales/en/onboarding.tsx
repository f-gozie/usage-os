import type { ReactNode } from "react";

export const onboarding = {
  back: "← Back",
  continue: "Continue →",
  notNow: "Not now",
  grantAccess: "Grant access",
  enable: "Enable",
  enabled: "Enabled ✓",
  welcome: {
    step: "Welcome",
    eyebrow: "A private, on-device time tracker",
    heading: (accent: (word: string) => ReactNode) => <>Where did your {accent("day")} go?</>,
    lead: "Your computer already knows how you spent today. UsageOS quietly keeps track, then tells you the story — where you focused, what pulled you away, and where the hours actually went.",
    next: "Get started →",
  },
  privacy: {
    step: "Your privacy",
    eyebrow: "Your privacy",
    heading: ["Nothing leaves", "this machine."],
    lead: "No cloud, no account, no telemetry. There is no server at all — your data is one file on your machine, and the code is open for anyone to read.",
    onDevice: "On device",
    servers: "Servers",
    openSource: "Open source",
  },
  accessibility: {
    step: "Accessibility",
    eyebrow: "Permission 1 of 2 · why",
    heading: ["Read what", "you’re working on"],
    points: [
      "It reads the title of the window you’re using — so it can tell what you were working on, not just which app was open.",
      "That’s all it reads. It never sees what’s actually on your screen.",
      "Titles stay on this machine, and you can hide any app you don’t want tracked.",
    ],
    grantLabel: "Accessibility",
    grantSub: "Opens System Settings → Privacy.",
    skip: "Maybe later",
  },
  automation: {
    step: "Automation",
    eyebrow: "Permission 2 of 2 · why",
    heading: ["See the sites", "you visit"],
    points: [
      "It reads the address of the page you’re on — so it knows you were reading docs, not scrolling Reddit.",
      "Works in Chrome, Brave, Edge, Arc, Vivaldi and Opera — you’re asked once for each. Private windows are never read.",
      "Optional — without it, and always in Safari and Firefox, your browser time still counts, just not which pages it went to.",
    ],
    grantLabel: "Automation",
    grantSub: "Prompts your browser the first time.",
    noBrowser:
      "No browser is open, so there’s nothing to ask yet. Open your browser — UsageOS will request access the first time you use it, or grant it here once it’s running.",
    skip: "Skip",
  },
  background: {
    step: "Background",
    eyebrow: "In your menu bar",
    heading: ["Runs quietly in", "the background"],
    points: [
      "UsageOS lives in your menu bar. Close the window and tracking keeps going — no Dock icon hanging around.",
      "Start at login and your day is tracked from the moment you sit down. Nothing to remember, nothing to open.",
      "Off by default — turn it on here (recommended), or later in Settings.",
    ],
    grantLabel: "Start at login",
    grantSub: "Adds UsageOS to your Login Items.",
  },
  updates: {
    step: "Updates",
    eyebrow: "One last thing",
    heading: ["Keep it", "up to date"],
    points: [
      "UsageOS can ask GitHub once a day whether a newer version exists. It sends only the version number — never your activity or any tracked data.",
      "It’s how fixes reach you, and every update is signed so a tampered one can’t install.",
      "Off by default. Turn it on here (recommended), or anytime in Settings.",
    ],
    grantLabel: "Automatic updates",
    grantSub: "Recommended. Change anytime in Settings.",
  },
  ready: {
    step: "Ready",
    eyebrow: "You’re all set",
    heading: "That’s it.",
    lead: "UsageOS is tracking quietly from here. Open it whenever you want to look — there’s nothing to keep up with.",
    degraded: (bold: (word: string) => ReactNode) => (
      <>
        Running with app-level data for now — you’ll see apps but not titles, projects or sites.
        Grant the rest anytime in {bold("Settings")}.
      </>
    ),
    next: "Open my day →",
  },
};
