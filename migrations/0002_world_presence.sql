-- Async MMO Presence ("Expedição") tables for anonymous fellow-builder ghosts
-- and global Solarpunk restoration counters.
-- Apply remotely with:
--   npx wrangler d1 migrations apply solarpunk-runs --remote
-- (The Worker also creates these tables lazily via CREATE TABLE IF NOT EXISTS.)

CREATE TABLE IF NOT EXISTS world_presence (
  map TEXT NOT NULL,
  player TEXT NOT NULL,
  nickname TEXT NOT NULL,
  tier INTEGER NOT NULL,
  gear_rarity TEXT NOT NULL,
  cosmetic TEXT NOT NULL,
  emote_id INTEGER NOT NULL,
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (map, player)
);

CREATE INDEX IF NOT EXISTS world_presence_map_recent
  ON world_presence (map, updated_at DESC);

CREATE TABLE IF NOT EXISTS world_stats (
  map TEXT PRIMARY KEY,
  expeditions_cleared INTEGER NOT NULL DEFAULT 0,
  nodes_gathered INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
