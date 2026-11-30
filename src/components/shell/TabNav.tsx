import { cn } from "@/lib/utils";

export type View = "day" | "week" | "calendar" | "timeline" | "settings";

export const VIEWS: { value: View; label: string }[] = [
  { value: "day", label: "日视图" },
  { value: "week", label: "周视图" },
  { value: "calendar", label: "日历" },
  { value: "timeline", label: "时间线" },
  { value: "settings", label: "设置" },
];

export interface TabNavProps {
  view: View;
  onViewChange: (view: View) => void;
}

/** Top navigation tabs (Day / Week / Calendar / Timeline / Settings). */
export function TabNav({ view, onViewChange }: TabNavProps) {
  return (
    <nav className="mt-4 flex items-center border-b-[3px] border-edge">
      {VIEWS.map((tab) => {
        const active = tab.value === view;
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onViewChange(tab.value)}
            className={cn(
              "relative top-[3px] border-b-[3px] px-4 py-[11px]",
              "text-xs font-semibold uppercase tracking-[0.1em] transition-colors",
              active ? "border-fg text-fg" : "border-transparent text-muted hover:text-fg",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
