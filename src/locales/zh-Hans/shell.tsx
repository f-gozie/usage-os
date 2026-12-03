import type { Strings } from "@/locales";

export const shell: Strings["shell"] = {
  header: {
    weekOf: (range: string) => ["当周", range],
  },
  tabs: {
    day: "日",
    week: "周",
    calendar: "日历",
    timeline: "时间线",
    settings: "设置",
  },
  titleBar: {
    tracking: "正在记录",
    captureIssue: "记录异常",
  },
  footer: {
    privacy: "你的数据绝不会离开这台电脑",
  },
  theme: {
    label: "主题",
    paper: "纸白",
    warm: "暖暗",
    black: "纯黑",
  },
  dateStepper: {
    goTo: (latestLabel: string) => `回到${latestLabel}`,
    refresh: "刷新",
  },
  errorState: {
    tryAgain: "重试",
  },
  updateBanner: {
    eyebrow: "有可用更新",
    version: (version: string) => `UsageOS ${version}`,
    failed: "更新失败。请重试，或从官网下载。",
    installingPct: (pct: number) => `正在安装 ${pct}%`,
    installing: "正在安装…",
    install: "安装并重启",
    later: "稍后",
  },
  captureHealth: {
    openSystemSettings: "打开系统设置",
    accessibility: {
      title: "窗口标题未被记录",
      description:
        "macOS 关闭了 UsageOS 读取窗口标题的权限。更新之后可能会出现这种情况，即使开关看起来仍是打开的。请在「系统设置 → 隐私与安全性 → 辅助功能」中把 UsageOS 的开关关闭再打开，然后退出并重新打开 UsageOS。",
    },
    automation: {
      title: "网站未被记录",
      description:
        "macOS 不再允许 UsageOS 向浏览器询问当前打开的是哪个网站。浏览器更新之后可能会出现这种情况。请在「系统设置 → 隐私与安全性 → 自动化」中重新打开 UsageOS 对浏览器的开关，然后退出并重新打开 UsageOS。",
    },
    errors: {
      title: "记录遇到了点问题",
      description: "UsageOS 在记录时反复出错。你已有的数据是安全的。",
      retry: "重试",
    },
  },
  loadError: {
    day: "无法加载这一天。",
    week: "无法加载这一周。",
    month: "无法加载这个月。",
    year: "无法加载这一年。",
    timeline: "无法加载这条时间线。",
    settings: "无法加载设置。",
  },
};
