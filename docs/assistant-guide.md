# Reading your UsageOS data with an assistant

UsageOS keeps everything it records in one database file on your Mac. An assistant that runs on
your Mac (Claude Code, Codex and similar) can read that file and answer questions from it.
UsageOS itself sends nothing anywhere; this is you pointing your own tool at your own file.

**Before you do:** whatever the assistant reads is sent to the company that runs it. Totals and
app names are low risk. Window titles and page addresses can be private. The rules below tell the
assistant to leave those alone unless you ask.

To use it, give your assistant this file and ask your question.

---

## For the assistant

### The file

- Path: `~/Library/Application Support/com.usageos.app/usage.db` (SQLite).
- Open it **read-only**: `sqlite3 -readonly "<path>" "<query>"`. Never write to it, never copy it
  somewhere else, never open any other file beside it. The app may be running; reading is safe.

### What a row is

`activity_logs` has one row for each stretch of time one window was in front.

| Column | Meaning |
|---|---|
| `start_time`, `end_time` | Unix seconds, UTC. Duration is `end_time - start_time`. For local time use `datetime(start_time, 'unixepoch', 'localtime')`, which is the Mac's time zone today. |
| `process_name` | The app's name. A few begin with an invisible character (WhatsApp does), so match with `LIKE '%WhatsApp%'`, not `=`. |
| `window_title` | The window's title. Often empty: see below. |
| `site` | For a browser window, the site's host (`github.com`). Often null even in a browser, and `newtab` and `localhost` show up as sites. Null otherwise. |
| `url` | The full page address. Treat as private. |
| `category_id` | Joins `categories.id`; `categories.name` is the kind of activity (Work, Browsing, Messaging, Entertainment and Personal on a new install; older databases may still say Deep work, Research, Comms and Breaks; plus any the person added). Null means uncategorised. |
| `project_id` | Joins `projects.id`; `projects.display_name` is the project. Null means no project, and that is most rows. See “Projects cover very little” below. |
| `project_source` | Set when the project was filled in from an AI tool's session log (`claude-code`, `codex`) rather than seen at the time. Null otherwise. |
| `is_idle` | Count only rows where `is_idle = 0`. |
| `is_private` | 1 means the person marked this app Private: the time is real, the title was never stored. |

Facts that change answers:

- **One long sitting is many rows.** Every switch of window starts a new row, and a row can run
  for hours. Sum durations; never count rows.
- **A row can cross midnight.** For exact per-day totals, clip each row to the day. For monthly or
  yearly totals the difference is negligible.
- **An empty `window_title` is not a mistake.** It means a Private app, a private browser window,
  or a title the Mac would not give. Whole months can be mostly empty. Do not guess what was in
  it; before summarising a period from titles, check how many of its hours have one and say so.
- **Projects can cover very little.** A project is known when a code editor, a terminal or a
  GitHub page named it, or when it was filled in from an AI tool's session log (`project_source`
  says which). If that feature is off, time in AI assistants (Claude, ChatGPT) has none, and
  browsers and everything else usually have none either, so
  "hours per project" can be a small fraction of the real work. Always give the hours with no
  project alongside. The same project can also appear under two spellings (`usage-os`,
  `usage_os`): add them together when they are plainly the same, and say you did.
- **One title can hide a lot.** Some apps only ever report their own name as the title. If one
  generic title holds most of an app's hours, say that what happened inside it is unknown.
- **This measures which window was in front.** It is not effort, attention or output. A video
  playing in front while someone cooks counts the same as one being watched.

### Days with nothing

`watch_coverage` has one row per run of UsageOS (`started_at` to `ended_at`, or `last_seen` if it
never closed cleanly; all Unix seconds). It only exists from the version that added it, so
activity can go back months further than the first coverage row. For a day with no activity:

- inside a covered stretch: the Mac wasn't used;
- after the first coverage row but not covered: UsageOS wasn't running;
- before the first coverage row: unknown. Say "nothing was tracked", not why.

### What to read, and what to leave

1. Answer from durations, apps, sites, categories and projects whenever that is enough.
2. Read `window_title` only when the question needs it ("what was I working on") or the person
   asks. Read `url` only when asked.
3. When you do read titles, summarise them into themes. Do not paste lists of raw titles back.
4. Never repeat anything that looks like a password, a key, an account number, or the contents of
   a private message, even if it is sitting in a title.

### How to answer

- Take every number from a query. Do not estimate.
- Say which dates the answer covers, in local time.
- Say when something is missing (no project, empty titles, days not tracked) instead of smoothing
  over it.
- UsageOS itself never compares or judges. You may, if the person asks you to.

### Queries to start from

Hours by kind of activity, for a range:

```sql
SELECT COALESCE(c.name, 'Uncategorised') AS kind,
       ROUND(SUM(a.end_time - a.start_time) / 3600.0, 1) AS hours
FROM activity_logs a LEFT JOIN categories c ON c.id = a.category_id
WHERE a.is_idle = 0
  AND a.start_time >= strftime('%s', '2026-10-01', 'utc')   -- local midnight
  AND a.start_time <  strftime('%s', '2026-11-01', 'utc')
GROUP BY 1 ORDER BY 2 DESC;
```

Hours per project, by month:

```sql
SELECT strftime('%Y-%m', a.start_time, 'unixepoch', 'localtime') AS month,
       p.display_name AS project,
       ROUND(SUM(a.end_time - a.start_time) / 3600.0, 1) AS hours
FROM activity_logs a JOIN projects p ON p.id = a.project_id
WHERE a.is_idle = 0
GROUP BY 1, 2 ORDER BY 1, 3 DESC;
-- and the part this leaves out:
SELECT ROUND(SUM(end_time - start_time) / 3600.0, 1) AS hours_with_no_project
FROM activity_logs WHERE is_idle = 0 AND project_id IS NULL;
```

Where the time went, by app and by site:

```sql
SELECT COALESCE(site, process_name) AS place,
       ROUND(SUM(end_time - start_time) / 3600.0, 1) AS hours
FROM activity_logs WHERE is_idle = 0
GROUP BY 1 ORDER BY 2 DESC LIMIT 25;
```

One day in order (local time):

```sql
SELECT time(start_time, 'unixepoch', 'localtime') AS at,
       (end_time - start_time) / 60 AS minutes,
       process_name, site
FROM activity_logs
WHERE is_idle = 0 AND date(start_time, 'unixepoch', 'localtime') = '2026-10-14'
ORDER BY start_time;
```

What the titles say about a period (only when the question needs titles):

```sql
SELECT process_name, site, window_title,
       ROUND(SUM(end_time - start_time) / 60.0) AS minutes
FROM activity_logs
WHERE is_idle = 0 AND window_title <> ''
  AND strftime('%Y-%m', start_time, 'unixepoch', 'localtime') = '2026-11'
GROUP BY 1, 2, 3 HAVING minutes >= 5 ORDER BY 4 DESC LIMIT 250;
```
