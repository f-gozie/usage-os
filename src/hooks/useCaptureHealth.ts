import { useCallback, useEffect, useState } from "react";

import { getWatcherStatus, requestAccessibility, requestAutomation } from "@/lib/tauri";
import { strings } from "@/locales";

const t = strings.shell.captureHealth;

/** What (if anything) the degraded banner should say. One banner at a time, worst first:
 *  lost window titles hits every app; lost URLs only browsers; repeated errors is the
 *  legacy catch-all. `null` = capture is fine, show nothing. */
export interface CaptureProblem {
  kind: "accessibility" | "automation" | "errors";
  title: string;
  description: string;
  actionLabel: string;
  /** Opens the matching System Settings pane (or retries, for plain errors). */
  action: () => void;
}

export interface CaptureHealth {
  /** False once the watcher reports repeated capture errors. */
  healthy: boolean;
  /** The banner to show, or `null` when capture is fine. */
  problem: CaptureProblem | null;
  /** Re-run the health check (e.g. from a degraded-banner Retry). */
  refetch: () => void;
}

/** Pure banner pick from the watcher facts — split out so it's testable without Tauri. */
export function pickProblem(
  accessibility: boolean,
  automationOk: boolean,
  healthy: boolean,
  actions: { accessibility: () => void; automation: () => void; retry: () => void },
): CaptureProblem | null {
  if (!accessibility) {
    return {
      kind: "accessibility",
      title: t.accessibility.title,
      description: t.accessibility.description,
      actionLabel: t.openSystemSettings,
      action: actions.accessibility,
    };
  }
  if (!automationOk) {
    return {
      kind: "automation",
      title: t.automation.title,
      description: t.automation.description,
      actionLabel: t.openSystemSettings,
      action: actions.automation,
    };
  }
  if (!healthy) {
    return {
      kind: "errors",
      title: t.errors.title,
      description: t.errors.description,
      actionLabel: t.errors.retry,
      action: actions.retry,
    };
  }
  return null;
}

/** Watches capture health so the views can surface a degraded banner. Re-checks when
 *  `deps` change (a new range) and on demand via `refetch`. The permission problems are
 *  the ones macOS causes behind the app's back (D71): Accessibility dies when an update
 *  replaces the app bundle, Automation when the browser updates — both while the System
 *  Settings checkbox still looks on, which is why the copy says to switch it off and on. */
export function useCaptureHealth(deps: React.DependencyList = []): CaptureHealth {
  const [healthy, setHealthy] = useState(true);
  const [accessibility, setAccessibility] = useState(true);
  const [automationOk, setAutomationOk] = useState(true);

  const refetch = useCallback(() => {
    void getWatcherStatus()
      .then((s) => {
        setHealthy(s.healthy);
        setAccessibility(s.accessibility);
        setAutomationOk(s.automation_ok);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const problem = pickProblem(accessibility, automationOk, healthy, {
    accessibility: () => void requestAccessibility().catch(() => undefined),
    automation: () => void requestAutomation().catch(() => undefined),
    retry: refetch,
  });

  return { healthy, problem, refetch };
}
