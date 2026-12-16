<p align="center">
  <img src="docs/banner.png" alt="UsageOS" width="820">
</p>

<p align="center">
  <a href="https://github.com/f-gozie/usage-os/actions/workflows/ci.yml"><img src="https://github.com/f-gozie/usage-os/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/license-MIT-1B45BE.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/platform-macOS-161616.svg" alt="Platform: macOS">
  <a href="https://github.com/f-gozie/usage-os/releases/latest"><img src="https://img.shields.io/github/v/release/f-gozie/usage-os?color=1B45BE" alt="Latest release"></a>
  <a href="https://github.com/f-gozie/usage-os/releases"><img src="https://img.shields.io/github/downloads/f-gozie/usage-os/total?color=161616" alt="Downloads"></a>
</p>

<p align="center"><a href="https://usageos.app"><b>usageos.app</b></a> · <a href="https://github.com/f-gozie/usage-os/releases/latest">Download for Mac</a> · <code>brew install --cask f-gozie/tap/usageos</code></p>

UsageOS is a private, on-device time tracker. It runs quietly in the background, keeps track of which app and window you're using, and shows you where your time actually went — by the hour, and by the kind of work it was. Everything stays on your machine — macOS is the first platform it runs on.

<p align="center">
  <img src="docs/dial.gif" alt="A made-up day in UsageOS: the dial fills hour by hour, the recap writes itself and the totals grow" width="820">
</p>

## What it shows

- **A day dial.** Your whole day on a 24-hour clock, with each stretch coloured by the kind of work it was.
- **A daily recap.** A few plain sentences about your day, written on your machine.
- **A week and a timeline.** Seven days side by side, and a scrollable list when you want the detail.
- **A calendar.** Each month as a dial per day, and the year as a bar per day. Click any day to open it.
- **Your year as rings.** In December and January, your year as one picture: a ring for every day, with the months, the apps and sites you used most, and pictures you can save. Project names can be hidden, and apps you've marked private are never named.
- **Two ways to read it.** By category — work, browsing, messaging, entertainment, personal — and by project, recognised from the repo you're working in, so the same work doesn't fragment across your editor, terminal, and browser.

<p align="center">
  <img src="docs/screenshots/day.png" alt="The day view — your day on a 24-hour dial, with a written recap" width="820">
</p>
<p align="center">
  <img src="docs/screenshots/week.png" alt="The week view — seven days as mini-dials" width="410">
  <img src="docs/screenshots/timeline.png" alt="The timeline — every run of the day, with the apps inside" width="410">
</p>

## Privacy

- **Nothing leaves your machine.** No cloud, no account, no telemetry, and no network calls in the data path. It's open source, so you can read the code and check for yourself.
- **Your data is one file** — a local SQLite database on your machine. Export it or delete it whenever you want.
- **It never uses screen recording.** It reads window titles and, if you allow it, the address of the page open in your browser. That's all it reads.
- **You stay in control.** For incognito and private windows, no title or URL is ever stored. When it can't tell whether a browser window is private — always in Safari and Firefox, and in any browser without the Automation permission — it stores only the browser and the time. You can leave any app or site out completely, or mark one private so it still counts the time but hides the title — your password manager or bank included.

## Permissions

UsageOS asks for two macOS permissions. Both are optional — it still works without them, just with less detail.

- **Accessibility** — to read the title of your active window, so it can tell what you were working on, not just which app was open.
- **Automation** — to check that a browser window isn't private and read the address of its tab, so browsing shows the actual site and page instead of just “browsing.” Private windows are never read. Without it, browsers are recorded as time only. Chrome, Brave, Edge, Arc, Vivaldi and Opera support this; Safari and Firefox don't, so they're always recorded as time only.

It never asks for Screen Recording.

## Languages

UsageOS uses your Mac's language. It's available in English and Simplified Chinese, and anything else shows in English.

To add a language, copy `src/locales/en` to a folder named for the language (for example `src/locales/fr`) and translate the text in it. The app won't build until every line is translated, so it can't ship half-done. Add the language to `src/locales/index.ts`. The menu-bar text and the notification are in `src-tauri/src/locale.rs`. The daily recap can stay in English at first. Then open a pull request; if any of this is unclear, open an issue and I'll help.

## Install

**Homebrew:**

```sh
brew install --cask f-gozie/tap/usageos
```

**Or download directly:** grab the latest signed, notarized Universal DMG from the [Releases page](https://github.com/f-gozie/usage-os/releases/latest), open it, and drag UsageOS into Applications. Universal · macOS 13+ · ~15 MB.

Either way, UsageOS can keep itself up to date — automatic checks are opt-in (off by default; enable them in onboarding or Settings), and every update is signed. Or build it from source below — it's a normal Tauri app.

## Build from source

**Requirements**

- macOS
- Rust (stable)
- Node.js 22 or newer
- Xcode Command Line Tools — `xcode-select --install`

**Run it**

```bash
npm install
npm run tauri dev
```

**Build a release**

```bash
./sidecar/build.sh      # builds the recap helper → src-tauri/binaries/usageos-ai
npm run tauri build
```

The daily recap can use Apple's on-device model (Foundation Models, macOS 26). When that isn't available, UsageOS writes a plain recap instead — nothing else changes.

## Develop

```bash
cargo test --manifest-path src-tauri/Cargo.toml   # Rust tests
npm test                                           # TypeScript tests
```

Before a pull request, these checks must pass: `cargo clippy -D warnings`, `cargo fmt --check`, `cargo test`, `tsc`, and the generated IPC bindings must be up to date.

## How it works

A Rust backend watches macOS for window and app changes through the native Accessibility and Automation APIs, works out the category and project, and stores everything in SQLite. A React and TypeScript frontend draws the dial and the rest of the interface. The recap is written by a small Swift helper using Apple's on-device model, with a plain-text fallback when it isn't available. The interface between Rust and the frontend is generated from the Rust side, so the two can't drift apart.

More detail is in [`context/architecture.md`](context/architecture.md).

## How this was built

UsageOS was built with [Claude Code](https://claude.com/claude-code) as a hands-on collaborator — I set the direction and reviewed the changes; a lot of the implementation is Claude's. The commit history, the [decision log](context/decisions.md), and the [plans and handoffs](context/plans/) are kept as the real, unedited trail of how it actually came together — some commits are Claude-authored, all under review. The way it was made is part of what this repo is for.

## Project docs

- **What it is and why** → [`context/vision.md`](context/vision.md)
- **Decisions** → [`context/decisions.md`](context/decisions.md)
- **Architecture** → [`context/architecture.md`](context/architecture.md)
- **Design system** → [`context/design-system.md`](context/design-system.md)
- **Engineering standards** → [`context/standards/`](context/standards/)
- **Feasibility & risk audit** → [`context/feasibility/`](context/feasibility/)
- **Plans** → [`context/plans/`](context/plans/)
- **Contributor &amp; agent guide** → [`CLAUDE.md`](CLAUDE.md)

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](.github/CONTRIBUTING.md).

## License

MIT — see [LICENSE](LICENSE).
