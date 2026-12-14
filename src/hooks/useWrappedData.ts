import { useCallback, useMemo } from "react";

import { useViewData, type ViewDataState } from "@/hooks/useViewData";
import { calendarDays } from "@/lib/wrapped/film";
import { getWrapped, type WrappedView } from "@/lib/tauri";
import { strings } from "@/locales";

/** A year's Wrapped (D80). One read of the year; it never polls, like the Year view. */
export function useWrappedData(year: number, enabled: boolean): ViewDataState<WrappedView> {
  const days = useMemo(() => calendarDays(year), [year]);
  const fetchWrapped = useCallback(() => {
    const last = days[days.length - 1];
    const end = new Date(last.start * 1000);
    end.setDate(end.getDate() + 1);
    return getWrapped(days, Math.floor(end.getTime() / 1000));
  }, [days]);
  return useViewData(fetchWrapped, [year], false, strings.shell.loadError.year, enabled);
}
