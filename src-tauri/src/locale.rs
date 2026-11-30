//! The language the app speaks (D77): read once from the Mac's preferred languages. Holds the
//! few strings Rust shows itself — the tray menu, the permission notification and the default
//! category names. Screen text lives in `src/locales/`; the recap in `rollup` and `recap_zh`.

use std::sync::OnceLock;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Lang {
    En,
    ZhHans,
}

pub struct Text {
    pub tray_open: &'static str,
    pub tray_quit: &'static str,
    pub tray_fix: &'static str,
    pub tray_degraded_tooltip: &'static str,
    pub permission_lost_title: &'static str,
    pub permission_lost_body: &'static str,
    pub uncategorized: &'static str,
    /// The default category names, English to this language.
    default_categories: &'static [(&'static str, &'static str)],
}

const EN: Text = Text {
    tray_open: "Open UsageOS",
    tray_quit: "Quit UsageOS",
    tray_fix: "Fix recording permissions…",
    tray_degraded_tooltip: "UsageOS — some details aren't being recorded. Right-click to fix.",
    permission_lost_title: "UsageOS lost a recording permission",
    permission_lost_body:
        "macOS switched off access UsageOS had before — this can happen after an update. \
         Right-click the UsageOS menu-bar icon to fix it.",
    uncategorized: "Uncategorized",
    default_categories: &[],
};

const ZH_HANS: Text = Text {
    tray_open: "打开 UsageOS",
    tray_quit: "退出 UsageOS",
    tray_fix: "修复记录权限…",
    tray_degraded_tooltip: "UsageOS：部分信息没有被记录。右键点按即可修复。",
    permission_lost_title: "UsageOS 失去了一项记录权限",
    permission_lost_body: "macOS 关闭了 UsageOS 之前拥有的访问权限，更新之后可能会出现这种情况。\
         右键点按菜单栏里的 UsageOS 图标即可修复。",
    uncategorized: "未分类",
    default_categories: &[
        ("Work", "工作"),
        ("Browsing", "浏览"),
        ("Messaging", "通讯"),
        ("Entertainment", "娱乐"),
        ("Personal", "个人"),
    ],
};

impl Lang {
    /// From a language tag such as "zh-Hans-CN". A language with no translation is English.
    pub fn from_tag(tag: &str) -> Lang {
        let tag = tag.to_ascii_lowercase();
        if tag.starts_with("zh-hans") || matches!(tag.as_str(), "zh" | "zh-cn" | "zh-sg") {
            Lang::ZhHans
        } else {
            Lang::En
        }
    }

    /// The tag the screens and the bundle's `.lproj` folders use.
    pub fn tag(self) -> &'static str {
        match self {
            Lang::En => "en",
            Lang::ZhHans => "zh-Hans",
        }
    }

    pub fn text(self) -> &'static Text {
        match self {
            Lang::En => &EN,
            Lang::ZhHans => &ZH_HANS,
        }
    }

    /// A default category's name in this language. A name the user chose is left alone.
    pub fn category_name(self, stored: &str) -> String {
        self.text()
            .default_categories
            .iter()
            .find(|(en, _)| *en == stored)
            .map_or(stored, |(_, local)| local)
            .to_string()
    }

    /// The reverse of [`Lang::category_name`], so saving a default category from a translated
    /// Settings screen doesn't turn its translation into a custom name.
    pub fn stored_category_name(self, shown: &str) -> String {
        self.text()
            .default_categories
            .iter()
            .find(|(_, local)| *local == shown)
            .map_or(shown, |(en, _)| en)
            .to_string()
    }
}

/// The app's language for this run.
pub fn current() -> Lang {
    static LANG: OnceLock<Lang> = OnceLock::new();
    *LANG.get_or_init(|| system_tag().map_or(Lang::En, |tag| Lang::from_tag(&tag)))
}

/// The first of the Mac's preferred languages (a per-app choice in System Settings included).
#[cfg(all(target_os = "macos", not(test)))]
fn system_tag() -> Option<String> {
    objc2_foundation::NSLocale::preferredLanguages()
        .firstObject()
        .map(|tag| tag.to_string())
}

/// Tests and non-macOS builds run in English.
#[cfg(not(all(target_os = "macos", not(test))))]
fn system_tag() -> Option<String> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn simplified_chinese_tags_pick_chinese_and_everything_else_english() {
        for tag in [
            "zh-Hans-CN",
            "zh-Hans",
            "zh-Hans-JP",
            "zh-CN",
            "zh-SG",
            "zh",
        ] {
            assert_eq!(Lang::from_tag(tag), Lang::ZhHans, "{tag}");
        }
        for tag in [
            "en-US",
            "en-GB",
            "zh-Hant-TW",
            "zh-TW",
            "zh-HK",
            "ja-JP",
            "de-DE",
            "",
        ] {
            assert_eq!(Lang::from_tag(tag), Lang::En, "{tag}");
        }
    }

    #[test]
    fn only_default_category_names_are_translated_and_the_reverse_restores_them() {
        assert_eq!(Lang::ZhHans.category_name("Work"), "工作");
        assert_eq!(Lang::ZhHans.category_name("Deep Work"), "Deep Work");
        assert_eq!(Lang::En.category_name("Work"), "Work");

        assert_eq!(Lang::ZhHans.stored_category_name("工作"), "Work");
        assert_eq!(Lang::ZhHans.stored_category_name("写作"), "写作");
        assert_eq!(Lang::En.stored_category_name("工作"), "工作");
    }
}
