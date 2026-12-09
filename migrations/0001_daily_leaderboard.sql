-- Daily Challenge ("Desafio do Dia") anonymous leaderboard table.
-- Apply remotely with:
--   npx wrangler d1 migrations apply solarpunk-runs --remote
-- (The Worker also creates this table lazily via CREATE TABLE IF NOT EXISTS.)

CREATE TABLE IF NOT EXISTS daily_scores (
  day TEXT NOT NULL,
  player TEXT NOT NULL,
  nickname TEXT NOT NULL,
  score INTEGER NOT NULL,
  time_sec INTEGER NOT NULL,
  pct INTEGER NOT NULL,
  problems INTEGER NOT NULL,
  defeated INTEGER NOT NULL,
  laws INTEGER NOT NULL,
  completed INTEGER NOT NULL,
  map TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  PRIMARY KEY (day, player)
);

CREATE INDEX IF NOT EXISTS daily_scores_day_rank
  ON daily_scores (day, score DESC, received_at ASC);
