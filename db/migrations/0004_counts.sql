-- Analytics step 2 (2026-12-24): anonymous daily totals behind «الإحصاءات». One row per day, kind and key, only ever added to:
-- no visitor id, no IP, no cookie. Kinds and what their keys may look like: KINDS in worker/stats.js.
-- WITHOUT ROWID: one row written per count (the D1 free plan allows 100,000 a day for the whole account).
CREATE TABLE IF NOT EXISTS stats_counts (
  day  TEXT NOT NULL,
  kind TEXT NOT NULL,
  key  TEXT NOT NULL DEFAULT '',
  n    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, key)
) WITHOUT ROWID;
