// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import "@testing-library/jest-dom";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const { getWrapped, getSettings, updateSetting } = vi.hoisted(() => ({
  getWrapped: vi.fn(),
  getSettings: vi.fn().mockResolvedValue([]),
  updateSetting: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/tauri", () => ({ getWrapped, getSettings, updateSetting }));

import { WrappedEntry } from "./WrappedEntry";

/** Each test uses its own year: whether a year has enough in it is remembered while the app is open. */
const on = (year: number, month: number) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(year, month, 15));
};

describe("WrappedEntry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSettings.mockResolvedValue([]);
  });
  afterEach(() => vi.useRealTimers());

  it("offers this year's Wrapped in December once a week of days is tracked", async () => {
    on(2031, 11);
    getWrapped.mockResolvedValue({ days_with_activity: 40 });
    const onOpen = vi.fn();
    render(<WrappedEntry onOpen={onOpen} />);
    expect(await screen.findByText("2031, a ring a day")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Hide" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(onOpen).toHaveBeenCalledWith(2031);
  });

  it("offers last year's in January", async () => {
    on(2033, 0);
    getWrapped.mockResolvedValue({ days_with_activity: 200 });
    render(<WrappedEntry onOpen={vi.fn()} />);
    expect(await screen.findByText("2032, a ring a day")).toBeInTheDocument();
  });

  it("stays away outside the season, and when there's too little to show", async () => {
    on(2034, 5);
    const { unmount } = render(<WrappedEntry onOpen={vi.fn()} />);
    expect(getWrapped).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Open" })).not.toBeInTheDocument();
    unmount();

    on(2035, 11);
    getWrapped.mockResolvedValue({ days_with_activity: 3 });
    render(<WrappedEntry onOpen={vi.fn()} />);
    await waitFor(() => expect(getWrapped).toHaveBeenCalledOnce());
    expect(screen.queryByRole("button", { name: "Open" })).not.toBeInTheDocument();
  });

  it("can be hidden for the year where it is dismissible, and stays hidden", async () => {
    on(2036, 11);
    getWrapped.mockResolvedValue({ days_with_activity: 40 });
    const { unmount } = render(<WrappedEntry dismissible onOpen={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Hide" }));
    expect(updateSetting).toHaveBeenCalledWith("wrapped_hidden_2036", "1");
    expect(screen.queryByRole("button", { name: "Open" })).not.toBeInTheDocument();
    unmount();

    getSettings.mockResolvedValue([{ key: "wrapped_hidden_2036", value: "1" }]);
    render(<WrappedEntry dismissible onOpen={vi.fn()} />);
    await waitFor(() => expect(getSettings).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("button", { name: "Open" })).not.toBeInTheDocument();
  });
});
