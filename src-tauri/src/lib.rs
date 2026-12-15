#![cfg_attr(
    not(test),
    deny(clippy::unwrap_used, clippy::expect_used, clippy::panic)
)]

// The typed repository layer (the lib's data boundary). `pub` so its API is reachable ahead of
// its consumers (otherwise not-yet-wired fns trip `dead_code` under `-D warnings`).
pub mod db;
// The observation boundary (hard rule 5): all native/objc2 code behind the `CaptureSource` trait.
pub mod capture;
// Gives project-less AI-app and terminal time a project from the tools' session logs (D79).
mod agentlog;
// Turns raw capture signals into stored facts (site, project — D30).
mod enrich;
// The forward-only SQL migration runner; paired with the crate-root `migrations/` dir.
mod migrations;
// The pure read-time layer that turns a day's events into the view the dial renders (hard rule 6).
mod rollup;
// The Wrapped's numbers: a year as rings and the facts about it (D80).
mod wrapped;
// Installed-app catalog + offline icon extraction, isolated like the other native surfaces.
mod apps;
// macOS capture permissions (Accessibility + Automation) surfaced to onboarding + Settings.
mod permissions;
// The menubar tray icon: the mono Contexts mark + a now-triangle pointing at the current hour.
mod tray_icon;
// Local time of day, for the tray hour and the recap's clock phrases.
mod local_clock;
mod locale;
mod recap_zh;
// Start-at-login via SMAppService — the bundled agent keeps Login Items branded as UsageOS (D69).
mod login_item;
// macOS NSPanel reclass so the menubar glance floats over full-screen Spaces (D56).
#[cfg(target_os = "macos")]
mod glance_panel;

// The recap-narration seam (hard rule 5): a mockable `Narrator` + `build_recap` with a
// deterministic template fallback (D48). `pub` so its not-yet-wired API isn't dead-code.
pub mod ai;

// Dev-only synthetic-history generator for the Phase-6 perf/stress harness. Behind the
// `perf` cargo feature so it never compiles into the shipped binary; seeds through the
// repository layer (hard rule 4) so the read path under test is the real one.
#[cfg(feature = "perf")]
pub mod perf;

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Manager, PhysicalPosition, Position, Rect, Size, State, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};
use tauri_specta::{collect_commands, Builder};

type DbState = Arc<Mutex<Connection>>;

/// Typed error contract for every command (replaces `Result<_, String>`).
/// Crosses to TS as a discriminated union the frontend can `switch` on `kind`.
#[derive(Debug, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "kind", content = "message")]
pub enum AppError {
    #[error("database error: {0}")]
    Db(String),
    #[error("database lock was poisoned")]
    LockPoisoned,
    #[error("autostart error: {0}")]
    Autostart(String),
    #[error("couldn't use the AI tools' logs: {0}")]
    AgentLog(String),
    #[error("couldn't save the picture: {0}")]
    Save(String),
}

impl From<agentlog::FillError> for AppError {
    fn from(e: agentlog::FillError) -> Self {
        match e {
            agentlog::FillError::Db(e) => AppError::Db(e.to_string()),
            agentlog::FillError::LockPoisoned => AppError::LockPoisoned,
        }
    }
}

impl From<rusqlite::Error> for AppError {
    fn from(e: rusqlite::Error) -> Self {
        AppError::Db(e.to_string())
    }
}

/// Health of the background capture watcher (replaces an untyped `serde_json::Value`).
#[derive(Debug, Clone, Serialize, Deserialize, specta::Type)]
pub struct WatcherStatus {
    pub consecutive_errors: u64,
    pub healthy: bool,
    /// macOS Accessibility trust right now — false means window titles can't be read. The
    /// grant can silently die when the app bundle is replaced by an update (D71).
    pub accessibility: bool,
    /// False once a browser URL read was denied by macOS (Automation revoked — typically
    /// after the browser itself updates and relaunches, D71).
    pub automation_ok: bool,
}

/// One persisted setting key/value (replaces the awkward `[string, string][]`).
#[derive(Debug, Clone, Serialize, Deserialize, specta::Type)]
pub struct Setting {
    pub key: String,
    pub value: String,
}

/// Fetch activity logs for a `[start_time, end_time]` Unix-second range.
#[tauri::command]
#[specta::specta]
fn get_activity_stats(
    db: State<DbState>,
    start_time: i64,
    end_time: i64,
) -> Result<Vec<db::ActivityLog>, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::get_activity_logs(&conn, start_time, end_time).map_err(AppError::from)
}

/// The category + project lookup maps the rollup reads off: `category_id -> meta` and
/// `project_id -> display name`.
type LookupMaps = (HashMap<i64, rollup::CategoryMeta>, HashMap<i64, String>);

/// The category + project lookup maps the three rollup commands share — one query each.
fn load_lookup_maps(conn: &Connection) -> Result<LookupMaps, AppError> {
    let categories = db::get_category_metas(conn)?
        .into_iter()
        .map(|(id, slug, name, color)| {
            let name = locale::current().category_name(slug.as_deref(), &name);
            (id, rollup::CategoryMeta { slug, name, color })
        })
        .collect();
    let projects = db::get_projects(conn)?
        .into_iter()
        .map(|p| (p.id, p.display_name))
        .collect();
    Ok((categories, projects))
}

/// The stretches of `[start, end)` that UsageOS wasn't running for. Days that predate the
/// coverage log return no gaps: we genuinely cannot say, and implying failure for every
/// archived day would be the same dishonesty pointing the other way.
fn day_coverage_gaps(
    conn: &Connection,
    start: i64,
    end: i64,
) -> Result<Vec<db::CoverageGap>, AppError> {
    let now = db::now_unix();
    let spans = db::get_coverage(conn, start, end, now)?;
    let first = db::first_coverage_start(conn)?;
    Ok(db::coverage_gaps(&spans, start, end, now, first))
}

/// Build the Day view — per-axis category aggregates, category-runs, and the template
/// recap (D34) — for a `[start_time, end_time]` Unix-second range. Numbers are computed
/// in Rust (hard rule 6); the frontend only renders this.
#[tauri::command]
#[specta::specta]
fn get_day(
    db: State<DbState>,
    start_time: i64,
    end_time: i64,
) -> Result<rollup::DayView, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let events = db::get_activity_logs(&conn, start_time, end_time)?;
    let (categories, projects) = load_lookup_maps(&conn)?;
    let gaps = day_coverage_gaps(&conn, start_time, end_time)?;
    Ok(rollup::build_day_view(
        &events,
        &categories,
        &projects,
        day_frame(start_time, end_time),
        gaps,
    ))
}

/// The day `[start, end)` as the recap reads it: real bounds, now, and the local clock.
fn day_frame(start: i64, end: i64) -> rollup::DayFrame {
    rollup::DayFrame {
        start,
        end,
        now: db::now_unix(),
        clock: local_clock::secs_of_day,
    }
}

/// Not called by the app since D74: the on-device model couldn't narrate the day-shape facts
/// faithfully, so the recap `get_day` returns is the recap. Kept so a better model can be
/// re-evaluated against the same seam.
///
/// Narrate the day's recap for a `[start_time, end_time]` range with the on-device Foundation
/// Models sidecar, falling back to the deterministic template (D48) on any failure (hard rule
/// 6 / C5). Async + lazy by design (D11): `get_day` already returns the instant template
/// recap, so this never blocks the day load — the UI shows the template immediately, then
/// upgrades the recap card in place when this resolves. Numbers are still computed in Rust;
/// the model only phrases them.
///
/// Cached (D52): each day is narrated once. The cache key is a content fingerprint of the
/// day's facts, so a frozen past day is an instant hit (no spawn, no battery) and a rule
/// reprocess that changes the facts produces a new key and re-narrates exactly once. Today
/// regenerates as its facts grow (settle-on-open; a manual refresh re-runs it). Only real
/// model recaps are cached — never the template fallback.
#[tauri::command]
#[specta::specta]
async fn get_recap(
    db: State<'_, DbState>,
    narrator: State<'_, ai::sidecar::SidecarNarrator>,
    start_time: i64,
    end_time: i64,
) -> Result<rollup::Recap, AppError> {
    // Read + aggregate under the lock, fingerprint the facts, and check the cache — then DROP
    // the lock before the await (a std Mutex guard must never cross the ~seconds model call).
    let (facts, fingerprint, cached) = {
        let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
        let events = db::get_activity_logs(&conn, start_time, end_time)?;
        let (categories, projects) = load_lookup_maps(&conn)?;
        let gaps = day_coverage_gaps(&conn, start_time, end_time)?;
        let facts = rollup::build_recap_facts(
            &events,
            &categories,
            &projects,
            day_frame(start_time, end_time),
            &gaps,
        );
        let fingerprint = rollup::recap_fingerprint(&facts);
        let cached = db::get_cached_recap(&conn, start_time, &fingerprint)?;
        (facts, fingerprint, cached)
    };

    // Hit: the exact same facts were already narrated — return instantly, no model call.
    if let Some((text, generated_by)) = cached {
        return Ok(rollup::Recap { text, generated_by });
    }

    // Miss: narrate off the lock, then cache ONLY a real model recap (never the template — a
    // cold/unavailable model must retry on the next open instead of caching a placeholder).
    let recap = ai::build_recap(narrator.inner(), &facts).await;
    if recap.generated_by == ai::GENERATED_BY_MODEL {
        let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
        db::put_cached_recap(
            &conn,
            start_time,
            &fingerprint,
            &recap.text,
            &recap.generated_by,
        )?;
    }
    Ok(recap)
}

/// One slice per day for the Week and Month views. `day_starts` are local midnights (DST-correct,
/// from the frontend); `range_end` closes the last day.
fn day_slices(
    conn: &Connection,
    day_starts: &[i64],
    range_end: i64,
) -> Result<Vec<rollup::DaySlice>, AppError> {
    let (categories, projects) = load_lookup_maps(conn)?;
    // One lookup for the whole range: a day predating it can't be judged either way.
    let first_coverage = db::first_coverage_start(conn)?;
    let now = db::now_unix();
    let mut days = Vec::with_capacity(day_starts.len());
    for (i, &start) in day_starts.iter().enumerate() {
        let end = day_starts.get(i + 1).copied().unwrap_or(range_end);
        let events = db::get_activity_logs(conn, start, end)?;
        let gaps = db::coverage_gaps(
            &db::get_coverage(conn, start, end, now)?,
            start,
            end,
            now,
            first_coverage,
        );
        days.push(rollup::build_day_slice(
            start,
            &events,
            &categories,
            &projects,
            db::unwatched_secs(&gaps),
            first_coverage.is_some_and(|f| f < end),
        ));
    }
    Ok(days)
}

/// Build the Week view — 7 day-slices (each a mini-dial's runs + totals) plus week-level
/// aggregates (D34, hard rule 6). `day_starts` are the 7 local midnights (DST-correct,
/// computed by the frontend like `get_day`'s bounds); `week_end` is the exclusive end of
/// the last day. Each day's events are read for `[day_start, next_day_start | week_end)`.
#[tauri::command]
#[specta::specta]
fn get_week(
    db: State<DbState>,
    day_starts: Vec<i64>,
    week_end: i64,
) -> Result<rollup::WeekView, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let days = day_slices(&conn, &day_starts, week_end)?;
    Ok(rollup::build_week_view(days))
}

/// Build the Month view — one day-slice per day of the month plus the month's honest facts.
/// `day_starts` are that month's local midnights (DST-correct, computed by the frontend exactly
/// as `get_week`'s are); `month_end` is the exclusive end of the last day.
#[tauri::command]
#[specta::specta]
fn get_month(
    db: State<DbState>,
    day_starts: Vec<i64>,
    month_end: i64,
) -> Result<rollup::MonthView, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let days = day_slices(&conn, &day_starts, month_end)?;
    Ok(rollup::build_month_view(days, month_end, db::now_unix()))
}

/// Build the Year view — one bar per day for 365-odd days.
///
/// Deliberately NOT 365 calls to the day reader: one bounded aggregate scan supplies every day's
/// category totals, and coverage is read once for the whole year and inverted per day. `runs` are
/// not computed at all, because a 24 h dial is unreadable at a year cell's size and drawing one
/// anyway would cost the scan without buying legibility.
#[tauri::command]
#[specta::specta]
fn get_year(
    db: State<DbState>,
    day_starts: Vec<i64>,
    year_end: i64,
) -> Result<rollup::YearView, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let (categories, _projects) = load_lookup_maps(&conn)?;
    let totals = db::get_day_category_totals(&conn, &day_starts, year_end)?;

    let (unwatched, known) = unwatched_by_day(&conn, &day_starts, year_end)?;

    Ok(rollup::build_year_view(
        &day_starts,
        &totals,
        &categories,
        &unwatched,
        &known,
    ))
}

/// For each day: the seconds UsageOS wasn't running, and whether the coverage log reaches it.
fn unwatched_by_day(
    conn: &Connection,
    day_starts: &[i64],
    range_end: i64,
) -> Result<(Vec<i64>, Vec<bool>), AppError> {
    let first_coverage = db::first_coverage_start(conn)?;
    let now = db::now_unix();
    let range_start = day_starts.first().copied().unwrap_or(range_end);
    let spans = db::get_coverage(conn, range_start, range_end, now)?;

    let mut unwatched = Vec::with_capacity(day_starts.len());
    let mut known = Vec::with_capacity(day_starts.len());
    for (i, &start) in day_starts.iter().enumerate() {
        let end = day_starts.get(i + 1).copied().unwrap_or(range_end);
        let gaps = db::coverage_gaps(&spans, start, end, now, first_coverage);
        unwatched.push(db::unwatched_secs(&gaps));
        known.push(first_coverage.is_some_and(|f| f < end));
    }
    Ok((unwatched, known))
}

/// The Wrapped (D80): a year as one ring per day, and the facts about it. `days` are the
/// caller's calendar days, ascending; `year_end` closes the last one. One bounded scan that
/// reads no window title and no page address; every figure is computed in Rust (hard rule 6).
#[tauri::command]
#[specta::specta]
fn get_wrapped(
    db: State<DbState>,
    days: Vec<wrapped::CalendarDay>,
    year_end: i64,
) -> Result<wrapped::WrappedView, AppError> {
    let Some(first) = days.first() else {
        return Ok(wrapped::WrappedView::default());
    };
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let (categories, projects) = load_lookup_maps(&conn)?;
    let rows = db::get_wrapped_rows(&conn, first.start, year_end)?;
    let day_starts: Vec<i64> = days.iter().map(|d| d.start).collect();
    let (unwatched, _known) = unwatched_by_day(&conn, &day_starts, year_end)?;
    Ok(wrapped::build_wrapped(
        &days,
        year_end,
        &rows,
        &categories,
        &projects,
        &unwatched,
        db::now_unix(),
    ))
}

/// Save a picture of one Wrapped scene to the Downloads folder and return its path, for the
/// frontend to show in Finder. The page draws the picture; Rust only checks it is a PNG and
/// chooses the name (see `wrapped::save_picture`). Nothing leaves the machine.
#[tauri::command]
#[specta::specta]
fn save_wrapped_picture(
    app: tauri::AppHandle,
    png: Vec<u8>,
    year: i32,
    scene: String,
) -> Result<String, AppError> {
    let dir = app
        .path()
        .download_dir()
        .map_err(|e| AppError::Save(e.to_string()))?;
    wrapped::save_picture(&dir, &png, year, &scene)
        .map(|path| path.to_string_lossy().into_owned())
        .map_err(|e| AppError::Save(e.to_string()))
}

/// Build the Timeline view — the day's category-runs, each with its inner app-switch
/// segments (D34) — for a `[start_time, end_time]` Unix-second range. Same read-model
/// inputs as `get_day`; numbers in Rust (hard rule 6).
#[tauri::command]
#[specta::specta]
fn get_timeline(
    db: State<DbState>,
    start_time: i64,
    end_time: i64,
) -> Result<rollup::TimelineView, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let events = db::get_activity_logs(&conn, start_time, end_time)?;
    let (categories, projects) = load_lookup_maps(&conn)?;
    let unwatched = db::unwatched_secs(&day_coverage_gaps(&conn, start_time, end_time)?);
    Ok(rollup::build_timeline(
        &events,
        &categories,
        &projects,
        unwatched,
    ))
}

#[tauri::command]
#[specta::specta]
fn get_categories(db: State<DbState>) -> Result<Vec<db::Category>, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let mut categories = db::get_categories(&conn)?;
    for category in &mut categories {
        category.name = locale::current().category_name(category.slug.as_deref(), &category.name);
    }
    Ok(categories)
}

#[tauri::command]
#[specta::specta]
fn create_category(db: State<DbState>, name: String, color: String) -> Result<i64, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::create_category(&conn, &name, &color).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn update_category(
    db: State<DbState>,
    id: i64,
    name: String,
    color: String,
) -> Result<(), AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    // A built-in category shown under its translated name keeps its stored name unless the
    // user actually changed it.
    let lang = locale::current();
    let name = db::get_categories(&conn)?
        .into_iter()
        .find(|c| c.id == id)
        .filter(|c| lang.category_name(c.slug.as_deref(), &c.name) == name)
        .map_or(name, |c| c.name);
    db::update_category(&conn, id, &name, &color).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn delete_category(db: State<DbState>, id: i64) -> Result<(), AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::delete_category(&conn, id).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn get_rules(db: State<DbState>) -> Result<Vec<db::Rule>, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::get_rules(&conn).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn create_rule(
    db: State<DbState>,
    category_id: i64,
    match_field: String,
    pattern: String,
    ignore_title: Option<bool>,
) -> Result<i64, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::create_rule(
        &conn,
        category_id,
        &match_field,
        &pattern,
        ignore_title.unwrap_or(false),
    )
    .map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn delete_rule(db: State<DbState>, id: i64) -> Result<(), AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::delete_rule(&conn, id).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn reprocess_logs(db: State<DbState>) -> Result<(), AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::reprocess_logs(&conn).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn get_watcher_status() -> Result<WatcherStatus, AppError> {
    let errors = capture::get_error_count();
    Ok(WatcherStatus {
        consecutive_errors: errors,
        healthy: errors < 6,
        accessibility: permissions::accessibility_trusted(),
        automation_ok: capture::automation_ok(),
    })
}

#[tauri::command]
#[specta::specta]
fn get_settings(db: State<DbState>) -> Result<Vec<Setting>, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let rows = db::get_all_settings(&conn).map_err(AppError::from)?;
    Ok(rows
        .into_iter()
        .map(|(key, value)| Setting { key, value })
        .collect())
}

#[tauri::command]
#[specta::specta]
fn update_setting(db: State<DbState>, key: String, value: String) -> Result<(), AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::set_setting(&conn, &key, &value).map_err(AppError::from)
}

/// Persist the retention window **and** immediately prune anything older. Distinct from
/// the generic `update_setting` because retention has a side effect (deleting rows) that
/// a plain key/value setter must not carry. `days <= 0` = "keep forever" (a no-op prune).
/// Returns the number of rows deleted so the UI can confirm.
#[tauri::command]
#[specta::specta]
fn set_retention_days(db: State<DbState>, days: i64) -> Result<usize, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::set_setting(&conn, "data_retention_days", &days.to_string())?;
    db::cleanup_old_data(&conn, days).map_err(AppError::from)
}

// --- Exclusions (D8): thin passthroughs over the repository ---

#[tauri::command]
#[specta::specta]
fn get_exclusions(db: State<DbState>) -> Result<Vec<db::Exclusion>, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::get_exclusions(&conn).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn create_exclusion(
    db: State<DbState>,
    match_type: String,
    pattern: String,
    mode: String,
) -> Result<i64, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::create_exclusion(&conn, &match_type, &pattern, &mode).map_err(AppError::from)
}

#[tauri::command]
#[specta::specta]
fn delete_exclusion(db: State<DbState>, id: i64) -> Result<(), AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::delete_exclusion(&conn, id).map_err(AppError::from)
}

// --- Data ownership ---

/// Absolute path to the SQLite file, so the frontend can reveal it in Finder via the
/// `opener` plugin (path resolution lives in Rust — one source of truth).
#[tauri::command]
#[specta::specta]
fn get_database_path(app: tauri::AppHandle) -> Result<String, AppError> {
    db::get_db_path(&app)
        .map(|p| p.to_string_lossy().into_owned())
        .map_err(AppError::Db)
}

/// Export all events as RFC-4180 CSV to a file next to the DB (an app-owned dir that
/// already exists — no new fs scope), returning its absolute path for the frontend to
/// reveal. SQL + the file write stay in Rust (hard rule 4); nothing leaves the machine.
#[tauri::command]
#[specta::specta]
fn export_events_csv(app: tauri::AppHandle, db: State<DbState>) -> Result<String, AppError> {
    let db_path = db::get_db_path(&app).map_err(AppError::Db)?;
    let out = db_path.with_file_name(format!("usageos-export-{}.csv", db::now_unix()));
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let mut file = std::fs::File::create(&out).map_err(|e| AppError::Db(e.to_string()))?;
    db::export_events_csv(&conn, &mut file)?;
    Ok(out.to_string_lossy().into_owned())
}

/// Erase the captured record (events, derived projects/sites, when the app ran), preserving the user's
/// configuration (categories, rules, exclusions, settings). One transaction (see `db`).
#[tauri::command]
#[specta::specta]
fn delete_all_data(db: State<DbState>) -> Result<(), AppError> {
    let mut conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::delete_all_data(&mut conn, db::now_unix()).map_err(AppError::from)
}

/// The installed-app catalog (name + icon data-URI) backing the UI's `AppIcon`. Reads
/// public app bundles and caches 64px PNGs next to the DB (an app-owned dir — no new
/// fs scope, no network; hard rule 1). Read-only; returns an empty list rather than
/// erroring when nothing scans (e.g. on CI Linux), so the UI just shows monograms.
#[tauri::command]
#[specta::specta]
fn list_installed_apps(app: tauri::AppHandle) -> Result<Vec<apps::InstalledApp>, AppError> {
    let db_path = db::get_db_path(&app).map_err(AppError::Db)?;
    let cache_dir = db_path.with_file_name("icon-cache");
    Ok(apps::list_installed(
        &apps::default_search_dirs(),
        &cache_dir,
    ))
}

/// Apps with tracked time that match no rule (they roll up as "Uncategorized"), for the
/// Settings list — all-time, ranked, trivial spans floored (see `db`). Numbers in Rust.
#[tauri::command]
#[specta::specta]
fn get_uncategorized_apps(db: State<DbState>) -> Result<Vec<db::UncategorizedApp>, AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::get_uncategorized_apps(&conn).map_err(AppError::from)
}

// --- Projects from AI tools (D79) ---

/// One AI coding tool, as Settings shows it.
#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct AgentTool {
    pub tool: agentlog::Tool,
    /// Its log folder exists on this Mac.
    pub found: bool,
    /// False when the folder is there but can't be read.
    pub readable: bool,
    pub sessions: u32,
    /// When its oldest session began (Unix seconds). `None` while the tool is off.
    pub since: Option<i64>,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct AgentProjects {
    pub tools: Vec<AgentTool>,
    /// Days that have had time filled in from a log, and how much time in all.
    pub filled_days: i64,
    pub filled_secs: i64,
}

fn home_dir(app: &tauri::AppHandle) -> Result<std::path::PathBuf, AppError> {
    app.path()
        .home_dir()
        .map_err(|e| AppError::AgentLog(e.to_string()))
}

fn agent_tool_enabled(conn: &Connection, tool: agentlog::Tool) -> Result<bool, rusqlite::Error> {
    Ok(db::get_setting(conn, tool.setting())?.as_deref() == Some("1"))
}

fn agent_projects(db: &DbState, home: &std::path::Path) -> Result<AgentProjects, AppError> {
    let mut enabled = Vec::with_capacity(agentlog::Tool::ALL.len());
    {
        let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
        for tool in agentlog::Tool::ALL {
            enabled.push(agent_tool_enabled(&conn, tool)?);
        }
    }
    // The disk work happens with the lock released.
    let mut tools = Vec::with_capacity(enabled.len());
    for (tool, enabled) in agentlog::Tool::ALL.into_iter().zip(enabled) {
        let logs = agentlog::FsLogs::new(tool, home);
        let found = logs.found();
        let count = found.then(|| logs.session_count().ok()).flatten();
        // Until the person turns a tool on, its logs are counted but never opened.
        let since = (enabled && count.is_some()).then(|| logs.since()).flatten();
        tools.push(AgentTool {
            tool,
            found,
            readable: count.is_some(),
            sessions: count.unwrap_or(0),
            since,
            enabled,
        });
    }
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    let filled = db::filled_totals(&conn)?;
    Ok(AgentProjects {
        tools,
        filled_days: filled.days,
        filled_secs: filled.secs,
    })
}

/// Fill in projects from every tool the person has turned on, for time that ended after
/// `ended_after`. `None` when no tool is on, so nothing was looked at.
fn run_agent_fill(
    db: &DbState,
    home: &std::path::Path,
    ended_after: i64,
) -> Result<Option<agentlog::Filled>, AppError> {
    let mut logs = Vec::new();
    {
        let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
        for tool in agentlog::Tool::ALL {
            if agent_tool_enabled(&conn, tool)? {
                logs.push(agentlog::FsLogs::new(tool, home));
            }
        }
    }
    if logs.is_empty() {
        return Ok(None);
    }
    let sources: Vec<&dyn agentlog::LogSource> =
        logs.iter().map(|l| l as &dyn agentlog::LogSource).collect();
    Ok(Some(agentlog::fill(
        db,
        &sources,
        ended_after,
        db::now_unix(),
    )?))
}

/// Which AI tools are on this Mac, which are turned on, and how much has been filled in.
#[tauri::command]
#[specta::specta]
async fn get_agent_projects(
    app: tauri::AppHandle,
    db: State<'_, DbState>,
) -> Result<AgentProjects, AppError> {
    let home = home_dir(&app)?;
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || agent_projects(&db, &home))
        .await
        .map_err(|e| AppError::AgentLog(e.to_string()))?
}

#[tauri::command]
#[specta::specta]
fn set_agent_tool_enabled(
    db: State<DbState>,
    tool: agentlog::Tool,
    enabled: bool,
) -> Result<(), AppError> {
    let conn = db.lock().map_err(|_| AppError::LockPoisoned)?;
    db::set_setting(&conn, tool.setting(), if enabled { "1" } else { "0" }).map_err(AppError::from)
}

/// "Fill in past days": match every recorded day against the logs, not just recent ones.
/// Reading years of logs takes a while, so it runs off the async executor.
#[tauri::command]
#[specta::specta]
async fn fill_in_agent_projects(
    app: tauri::AppHandle,
    db: State<'_, DbState>,
) -> Result<AgentProjects, AppError> {
    let home = home_dir(&app)?;
    let db = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        run_agent_fill(&db, &home, 0)?;
        agent_projects(&db, &home)
    })
    .await
    .map_err(|e| AppError::AgentLog(e.to_string()))?
}

/// Snapshot the two macOS capture permissions (Accessibility + Automation) for onboarding +
/// Settings. Non-macOS builds report accessibility=true / automation=NotApplicable.
#[tauri::command]
#[specta::specta]
fn get_permissions() -> Result<permissions::Permissions, AppError> {
    Ok(permissions::status())
}

/// Prompt for Accessibility and open its System Settings → Privacy pane.
#[tauri::command]
#[specta::specta]
fn request_accessibility() -> Result<(), AppError> {
    permissions::request_accessibility();
    Ok(())
}

/// Trigger the Automation consent prompt for running browsers and open its Privacy pane. Returns
/// whether a browser was running to prompt, so the UI can guide the "open a browser first" case.
#[tauri::command]
#[specta::specta]
fn request_automation() -> Result<permissions::AutomationRequest, AppError> {
    Ok(permissions::request_automation())
}

/// Open a specific System Settings → Privacy pane (Accessibility or Automation).
#[tauri::command]
#[specta::specta]
fn open_settings_pane(pane: permissions::SettingsPane) -> Result<(), AppError> {
    permissions::open_settings(pane);
    Ok(())
}

/// Show + focus the main window, hiding the glance popover (its "Open UsageOS" affordance).
#[tauri::command]
#[specta::specta]
fn show_main_window(app: AppHandle) -> Result<(), AppError> {
    show_main(&app);
    if let Some(glance) = app.get_webview_window("glance") {
        let _ = glance.hide();
    }
    Ok(())
}

/// Quit UsageOS entirely (stops background tracking) — the glance popover's "Quit".
#[tauri::command]
#[specta::specta]
fn quit_app(app: AppHandle) -> Result<(), AppError> {
    app.exit(0);
    Ok(())
}

/// Whether UsageOS starts at login. Reads the SMAppService registration itself — the system is
/// the single source of truth, there is no settings row to drift (D68/D69).
#[tauri::command]
#[specta::specta]
fn get_launch_at_login() -> Result<bool, AppError> {
    Ok(login_item::is_enabled())
}

/// Register / unregister the start-at-login agent (the Settings + onboarding toggle).
#[tauri::command]
#[specta::specta]
fn set_launch_at_login(enabled: bool) -> Result<(), AppError> {
    login_item::set_enabled(enabled).map_err(AppError::Autostart)
}

// ── Menubar tray + glance popover ─────────────────────────────────────────────

/// Show + focus the main window (tray "Open" + the glance "Open UsageOS").
fn show_main(app: &AppHandle) {
    // Regular first, then show — the other way round the window can appear without focus.
    set_dock_visible(app, true);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Regular = Dock icon + Cmd-Tab while the dashboard is open; Accessory = menu-bar only (D68).
/// Best-effort: a policy that fails to apply leaves the Dock icon, nothing worse.
#[cfg_attr(not(target_os = "macos"), allow(unused_variables))]
fn set_dock_visible(app: &AppHandle, visible: bool) {
    #[cfg(target_os = "macos")]
    {
        let policy = if visible {
            tauri::ActivationPolicy::Regular
        } else {
            tauri::ActivationPolicy::Accessory
        };
        if let Err(e) = app.set_activation_policy(policy) {
            eprintln!("[Dock] failed to set activation policy: {e}");
        }
    }
}

/// Place the glance popover centred under the tray icon. Coordinates are physical; the tray
/// `rect` is the icon's frame in the menubar. (Multi-display placement is verified on-device.)
fn position_glance(window: &WebviewWindow, rect: &Rect) {
    let scale = window.scale_factor().unwrap_or(1.0);
    let (tray_x, tray_y) = match rect.position {
        Position::Physical(p) => (f64::from(p.x), f64::from(p.y)),
        Position::Logical(p) => (p.x * scale, p.y * scale),
    };
    let (tray_w, tray_h) = match rect.size {
        Size::Physical(s) => (f64::from(s.width), f64::from(s.height)),
        Size::Logical(s) => (s.width * scale, s.height * scale),
    };
    let win_w = window
        .outer_size()
        .map(|s| f64::from(s.width))
        .unwrap_or(336.0 * scale);
    // Centre under the tray icon, in the tray rect's own coordinate space — which is already on
    // the correct display. (An earlier `monitor_from_point` clamp mis-resolved the display and
    // threw the popover onto the wrong screen; the raw tray coords are authoritative.)
    let x = tray_x + tray_w / 2.0 - win_w / 2.0;
    let y = tray_y + tray_h;
    let _ = window.set_position(PhysicalPosition::new(x as i32, y as i32));
}

/// When the glance last auto-hid on focus loss — used to debounce a tray click that lands in the
/// same instant (the click can deliver the panel's focus-loss before the tray handler runs).
static LAST_GLANCE_HIDE: Mutex<Option<Instant>> = Mutex::new(None);

fn note_glance_hidden() {
    if let Ok(mut t) = LAST_GLANCE_HIDE.lock() {
        *t = Some(Instant::now());
    }
}

/// True if the glance auto-hid within the last ~200ms — i.e. this tray click is the same one that
/// dismissed it, so re-showing would immediately re-open it.
fn glance_just_auto_hidden() -> bool {
    LAST_GLANCE_HIDE
        .lock()
        .ok()
        .and_then(|t| *t)
        .is_some_and(|t| t.elapsed() < Duration::from_millis(200))
}

/// Left-click the tray icon: toggle the glance popover (created lazily, hidden on focus loss).
fn toggle_glance(app: &AppHandle, rect: Rect) {
    if let Some(window) = app.get_webview_window("glance") {
        if window.is_visible().unwrap_or(false) {
            let _ = window.hide();
        } else if !glance_just_auto_hidden() {
            position_glance(&window, &rect);
            let _ = window.show();
        }
        return;
    }
    match WebviewWindowBuilder::new(app, "glance", WebviewUrl::App("index.html#/glance".into()))
        .decorations(false)
        .resizable(false)
        .skip_taskbar(true)
        // Transparent window: the visible chrome is the solid themed CSS card (Glance.tsx); the
        // window's level/rounding/float-over-fullscreen are owned by the NSPanel reclass (D56).
        .transparent(true)
        .visible(false)
        .inner_size(336.0, 488.0)
        .build()
    {
        Ok(window) => {
            // Reclass to a non-activating NSPanel so it floats over full-screen Spaces without
            // activating the app (D56). Never `set_focus()` — that would activate UsageOS.
            // The rounded shell is a solid themed CSS card (not a system frost — it must follow the
            // app's own paper/warm/black theme, not macOS light/dark); the transparent window shows
            // the desktop in the corners and the NSPanel draws the native shadow.
            #[cfg(target_os = "macos")]
            glance_panel::configure(&window);
            position_glance(&window, &rect);
            let _ = window.show();
            let handle = window.clone();
            window.on_window_event(move |event| {
                // Dismiss on click-away. A non-activating panel may resolve focus differently; if
                // this is unreliable on-device, fall back to an AppKit outside-click monitor.
                if let WindowEvent::Focused(false) = event {
                    let _ = handle.hide();
                    note_glance_hidden();
                }
            });
        }
        Err(e) => eprintln!("[Tray] failed to open the glance popover: {e}"),
    }
}

/// The tray's right-click menu. When capture is degraded a "Fix recording…" item leads —
/// for a menu-bar app whose window is normally closed, this menu IS the surface where a
/// broken permission gets seen and repaired (D71).
fn build_tray_menu(
    app: &AppHandle,
    degraded: bool,
) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    let text = locale::current().text();
    let mut builder = MenuBuilder::new(app);
    if degraded {
        let fix = MenuItemBuilder::with_id("fix-permissions", text.tray_fix).build(app)?;
        builder = builder.item(&fix).separator();
    }
    let open = MenuItemBuilder::with_id("open", text.tray_open).build(app)?;
    let quit = MenuItemBuilder::with_id("quit", text.tray_quit).build(app)?;
    builder.items(&[&open, &quit]).build()
}

/// Build the menubar tray: left-click toggles the glance popover; right-click shows a small
/// menu (Open / Quit, plus a fix item when capture is degraded). The app keeps running +
/// tracking when the main window is closed — it exits only via Quit.
fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let menu = build_tray_menu(app, false)?;

    let builder = TrayIconBuilder::with_id("main-tray")
        .tooltip("UsageOS")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .icon_as_template(true)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_main(app),
            "quit" => app.exit(0),
            // Deep-link straight to the broken pane; if both are broken, Accessibility first —
            // it's the bigger loss (titles for every app vs URLs for browsers).
            "fix-permissions" => {
                if !permissions::accessibility_trusted() {
                    permissions::open_settings(permissions::SettingsPane::Accessibility);
                } else {
                    permissions::open_settings(permissions::SettingsPane::Automation);
                }
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                rect,
                ..
            } = event
            {
                toggle_glance(tray.app_handle(), rect);
            }
        });
    // The tray wears the mono Contexts mark with a now-triangle at the current hour (a template
    // image, so macOS tints it for the light/dark menu bar). Falls back to the app icon if a frame
    // can't be decoded.
    let builder = if let Some(icon) = tray_icon::current() {
        builder.icon(icon)
    } else if let Some(icon) = app.default_window_icon().cloned() {
        builder.icon(icon)
    } else {
        builder
    };
    builder.build(app)?;
    spawn_tray_updater(app.clone());
    Ok(())
}

/// Keep the tray's now-triangle pointing at the right hour, and run the capture-health check
/// (D71) on the same slow cadence. A background thread that wakes every 10 minutes (negligible —
/// no busy timer, honours the idle-CPU discipline); the first health pass runs ~30s after launch
/// so a permission lost across an update is visible within a minute of login, not after the
/// first long tick. The tray outlives the main window, so this runs for the life of the process.
fn spawn_tray_updater(app: AppHandle) {
    let _ = std::thread::Builder::new()
        .name("tray-now-hand".into())
        .spawn(move || {
            let mut last = tray_icon::local_hour();
            std::thread::sleep(Duration::from_secs(30));
            check_capture_health(&app);
            loop {
                std::thread::sleep(Duration::from_secs(600));
                check_capture_health(&app);
                let hour = tray_icon::local_hour();
                if hour == last {
                    continue;
                }
                last = hour;
                if let (Some(tray), Some(icon)) =
                    (app.tray_by_id("main-tray"), tray_icon::frame(hour))
                {
                    let _ = tray.set_icon(Some(icon));
                    let _ = tray.set_icon_as_template(true);
                }
            }
        });
}

// ── Capture-permission health monitor (D71) ──────────────────────────────────
//
// macOS revokes both grants this app depends on behind its back: Accessibility dies when the
// app bundle is replaced by an update (checkbox still LOOKS on), Automation dies when the
// target browser updates and relaunches. Both failures are silent at the capture layer, and
// this is a menu-bar app nobody opens — so weeks of apps-only recording went unnoticed (the
// author's own data: window titles empty for 29 days). The monitor compares the current truth
// against the last-seen state in `settings` and surfaces a loss where it can be seen.

/// Settings keys remembering the last-seen permission state ("1"/"0"). Their absence means
/// "never checked" — a pre-existing broken state at first run degrades quietly rather than
/// alerting about a loss we never witnessed.
const HEALTH_AX_KEY: &str = "capture_ax_ok";
const HEALTH_AUTO_KEY: &str = "capture_auto_ok";
/// Set once the regression notification fired; cleared on recovery so a future loss can
/// notify again. One notification per episode — an alert, not a nag.
const HEALTH_ALERTED_KEY: &str = "capture_alerted";

fn health_flag(conn: &rusqlite::Connection, key: &str) -> Option<bool> {
    db::get_setting(conn, key).ok().flatten().map(|v| v == "1")
}

/// One health pass: read the truth, diff against last-seen, persist, then apply the tray
/// affordance (tooltip + fix menu item) and — only on a witnessed regression — notify once.
fn check_capture_health(app: &AppHandle) {
    let ax_ok = permissions::accessibility_trusted();
    let auto_ok = capture::automation_ok();

    let Some(db_state) = app.try_state::<DbState>() else {
        return;
    };
    let (check, notify) = {
        let Ok(conn) = db_state.lock() else { return };
        let check = capture::evaluate_health(
            health_flag(&conn, HEALTH_AX_KEY),
            ax_ok,
            health_flag(&conn, HEALTH_AUTO_KEY),
            auto_ok,
        );
        let _ = db::set_setting(&conn, HEALTH_AX_KEY, if ax_ok { "1" } else { "0" });
        let _ = db::set_setting(&conn, HEALTH_AUTO_KEY, if auto_ok { "1" } else { "0" });
        let alerted = health_flag(&conn, HEALTH_ALERTED_KEY).unwrap_or(false);
        let notify = check.regressed && !alerted;
        if notify {
            let _ = db::set_setting(&conn, HEALTH_ALERTED_KEY, "1");
        } else if !check.degraded && alerted {
            let _ = db::set_setting(&conn, HEALTH_ALERTED_KEY, "0");
        }
        (check, notify)
    };

    // Menus (and notifications, to be safe) belong on the main thread.
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        apply_tray_health(&handle, check.degraded);
        if notify {
            notify_permission_lost(&handle);
        }
    });
}

/// Reflect health in the tray: a degraded tooltip + the "Fix recording permissions…" menu item.
/// Rebuilt every pass (cheap at this cadence, and stateless beats tracking a dirty flag).
fn apply_tray_health(app: &AppHandle, degraded: bool) {
    let Some(tray) = app.tray_by_id("main-tray") else {
        return;
    };
    let tooltip = if degraded {
        locale::current().text().tray_degraded_tooltip
    } else {
        "UsageOS"
    };
    let _ = tray.set_tooltip(Some(tooltip));
    if let Ok(menu) = build_tray_menu(app, degraded) {
        let _ = tray.set_menu(Some(menu));
    }
}

/// The one-time "macOS took a permission away" notification. Best-effort — if notifications
/// are declined the tray affordance still stands.
fn notify_permission_lost(app: &AppHandle) {
    use tauri_plugin_notification::NotificationExt;
    let text = locale::current().text();
    let _ = app
        .notification()
        .builder()
        .title(text.permission_lost_title)
        .body(text.permission_lost_body)
        .show();
}

/// Relaunch the app. Used after the updater downloads + installs a new version so the freshly
/// installed binary takes over. Diverges (`restart` replaces the process), so nothing runs after.
#[tauri::command]
#[specta::specta]
fn restart_app(app: tauri::AppHandle) {
    // `restart` re-execs with the original argv. In a login-launched session that argv has
    // `--hidden`, and the post-update app would come back invisible mid-install — the env var
    // (inherited by the child) tells the setup hook to show the window regardless.
    std::env::set_var("USAGEOS_SHOW_AFTER_RESTART", "1");
    app.restart();
}

/// The single source of command registration. Both the runtime invoke handler and the generated
/// TS bindings come from this Builder, so they cannot disagree (hard rule 2). Events stay empty
/// until issue #211 is de-risked (commands-only).
fn make_builder() -> Builder<tauri::Wry> {
    Builder::<tauri::Wry>::new().commands(collect_commands![
        get_activity_stats,
        get_day,
        get_recap,
        get_week,
        get_month,
        get_year,
        get_wrapped,
        save_wrapped_picture,
        get_timeline,
        get_categories,
        create_category,
        update_category,
        delete_category,
        get_rules,
        create_rule,
        delete_rule,
        reprocess_logs,
        get_exclusions,
        create_exclusion,
        delete_exclusion,
        get_watcher_status,
        get_settings,
        update_setting,
        set_retention_days,
        get_database_path,
        export_events_csv,
        delete_all_data,
        list_installed_apps,
        get_uncategorized_apps,
        get_agent_projects,
        set_agent_tool_enabled,
        fill_in_agent_projects,
        get_permissions,
        request_accessibility,
        request_automation,
        open_settings_pane,
        show_main_window,
        quit_app,
        restart_app,
        get_launch_at_login,
        set_launch_at_login,
    ])
}

/// Set once the menubar tray is built. The main-window close handler reads it to decide whether
/// hiding-on-close is safe (a reachable tray to reopen) or it should fall back to a normal close.
static TRAY_READY: AtomicBool = AtomicBool::new(false);

/// This run's `watch_coverage` row, so the exit handler can close it. 0 = none (the session could
/// not be opened); the process then simply records no coverage rather than a wrong one.
static LIVE_SESSION: AtomicI64 = AtomicI64::new(0);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // launchd owns any process it spawns for the login-item agent — unregistering the agent
    // (the Settings toggle) kills that process, i.e. the app the user is sitting in. So an
    // agent launch is a trampoline: respawn detached from the job and exit immediately (D69).
    if std::env::var_os("USAGEOS_AGENT_LAUNCH").is_some()
        && std::env::var_os("USAGEOS_DETACHED").is_none()
    {
        login_item::respawn_detached();
        return;
    }

    // One long-running instance: the lock is held for the app's lifetime and released by the
    // OS on exit. A `--hidden` launch that can't take it has nothing to do — the agent fired
    // while UsageOS was already running (launchd starts it at registration time, and a login
    // can race macOS's window restore). The updater's relaunch overlaps its exiting
    // predecessor, so it briefly retries instead (USAGEOS_SHOW_AFTER_RESTART — restart_app).
    let mut lock_held = login_item::try_acquire_instance_lock();
    if !lock_held && std::env::var_os("USAGEOS_SHOW_AFTER_RESTART").is_some() {
        for _ in 0..50 {
            std::thread::sleep(Duration::from_millis(100));
            lock_held = login_item::try_acquire_instance_lock();
            if lock_held {
                break;
            }
        }
    }
    if std::env::args_os().any(|a| a == "--hidden") && !lock_held {
        return;
    }

    let builder = make_builder();

    let result = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // The recap sidecar (D49 chunk C) is spawned via the shell plugin; the capability is
        // scoped to exactly the one named sidecar (capabilities/default.json).
        .plugin(tauri_plugin_shell::init())
        // Opt-in auto-update (D61/D67): the plugin only exposes check/download/install — the
        // actual check is gated in the frontend behind the `auto_update_enabled` setting, so no
        // network happens unless the user turned it on. Updates are ed25519-signed (pubkey in
        // tauri.conf.json); a tampered or unsigned update can't install.
        .plugin(tauri_plugin_updater::Builder::new().build())
        // Local notifications only (the capture-health regression alert, D71) — no network.
        .plugin(tauri_plugin_notification::init())
        // Tells every window the app's language before its scripts run (src/locales/index.ts).
        .plugin(
            tauri::plugin::Builder::<tauri::Wry>::new("language")
                .js_init_script(format!(
                    "window.__USAGEOS_LANG__ = \"{}\";",
                    locale::current().tag()
                ))
                .build(),
        )
        .invoke_handler(builder.invoke_handler())
        .on_window_event(|window, event| {
            // Closing the main window HIDES it (tracking keeps running in the background); the
            // app exits only via the tray "Quit". Other windows (the glance popover) close
            // normally — its focus-loss handler hides it. Only swallow the close once the tray
            // exists to bring the window back — otherwise a tray-setup failure would strand the
            // app with its only window hidden and no Open/Quit path.
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    if TRAY_READY.load(Ordering::Relaxed) {
                        api.prevent_close();
                        let _ = window.hide();
                        // No window left → drop the Dock icon too; the tray is the way back (D68).
                        set_dock_visible(window.app_handle(), false);
                    }
                }
            }
        })
        .setup(|app| {
            // The main window is `visible: false` in tauri.conf.json so a `--hidden` launch
            // (the start-at-login LaunchAgent) never flashes it: login starts straight into
            // menu-bar mode, a normal launch shows the window as before (D68). The env-var
            // override covers an update installed in a login-launched session — see restart_app.
            if std::env::args_os().any(|a| a == "--hidden")
                && std::env::var_os("USAGEOS_SHOW_AFTER_RESTART").is_none()
            {
                set_dock_visible(app.handle(), false);
            } else {
                show_main(app.handle());
            }

            let db_path = db::get_db_path(app.handle())?;

            let db_conn = db::init_database(&db_path)?;

            // Run data retention cleanup before starting the watcher.
            // A poisoned lock here is non-fatal: skip cleanup and continue startup.
            match db_conn.lock() {
                Ok(conn) => {
                    if let Ok(Some(days_str)) = db::get_setting(&conn, "data_retention_days") {
                        if let Ok(days) = days_str.parse::<i64>() {
                            match db::cleanup_old_data(&conn, days) {
                                Ok(deleted) if deleted > 0 => {
                                    println!("[Startup] Cleaned up {} old activity logs", deleted);
                                }
                                Err(e) => eprintln!("[Startup] Cleanup failed: {}", e),
                                _ => {}
                            }
                        }
                    }
                }
                Err(e) => eprintln!("[Startup] Skipping cleanup, db lock poisoned: {}", e),
            }

            app.manage(db_conn.clone());

            // Recap narrator: the FM sidecar behind `ai::Narrator`, managed for `get_recap`. The
            // app doesn't call it (D74: the recap is written from the facts), so it is not
            // prewarmed either — the model stays asleep unless something asks for it.
            app.manage(ai::sidecar::SidecarNarrator::new(app.handle().clone()));

            // Claim this run in the coverage log before capture starts, and close out any session
            // a previous process left open — it died without saying so, so its last heartbeat is
            // the most it can honestly claim. Everything between that and now was unwatched (D72).
            let session_id = match db_conn.lock() {
                Ok(conn) => {
                    match db::open_session(&conn, db::now_unix(), env!("CARGO_PKG_VERSION")) {
                        Ok(id) => {
                            match db::reconcile_open_sessions(&conn, id) {
                                Ok(n) if n > 0 => {
                                    println!("[Coverage] closed {} session(s) left open by a previous run", n)
                                }
                                Err(e) => eprintln!("[Coverage] reconcile failed: {}", e),
                                _ => {}
                            }
                            Some(id)
                        }
                        Err(e) => {
                            eprintln!("[Coverage] could not open a session: {}", e);
                            None
                        }
                    }
                }
                Err(e) => {
                    eprintln!("[Coverage] skipping, db lock poisoned: {}", e);
                    None
                }
            };
            if let Some(id) = session_id {
                LIVE_SESSION.store(id, Ordering::Relaxed);
            }

            // The source registers on this (main) thread — the macOS impl attaches to the main
            // CFRunLoop (D29) — while the consumer (the sole DB writer) drains on a dedicated
            // thread, since SQLite + git-shell enrichment block and must stay off the executor.
            let (tx, rx) = std::sync::mpsc::channel();
            capture::default_source().start(tx);
            // Projects from AI tools (D79): keep recent days filled in while a tool is on.
            // Does nothing, and reads nothing, until the person turns one on in Settings.
            if let Ok(home) = app.path().home_dir() {
                let db = db_conn.clone();
                std::thread::spawn(move || {
                    // Each pass starts an hour before the last one began: a row is only settled
                    // once the matching window has passed, so the overlap re-checks the newest.
                    // With nothing left to match, a pass is one small query and no log reading.
                    let mut done = db::now_unix() - 2 * 86_400;
                    loop {
                        std::thread::sleep(Duration::from_secs(10 * 60));
                        let started = db::now_unix();
                        match run_agent_fill(&db, &home, done) {
                            Ok(Some(_)) => done = started - 3_600,
                            Ok(None) => {}
                            Err(e) => eprintln!("[AgentLog] {e}"),
                        }
                    }
                });
            }
            std::thread::spawn(move || capture::consume(db_conn, rx, session_id));

            // Menubar tray + glance popover. Non-fatal: a tray failure shouldn't block launch —
            // but the main window keeps normal close-to-quit behavior until the tray is up (see
            // the close handler), so we never strand it behind a missing tray.
            match setup_tray(app.handle()) {
                Ok(()) => TRAY_READY.store(true, Ordering::Relaxed),
                Err(e) => eprintln!("[Startup] Tray setup failed: {}", e),
            }

            // Pre-0.1.2 installs registered start-at-login as a bare ~/Library/LaunchAgents
            // plist (attributed to the certificate, not the app) — move them onto the bundled
            // SMAppService agent (D69).
            login_item::migrate_legacy();
            Ok(())
        })
        .build(tauri::generate_context!());

    match result {
        Ok(app) => app.run(|app_handle, event| {
            // While the window is closed there is no Dock icon, so re-opening the app from
            // Finder/Spotlight is the natural "bring it back" gesture — macOS activates this
            // process and fires Reopen instead of launching a second instance.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                show_main(app_handle);
            }
            // A clean exit — ⌘Q, the tray Quit, the glance Quit, or a system shutdown — closes
            // this run's coverage row at the real time. Without it the row would be reconciled
            // at its last heartbeat and we'd report up to a minute of blindness that never was.
            // A SIGKILL never reaches here, which is exactly what the watermark is for.
            if let tauri::RunEvent::Exit = event {
                let id = LIVE_SESSION.swap(0, Ordering::Relaxed);
                if id != 0 {
                    if let Some(db) = app_handle.try_state::<db::DbConnection>() {
                        match db.lock() {
                            Ok(conn) => {
                                if let Err(e) = db::close_session(&conn, id, db::now_unix()) {
                                    eprintln!("[Coverage] could not close the session: {}", e);
                                }
                            }
                            Err(e) => eprintln!("[Coverage] db lock poisoned at exit: {}", e),
                        }
                    }
                }
            }
        }),
        Err(e) => {
            eprintln!("[Fatal] Error while running tauri application: {}", e);
            std::process::exit(1);
        }
    }
}

/// Codegen for the IPC bindings. Test-only, so the `expect()` doesn't violate hard rule 3.
/// The CI freshness gate regenerates this and fails if the committed `src/bindings.ts` drifts.
#[cfg(test)]
mod export_bindings {
    use specta_typescript::{BigIntExportBehavior, Typescript};

    #[test]
    fn export_bindings() {
        super::make_builder()
            .export(
                Typescript::new()
                    .bigint(BigIntExportBehavior::Number)
                    // @ts-nocheck: generated boilerplate trips strict `noUnusedLocals`; it's
                    // generated, not authored, so the freshness gate is its check, not the linter.
                    .header(
                        "// @ts-nocheck\n// @generated by tauri-specta — DO NOT EDIT. Run `cargo test export_bindings`.\n",
                    ),
                "../src/bindings.ts",
            )
            .expect("failed to export IPC bindings");
    }
}
