// The Wrapped's scenes (D80), drawn on a 1080×1080 canvas as a pure function of time: the same
// `t` always gives the same frame, so a scene can be played, held, or shown as a still.
// Ported from design/wrapped-film.html. Every number comes from the Rust `WrappedView`; nothing
// is counted here (hard rule 6).
import type { CategorySlice, WrappedView } from "@/lib/tauri";

export const FILM_SIZE = 1080;
const W = FILM_SIZE;
const BEAT = 0.5;
const HOLE = 0.12;

// The Wrapped's own grade (D80): the five category colours lifted, on a blacker ink and a
// brighter paper. It is the one surface that does not use the theme tokens.
const INK = "#0B0B0B";
const PAPER = "#F5F1E6";
const FG = "#FFFFFF";
const MUTED = "#9A9A96";
const PMUTED = "#5A5A56";
const TRACK = "#262626";
const ON_INK: Record<string, string> = {
  deep: "#4C7DFF",
  research: "#FF4A3D",
  comms: "#FFD01F",
  breaks: "#EDE8DA",
  personal: "#3EE08B",
};
const ON_PAPER: Record<string, string> = {
  deep: "#1F4FE6",
  research: "#F0281C",
  comms: "#F7B500",
  breaks: "#0B0B0B",
  personal: "#17A75C",
};
/** Grounds for the full-bleed scenes, in the order they are used. */
const GROUNDS = ["deep", "comms", "research", "personal"];
/** The band behind each month's project, in turn. */
const BANDS = ["deep", "research", "comms", "personal", "breaks"];
/** The row of month bars at the foot of the months scene, in canvas units. */
const STRIP = { left: 60, width: 960, gap: 12, base: 1000, tallest: 96 };
/** Where that row sits in the picture, as fractions of its height: the months are buttons there. */
export const MONTH_STRIP = { top: 880 / W, height: 170 / W };

/** The words drawn on the canvas, in the app's language. */
export interface FilmText {
  wordmark: string;
  oneDay: string;
  days: (count: number) => string;
  ringForEveryDay: string;
  midnightAtTop: string;
  emptyIsSleep: string;
  timeAtComputer: string;
  hours: string;
  onDays: (days: number, from: string, to: string) => string;
  whereItWent: string;
  monthByMonth: string;
  /** "28 days", or "13 days so far" for a month that isn't over. */
  monthDays: (days: number, soFar: boolean) => string;
  /** "182h". */
  hoursShort: (hours: string) => string;
  workedOnMost: string;
  noProject: string;
  appUsedMost: string;
  inBrowser: string;
  /** "most on github.com, 22h". */
  mostOn: (site: string, hours: string) => string;
  mostTimeIn: string;
  topSite: string;
  hoursIn: (hours: string) => string;
  then: (places: string[]) => string;
  switched: string;
  times: (count: string) => string;
  onceEvery: (seconds: number) => string;
  firstThing: string;
  onDaysOf: (days: number, total: number) => string;
  latestNight: string;
  whatAndWhere: (category: string, place: string) => string;
  tagline: string;
  local: string;
  site: string;
  monthsShort: readonly string[];
}

/** Locale-aware formatting the scenes need. */
export interface FilmFormat {
  number: (n: number) => string;
  /** Unix seconds → "6:20 AM". */
  clock: (unixSecs: number) => string;
  /** Unix seconds → "Sunday 12 July". */
  longDate: (unixSecs: number) => string;
  /** Unix seconds → "12 Jul". */
  shortDate: (unixSecs: number) => string;
  /** Unix seconds → "12 July". */
  dayMonth: (unixSecs: number) => string;
  /** 1–12 → "October". */
  month: (month: number) => string;
}

export interface Scene {
  id: string;
  /** What the scene says, for a screen reader (the canvas itself is a picture). */
  label: string;
  t0: number;
  t1: number;
  /** Where the scene comes to rest, in film time. */
  hold: number;
  draw: (g: CanvasRenderingContext2D, lt: number, t: number) => void;
}

/** One month's bar in the months scene: what it says, and where it is across the picture (0–1). */
export interface MonthBar {
  label: string;
  x: number;
  width: number;
}

export interface Film {
  duration: number;
  scenes: Scene[];
  months: MonthBar[];
  /** Draws the frame at `t`. In the months scene, `month` holds on that month instead. */
  render: (g: CanvasRenderingContext2D, t: number, month?: number) => void;
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const eo = (p: number) => 1 - Math.pow(1 - p, 3);
const eio = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const back = (p: number) => 1 + 2.9 * Math.pow(p - 1, 3) + 1.9 * Math.pow(p - 1, 2);
/** Lands big, settles fast. `since` is seconds since the hit. */
const pop = (since: number, k = 0.15, tau = 0.05) => 1 + k * Math.exp(-Math.max(0, since) / tau);
const ang = (minutes: number) => (minutes / 1440) * 2 * Math.PI - Math.PI / 2;

interface TextOptions {
  font?: "Anton" | "Jost";
  weight?: number;
  color?: string;
  align?: CanvasTextAlign;
  spacing?: number;
  scale?: number;
  tau?: number;
}

export function createFilm(view: WrappedView, text: FilmText, fmt: FilmFormat): Film {
  const days = view.days;
  const cats = view.categories.filter((c) => c.secs > 0);
  const hoursOf = (secs: number) => fmt.number(Math.round(secs / 3600));
  const inkOf = (c: CategorySlice | undefined) => (c && (ON_INK[c.slug] ?? c.color)) || MUTED;
  const paperOf = (c: CategorySlice | undefined) => (c && (ON_PAPER[c.slug] ?? c.color)) || PMUTED;
  const first = days[0];
  const last = days[days.length - 1];
  const one = days.slice(0, 14).find((d) => d.active_secs > 6 * 3600) ?? first;

  // ── drawing helpers, all closed over the context passed to `render` ──
  let g: CanvasRenderingContext2D;
  const bg = (color: string) => {
    g.fillStyle = color;
    g.fillRect(0, 0, W, W);
  };
  const txt = (s: string, x: number, y: number, size: number, o: TextOptions = {}) => {
    g.font = `${o.weight ?? 400} ${size}px ${o.font ?? "Anton"}`;
    g.fillStyle = o.color ?? FG;
    g.textAlign = o.align ?? "left";
    g.textBaseline = "alphabetic";
    g.letterSpacing = `${o.spacing ?? 0}px`;
    g.fillText(s, x, y);
    g.letterSpacing = "0px";
  };
  const fit = (s: string, maxWidth: number, maxSize: number) => {
    g.font = "400 100px Anton";
    const width = g.measureText(s).width || 1;
    return Math.min(maxSize, (100 * maxWidth) / width);
  };
  /** Type rises into place from behind a straight edge at its baseline. */
  const rise = (s: string, x: number, y: number, size: number, p: number, o: TextOptions = {}) => {
    if (p <= 0) return;
    g.save();
    g.beginPath();
    g.rect(0, y - size * 1.15, W, size * 1.33);
    g.clip();
    txt(s, x, y + (1 - eo(clamp(p))) * size * 1.2, size, o);
    g.restore();
  };
  /** Type lands oversized and snaps to size. */
  const slam = (s: string, x: number, y: number, size: number, since: number, o: TextOptions = {}) => {
    if (since < 0) return;
    const k = pop(since, o.scale ?? 0.22, o.tau ?? 0.05);
    const ay = y - size * 0.36;
    g.save();
    g.translate(x, ay);
    g.scale(k, k);
    g.translate(-x, -ay);
    txt(s, x, y, size, o);
    g.restore();
  };
  const cam = (zoom: number, fx: number, fy: number, draw: () => void) => {
    g.save();
    g.translate(W / 2, W / 2);
    g.scale(zoom, zoom);
    g.translate(-fx, -fy);
    draw();
    g.restore();
  };
  const jost = (weight: number, o: TextOptions = {}): TextOptions => ({ font: "Jost", weight, ...o });

  interface RingOptions {
    rot?: number;
    /** Draw only this category (an index into the view's categories), in ink. */
    only?: number;
    dim?: number;
    /** A day to draw wider and at full strength. */
    highlight?: number;
    highlightWidth?: number;
  }
  /** The first `n` days as `n` rings. Rings overlap a little so no ink shows between them. */
  const rings = (cx: number, cy: number, R: number, count: number, o: RingOptions = {}) => {
    const n = Math.max(1, Math.min(days.length, Math.round(count)));
    const r0 = R * HOLE;
    const w = (R - r0) / n;
    const rot = o.rot ?? 0;
    const base = g.globalAlpha;
    for (let i = 0; i < n; i++) {
      const day = days[i];
      const r = r0 + (i + 0.5) * w;
      if (day.unrecorded) {
        if (n === days.length && o.only == null) {
          g.globalAlpha = base * (o.dim ?? 1);
          g.setLineDash([2, 7]);
          g.strokeStyle = MUTED;
          g.lineWidth = Math.max(w * 0.4, 0.8);
          g.beginPath();
          g.arc(cx, cy, r, 0, 7);
          g.stroke();
          g.setLineDash([]);
        }
        continue;
      }
      const hi = o.highlight === i;
      g.lineWidth = hi ? (o.highlightWidth ?? w) : Math.max(w * (n > 40 ? 1.12 : 0.86), 1);
      g.globalAlpha = base * (hi ? 1 : (o.dim ?? 1));
      for (const run of day.runs) {
        if (o.only != null && run.category !== o.only && !hi) continue;
        g.strokeStyle = o.only != null && !hi ? INK : inkOf(view.categories[run.category]);
        g.beginPath();
        g.arc(cx, cy, r, ang(run.start_min) + rot, ang(run.end_min) + rot);
        g.stroke();
      }
    }
    g.globalAlpha = base;
  };
  const ticks = (cx: number, cy: number, R: number, alpha = 1, upto = 4) => {
    if (alpha <= 0) return;
    g.save();
    g.globalAlpha *= alpha;
    [0, 6, 12, 18].slice(0, upto).forEach((hour) => {
      const a = (hour / 24) * 2 * Math.PI;
      const s = Math.sin(a);
      const c = -Math.cos(a);
      g.strokeStyle = MUTED;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx + (R + 10) * s, cy + (R + 10) * c);
      g.lineTo(cx + (R + 24) * s, cy + (R + 24) * c);
      g.stroke();
      txt(String(hour || 24), cx + (R + 47) * s, cy + (R + 47) * c + 11, 28, { color: MUTED, align: "center" });
    });
    g.restore();
  };
  /** A hand from the hole outward, and a triangle beyond it pointing in. */
  const marker = (cx: number, cy: number, a: number, r0: number, r1: number, since: number) => {
    const s = Math.cos(a);
    const c = Math.sin(a);
    g.strokeStyle = FG;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx + r0 * s, cy + r0 * c);
    g.lineTo(cx + (r1 + 4) * s, cy + (r1 + 4) * c);
    g.stroke();
    g.save();
    g.translate(cx + (r1 + 6) * s, cy + (r1 + 6) * c);
    g.rotate(a + Math.PI / 2);
    const k = pop(since, 0.5, 0.06);
    g.scale(k, k);
    g.fillStyle = FG;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-15, -28);
    g.lineTo(15, -28);
    g.closePath();
    g.fill();
    g.restore();
  };

  // ── scenes, laid end to end; one with nothing to say is left out ──
  const scenes: Scene[] = [];
  const add = (id: string, seconds: number, hold: number, label: string, draw: Scene["draw"]) => {
    const t0 = scenes.length ? scenes[scenes.length - 1].t1 : 0;
    scenes.push({ id, label, t0, t1: t0 + seconds, hold: t0 + hold, draw });
  };

  const ROLL = [2.0, 2.5, 3.0, 3.125, 3.25, 3.375, 3.5, 3.5625, 3.625, 3.6875, 3.75, 3.8125, 3.875, 3.9375];
  const ROLL_DAYS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 22, 27, 33, 40];
  const oneDayStill = fmt.longDate(one.day_start);
  add("one-day", 4, 1.95, `${text.oneDay}. ${oneDayStill}`, (_g, lt) => {
    bg(INK);
    if (lt < 2) {
      const R = 300;
      const lw = 58;
      const sweep = eio(prog(lt, 0.15, 1.7)) * 1440;
      g.strokeStyle = TRACK;
      g.lineWidth = lw;
      g.beginPath();
      g.arc(540, 540, R, 0, 7);
      g.stroke();
      for (const run of one.runs) {
        if (run.start_min >= sweep) break;
        g.strokeStyle = inkOf(view.categories[run.category]);
        g.beginPath();
        g.arc(540, 540, R, ang(run.start_min), ang(Math.min(run.end_min, sweep)));
        g.stroke();
      }
      if (sweep < 1440) marker(540, 540, ang(sweep), R - lw / 2 - 90, R + lw / 2, 1);
      ticks(540, 540, R + 30, 1, Math.floor(lt / BEAT) + 1);
      rise(text.oneDay, 540, 562, 108, prog(lt, 0.5, 1.0), { align: "center" });
      rise(oneDayStill, 540, 614, 30, prog(lt, 0.8, 1.3), jost(500, { color: MUTED, align: "center" }));
      rise(text.wordmark, 60, 96, 34, prog(lt, 0.1, 0.6), { spacing: 6 });
      return;
    }
    let i = 0;
    ROLL.forEach((at, k) => {
      if (lt >= at) i = k;
    });
    const n = Math.min(ROLL_DAYS[i], days.length);
    const since = lt - ROLL[i];
    cam(pop(since, 0.07, 0.05), 540, 540, () => rings(540, 500, 360, n));
    txt(text.wordmark, 60, 96, 34, { spacing: 6 });
    slam(text.days(n), 60, 1040, 150, since, { scale: 0.1 });
    txt(fmt.shortDate(days[n - 1].day_start), 1020, 1036, 30, jost(600, { color: MUTED, spacing: 5, align: "right" }));
  });

  add("year", 6, 3.9, `${text.days(days.length)}. ${text.ringForEveryDay}. ${text.midnightAtTop} ${text.emptyIsSleep}`, (_g, lt, t) => {
    bg(INK);
    const n = lerp(Math.min(40, days.length), days.length, eo(prog(lt, 0, 3.0)));
    const rot = lerp(-2.4, 0, eo(prog(lt, 0, 2.8)));
    const push = eio(prog(lt, 4.0, 4.9)) - eio(prog(lt, 5.5, 6.0));
    const zoom = lerp(1.75, 1, eo(prog(lt, 0, 2.6))) * lerp(1, 2.15, push) * (1 + 0.012 * Math.exp(-(t % BEAT) / 0.09));
    cam(zoom, lerp(540, 585, push), lerp(540, 262, push), () => {
      rings(540, 540, 455, n, { rot });
      ticks(540, 540, 455, prog(lt, 2.6, 3.0));
    });
    g.save();
    g.globalAlpha = 1 - push;
    slam(String(new Date(first.day_start * 1000).getFullYear()), 60, 150, 118, lt, { scale: 0.6, tau: 0.07 });
    txt(text.days(Math.round(n)), 1020, 1040, 60, { align: "right" });
    txt(fmt.shortDate(days[Math.round(n) - 1].day_start), 60, 1036, 30, jost(600, { color: MUTED, spacing: 5 }));
    rise(text.ringForEveryDay, 1020, 96, 26, prog(lt, 3.0, 3.4), jost(600, { align: "right", spacing: 5 }));
    g.restore();
    if (push > 0) {
      g.save();
      g.globalAlpha = push;
      g.fillStyle = INK;
      g.fillRect(0, 870, W, 210);
      rise(text.midnightAtTop, 60, 960, 64, prog(lt, 4.4, 4.8));
      rise(text.emptyIsSleep, 60, 1036, 64, prog(lt, 4.9, 5.3), { color: MUTED });
      g.restore();
    }
  });

  // One kind of activity a second, each full-bleed in its own colour with its rings in ink.
  const kinds = cats.slice(0, 4);
  if (kinds.length > 0) {
    const label = kinds.map((c) => `${c.name} ${Math.round(c.pct)}%`).join(", ");
    add("kinds", kinds.length, kinds.length - 0.05, label, (_g, lt) => {
      const k = Math.min(kinds.length - 1, Math.floor(lt));
      const c = kinds[k];
      const since = lt - k;
      const word = c.name.toUpperCase();
      bg(inkOf(c));
      cam(pop(since, 0.05, 0.06), 540, 540, () => rings(540, 440, 400, days.length, { only: view.categories.indexOf(c) }));
      slam(word, 60, 1040, fit(word, 650, 190), since, { color: INK, scale: 0.12 });
      slam(`${Math.round(c.pct)}%`, 1020, 1040, 130, since, { color: INK, align: "right", scale: 0.12 });
    });
  }

  const totalHours = Math.round(view.active_secs / 3600);
  const span = text.onDays(view.days_with_activity, fmt.dayMonth(first.day_start), fmt.dayMonth(last.day_start));
  add("hours", 4, 3.0, `${text.timeAtComputer}: ${fmt.number(totalHours)} ${text.hours}, ${span}`, (_g, lt) => {
    bg(ON_PAPER.deep);
    const c1 = back(prog(lt, 0.5, 0.8));
    const c2 = back(prog(lt, 1.0, 1.3));
    const c3 = eo(prog(lt, 1.5, 1.9));
    if (prog(lt, 0.5, 0.8) > 0) {
      g.fillStyle = ON_PAPER.research;
      g.beginPath();
      g.arc(940, 930, Math.max(0, 235 * c1), 0, 7);
      g.fill();
    }
    if (prog(lt, 1.0, 1.3) > 0) {
      g.fillStyle = ON_PAPER.comms;
      g.beginPath();
      g.moveTo(1010, 70);
      g.lineTo(1010, 70 + 190 * c2);
      g.lineTo(1010 - 190 * c2, 70);
      g.closePath();
      g.fill();
    }
    if (c3 > 0) {
      g.fillStyle = INK;
      g.fillRect(0, 990, 560 * c3, 90);
    }
    rise(text.timeAtComputer, 70, 150, 30, prog(lt, 0.1, 0.5), jost(600, { color: PAPER, spacing: 6 }));
    const size = fit(fmt.number(totalHours), 940, 470);
    txt(fmt.number(Math.round(eo(prog(lt, 0.15, 2.9)) * totalHours)), 60, 640, size, { color: PAPER });
    rise(text.hours, 66, 800, 150, prog(lt, 0.5, 0.9), { color: PAPER });
    rise(span, 70, 880, 34, prog(lt, 2.2, 2.6), jost(500, { color: PAPER }));
  });

  // Stripes as wide as each share, bending into the UsageOS mark.
  if (cats.length > 0) {
    const floor = cats.map((c) => Math.max(c.secs / view.active_secs, 0.012));
    const sum = floor.reduce((a, b) => a + b, 0);
    const spans = floor.map((x) => x / sum);
    const strip = (p: number, drop: number) => {
      const R = 250;
      const thick = lerp(780, 100, p);
      const my = lerp(690, 850, p);
      const curve = p / R;
      const gap = lerp(0, ((5 * Math.PI) / 180) * R, p);
      const length = lerp(W, (((360 - 16) * Math.PI) / 180) * R, p);
      const avail = length - gap * (cats.length - 1);
      const at = (s: number, d: number): [number, number] => {
        if (curve < 1e-6) return [540 + s, my + d];
        const rho = 1 / curve;
        const a = s / rho;
        return [540 + (rho + d) * Math.sin(a), my - rho + (rho + d) * Math.cos(a)];
      };
      let s1 = length / 2;
      return cats.map((c, i) => {
        const len = spans[i] * avail;
        const s0 = s1 - len;
        const steps = Math.max(2, Math.ceil(len / 8));
        const dy = drop > 0 ? (1 - eo(prog(drop, i * 0.05, 0.32 + i * 0.05))) * -1100 : 0;
        g.beginPath();
        for (let k = 0; k <= steps; k++) {
          const [x, y] = at(lerp(s0, s1, k / steps), thick / 2);
          if (k) g.lineTo(x, y + dy);
          else g.moveTo(x, y + dy);
        }
        for (let k = steps; k >= 0; k--) {
          const [x, y] = at(lerp(s0, s1, k / steps), -thick / 2);
          g.lineTo(x, y + dy);
        }
        g.closePath();
        g.fillStyle = paperOf(c);
        g.fill();
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.stroke();
        const x = 540 + (s0 + s1) / 2;
        s1 = s0 - gap;
        return { x, width: len };
      });
    };
    const label = `${text.whereItWent}: ${cats.map((c) => `${c.name} ${Math.round(c.pct)}%`).join(", ")}`;
    add("where", 4, 3.6, label, (_g, lt) => {
      bg(PAPER);
      rise(text.whereItWent, 70, 170, 112, prog(lt, 0.1, 0.5), { color: INK });
      const p = eio(prog(lt, 1.0, 2.0));
      const parts = strip(p, lt < 1 ? lt + 1e-6 : 0);
      if (p < 1) {
        g.save();
        g.globalAlpha = (1 - prog(lt, 0.9, 1.1)) * prog(lt, 0.45, 0.6);
        parts.forEach((part, i) => {
          if (part.width > 110) txt(`${Math.round(cats[i].pct)}%`, part.x, 282, 64, { color: INK, align: "center" });
        });
        g.restore();
      }
      slam(`${fmt.number(totalHours)}h`, 540, 634, 92, lt - 2.0, { color: INK, align: "center" });
      cats.slice(0, 5).forEach((c, i) => {
        const x = 70 + i * 196;
        const since = lt - (2.0 + i * 0.25);
        if (since < 0) return;
        g.fillStyle = INK;
        g.fillRect(x, 914, 26, 26);
        g.fillStyle = paperOf(c);
        g.fillRect(x + 2, 916, 22, 22);
        txt(c.name, x, 968, 24, jost(600, { color: INK }));
        slam(`${Math.round(c.pct)}%`, x, 1050, 78, since, { color: INK, scale: 0.18 });
      });
    });
  }

  // Month by month: flicks through once and rests on the latest. `render` can hold on any of them.
  const months = view.months;
  const barWidth = (STRIP.width - STRIP.gap * (months.length - 1)) / Math.max(1, months.length);
  const barX = (i: number) => STRIP.left + i * (barWidth + STRIP.gap);
  const busiest = Math.max(1, ...months.map((m) => m.active_secs));
  const year = String(new Date(first.day_start * 1000).getFullYear());
  const hoursShort = (secs: number) => text.hoursShort(hoursOf(secs));
  const drawMonth = (i: number, since: number) => {
    const m = months[i];
    bg(INK);
    txt(text.monthByMonth, 60, 104, 28, jost(600, { color: MUTED, spacing: 6 }));
    txt(year, 1020, 104, 28, jost(600, { color: MUTED, spacing: 6, align: "right" }));
    const name = fmt.month(m.month).toUpperCase();
    slam(name, 60, 268, fit(name, 640, 150), since, { scale: 0.1 });
    slam(hoursShort(m.active_secs), 1020, 218, 74, since, { align: "right", scale: 0.1 });
    txt(text.monthDays(m.days_with_activity, m.so_far), 1020, 262, 26, jost(500, { color: MUTED, align: "right" }));

    const top = 350;
    const height = 270;
    if (m.project) {
      const band = height * pop(since, 0.1, 0.05);
      g.fillStyle = ON_INK[BANDS[i % BANDS.length]];
      g.fillRect(0, top + (height - band) / 2, W, band);
      const project = m.project.name.toUpperCase();
      const size = fit(project, 960, 150);
      // How tall the capitals stand at this size, so the label above clears them.
      g.font = `400 ${size}px Anton`;
      const cap = g.measureText("H").actualBoundingBoxAscent || size * 0.86;
      const y = top + (height - (86 + cap)) / 2;
      txt(text.workedOnMost, 60, y + 20, 23, jost(600, { color: INK, spacing: 4.6 }));
      slam(project, 60, y + 39 + cap, size, since, { color: INK, scale: 0.12 });
      const line = [hoursShort(m.project.secs)];
      if (m.then) line.push(text.then([`${m.then.name} ${hoursShort(m.then.secs)}`]));
      txt(line.join(" · "), 60, y + 81 + cap, 29, jost(500, { color: INK }));
    } else {
      g.strokeStyle = TRACK;
      g.lineWidth = 2;
      g.setLineDash([10, 8]);
      g.strokeRect(12, top + 12, W - 24, height - 24);
      g.setLineDash([]);
      txt(text.noProject, 60, top + height / 2 + 12, 36, jost(500));
    }

    // Left: the app. Right: the browser as a whole, and the site that took the most of it.
    const corner = (x: number, label: string, big: string, line: string) => {
      txt(label, x, 674, 20, jost(600, { color: MUTED, spacing: 3.6 }));
      txt(big, x, 732, fit(big, 440, 50));
      g.font = "500 26px Jost";
      const size = Math.min(26, (26 * 440) / (g.measureText(line).width || 1));
      txt(line, x, 768, size, jost(500, { color: MUTED }));
    };
    if (m.app) corner(60, text.appUsedMost, m.app.name.toUpperCase(), hoursShort(m.app.secs));
    if (m.browser_secs > 0) {
      const line = m.site ? text.mostOn(m.site.name, hoursShort(m.site.secs)) : "";
      corner(560, text.inBrowser, hoursShort(m.browser_secs), line);
    }

    months.forEach((other, k) => {
      const tall = Math.max(6, (STRIP.tallest * other.active_secs) / busiest);
      g.fillStyle = k === i ? PAPER : TRACK;
      g.fillRect(barX(k), STRIP.base - tall, barWidth, tall);
      const short = (text.monthsShort[other.month - 1] ?? "").toUpperCase();
      txt(short, barX(k) + barWidth / 2, STRIP.base + 30, 20, jost(600, { color: k === i ? PAPER : MUTED, align: "center", spacing: 2 }));
    });
  };
  const monthLabel = (m: (typeof months)[number]) =>
    [
      `${fmt.month(m.month)}: ${text.hoursIn(hoursOf(m.active_secs))}, ${text.monthDays(m.days_with_activity, m.so_far)}`,
      m.project ? `${text.workedOnMost}: ${m.project.name}` : text.noProject,
      m.app && `${text.appUsedMost}: ${m.app.name}`,
      m.browser_secs > 0 &&
        `${text.inBrowser}: ${text.hoursIn(hoursOf(m.browser_secs))}${m.site ? `, ${text.mostOn(m.site.name, hoursShort(m.site.secs))}` : ""}`,
    ]
      .filter(Boolean)
      .join(". ");
  if (months.length > 0) {
    const step = 0.375;
    const length = months.length * step + 1;
    const label = `${text.monthByMonth}. ${monthLabel(months[months.length - 1])}`;
    add("months", length, length - 0.1, label, (_g, lt) => {
      const i = Math.min(months.length - 1, Math.floor(lt / step));
      drawMonth(i, lt - i * step);
    });
  }

  // One fact at a time, each on its own colour.
  interface Fact {
    eyebrow: string;
    big: string;
    count?: number;
    line: string;
    then?: string;
  }
  const facts: Fact[] = [];
  const thenOf = (places: { name: string; secs: number }[]) =>
    places.length ? text.then(places.map((p) => `${p.name} ${hoursOf(p.secs)}h`)) : undefined;
  if (view.apps.length > 0) {
    facts.push({ eyebrow: text.mostTimeIn, big: view.apps[0].name.toUpperCase(), line: text.hoursIn(hoursOf(view.apps[0].secs)), then: thenOf(view.apps.slice(1, 3)) });
  }
  if (view.sites.length > 0) {
    facts.push({ eyebrow: text.topSite, big: view.sites[0].name.toUpperCase(), line: text.hoursIn(hoursOf(view.sites[0].secs)), then: thenOf(view.sites.slice(1, 3)) });
  }
  if (view.switches > 0) {
    facts.push({ eyebrow: text.switched, big: text.times(fmt.number(view.switches)), count: view.switches, line: text.onceEvery(view.active_secs / view.switches) });
  }
  if (view.first_thing) {
    facts.push({ eyebrow: text.firstThing, big: view.first_thing.name.toUpperCase(), line: text.onDaysOf(view.first_thing.days, view.days_with_activity) });
  }
  facts.forEach((fact, k) => {
    add(`fact-${k + 1}`, 2, 1.9, `${fact.eyebrow}: ${fact.big}, ${fact.line}`, (_g, lt) => {
      bg(ON_INK[GROUNDS[k % GROUNDS.length]]);
      txt(`${k + 1} / ${facts.length}`, 1020, 104, 28, jost(600, { color: INK, align: "right", spacing: 6 }));
      rise(fact.eyebrow, 64, 220, 34, prog(lt, 0.05, 0.4), jost(600, { color: INK, spacing: 6 }));
      const size = fit(fact.big, 950, 330);
      const shown = fact.count != null ? text.times(fmt.number(Math.round(eo(prog(lt, 0, 1.1)) * fact.count))) : fact.big;
      slam(shown, 60, 560 + size * 0.36, size, lt, { color: INK, scale: 0.16 });
      rise(fact.line, 64, 880, 44, prog(lt, 0.4, 0.8), jost(500, { color: INK }));
      if (fact.then) rise(fact.then, 64, 944, 34, prog(lt, 0.6, 1.0), jost(500, { color: INK }));
    });
  });

  const night = view.latest_night;
  const nightIndex = night ? days.findIndex((d) => d.day_start === night.day_start) : -1;
  if (night && nightIndex >= 0) {
    const when = fmt.clock(night.day_start + night.at_secs).toUpperCase();
    const where = night.category && night.place ? text.whatAndWhere(night.category, night.place) : "";
    add("night", 4, 3.1, `${text.latestNight}: ${when}, ${fmt.longDate(night.day_start)}. ${where}`, (_g, lt) => {
      bg(INK);
      const R = 420;
      const r0 = R * HOLE;
      const w = (R - r0) / days.length;
      const r = r0 + (nightIndex + 0.5) * w;
      const a = ang(night.at_secs / 60);
      const f = eio(prog(lt, 0.2, 1.2)) - eio(prog(lt, 3.3, 3.9));
      const hit = lt - 1.25;
      const shake = hit >= 0 ? Math.exp(-hit / 0.1) * 9 : 0;
      cam(lerp(1, 1.8, f), lerp(540, 540 + r * 0.62 * Math.cos(a), f) + Math.sin(lt * 120) * shake, lerp(540, 540 + r * 0.62 * Math.sin(a) + 90, f) + Math.cos(lt * 97) * shake, () => {
        rings(540, 540, R, days.length, { dim: lerp(1, 0.32, eio(prog(lt, 0.3, 1.2))), highlight: hit >= 0 ? nightIndex : undefined, highlightWidth: Math.max(w * 3, 10) });
        ticks(540, 540, R, 1 - f);
        if (hit >= 0) marker(540, 540, a, r0, r + 10, hit);
      });
      if (hit < 0) return;
      g.fillStyle = INK;
      g.fillRect(0, 832, W, 248);
      txt(text.latestNight, 64, 880, 28, jost(600, { color: MUTED, spacing: 6 }));
      slam(when, 60, 1046, 150, hit, { color: ON_INK.comms, scale: 0.25 });
      rise(fmt.longDate(night.day_start), 1020, 990, 34, prog(lt, 1.6, 2.0), jost(500, { align: "right" }));
      if (where) rise(where, 1020, 1036, 30, prog(lt, 1.9, 2.3), jost(500, { align: "right", color: MUTED }));
    });
  }

  const MARK: [string, number, number, number, number][] = [
    ["deep", 55.16, 17.41, 80.81, 61.83],
    ["research", 75.65, 70.77, 24.35, 70.77],
    ["comms", 19.19, 61.83, 44.84, 17.41],
  ];
  add("end", 4, 3.6, `${text.wordmark}. ${text.tagline} ${text.local}`, (_g, lt) => {
    bg(PAPER);
    const k = Math.max(0, back(prog(lt, 0, 0.4)));
    g.fillStyle = INK;
    g.fillRect(350 - 280 * k, 350 - 280 * k, 560 * k, 560 * k);
    if (prog(lt, 0, 0.4) >= 1) rings(350, 350, 250, Math.max(1, days.length * eio(prog(lt, 0.3, 1.5))));
    const scale = 3.4;
    MARK.forEach(([slug, x0, y0, x1, y1], i) => {
      const p = eo(prog(lt, 0.5 + i * 0.25, 0.9 + i * 0.25));
      if (p <= 0) return;
      const a0 = Math.atan2(y0 - 50, x0 - 50);
      let a1 = Math.atan2(y1 - 50, x1 - 50);
      if (a1 < a0) a1 += 2 * Math.PI;
      const cx = 670 + 50 * scale;
      const cy = 180 + 50 * scale;
      g.strokeStyle = INK;
      g.lineWidth = 10 * scale + 4;
      g.beginPath();
      g.arc(cx, cy, 33 * scale, a0 - 0.004, lerp(a0, a1, p) + 0.004);
      g.stroke();
      g.strokeStyle = ON_PAPER[slug];
      g.lineWidth = 10 * scale;
      g.beginPath();
      g.arc(cx, cy, 33 * scale, a0, lerp(a0, a1, p));
      g.stroke();
    });
    slam(text.wordmark, 62, 840, 196, lt - 1.0, { color: INK, spacing: 6, scale: 0.12 });
    rise(text.tagline, 70, 912, 44, prog(lt, 2.0, 2.4), jost(500, { color: INK }));
    rise(text.local, 70, 964, 34, prog(lt, 2.3, 2.7), jost(500, { color: PMUTED }));
    rise(text.site, 1020, 1030, 54, prog(lt, 2.6, 3.0), { color: INK, align: "right" });
  });

  const duration = scenes[scenes.length - 1].t1;
  return {
    duration,
    scenes,
    months: months.map((m, i) => ({ label: monthLabel(m), x: barX(i) / W, width: barWidth / W })),
    render(context, time, month) {
      g = context;
      const t = clamp(time, 0, duration - 1e-6);
      const scene = scenes.find((s) => t >= s.t0 && t < s.t1) ?? scenes[scenes.length - 1];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.lineCap = "butt";
      g.setLineDash([]);
      if (scene.id === "months" && month != null && months[month]) drawMonth(month, 99);
      else scene.draw(g, t - scene.t0, t);
    },
  };
}

/** The same year with every project renamed "Project A", "Project B"… (largest first), for a
 *  picture that shouldn't carry a client's name. Nothing else changes. */
export function hideProjectNames(view: WrappedView, label: (letter: string) => string): WrappedView {
  const totals = new Map<string, number>();
  for (const m of view.months) {
    for (const p of [m.project, m.then]) if (p) totals.set(p.name, (totals.get(p.name) ?? 0) + p.secs);
  }
  const order = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
  const hide = <P extends { name: string }>(p: P): P => ({ ...p, name: label(String.fromCharCode(65 + (order.indexOf(p.name) % 26))) });
  return {
    ...view,
    months: view.months.map((m) => ({ ...m, project: m.project && hide(m.project), then: m.then && hide(m.then) })),
  };
}

/** The days a year's Wrapped covers: 1 January to 31 December, as the caller's calendar sees them. */
export function calendarDays(year: number): { start: number; month: number; weekday: number }[] {
  const days = [];
  for (let d = new Date(year, 0, 1); d.getFullYear() === year; d = new Date(year, d.getMonth(), d.getDate() + 1)) {
    days.push({ start: Math.floor(d.getTime() / 1000), month: d.getMonth() + 1, weekday: d.getDay() });
  }
  return days;
}

/** Which year's Wrapped is on offer today: this year through December, last year in January. */
export function wrappedYearOn(today: Date): number | null {
  if (today.getMonth() === 11) return today.getFullYear();
  if (today.getMonth() === 0) return today.getFullYear() - 1;
  return null;
}

/** A year needs this many days with something tracked before its Wrapped is offered. */
export const WRAPPED_MIN_DAYS = 7;
