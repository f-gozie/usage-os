// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

async function load(lang?: string) {
  vi.resetModules();
  window.__USAGEOS_LANG__ = lang;
  return import("@/locales");
}

describe("locales", () => {
  afterEach(() => {
    window.__USAGEOS_LANG__ = undefined;
  });

  it("is English when the app sets no language", async () => {
    const { language, strings, dateLocale } = await load();
    expect(language).toBe("en");
    expect(strings.shell.tabs.settings).toBe("Settings");
    expect(dateLocale).toBeUndefined();
  });

  it("uses a translation when there is one", async () => {
    const { language, strings, dateLocale } = await load("zh-Hans");
    expect(language).toBe("zh-Hans");
    expect(strings.shell.tabs.settings).toBe("设置");
    expect(dateLocale).toBe("zh-Hans");
  });

  it("formats the week range and the default category names in the app's language", async () => {
    await load("zh-Hans");
    const { formatWeekRange } = await import("@/lib/dates");
    const { categoryDisplayName } = await import("@/lib/categories");
    expect(formatWeekRange(new Date(2026, 5, 24))).toMatch(/2026.*6.*21.*27/);
    expect(categoryDisplayName("breaks")).toBe("娱乐");
  });

  it("writes durations in words in Chinese text, but keeps big numbers short", async () => {
    await load("zh-Hans");
    const { formatDuration, formatDurationShort } = await import("@/lib/format");
    expect(formatDuration(3 * 3600 + 55 * 60)).toBe("3 小时 55 分钟");
    expect(formatDuration(45 * 60)).toBe("45 分钟");
    expect(formatDurationShort(3 * 3600 + 55 * 60)).toBe("3h 55m");
  });

  it("falls back to English for a language with no translation", async () => {
    const { language, strings } = await load("de");
    expect(language).toBe("en");
    expect(strings.shell.tabs.settings).toBe("Settings");
  });
});
