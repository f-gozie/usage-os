// A made-up year for the page's pictures: no real person, no real data. Seeded, so every
// visitor sees the same year. Each day is a list of stretches (minutes from midnight) by category.
export type Cat = "deep" | "research" | "comms" | "breaks" | "personal";
export type Seg = { s: number; e: number; cat: Cat; app?: string; site?: string; proj?: string };
export type Day = { date: Date; segs: Seg[]; gap: boolean };

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(R: () => number, table: [T, number][]): T => {
  let x = R() * table.reduce((s, t) => s + t[1], 0);
  for (const [v, w] of table) if ((x -= w) < 0) return v;
  return table[table.length - 1][0];
};
const MODE: Record<string, [Cat, number][]> = {
  work: [["deep", 0.46], ["research", 0.25], ["comms", 0.2], ["personal", 0.05], ["breaks", 0.04]],
  weekend: [["breaks", 0.3], ["research", 0.3], ["personal", 0.17], ["deep", 0.15], ["comms", 0.08]],
  evening: [["breaks", 0.36], ["research", 0.24], ["deep", 0.24], ["comms", 0.1], ["personal", 0.06]],
};
const LEN: Record<Cat, [number, number]> = { deep: [12, 75], research: [4, 28], comms: [3, 20], breaks: [10, 60], personal: [5, 30] };

// Which project the code editors were in, month by month.
const ERA: [string, number][][] = [
  [["ledger-api", 1]], [["ledger-api", 1]],
  [["ledger-api", 0.8], ["dotfiles", 0.2]], [["ledger-api", 0.7], ["portfolio-site", 0.3]],
  [["fieldnotes", 0.75], ["ledger-api", 0.25]], [["fieldnotes", 0.9], ["dotfiles", 0.1]],
  [["fieldnotes", 0.6], ["kiln", 0.4]], [["kiln", 0.9], ["fieldnotes", 0.1]],
  [["kiln", 0.7], ["ledger-api", 0.3]], [["fieldnotes-ios", 0.65], ["kiln", 0.35]],
  [["fieldnotes-ios", 0.8], ["fieldnotes", 0.2]], [["fieldnotes-ios", 0.5], ["portfolio-site", 0.5]],
];
const CODE = new Set(["Zed", "Ghostty", "Cursor", "Xcode"]);
const PLACES: Record<Cat, (late: boolean) => [string, number][]> = {
  deep: (late) => [["Zed", late ? 0.14 : 0.3], ["Claude", 0.2], ["Ghostty", 0.15], ["Cursor", 0.08], ["Figma", 0.08], ["chatgpt.com", 0.07], ["TablePlus", 0.04], ["Notion", 0.04], ["Xcode", late ? 0.26 : 0.02]],
  research: () => [["github.com", 0.22], ["x.com", 0.14], ["news.ycombinator.com", 0.12], ["reddit.com", 0.12], ["developer.apple.com", 0.1], ["stackoverflow.com", 0.08], ["wikipedia.org", 0.08], ["docs.rs", 0.06], ["bbc.co.uk", 0.08]],
  comms: () => [["Slack", 0.45], ["WhatsApp", 0.22], ["Mail", 0.2], ["Telegram", 0.08], ["Zoom", 0.05]],
  breaks: () => [["youtube.com", 0.5], ["Prime Video", 0.2], ["netflix.com", 0.15], ["Spotify", 0.08], ["twitch.tv", 0.07]],
  personal: () => [["Messages", 0.3], ["Notion", 0.25], ["amazon.co.uk", 0.3], ["Music", 0.15]],
};
// What was on screen for a stretch: a site (in Chrome) or an app, and for code editors, the project.
function place(R: () => number, cat: Cat, month: number): { app: string; site?: string; proj?: string } {
  const v = pick(R, PLACES[cat](month >= 9));
  const o: { app: string; site?: string; proj?: string } = v.includes(".") ? { app: "Chrome", site: v } : { app: v };
  if (cat === "deep" && CODE.has(o.app)) o.proj = o.app === "Xcode" && month >= 9 ? "fieldnotes-ios" : pick(R, ERA[month]);
  return o;
}

type Range = [number, number]; // month*100+day, inclusive
export function makeYear(o: { seed: number; start: Date; end: Date; unrecorded?: Range[]; away?: Range[] }): Day[] {
  const R = mulberry32(o.seed);
  const g = () => (R() + R() + R() + R() - 2) / 0.577;
  const rn = (a: number, b: number) => a + (b - a) * R();
  const inR = (k: number, rs?: Range[]) => (rs || []).some(([a, b]) => k >= a && k <= b);
  const n = Math.round((+o.end - +o.start) / 864e5) + 1;
  const days: Day[] = [];
  let carry: Seg[] = [];
  for (let i = 0; i < n; i++) {
    const dt = new Date(o.start.getFullYear(), o.start.getMonth(), o.start.getDate() + i);
    const day: Day = { date: dt, segs: carry, gap: false };
    carry = [];
    days.push(day);
    const wk = dt.getDay() === 0 || dt.getDay() === 6;
    const key = (dt.getMonth() + 1) * 100 + dt.getDate();
    if (inR(key, o.unrecorded)) { day.gap = true; day.segs = []; continue; }
    if (inR(key, o.away) || R() < (wk ? 0.2 : 0.035)) continue;
    const push = (seg: Seg) => {
      seg.s = Math.round(seg.s); seg.e = Math.round(seg.e);
      if (seg.e <= seg.s) return;
      if (seg.s >= 1440) carry.push({ ...seg, s: seg.s - 1440, e: seg.e - 1440 });
      else if (seg.e > 1440) { day.segs.push({ ...seg, e: 1440 }); carry.push({ ...seg, s: 0, e: seg.e - 1440 }); }
      else day.segs.push(seg);
    };
    const fill = (a: number, b: number, mode: string) => {
      let t = a;
      while (t < b - 2) {
        const c = pick(R, MODE[mode]);
        const e = Math.min(b, t + rn(LEN[c][0], LEN[c][1]));
        push({ s: t, e, cat: c, ...place(R, c, dt.getMonth()) });
        t = e + (R() < 0.5 ? rn(4, 18) : 0);
      }
    };
    if (wk) { const s = Math.max(420, 650 + g() * 50); fill(s, s + rn(90, 300), "weekend"); }
    else {
      const s = Math.max(345, 560 + g() * 28), ls = 770 + g() * 15, le = ls + rn(30, 65), end = 1090 + g() * 40;
      fill(s, ls, "work"); fill(le, end, "work");
    }
    if (R() < (wk ? 0.5 : 0.66)) {
      const es = 1195 + g() * 50;
      let len = rn(45, 190);
      if (R() < 0.2) len += rn(60, 150);
      fill(es, Math.min(es + len, 1440 + 170), "evening");
    }
  }
  return days;
}

export const YEAR = makeYear({
  seed: 3, start: new Date(2026, 0, 1), end: new Date(2026, 11, 31),
  unrecorded: [[1107, 1108]], away: [[801, 814], [1224, 1231]],
});
