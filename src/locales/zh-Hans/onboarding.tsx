import type { ReactNode } from "react";
import type { Strings } from "@/locales";

export const onboarding: Strings["onboarding"] = {
  back: "← 返回",
  continue: "继续 →",
  notNow: "暂不",
  grantAccess: "授予权限",
  enable: "开启",
  enabled: "已开启 ✓",
  welcome: {
    step: "欢迎",
    eyebrow: "只在本机运行的私密时间记录工具",
    heading: (accent: (word: string) => ReactNode) => <>你的{accent("一天")}去哪儿了？</>,
    lead: "你今天是怎么过的，电脑其实都知道。UsageOS 会在后台默默记下，再把这一天讲给你听：你专注做了什么，被什么打断，时间究竟花在了哪里。",
    next: "开始使用 →",
  },
  privacy: {
    step: "你的隐私",
    eyebrow: "你的隐私",
    heading: ["任何数据都不会", "离开这台电脑。"],
    lead: "没有云端，没有账号，也没有遥测。根本就不存在服务器：你的数据只是这台电脑上的一个文件，代码也完全公开，谁都可以查看。",
    onDevice: "本机存储",
    servers: "服务器",
    openSource: "开源",
  },
  accessibility: {
    step: "辅助功能",
    eyebrow: "权限 1 / 2 · 为什么需要",
    heading: ["读取你正在", "处理的内容"],
    points: [
      "它会读取你当前窗口的标题，这样就能知道你在做什么，而不只是开着哪个应用。",
      "它只读取这一项，绝不会看到屏幕上实际显示的内容。",
      "标题只保存在这台电脑上，不想被记录的应用可以随时隐藏。",
    ],
    grantLabel: "辅助功能",
    grantSub: "将打开「系统设置 → 隐私与安全性」。",
    skip: "以后再说",
  },
  automation: {
    step: "自动化",
    eyebrow: "权限 2 / 2 · 为什么需要",
    heading: ["了解你访问了", "哪些网站"],
    points: [
      "它会读取你当前网页的地址，这样就能知道你是在查文档，而不是在刷 Reddit。",
      "支持 Chrome、Brave、Edge、Arc、Vivaldi 和 Opera，每个浏览器只会询问一次。无痕窗口绝不会被读取。",
      "这项权限可选。不授权时，以及在 Safari 和 Firefox 中，浏览器的使用时间照样会计入，只是不会知道花在了哪些页面上。",
    ],
    grantLabel: "自动化",
    grantSub: "首次使用时浏览器会弹出询问。",
    noBrowser:
      "现在没有打开的浏览器，所以还没什么可询问的。打开你的浏览器吧：UsageOS 会在你第一次使用它时请求权限，你也可以等它运行后回到这里授权。",
    skip: "跳过",
  },
  background: {
    step: "后台运行",
    eyebrow: "在菜单栏中",
    heading: ["在后台", "安静运行"],
    points: [
      "UsageOS 待在菜单栏里。关掉窗口，记录仍会继续，程序坞里也不会一直留着图标。",
      "开启登录时启动后，从你坐下的那一刻起就开始记录。不用记着，也不用手动打开。",
      "默认关闭。可以现在就在这里开启（推荐），也可以稍后在设置中开启。",
    ],
    grantLabel: "登录时启动",
    grantSub: "将 UsageOS 添加到登录项。",
  },
  updates: {
    step: "更新",
    eyebrow: "最后一件事",
    heading: ["保持", "最新版本"],
    points: [
      "UsageOS 可以每天向 GitHub 询问一次是否有新版本。它只发送版本号，绝不会发送你的活动或任何记录下来的数据。",
      "修复就是这样送到你手上的。每个更新都带有签名，被篡改过的更新无法安装。",
      "默认关闭。可以现在就在这里开启（推荐），也可以随时在设置中开启。",
    ],
    grantLabel: "自动更新",
    grantSub: "推荐开启。可随时在设置中更改。",
  },
  ready: {
    step: "就绪",
    eyebrow: "一切就绪",
    heading: "就这些。",
    lead: "从现在起，UsageOS 会在后台安静地记录。想看的时候随时打开，没有什么需要你操心的。",
    degraded: (bold: (word: string) => ReactNode) => (
      <>
        目前只有应用级别的数据：你能看到用了哪些应用，但看不到窗口标题、项目和网站。
        其余权限可以随时在{bold("设置")}中授予。
      </>
    ),
    next: "打开我的一天 →",
  },
};
