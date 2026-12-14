//! Projects from AI tools (D79). Time in an AI app or a terminal has no project, because the
//! window only says "Claude". Claude Code and Codex already keep session logs on the Mac, so
//! this reads two facts from them — when the person sent a message, and which folder that
//! session ran in — and gives nearby project-less time that folder's project.
//!
//! Those logs are full transcripts. The reader deserializes only the top-level fields named in
//! [`ClaudeLine`] / [`CodexLine`]; everything else on a line is skipped by the parser, and
//! nothing but a `(time, folder)` pair ever leaves [`LogSource::pings`].

pub mod matcher;

use std::collections::{HashMap, HashSet};
use std::fs::{self, File};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::de::IgnoredAny;
use serde::{Deserialize, Serialize};

use crate::db::{self, DbConnection};
use crate::enrich;
use matcher::{ProjectPing, WINDOW_SECS};

/// Apps whose own window can't name a project: AI apps, and terminals (matched by the name
/// capture stores, since rows don't keep a bundle id).
const AGENT_APPS: &[&str] = &[
    "Claude",
    "ChatGPT",
    "Codex",
    "Terminal",
    "iTerm2",
    "Ghostty",
    "Warp",
    "kitty",
    "Alacritty",
    "WezTerm",
    "cmux",
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, specta::Type)]
#[serde(rename_all = "kebab-case")]
pub enum Tool {
    ClaudeCode,
    Codex,
}

impl Tool {
    pub const ALL: [Tool; 2] = [Tool::ClaudeCode, Tool::Codex];

    /// Stored in `activity_logs.project_source`.
    pub fn key(self) -> &'static str {
        match self {
            Tool::ClaudeCode => "claude-code",
            Tool::Codex => "codex",
        }
    }

    /// The `settings` key holding "1" when the person has turned this tool on.
    pub fn setting(self) -> &'static str {
        match self {
            Tool::ClaudeCode => "agent_log_claude_code",
            Tool::Codex => "agent_log_codex",
        }
    }

    fn log_dir(self, home: &Path) -> PathBuf {
        match self {
            Tool::ClaudeCode => home.join(".claude").join("projects"),
            Tool::Codex => home.join(".codex").join("sessions"),
        }
    }

    /// How many folders down a session's log sits: `projects/<folder>/<session>.jsonl`, and
    /// `sessions/<year>/<month>/<day>/<session>.jsonl`. Claude Code keeps its sub-agents' logs
    /// deeper than that; nothing in them was typed by the person, so they are never opened.
    fn log_depth(self) -> u8 {
        match self {
            Tool::ClaudeCode => 1,
            Tool::Codex => 3,
        }
    }
}

/// The only thing read out of a log: a message was sent at `at`, in a session run from `folder`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Ping {
    pub at: i64,
    pub folder: String,
}

#[derive(Debug, thiserror::Error)]
#[error("can't read the session logs")]
pub struct Unreadable;

/// One tool's logs. A trait so the rest of the feature is testable without real logs.
pub trait LogSource {
    fn tool(&self) -> Tool;
    /// Every message sent at or after `since`.
    fn pings(&self, since: i64) -> Result<Vec<Ping>, Unreadable>;
}

/// The real logs, under the home folder.
pub struct FsLogs {
    tool: Tool,
    dir: PathBuf,
}

impl FsLogs {
    pub fn new(tool: Tool, home: &Path) -> Self {
        Self {
            tool,
            dir: tool.log_dir(home),
        }
    }

    fn files(&self) -> Result<Vec<PathBuf>, Unreadable> {
        let mut out = Vec::new();
        collect_jsonl(&self.dir, self.tool.log_depth(), &mut out)?;
        Ok(out)
    }

    /// The tool has a log folder on this Mac.
    pub fn found(&self) -> bool {
        self.dir.is_dir()
    }

    /// How many sessions there are. Lists the folder; opens no log.
    pub fn session_count(&self) -> Result<u32, Unreadable> {
        Ok(u32::try_from(self.files()?.len()).unwrap_or(u32::MAX))
    }

    /// When the oldest session began. This opens every log, so it is only for a tool the
    /// person has turned on.
    pub fn since(&self) -> Option<i64> {
        let files = self.files().ok()?;
        files.iter().filter_map(|f| first_timestamp(f)).min()
    }
}

impl LogSource for FsLogs {
    fn tool(&self) -> Tool {
        self.tool
    }

    fn pings(&self, since: i64) -> Result<Vec<Ping>, Unreadable> {
        let mut out = Vec::new();
        for file in self.files()? {
            // A file last written before `since` can hold nothing newer.
            if modified(&file).is_some_and(|m| m < since) {
                continue;
            }
            // One unreadable session doesn't make the tool unreadable.
            let _ = match self.tool {
                Tool::ClaudeCode => read_claude(&file, since, &mut out),
                Tool::Codex => read_codex(&file, since, &mut out),
            };
        }
        Ok(out)
    }
}

fn collect_jsonl(dir: &Path, depth: u8, out: &mut Vec<PathBuf>) -> Result<(), Unreadable> {
    for entry in fs::read_dir(dir).map_err(|_| Unreadable)? {
        let path = entry.map_err(|_| Unreadable)?.path();
        if path.is_dir() {
            if depth > 0 {
                // A folder that vanished or is locked mid-walk is skipped, not fatal.
                let _ = collect_jsonl(&path, depth - 1, out);
            }
        } else if path.extension().is_some_and(|e| e == "jsonl") {
            out.push(path);
        }
    }
    Ok(())
}

fn modified(path: &Path) -> Option<i64> {
    let secs = fs::metadata(path)
        .ok()?
        .modified()
        .ok()?
        .duration_since(UNIX_EPOCH)
        .ok()?
        .as_secs();
    i64::try_from(secs).ok()
}

/// A Claude Code log line: these fields and no others. `message` is never named, so the parser
/// skips it without building it.
#[derive(Deserialize)]
struct ClaudeLine {
    #[serde(rename = "type")]
    kind: Option<String>,
    timestamp: Option<String>,
    cwd: Option<String>,
    #[serde(rename = "isSidechain")]
    sidechain: Option<bool>,
    #[serde(rename = "isMeta")]
    meta: Option<bool>,
    #[serde(rename = "isCompactSummary")]
    compact: Option<bool>,
    /// Present on a tool's output coming back, which is also logged as a "user" line.
    #[serde(rename = "toolUseResult")]
    tool_result: Option<IgnoredAny>,
    /// Who the line came from. A background task finishing is logged as a "user" line too,
    /// with a kind other than "human". Older logs have no origin at all.
    origin: Option<Origin>,
}

#[derive(Deserialize)]
struct Origin {
    kind: Option<String>,
}

/// A Codex log line. The folder arrives on `session_meta` / `turn_context` lines; the start of
/// each turn the person asked for is an `event_msg` whose payload type is `task_started`.
#[derive(Deserialize)]
struct CodexLine {
    timestamp: Option<String>,
    payload: Option<CodexPayload>,
}

#[derive(Deserialize)]
struct CodexPayload {
    #[serde(rename = "type")]
    kind: Option<String>,
    cwd: Option<String>,
}

/// Call `each` with every line of `path`. Lines run to megabytes (pasted files, images), so
/// one buffer is reused and nothing from a line outlives the call.
fn for_each_line(path: &Path, mut each: impl FnMut(&[u8])) -> std::io::Result<()> {
    let mut reader = BufReader::with_capacity(1 << 16, File::open(path)?);
    let mut line = Vec::new();
    loop {
        line.clear();
        if reader.read_until(b'\n', &mut line)? == 0 {
            return Ok(());
        }
        each(&line);
    }
}

fn contains(haystack: &[u8], needle: &[u8]) -> bool {
    haystack.windows(needle.len()).any(|w| w == needle)
}

fn read_claude(path: &Path, since: i64, out: &mut Vec<Ping>) -> std::io::Result<()> {
    for_each_line(path, |line| {
        // Most of a log is the tool talking; parse only lines that can be the person.
        if !contains(line, b"\"type\":\"user\"") {
            return;
        }
        let Ok(l) = serde_json::from_slice::<ClaudeLine>(line) else {
            return;
        };
        let typed_by_person = l.kind.as_deref() == Some("user")
            && l.tool_result.is_none()
            && !l.sidechain.unwrap_or(false)
            && !l.meta.unwrap_or(false)
            && !l.compact.unwrap_or(false)
            && l.origin.and_then(|o| o.kind).is_none_or(|k| k == "human");
        if !typed_by_person {
            return;
        }
        if let (Some(at), Some(folder)) = (l.timestamp.as_deref().and_then(parse_utc), l.cwd) {
            if at >= since {
                out.push(Ping { at, folder });
            }
        }
    })
}

fn read_codex(path: &Path, since: i64, out: &mut Vec<Ping>) -> std::io::Result<()> {
    let mut folder: Option<String> = None;
    for_each_line(path, |line| {
        let head = &line[..line.len().min(400)];
        let wanted = contains(head, b"\"session_meta\"")
            || contains(head, b"\"turn_context\"")
            || contains(head, b"\"task_started\"");
        if !wanted {
            return;
        }
        let Ok(l) = serde_json::from_slice::<CodexLine>(line) else {
            return;
        };
        let Some(payload) = l.payload else { return };
        if let Some(cwd) = payload.cwd {
            folder = Some(cwd);
        }
        if payload.kind.as_deref() != Some("task_started") {
            return;
        }
        if let (Some(at), Some(folder)) = (l.timestamp.as_deref().and_then(parse_utc), &folder) {
            if at >= since {
                out.push(Ping {
                    at,
                    folder: folder.clone(),
                });
            }
        }
    })
}

/// The first timestamp in a log: when that session began.
fn first_timestamp(path: &Path) -> Option<i64> {
    #[derive(Deserialize)]
    struct Stamp {
        timestamp: Option<String>,
    }
    let mut reader = BufReader::new(File::open(path).ok()?);
    let mut line = Vec::new();
    for _ in 0..20 {
        line.clear();
        if reader.read_until(b'\n', &mut line).ok()? == 0 {
            break;
        }
        let stamp = serde_json::from_slice::<Stamp>(&line).ok();
        if let Some(at) = stamp
            .and_then(|s| s.timestamp)
            .as_deref()
            .and_then(parse_utc)
        {
            return Some(at);
        }
    }
    None
}

/// `2026-12-14T17:47:03.123Z` → Unix seconds. Both tools write UTC with a `Z`.
fn parse_utc(s: &str) -> Option<i64> {
    let b = s.as_bytes();
    if b.len() < 20 || b[4] != b'-' || b[7] != b'-' || b[10] != b'T' || !s.ends_with('Z') {
        return None;
    }
    let num = |from: usize, to: usize| s.get(from..to)?.parse::<i64>().ok();
    let (y, m, d) = (num(0, 4)?, num(5, 7)?, num(8, 10)?);
    let (h, mi, sec) = (num(11, 13)?, num(14, 16)?, num(17, 19)?);
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) || h > 23 || mi > 59 || sec > 60 {
        return None;
    }
    // Days from the civil date (Howard Hinnant's algorithm), March-based years.
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y.rem_euclid(400);
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    Some(days * 86_400 + h * 3600 + mi * 60 + sec)
}

/// What a fill gave a project to.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Filled {
    pub stretches: usize,
    pub secs: i64,
}

#[derive(Debug, thiserror::Error)]
pub enum FillError {
    #[error("database error: {0}")]
    Db(#[from] rusqlite::Error),
    #[error("database lock was poisoned")]
    LockPoisoned,
}

/// Give a project to project-less AI-app and terminal time that ended after `ended_after` and
/// at least a few minutes before `now`, using whichever `sources` are passed in. Safe to run
/// repeatedly: only rows that still have no project are considered, and when there are none
/// the logs aren't opened at all.
pub fn fill(
    db: &DbConnection,
    sources: &[&dyn LogSource],
    ended_after: i64,
    now: i64,
) -> Result<Filled, FillError> {
    // A row that ended inside the window can still be the one capture is extending, and a
    // message that would claim it may not have been sent yet.
    let until = now - WINDOW_SECS - 60;
    let stretches = {
        let conn = db.lock().map_err(|_| FillError::LockPoisoned)?;
        db::projectless_stretches(&conn, AGENT_APPS, ended_after, until)?
    };
    let Some(earliest) = stretches.first().map(|s| s.start) else {
        return Ok(Filled::default());
    };

    // Reading the logs and asking git about a folder are slow, so both happen unlocked.
    let mut raw: Vec<(Tool, Ping)> = Vec::new();
    for source in sources {
        match source.pings(earliest - WINDOW_SECS) {
            Ok(pings) => raw.extend(pings.into_iter().map(|p| (source.tool(), p))),
            Err(e) => eprintln!("[AgentLog] {}: {e}", source.tool().key()),
        }
    }
    raw.sort_by_key(|(_, p)| p.at);
    // Only a folder with a message near some stretch can be given time. The others are never
    // looked up, so a fill adds no project that gets nothing.
    let mut near: HashSet<&str> = HashSet::new();
    for s in &stretches {
        let lo = raw.partition_point(|(_, p)| p.at < s.start - WINDOW_SECS);
        let hi = raw.partition_point(|(_, p)| p.at <= s.end + WINDOW_SECS);
        let close = raw.get(lo..hi).unwrap_or_default();
        near.extend(close.iter().map(|(_, p)| p.folder.as_str()));
    }
    let folders: Vec<(&str, Option<enrich::FolderProject>)> = near
        .into_iter()
        .map(|folder| (folder, enrich::classify_folder(folder)))
        .collect();

    let conn = db.lock().map_err(|_| FillError::LockPoisoned)?;
    let tx = conn.unchecked_transaction()?;
    let mut ids: HashMap<&str, i64> = HashMap::new();
    for (folder, candidate) in &folders {
        let Some(candidate) = candidate else { continue };
        if let Some(id) = enrich::resolve_folder(&tx, candidate)? {
            ids.insert(folder, id);
        }
    }
    let pings: Vec<ProjectPing> = raw
        .iter()
        .filter_map(|(tool, p)| {
            Some(ProjectPing {
                at: p.at,
                project_id: *ids.get(p.folder.as_str())?,
                tool: *tool,
            })
        })
        .collect();

    let mut filled = Filled::default();
    for s in stretches {
        let pieces = matcher::attribute(s.start, s.end, &pings);
        if pieces.is_empty() {
            continue;
        }
        let rows: Vec<db::ProjectPiece> = pieces
            .iter()
            .map(|p| db::ProjectPiece {
                project_id: p.project_id,
                start: p.start,
                end: p.end,
                source: p.tool.key(),
            })
            .collect();
        db::apply_project_pieces(&tx, &s, &rows)?;
        filled.stretches += 1;
        filled.secs += s.end - s.start;
    }
    tx.commit()?;
    Ok(filled)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn temp_home(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("usageos-agentlog-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("temp dir");
        dir
    }

    fn write(path: &Path, lines: &[&str]) {
        fs::create_dir_all(path.parent().expect("parent")).expect("mkdir");
        let mut f = File::create(path).expect("create");
        for l in lines {
            writeln!(f, "{l}").expect("write");
        }
    }

    #[test]
    fn parses_utc_timestamps() {
        assert_eq!(parse_utc("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(parse_utc("2026-12-14T17:47:03.123Z"), Some(1_797_270_423));
        assert_eq!(parse_utc("2024-02-29T12:00:00Z"), Some(1_709_208_000));
        assert_eq!(parse_utc("2026-12-14 17:47:03"), None);
        assert_eq!(parse_utc("2026-12-14T17:47:03+01:00"), None);
        assert_eq!(parse_utc("nonsense"), None);
    }

    #[test]
    fn claude_code_keeps_only_what_the_person_sent() {
        let home = temp_home("claude");
        let secret = "SECRET-do-not-read";
        write(
            &home.join(".claude/projects/-Users-x-app/a.jsonl"),
            &[
                // The person typing: kept.
                &format!(
                    r#"{{"type":"user","timestamp":"2026-10-09T10:00:00.000Z","cwd":"/Users/x/app","message":{{"role":"user","content":"{secret}"}}}}"#
                ),
                // A tool's output coming back: also "user", not the person.
                &format!(
                    r#"{{"type":"user","timestamp":"2026-10-09T10:01:00.000Z","cwd":"/Users/x/app","toolUseResult":{{"stdout":"{secret}"}},"message":{{"content":[]}}}}"#
                ),
                // A background task reporting back: not the person.
                r#"{"type":"user","timestamp":"2026-10-09T10:01:30.000Z","cwd":"/Users/x/app","origin":{"kind":"task-notification"},"message":{"content":"x"}}"#,
                // A sub-agent, an injected note, a summary: not the person.
                r#"{"type":"user","timestamp":"2026-10-09T10:02:00.000Z","cwd":"/Users/x/app","isSidechain":true,"message":{"content":"x"}}"#,
                r#"{"type":"user","timestamp":"2026-10-09T10:03:00.000Z","cwd":"/Users/x/app","isMeta":true,"message":{"content":"x"}}"#,
                r#"{"type":"user","timestamp":"2026-10-09T10:04:00.000Z","cwd":"/Users/x/app","isCompactSummary":true,"message":{"content":"x"}}"#,
                // The tool replying, and a line that isn't JSON at all.
                &format!(
                    r#"{{"type":"assistant","timestamp":"2026-10-09T10:05:00.000Z","cwd":"/Users/x/app","message":{{"content":"{secret}"}}}}"#
                ),
                "not json",
                // The same field names one level down belong to the message, not the line.
                &format!(
                    r#"{{"type":"assistant","message":{{"type":"user","timestamp":"2026-10-09T10:06:00.000Z","cwd":"{secret}"}}}}"#
                ),
                &format!(
                    r#"{{"type":"user","toolUseResult":{{"cwd":"{secret}"}},"timestamp":"2026-10-09T10:07:00.000Z","cwd":"/Users/x/app","message":{{"cwd":"{secret}"}}}}"#
                ),
                r#"{"type":"user","timestamp":"2026-10-09T11:00:00.000Z","cwd":"/Users/x/other","origin":{"kind":"human"},"message":{"content":[{"type":"text","text":"hi"}]}}"#,
            ],
        );
        let logs = FsLogs::new(Tool::ClaudeCode, &home);
        assert!(logs.found());
        let pings = logs.pings(0).expect("readable");
        assert_eq!(
            pings,
            vec![
                Ping {
                    at: parse_utc("2026-10-09T10:00:00Z").expect("ts"),
                    folder: "/Users/x/app".into()
                },
                Ping {
                    at: parse_utc("2026-10-09T11:00:00Z").expect("ts"),
                    folder: "/Users/x/other".into()
                },
            ]
        );
        // Nothing a ping carries can hold what was typed or what came back.
        assert!(!format!("{pings:?}").contains(secret));
        assert_eq!(logs.session_count().expect("readable"), 1);
        assert_eq!(logs.since(), parse_utc("2026-10-09T10:00:00Z"));
        // `since` drops older messages.
        assert_eq!(
            logs.pings(parse_utc("2026-10-09T10:30:00Z").expect("ts"))
                .expect("readable")
                .len(),
            1
        );
        let _ = fs::remove_dir_all(&home);
    }

    #[test]
    fn codex_takes_the_folder_from_the_session_and_the_time_from_each_turn() {
        let home = temp_home("codex");
        write(
            &home.join(".codex/sessions/2026/10/09/rollout-1.jsonl"),
            &[
                r#"{"timestamp":"2026-10-09T09:00:00.000Z","type":"session_meta","payload":{"id":"s","cwd":"/Users/x/app","base_instructions":"SECRET"}}"#,
                r#"{"timestamp":"2026-10-09T09:00:05.000Z","type":"event_msg","payload":{"type":"task_started","turn_id":"t1"}}"#,
                r#"{"timestamp":"2026-10-09T09:00:06.000Z","type":"response_item","payload":{"type":"message","content":"SECRET"}}"#,
                r#"{"timestamp":"2026-10-09T09:20:00.000Z","type":"turn_context","payload":{"cwd":"/Users/x/elsewhere"}}"#,
                r#"{"timestamp":"2026-10-09T09:20:01.000Z","type":"event_msg","payload":{"type":"task_started","turn_id":"t2"}}"#,
            ],
        );
        let logs = FsLogs::new(Tool::Codex, &home);
        let pings = logs.pings(0).expect("readable");
        assert_eq!(
            pings,
            vec![
                Ping {
                    at: parse_utc("2026-10-09T09:00:05Z").expect("ts"),
                    folder: "/Users/x/app".into()
                },
                Ping {
                    at: parse_utc("2026-10-09T09:20:01Z").expect("ts"),
                    folder: "/Users/x/elsewhere".into()
                },
            ]
        );
        assert!(!format!("{pings:?}").contains("SECRET"));
        let _ = fs::remove_dir_all(&home);
    }

    struct FakeLogs(Vec<Ping>);
    impl LogSource for FakeLogs {
        fn tool(&self) -> Tool {
            Tool::ClaudeCode
        }
        fn pings(&self, since: i64) -> Result<Vec<Ping>, Unreadable> {
            Ok(self.0.iter().filter(|p| p.at >= since).cloned().collect())
        }
    }

    fn span(conn: &rusqlite::Connection, app: &str, start: i64, end: i64, private: bool) -> i64 {
        let id = db::insert_event(
            conn,
            &db::NewEvent {
                process_name: app,
                window_title: if private { "" } else { app },
                url: None,
                site: None,
                project_id: None,
                project_abstain_reason: Some("no-signal"),
                is_private: private,
                is_idle: false,
                category_id: None,
                timestamp: start,
            },
        )
        .expect("insert");
        db::set_span_end(conn, id, end).expect("end");
        id
    }

    #[test]
    fn fill_gives_nearby_ai_time_the_sessions_project_and_nothing_else() {
        let mut conn = rusqlite::Connection::open_in_memory().expect("db");
        crate::migrations::run_migrations(&mut conn).expect("migrations");
        // The session folders no longer exist, so each resolves by name to a known project.
        let nudge =
            db::resolve_or_create_project(&conn, "o/nudge", "nudge", None, &[("name", "nudge")])
                .expect("p");
        let other =
            db::resolve_or_create_project(&conn, "o/other", "other", None, &[("name", "other")])
                .expect("p");
        let t = 1_800_000_000;
        let claude = span(&conn, "Claude", t, t + 600, false);
        let shared = span(&conn, "Claude", t + 4_000, t + 5_000, false);
        let late = span(&conn, "Claude", t + 20_000, t + 20_600, false); // no message near it
        let slack = span(&conn, "Slack", t + 100, t + 200, false); // not an AI app
        let private = span(&conn, "Claude", t + 700, t + 900, true); // marked Private (D8)
        let open = span(&conn, "Claude", t + 30_000, t + 30_100, false); // still being written
        let db: DbConnection = std::sync::Arc::new(std::sync::Mutex::new(conn));

        let logs = FakeLogs(vec![
            Ping {
                at: t + 300,
                folder: "/gone/nudge".into(),
            },
            Ping {
                at: t + 4_100,
                folder: "/gone/nudge/.claude/worktrees/fix".into(),
            },
            Ping {
                at: t + 4_200,
                folder: "/gone/nudge".into(),
            },
            Ping {
                at: t + 4_300,
                folder: "/gone/nudge".into(),
            },
            Ping {
                at: t + 4_900,
                folder: "/gone/other".into(),
            },
            Ping {
                at: t + 4_950,
                folder: "/gone/unknown-folder".into(),
            }, // no such project: ignored
            Ping {
                at: t + 30_050,
                folder: "/gone/nudge".into(),
            },
        ]);
        let filled = fill(&db, &[&logs], 0, t + 30_100).expect("fill");
        assert_eq!(
            filled,
            Filled {
                stretches: 2,
                secs: 1_600
            }
        );

        let conn = db.lock().expect("lock");
        let row = |id: i64| -> (i64, i64, Option<i64>, Option<String>, Option<String>) {
            conn.query_row(
                "SELECT start_time, end_time, project_id, project_source, project_abstain_reason FROM activity_logs WHERE id = ?1",
                [id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
            )
            .expect("row")
        };
        assert_eq!(
            row(claude),
            (t, t + 600, Some(nudge), Some("claude-code".into()), None)
        );
        // Three messages to one against a 1,000s stretch: 750s then 250s, and the total is kept.
        assert_eq!(
            row(shared),
            (
                t + 4_000,
                t + 4_750,
                Some(nudge),
                Some("claude-code".into()),
                None
            )
        );
        let copy: (i64, i64, String) = conn
            .query_row(
                "SELECT start_time, end_time, window_title FROM activity_logs WHERE project_id = ?1",
                [other],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .expect("the second project's piece");
        assert_eq!(copy, (t + 4_750, t + 5_000, "Claude".to_string()));
        for untouched in [late, slack, private, open] {
            assert_eq!(row(untouched).2, None);
        }
        assert_eq!(db::filled_totals(&conn).expect("totals").secs, 1_600);
        drop(conn);

        // Running it again changes nothing.
        assert_eq!(
            fill(&db, &[&logs], 0, t + 30_100).expect("fill"),
            Filled::default()
        );
    }

    #[test]
    fn a_tool_that_is_not_installed_is_not_found() {
        let home = temp_home("none");
        let logs = FsLogs::new(Tool::Codex, &home);
        assert!(!logs.found());
        assert!(logs.pings(0).is_err());
        let _ = fs::remove_dir_all(&home);
    }
}
