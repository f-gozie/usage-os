//! Forward-only SQL migration runner (see D35/D54; contributor rules in migrations/README.md).
//!
//! Each numbered `.sql` under `src-tauri/migrations/` is embedded at compile time and applied
//! once in a transaction. A checksum of every applied migration is re-verified on boot to catch a
//! real edit to a shipped migration (or a downgrade). The checksum is over the *normalized* SQL
//! (comments + whitespace stripped), so reformatting or editing a migration's comments is not
//! drift. In release builds drift is a hard startup error; in dev (`tauri dev`/tests) it self-heals
//! (rebaseline + warn), so editing a migration never blocks the dev loop (D54).

use rusqlite::{Connection, Result};

use crate::db::now_unix;

struct Migration {
    version: i64,
    name: &'static str,
    sql: &'static str,
}

/// The ordered migration chain. Append new entries; never edit or reorder shipped ones.
const MIGRATIONS: &[Migration] = &[
    Migration {
        version: 1,
        name: "initial_schema",
        sql: include_str!("../migrations/0001_initial_schema.sql"),
    },
    Migration {
        version: 2,
        name: "seed_canonical_contexts",
        sql: include_str!("../migrations/0002_seed_canonical_contexts.sql"),
    },
    Migration {
        version: 3,
        name: "seed_default_rules",
        sql: include_str!("../migrations/0003_seed_default_rules.sql"),
    },
    Migration {
        version: 4,
        name: "recategorize_claude_as_deep",
        sql: include_str!("../migrations/0004_recategorize_claude_as_deep.sql"),
    },
    Migration {
        version: 5,
        name: "drop_away_app_spans",
        sql: include_str!("../migrations/0005_drop_away_app_spans.sql"),
    },
    Migration {
        version: 6,
        name: "relatable_default_categories",
        sql: include_str!("../migrations/0006_relatable_default_categories.sql"),
    },
    Migration {
        version: 7,
        name: "recap_cache",
        sql: include_str!("../migrations/0007_recap_cache.sql"),
    },
    Migration {
        version: 8,
        name: "seed_site_rules",
        sql: include_str!("../migrations/0008_seed_site_rules.sql"),
    },
    Migration {
        version: 9,
        name: "watch_coverage",
        sql: include_str!("../migrations/0009_watch_coverage.sql"),
    },
    Migration {
        version: 10,
        name: "clear_title_projects",
        sql: include_str!("../migrations/0010_clear_title_projects.sql"),
    },
    Migration {
        version: 11,
        name: "project_source",
        sql: include_str!("../migrations/0011_project_source.sql"),
    },
];

/// Migration 8 seeds site rules that re-sort history, so applying it must be followed by a
/// one-time [`crate::db::reprocess_logs`]. `init_database` keys off this (D70).
pub const SITE_RULES_VERSION: i64 = 8;

/// Normalize SQL for checksumming: drop blank lines and full-line `--` comments, and collapse
/// each remaining line's internal whitespace. So editing a migration's comments or reindenting it
/// is NOT drift — only a real statement change is. Only *full-line* comments are dropped, so a
/// `--` inside a string literal on a statement line is preserved.
fn normalize_sql(sql: &str) -> String {
    sql.lines()
        .map(str::trim)
        .filter(|line| !line.is_empty() && !line.starts_with("--"))
        .map(|line| line.split_whitespace().collect::<Vec<_>>().join(" "))
        .collect::<Vec<_>>()
        .join("\n")
}

/// FNV-1a (64-bit) over the normalized SQL — a stable, dependency-free hash that catches a real
/// edit to an already-applied migration, not a comment/whitespace tweak (not cryptographic).
fn checksum(sql: &str) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in normalize_sql(sql).as_bytes() {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    format!("{hash:016x}")
}

fn ensure_migrations_table(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version    INTEGER PRIMARY KEY,
            name       TEXT NOT NULL,
            checksum   TEXT NOT NULL,
            applied_at INTEGER NOT NULL
        );",
    )
}

fn current_version(conn: &Connection) -> Result<i64> {
    conn.query_row(
        "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
        [],
        |row| row.get(0),
    )
}

/// Verify already-applied migrations still match their files. A changed checksum on a shipped
/// migration is drift: when `strict` (release builds) it's a hard startup error; in dev it
/// self-heals — the local row is rebaselined to the current file with a warning, so editing a
/// migration (comments, or the one-time switch to normalized checksums) never blocks the dev loop
/// (D54; dev DBs are throwaway, D35). A *downgrade* (a recorded migration this build doesn't ship)
/// is always an error — that's data from a newer binary, not an edit.
fn verify_applied_checksums(conn: &Connection, strict: bool) -> Result<()> {
    let applied: Vec<(i64, String, String)> = {
        let mut stmt = conn.prepare("SELECT version, name, checksum FROM schema_migrations")?;
        let rows = stmt.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })?;
        rows.collect::<Result<Vec<_>>>()?
    };
    let mut rebaseline: Vec<(i64, String)> = Vec::new();
    for (version, name, stored) in applied {
        match MIGRATIONS.iter().find(|m| m.version == version) {
            Some(migration) => {
                let expected = checksum(migration.sql);
                if expected != stored {
                    if strict {
                        return Err(drift_error(format!(
                            "migration {version} ({name}) changed after it was applied — \
                             migrations are immutable once shipped; add a new migration instead"
                        )));
                    }
                    eprintln!(
                        "[Database] migration {version} ({name}) checksum changed — rebaselining \
                         the local dev DB. If you edited its SQL (not just comments), delete the \
                         dev DB to re-apply it."
                    );
                    rebaseline.push((version, expected));
                }
            }
            None => {
                if strict {
                    return Err(drift_error(format!(
                        "migration {version} ({name}) is recorded as applied but missing from \
                         this build — the database was migrated by a newer version; do not downgrade"
                    )));
                }
                // Dev: the local DB has a migration this branch doesn't ship — normal when you
                // switch from a feature branch that added it (e.g. another branch's 0007). The
                // extra schema just sits unused here, so warn and continue rather than block the
                // dev loop. The row stays, so switching back doesn't re-run it.
                eprintln!(
                    "[Database] migration {version} ({name}) is in the local dev DB but not this \
                     build (a newer/other branch added it) — ignoring it. Switch back to that \
                     branch, or delete the dev DB, to drop the extra schema."
                );
            }
        }
    }
    for (version, new) in rebaseline {
        conn.execute(
            "UPDATE schema_migrations SET checksum = ?1 WHERE version = ?2",
            (new, version),
        )?;
    }
    Ok(())
}

/// Apply every pending migration, each atomically. Returns the versions applied by *this* call (empty when the
/// database was already current), so a caller can run a one-time follow-up — see
/// [`SITE_RULES_VERSION`].
pub fn run_migrations(conn: &mut Connection) -> Result<Vec<i64>> {
    ensure_migrations_table(conn)?;
    // Strict (hard error) in release; self-heal in dev/tests so editing a migration never blocks.
    verify_applied_checksums(conn, !cfg!(debug_assertions))?;
    let current = current_version(conn)?;
    let mut applied = Vec::new();

    for migration in MIGRATIONS.iter().filter(|m| m.version > current) {
        println!(
            "[Database] Running migration {}: {}",
            migration.version, migration.name
        );
        let tx = conn.transaction()?;
        tx.execute_batch(migration.sql)?;
        tx.execute(
            "INSERT INTO schema_migrations (version, name, checksum, applied_at)
             VALUES (?1, ?2, ?3, ?4)",
            (
                migration.version,
                migration.name,
                checksum(migration.sql),
                now_unix(),
            ),
        )?;
        tx.commit()?;
        applied.push(migration.version);
    }
    Ok(applied)
}

/// Build a `rusqlite::Error` carrying a human-readable message (for the drift guard).
fn drift_error(message: String) -> rusqlite::Error {
    rusqlite::Error::SqliteFailure(
        rusqlite::ffi::Error::new(rusqlite::ffi::SQLITE_ERROR),
        Some(message),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fresh() -> Connection {
        let mut conn = Connection::open_in_memory().expect("open in-memory db");
        conn.execute_batch("PRAGMA foreign_keys = ON;").unwrap();
        run_migrations(&mut conn).expect("migrations should succeed");
        conn
    }

    #[test]
    fn runs_to_latest_version() {
        let conn = fresh();
        let version = current_version(&conn).unwrap();
        assert_eq!(version, MIGRATIONS.last().unwrap().version);
    }

    #[test]
    fn is_idempotent() {
        let mut conn = fresh();
        let before = current_version(&conn).unwrap();
        run_migrations(&mut conn).unwrap(); // second run is a no-op
        assert_eq!(current_version(&conn).unwrap(), before);
    }

    #[test]
    fn records_version_name_and_checksum() {
        let conn = fresh();
        let (name, stored): (String, String) = conn
            .query_row(
                "SELECT name, checksum FROM schema_migrations WHERE version = 1",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        assert_eq!(name, "initial_schema");
        assert_eq!(stored, checksum(MIGRATIONS[0].sql));
    }

    #[test]
    fn seeds_the_five_canonical_categories_with_relatable_names() {
        let conn = fresh();
        // Slugs are the stable identity (incl. the fifth, `personal`, from 0006).
        let slugs: Vec<String> = conn
            .prepare("SELECT slug FROM categories WHERE slug IS NOT NULL ORDER BY slug")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .filter_map(|r| r.ok())
            .collect();
        assert_eq!(
            slugs,
            vec!["breaks", "comms", "deep", "personal", "research"]
        );

        // 0006 renamed the four canonical display names to plain words.
        let name = |slug: &str| -> String {
            conn.query_row("SELECT name FROM categories WHERE slug = ?1", [slug], |r| {
                r.get(0)
            })
            .unwrap()
        };
        assert_eq!(name("deep"), "Work");
        assert_eq!(name("research"), "Browsing");
        assert_eq!(name("comms"), "Messaging");
        assert_eq!(name("breaks"), "Entertainment");
        assert_eq!(name("personal"), "Personal");
    }

    #[test]
    fn fresh_install_routes_media_apps_to_personal() {
        // On a fresh DB, 0006's starter rules sort media/life apps into Personal, and it
        // wins over the old Entertainment rule for Spotify (the breaks rule was removed).
        let conn = fresh();
        let personal: i64 = conn
            .query_row(
                "SELECT id FROM categories WHERE slug = 'personal'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(
            crate::db::find_category(&conn, "Spotify", "", None).unwrap(),
            Some(personal)
        );
        assert_eq!(
            crate::db::find_category(&conn, "FaceTime", "", None).unwrap(),
            Some(personal)
        );
    }

    #[test]
    fn strict_verify_rejects_a_changed_applied_migration() {
        let conn = fresh();
        // A shipped migration edited after it was applied — release (strict) is a hard error.
        conn.execute(
            "UPDATE schema_migrations SET checksum = 'tampered' WHERE version = 1",
            [],
        )
        .unwrap();
        let err = verify_applied_checksums(&conn, true).unwrap_err();
        assert!(err.to_string().contains("changed after it was applied"));
    }

    #[test]
    fn dev_rebaselines_a_changed_checksum_instead_of_blocking() {
        let conn = fresh();
        conn.execute(
            "UPDATE schema_migrations SET checksum = 'stale' WHERE version = 1",
            [],
        )
        .unwrap();
        // Dev (not strict) self-heals: no error, and the stored checksum is rebaselined.
        verify_applied_checksums(&conn, false).unwrap();
        let healed: String = conn
            .query_row(
                "SELECT checksum FROM schema_migrations WHERE version = 1",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(
            healed,
            checksum(MIGRATIONS[0].sql),
            "rebaselined to the file"
        );
    }

    #[test]
    fn checksum_ignores_comment_and_whitespace_edits_but_not_real_changes() {
        let original = "-- a header comment\nCREATE TABLE t (id INTEGER);\n";
        let comment_edit = "-- a DIFFERENT header\n\n  CREATE TABLE t (id   INTEGER);  \n";
        assert_eq!(
            checksum(original),
            checksum(comment_edit),
            "comments + whitespace must not affect the checksum"
        );
        let ddl_change = "CREATE TABLE t (id TEXT);\n";
        assert_ne!(
            checksum(original),
            checksum(ddl_change),
            "a real statement change must"
        );
    }

    #[test]
    fn strict_rejects_a_migration_missing_from_this_build() {
        let conn = fresh();
        // The DB records a migration newer than anything this binary ships (a real downgrade).
        let future = MIGRATIONS.last().unwrap().version + 1;
        conn.execute(
            "INSERT INTO schema_migrations (version, name, checksum, applied_at)
             VALUES (?1, 'future_migration', 'x', 0)",
            [future],
        )
        .unwrap();
        // Release (strict) refuses; dev tolerates (you switched from a branch that added it).
        let err = verify_applied_checksums(&conn, true).unwrap_err();
        assert!(err.to_string().contains("missing from"));
    }

    #[test]
    fn dev_tolerates_a_migration_from_another_branch() {
        let conn = fresh();
        // e.g. you ran another feature branch that added 0007, then checked this one out.
        let other = MIGRATIONS.last().unwrap().version + 1;
        conn.execute(
            "INSERT INTO schema_migrations (version, name, checksum, applied_at)
             VALUES (?1, 'other_branch_migration', 'x', 0)",
            [other],
        )
        .unwrap();
        // Dev (not strict): warn + continue, and the extra row is left in place.
        verify_applied_checksums(&conn, false).unwrap();
        let still_there: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM schema_migrations WHERE version = ?1",
                [other],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(still_there, 1, "the extra migration row is preserved");
    }

    #[test]
    fn seeds_starter_rules_that_categorize_known_apps() {
        let conn = fresh();
        let deep: i64 = conn
            .query_row("SELECT id FROM categories WHERE slug = 'deep'", [], |r| {
                r.get(0)
            })
            .unwrap();
        // A starter rule maps the Cursor editor to Deep work.
        let matched = crate::db::find_category(&conn, "Cursor", "", None).unwrap();
        assert_eq!(matched, Some(deep));
    }

    #[test]
    fn claude_app_recategorized_to_deep_work() {
        // 0004 re-points the Claude rule from Research to Deep work (supervising an
        // agent is deep work). The claude.ai web tab is unaffected — it matches browser
        // process rules, not this one.
        let conn = fresh();
        let deep: i64 = conn
            .query_row("SELECT id FROM categories WHERE slug = 'deep'", [], |r| {
                r.get(0)
            })
            .unwrap();
        let matched = crate::db::find_category(&conn, "Claude", "", None).unwrap();
        assert_eq!(matched, Some(deep), "Claude app should now be Deep work");
    }

    #[test]
    fn clears_title_made_projects_but_keeps_remote_and_file_ones() {
        let mut conn = fresh();
        conn.execute_batch(
            "INSERT INTO projects (id, canonical_key, display_name, remote_url, created_at) VALUES
                (1, 'Favour', 'Favour', NULL, 0),
                (2, 'f-gozie/usage-os', 'usage-os', 'https://github.com/f-gozie/usage-os', 0),
                (3, 'nudge', 'nudge', NULL, 0);
             INSERT INTO project_aliases (project_id, alias_kind, alias_value) VALUES
                (1, 'name', 'Favour'), (2, 'name', 'usage_os'), (3, 'name', 'nudge');
             INSERT INTO activity_logs
                (id, process_name, window_title, start_time, end_time, is_idle, url, project_id)
             VALUES
                (1, 'Google Chrome', 'Inbox - Google Chrome - Favour', 0, 60, 0, NULL, 1),
                (2, 'Brave Browser', 'HesGoal - Brave - Favour', 60, 120, 0, 'https://fast.com/', 1),
                (3, 'iTerm2', 'zsh', 120, 180, 0, NULL, 2),
                (4, 'Google Chrome', 'mockup.html', 180, 240, 0,
                    'file:///Users/x/projects/nudge/mockup.html', 3);
             -- Rewind to just before migration 10, undoing the later one's column so it re-applies.
             ALTER TABLE activity_logs DROP COLUMN project_source;
             DELETE FROM schema_migrations WHERE version >= 10;",
        )
        .unwrap();
        run_migrations(&mut conn).unwrap();

        let project_of = |id: i64| -> Option<i64> {
            conn.query_row(
                "SELECT project_id FROM activity_logs WHERE id = ?1",
                [id],
                |r| r.get(0),
            )
            .unwrap()
        };
        assert_eq!(project_of(1), None);
        assert_eq!(project_of(2), None);
        assert_eq!(project_of(3), Some(2));
        assert_eq!(project_of(4), Some(3));
        let ids: Vec<i64> = conn
            .prepare("SELECT id FROM projects ORDER BY id")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .collect::<Result<_>>()
            .unwrap();
        assert_eq!(ids, vec![2, 3]);
        let aliases: i64 = conn
            .query_row("SELECT COUNT(*) FROM project_aliases", [], |r| r.get(0))
            .unwrap();
        assert_eq!(aliases, 2);
    }
}
