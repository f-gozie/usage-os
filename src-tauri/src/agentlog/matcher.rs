//! The matching rule (D79), with no I/O: which project a project-less stretch belongs to, given
//! when messages were sent and to which project.

use super::Tool;

/// How close a message has to be to a stretch, either side, to claim it.
pub const WINDOW_SECS: i64 = 10 * 60;

/// A share of a stretch smaller than this isn't worth its own row; it goes to the others.
const MIN_PIECE_SECS: i64 = 60;

/// A message sent at `at` in a session belonging to `project_id`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ProjectPing {
    pub at: i64,
    pub project_id: i64,
    pub tool: Tool,
}

/// Part of a stretch, given to one project.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Piece {
    pub project_id: i64,
    pub start: i64,
    pub end: i64,
    /// The tool most of this project's nearby messages went through.
    pub tool: Tool,
}

struct Share {
    project_id: i64,
    count: i64,
    sum_at: i64,
    codex: i64,
}

/// Divide `[start, end)` among the projects that had a message within [`WINDOW_SECS`] of it.
/// One project takes the whole stretch. Several split it by how many messages each had, laid
/// out in the order the messages came. No message nearby gives an empty list: the stretch
/// stays without a project. `pings` must be sorted by time.
pub fn attribute(start: i64, end: i64, pings: &[ProjectPing]) -> Vec<Piece> {
    let lo = pings.partition_point(|p| p.at < start - WINDOW_SECS);
    let hi = pings.partition_point(|p| p.at <= end + WINDOW_SECS);
    let mut shares: Vec<Share> = Vec::new();
    for p in pings.get(lo..hi).unwrap_or_default() {
        let i = match shares.iter().position(|s| s.project_id == p.project_id) {
            Some(i) => i,
            None => {
                shares.push(Share {
                    project_id: p.project_id,
                    count: 0,
                    sum_at: 0,
                    codex: 0,
                });
                shares.len() - 1
            }
        };
        shares[i].count += 1;
        shares[i].sum_at += p.at;
        shares[i].codex += i64::from(p.tool == Tool::Codex);
    }
    // The busiest project, the earlier one on a tie.
    let Some(busiest) = shares
        .iter()
        .min_by_key(|s| (-s.count, s.sum_at / s.count))
        .map(|s| s.project_id)
    else {
        return Vec::new();
    };

    let dur = end - start;
    let total: i64 = shares.iter().map(|s| s.count).sum();
    // Keep the shares big enough to be a row of their own; the busiest always stays.
    shares.retain(|s| s.project_id == busiest || dur * s.count / total >= MIN_PIECE_SECS);
    shares.sort_by_key(|s| (s.sum_at / s.count, s.project_id));

    let kept: i64 = shares.iter().map(|s| s.count).sum();
    let mut pieces = Vec::with_capacity(shares.len());
    let mut seen = 0;
    for s in &shares {
        let from = start + dur * seen / kept;
        seen += s.count;
        let to = start + dur * seen / kept;
        if to > from {
            pieces.push(Piece {
                project_id: s.project_id,
                start: from,
                end: to,
                tool: if s.codex * 2 > s.count {
                    Tool::Codex
                } else {
                    Tool::ClaudeCode
                },
            });
        }
    }
    pieces
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ping(at: i64, project_id: i64) -> ProjectPing {
        ProjectPing {
            at,
            project_id,
            tool: Tool::ClaudeCode,
        }
    }

    #[test]
    fn no_message_nearby_leaves_it_without_a_project() {
        assert!(attribute(10_000, 10_600, &[]).is_empty());
        // Just outside the window on both sides.
        let far = [
            ping(10_000 - WINDOW_SECS - 1, 1),
            ping(10_600 + WINDOW_SECS + 1, 1),
        ];
        assert!(attribute(10_000, 10_600, &far).is_empty());
    }

    #[test]
    fn one_project_takes_the_whole_stretch() {
        // A message exactly at the window's edge still counts.
        let pings = [ping(10_000 - WINDOW_SECS, 7), ping(10_300, 7)];
        assert_eq!(
            attribute(10_000, 10_600, &pings),
            vec![Piece {
                project_id: 7,
                start: 10_000,
                end: 10_600,
                tool: Tool::ClaudeCode
            }]
        );
    }

    #[test]
    fn two_projects_split_by_how_busy_each_was_in_the_order_they_happened() {
        // Project 2's one message came first; project 1 had three after it.
        let pings = [
            ping(10_010, 2),
            ping(10_500, 1),
            ping(10_900, 1),
            ping(11_200, 1),
        ];
        let pieces = attribute(10_000, 12_000, &pings);
        assert_eq!(
            pieces,
            vec![
                Piece {
                    project_id: 2,
                    start: 10_000,
                    end: 10_500,
                    tool: Tool::ClaudeCode
                },
                Piece {
                    project_id: 1,
                    start: 10_500,
                    end: 12_000,
                    tool: Tool::ClaudeCode
                },
            ]
        );
        // The pieces cover the stretch exactly.
        assert_eq!(pieces.iter().map(|p| p.end - p.start).sum::<i64>(), 2_000);
    }

    #[test]
    fn a_sliver_goes_to_the_busier_project() {
        // 1 message in 20 over a 5-minute stretch would be a 15-second row.
        let mut pings: Vec<ProjectPing> = (0..19).map(|i| ping(10_000 + i * 10, 1)).collect();
        pings.push(ping(10_250, 2));
        pings.sort_by_key(|p| p.at);
        assert_eq!(
            attribute(10_000, 10_300, &pings),
            vec![Piece {
                project_id: 1,
                start: 10_000,
                end: 10_300,
                tool: Tool::ClaudeCode
            }]
        );
    }

    #[test]
    fn a_stretch_too_short_to_share_goes_to_one_project() {
        // Two projects, one message each, over 40 seconds: the earlier one takes it all.
        let pings = [ping(10_000, 1), ping(10_020, 2)];
        let pieces = attribute(10_000, 10_040, &pings);
        assert_eq!(pieces.len(), 1);
        assert_eq!(
            (pieces[0].project_id, pieces[0].start, pieces[0].end),
            (1, 10_000, 10_040)
        );
    }

    #[test]
    fn the_note_names_the_tool_most_messages_went_through() {
        let pings = [
            ProjectPing {
                at: 10_000,
                project_id: 1,
                tool: Tool::Codex,
            },
            ProjectPing {
                at: 10_100,
                project_id: 1,
                tool: Tool::Codex,
            },
            ProjectPing {
                at: 10_200,
                project_id: 1,
                tool: Tool::ClaudeCode,
            },
        ];
        assert_eq!(attribute(10_000, 10_600, &pings)[0].tool, Tool::Codex);
    }
}
