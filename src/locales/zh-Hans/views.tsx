import type { Strings } from "@/locales";

export const views: Strings["views"] = {
  common: {
    today: "今天",
    previousDay: "前一天",
    nextDay: "后一天",
    active: "活跃",
    focus: "专注",
    whereItWent: "时间去向",
    defaultCategories: {
      deep: "工作",
      research: "浏览",
      comms: "通讯",
      breaks: "娱乐",
      personal: "个人",
    },
  },
  duration: {
    hoursMinutes: (h, m) => `${h} 小时 ${m} 分钟`,
    minutes: (m) => `${m} 分钟`,
    seconds: (s) => `${s} 秒`,
  },
  durationShort: {
    hoursMinutes: (h, m) => `${h}h ${m}m`,
    minutes: (m) => `${m}m`,
    seconds: (s) => `${s}s`,
  },
  runs: {
    noProject: (duration) => `无项目 ${duration}`,
  },
  day: {
    back: (label) => `← ${label}`,
    topCategory: "用时最多的分类",
  },
  timeline: {
    hint: "每个区块是一段同类型的工作。点一下，可以看到其中每一次应用切换。",
    away: (duration) => `离开 · ${duration}`,
    now: "现在",
    notRunning: "这一天 UsageOS 没有运行，所以没有内容可以显示。",
    empty: "这一天没有记录到活动。",
    switches: (count) => `· 切换 ${count} 次`,
    appStretches: (count) => `共 ${count} 段`,
    fromTool: { "claude-code": "来自 Claude Code", codex: "来自 Codex" },
  },
  week: {
    thisWeek: "本周",
    previousWeek: "上一周",
    nextWeek: "下一周",
    activeThisWeek: "本周活跃",
    avgPerDay: "日均",
    deepestDay: "最专注的一天",
    hint: "点击某一天即可打开 ↑",
  },
  calendar: {
    weekdaysShort: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
    weekdaysNarrow: ["日", "一", "二", "三", "四", "五", "六"],
    monthsShort: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
    thisYear: "今年",
    thisMonth: "本月",
    previousYear: "上一年",
    previousMonth: "上个月",
    nextYear: "下一年",
    nextMonth: "下个月",
    zoom: "日历缩放",
    rungs: { year: "年", month: "月" },
    yearLayout: "年视图布局",
    layouts: { rows: "按月成行", wall: "挂历" },
    trackedIn: (month) => `${month}记录时长`,
    tracked: "记录时长",
    daysWithNothingTracked: () => "没有记录的天数",
    notRecorded: "未记录",
    dayLabel: {
      notRunning: (date) => `${date} · UsageOS 没有运行`,
      duration: (date, duration) => `${date} · ${duration}`,
      nothingTracked: (date) => `${date} · 没有记录`,
    },
  },
  dial: {
    label: "24 小时活动表盘",
    notRunning: (range) => `UsageOS 没有运行 · ${range}`,
    dayActivity: "当天活动",
    activity: (label) => `${label}的活动`,
  },
  glance: {
    tracking: "正在记录",
    now: (marker, time) => (
      <>
        {marker} 现在 {time}
      </>
    ),
    notRunning: "今天 UsageOS 没有运行，所以没有内容可以显示。",
    empty: "今天还没有记录到活动。",
    top: "用时最多",
    categoryShare: "分类占比",
    open: "打开 UsageOS →",
    quit: "退出",
  },
  ui: {
    detailInspector: {
      emptyHint: "点击表盘上的任意区块，查看那段时间的详情。",
    },
    grantedPill: {
      granted: "已授权 ✓",
    },
    modal: {
      close: "关闭",
    },
    recapCard: {
      title: "每日回顾",
    },
  },
};
