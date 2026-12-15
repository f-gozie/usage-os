//! The Wrapped's numbers (D80): a year as one ring per day, and the facts about it. Pure, so it
//! is testable without a database; every figure the screens show is computed here (hard rule 6).

use std::collections::{BTreeMap, HashMap};

use serde::{Deserialize, Serialize};

use crate::db::WrappedRow;
use crate::rollup::{
    clean_label, is_browser, is_unrecorded, other_name, CategoryMeta, CategorySlice,
};

/// A ring is drawn in five-minute steps; a step needs this much activity to be drawn at all.
const RING_STEP_SECS: i64 = 300;
const RING_STEP_MIN_SECS: i64 = 45;
/// Activity this close together is one stretch.
const STRETCH_GAP_SECS: i64 = 300;
/// The night's tail: activity that begins before 6am, has ended by 10am, and is followed by
/// three hours of nothing. It belongs to the night before, and the day starts after it.
const NIGHT_STARTS_BY_SECS: i64 = 6 * 3600;
const NIGHT_ENDS_BY_SECS: i64 = 10 * 3600;
const OVERNIGHT_GAP_SECS: i64 = 3 * 3600;
/// Anything earlier than this is not a morning.
const DAY_STARTS_FROM_SECS: i64 = 4 * 3600;
const TOP_PLACES: usize = 6;
const DEEP_SLUG: &str = "deep";

const AI_APPS: &[&str] = &[
    "Claude",
    "ChatGPT",
    "Codex",
    "Cursor",
    "Copilot",
    "Gemini",
    "Perplexity",
];
const AI_SITES: &[&str] = &[
    "claude",
    "chatgpt",
    "openai",
    "gemini.google",
    "perplexity",
    "copilot",
];
/// Browser pages that aren't sites.
const NOT_SITES: &[&str] = &["newtab", "downloads", "history", "extensions", "settings"];

/// One day of the range, as the caller's calendar sees it (the caller owns local time).
#[derive(Debug, Clone, Copy, Deserialize, specta::Type)]
pub struct CalendarDay {
    /// Local midnight, Unix seconds.
    pub start: i64,
    /// 1–12.
    pub month: u8,
    /// 0 = Sunday.
    pub weekday: u8,
}

/// A stretch of one ring: minutes after midnight, and an index into [`WrappedView::categories`].
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
pub struct RingRun {
    pub start_min: u16,
    pub end_min: u16,
    pub category: u16,
}

#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct WrappedDay {
    pub day_start: i64,
    pub active_secs: i64,
    /// UsageOS wasn't running (D72), as opposed to a day the Mac wasn't used.
    pub unrecorded: bool,
    pub runs: Vec<RingRun>,
}

/// A named app, site or project and the time in it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, specta::Type)]
pub struct Place {
    pub name: String,
    pub secs: i64,
}

/// One month with something tracked: how much, and what led it.
#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct WrappedMonth {
    pub month: u8,
    pub active_secs: i64,
    pub days_with_activity: u32,
    /// The month isn't over yet.
    pub so_far: bool,
    /// The project with the most Work, and the one after it.
    pub project: Option<Place>,
    pub then: Option<Place>,
    /// The app with the most time, browsers left out.
    pub app: Option<Place>,
    /// Time in a browser, and the site with the most of it.
    pub browser_secs: i64,
    pub site: Option<Place>,
}

#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct FirstThing {
    pub name: String,
    pub days: u32,
}

/// A moment on one day: `at_secs` is seconds after that day's midnight.
#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct DayMoment {
    pub day_start: i64,
    pub at_secs: i64,
    /// What was in front then: the category's name and the app or site.
    pub category: Option<String>,
    pub place: Option<String>,
}

#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct Stretch {
    pub day_start: i64,
    pub start_secs: i64,
    pub secs: i64,
    pub category: String,
    /// `None` when most of it was in a Private app.
    pub place: Option<String>,
}

#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct DayTotal {
    pub day_start: i64,
    pub secs: i64,
}

/// Everything the Wrapped shows. `days` runs from the first day with anything tracked to the
/// last day that has begun; every figure below is over those days only.
#[derive(Debug, Clone, Default, Serialize, specta::Type)]
pub struct WrappedView {
    pub days: Vec<WrappedDay>,
    pub active_secs: i64,
    pub days_with_activity: u32,
    /// Days with nothing tracked, and how many of those UsageOS wasn't running for.
    pub empty_days: u32,
    pub unrecorded_days: u32,
    /// Longest first. A ring's `category` indexes this list.
    pub categories: Vec<CategorySlice>,
    /// Browsers are left out: the sites say where that time went.
    pub apps: Vec<Place>,
    pub app_count: u32,
    pub sites: Vec<Place>,
    pub site_count: u32,
    pub months: Vec<WrappedMonth>,
    pub project_count: u32,
    /// Work that had no project.
    pub no_project_secs: i64,
    /// Changes of app or site.
    pub switches: u32,
    /// What was opened first, on the most mornings.
    pub first_thing: Option<FirstThing>,
    /// Time with an AI app or site in front.
    pub ai_secs: i64,
    pub biggest_day: Option<DayTotal>,
    /// 0–23: the hour of the day with the most time in it.
    pub peak_hour: Option<u8>,
    /// Sunday first.
    pub weekday_secs: Vec<i64>,
    /// Seconds after midnight, to the quarter hour: the middle of all the day starts.
    pub usual_start_secs: Option<i64>,
    pub earliest_start: Option<DayMoment>,
    pub latest_night: Option<DayMoment>,
    pub longest_stretch: Option<Stretch>,
}

/// One month's running totals.
#[derive(Default)]
struct MonthTally<'a> {
    secs: i64,
    days: u32,
    projects: HashMap<i64, i64>,
    apps: HashMap<&'a str, i64>,
    sites: HashMap<&'a str, i64>,
}

/// A row clipped to one day, in seconds after that day's midnight.
struct Seg<'a> {
    s: i64,
    e: i64,
    row: &'a WrappedRow,
}

const PNG_MAGIC: &[u8] = &[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
const MAX_PICTURE_BYTES: usize = 16 * 1024 * 1024;

/// Write a picture of one Wrapped scene into `dir` as "UsageOS Wrapped 2026 hours.png", never
/// over a file that is already there. Only a PNG of a sane size is accepted, and `scene` is
/// reduced to letters, digits and hyphens, so nothing the page sends can choose the path.
pub fn save_picture(
    dir: &std::path::Path,
    png: &[u8],
    year: i32,
    scene: &str,
) -> std::io::Result<std::path::PathBuf> {
    if !png.starts_with(PNG_MAGIC) || png.len() > MAX_PICTURE_BYTES {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidData,
            "not a picture this app made",
        ));
    }
    let scene: String = scene
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
        .take(24)
        .collect();
    let stem = format!("UsageOS Wrapped {year} {scene}");
    for n in 1..100 {
        let name = if n == 1 {
            format!("{}.png", stem.trim_end())
        } else {
            format!("{} ({n}).png", stem.trim_end())
        };
        let path = dir.join(name);
        match std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path)
        {
            Ok(mut file) => {
                std::io::Write::write_all(&mut file, png)?;
                return Ok(path);
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e),
        }
    }
    Err(std::io::Error::new(
        std::io::ErrorKind::AlreadyExists,
        "too many pictures with this name",
    ))
}

/// A stretch in progress: where it began, where it has reached, and what filled it (by
/// category index and place).
struct Run<'a> {
    start: i64,
    end: i64,
    by: HashMap<(usize, Option<&'a str>), i64>,
}

fn site_of(row: &WrappedRow) -> Option<&str> {
    let site = row.site.as_deref()?.trim_start_matches("www.");
    (!site.is_empty() && !NOT_SITES.contains(&site)).then_some(site)
}

/// What a row was: its site, or else its app. A Private app (D8) is never named: its time
/// counts everywhere, and it appears in no list and no fact.
fn place_of(row: &WrappedRow) -> Option<&str> {
    (!row.is_private).then(|| site_of(row).unwrap_or(&row.process_name))
}

fn top(map: HashMap<&str, i64>, n: usize) -> Vec<Place> {
    let mut all: Vec<Place> = map
        .into_iter()
        .map(|(name, secs)| Place {
            name: clean_label(name),
            secs,
        })
        .collect();
    all.sort_by(|a, b| b.secs.cmp(&a.secs).then_with(|| a.name.cmp(&b.name)));
    all.truncate(n);
    all
}

/// The index of a category in `cats`, adding it the first time it is met.
fn cat_of(
    id: Option<i64>,
    categories: &HashMap<i64, CategoryMeta>,
    index: &mut HashMap<Option<i64>, usize>,
    cats: &mut Vec<CategorySlice>,
) -> usize {
    *index.entry(id).or_insert_with(|| {
        let meta = id.and_then(|id| categories.get(&id));
        cats.push(CategorySlice {
            slug: meta.and_then(|m| m.slug.clone()).unwrap_or_default(),
            name: meta.map_or_else(other_name, |m| m.name.clone()),
            secs: 0,
            pct: 0.0,
            color: meta.filter(|m| m.slug.is_none()).map(|m| m.color.clone()),
        });
        cats.len() - 1
    })
}

/// `rows` must be sorted by start. `unwatched` is parallel to `calendar` (seconds of each day
/// UsageOS wasn't running). `range_end` closes the last day.
pub fn build_wrapped(
    calendar: &[CalendarDay],
    range_end: i64,
    rows: &[WrappedRow],
    categories: &HashMap<i64, CategoryMeta>,
    projects: &HashMap<i64, String>,
    unwatched: &[i64],
    now: i64,
) -> WrappedView {
    // Clip every row to each day it touches.
    let mut per_day: Vec<Vec<Seg>> = calendar.iter().map(|_| Vec::new()).collect();
    for row in rows {
        let mut i = calendar
            .partition_point(|d| d.start <= row.start)
            .saturating_sub(1);
        while let Some(day) = calendar.get(i) {
            let day_end = calendar.get(i + 1).map_or(range_end, |d| d.start);
            let (s, e) = (row.start.max(day.start), row.end.min(day_end));
            if e > s {
                per_day[i].push(Seg {
                    s: s - day.start,
                    e: e - day.start,
                    row,
                });
            }
            if row.end <= day_end {
                break;
            }
            i += 1;
        }
    }
    let Some(first) = per_day.iter().position(|d| !d.is_empty()) else {
        return WrappedView::default();
    };
    let last = calendar
        .iter()
        .rposition(|d| d.start < now)
        .unwrap_or(first)
        .max(first);

    // Categories, indexed in the order they are met; sorted at the end.
    let mut cat_index: HashMap<Option<i64>, usize> = HashMap::new();
    let mut cats: Vec<CategorySlice> = Vec::new();
    let mut view = WrappedView {
        weekday_secs: vec![0; 7],
        ..WrappedView::default()
    };
    let mut cat_secs: Vec<i64> = Vec::new();
    let mut apps: HashMap<&str, i64> = HashMap::new();
    let mut sites: HashMap<&str, i64> = HashMap::new();
    let mut by_month: BTreeMap<u8, MonthTally> = BTreeMap::new();
    let mut project_ids: HashMap<i64, ()> = HashMap::new();
    let mut first_things: HashMap<&str, u32> = HashMap::new();
    let mut by_hour = [0i64; 24];
    let mut starts: Vec<i64> = Vec::new();

    for i in first..=last {
        let (day, segs) = (calendar[i], &per_day[i]);
        let mut total = 0;
        let mut bins: Vec<HashMap<usize, i64>> = Vec::new();
        bins.resize_with((86_400 / RING_STEP_SECS) as usize + 1, HashMap::new);
        let mut prev: Option<(&str, Option<&str>)> = None;
        let mut run: Option<Run> = None;

        for seg in segs {
            let (len, row) = (seg.e - seg.s, seg.row);
            let cat = cat_of(row.category_id, categories, &mut cat_index, &mut cats);
            if cat_secs.len() <= cat {
                cat_secs.resize(cat + 1, 0);
            }
            total += len;
            cat_secs[cat] += len;
            let month = by_month.entry(day.month).or_default();
            month.secs += len;
            if !row.is_private {
                *apps.entry(&row.process_name).or_default() += len;
                *month.apps.entry(&row.process_name).or_default() += len;
            }
            if let Some(site) = site_of(row) {
                *sites.entry(site).or_default() += len;
                *month.sites.entry(site).or_default() += len;
            }
            let app = clean_label(&row.process_name);
            let ai_site = row
                .site
                .as_deref()
                .is_some_and(|s| AI_SITES.iter().any(|k| s.contains(k)));
            if AI_APPS.contains(&app.as_str()) || ai_site {
                view.ai_secs += len;
            }
            if cats[cat].slug == DEEP_SLUG {
                match row.project_id {
                    Some(id) => {
                        *month.projects.entry(id).or_default() += len;
                        project_ids.insert(id, ());
                    }
                    None => view.no_project_secs += len,
                }
            }
            let here = (row.process_name.as_str(), row.site.as_deref());
            if prev != Some(here) {
                view.switches += 1;
                prev = Some(here);
            }
            let mut t = seg.s;
            while t < seg.e {
                let next = seg.e.min((t / RING_STEP_SECS + 1) * RING_STEP_SECS);
                if let Some(bin) = bins.get_mut((t / RING_STEP_SECS) as usize) {
                    *bin.entry(cat).or_default() += next - t;
                }
                by_hour[((t / 3600) % 24) as usize] += next - t;
                t = next;
            }

            let key = (cat, place_of(row));
            match &mut run {
                Some(r) if seg.s - r.end <= STRETCH_GAP_SECS => {
                    r.end = r.end.max(seg.e);
                    *r.by.entry(key).or_default() += len;
                }
                _ => {
                    run = Some(Run {
                        start: seg.s,
                        end: seg.e,
                        by: HashMap::from([(key, len)]),
                    })
                }
            }
            if let Some(r) = &run {
                let secs = r.end - r.start;
                if view.longest_stretch.as_ref().is_none_or(|l| secs > l.secs) {
                    if let Some(((c, place), _)) = r.by.iter().max_by_key(|(k, v)| (**v, k.1)) {
                        view.longest_stretch = Some(Stretch {
                            day_start: day.start,
                            start_secs: r.start,
                            secs,
                            category: cats[*c].name.clone(),
                            place: place.map(clean_label),
                        });
                    }
                }
            }
        }

        // The night's tail, then the day's start after it.
        let mut tail: Option<usize> = None;
        if let Some(head) = segs.first().filter(|s| s.s < NIGHT_STARTS_BY_SECS) {
            let mut end = head.e;
            for (k, seg) in segs.iter().enumerate().skip(1) {
                if seg.s - end >= OVERNIGHT_GAP_SECS && end <= NIGHT_ENDS_BY_SECS {
                    tail = Some(k - 1);
                    break;
                }
                end = end.max(seg.e);
            }
            if tail.is_none() && end <= NIGHT_STARTS_BY_SECS {
                tail = Some(segs.len() - 1);
            }
            if let Some(k) = tail {
                let at = segs[..=k].iter().map(|s| s.e).max().unwrap_or(end);
                if view.latest_night.as_ref().is_none_or(|n| at > n.at_secs) {
                    let row = segs[k].row;
                    let cat = cat_of(row.category_id, categories, &mut cat_index, &mut cats);
                    view.latest_night = Some(DayMoment {
                        day_start: day.start,
                        at_secs: at,
                        category: Some(cats[cat].name.clone()),
                        place: place_of(row).map(clean_label),
                    });
                }
            }
        }
        let opening = segs.get(tail.map_or(0, |k| k + 1));
        if let Some(seg) = opening.filter(|s| s.s >= DAY_STARTS_FROM_SECS) {
            starts.push(seg.s);
            if let Some(place) = place_of(seg.row) {
                *first_things.entry(place).or_default() += 1;
            }
            if view
                .earliest_start
                .as_ref()
                .is_none_or(|e| seg.s < e.at_secs)
            {
                view.earliest_start = Some(DayMoment {
                    day_start: day.start,
                    at_secs: seg.s,
                    category: None,
                    place: None,
                });
            }
        }

        // The ring: each five-minute step goes to whatever filled most of it.
        let mut runs: Vec<RingRun> = Vec::new();
        for (b, bin) in bins.iter().enumerate() {
            let Some((&cat, _)) = bin
                .iter()
                .filter(|(_, secs)| **secs >= RING_STEP_MIN_SECS)
                .max_by_key(|(cat, secs)| (**secs, std::cmp::Reverse(**cat)))
            else {
                continue;
            };
            let (start, end) = ((b * 5) as u16, (b * 5 + 5).min(1440) as u16);
            match runs.last_mut() {
                Some(r) if r.end_min == start && usize::from(r.category) == cat => r.end_min = end,
                _ => runs.push(RingRun {
                    start_min: start,
                    end_min: end,
                    category: cat as u16,
                }),
            }
        }

        let unrecorded = segs.is_empty() && is_unrecorded(unwatched.get(i).copied().unwrap_or(0));
        view.active_secs += total;
        if segs.is_empty() {
            view.empty_days += 1;
            view.unrecorded_days += u32::from(unrecorded);
        } else {
            view.days_with_activity += 1;
            by_month.entry(day.month).or_default().days += 1;
            if let Some(w) = view.weekday_secs.get_mut(usize::from(day.weekday % 7)) {
                *w += total;
            }
            if view.biggest_day.as_ref().is_none_or(|b| total > b.secs) {
                view.biggest_day = Some(DayTotal {
                    day_start: day.start,
                    secs: total,
                });
            }
        }
        view.days.push(WrappedDay {
            day_start: day.start,
            active_secs: total,
            unrecorded,
            runs,
        });
    }

    // Categories longest first; the rings' indexes follow them to their new places.
    for (cat, secs) in cats.iter_mut().zip(&cat_secs) {
        cat.secs = *secs;
        cat.pct = if view.active_secs > 0 {
            *secs as f64 / view.active_secs as f64 * 100.0
        } else {
            0.0
        };
    }
    let mut order: Vec<usize> = (0..cats.len()).collect();
    order.sort_by(|&a, &b| {
        cats[b]
            .secs
            .cmp(&cats[a].secs)
            .then_with(|| cats[a].slug.cmp(&cats[b].slug))
    });
    let mut moved = vec![0u16; cats.len()];
    for (new, &old) in order.iter().enumerate() {
        moved[old] = new as u16;
    }
    for day in &mut view.days {
        for run in &mut day.runs {
            run.category = moved[usize::from(run.category)];
        }
    }
    view.categories = order.iter().map(|&i| cats[i].clone()).collect();

    view.app_count = apps.len() as u32;
    view.site_count = sites.len() as u32;
    apps.retain(|name, _| !is_browser(&clean_label(name)));
    view.apps = top(apps, TOP_PLACES);
    view.sites = top(sites, TOP_PLACES);
    view.project_count = project_ids.len() as u32;

    let unfinished = calendar.get(last + 1).map(|d| d.month);
    view.months = by_month
        .into_iter()
        .map(|(month, mut tally)| {
            let mut ranked: Vec<Place> = tally
                .projects
                .into_iter()
                .filter_map(|(id, secs)| {
                    Some(Place {
                        name: projects.get(&id)?.clone(),
                        secs,
                    })
                })
                .collect();
            ranked.sort_by(|a, b| b.secs.cmp(&a.secs).then_with(|| a.name.cmp(&b.name)));
            let mut ranked = ranked.into_iter();
            let browser_secs = tally
                .apps
                .iter()
                .filter(|(name, _)| is_browser(&clean_label(name)))
                .map(|(_, secs)| secs)
                .sum();
            tally.apps.retain(|name, _| !is_browser(&clean_label(name)));
            WrappedMonth {
                month,
                active_secs: tally.secs,
                days_with_activity: tally.days,
                so_far: unfinished == Some(month),
                project: ranked.next(),
                then: ranked.next(),
                app: top(tally.apps, 1).pop(),
                browser_secs,
                site: top(tally.sites, 1).pop(),
            }
        })
        .collect();

    view.first_thing = first_things
        .into_iter()
        .max_by(|a, b| a.1.cmp(&b.1).then_with(|| b.0.cmp(a.0)))
        .map(|(name, days)| FirstThing {
            name: clean_label(name),
            days,
        });
    view.peak_hour = by_hour
        .iter()
        .enumerate()
        .filter(|(_, secs)| **secs > 0)
        .max_by_key(|(hour, secs)| (**secs, std::cmp::Reverse(*hour)))
        .map(|(hour, _)| hour as u8);
    starts.sort_unstable();
    view.usual_start_secs = starts
        .get(starts.len() / 2)
        .map(|mid| (mid + 450) / 900 * 900);
    view
}

#[cfg(test)]
mod tests {
    use super::*;

    const DAY: i64 = 86_400;
    /// A Monday in the caller's calendar; the builder never needs to know which.
    const D0: i64 = 1_800_000_000;

    fn calendar(n: usize) -> Vec<CalendarDay> {
        (0..n)
            .map(|i| CalendarDay {
                start: D0 + i as i64 * DAY,
                month: if i < 2 { 6 } else { 7 },
                weekday: ((1 + i) % 7) as u8,
            })
            .collect()
    }

    fn row(day: i64, from_min: i64, to_min: i64, app: &str, cat: i64) -> WrappedRow {
        WrappedRow {
            start: D0 + day * DAY + from_min * 60,
            end: D0 + day * DAY + to_min * 60,
            process_name: app.to_string(),
            category_id: Some(cat),
            site: None,
            project_id: None,
            is_private: false,
        }
    }

    fn metas() -> HashMap<i64, CategoryMeta> {
        [
            (1, "deep", "Work"),
            (2, "research", "Browsing"),
            (4, "breaks", "Entertainment"),
        ]
        .into_iter()
        .map(|(id, slug, name)| {
            (
                id,
                CategoryMeta {
                    slug: Some(slug.to_string()),
                    name: name.to_string(),
                    color: String::new(),
                },
            )
        })
        .collect()
    }

    fn build(rows: Vec<WrappedRow>, days: usize) -> WrappedView {
        build_at(rows, days, D0 + days as i64 * DAY)
    }

    fn build_at(rows: Vec<WrappedRow>, days: usize, now: i64) -> WrappedView {
        let mut rows = rows;
        rows.sort_by_key(|r| r.start);
        let cal = calendar(days);
        let projects = HashMap::from([(7, "kiln".to_string()), (8, "fieldnotes".to_string())]);
        let unwatched = vec![0, 0, DAY, 0, 0];
        build_wrapped(
            &cal,
            D0 + days as i64 * DAY,
            &rows,
            &metas(),
            &projects,
            &unwatched,
            now,
        )
    }

    #[test]
    fn a_saved_picture_never_replaces_one_and_never_leaves_its_folder() {
        let dir = std::env::temp_dir().join(format!("usageos-wrapped-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).expect("dir");
        let png = [PNG_MAGIC, &[1, 2, 3]].concat();

        let first = save_picture(&dir, &png, 2026, "hours").expect("save");
        assert_eq!(
            first.file_name().and_then(|n| n.to_str()),
            Some("UsageOS Wrapped 2026 hours.png")
        );
        let second = save_picture(&dir, &png, 2026, "hours").expect("save");
        assert_eq!(
            second.file_name().and_then(|n| n.to_str()),
            Some("UsageOS Wrapped 2026 hours (2).png")
        );
        assert_eq!(std::fs::read(&first).expect("read"), png);

        // A scene name can't climb out of the folder, and only a PNG is written.
        let odd = save_picture(&dir, &png, 2026, "../../etc/x").expect("save");
        assert_eq!(odd.parent(), Some(dir.as_path()));
        assert_eq!(
            odd.file_name().and_then(|n| n.to_str()),
            Some("UsageOS Wrapped 2026 etcx.png")
        );
        assert!(save_picture(&dir, b"<html>", 2026, "hours").is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn nothing_tracked_is_an_empty_view() {
        let v = build(vec![], 3);
        assert!(v.days.is_empty());
        assert_eq!(v.active_secs, 0);
        assert!(v.first_thing.is_none());
    }

    #[test]
    fn totals_shares_and_the_days_around_them() {
        // Day 0 is empty and before anything, so the year starts on day 1. Day 2 wasn't recorded.
        let v = build(
            vec![
                row(1, 540, 660, "Zed", 1),    // 2h Work
                row(1, 660, 720, "Safari", 2), // 1h Browsing
                row(3, 600, 660, "Zed", 1),    // 1h Work
            ],
            5,
        );
        assert_eq!(v.days.len(), 4);
        assert_eq!(v.active_secs, 4 * 3600);
        assert_eq!(
            (v.days_with_activity, v.empty_days, v.unrecorded_days),
            (2, 2, 1)
        );
        assert!(v.days[1].unrecorded && !v.days[3].unrecorded);
        let shares: Vec<(&str, i64)> = v
            .categories
            .iter()
            .map(|c| (c.name.as_str(), c.secs))
            .collect();
        assert_eq!(shares, vec![("Work", 3 * 3600), ("Browsing", 3600)]);
        assert_eq!(v.categories[0].pct, 75.0);
        assert_eq!(
            v.biggest_day.map(|d| (d.day_start, d.secs)),
            Some((D0 + DAY, 3 * 3600))
        );
        // Weekdays are the caller's: day 1 is a Tuesday (2), day 3 a Thursday (4).
        assert_eq!((v.weekday_secs[2], v.weekday_secs[4]), (3 * 3600, 3600));
        // 9–10 and 11–12 hold an hour each; 10–11 holds two.
        assert_eq!(v.peak_hour, Some(10));
    }

    #[test]
    fn a_ring_is_solid_runs_indexed_by_the_final_category_order() {
        let v = build(
            vec![row(0, 60, 75, "Safari", 2), row(0, 75, 200, "Zed", 1)],
            1,
        );
        // Work is the larger category, so it is index 0 even though Browsing was met first.
        assert_eq!(v.categories[0].name, "Work");
        assert_eq!(
            v.days[0].runs,
            vec![
                RingRun {
                    start_min: 60,
                    end_min: 75,
                    category: 1
                },
                RingRun {
                    start_min: 75,
                    end_min: 200,
                    category: 0
                },
            ]
        );
    }

    #[test]
    fn a_row_across_midnight_counts_to_both_days() {
        let v = build(vec![row(0, 1410, 1500, "Zed", 1)], 2);
        assert_eq!(
            (v.days[0].active_secs, v.days[1].active_secs),
            (30 * 60, 60 * 60)
        );
        assert_eq!(
            v.days[1].runs[0],
            RingRun {
                start_min: 0,
                end_min: 60,
                category: 0
            }
        );
    }

    #[test]
    fn apps_sites_switches_and_ai() {
        let mut gh = row(0, 600, 660, "Google Chrome", 2);
        gh.site = Some("www.github.com".into());
        let mut tab = row(0, 660, 670, "Google Chrome", 2);
        tab.site = Some("newtab".into());
        let mut chat = row(0, 670, 700, "Google Chrome", 1);
        chat.site = Some("chatgpt.com".into());
        let v = build(
            vec![
                row(0, 540, 600, "Claude", 1),
                gh,
                tab,
                chat,
                row(0, 700, 730, "\u{200e}WhatsApp", 2),
                row(0, 730, 760, "\u{200e}WhatsApp", 2),
            ],
            1,
        );
        // The browser is left out of the apps; its sites say where the time went.
        let apps: Vec<&str> = v.apps.iter().map(|a| a.name.as_str()).collect();
        assert_eq!(apps, vec!["Claude", "WhatsApp"]);
        let sites: Vec<(&str, i64)> = v.sites.iter().map(|s| (s.name.as_str(), s.secs)).collect();
        assert_eq!(sites, vec![("github.com", 3600), ("chatgpt.com", 1800)]);
        assert_eq!((v.app_count, v.site_count), (3, 2));
        // Claude → github → new tab → chatgpt → WhatsApp; the second WhatsApp row isn't a switch.
        assert_eq!(v.switches, 5);
        assert_eq!(v.ai_secs, 3600 + 1800);
    }

    #[test]
    fn the_main_project_each_month_and_work_without_one() {
        let with = |mut r: WrappedRow, p: i64| {
            r.project_id = Some(p);
            r
        };
        let v = build(
            vec![
                with(row(0, 540, 660, "Zed", 1), 7),
                with(row(0, 660, 700, "Zed", 1), 8),
                row(0, 700, 730, "Claude", 1),
                with(row(2, 540, 600, "Zed", 1), 8),
                with(row(2, 600, 620, "Safari", 2), 7), // not Work: no project credit
            ],
            3,
        );
        let months: Vec<(u8, Option<&str>, Option<&str>)> = v
            .months
            .iter()
            .map(|m| {
                (
                    m.month,
                    m.project.as_ref().map(|p| p.name.as_str()),
                    m.then.as_ref().map(|t| t.name.as_str()),
                )
            })
            .collect();
        assert_eq!(
            months,
            vec![
                (6, Some("kiln"), Some("fieldnotes")),
                (7, Some("fieldnotes"), None)
            ]
        );
        assert_eq!((v.project_count, v.no_project_secs), (2, 30 * 60));
    }

    #[test]
    fn each_month_has_its_own_hours_days_app_and_site() {
        let mut gh = row(0, 600, 660, "Google Chrome", 2);
        gh.site = Some("github.com".into());
        let mut yt = row(2, 600, 700, "Safari", 4);
        yt.site = Some("www.youtube.com".into());
        // Five days on the calendar, and "now" is partway through the fourth.
        let v = build_at(
            vec![
                row(0, 540, 600, "Zed", 1),
                gh,
                row(1, 540, 570, "Claude", 1),
                yt, // a month with a site and no app but the browser, and no project
            ],
            5,
            D0 + 3 * DAY + 3600,
        );
        let june = &v.months[0];
        assert_eq!(
            (june.month, june.active_secs, june.days_with_activity),
            (6, 150 * 60, 2)
        );
        assert_eq!(june.app.as_ref().map(|a| a.name.as_str()), Some("Zed"));
        assert_eq!(
            june.site.as_ref().map(|s| (s.name.as_str(), s.secs)),
            Some(("github.com", 3600))
        );
        let july = &v.months[1];
        assert_eq!((july.month, july.days_with_activity), (7, 1));
        assert!(july.project.is_none() && july.app.is_none());
        // The browser's own time is kept apart from the apps: an hour in June, 100 minutes in July.
        assert_eq!((june.browser_secs, july.browser_secs), (3600, 6000));
        assert_eq!(
            july.site.as_ref().map(|s| s.name.as_str()),
            Some("youtube.com")
        );
        // July still has a day to come; June is over.
        assert_eq!((june.so_far, july.so_far), (false, true));
    }

    #[test]
    fn the_nights_tail_belongs_to_the_night_and_the_day_starts_after_it() {
        let mut yt = row(1, 0, 220, "Safari", 4);
        yt.site = Some("youtube.com".into());
        let v = build(
            vec![
                row(0, 560, 700, "Zed", 1),    // starts 9:20
                yt,                            // until 3:40 the next morning
                row(1, 600, 720, "Slack", 2),  // that day starts at 10:00
                row(2, 350, 400, "Claude", 1), // a 5:50 start
            ],
            3,
        );
        let night = v.latest_night.expect("a night");
        assert_eq!((night.day_start, night.at_secs), (D0 + DAY, 220 * 60));
        assert_eq!(
            (night.category.as_deref(), night.place.as_deref()),
            (Some("Entertainment"), Some("youtube.com"))
        );
        let early = v.earliest_start.expect("a start");
        assert_eq!((early.day_start, early.at_secs), (D0 + 2 * DAY, 350 * 60));
        // Starts were 9:20, 10:00 and 5:50; the middle one, to the quarter hour.
        assert_eq!(v.usual_start_secs, Some(9 * 3600 + 15 * 60));
        // YouTube wasn't the first thing opened that day; Slack was.
        assert_eq!(v.first_thing.map(|f| f.days), Some(1));
    }

    #[test]
    fn a_private_app_counts_but_is_never_named() {
        let mut bank = row(0, 540, 780, "Bank", 2); // the longest stretch, the first thing opened
        bank.is_private = true;
        let v = build(vec![bank, row(0, 800, 860, "Zed", 1)], 1);
        assert_eq!(v.active_secs, 5 * 3600);
        assert_eq!(v.categories[0].name, "Browsing");
        assert_eq!(
            v.apps.iter().map(|a| a.name.as_str()).collect::<Vec<_>>(),
            vec!["Zed"]
        );
        assert_eq!(v.app_count, 1);
        assert!(v.first_thing.is_none());
        assert!(!format!("{v:?}").contains("Bank"));
        // Its month counts the time too, and names the other app.
        let month = &v.months[0];
        assert_eq!(month.active_secs, 5 * 3600);
        assert_eq!(month.app.as_ref().map(|a| a.name.as_str()), Some("Zed"));
        let s = v.longest_stretch.expect("a stretch");
        assert_eq!((s.secs, s.place), (4 * 3600, None));
    }

    #[test]
    fn the_longest_stretch_joins_rows_a_few_minutes_apart() {
        let v = build(
            vec![
                row(0, 540, 600, "Zed", 1),
                row(0, 603, 700, "Zed", 1), // 3 minutes later: same stretch
                row(0, 720, 760, "Safari", 2), // 20 minutes later: a new one
            ],
            1,
        );
        let s = v.longest_stretch.expect("a stretch");
        assert_eq!((s.start_secs, s.secs), (540 * 60, 160 * 60));
        assert_eq!(
            (s.category.as_str(), s.place.as_deref()),
            ("Work", Some("Zed"))
        );
    }
}
