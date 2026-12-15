import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Pill } from "@/components/settings/primitives";
import { formatClock } from "@/lib/format";
import { createFilm, FILM_SIZE, MONTH_STRIP, type FilmFormat } from "@/lib/wrapped/film";
import type { WrappedView } from "@/lib/tauri";
import { cn } from "@/lib/utils";
import { dateLocale, strings } from "@/locales";

const t = strings.views.wrapped;

const date = (unixSecs: number, options: Intl.DateTimeFormatOptions) =>
  new Date(unixSecs * 1000).toLocaleDateString(dateLocale, options);
const FORMAT: FilmFormat = {
  number: (n) => n.toLocaleString(dateLocale),
  clock: formatClock,
  longDate: (s) => date(s, { weekday: "long", day: "numeric", month: "long" }),
  shortDate: (s) => date(s, { day: "numeric", month: "short" }).toUpperCase(),
  dayMonth: (s) => date(s, { day: "numeric", month: "long" }),
  month: (m) => new Date(2001, m - 1, 1).toLocaleDateString(dateLocale, { month: "long" }),
};

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The Wrapped, one scene at a time (D80): each scene plays to its resting frame and waits for
 * Next. With motion turned down, each scene is shown as that resting frame straight away.
 * In the months scene the bars along the foot of the picture are buttons: one per month.
 */
export function WrappedStage({ view, onDone }: { view: WrappedView; onDone: () => void }) {
  const film = useMemo(
    () => createFilm(view, { ...t.film, monthsShort: strings.views.calendar.monthsShort }, FORMAT),
    [view],
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(0);
  // The month picked in the months scene; none until one is, and none again on leaving it.
  const [month, setMonth] = useState<number | null>(null);
  const scene = film.scenes[index];
  const pickable = scene.id === "months";
  const isLast = index === film.scenes.length - 1;

  useEffect(() => {
    // jsdom (tests) has no canvas; the labelled controls still work without the picture.
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    if (reducedMotion() || month != null) {
      film.render(g, scene.hold, month ?? undefined);
      return;
    }
    let frame = 0;
    let started: number | null = null;
    const tick = (now: number) => {
      started ??= now;
      const at = Math.min(scene.hold, scene.t0 + (now - started) / 1000);
      film.render(g, at);
      if (at < scene.hold) frame = requestAnimationFrame(tick);
    };
    // The canvas draws text, so wait for the two faces before the first frame.
    let cancelled = false;
    const fonts = document.fonts
      ? Promise.all(["400 100px Anton", "500 30px Jost", "600 30px Jost"].map((f) => document.fonts.load(f)))
      : Promise.resolve([]);
    void fonts.catch(() => undefined).then(() => {
      if (!cancelled) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [film, scene, month]);

  const go = useCallback(
    (to: number) => {
      setMonth(null);
      setIndex(Math.max(0, Math.min(film.scenes.length - 1, to)));
    },
    [film],
  );

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
    >
      <div className="mb-4 flex gap-[5px]" aria-hidden="true">
        {film.scenes.map((s, i) => (
          <span key={s.id} className={cn("h-2 flex-1", i <= index ? "bg-fg" : "bg-track")} />
        ))}
      </div>
      <div className="relative mx-auto aspect-square w-full max-w-[620px] border-[3px] border-edge">
        <canvas
          ref={canvas}
          width={FILM_SIZE}
          height={FILM_SIZE}
          role="img"
          aria-label={(pickable && month != null && film.months[month]?.label) || scene.label}
          className="block h-full w-full"
        />
        {pickable &&
          film.months.map((bar, i) => (
            <button
              key={bar.label}
              type="button"
              aria-label={bar.label}
              aria-pressed={i === (month ?? film.months.length - 1)}
              onClick={() => setMonth(i)}
              className="absolute cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-c-deep"
              style={{
                left: `${bar.x * 100}%`,
                width: `${bar.width * 100}%`,
                top: `${MONTH_STRIP.top * 100}%`,
                height: `${MONTH_STRIP.height * 100}%`,
              }}
            />
          ))}
      </div>
      <div className="mt-5 flex items-center justify-between border-t-[3px] border-edge pt-3.5">
        <Pill onClick={() => go(index - 1)} disabled={index === 0}>
          {t.back}
        </Pill>
        <span className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-muted" aria-live="polite">
          {t.count(index + 1, film.scenes.length)}
        </span>
        <Pill onClick={() => (isLast ? onDone() : go(index + 1))}>{isLast ? t.done : t.next}</Pill>
      </div>
    </div>
  );
}
