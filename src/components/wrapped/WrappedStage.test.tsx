// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import "@testing-library/jest-dom";
import { render, screen, fireEvent } from "@testing-library/react";

const { saveWrappedPicture, revealItemInDir } = vi.hoisted(() => ({
  saveWrappedPicture: vi.fn().mockResolvedValue("/Users/x/Downloads/UsageOS Wrapped 2027 one-day.png"),
  revealItemInDir: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/tauri", () => ({ saveWrappedPicture }));
vi.mock("@tauri-apps/plugin-opener", () => ({ revealItemInDir }));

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

/** jsdom has no canvas: give it one that accepts every call and hands back a tiny PNG. */
function withCanvas() {
  const context = new Proxy({ measureText: () => ({ width: 400 }) } as Record<string, unknown>, {
    get: (obj, key: string) => (key in obj ? obj[key] : () => undefined),
    set: (obj, key: string, value) => ((obj[key] = value), true),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
    done(new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" })),
  );
}

const MONTH = { then: null, app: { name: "Zed", secs: 3600 }, browser_secs: 0, site: null, so_far: false };
const WITH_MONTHS: WrappedView = {
  ...VIEW,
  months: [
    { ...MONTH, month: 9, active_secs: 30 * 3600, days_with_activity: 9, project: { name: "kiln", secs: 7200 } },
    { ...MONTH, month: 10, active_secs: 50 * 3600, days_with_activity: 20, project: null },
  ],
};

describe("WrappedStage", () => {
  it("saves the scene on screen as a picture and shows it in Finder", async () => {
    withCanvas();
    render(<WrappedStage view={VIEW} onDone={vi.fn()} />);
    // No projects this year, so there are no names to hide.
    expect(screen.queryByRole("switch", { name: "Hide project names" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save picture" }));
    expect(await screen.findByText("Saved to your Downloads folder.")).toBeInTheDocument();
    expect(saveWrappedPicture).toHaveBeenCalledWith([137, 80, 78, 71], new Date(D0 * 1000).getFullYear(), "one-day");
    expect(revealItemInDir).toHaveBeenCalledWith("/Users/x/Downloads/UsageOS Wrapped 2027 one-day.png");
    vi.restoreAllMocks();
  });

  it("offers to hide project names when there are some, and says so when saving fails", async () => {
    saveWrappedPicture.mockRejectedValueOnce(new Error("disk full"));
    withCanvas();
    render(<WrappedStage view={WITH_MONTHS} onDone={vi.fn()} />);
    const hide = screen.getByRole("switch", { name: "Hide project names" });
    fireEvent.click(hide);
    expect(hide).toHaveAttribute("aria-checked", "true");

    fireEvent.click(screen.getByRole("button", { name: "Save picture" }));
    expect(await screen.findByText("Couldn’t save the picture.")).toBeInTheDocument();
    vi.restoreAllMocks();
  });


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

  it("lets you pick a month in the months scene, and only there", async () => {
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

    // Saving here saves the month that is picked.
    withCanvas();
    saveWrappedPicture.mockResolvedValueOnce("/Users/me/Downloads/x.png");
    fireEvent.click(screen.getByRole("button", { name: "Save picture" }));
    expect(await screen.findByText("Saved to your Downloads folder.")).toBeInTheDocument();
    expect(saveWrappedPicture).toHaveBeenLastCalledWith(expect.any(Array), expect.any(Number), "month-9");
    vi.restoreAllMocks();

    // Leaving the scene and coming back starts from the latest month again.
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.queryByRole("button", { name: /^September/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("button", { name: /^October/ })).toHaveAttribute("aria-pressed", "true");
  });
});
