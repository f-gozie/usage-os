//! Rows whose project is filled in from an AI tool's session log (D79).
//!
//! Re-exported through `crate::db`. SQL stays in this repository layer (hard rule 4).

use rusqlite::types::Value;
use rusqlite::{params_from_iter, Connection, Result};

/// A finished stretch of time with no project.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Stretch {
    pub id: i64,
    pub start: i64,
    pub end: i64,
}

/// Part of a stretch and the project it is given to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ProjectPiece {
    pub project_id: i64,
    pub start: i64,
    pub end: i64,
    /// Stored in `project_source`.
    pub source: &'static str,
}

/// How much has been filled in from session logs so far.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FilledTotals {
    pub days: i64,
    pub secs: i64,
}

/// Project-less time in `apps` that ended after `ended_after` and by `until`, oldest first.
/// Private rows are left out: their time is never matched against anything (D8). So is the
/// newest row capture wrote, which it may still be extending (after the Mac wakes from sleep
/// that row's end can look old).
pub fn projectless_stretches(
    conn: &Connection,
    apps: &[&str],
    ended_after: i64,
    until: i64,
) -> Result<Vec<Stretch>> {
    let marks = vec!["?"; apps.len()].join(", ");
    let sql = format!(
        "SELECT id, start_time, end_time FROM activity_logs
         WHERE project_id IS NULL AND is_idle = 0 AND is_private = 0
           AND end_time > ? AND end_time <= ? AND end_time > start_time
           AND process_name IN ({marks})
           AND id <> (SELECT COALESCE(MAX(id), 0) FROM activity_logs WHERE project_source IS NULL)
         ORDER BY start_time ASC"
    );
    let params = [Value::Integer(ended_after), Value::Integer(until)]
        .into_iter()
        .chain(apps.iter().map(|a| Value::Text((*a).to_string())));
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params_from_iter(params), |row| {
        Ok(Stretch {
            id: row.get(0)?,
            start: row.get(1)?,
            end: row.get(2)?,
        })
    })?;
    rows.collect()
}

/// Give a stretch its project. One piece rewrites the row in place. When the stretch is shared
/// between projects, the first piece keeps the row and each further piece is a copy of it over
/// its own span, so the day's total time is unchanged. A row that has gained a project or
/// grown since it was read is left alone.
pub fn apply_project_pieces(
    conn: &Connection,
    stretch: &Stretch,
    pieces: &[ProjectPiece],
) -> Result<()> {
    let id = stretch.id;
    let Some((first, rest)) = pieces.split_first() else {
        return Ok(());
    };
    let changed = conn.execute(
        "UPDATE activity_logs
         SET start_time = ?1, end_time = ?2, project_id = ?3,
             project_abstain_reason = NULL, project_source = ?4
         WHERE id = ?5 AND project_id IS NULL AND end_time = ?6",
        (
            first.start,
            first.end,
            first.project_id,
            first.source,
            id,
            stretch.end,
        ),
    )?;
    if changed == 0 {
        return Ok(());
    }
    for piece in rest {
        conn.execute(
            "INSERT INTO activity_logs
                (process_name, window_title, start_time, end_time, is_idle, category_id,
                 url, site, project_id, project_abstain_reason, is_private, project_source)
             SELECT process_name, window_title, ?1, ?2, is_idle, category_id,
                    url, site, ?3, NULL, is_private, ?4
             FROM activity_logs WHERE id = ?5",
            (piece.start, piece.end, piece.project_id, piece.source, id),
        )?;
    }
    Ok(())
}

pub fn filled_totals(conn: &Connection) -> Result<FilledTotals> {
    conn.query_row(
        "SELECT COUNT(DISTINCT date(start_time, 'unixepoch', 'localtime')),
                COALESCE(SUM(end_time - start_time), 0)
         FROM activity_logs WHERE project_source IS NOT NULL",
        [],
        |row| {
            Ok(FilledTotals {
                days: row.get(0)?,
                secs: row.get(1)?,
            })
        },
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;

    #[test]
    fn a_row_that_gained_a_project_meanwhile_is_left_alone() {
        let mut conn = Connection::open_in_memory().expect("db");
        crate::migrations::run_migrations(&mut conn).expect("migrations");
        let mine = db::resolve_or_create_project(&conn, "o/mine", "mine", None, &[]).expect("p");
        let other = db::resolve_or_create_project(&conn, "o/other", "other", None, &[]).expect("p");
        conn.execute(
            "INSERT INTO activity_logs (process_name, window_title, start_time, end_time, is_idle, project_id)
             VALUES ('Claude', 'Claude', 100, 700, 0, ?1)",
            [mine],
        )
        .expect("insert");
        let id = conn.last_insert_rowid();
        let pieces = [
            ProjectPiece {
                project_id: other,
                start: 100,
                end: 400,
                source: "claude-code",
            },
            ProjectPiece {
                project_id: other,
                start: 400,
                end: 700,
                source: "claude-code",
            },
        ];
        let stretch = Stretch {
            id,
            start: 100,
            end: 700,
        };
        apply_project_pieces(&conn, &stretch, &pieces).expect("apply");

        let rows: i64 = conn
            .query_row("SELECT COUNT(*) FROM activity_logs", [], |r| r.get(0))
            .expect("count");
        let kept: (i64, i64, i64) = conn
            .query_row(
                "SELECT start_time, end_time, project_id FROM activity_logs WHERE id = ?1",
                [id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .expect("row");
        assert_eq!((rows, kept), (1, (100, 700, mine)));
    }
}
