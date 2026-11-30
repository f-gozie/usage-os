// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom";
import { render, screen, fireEvent } from "@testing-library/react";

// The IPC mock throws on any real invoke, so stub the tauri wrapper this component uses.
// `vi.hoisted` makes the spy exist before the hoisted `vi.mock` factory runs.
const { getPermissions, setLaunchAtLogin } = vi.hoisted(() => ({
  getPermissions: vi.fn(),
  setLaunchAtLogin: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/tauri", () => ({
  getPermissions,
  requestAccessibility: vi.fn().mockResolvedValue(undefined),
  requestAutomation: vi.fn().mockResolvedValue("no_browser_running"),
  getSettings: vi.fn().mockResolvedValue([]),
  updateSetting: vi.fn().mockResolvedValue(undefined),
  restartApp: vi.fn().mockResolvedValue(undefined),
  getLaunchAtLogin: vi.fn().mockResolvedValue(false),
  setLaunchAtLogin,
}));

import { Onboarding } from "./Onboarding";

describe("Onboarding", () => {
  beforeEach(() => {
    getPermissions.mockResolvedValue({ accessibility: false, automation: "not_determined" });
  });

  it("walks Welcome → Privacy → grant steps (skipped) → Ready and completes", async () => {
    const onComplete = vi.fn();
    render(<Onboarding onComplete={onComplete} />);

    // Welcome
    expect(await screen.findByRole("button", { name: /开始/i })).toBeInTheDocument();
    expect(screen.getByText(/是怎么度过的？/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /开始/i }));

    // Privacy
    expect(screen.getByText(/数据只保存在/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /继续/i }));

    // Accessibility — not granted, so the skip affordance shows
    expect(screen.getByText(/了解你正在/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /稍后授权/i }));

    // Automation — not granted, so Skip shows
    expect(screen.getByText(/访问的网页/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /跳过/i }));

    // Background — opt-in, not enabled, so the "暂不启用" affordance shows
    expect(screen.getByText("登录时启动")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /暂不启用/i }));

    // Updates — opt-in, not enabled, so the "暂不启用" affordance shows
    expect(screen.getByText(/软件更新/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /暂不启用/i }));

    // Ready — degraded note because both were skipped
    expect(screen.getByText(/可以开始使用了/i)).toBeInTheDocument();
    expect(screen.getByText(/当前权限下部分活动只显示应用/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /查看今天/i }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("enables start-at-login from the Background step", async () => {
    render(<Onboarding onComplete={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /开始/i }));
    fireEvent.click(screen.getByRole("button", { name: /继续/i }));
    fireEvent.click(screen.getByRole("button", { name: /稍后授权/i }));
    fireEvent.click(screen.getByRole("button", { name: /跳过/i }));

    // Background — Enable registers the LaunchAgent and the footer flips to Continue
    fireEvent.click(screen.getByRole("button", { name: /开启/i }));
    expect(setLaunchAtLogin).toHaveBeenCalledWith(true);
    expect(screen.getByText(/已开启 ✓/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /继续/i })).toBeInTheDocument();
  });

  it("lets you step back to a previous step", async () => {
    render(<Onboarding onComplete={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: /开始/i }));
    expect(screen.getByText(/数据只保存在/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /返回/i }));
    expect(screen.getByText(/是怎么度过的？/)).toBeInTheDocument();
  });
});
