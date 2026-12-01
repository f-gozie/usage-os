//! 每日回顾的简体中文版本。
//! 事实顺序与英文 `rollup::render_template_recap` 一致，句子按中文习惯重写，不是逐字翻译。

use crate::rollup::{
    half_hour_clock, is_unrecorded, Part, Recap, RecapFacts, Texture, RECAP_GAP_MENTION_SECS,
};

/// 「4 小时 15 分钟」「3 小时」「45 分钟」「30 秒」
fn duration(secs: i64) -> String {
    match (secs / 3600, (secs % 3600) / 60) {
        (0, 0) => format!("{secs} 秒"),
        (0, m) => format!("{m} 分钟"),
        (h, 0) => format!("{h} 小时"),
        (h, m) => format!("{h} 小时 {m} 分钟"),
    }
}

/// 半小时取整的时刻：「上午 8 点半左右」「中午前后」「午夜前后」
fn clock(secs: i64) -> String {
    let (hour, minute) = half_hour_clock(secs);
    match (hour, minute) {
        (0, 0) => return "午夜前后".to_string(),
        (12, 0) => return "中午前后".to_string(),
        _ => {}
    }
    let period = match hour {
        0..=4 => "凌晨",
        5..=8 => "早上",
        9..=11 => "上午",
        12 => "中午",
        13..=17 => "下午",
        _ => "晚上",
    };
    let h12 = if hour % 12 == 0 { 12 } else { hour % 12 };
    let half = if minute == 0 { "" } else { "半" };
    format!("{period} {h12} 点{half}左右")
}

/// 某段专注开始时的大致时段（0–23 点）
fn time_of_day(hour: i64) -> &'static str {
    match hour {
        5..=7 => "清晨",
        8..=11 => "上午",
        12 => "中午",
        13..=16 => "下午",
        17..=20 => "傍晚",
        _ => "夜里",
    }
}

fn part(part: Part) -> &'static str {
    match part {
        Part::Morning => "上午",
        Part::Afternoon => "下午",
        Part::Evening => "晚上",
    }
}

pub(crate) fn render(facts: &RecapFacts) -> Recap {
    let text = match &facts.leading {
        None if is_unrecorded(facts.unwatched_secs) => {
            "这一天 UsageOS 没有运行，所以没有可显示的内容。".to_string()
        }
        None if !facts.day_over => "今天还没有记录到活动。".to_string(),
        None if facts.unwatched_secs >= RECAP_GAP_MENTION_SECS => format!(
            "这一天没有记录到活动，其中有 {} UsageOS 没有在运行。",
            duration(facts.unwatched_secs)
        ),
        None => "这一天没有记录到活动。".to_string(),

        Some(leading) => {
            let total = duration(facts.active_secs);

            let counting = facts
                .after_midnight
                .as_ref()
                .map(|night| match half_hour_clock(night.until) {
                    (0, 0) => format!("，其中 {} 是在午夜刚过时", duration(night.secs)),
                    _ => format!(
                        "，其中 {} 在午夜到 {} 之间",
                        duration(night.secs),
                        clock(night.until)
                    ),
                })
                .unwrap_or_default();

            let mut out = vec![match &facts.span {
                Some(span) if span.ongoing => format!(
                    "你从{}开始一直在用电脑，到现在共 {}{}。",
                    clock(span.from),
                    total,
                    counting
                ),
                Some(span) => format!(
                    "你从{}到{}一直在用电脑，共 {}{}。",
                    clock(span.from),
                    clock(span.to),
                    total,
                    counting
                ),
                None => format!("今天一共记录了 {}{}。", total, counting),
            }];

            if facts.parts.is_empty() {
                out.push(match &facts.second {
                    Some(second) => format!(
                        "以{}为主（{}），其次是{}（{}）。",
                        leading.name,
                        duration(leading.secs),
                        second.name,
                        duration(second.secs),
                    ),
                    None => format!("全部都是{}。", leading.name),
                });
            } else {
                let parts: Vec<String> = facts
                    .parts
                    .iter()
                    .enumerate()
                    .map(|(i, p)| {
                        let when: Vec<&str> = p.parts.iter().map(|x| part(*x)).collect();
                        let when = when.join("和");
                        let what = p.what.join("和");
                        if i == 0 {
                            format!("{when}主要是{what}")
                        } else {
                            format!("{when}是{what}")
                        }
                    })
                    .collect();
                out.push(format!("{}。", parts.join("，")));
            }

            if !facts.places.is_empty() {
                let places: Vec<String> = facts
                    .places
                    .iter()
                    .map(|p| {
                        let names: Vec<&str> = p.places.iter().map(|x| x.name.as_str()).collect();
                        format!("{}主要花在 {}", p.category, names.join(" 和 "))
                    })
                    .collect();
                out.push(format!("{}。", places.join("；")));
            }

            if let Some(focus) = &facts.longest_focus {
                let secs = duration(focus.secs);
                let when = time_of_day(focus.hour);
                let longest = format!("最长的一段在{when}，持续了 {secs}");
                out.push(match facts.texture {
                    Some(Texture::ShortPieces) => format!("时间比较碎，{longest}。"),
                    Some(Texture::LongStretches) => format!("时间大多是整段的，{longest}。"),
                    None => format!("{longest}。"),
                });
            }

            if let Some(gap) = &facts.longest_break {
                out.push(format!(
                    "最长的一次休息从{}开始，共 {}。",
                    clock(gap.from),
                    duration(gap.secs)
                ));
            }

            if let Some(project) = &facts.leading_project {
                out.push(format!("「{project}」这个项目用时最多。"));
            }

            if facts.unwatched_secs >= RECAP_GAP_MENTION_SECS {
                out.push(format!(
                    "其中有 {} UsageOS 没有运行，所以这只是这一天的一部分。",
                    duration(facts.unwatched_secs),
                ));
            }

            out.concat()
        }
    };

    Recap {
        text,
        generated_by: "template".to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rollup::{
        AfterMidnightFact, BreakFact, CategoryFact, FocusFact, PartFact, Place, PlacesFact,
        SpanFact,
    };

    fn work(secs: i64) -> Option<CategoryFact> {
        Some(CategoryFact {
            name: "工作".to_string(),
            secs,
        })
    }

    #[test]
    fn a_full_day_reads_in_the_same_order_as_the_english_recap() {
        let facts = RecapFacts {
            active_secs: 6 * 3600 + 15 * 60,
            leading: work(4 * 3600),
            span: Some(SpanFact {
                from: 8 * 3600 + 30 * 60,
                to: 18 * 3600,
                ongoing: false,
            }),
            parts: vec![
                PartFact {
                    parts: vec![Part::Morning],
                    what: vec!["通讯".to_string()],
                },
                PartFact {
                    parts: vec![Part::Afternoon, Part::Evening],
                    what: vec!["工作".to_string(), "浏览".to_string()],
                },
            ],
            places: vec![PlacesFact {
                category: "工作".to_string(),
                places: vec![
                    Place {
                        name: "Figma".to_string(),
                        is_site: false,
                    },
                    Place {
                        name: "github.com".to_string(),
                        is_site: true,
                    },
                ],
            }],
            longest_focus: Some(FocusFact {
                secs: 72 * 60,
                hour: 9,
            }),
            texture: Some(Texture::LongStretches),
            longest_break: Some(BreakFact {
                secs: 80 * 60,
                from: 13 * 3600,
            }),
            leading_project: Some("usage-os".to_string()),
            unwatched_secs: 2 * 3600,
            day_over: true,
            ..Default::default()
        };
        assert_eq!(
            render(&facts).text,
            "你从早上 8 点半左右到晚上 6 点左右一直在用电脑，共 6 小时 15 分钟。\
             上午主要是通讯，下午和晚上是工作和浏览。\
             工作主要花在 Figma 和 github.com。\
             时间大多是整段的，最长的一段在上午，持续了 1 小时 12 分钟。\
             最长的一次休息从下午 1 点左右开始，共 1 小时 20 分钟。\
             「usage-os」这个项目用时最多。\
             其中有 2 小时 UsageOS 没有运行，所以这只是这一天的一部分。"
        );
    }

    #[test]
    fn an_ongoing_day_with_time_after_midnight_and_no_parts() {
        let facts = RecapFacts {
            active_secs: 3 * 3600,
            leading: work(2 * 3600),
            second: Some(CategoryFact {
                name: "浏览".to_string(),
                secs: 3600,
            }),
            span: Some(SpanFact {
                from: 10 * 3600,
                to: 12 * 3600,
                ongoing: true,
            }),
            after_midnight: Some(AfterMidnightFact {
                secs: 40 * 60,
                until: 3 * 3600,
            }),
            ..Default::default()
        };
        assert_eq!(
            render(&facts).text,
            "你从上午 10 点左右开始一直在用电脑，到现在共 3 小时，其中 40 分钟 在午夜到 凌晨 3 点左右 之间。\
             以工作为主（2 小时），其次是浏览（1 小时）。"
        );
    }

    #[test]
    fn empty_days_say_why() {
        let text = |facts: RecapFacts| render(&facts).text;
        assert_eq!(
            text(RecapFacts {
                unwatched_secs: 24 * 3600,
                day_over: true,
                ..Default::default()
            }),
            "这一天 UsageOS 没有运行，所以没有可显示的内容。"
        );
        assert_eq!(text(RecapFacts::default()), "今天还没有记录到活动。");
        assert_eq!(
            text(RecapFacts {
                unwatched_secs: 3 * 3600,
                day_over: true,
                ..Default::default()
            }),
            "这一天没有记录到活动，其中有 3 小时 UsageOS 没有在运行。"
        );
        assert_eq!(
            text(RecapFacts {
                day_over: true,
                ..Default::default()
            }),
            "这一天没有记录到活动。"
        );
    }

    #[test]
    fn clock_times_round_to_the_half_hour_with_a_part_of_day() {
        assert_eq!(clock(0), "午夜前后");
        assert_eq!(clock(12 * 3600), "中午前后");
        assert_eq!(clock(12 * 3600 + 30 * 60), "中午 12 点半左右");
        assert_eq!(clock(30 * 60), "凌晨 12 点半左右");
        assert_eq!(clock(7 * 3600), "早上 7 点左右");
        assert_eq!(clock(15 * 3600 + 20 * 60), "下午 3 点半左右");
        assert_eq!(clock(21 * 3600), "晚上 9 点左右");
    }
}
