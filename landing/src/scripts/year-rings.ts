// The hero's year: one ring per made-up day. Point at a ring (or tab to it and use the arrow
// keys) to read that day. Left alone, it shows a different day every few seconds.
// All rings are drawn once; pointing redraws a single ring on top, at most once a frame.
import type { Cat, Day } from "./sample-year";

const HIGHLIGHT = 3.5; // px, the ring you're pointing at
const DIM = 0.62; // how much the other rings fade
const STEADY = 1.5; // rings the pointer must move past before the day changes
const TOUR_MS = 4000;
const ORDER: Cat[] = ["deep", "research", "comms", "breaks", "personal"];
const NAME: Record<Cat, string> = { deep: "Work", research: "Browsing", comms: "Messaging", breaks: "Entertainment", personal: "Personal" };

const fmt = (m: number) => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m % 60}m`; };
const clk = (m: number) => { m = Math.round(m) % 1440; const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${h < 12 ? "am" : "pm"}`; };
const what = (x: Day["segs"][number]) => x.proj ?? x.site ?? x.app ?? "";
const ang = (m: number) => (m / 1440) * 2 * Math.PI - Math.PI / 2;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Facts = { total: number; cats: [Cat, number][]; end: number; start: number | null; longest: Day["segs"][number] | null };
const factsOf = (d: Day): Facts => {
  const by = {} as Record<Cat, number>;
  let total = 0, end = 0, start: number | null = null, longest: Facts["longest"] = null;
  for (const x of d.segs) {
    const len = x.e - x.s;
    total += len;
    by[x.cat] = (by[x.cat] || 0) + len;
    end = Math.max(end, x.e);
    // The day starts at its first stretch after 4 am: anything earlier is the night before.
    if (x.s >= 240 && (start == null || x.s < start)) start = x.s;
    if (!longest || len > longest.e - longest.s) longest = x;
  }
  return { total, cats: (Object.entries(by) as [Cat, number][]).sort((a, b) => b[1] - a[1]), end, start, longest };
};

function sentence(d: Day, f: Facts) {
  if (d.gap) return "UsageOS wasn’t running this day.";
  if (!f.total || !f.longest) return "Nothing on the Mac this day.";
  const cat = f.cats[0][0], inCat: Record<string, number> = {};
  for (const x of d.segs) if (x.cat === cat) inCat[what(x)] = (inCat[what(x)] || 0) + x.e - x.s;
  const thing = Object.entries(inCat).sort((a, b) => b[1] - a[1])[0][0];
  const seg = d.segs.find((x) => what(x) === thing);
  const on = seg && !seg.proj && !seg.site ? "in" : "on";
  const lead = { deep: `Mostly work, much of it ${on} ${thing}`, breaks: `Mostly time off, most of it ${on} ${thing}`, research: `Mostly browsing, most of it ${on} ${thing}`, comms: `Mostly messages, most of them in ${thing}`, personal: `Mostly personal things, most of it ${on} ${thing}` }[cat];
  const until = f.end >= 1440 ? "until after midnight" : `to ${clk(f.end)}`;
  const span = f.start != null ? `From ${clk(f.start)} ${until}.` : `${until[0].toUpperCase()}${until.slice(1)}.`;
  return `${lead}. ${span} Longest stretch: ${fmt(f.longest.e - f.longest.s)} in ${what(f.longest)}.`;
}

const miniDial = (d: Day) => {
  const p = (m: number) => { const a = (m / 1440) * 2 * Math.PI; return `${50 + 38 * Math.sin(a)} ${50 - 38 * Math.cos(a)}`; };
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38" fill="none" stroke="#2A2A2A" stroke-width="12"/>${d.segs
    .map((x) => `<path d="M${p(x.s)}A38 38 0 ${x.e - x.s > 720 ? 1 : 0} 1 ${p(x.e)}" fill="none" stroke="var(--c-${x.cat})" stroke-width="12"/>`)
    .join("")}</svg>`;
};

export function mountRings(days: Day[], stage: HTMLElement, card: HTMLElement) {
  const base = stage.querySelector<HTMLCanvasElement>(".base")!, over = stage.querySelector<HTMLCanvasElement>(".over")!;
  const box = stage.parentElement!;
  const N = days.length, F = days.map(factsOf);
  let W = 0, R = 0, r0 = 0, rw = 0, grown = 0;
  let cur: number | null = null, at: number | null = null, pointer: { x: number; y: number } | null = null;
  let frame = 0, lastCard = -1, tourT = 0, tourI = 0;

  const colors = () => { const st = getComputedStyle(base), C = {} as Record<Cat, string>; ORDER.forEach((k) => (C[k] = st.getPropertyValue("--c-" + k).trim())); return C; };
  const layout = () => {
    W = stage.clientWidth;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    R = (W / 2) * 0.92; r0 = R * 0.16; rw = (R - r0) / N;
    for (const c of [base, over]) { c.width = c.height = Math.round(W * dpr); c.getContext("2d")!.setTransform(dpr, 0, 0, dpr, 0, 0); }
  };
  const drawBase = (upto = N) => {
    const g = base.getContext("2d")!, C = colors(), c = W / 2;
    g.clearRect(0, 0, W, W);
    g.lineWidth = Math.max(rw * 0.8, 0.7);
    for (let i = 0; i < Math.min(upto, N); i++) {
      if (days[i].gap) continue;
      const r = r0 + (i + 0.5) * rw;
      for (const x of days[i].segs) { g.strokeStyle = C[x.cat]; g.beginPath(); g.arc(c, c, r, ang(x.s), ang(x.e)); g.stroke(); }
    }
  };
  const drawOver = () => {
    const g = over.getContext("2d")!, c = W / 2;
    g.clearRect(0, 0, W, W);
    if (cur == null) return;
    g.globalAlpha = DIM;
    g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--bar-bg").trim();
    g.beginPath(); g.arc(c, c, R + 4, 0, 7); g.fill();
    g.globalAlpha = 1;
    const r = r0 + (cur + 0.5) * rw, C = colors(), d = days[cur];
    g.lineWidth = 1; g.strokeStyle = "rgba(244,244,242,.22)"; g.setLineDash(d.gap ? [2, 4] : []);
    g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); g.setLineDash([]);
    g.lineWidth = HIGHLIGHT;
    for (const x of d.segs) { g.strokeStyle = C[x.cat]; g.beginPath(); g.arc(c, c, r, ang(x.s), ang(x.e)); g.stroke(); }
    if (at != null) { g.fillStyle = "#F4F4F2"; g.beginPath(); g.arc(c + r * Math.cos(ang(at)), c + r * Math.sin(ang(at)), HIGHLIGHT / 2 + 2.5, 0, 7); g.fill(); }
  };
  const place = () => {
    // Next to the pointer; when the page shows a day on its own, next to that day's ring at 3 pm.
    if (matchMedia("(max-width:720px)").matches) { card.style.transform = ""; return; }
    const bb = box.getBoundingClientRect(), sb = stage.getBoundingClientRect();
    let x: number, y: number;
    if (pointer) { x = pointer.x - bb.left + 22; y = pointer.y - bb.top + 22; }
    else { const r = r0 + ((cur ?? 0) + 0.5) * rw, a = ang(15 * 60); x = sb.left - bb.left + W / 2 + r * Math.cos(a) + 24; y = sb.top - bb.top + W / 2 + r * Math.sin(a) - card.offsetHeight / 2; }
    x = Math.max(8, Math.min(x, bb.width - card.offsetWidth - 8));
    y = Math.max(8, Math.min(y, bb.height - card.offsetHeight - 8));
    card.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  };
  const renderCard = () => {
    if (cur == null) { card.classList.add("off"); return; }
    const d = days[cur], f = F[cur];
    if (lastCard !== cur) {
      const date = d.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" });
      const rows = f.cats.slice(0, 3).map(([k, v]) => `<div><i style="background:var(--c-${k})"></i><b>${NAME[k]}</b><em>${fmt(v)}</em></div>`).join("");
      card.innerHTML = `<div class="top"><span class="date">${date}</span><span class="tot">${f.total ? fmt(f.total) : "—"}</span></div>${
        f.total ? `<div class="mid">${miniDial(d)}<div class="rows">${rows}</div></div>` : ""
      }<p class="say">${sentence(d, f)}</p><div class="at"></div>`;
      lastCard = cur;
    }
    const atEl = card.querySelector<HTMLElement>(".at")!;
    if (at == null) atEl.hidden = true;
    else {
      const x = d.segs.find((s) => at! >= s.s && at! < s.e);
      atEl.hidden = false;
      atEl.textContent = `At ${clk(at)}: ${x ? `${what(x)} · ${NAME[x.cat]}` : "away from the Mac"}`;
    }
    card.classList.remove("off");
    place();
  };
  const draw = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; drawOver(); renderCard(); }); };

  // Left alone: the busiest day, a quiet Sunday, the latest night, an ordinary Wednesday, a missed day.
  const tour = (() => {
    const best = (score: (f: Facts, i: number) => number) => F.reduce((b, f, i) => (score(f, i) > score(F[b], b) ? i : b), 0);
    const list = [
      best((f) => f.total),
      days.findIndex((d, i) => d.date.getDay() === 0 && F[i].total > 60 && d.date.getMonth() === 4),
      best((f) => f.end),
      days.findIndex((d, i) => d.date.getMonth() === 9 && d.date.getDay() === 3 && F[i].total > 300),
      days.findIndex((d) => d.gap),
    ];
    return list.filter((i) => i >= 0);
  })();
  const stopTour = () => clearTimeout(tourT);
  const startTour = () => {
    stopTour();
    if (reduced() || grown < N || stage.matches(":hover") || document.activeElement === stage || !tour.length) return;
    cur = tour[tourI++ % tour.length]; at = null; pointer = null; draw();
    tourT = window.setTimeout(startTour, TOUR_MS);
  };
  const leave = () => { cur = null; at = null; pointer = null; draw(); tourT = window.setTimeout(startTour, 2000); };

  const point = (ev: PointerEvent) => {
    if (grown < N) return;
    const b = stage.getBoundingClientRect(), x = ev.clientX - b.left - W / 2, y = ev.clientY - b.top - W / 2;
    const pos = (Math.hypot(x, y) - r0) / rw;
    if (pos < -1 || pos > N + 1) { if (cur != null && pointer) leave(); return; }
    // Keep the current day until the pointer has clearly moved past it, so neighbours don't flicker.
    if (cur == null || Math.abs(pos - (cur + 0.5)) > 0.5 + STEADY) cur = Math.max(0, Math.min(N - 1, Math.floor(pos)));
    at = (((Math.atan2(y, x) + Math.PI / 2) / (2 * Math.PI)) * 1440 + 1440) % 1440;
    pointer = { x: ev.clientX, y: ev.clientY };
    stopTour(); draw();
  };
  stage.addEventListener("pointermove", point);
  stage.addEventListener("pointerdown", point);
  stage.addEventListener("pointerleave", leave);
  stage.addEventListener("keydown", (e) => {
    const step = ({ ArrowRight: 1, ArrowLeft: -1, ArrowUp: 7, ArrowDown: -7 } as Record<string, number>)[e.key];
    if (!step) return;
    e.preventDefault(); stopTour();
    card.setAttribute("aria-live", "polite");
    cur = Math.max(0, Math.min(N - 1, (cur ?? N - 1) + step)); at = null; pointer = null; draw();
  });
  stage.addEventListener("blur", () => { card.setAttribute("aria-live", "off"); if (!stage.matches(":hover")) leave(); });

  const grow = () => {
    if (reduced()) { grown = N; drawBase(); return startTour(); }
    let t0: number | null = null;
    const f = (t: number) => {
      t0 ??= t;
      const p = Math.min(1, (t - t0) / 2600);
      grown = Math.round((1 - (1 - p) ** 2) * N);
      drawBase(grown);
      if (p < 1) requestAnimationFrame(f); else startTour();
    };
    requestAnimationFrame(f);
  };

  layout();
  grow();
  let rt = 0;
  addEventListener("resize", () => { clearTimeout(rt); rt = window.setTimeout(() => { layout(); drawBase(grown); draw(); }, 120); });
  // Pause the tour while the hero is off screen.
  new IntersectionObserver(([e]) => (e.isIntersecting ? (cur == null && startTour()) : stopTour())).observe(stage);
}
