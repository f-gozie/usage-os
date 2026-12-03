import { useMemo } from "react";

import { DateStepper } from "@/components/common/DateStepper";
import { ErrorState } from "@/components/common/ErrorState";
import { MiniDial } from "@/components/dial/MiniDial";
import { DegradedBanner } from "@/components/ui/DegradedBanner";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { useCaptureHealth } from "@/hooks/useCaptureHealth";
import { useWeekData } from "@/hooks/useWeekData";
import { addDays, dayBounds, formatWeekRange, isSameDay, weekDays } from "@/lib/dates";
import { formatDurationShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { dateLocale, strings } from "@/locales";

const t = strings.views;

export interface WeekViewProps {
  /** Any date within the displayed week. */
  date: Date;
  /** Move to another week (prev/next). */
  onDateChange: (date: Date) => void;
  /** Open one day in the Day view. */
  onOpenDay: (date: Date) => void;
}

export function WeekView({ date, onDateChange, onOpenDay }: WeekViewProps) {
  const days = useMemo(() => weekDays(date), [date]);
  const dayStarts = useMemo(() => days.map((d) => dayBounds(d).start), [days]);
  const weekEnd = useMemo(() => dayBounds(days[6]).end, [days]);
  const today = new Date();
  const isCurrentWeek = days.some((d) => isSameDay(d, today));

  const { data, loading, error, refresh } = useWeekData(dayStarts, weekEnd, isCurrentWeek);
  const { problem: captureProblem, refetch: recheckHealth } = useCaptureHealth([dayStarts]);

  const deepestLabel =
    data?.deepest_day != null
      ? days[data.deepest_day].toLocaleDateString(dateLocale, { weekday: "short" })
      : "—";

  return (
    <div>
      <DateStepper
        title={isCurrentWeek ? t.week.thisWeek : formatWeekRange(date)}
        atLatest={isCurrentWeek}
        onPrev={() => onDateChange(addDays(date, -7))}
        onNext={() => onDateChange(addDays(date, 7))}
        onRefresh={refresh}
        onLatest={() => onDateChange(new Date())}
        latestLabel={t.week.thisWeek}
        prevLabel={t.week.previousWeek}
        nextLabel={t.week.nextWeek}
      />

      {captureProblem && (
        <div className="mb-5">
          <DegradedBanner
            title={captureProblem.title}
            description={captureProblem.description}
            actionLabel={captureProblem.actionLabel}
            onAction={captureProblem.action}
          />
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={() => { refresh(); recheckHealth(); }} />
      ) : loading && !data ? (
        <LoadingState />
      ) : data ? (
        <>
          <div className="mb-6 flex border-[3px] border-edge">
            <StatTile value={formatDurationShort(data.total_active_secs)} label={t.week.activeThisWeek} className="px-[18px]" />
            <StatTile
              value={formatDurationShort(data.avg_active_secs)}
              label={t.week.avgPerDay}
              className="border-l-2 border-edge px-[18px]"
            />
            <StatTile
              value={deepestLabel}
              label={t.week.deepestDay}
              colorVar="var(--c-deep)"
              className="border-l-2 border-edge px-[18px]"
            />
          </div>

          <div className="mb-3 flex items-center gap-2.5 font-display text-base uppercase tracking-[0.04em]">
            {t.week.thisWeek}
            <span className="h-0.5 flex-1 bg-edge" />
          </div>

          <div className="grid grid-cols-7 gap-2.5">
            {days.map((d, i) => {
              const slice = data.days[i];
              const isToday = isSameDay(d, today);
              const nowMinutes = isToday ? (Date.now() / 1000 - dayStarts[i]) / 60 : null;
              const label = `${d.toLocaleDateString(dateLocale, { weekday: "short" })} ${d.getDate()}`;
              return (
                <button
                  key={dayStarts[i]}
                  type="button"
                  onClick={() => onOpenDay(d)}
                  className={cn(
                    "group border-2 border-transparent px-[5px] py-2.5 text-center transition-colors hover:border-edge hover:bg-surface",
                    isToday && "border-edge bg-surface",
                  )}
                >
                  <div className="transition-transform duration-200 group-hover:scale-105">
                    <MiniDial
                      runs={slice?.runs ?? []}
                      dayStartUnix={dayStarts[i]}
                      nowMinutes={nowMinutes}
                      label={label}
                    />
                  </div>
                  <div
                    className={cn(
                      "mt-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted",
                      isToday && "text-c-research",
                    )}
                  >
                    {label}
                  </div>
                  <div className="mt-0.5 font-display text-base">
                    {formatDurationShort(slice?.active_secs ?? 0)}
                  </div>
                </button>
              );
            })}
          </div>

          <p className="mt-[18px] text-center text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            {t.week.hint}
          </p>
        </>
      ) : null}
    </div>
  );
}

function LoadingState() {
  return (
    <div>
      <Skeleton className="mb-6 h-[78px] w-full" />
      <Skeleton className="mb-3 h-5 w-40" />
      <div className="grid grid-cols-7 gap-2.5">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/4] w-full" />
        ))}
      </div>
    </div>
  );
}
