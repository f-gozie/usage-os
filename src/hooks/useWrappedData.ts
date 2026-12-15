import { useCallback, useEffect, useState } from "react";

import { useViewData, type ViewDataState } from "@/hooks/useViewData";
import { calendarDays, WRAPPED_MIN_DAYS, wrappedYearOn } from "@/lib/wrapped/film";
import { getWrapped, type WrappedView } from "@/lib/tauri";
import { strings } from "@/locales";

/** Read one year's Wrapped: 1 January to 31 December, as this Mac's calendar sees them. */
function fetchWrapped(year: number): Promise<WrappedView> {
  const days = calendarDays(year);
  const end = new Date(days[days.length - 1].start * 1000);
  end.setDate(end.getDate() + 1);
  return getWrapped(days, Math.floor(end.getTime() / 1000));
}

/** A year's Wrapped (D80). One read of the year; it never polls, like the Year view. */
export function useWrappedData(year: number, enabled: boolean): ViewDataState<WrappedView> {
  const fetchYear = useCallback(() => fetchWrapped(year), [year]);
  return useViewData(fetchYear, [year], false, strings.shell.loadError.year, enabled);
}

// Whether a year has enough in it, asked once per year while the app is open.
const enough = new Map<number, Promise<boolean>>();

/**
 * The year whose Wrapped is on offer right now, or null: this year through December and last
 * year through January, once it has a week of days with something tracked.
 */
export function useWrappedOffer(): number | null {
  const year = wrappedYearOn(new Date());
  const [offered, setOffered] = useState(false);
  useEffect(() => {
    if (year == null) return;
    let alive = true;
    let asked = enough.get(year);
    if (!asked) {
      asked = Promise.resolve()
        .then(() => fetchWrapped(year))
        .then((view) => view.days_with_activity >= WRAPPED_MIN_DAYS)
        .catch(() => {
          enough.delete(year);
          return false;
        });
      enough.set(year, asked);
    }
    void asked.then((ok) => alive && setOffered(ok));
    return () => {
      alive = false;
    };
  }, [year]);
  return offered ? year : null;
}
