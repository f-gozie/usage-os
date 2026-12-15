import type { Strings } from "@/locales";

export const settings: Strings["settings"] = {
  cancel: "取消",
  remove: (name) => `移除 ${name}`,
  retry: "重试",
  genericError: "出了点问题。",

  uncategorized: {
    title: (count) => (count ? `未分类 · ${count}` : "未分类"),
    empty: "没有待分类的应用，你用过的每个应用都已归入分类。",
    usage: (duration) => `累计 ${duration} · 目前显示为「未分类」`,
    suggestedTitle: "根据此应用的类别推荐",
    sorting: "正在分类…",
    assign: "归入 ▾",
    newCategory: "新建分类…",
    sortFailed: "无法给这个应用分类。",
  },

  categories: {
    title: "分类与规则",
    addRow: "+ 添加分类",
    hint: "规则会自动给你的活动分类。改动任何一条，所有记录都会重新分类。",
    noRules: "还没有规则",
    edit: (name) => `编辑 ${name}`,
  },

  categoryEditor: {
    editTitle: "编辑分类",
    add: "添加分类",
    save: "保存",
    delete: "删除",
    nameLabel: "名称",
    namePlaceholder: "例如：设计",
    nameEmpty: "名称不能为空。",
    builtIn: "这是内置分类，颜色跟随主题。",
    colour: "颜色",
    apps: "应用",
    appsHint: "从这台电脑上的应用里挑选，选中的应用会自动归入这个分类。",
    anotherCategory: "另一个分类",
    conflict: (app, owner, strong) => (
      <>
        {strong(app)} 已经在 {strong(owner)} 里了。一个应用只能属于一个分类，并且以最先匹配的规则为准，所以它仍会留在 {owner}。
      </>
    ),
    moveHere: "移到这里",
    leaveIn: (owner) => `留在 ${owner}`,
    sortsCount: (count, strong) => (
      <>
        会把 {strong(String(count))} 个应用归入这个分类。
      </>
    ),
    otherRules: "网站、标题等其他规则",
    advancedToggle: (open) => `${open ? "▾" : "▸"} 高级：按网站或窗口标题匹配`,
    advancedPlaceholder: "例如：youtube.com 或「发票」",
    addRule: "添加",
    advancedHelp: (code, strong) => (
      <>
        输入一个网站（{code("youtube.com")}），就会把这个域名和它的子域名归入此分类；其他内容会成为标题规则，窗口标题
        {strong("包含")}这段文字时即归入此分类。两种都按纯文本匹配，不支持通配符（{code(".fig")} 有效，
        {code("*.fig")} 无效）。也可以用 {code("site:")} 或 {code("title:")} 前缀指定类型。
      </>
    ),
    siteBeatsApp: (code) => (
      <>
        网站规则优先于应用规则，所以无论 Chrome 在哪个分类，这里的 {code("youtube.com")} 都会优先生效。
      </>
    ),
    missingId: "缺少分类 ID",
    saveFailed: "无法保存这个分类。",
    deleteFailed: "无法删除这个分类。",
  },

  appPicker: {
    searchPlaceholder: "搜索你的应用…",
    alreadyIn: (category) => `已在 ${category} 中`,
    loading: "正在加载你的应用…",
    noMatch: (q) => `没有匹配「${q}」的应用。`,
  },

  exclusions: {
    title: "隐私与排除",
    titleHidden: "— 标题已隐藏",
    system: "系统",
    privateWindows: "无痕 / 隐私窗口",
    privateWindowsNote: "— 不保存标题和网址",
    alwaysOn: "🔒 始终开启",
    addRow: "+ 添加排除项",
    hint: "「排除」会完全不记录这个应用。「仅记时长」会统计时长，但不保存标题。",
    excluded: "已排除",
    private: "仅记时长",
  },

  exclusionEditor: {
    add: "添加排除项",
    whatToMatch: "匹配对象",
    matchTypeLabel: "匹配类型",
    app: "应用",
    website: "网站",
    windowTitle: "窗口标题",
    siteLabel: "网址包含",
    titleLabel: "窗口标题包含",
    sitePlaceholder: "chase.com",
    titlePlaceholder: "密码",
    siteHelp: (strong) => (
      <>
        网址{strong("包含")}这段文字时匹配。按纯文本匹配，不支持通配符。
      </>
    ),
    titleHelp: (strong) => (
      <>
        窗口标题{strong("包含")}这段文字时匹配。按纯文本匹配，不支持通配符。
      </>
    ),
    how: "如何处理",
    modeLabel: "模式",
    exclude: "排除",
    excludeDescription: "完全不记录，不留下它运行过的任何痕迹。",
    private: "仅记时长",
    privateDescription: "统计时长，但不保存标题和网址。",
    pickApp: "请先选择一个应用。",
    empty: "这里不能为空。",
    saveFailed: "无法添加这个排除项。",
  },

  permissions: {
    title: "权限",
    grant: "授权",
    accessibility: "辅助功能",
    accessibilityDescription:
      "让 UsageOS 读取当前窗口的标题，这样它能知道你当时在做什么，而不只是在用哪个应用。没有这项权限时，只能按应用记录。",
    automation: "自动化",
    automationDescription:
      "可选。让它确认浏览器窗口不是无痕窗口，并读取你正在看的页面，这样浏览器会显示具体网站，而不只是「浏览」。无痕窗口永远不会被读取。Safari 和 Firefox 无法确认，所以只记录时长。",
  },

  appearance: {
    title: "外观",
    theme: "主题",
    themeDescription: "选择浅色或深色外观。「暖暗」是较柔和的深色，「纯黑」更深一些。",
  },

  data: {
    title: "你的数据",
    location: "数据存放位置",
    locationDescription: "就是这台电脑上的一个文件，不会存到其他任何地方。",
    showInFinder: "在访达中显示",
    retention: "历史记录保留时长",
    retentionDescription: "早于这个期限的记录会自动删除。保留多久由你决定。",
    days: (count) => `${count} 天`,
    oneYear: "1 年",
    forever: "永久",
    retentionRemoved: (count) => `已移除 ${count} 条超出新期限的记录。`,
    retentionUpdated: "保留期限已更新。",
    export: "导出",
    exportDescription: "把全部记录导出为 CSV。数据是你的，随时可以带走。",
    exportCsv: "导出 CSV",
    exported: (fileName) => `已导出到 ${fileName}。`,
    delete: "删除",
    deleteDescription: "抹掉 UsageOS 记录的所有内容。此操作无法撤销。",
  },

  deleteAll: {
    title: "删除所有数据",
    confirm: "全部删除",
    warning: (code) => (
      <>
        这会清除 {code("usage.db")} 中记录的每一条活动。你的分类、规则和排除项会保留。此操作无法撤销。
      </>
    ),
    confirmWord: "DELETE",
    confirmLabel: (word) => `输入 ${word} 以确认`,
    failed: "无法删除数据。",
    deleted: "已删除所有活动记录。",
  },

  background: {
    title: "后台运行",
    startAtLogin: "登录时启动",
    startAtLoginDescription:
      "登录后，UsageOS 会在菜单栏里安静地启动，从你坐下的那一刻起记录这一天。",
  },

  agentProjects: {
    title: "来自 AI 工具的项目",
    on: "已开启",
    off: "已关闭",
    intro:
      "Claude 和终端不会说明你正在做哪个项目，所以这些时间会显示为没有项目。一些 AI 编程工具会在你的 Mac 上保留日志，记录每次会话的时间和所在的文件夹。UsageOS 可以用它把这些时间归到正确的项目下。它只读取时间和文件夹，绝不读取你输入的内容或工具的回复，一切都留在你的 Mac 上。",
    toolName: { "claude-code": "Claude Code", codex: "Codex" },
    use: (name) => `使用 ${name}`,
    found: (sessions, since) => `已在这台 Mac 上找到 · 自 ${since} 起共 ${sessions} 次会话`,
    foundNoDate: (sessions) => `已在这台 Mac 上找到 · 共 ${sessions} 次会话`,
    unreadable: (name) => `无法读取 ${name} 的日志。它们可能已被移动或清除。已经补全的内容会保留。`,
    noneLabel: "这台 Mac 上没有找到 AI 编程工具",
    noneDescription: "支持 Claude Code 和 Codex。以后安装了其中一个，它会出现在这里。",
    fill: "补全过去的日子",
    fillDescription: (since) => `日志最早可追溯到 ${since}。也用它们来补全 UsageOS 已经记录的日子。`,
    fillDescriptionNoDate: "也用这些日志来补全 UsageOS 已经记录的日子。",
    fillTurnOnFirst: "请先在上方开启 Claude Code 或 Codex，然后这里会补全你已经记录的日子。",
    filling: "正在补全… 可能需要一分钟。",
    filled: (days, duration) =>
      `到目前为止已补全 ${days} 天，现在有 ${duration} 归到了项目下。这些工具过一段时间会删除自己的旧日志；这里已经补全的内容会保留。`,
    fillFailed: "暂时无法补全。",
    fillButton: "补全",
    tryAgain: "再试一次",
  },

  update: {
    title: "软件更新",
    automatic: "自动更新",
    automaticDescription:
      "默认关闭。开启后，UsageOS 每天向 GitHub 询问一次是否有新版本，只发送版本号，绝不发送你的活动或任何记录的数据。更新均经过签名。",
    check: "检查更新",
    available: (version) => `有新版本 ${version} 可用。`,
    checking: "正在检查…",
    upToDate: "已是最新版本。",
    checkFailed: "暂时无法检查，请稍后再试。",
    lookNow: "现在看看有没有新版本。",
    installing: "正在安装…",
    install: (version) => `安装 ${version}`,
    checkNow: "立即检查",
  },

  about: {
    title: "关于",
    rowLabel: "关于 UsageOS",
    rowDescription: "版本、链接和隐私承诺。",
    version: (version) => `版本 ${version}`,
    blurb: (strong) => (
      <>
        安静、私密地看看你的时间都去哪儿了。{strong("一切都留在这台电脑上。")}
      </>
    ),
    website: "网站",
    license: "许可证 · MIT",
    sponsor: "赞助",
    footer: "以 MIT 许可开源 · Favour 制作 · © 2026",
  },
};
