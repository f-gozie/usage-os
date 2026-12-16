// The home page's moving parts: the year's rings, a made-up day playing in the app window,
// the day/week/month/year tabs and the theme switcher. All data here is made up.
import { YEAR, type Cat, type Day, type Seg } from "./sample-year";

const H = (h: number, m = 0) => h * 60 + m;
type Stretch = Seg & { app: string; site?: string; p?: string };
const DAY: Stretch[] = [
  { s: H(8, 5), e: H(8, 22), cat: "comms", app: "Slack" },
  { s: H(8, 22), e: H(10, 41), cat: "deep", app: "Zed", p: "ledger-api" },
  { s: H(10, 41), e: H(10, 58), cat: "research", app: "Chrome", site: "docs.rs" },
  { s: H(10, 58), e: H(11, 52), cat: "deep", app: "Ghostty", p: "ledger-api" },
  { s: H(11, 52), e: H(12, 6), cat: "comms", app: "WhatsApp" },
  { s: H(12, 6), e: H(12, 48), cat: "breaks", app: "Chrome", site: "youtube.com" },
  { s: H(13, 31), e: H(15, 9), cat: "deep", app: "Figma", p: "fieldnotes" },
  { s: H(15, 9), e: H(15, 33), cat: "research", app: "Chrome", site: "reddit.com" },
  { s: H(15, 33), e: H(17, 38), cat: "deep", app: "Claude", p: "ledger-api" },
  { s: H(17, 38), e: H(17, 59), cat: "comms", app: "Mail" },
  { s: H(18, 34), e: H(19, 12), cat: "personal", app: "Notion" },
  { s: H(21, 2), e: H(22, 16), cat: "breaks", app: "Prime Video" },
];
const CATL: Record<Cat, string> = { deep: "Work", research: "Browsing", comms: "Messaging", breaks: "Entertainment", personal: "Personal" };
const ORDER: Cat[] = ["deep", "research", "comms", "breaks", "personal"];
// The recap as the app would write it from DAY, sentence by sentence as the day goes on.
const RECAP: [number, string][] = [
  [H(9, 30), "You started at 8:05 in Slack, then settled into ledger-api in Zed."],
  [H(12, 50), " The morning went to ledger-api, a little over three hours of it, with a YouTube break over lunch."],
  [H(17, 40), " The afternoon split between Fieldnotes in Figma and ledger-api in Claude. Your longest stretch ran 2 hours 19 minutes, from 8:22."],
  [H(22, 16), " The evening was a packing list in Notion and a film. You finished at 10:16 pm."],
];
const START = H(7, 40), END = H(22, 40), DAY_SECONDS = 16;

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ring = () => +getComputedStyle(document.documentElement).getPropertyValue("--ring") || 15;
const fmt = (m: number) => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m % 60}m`; };
const clk = (m: number) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(Math.floor(m % 60)).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
const polar = (m: number, r: number) => { const a = (m / 1440) * 2 * Math.PI; return [100 + r * Math.sin(a), 100 - r * Math.cos(a)]; };
const arc = (r: number, a: number, b: number) => {
  const [x0, y0] = polar(a, r), [x1, y1] = polar(b, r);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b - a > 720 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

/* ───────── a dial ───────── */
type DialOpts = { r?: number; sw?: number; upto?: number; now?: number; figure?: string; nums?: boolean; ticks?: boolean; label: string };
function dial(el: Element, segs: Seg[], o: DialOpts) {
  const r = o.r ?? 76, sw = o.sw ?? ring(), upto = o.upto ?? 1440;
  let h = `<svg viewBox="-14 -14 228 228" role="img" aria-label="${o.label}"><circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--track)" stroke-width="${sw}"/>`;
  if (o.ticks !== false)
    [0, 6, 12, 18].forEach((t) => {
      const [xi, yi] = polar(t * 60, r - sw / 2 - 3), [xo, yo] = polar(t * 60, r + sw / 2 + 3), [xt, yt] = polar(t * 60, r + sw / 2 + 12);
      h += `<line x1="${xi}" y1="${yi}" x2="${xo}" y2="${yo}" stroke="var(--edge)" stroke-width="2"/>`;
      if (o.nums) h += `<text x="${xt}" y="${yt + 4}" text-anchor="middle" font-family="Anton" font-size="11" fill="var(--muted)">${t || 24}</text>`;
    });
  for (const x of segs) {
    if (x.s >= upto) continue;
    const e = Math.min(x.e, upto);
    if (e - x.s < 1) continue;
    const d = arc(r, x.s, e);
    h += `<path d="${d}" fill="none" stroke="var(--casing)" stroke-width="${sw + 2}"/><path d="${d}" fill="none" stroke="var(--c-${x.cat})" stroke-width="${sw}"/>`;
  }
  if (o.now != null) {
    const [nx, ny] = polar(o.now, r + sw / 2 + 3), a = (o.now / 1440) * 2 * Math.PI, ux = Math.sin(a), uy = -Math.cos(a);
    h += `<polygon points="${nx},${ny} ${nx + ux * 9 - uy * 5},${ny + uy * 9 + ux * 5} ${nx + ux * 9 + uy * 5},${ny + uy * 9 - ux * 5}" fill="var(--fg)"/>`;
  }
  if (o.figure)
    h += `<text x="100" y="104" text-anchor="middle" font-family="Anton" font-size="30" fill="var(--fg)">${o.figure}</text><text x="100" y="122" text-anchor="middle" font-family="Jost" font-weight="600" font-size="8.5" letter-spacing="2" fill="var(--muted)">ON SCREEN</text>`;
  el.innerHTML = h + "</svg>";
}

/* ───────── the year's rings ───────── */
function rings(cv: HTMLCanvasElement, days: Day[], upto = days.length) {
  const w = cv.clientWidth;
  if (!w) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = cv.height = Math.round(w * dpr);
  const g = cv.getContext("2d");
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const st = getComputedStyle(cv), C = {} as Record<Cat, string>;
  ORDER.forEach((k) => (C[k] = st.getPropertyValue("--c-" + k).trim()));
  const R = (w / 2) * 0.92, r0 = R * 0.16, rw = (R - r0) / days.length, c = w / 2;
  const ang = (m: number) => (m / 1440) * 2 * Math.PI - Math.PI / 2;
  for (let i = 0; i < Math.min(upto, days.length); i++) {
    const d = days[i], r = r0 + (i + 0.5) * rw;
    if (d.gap) continue;
    g.lineWidth = Math.max(rw * 0.8, 0.7);
    for (const x of d.segs) { g.strokeStyle = C[x.cat]; g.beginPath(); g.arc(c, c, r, ang(x.s), ang(x.e)); g.stroke(); }
  }
}
function growRings(cv: HTMLCanvasElement, days: Day[]) {
  if (reduced()) return rings(cv, days);
  let t0: number | null = null;
  const f = (t: number) => {
    t0 ??= t;
    const p = Math.min(1, (t - t0) / 2600);
    rings(cv, days, Math.round((1 - (1 - p) ** 2) * days.length));
    if (p < 1) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
function axis(svg: SVGElement, days: Day[]) {
  const W = 600, c = W / 2, R = c * 0.92, r0 = R * 0.16, y0 = c - r0, y1 = c - R;
  const mon = (d: Day) => d.date.toLocaleString("en", { month: "short" });
  svg.setAttribute("viewBox", `0 0 ${W} ${W}`);
  svg.innerHTML = `<line x1="${c}" y1="${y0}" x2="${c}" y2="${y1 - 14}"/><polygon points="${c},${y1 - 22} ${c - 5},${y1 - 12} ${c + 5},${y1 - 12}" fill="#F4F4F2"/><text x="${c + 10}" y="${y0 + 4}">${mon(days[0])}</text><text x="${c + 10}" y="${y1 - 8}">${mon(days[days.length - 1])}</text>`;
}

/* ───────── the day in the app window ───────── */
const total = (upto: number) => {
  const t = {} as Record<Cat, number>;
  let all = 0;
  for (const x of DAY) { if (x.s >= upto) continue; const d = Math.min(x.e, upto) - x.s; t[x.cat] = (t[x.cat] || 0) + d; all += d; }
  return { t, all };
};
function renderWindow(m: number) {
  const { t, all } = total(m);
  $("[data-k=clock]").textContent = clk(m);
  dial($("[data-k=dial]"), DAY, { upto: m, now: m, figure: fmt(all), nums: true, label: `The day so far: ${fmt(all)} on screen` });
  $("[data-k=badge]").textContent = m >= END - 1 ? "Today" : "So far";
  $("[data-k=recap]").innerHTML = RECAP.map(([at, s]) => `<span class="${m >= at ? "" : "off"}">${s}</span>`).join("");
  const cur = DAY.find((x) => m >= x.s && m < x.e);
  $("[data-k=now]").innerHTML = cur ? `<span>Now</span><span class="app">${cur.site ?? cur.app}</span><span>· ${CATL[cur.cat]}</span>` : "<span>Away from the Mac</span>";
  const rows = ORDER.filter((k) => t[k]).sort((a, b) => t[b] - t[a]);
  $("[data-k=ledger]").innerHTML =
    rows.map((k) => {
      const by: Record<string, number> = {};
      DAY.filter((x) => x.cat === k && x.s < m).forEach((x) => { const n = x.p || x.site || x.app; by[n] = (by[n] || 0) + Math.min(x.e, m) - x.s; });
      const sub = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n, v]) => `${n} ${fmt(v)}`).join(" · ");
      return `<div class="lrow"><span class="sw" style="background:var(--c-${k})"></span><span class="nm">${CATL[k]}<small>${sub}</small></span><span class="v">${fmt(t[k])}</span><span class="bar"><i style="width:${((t[k] / Math.max(all, 1)) * 100).toFixed(1)}%;background:var(--c-${k})"></i></span></div>`;
    }).join("") || `<div class="lrow" style="grid-template-columns:1fr"><span class="nm" style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--muted)">Nothing yet today.</span></div>`;
}
function playDay() {
  const pp = $<HTMLButtonElement>("[data-k=pp]"), scrub = $<HTMLInputElement>("[data-k=scrub]");
  let m = reduced() ? END : START, playing = !reduced(), last: number | null = null, hold = 0;
  const draw = () => { renderWindow(m); scrub.value = String(m); pp.textContent = playing ? "Pause" : "Play"; pp.setAttribute("aria-pressed", String(!playing)); };
  // Only play while the window is on screen.
  let visible = false;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe($(".win"));
  const tick = (ts: number) => {
    if (last != null && playing && visible) {
      const dt = (ts - last) / 1000;
      if (m >= END) { hold += dt; if (hold > 3.5) { m = START; hold = 0; } }
      else m = Math.min(END, m + (dt * (END - START)) / DAY_SECONDS);
      draw();
    }
    last = ts;
    requestAnimationFrame(tick);
  };
  pp.onclick = () => { playing = !playing; if (playing && m >= END) m = START; draw(); };
  scrub.oninput = () => { playing = false; m = +scrub.value; draw(); };
  draw();
  requestAnimationFrame(tick);
}

/* ───────── day · week · month · year ───────── */
function scales() {
  const all = total(1440).all;
  dial($("#dialDay"), DAY, { figure: fmt(all), nums: true, label: `A whole made-up day: ${fmt(all)} on screen` });

  const wkStart = YEAR.findIndex((d) => d.date.getMonth() === 11 && d.date.getDate() === 7);
  const week = YEAR.slice(wkStart, wkStart + 7), DW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const dayTotal = (d: Day) => d.segs.reduce((s, x) => s + x.e - x.s, 0);
  $("#minis").innerHTML = week.map((d, i) => `<div class="c"><div class="dialbox" data-mini="${i}"></div>${DW[d.date.getDay()]}<b>${dayTotal(d) ? fmt(dayTotal(d)) : "—"}</b></div>`).join("");
  week.forEach((d, i) => dial($(`[data-mini="${i}"]`), d.segs, { sw: 24, r: 70, ticks: false, label: `${DW[d.date.getDay()]}: ${fmt(dayTotal(d))}` }));
  const wt = {} as Record<Cat, number>;
  let wall = 0;
  week.forEach((d) => d.segs.forEach((x) => { wt[x.cat] = (wt[x.cat] || 0) + x.e - x.s; wall += x.e - x.s; }));
  const wk = ORDER.filter((k) => wt[k]).sort((a, b) => wt[b] - wt[a]);
  $("#wkh").innerHTML = `<b>${fmt(wall)}</b>this week`;
  $("#wkbar").innerHTML = wk.map((k) => `<i style="display:block;width:${((wt[k] / wall) * 100).toFixed(1)}%;background:var(--c-${k})"></i>`).join("");
  $("#wkl").innerHTML = wk.map((k) => `<span><b>${CATL[k]}</b> ${fmt(wt[k])}</span>`).join("");

  const nov = YEAR.filter((d) => d.date.getMonth() === 10), lead = (nov[0].date.getDay() + 6) % 7;
  const mo = $("#month");
  mo.innerHTML = ["M", "T", "W", "T", "F", "S", "S"].map((x) => `<div class="dw" aria-hidden="true">${x}</div>`).join("") + "<div></div>".repeat(lead) +
    nov.map((d, i) => `<div><div class="dialbox" data-md="${i}"></div><div class="d">${d.date.getDate()}</div></div>`).join("");
  nov.forEach((d, i) => {
    const el = $(`[data-md="${i}"]`, mo);
    if (d.gap) el.innerHTML = `<svg viewBox="-14 -14 228 228" role="img" aria-label="November ${d.date.getDate()}: UsageOS wasn’t running"><circle cx="100" cy="100" r="70" fill="none" stroke="var(--muted)" stroke-width="10" stroke-dasharray="14 18"/></svg>`;
    else dial(el, d.segs, { sw: 22, r: 70, ticks: false, label: `November ${d.date.getDate()}: ${fmt(dayTotal(d))}` });
  });

  const hours = Math.round(YEAR.reduce((s, d) => s + dayTotal(d), 0) / 60);
  $("#yk").innerHTML = `<b>${hours.toLocaleString("en")} hours</b>over ${YEAR.filter((d) => d.segs.length).length} days. A made-up year.`;
  rings($<HTMLCanvasElement>("#discY"), YEAR);

  $("#legend").innerHTML = ORDER.map((k) => `<span><i style="background:var(--c-${k})"></i>${CATL[k]}</span>`).join("") +
    `<span><svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="3 3"/></svg>Not running</span>`;
}
function tabs() {
  const btns = [...document.querySelectorAll<HTMLButtonElement>(".tabs [role=tab]")];
  const show = (b: HTMLButtonElement, focus = false) => {
    btns.forEach((x) => { const on = x === b; x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1; });
    document.querySelectorAll<HTMLElement>(".txt,.view").forEach((s) => (s.hidden = s.dataset.s !== b.dataset.s));
    if (b.dataset.s === "year") rings($<HTMLCanvasElement>("#discY"), YEAR);
    if (focus) b.focus();
  };
  btns.forEach((b, i) => {
    b.onclick = () => show(b);
    b.onkeydown = (e) => {
      const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (n) { e.preventDefault(); show(btns[(i + n + btns.length) % btns.length], true); }
    };
  });
}

/* ───────── theme ───────── */
function theme() {
  const KEY = "usageos-theme";
  const apply = (t: string) => {
    document.documentElement.dataset.theme = t;
    document.querySelectorAll<HTMLButtonElement>(".themesw button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.t === t)));
  };
  apply(localStorage.getItem(KEY) ?? "paper");
  document.querySelectorAll<HTMLButtonElement>(".themesw button").forEach((b) =>
    b.addEventListener("click", () => {
      const t = b.dataset.t || "paper";
      apply(t);
      localStorage.setItem(KEY, t);
      scales();
      rings($<HTMLCanvasElement>("#discC"), YEAR);
    }),
  );
}

theme();
document.fonts.ready.then(() => {
  axis($<SVGElement>("#axisC"), YEAR);
  growRings($<HTMLCanvasElement>("#discC"), YEAR);
  scales();
  tabs();
  playDay();
});
let resizeT = 0;
addEventListener("resize", () => {
  clearTimeout(resizeT);
  resizeT = window.setTimeout(() => { rings($<HTMLCanvasElement>("#discC"), YEAR); rings($<HTMLCanvasElement>("#discY"), YEAR); }, 150);
});
