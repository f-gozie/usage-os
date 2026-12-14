// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const { getAgentProjects, setAgentToolEnabled, fillInAgentProjects } = vi.hoisted(() => ({
  getAgentProjects: vi.fn(),
  setAgentToolEnabled: vi.fn().mockResolvedValue(undefined),
  fillInAgentProjects: vi.fn(),
}));
vi.mock("@/lib/tauri", () => ({ getAgentProjects, setAgentToolEnabled, fillInAgentProjects }));

import { AgentProjectsSettings } from "./AgentProjectsSettings";

const tool = (over: object = {}) => ({
  tool: "claude-code",
  found: true,
  readable: true,
  sessions: 214,
  since: 1782172800, // 23 June 2026
  enabled: false,
  ...over,
});
const codexMissing = { tool: "codex", found: false, readable: false, sessions: 0, since: null, enabled: false };

describe("AgentProjectsSettings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is off until a tool is turned on, and only offers tools that are on this Mac", async () => {
    getAgentProjects.mockResolvedValue({ tools: [tool(), codexMissing], filled_days: 0, filled_secs: 0 });
    render(<AgentProjectsSettings />);

    const toggle = await screen.findByRole("switch", { name: "Use Claude Code" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByRole("switch", { name: "Use Codex" })).not.toBeInTheDocument();
    expect(screen.getByText(/214 sessions since/)).toBeInTheDocument();
    expect(screen.getByText("Turn a tool on first.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fill in" })).toBeDisabled();

    fireEvent.click(toggle);
    expect(setAgentToolEnabled).toHaveBeenCalledWith("claude-code", true);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Fill in" })).toBeEnabled();
  });

  it("fills in past days and then says how much now has a project", async () => {
    getAgentProjects.mockResolvedValue({ tools: [tool({ enabled: true })], filled_days: 0, filled_secs: 0 });
    fillInAgentProjects.mockResolvedValue({
      tools: [tool({ enabled: true })],
      filled_days: 118,
      filled_secs: 94 * 3600,
    });
    render(<AgentProjectsSettings />);

    fireEvent.click(await screen.findByRole("button", { name: "Fill in" }));
    expect(screen.getByText(/Filling in/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/118 days filled in/)).toBeInTheDocument());
    expect(screen.getByText(/94h/)).toBeInTheDocument();
  });

  it("says so when a tool's logs can't be read, and when no tool is installed", async () => {
    getAgentProjects.mockResolvedValue({ tools: [tool({ readable: false })], filled_days: 0, filled_secs: 0 });
    const { unmount } = render(<AgentProjectsSettings />);
    expect(await screen.findByText(/Can’t read Claude Code’s logs/)).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Use Claude Code" })).toBeDisabled();
    unmount();

    getAgentProjects.mockResolvedValue({ tools: [codexMissing], filled_days: 0, filled_secs: 0 });
    render(<AgentProjectsSettings />);
    expect(await screen.findByText("No supported tools on this Mac")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fill in" })).not.toBeInTheDocument();
  });
});
