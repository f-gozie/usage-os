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
    /// This language's name for each built-in category, by slug. Empty for English.
    default_categories: &'static [(&'static str, &'static str)],
}

/// Every English name a built-in category has shipped with, by slug.
const DEFAULT_CATEGORY_NAMES: &[(&str, &[&str])] = &[
    ("deep", &["Work", "Deep work"]),
    ("research", &["Browsing", "Research"]),
    ("comms", &["Messaging", "Comms"]),
    ("breaks", &["Entertainment", "Breaks"]),
    ("personal", &["Personal"]),
];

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
        ("deep", "工作"),
        ("research", "浏览"),
        ("comms", "通讯"),
        ("breaks", "娱乐"),
        ("personal", "个人"),
    ],
};

impl Lang {
    /// The language for a tag such as "zh-Hans-CN", or `None` when there is no translation.
    pub fn from_tag(tag: &str) -> Option<Lang> {
        let tag = tag.to_ascii_lowercase();
        if tag == "en" || tag.starts_with("en-") {
            Some(Lang::En)
        } else if tag.starts_with("zh-hans") || matches!(tag.as_str(), "zh" | "zh-cn" | "zh-sg") {
            Some(Lang::ZhHans)
        } else {
            None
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

    /// The name to show for a category. A built-in category still carrying one of its default
    /// names is shown in this language; a name the user chose is left alone.
    pub fn category_name(self, slug: Option<&str>, stored: &str) -> String {
        let is_default = |slug: &str| {
            DEFAULT_CATEGORY_NAMES
                .iter()
                .any(|(s, names)| *s == slug && names.contains(&stored))
        };
        slug.filter(|slug| is_default(slug))
            .and_then(|slug| {
                self.text()
                    .default_categories
                    .iter()
                    .find(|(s, _)| *s == slug)
            })
            .map_or(stored, |(_, local)| local)
            .to_string()
    }
}

/// The app's language for this run: the first of the Mac's preferred languages that has a
/// translation, else English.
pub fn current() -> Lang {
    static LANG: OnceLock<Lang> = OnceLock::new();
    *LANG.get_or_init(|| pick(&system_tags()))
}

fn pick(tags: &[String]) -> Lang {
    tags.iter()
        .find_map(|tag| Lang::from_tag(tag))
        .unwrap_or(Lang::En)
}

/// The Mac's preferred languages, in order (a per-app choice in System Settings included).
#[cfg(all(target_os = "macos", not(test)))]
fn system_tags() -> Vec<String> {
    objc2_foundation::NSLocale::preferredLanguages()
        .iter()
        .map(|tag| tag.to_string())
        .collect()
}

/// Tests and non-macOS builds run in English.
#[cfg(not(all(target_os = "macos", not(test))))]
fn system_tags() -> Vec<String> {
    Vec::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tags_map_to_the_language_that_has_a_translation() {
        for tag in [
            "zh-Hans-CN",
            "zh-Hans",
            "zh-Hans-JP",
            "zh-CN",
            "zh-SG",
            "zh",
        ] {
            assert_eq!(Lang::from_tag(tag), Some(Lang::ZhHans), "{tag}");
        }
        for tag in ["en", "en-US", "en-GB", "en-CN"] {
            assert_eq!(Lang::from_tag(tag), Some(Lang::En), "{tag}");
        }
        for tag in ["zh-Hant-TW", "zh-TW", "zh-HK", "ja-JP", "fr-FR", ""] {
            assert_eq!(Lang::from_tag(tag), None, "{tag}");
        }
    }

    #[test]
    fn the_first_preferred_language_with_a_translation_wins() {
        let tags = |list: &[&str]| list.iter().map(|t| t.to_string()).collect::<Vec<_>>();
        assert_eq!(pick(&tags(&["fr-FR", "zh-Hans-CN", "en-US"])), Lang::ZhHans);
        assert_eq!(pick(&tags(&["en-US", "zh-Hans-CN"])), Lang::En);
        assert_eq!(pick(&tags(&["fr-FR", "ja-JP"])), Lang::En);
        assert_eq!(pick(&[]), Lang::En);
    }

    #[test]
    fn only_a_built_in_category_with_a_default_name_is_translated() {
        let zh = Lang::ZhHans;
        assert_eq!(zh.category_name(Some("deep"), "Work"), "工作");
        assert_eq!(zh.category_name(Some("deep"), "Deep work"), "工作");
        assert_eq!(zh.category_name(Some("deep"), "Coding"), "Coding");
        assert_eq!(zh.category_name(None, "Work"), "Work");
        assert_eq!(zh.category_name(Some("research"), "Work"), "Work");
        assert_eq!(Lang::En.category_name(Some("deep"), "Work"), "Work");
    }
}
