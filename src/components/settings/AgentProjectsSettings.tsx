import { useEffect, useState } from "react";

import { Pill, SettingGroup, SettingRow } from "@/components/settings/primitives";
import { Toggle } from "@/components/ui/Toggle";
import { formatDuration } from "@/lib/format";
import {
  fillInAgentProjects,
  getAgentProjects,
  setAgentToolEnabled,
  type AgentProjects,
  type AgentTool,
} from "@/lib/tauri";
import { dateLocale, strings } from "@/locales";

const t = strings.settings.agentProjects;

const dayMonth = (unixSecs: number) =>
  new Date(unixSecs * 1000).toLocaleDateString(dateLocale, { day: "numeric", month: "long" });

/**
 * "Projects from AI tools" (D79): time in Claude or a terminal gets its project from the
 * session logs Claude Code and Codex already keep. Off until a tool is turned on; only tools
 * that are on this Mac get a switch.
 */
export function AgentProjectsSettings() {
  const [state, setState] = useState<AgentProjects | null>(null);
  const [fill, setFill] = useState<"idle" | "filling" | "failed">("idle");

  useEffect(() => {
    void getAgentProjects().then(setState).catch(() => undefined);
  }, []);

  if (!state) return null;

  const found = state.tools.filter((tool) => tool.found);
  const on = found.some((tool) => tool.enabled);
  const since = found
    .map((tool) => tool.since)
    .filter((s): s is number => s != null)
    .sort((a, b) => a - b)[0];

  const toggle = (tool: AgentTool, enabled: boolean) => {
    setState({
      ...state,
      tools: state.tools.map((x) => (x.tool === tool.tool ? { ...x, enabled } : x)),
    });
    // Read it back either way: a failed switch shows as off again, and a tool that is now on
    // gains the date its logs go back to.
    void setAgentToolEnabled(tool.tool, enabled)
      .catch(() => undefined)
      .then(getAgentProjects)
      .then(setState)
      .catch(() => undefined);
  };

  const fillIn = () => {
    setFill("filling");
    void fillInAgentProjects()
      .then((next) => {
        setState(next);
        setFill("idle");
      })
      .catch(() => setFill("failed"));
  };

  const fillDescription = !on
    ? t.fillTurnOnFirst
    : fill === "filling"
      ? t.filling
      : fill === "failed"
        ? t.fillFailed
        : state.filled_days > 0
          ? t.filled(state.filled_days, formatDuration(state.filled_secs))
          : since != null
            ? t.fillDescription(dayMonth(since))
            : t.fillDescriptionNoDate;

  return (
    <SettingGroup title={t.title} meta={found.length === 0 ? undefined : on ? t.on : t.off}>
      <div className="px-4 py-3.5 text-xs leading-normal text-muted">
        <p className="max-w-[52ch]">{t.intro}</p>
      </div>
      {found.length === 0 ? (
        <SettingRow label={t.noneLabel} description={t.noneDescription} />
      ) : (
        <>
          {found.map((tool) => {
            const name = t.toolName[tool.tool];
            return (
              <SettingRow
                key={tool.tool}
                label={name}
                description={
                  !tool.readable
                    ? t.unreadable(name)
                    : tool.since != null
                      ? t.found(tool.sessions, dayMonth(tool.since))
                      : t.foundNoDate(tool.sessions)
                }
              >
                <Toggle
                  checked={tool.enabled}
                  onChange={(enabled) => toggle(tool, enabled)}
                  disabled={!tool.readable}
                  aria-label={t.use(name)}
                />
              </SettingRow>
            );
          })}
          <SettingRow label={t.fill} description={fillDescription}>
            <Pill onClick={fillIn} disabled={!on || fill === "filling"}>
              {fill === "failed" ? t.tryAgain : t.fillButton}
            </Pill>
          </SettingRow>
        </>
      )}
    </SettingGroup>
  );
}
