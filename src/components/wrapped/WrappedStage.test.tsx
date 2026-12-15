// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import "@testing-library/jest-dom";
import { render, screen, fireEvent } from "@testing-library/react";

import { WrappedStage } from "./WrappedStage";
import type { WrappedView } from "@/lib/tauri";

const D0 = 1_800_000_000;
const VIEW: WrappedView = {
  days: [{ day_start: D0, active_secs: 7 * 3600, unrecorded: false, runs: [{ start_min: 540, end_min: 960, category: 0 }] }],
  active_secs: 7 * 3600,
  days_with_activity: 1,
  empty_days: 0,
  unrecorded_days: 0,
  categories: [{ slug: "deep", name: "Work", secs: 7 * 3600, pct: 100, color: null }],
  apps: [{ name: "Zed", secs: 7 * 3600 }],
  app_count: 1,
  sites: [],
  site_count: 0,
  months: [],
  project_count: 0,
  no_project_secs: 7 * 3600,
  switches: 3,
  first_thing: null,
  ai_secs: 0,
  biggest_day: { day_start: D0, secs: 7 * 3600 },
  peak_hour: 10,
  weekday_secs: [0, 0, 7 * 3600, 0, 0, 0, 0],
  usual_start_secs: 9 * 3600,
  earliest_start: null,
  latest_night: null,
  longest_stretch: null,
};

const MONTH = { then: null, app: { name: "Zed", secs: 3600 }, site: null, so_far: false };
const WITH_MONTHS: WrappedView = {
  ...VIEW,
  months: [
    { ...MONTH, month: 9, active_secs: 30 * 3600, days_with_activity: 9, project: { name: "kiln", secs: 7200 } },
    { ...MONTH, month: 10, active_secs: 50 * 3600, days_with_activity: 20, project: null },
  ],
};

describe("WrappedStage", () => {
  it("steps through the scenes and hands back at the end", () => {
    const onDone = vi.fn();
    render(<WrappedStage view={VIEW} onDone={onDone} />);

    // one-day, year, kinds, hours, where, two facts, end
    expect(screen.getByText("1 of 8")).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAccessibleName(/^ONE DAY/);
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("2 of 8")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("1 of 8")).toBeInTheDocument();

    for (let i = 0; i < 7; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("8 of 8")).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAccessibleName(/Completely local/);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("lets you pick a month in the months scene, and only there", () => {
    render(<WrappedStage view={WITH_MONTHS} onDone={() => {}} />);
    expect(screen.queryByRole("button", { name: /^September/ })).not.toBeInTheDocument();

    // one-day, year, kinds, hours, where, then the months
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("img")).toHaveAccessibleName(/^MONTH BY MONTH\. October: 50 hours, 20 days/);
    const september = screen.getByRole("button", { name: /^September: 30 hours, 9 days/ });
    const october = screen.getByRole("button", { name: /^October/ });
    expect(october).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(september);
    expect(september).toHaveAttribute("aria-pressed", "true");
    expect(october).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("img")).toHaveAccessibleName(/^September: 30 hours.*WORKED ON MOST: kiln/);

    // Leaving the scene and coming back starts from the latest month again.
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.queryByRole("button", { name: /^September/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: /^October/ })).toHaveAttribute("aria-pressed", "true");
  });
});
