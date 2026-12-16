import type { APIRoute } from "astro";
import { SITE, REPO, MAKER, ONE_LINE, VERSION, MIN_MACOS, DOWNLOAD_PATH, BREW } from "../lib/site";
import { COMPARE } from "../data/compare";
import { GUIDES } from "../data/guides";

const body = `# UsageOS

> ${ONE_LINE}

## Facts

- Price: free. License: MIT. Source: ${REPO}
- Platform: macOS ${MIN_MACOS.replace(/\.0$/, "")} or later, Universal (Apple silicon and Intel). Current version: ${VERSION}.
- What it records: the app in front, its window title, and (with the Automation permission) the address of the page open in Chrome, Brave, Edge, Arc, Vivaldi or Opera. Safari and Firefox are recorded as time only.
- What it never does: it never uses screen recording or takes screenshots. No account, no cloud, no telemetry, no network calls in the data path.
- Where data lives: one SQLite file on the Mac. It can be exported to CSV, set to auto-delete, or wiped.
- Private windows: no title or URL is ever stored for incognito and private windows. Any app or site can be left out, or marked private so the time counts but the title is hidden.
- What it shows: the day as a 24-hour dial coloured by kind of work, a short written recap of the day, a week view, a timeline, a calendar of past days, and a yearly "Wrapped" (one ring per day).
- Categories and projects: time is sorted into categories by rules you own, and into projects recognised from the repo you're working in.
- The recap is written on the Mac. On macOS 26 it uses Apple's on-device model; otherwise a plain template.
- Updates: automatic update checks are opt-in and off by default.
- Languages: English and Simplified Chinese.
- Maker: ${MAKER.name} (${MAKER.url}).

## Install

- Download: ${new URL(DOWNLOAD_PATH, SITE).href}
- Homebrew: \`${BREW}\`
- Releases: ${REPO}/releases

## Comparisons

${COMPARE.map((c) => `- [UsageOS vs ${c.name}](${SITE}/compare/${c.slug}/): ${c.card}`).join("\n")}

## Guides

${GUIDES.map((g) => `- [${g.title}](${SITE}/guides/${g.slug}/)`).join("\n")}

## Links

- Website: ${SITE}
- Source and docs: ${REPO}
- Sitemap: ${SITE}/sitemap.xml
`;

export const GET: APIRoute = () =>
  new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
